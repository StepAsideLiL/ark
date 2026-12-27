import type { DemoFieldValue, FieldDraft, ShapeDraft } from "../shape-demo";
import type {
  FieldDefinition,
  Note,
  NoteFilter,
  NoteSort,
  QueryNotesResult,
  Shape,
  ShapeInput,
  SortOrder,
} from "@ark/shape";
import type { FormEvent } from "react";

import { Button } from "@ark/ui/react/ui/button";
import { useCallback, useEffect, useState } from "react";

import { PageShell } from "../components/page-shell";
import { routeForPage } from "../routes";
import {
  createNote,
  createShape,
  deleteNote,
  fetchShapes,
  queryNotes,
  ShapeApiError,
} from "../shape-api";
import {
  coerceDraftFields,
  draftToShapeInput,
  emptyFieldDraft,
  emptyShapeDraft,
  fieldKindOptions,
  initialNoteValues,
} from "../shape-demo";

const inputClass =
  "border-border bg-background text-foreground h-9 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40";
const textareaClass =
  "border-border bg-background text-foreground w-full rounded-lg border px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40";
const selectClass = inputClass;
const labelClass = "text-muted-foreground flex flex-col gap-1 text-xs font-medium";
const cardClass =
  "border-border bg-card text-card-foreground rounded-xl border p-4 shadow-sm md:p-6";

type SortKey = "updatedAt" | "createdAt" | "title" | `field:${string}`;

