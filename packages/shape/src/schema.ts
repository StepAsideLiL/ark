import type { FieldDefinition, FieldValue } from "./types.ts";

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const shapes = sqliteTable("shapes", {
  key: text("key").primaryKey(),
  label: text("label").notNull(),
  fields: text("fields", { mode: "json" }).$type<FieldDefinition[]>().notNull(),
  builtIn: integer("built_in", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const notes = sqliteTable("notes", {
  id: text("id").primaryKey(),
  shapeKey: text("shape_key")
    .notNull()
    .references(() => shapes.key, { onDelete: "restrict" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  fields: text("fields", { mode: "json" }).$type<Record<string, FieldValue>>().notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
