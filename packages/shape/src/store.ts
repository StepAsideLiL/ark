import type {
  CreateNoteInput,
  FieldDefinition,
  FieldValue,
  Note,
  OpenShapeStoreOptions,
  QueryNotesInput,
  QueryNotesResult,
  Shape,
  ShapeInput,
  UpdateNoteInput,
  UpdateShapeOptions,
} from "./types.ts";

import { Database } from "bun:sqlite";
import { eq, sql, type SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { fileURLToPath } from "node:url";

import {
  ShapeConflictError,
  ShapeDestructiveChangeError,
  ShapeNotFoundError,
  ShapeValidationError,
} from "./errors.ts";
import { buildFilterCondition, buildOrderBy, normalizeQuery } from "./query.ts";
import { notes, shapes } from "./schema.ts";
import { buildFieldText, buildFtsQuery } from "./search.ts";
import {
  isValidKey,
  normalizeShapeInput,
  validateBody,
  validateNoteFields,
  validateTitle,
} from "./validation.ts";

const BUILT_IN_SHAPE_KEY = "note";
const defaultMigrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

type ShapeRow = typeof shapes.$inferSelect;
type NoteRow = typeof notes.$inferSelect;

interface RawNoteRow {
  id: string;
  shapeKey: string;
  title: string;
  body: string;
  fields: string;
  createdAt: string;
  updatedAt: string;
}

function rowToShape(row: ShapeRow): Shape {
  return {
    key: row.key,
    label: row.label,
    fields: row.fields,
    builtIn: row.builtIn,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToNote(row: NoteRow): Note {
  return {
    id: row.id,
    shapeKey: row.shapeKey,
    title: row.title,
    body: row.body,
    fields: row.fields,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rawRowToNote(row: RawNoteRow): Note {
  let fields: Record<string, FieldValue> = {};
  try {
    fields = JSON.parse(row.fields) as Record<string, FieldValue>;
  } catch {
    fields = {};
  }
  return {
    id: row.id,
    shapeKey: row.shapeKey,
    title: row.title,
    body: row.body,
    fields,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function removedOptionsFor(
  oldField: FieldDefinition,
  newField: FieldDefinition,
): Set<string> | undefined {
  if (oldField.kind !== "select" && oldField.kind !== "multiSelect") {
    return undefined;
  }
  if (oldField.kind !== newField.kind) {
    return undefined;
  }
  const newKeys = new Set((newField.options ?? []).map((option) => option.key));
  const removed = new Set<string>();
  for (const option of oldField.options ?? []) {
    if (!newKeys.has(option.key)) {
      removed.add(option.key);
    }
  }
  return removed.size > 0 ? removed : undefined;
}

export interface ShapeStore {
  close(): void;
  listShapes(): Shape[];
  getShape(key: string): Shape;
  createShape(input: ShapeInput): Shape;
  updateShape(key: string, input: ShapeInput, options?: UpdateShapeOptions): Shape;
  deleteShape(key: string): void;
  createNote(input: CreateNoteInput): Note;
  getNote(id: string): Note;
  updateNote(id: string, patch: UpdateNoteInput): Note;
  deleteNote(id: string): void;
  queryNotes(query?: QueryNotesInput): QueryNotesResult;
}

export function openShapeStore(options: OpenShapeStoreOptions): ShapeStore {
  const client = new Database(options.file);
  client.run("PRAGMA foreign_keys = ON");
  const db = drizzle(client);

  migrate(db, { migrationsFolder: options.migrationsFolder ?? defaultMigrationsFolder });

  const seedTime = new Date().toISOString();
  db.insert(shapes)
    .values({
      key: BUILT_IN_SHAPE_KEY,
      label: "Note",
      fields: [],
      builtIn: true,
      createdAt: seedTime,
      updatedAt: seedTime,
    })
    .onConflictDoNothing()
    .run();

  const getShapeRow = (key: string): ShapeRow => {
    const row = db.select().from(shapes).where(eq(shapes.key, key)).get();
    if (row === undefined) {
      throw new ShapeNotFoundError(`Shape "${key}" was not found`);
    }
    return row;
  };

  const getNoteRow = (id: string): NoteRow => {
    const row = db.select().from(notes).where(eq(notes.id, id)).get();
    if (row === undefined) {
      throw new ShapeNotFoundError(`Note "${id}" was not found`);
    }
    return row;
  };

  const listShapes = (): Shape[] => {
    const rows = db
      .select()
      .from(shapes)
      .orderBy(sql`${shapes.builtIn} DESC`, sql`${shapes.key} ASC`)
      .all();
    return rows.map(rowToShape);
  };

  const getShape = (key: string): Shape => rowToShape(getShapeRow(key));

  const createShape = (input: ShapeInput): Shape => {
    const normalized = normalizeShapeInput(input);
    if (normalized.key === BUILT_IN_SHAPE_KEY) {
      throw new ShapeConflictError(`Shape key "${BUILT_IN_SHAPE_KEY}" is reserved`);
    }
    const existing = db.select().from(shapes).where(eq(shapes.key, normalized.key)).get();
    if (existing !== undefined) {
      throw new ShapeConflictError(`Shape "${normalized.key}" already exists`);
    }
    const now = new Date().toISOString();
    const row = {
      key: normalized.key,
      label: normalized.label,
      fields: normalized.fields,
      builtIn: false,
      createdAt: now,
      updatedAt: now,
    };
    db.insert(shapes).values(row).run();
    return rowToShape(row);
  };

  const updateShape = (
    key: string,
    input: ShapeInput,
    updateOptions: UpdateShapeOptions = {},
  ): Shape => {
    const existing = getShapeRow(key);
    if (existing.builtIn) {
      throw new ShapeConflictError(`Built-in shape "${key}" cannot be updated`);
    }
    const normalized = normalizeShapeInput(input);
    if (normalized.key !== key) {
      throw new ShapeValidationError("Shape definition is invalid", [
        { path: "key", message: "Shape key is immutable and must match the updated shape" },
      ]);
    }

    const oldByKey = new Map(existing.fields.map((field) => [field.key, field]));
    const newByKey = new Map(normalized.fields.map((field) => [field.key, field]));
    const removedFieldKeys = new Set<string>();
    const retypedFieldKeys = new Set<string>();
    const removedOptions = new Map<string, Set<string>>();

    for (const oldField of existing.fields) {
      const newField = newByKey.get(oldField.key);
      if (newField === undefined) {
        removedFieldKeys.add(oldField.key);
        continue;
      }
      if (oldField.kind !== newField.kind) {
        retypedFieldKeys.add(oldField.key);
        continue;
      }
      const removed = removedOptionsFor(oldField, newField);
      if (removed !== undefined) {
        removedOptions.set(oldField.key, removed);
      }
    }

    const affectedNotes = db.select().from(notes).where(eq(notes.shapeKey, key)).all();
    const usedChanges: string[] = [];
    for (const note of affectedNotes) {
      for (const fieldKey of removedFieldKeys) {
        if (note.fields[fieldKey] !== undefined) {
          usedChanges.push(`field "${fieldKey}"`);
        }
      }
      for (const fieldKey of retypedFieldKeys) {
        if (note.fields[fieldKey] !== undefined) {
          usedChanges.push(`field "${fieldKey}" (kind change)`);
        }
      }
      for (const [fieldKey, removed] of removedOptions) {
        const oldField = oldByKey.get(fieldKey);
        const value = note.fields[fieldKey];
        if (oldField?.kind === "select" && typeof value === "string" && removed.has(value)) {
          usedChanges.push(`option "${value}" of field "${fieldKey}"`);
        }
        if (oldField?.kind === "multiSelect" && Array.isArray(value)) {
          for (const optionKey of value) {
            if (removed.has(optionKey)) {
              usedChanges.push(`option "${optionKey}" of field "${fieldKey}"`);
            }
          }
        }
      }
    }

    if (usedChanges.length > 0 && updateOptions.destructive !== true) {
      const uniqueChanges = [...new Set(usedChanges)];
      throw new ShapeDestructiveChangeError(
        `Shape change would delete existing values (${uniqueChanges.join(", ")}); pass { destructive: true } to proceed`,
      );
    }

    const now = new Date().toISOString();
    const fieldsChanged = JSON.stringify(existing.fields) !== JSON.stringify(normalized.fields);
    const updatedRow = {
      key: existing.key,
      label: normalized.label,
      fields: normalized.fields,
      builtIn: false,
      createdAt: existing.createdAt,
      updatedAt: now,
    };

    db.transaction((tx) => {
      tx.update(shapes)
        .set({
          label: updatedRow.label,
          fields: updatedRow.fields,
          updatedAt: updatedRow.updatedAt,
        })
        .where(eq(shapes.key, key))
        .run();

      for (const note of affectedNotes) {
        const nextFields: Record<string, FieldValue> = { ...note.fields };
        let fieldsMutated = false;

        for (const fieldKey of removedFieldKeys) {
          if (fieldKey in nextFields) {
            delete nextFields[fieldKey];
            fieldsMutated = true;
          }
        }
        for (const fieldKey of retypedFieldKeys) {
          if (fieldKey in nextFields) {
            delete nextFields[fieldKey];
            fieldsMutated = true;
          }
        }
        for (const [fieldKey, removed] of removedOptions) {
          const oldField = oldByKey.get(fieldKey);
          const value = nextFields[fieldKey];
          if (oldField?.kind === "select" && typeof value === "string" && removed.has(value)) {
            delete nextFields[fieldKey];
            fieldsMutated = true;
          } else if (oldField?.kind === "multiSelect" && Array.isArray(value)) {
            const filtered = value.filter((optionKey) => !removed.has(optionKey));
            if (filtered.length !== value.length) {
              if (filtered.length === 0) {
                delete nextFields[fieldKey];
              } else {
                nextFields[fieldKey] = filtered;
              }
              fieldsMutated = true;
            }
          }
        }

        if (fieldsMutated) {
          tx.update(notes)
            .set({ fields: nextFields, updatedAt: now })
            .where(eq(notes.id, note.id))
            .run();
        }

        if (fieldsChanged) {
          tx.run(sql`DELETE FROM notes_fts WHERE note_id = ${note.id}`);
          tx.run(
            sql`INSERT INTO notes_fts (note_id, title, body, field_text) VALUES (${note.id}, ${note.title}, ${note.body}, ${buildFieldText(normalized.fields, nextFields)})`,
          );
        }
      }
    });

    return rowToShape(updatedRow);
  };

  const deleteShape = (key: string): void => {
    const existing = getShapeRow(key);
    if (existing.builtIn) {
      throw new ShapeConflictError(`Built-in shape "${key}" cannot be deleted`);
    }
    const noteRow = db
      .select({ count: sql<number>`count(*)` })
      .from(notes)
      .where(eq(notes.shapeKey, key))
      .get();
    const count = noteRow?.count ?? 0;
    if (count > 0) {
      throw new ShapeConflictError(
        `Shape "${key}" still has ${count} note${count === 1 ? "" : "s"}; delete them first`,
      );
    }
    db.delete(shapes).where(eq(shapes.key, key)).run();
  };

  const createNote = (input: CreateNoteInput): Note => {
    if (typeof input !== "object" || input === null) {
      throw new ShapeValidationError("Note input is invalid", [
        { path: "", message: "Note input must be an object" },
      ]);
    }
    const shapeKey = input.shapeKey ?? BUILT_IN_SHAPE_KEY;
    if (!isValidKey(shapeKey)) {
      throw new ShapeValidationError("Note input is invalid", [
        { path: "shapeKey", message: "Shape key must be a lowercase slug" },
      ]);
    }
    const shape = getShapeRow(shapeKey);
    const title = validateTitle(input.title);
    const body = validateBody(input.body);
    const fields = validateNoteFields(shapeKey, shape.fields, input.fields ?? {});
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.transaction((tx) => {
      tx.insert(notes)
        .values({
          id,
          shapeKey,
          title,
          body,
          fields,
          createdAt: now,
          updatedAt: now,
        })
        .run();
      tx.run(
        sql`INSERT INTO notes_fts (note_id, title, body, field_text) VALUES (${id}, ${title}, ${body}, ${buildFieldText(shape.fields, fields)})`,
      );
    });

    return {
      id,
      shapeKey,
      title,
      body,
      fields,
      createdAt: now,
      updatedAt: now,
    };
  };

  const getNote = (id: string): Note => rowToNote(getNoteRow(id));

  const updateNote = (id: string, patch: UpdateNoteInput): Note => {
    const existing = getNoteRow(id);
    const shape = getShapeRow(existing.shapeKey);
    if (typeof patch !== "object" || patch === null) {
      throw new ShapeValidationError("Note patch is invalid", [
        { path: "", message: "Note patch must be an object" },
      ]);
    }
    const title = patch.title === undefined ? existing.title : validateTitle(patch.title);
    const body = patch.body === undefined ? existing.body : validateBody(patch.body);
    const fields =
      patch.fields === undefined
        ? existing.fields
        : validateNoteFields(existing.shapeKey, shape.fields, patch.fields);
    const now = new Date().toISOString();

    db.transaction((tx) => {
      tx.update(notes).set({ title, body, fields, updatedAt: now }).where(eq(notes.id, id)).run();
      tx.run(sql`DELETE FROM notes_fts WHERE note_id = ${id}`);
      tx.run(
        sql`INSERT INTO notes_fts (note_id, title, body, field_text) VALUES (${id}, ${title}, ${body}, ${buildFieldText(shape.fields, fields)})`,
      );
    });

    return {
      id: existing.id,
      shapeKey: existing.shapeKey,
      title,
      body,
      fields,
      createdAt: existing.createdAt,
      updatedAt: now,
    };
  };

  const deleteNote = (id: string): void => {
    getNoteRow(id);
    db.transaction((tx) => {
      tx.delete(notes).where(eq(notes.id, id)).run();
      tx.run(sql`DELETE FROM notes_fts WHERE note_id = ${id}`);
    });
  };

  const queryNotes = (input: QueryNotesInput = {}): QueryNotesResult => {
    const normalized = normalizeQuery(input, (shapeKey) => getShapeRow(shapeKey).fields);
    const ftsQuery = normalized.search !== null ? buildFtsQuery(normalized.search) : null;
    const effectiveQuery =
      ftsQuery === null && normalized.search !== null
        ? { ...normalized, search: null }
        : normalized;

    const conditions: SQL[] = [];
    if (effectiveQuery.shape !== undefined) {
      conditions.push(sql`n.shape_key = ${effectiveQuery.shape}`);
    }
    if (ftsQuery !== null) {
      conditions.push(sql`notes_fts MATCH ${ftsQuery}`);
    }
    for (const filter of effectiveQuery.filters) {
      conditions.push(buildFilterCondition(filter, effectiveQuery.shapeFields));
    }

    const from =
      ftsQuery === null
        ? sql`FROM notes AS n`
        : sql`FROM notes AS n INNER JOIN notes_fts ON notes_fts.note_id = n.id`;
    const where = conditions.length === 0 ? sql`` : sql`WHERE ${sql.join(conditions, sql` AND `)}`;

    const countRows = db.all<{ total: number }>(sql`SELECT COUNT(*) AS total ${from} ${where}`);
    const total = countRows[0]?.total ?? 0;

    const orderBy = buildOrderBy(effectiveQuery);
    const rows = db.all<RawNoteRow>(
      sql`SELECT n.id AS id, n.shape_key AS shapeKey, n.title AS title, n.body AS body, n.fields AS fields, n.created_at AS createdAt, n.updated_at AS updatedAt ${from} ${where} ORDER BY ${orderBy} LIMIT ${effectiveQuery.limit} OFFSET ${effectiveQuery.offset}`,
    );

    return {
      items: rows.map(rawRowToNote),
      total,
      limit: effectiveQuery.limit,
      offset: effectiveQuery.offset,
    };
  };

  return {
    close: () => {
      client.close();
    },
    listShapes,
    getShape,
    createShape,
    updateShape,
    deleteShape,
    createNote,
    getNote,
    updateNote,
    deleteNote,
    queryNotes,
  };
}