function describeError(error: unknown): string {
  if (error instanceof ShapeApiError) {
    if (error.issues && error.issues.length > 0) {
      return `${error.message}: ${error.issues.map((issue) => issue.message).join("; ")}`;
    }
    return error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

function optionLabel(field: FieldDefinition, value: string): string {
  return field.options?.find((option) => option.key === value)?.label ?? value;
}

function formatFieldValue(
  field: FieldDefinition,
  value: string | number | boolean | string[],
): string {
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (Array.isArray(value)) {
    return value.map((key) => optionLabel(field, key)).join(", ");
  }
  if (field.kind === "select") {
    return optionLabel(field, String(value));
  }
  return String(value);
}

function sortKeyForField(fieldKey: string): SortKey {
  return `field:${fieldKey}`;
}

function sortForQuery(sortKey: SortKey): NoteSort {
  if (sortKey.startsWith("field:")) {
    return { field: sortKey.slice("field:".length) };
  }
  return sortKey as "updatedAt" | "createdAt" | "title";
}

function filterValueForField(field: FieldDefinition, raw: string): string | number | boolean {
  if (field.kind === "boolean") {
    return raw === "true";
  }
  if (field.kind === "number") {
    return Number(raw);
  }
  return raw;
}

interface NoteFieldControlProps {
  field: FieldDefinition;
  value: DemoFieldValue;
  onChange: (value: DemoFieldValue) => void;
}

function NoteFieldControl({ field, value, onChange }: NoteFieldControlProps) {
  const id = `note-field-${field.key}`;

  if (field.kind === "boolean") {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          id={id}
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          className="border-border accent-primary size-4 rounded border"
        />
        <span>{field.label}</span>
        {field.required ? <span className="text-muted-foreground">*</span> : null}
      </label>
    );
  }

  if (field.kind === "multiSelect") {
    const selected = Array.isArray(value) ? value : [];
    return (
      <fieldset className="border-border flex flex-col gap-2 rounded-lg border p-2.5">
        <legend className="text-muted-foreground px-1 text-xs font-medium">
          {field.label}
          {field.required ? " *" : ""}
        </legend>
        <div className="flex flex-wrap gap-3">
          {field.options?.map((option) => (
            <label key={option.key} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={selected.includes(option.key)}
                onChange={(event) => {
                  if (event.target.checked) {
                    onChange([...selected, option.key]);
                  } else {
                    onChange(selected.filter((key) => key !== option.key));
                  }
                }}
                className="border-border accent-primary size-4 rounded border"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  if (field.kind === "select") {
    return (
      <label className={labelClass} htmlFor={id}>
        <span>
          {field.label}
          {field.required ? " *" : ""}
        </span>
        <select
          id={id}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className={selectClass}
        >
          <option value="">Choose…</option>
          {field.options?.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.kind === "longText") {
    return (
      <label className={labelClass} htmlFor={id}>
        <span>
          {field.label}
          {field.required ? " *" : ""}
        </span>
        <textarea
          id={id}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          rows={2}
          className={textareaClass}
        />
      </label>
    );
  }

  const type = field.kind === "number" ? "number" : field.kind === "date" ? "date" : "text";
  return (
    <label className={labelClass} htmlFor={id}>
      <span>
        {field.label}
        {field.required ? " *" : ""}
      </span>
      <input
        id={id}
        type={type}
        step={field.kind === "number" ? "any" : undefined}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </label>
  );
}

export function ShapePage() {
  const route = routeForPage("shape");
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [queryResult, setQueryResult] = useState<QueryNotesResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [shapeDraft, setShapeDraft] = useState<ShapeDraft>(emptyShapeDraft);
  const [noteShapeKey, setNoteShapeKey] = useState("note");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteValues, setNoteValues] = useState<Record<string, DemoFieldValue>>({});

  const [search, setSearch] = useState("");
  const [shapeFilter, setShapeFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("updatedAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [filterField, setFilterField] = useState("");
  const [filterOp, setFilterOp] = useState("eq");
  const [filterRawValue, setFilterRawValue] = useState("");

  const refresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchShapes()
      .then((nextShapes) => {
        if (!cancelled) {
          setShapes(nextShapes);
        }
        return undefined;
      })
      .catch((unknownError: unknown) => {
        if (!cancelled) {
          setError(describeError(unknownError));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const queryShape =
    shapeFilter === "all" ? undefined : shapes.find((shape) => shape.key === shapeFilter);
  const noteShape = shapes.find((shape) => shape.key === noteShapeKey);

  useEffect(() => {
    let cancelled = false;
    const filters: NoteFilter[] = [];
    if (queryShape && filterField && filterRawValue.trim().length > 0) {
      const field = queryShape.fields.find((item) => item.key === filterField);
      if (field) {
        filters.push({
          field: filterField,
          op: filterOp as NoteFilter["op"],
          value: filterValueForField(field, filterRawValue),
        });
      }
    }

    queryNotes({
      search,
      shape: shapeFilter === "all" ? undefined : shapeFilter,
      filters,
      sort: sortForQuery(sortKey),
      order: sortOrder,
      limit: 50,
      offset: 0,
    })
      .then((result) => {
        if (!cancelled) {
          setQueryResult(result);
        }
        return undefined;
      })
      .catch((unknownError: unknown) => {
        if (!cancelled) {
          setError(describeError(unknownError));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    search,
    shapeFilter,
    sortKey,
    sortOrder,
    filterField,
    filterOp,
    filterRawValue,
    queryShape,
    refreshTick,
  ]);

  const handleShapeFilterChange = (next: string) => {
    setShapeFilter(next);
    setFilterField("");
    setFilterRawValue("");
    if (next === "all") {
      if (sortKey.startsWith("field:")) {
        setSortKey("updatedAt");
      }
      return;
    }
    const shape = shapes.find((item) => item.key === next);
    if (sortKey.startsWith("field:")) {
      const fieldKey = sortKey.slice("field:".length);
      if (!shape?.fields.some((field) => field.key === fieldKey)) {
        setSortKey("updatedAt");
      }
    }
  };

  const handleNoteShapeChange = (next: string) => {
    setNoteShapeKey(next);
    const shape = shapes.find((item) => item.key === next);
    setNoteValues(initialNoteValues(shape));
  };

  const handleCreateShape = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const input: ShapeInput = draftToShapeInput(shapeDraft);
      await createShape(input);
      setShapeDraft(emptyShapeDraft());
      setError(null);
      refresh();
    } catch (unknownError) {
      setError(describeError(unknownError));
    }
  };

  const handleCreateNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const fields = coerceDraftFields(noteShape, noteValues);
      await createNote({
        shapeKey: noteShapeKey,
        title: noteTitle,
        body: noteBody,
        fields,
      });
      setNoteTitle("");
      setNoteBody("");
      setNoteValues(initialNoteValues(noteShape));
      setError(null);
      refresh();
    } catch (unknownError) {
      setError(describeError(unknownError));
    }
  };

  const handleDeleteNote = async (note: Note) => {
    try {
      await deleteNote(note.id);
      setError(null);
      refresh();
    } catch (unknownError) {
      setError(describeError(unknownError));
    }
  };

  const updateDraftField = (index: number, patch: Partial<FieldDraft>) => {
    setShapeDraft((current) => ({
      ...current,
      fields: current.fields.map((field, fieldIndex) =>
        fieldIndex === index ? { ...field, ...patch } : field,
      ),
    }));
  };

  const sortOptions: Array<{ value: SortKey; label: string }> = [
    { value: "updatedAt", label: "Updated" },
    { value: "createdAt", label: "Created" },
    { value: "title", label: "Title" },
    ...(queryShape?.fields.map((field) => ({
      value: sortKeyForField(field.key),
      label: `${field.label} (field)`,
    })) ?? []),
  ];

  const filterFieldDef = queryShape?.fields.find((field) => field.key === filterField);
  const filterOps =
    filterFieldDef?.kind === "text" || filterFieldDef?.kind === "longText"
      ? ["eq", "contains"]
      : filterFieldDef?.kind === "multiSelect"
        ? ["contains"]
        : filterFieldDef?.kind === "number" || filterFieldDef?.kind === "date"
          ? ["eq", "lt", "lte", "gt", "gte"]
          : ["eq"];

  return (
    <PageShell
      breadcrumb={`${route.package} / ${route.label}`}
      title={route.title}
      description="Create Shapes, compose Notes with custom Fields, then search and query them through SQLite FTS5."
    >
      {error && (
        <div
          className="border-destructive/40 bg-destructive/10 text-foreground flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
          role="alert"
        >
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => setError(null)}>
            Dismiss
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className={cardClass} aria-label="Shapes">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="m-0 text-base font-semibold">Shapes</h2>
              <span className="text-muted-foreground font-mono text-xs">
                {shapes.length} defined
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {shapes.map((shape) => (
                <article
                  key={shape.key}
                  className="border-border bg-muted/25 rounded-lg border p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold">{shape.key}</span>
                    <span className="text-muted-foreground text-sm">{shape.label}</span>
                    {shape.builtIn ? (
                      <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[11px] font-medium">
                        built-in
                      </span>
                    ) : null}
                  </div>
                  {shape.fields.length === 0 ? (
                    <p className="text-muted-foreground m-0 mt-2 text-xs">
                      No custom Fields. Every Note has a title and optional body.
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {shape.fields.map((field) => (
                        <span
                          key={field.key}
                          className="border-border bg-background rounded-md border px-2 py-1 font-mono text-[11px]"
                        >
                          {field.key} · {field.kind}
                          {field.required ? " *" : ""}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className={cardClass} aria-label="Create Shape">
            <h2 className="m-0 mb-3 text-base font-semibold">Create Shape</h2>
            <form className="flex flex-col gap-3" onSubmit={handleCreateShape}>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  <span>Shape key</span>
                  <input
                    value={shapeDraft.key}
                    onChange={(event) =>
                      setShapeDraft((current) => ({ ...current, key: event.target.value }))
                    }
                    placeholder="book"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  <span>Label</span>
                  <input
                    value={shapeDraft.label}
                    onChange={(event) =>
                      setShapeDraft((current) => ({ ...current, label: event.target.value }))
                    }
                    placeholder="Book"
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="flex flex-col gap-2.5">
                {shapeDraft.fields.map((field, index) => (
                  <div
                    key={index}
                    className="border-border bg-muted/20 flex flex-col gap-2 rounded-lg border p-2.5"
                  >
                    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                      <input
                        aria-label={`Field ${index + 1} key`}
                        value={field.key}
                        onChange={(event) => updateDraftField(index, { key: event.target.value })}
                        placeholder="field_key"
                        className={inputClass}
                      />
                      <input
                        aria-label={`Field ${index + 1} label`}
                        value={field.label}
                        onChange={(event) => updateDraftField(index, { label: event.target.value })}
                        placeholder="Field label"
                        className={inputClass}
                      />
                      <select
                        aria-label={`Field ${index + 1} kind`}
                        value={field.kind}
                        onChange={(event) =>
                          updateDraftField(index, {
                            kind: event.target.value as FieldDraft["kind"],
                          })
                        }
                        className={selectClass}
                      >
                        {fieldKindOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(event) =>
                            updateDraftField(index, { required: event.target.checked })
                          }
                          className="border-border accent-primary size-3.5 rounded border"
                        />
                        Required
                      </label>
                      {shapeDraft.fields.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setShapeDraft((current) => ({
                              ...current,
                              fields: current.fields.filter(
                                (_, fieldIndex) => fieldIndex !== index,
                              ),
                            }))
                          }
                        >
                          Remove field
                        </Button>
                      ) : null}
                    </div>
                    {field.kind === "select" || field.kind === "multiSelect" ? (
                      <label className={labelClass}>
                        <span>Options (key=Label, comma separated)</span>
                        <input
                          value={field.optionsText}
                          onChange={(event) =>
                            updateDraftField(index, { optionsText: event.target.value })
                          }
                          placeholder="reading=Reading, finished=Finished"
                          className={inputClass}
                        />
                      </label>
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setShapeDraft((current) => ({
                      ...current,
                      fields: [...current.fields, emptyFieldDraft()],
                    }))
                  }
                >
                  Add field
                </Button>
                <Button type="submit" size="sm">
                  Create Shape
                </Button>
              </div>
            </form>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section className={cardClass} aria-label="Search and query">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 text-base font-semibold">Search & Query</h2>
              <span className="text-muted-foreground font-mono text-xs">
                {queryResult
                  ? `${queryResult.total} match${queryResult.total === 1 ? "" : "es"}`
                  : "loading…"}
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_140px_160px_100px]">
              <label className={labelClass}>
                <span>Full-text search</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder='dune, "political intrigue", des…'
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                <span>Shape</span>
                <select
                  value={shapeFilter}
                  onChange={(event) => handleShapeFilterChange(event.target.value)}
                  className={selectClass}
                >
                  <option value="all">All</option>
                  {shapes.map((shape) => (
                    <option key={shape.key} value={shape.key}>
                      {shape.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                <span>Sort</span>
                <select
                  value={sortKey}
                  onChange={(event) => setSortKey(event.target.value as SortKey)}
                  className={selectClass}
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                <span>Order</span>
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                  className={selectClass}
                >
                  <option value="desc">Desc</option>
                  <option value="asc">Asc</option>
                </select>
              </label>
            </div>

            {queryShape && queryShape.fields.length > 0 ? (
              <div className="mt-3 grid gap-2.5 sm:grid-cols-[1fr_120px_1fr]">
                <label className={labelClass}>
                  <span>Field filter</span>
                  <select
                    value={filterField}
                    onChange={(event) => {
                      const next = event.target.value;
                      setFilterField(next);
                      setFilterRawValue("");
                      const field = queryShape.fields.find((item) => item.key === next);
                      if (field?.kind === "text" || field?.kind === "longText") {
                        setFilterOp("contains");
                      } else {
                        setFilterOp("eq");
                      }
                    }}
                    className={selectClass}
                  >
                    <option value="">No field filter</option>
                    {queryShape.fields.map((field) => (
                      <option key={field.key} value={field.key}>
                        {field.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  <span>Operator</span>
                  <select
                    value={filterOp}
                    onChange={(event) => setFilterOp(event.target.value)}
                    disabled={!filterField}
                    className={selectClass}
                  >
                    {filterOps.map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  <span>Value</span>
                  <input
                    value={filterRawValue}
                    onChange={(event) => setFilterRawValue(event.target.value)}
                    disabled={!filterField}
                    placeholder="filter value"
                    className={inputClass}
                  />
                </label>
              </div>
            ) : null}
          </section>

          <section className={cardClass} aria-label="Create Note">
            <h2 className="m-0 mb-3 text-base font-semibold">Create Note</h2>
            <form className="flex flex-col gap-3" onSubmit={handleCreateNote}>
              <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                <label className={labelClass}>
                  <span>Shape</span>
                  <select
                    value={noteShapeKey}
                    onChange={(event) => handleNoteShapeChange(event.target.value)}
                    className={selectClass}
                  >
                    {shapes.map((shape) => (
                      <option key={shape.key} value={shape.key}>
                        {shape.label} ({shape.key})
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  <span>Title</span>
                  <input
                    value={noteTitle}
                    onChange={(event) => setNoteTitle(event.target.value)}
                    placeholder="Note title"
                    className={inputClass}
                  />
                </label>
              </div>
              <label className={labelClass}>
                <span>Body (Markdown)</span>
                <textarea
                  value={noteBody}
                  onChange={(event) => setNoteBody(event.target.value)}
                  rows={2}
                  placeholder="Optional markdown body"
                  className={textareaClass}
                />
              </label>
              {noteShape && noteShape.fields.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {noteShape.fields.map((field) => (
                    <NoteFieldControl
                      key={field.key}
                      field={field}
                      value={noteValues[field.key] ?? initialNoteValues(noteShape)[field.key] ?? ""}
                      onChange={(value) =>
                        setNoteValues((current) => ({ ...current, [field.key]: value }))
                      }
                    />
                  ))}
                </div>
              ) : null}
              <div className="flex justify-end">
                <Button type="submit" size="sm">
                  Create Note
                </Button>
              </div>
            </form>
          </section>

          <section className={cardClass} aria-label="Notes">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="m-0 text-base font-semibold">Notes</h2>
              <span className="text-muted-foreground font-mono text-xs">
                {queryResult ? `${queryResult.items.length} shown` : "loading…"}
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {queryResult && queryResult.items.length === 0 ? (
                <p className="text-muted-foreground m-0 text-sm">No Notes match this query.</p>
              ) : null}
              {queryResult?.items.map((note) => {
                const shape = shapes.find((item) => item.key === note.shapeKey);
                const fieldEntries = Object.entries(note.fields);
                return (
                  <article
                    key={note.id}
                    className="border-border bg-muted/20 rounded-lg border p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="m-0 text-sm font-semibold">{note.title}</h3>
                          <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 font-mono text-[11px]">
                            {note.shapeKey}
                          </span>
                        </div>
                        {note.body.length > 0 ? (
                          <p className="text-muted-foreground m-0 mt-1 line-clamp-2 text-sm">
                            {note.body}
                          </p>
                        ) : null}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          void handleDeleteNote(note);
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                    {fieldEntries.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {fieldEntries.map(([key, value]) => {
                          const field = shape?.fields.find((item) => item.key === key);
                          return (
                            <span
                              key={key}
                              className="border-border bg-background rounded-md border px-2 py-1 font-mono text-[11px]"
                            >
                              {field?.label ?? key}:{" "}
                              {field ? formatFieldValue(field, value) : String(value)}
                            </span>
                          );
                        })}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </PageShell>
  );
}

export default ShapePage;
