/**
 * Framework-agnostic data layer for ARK Shapes and Notes.
 *
 * @module @ark/shape
 */

export {
  ShapeConflictError,
  ShapeDestructiveChangeError,
  ShapeError,
  ShapeNotFoundError,
  ShapeValidationError,
  type ShapeErrorCode,
} from "./errors.ts";
export { openShapeStore, type ShapeStore } from "./store.ts";
export type {
  CreateNoteInput,
  FieldDefinition,
  FieldDefinitionInput,
  FieldKind,
  FieldValue,
  FilterOperator,
  Note,
  NoteFilter,
  NoteSort,
  OpenShapeStoreOptions,
  QueryNotesInput,
  QueryNotesResult,
  SelectOption,
  Shape,
  ShapeInput,
  SortOrder,
  UpdateNoteInput,
  UpdateShapeOptions,
  ValidationIssue,
} from "./types.ts";
