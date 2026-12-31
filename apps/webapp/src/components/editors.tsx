"use client";

import type { ShapeDraft, ShapeFieldDraft, NoteDraft } from "../lib/drafts.ts";
import type {
  FieldDefinition,
  FieldValue,
  Note,
  SelectOption,
  Shape,
  ValidationIssue,
} from "@ark/core";
import type { Editor as ArkEditorInstance } from "@ark/editor";

import { Editor } from "@ark/ui/react/components/editor";
import { Button } from "@ark/ui/react/ui/button";
import { Checkbox } from "@ark/ui/react/ui/checkbox";
import { Input } from "@ark/ui/react/ui/input";
import { Select } from "@ark/ui/react/ui/select";
import { Textarea } from "@ark/ui/react/ui/textarea";
import { useRef, useState } from "react";

import { FIELD_KIND_OPTIONS } from "../lib/drafts.ts";
import { booleanTriState, triStateToBoolean } from "../lib/note-fields.ts";

function issuesForField(issues: ValidationIssue[], field: FieldDefinition): ValidationIssue[] {
  return issues.filter(
    (issue) =>
      issue.field === field.key ||
      issue.path === field.key ||
      issue.path.startsWith(`fields.${field.key}`),
  );
}

interface FieldInputProps {
  field: FieldDefinition;
  value: FieldValue | undefined;
  issues: ValidationIssue[];
  disabled?: boolean;
  onChange: (value: FieldValue | undefined) => void;
}

function FieldInput({ field, value, issues, disabled = false, onChange }: FieldInputProps) {
  const fieldIssues = issuesForField(issues, field);
  const label = `${field.label}${field.required ? " *" : ""}`;
  const id = `note-field-${field.key}`;

  let control;
  if (field.kind === "text") {
    control = (
      <Input
        id={id}
        aria-label={label}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onValueChange={(next) => onChange(next === "" && !field.required ? undefined : next)}
      />
    );
  } else if (field.kind === "longText") {
    control = (
      <Textarea
        id={id}
        aria-label={label}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onValueChange={(next) => onChange(next === "" && !field.required ? undefined : next)}
      />
    );
  } else if (field.kind === "number") {
    const text = typeof value === "number" || typeof value === "string" ? String(value) : "";
    control = (
      <Input
        id={id}
        type="number"
        aria-label={label}
        value={text}
        disabled={disabled}
        onValueChange={(next) => {
          if (next.trim() === "") {
            onChange(undefined);
            return;
          }
          const parsed = Number(next);
          onChange(Number.isFinite(parsed) ? parsed : next);
        }}
      />
    );
  } else if (field.kind === "boolean") {
    const current = booleanTriState(value);
    const items = field.required
      ? [
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ]
      : [
          { value: "unset", label: "Not set" },
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ];
    control = (
      <Select.Root
        items={items}
        value={field.required && current === "unset" ? "" : current}
        onValueChange={(next) => {
          if (typeof next !== "string") {
            return;
          }
          onChange(triStateToBoolean(next === "unset" ? "unset" : next === "yes" ? "yes" : "no"));
        }}
      >
        <Select.Trigger aria-label={label} id={id} disabled={disabled}>
          <Select.Value />
        </Select.Trigger>
        <Select.Content>
          {items.map((item) => (
            <Select.Item key={item.value} value={item.value}>
              {item.label}
              <Select.ItemIndicator>✓</Select.ItemIndicator>
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
    );
  } else if (field.kind === "date") {
    control = (
      <Input
        id={id}
        type="date"
        aria-label={label}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        onValueChange={(next) => onChange(next === "" ? undefined : next)}
      />
    );
  } else if (field.kind === "select") {
    const options = field.options ?? [];
    const items = field.required
      ? options.map((option) => ({ value: option.key, label: option.label }))
      : [
          { value: "__unset__", label: "Not set" },
          ...options.map((option) => ({ value: option.key, label: option.label })),
        ];
    const current = typeof value === "string" ? value : field.required ? "" : "__unset__";
    control = (
      <Select.Root
        items={items}
        value={current}
        onValueChange={(next) =>
          onChange(typeof next === "string" && next !== "__unset__" ? next : undefined)
        }
      >
        <Select.Trigger aria-label={label} id={id} disabled={disabled}>
          <Select.Value />
        </Select.Trigger>
        <Select.Content>
          {items.map((item) => (
            <Select.Item key={item.value} value={item.value}>
              {item.label}
              <Select.ItemIndicator>✓</Select.ItemIndicator>
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
    );
  } else {
    const selected = Array.isArray(value) ? value : [];
    const options = field.options ?? [];
    control = (
      <div className="flex flex-wrap gap-3" role="group" aria-label={label}>
        {options.map((option) => (
          <label key={option.key} className="flex items-center gap-1.5 text-xs">
            <Checkbox.Root
              aria-label={`${field.label}: ${option.label}`}
              checked={selected.includes(option.key)}
              disabled={disabled}
              onCheckedChange={(next) => {
                const nextValues =
                  next === true
                    ? [...selected, option.key]
                    : selected.filter((key) => key !== option.key);
                onChange(nextValues.length === 0 && !field.required ? undefined : nextValues);
              }}
            >
              <Checkbox.Indicator>✓</Checkbox.Indicator>
            </Checkbox.Root>
            {option.label}
          </label>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-muted-foreground text-xs font-medium" htmlFor={id}>
        {field.label}
        {field.required ? " *" : ""}
      </label>
      {control}
      {fieldIssues.map((issue, index) => (
        <p key={`${issue.path}-${index}`} role="alert" className="text-destructive m-0 text-xs">
          {issue.message}
        </p>
      ))}
    </div>
  );
}

interface NoteEditorProps {
  note: Note;
  shape: Shape | undefined;
  draft: NoteDraft;
  issues: ValidationIssue[];
  theme: "light" | "dark";
  onChange: (next: NoteDraft) => void;
  onSave: () => void;
}

export function NoteEditor({
  note,
  shape,
  draft,
  issues,
  theme,
  onChange,
  onSave,
}: NoteEditorProps) {
  const editorRef = useRef<ArkEditorInstance | null>(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="border-border flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
        <span className="text-muted-foreground truncate text-xs">
          {shape?.label ?? note.shapeKey} · Note
        </span>
        <Button size="sm" onClick={onSave} disabled={!draft.dirty || draft.saveState === "saving"}>
          {draft.saveState === "saving" ? "Saving…" : "Save"}
        </Button>
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <label className="text-muted-foreground text-xs font-medium" htmlFor="note-title">
            Title
          </label>
          <Input
            id="note-title"
            aria-label="Title"
            value={draft.title}
            onValueChange={(title) =>
              onChange({ ...draft, title, dirty: true, saveState: "unsaved" })
            }
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs font-medium">Body</span>
          <div className="border-border bg-card min-h-64 overflow-hidden rounded-md border">
            <Editor
              key={note.id}
              initial={{ format: "markdown", value: draft.body }}
              mode="rich"
              sourceFormat="markdown"
              theme={theme}
              ariaLabel="Markdown body"
              className="max-h-96 min-h-64"
              onEditor={(editor) => {
                editorRef.current = editor;
              }}
              onChange={() => {
                const value = editorRef.current?.getValue("markdown");
                if (typeof value === "string") {
                  onChange({ ...draft, body: value, dirty: true, saveState: "unsaved" });
                }
              }}
            />
          </div>
        </div>
        {shape ? (
          <div className="flex flex-col gap-3">
            <h3 className="text-muted-foreground m-0 text-xs font-semibold tracking-wide uppercase">
              Fields
            </h3>
            {shape.fields.length === 0 ? (
              <p className="text-muted-foreground m-0 text-xs">This Shape has no Fields.</p>
            ) : (
              shape.fields.map((field) => (
                <FieldInput
                  key={field.key}
                  field={field}
                  value={draft.fields[field.key]}
                  issues={issues}
                  onChange={(value) =>
                    onChange({
                      ...draft,
                      fields: { ...draft.fields, [field.key]: value },
                      dirty: true,
                      saveState: "unsaved",
                    })
                  }
                />
              ))
            )}
          </div>
        ) : (
          <p className="text-destructive m-0 text-xs">The Note's Shape was not found.</p>
        )}
      </div>
    </div>
  );
}

function defaultForFieldInput(
  field: ShapeFieldDraft,
  value: FieldValue | undefined,
  onChange: (value: FieldValue | undefined) => void,
) {
  if (field.kind === "boolean") {
    const items = [
      { value: "unset", label: "Not set" },
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ];
    const current = booleanTriState(value);
    return (
      <Select.Root
        items={items}
        value={current}
        onValueChange={(next) => {
          if (typeof next !== "string") {
            return;
          }
          onChange(triStateToBoolean(next === "unset" ? "unset" : next === "yes" ? "yes" : "no"));
        }}
      >
        <Select.Trigger aria-label={`Default value for ${field.key}`}>
          <Select.Value />
        </Select.Trigger>
        <Select.Content>
          {items.map((item) => (
            <Select.Item key={item.value} value={item.value}>
              {item.label}
              <Select.ItemIndicator>✓</Select.ItemIndicator>
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
    );
  }
  if (field.kind === "select" || field.kind === "multiSelect") {
    const options = field.options;
    if (field.kind === "select") {
      const items = [
        { value: "__unset__", label: "Not set" },
        ...options.map((option) => ({ value: option.key, label: option.label })),
      ];
      return (
        <Select.Root
          items={items}
          value={typeof value === "string" ? value : "__unset__"}
          onValueChange={(next) =>
            onChange(typeof next === "string" && next !== "__unset__" ? next : undefined)
          }
        >
          <Select.Trigger aria-label={`Default value for ${field.key}`}>
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            {items.map((item) => (
              <Select.Item key={item.value} value={item.value}>
                {item.label}
                <Select.ItemIndicator>✓</Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      );
    }
    const selected = Array.isArray(value) ? value : [];
    return (
      <div className="flex flex-wrap gap-3">
        {options.map((option) => (
          <label key={option.key} className="flex items-center gap-1.5 text-xs">
            <Checkbox.Root
              aria-label={`Default ${option.label} for ${field.key}`}
              checked={selected.includes(option.key)}
              onCheckedChange={(next) => {
                const nextValues =
                  next === true
                    ? [...selected, option.key]
                    : selected.filter((key) => key !== option.key);
                onChange(nextValues.length === 0 ? undefined : nextValues);
              }}
            >
              <Checkbox.Indicator>✓</Checkbox.Indicator>
            </Checkbox.Root>
            {option.label}
          </label>
        ))}
      </div>
    );
  }
  if (field.kind === "number") {
    return (
      <Input
        type="number"
        aria-label={`Default value for ${field.key}`}
        value={typeof value === "number" || typeof value === "string" ? String(value) : ""}
        onValueChange={(next) => {
          if (next.trim() === "") {
            onChange(undefined);
            return;
          }
          const parsed = Number(next);
          onChange(Number.isFinite(parsed) ? parsed : next);
        }}
      />
    );
  }
  return (
    <Input
      type={field.kind === "date" ? "date" : "text"}
      aria-label={`Default value for ${field.key}`}
      value={typeof value === "string" ? value : ""}
      onValueChange={(next) => onChange(next === "" ? undefined : next)}
    />
  );
}

function ShapeFieldRow({
  field,
  index,
  total,
  disabled,
  onChange,
  onMove,
  onRemove,
}: {
  field: ShapeFieldDraft;
  index: number;
  total: number;
  disabled: boolean;
  onChange: (field: ShapeFieldDraft) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [newOptionKey, setNewOptionKey] = useState("");
  const [newOptionLabel, setNewOptionLabel] = useState("");

  const updateOptions = (options: SelectOption[]) => onChange({ ...field, options });
  const addOption = () => {
    const key = newOptionKey.trim();
    const label = newOptionLabel.trim();
    if (!key || !label) {
      return;
    }
    updateOptions([...field.options, { key, label }]);
    setNewOptionKey("");
    setNewOptionLabel("");
  };

  return (
    <div className="border-border bg-card flex flex-col gap-3 rounded-md border p-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-[11px] font-medium">Key</span>
          <code className="border-border bg-muted/40 rounded-sm border px-2 py-1.5 text-xs">
            {field.key}
          </code>
        </div>
        <div className="flex min-w-40 flex-1 flex-col gap-1">
          <label
            className="text-muted-foreground text-[11px] font-medium"
            htmlFor={`field-label-${field.key}`}
          >
            Label
          </label>
          <Input
            id={`field-label-${field.key}`}
            aria-label="Field label"
            value={field.label}
            disabled={disabled}
            onValueChange={(label) => onChange({ ...field, label })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-[11px] font-medium">Kind</span>
          <Select.Root
            items={FIELD_KIND_OPTIONS}
            value={field.kind}
            onValueChange={(kind) => {
              const nextKind = kind as ShapeFieldDraft["kind"];
              onChange({
                ...field,
                kind: nextKind,
                defaultValue: undefined,
                options: nextKind === "select" || nextKind === "multiSelect" ? field.options : [],
              });
            }}
          >
            <Select.Trigger aria-label={`Kind for ${field.key}`} disabled={disabled}>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {FIELD_KIND_OPTIONS.map((item) => (
                <Select.Item key={item.value} value={item.value}>
                  {item.label}
                  <Select.ItemIndicator>✓</Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </div>
        <label className="flex items-center gap-1.5 pb-1.5 text-xs">
          <Checkbox.Root
            aria-label={`Required ${field.key}`}
            checked={field.required}
            disabled={disabled}
            onCheckedChange={(next) => onChange({ ...field, required: next === true })}
          >
            <Checkbox.Indicator>✓</Checkbox.Indicator>
          </Checkbox.Root>
          Required
        </label>
        <div className="flex items-center gap-1 pb-0.5">
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled || index === 0}
            onClick={() => onMove(-1)}
            aria-label={`Move ${field.key} up`}
          >
            ↑
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled || index === total - 1}
            onClick={() => onMove(1)}
            aria-label={`Move ${field.key} down`}
          >
            ↓
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={onRemove}
            aria-label={`Remove ${field.key}`}
          >
            Remove
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-[11px] font-medium">Default value</span>
          {defaultForFieldInput(field, field.defaultValue, (defaultValue) =>
            onChange({ ...field, defaultValue }),
          )}
        </div>
      </div>
      {field.kind === "select" || field.kind === "multiSelect" ? (
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground text-[11px] font-medium">Options</span>
          {field.options.map((option, optionIndex) => (
            <div key={option.key} className="flex items-center gap-2">
              <code className="border-border bg-muted/40 rounded-sm border px-1.5 py-1 text-[11px]">
                {option.key}
              </code>
              <div className="min-w-0 flex-1">
                <Input
                  aria-label={`Option label ${option.key}`}
                  value={option.label}
                  disabled={disabled}
                  onValueChange={(label) =>
                    updateOptions(
                      field.options.map((item) =>
                        item.key === option.key ? { ...item, label } : item,
                      ),
                    )
                  }
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || optionIndex === 0}
                aria-label={`Move ${option.key} up`}
                onClick={() => {
                  const next = [...field.options];
                  const previous = next[optionIndex - 1];
                  if (previous) {
                    next[optionIndex - 1] = option;
                    next[optionIndex] = previous;
                    updateOptions(next);
                  }
                }}
              >
                ↑
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || optionIndex === field.options.length - 1}
                aria-label={`Move ${option.key} down`}
                onClick={() => {
                  const next = [...field.options];
                  const following = next[optionIndex + 1];
                  if (following) {
                    next[optionIndex + 1] = option;
                    next[optionIndex] = following;
                    updateOptions(next);
                  }
                }}
              >
                ↓
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                aria-label={`Remove option ${option.key}`}
                onClick={() =>
                  updateOptions(field.options.filter((item) => item.key !== option.key))
                }
              >
                Remove
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="New option key"
              placeholder="option-key"
              value={newOptionKey}
              disabled={disabled}
              onValueChange={setNewOptionKey}
            />
            <Input
              aria-label="New option label"
              placeholder="Option label"
              value={newOptionLabel}
              disabled={disabled}
              onValueChange={setNewOptionLabel}
            />
            <Button variant="outline" size="sm" disabled={disabled} onClick={addOption}>
              Add option
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface ShapeEditorProps {
  shape: Shape;
  draft: ShapeDraft;
  issues: ValidationIssue[];
  onChange: (next: ShapeDraft) => void;
  onSave: () => void;
}

export function ShapeEditor({ shape, draft, issues, onChange, onSave }: ShapeEditorProps) {
  const [newFieldKey, setNewFieldKey] = useState("");
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const readOnly = shape.builtIn;

  const updateFields = (fields: ShapeFieldDraft[]) => onChange({ ...draft, fields });

  const addField = () => {
    const key = newFieldKey.trim();
    const label = newFieldLabel.trim();
    if (!key || !label) {
      return;
    }
    if (draft.fields.some((field) => field.key === key)) {
      return;
    }
    updateFields([...draft.fields, { key, label, kind: "text", required: false, options: [] }]);
    setNewFieldKey("");
    setNewFieldLabel("");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="border-border flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
        <span className="text-muted-foreground truncate text-xs">
          Shape · {shape.key}
          {readOnly ? " · built-in (read-only)" : ""}
        </span>
        {!readOnly ? (
          <Button
            size="sm"
            onClick={onSave}
            disabled={!draft.dirty || draft.saveState === "saving"}
          >
            {draft.saveState === "saving" ? "Saving…" : "Save"}
          </Button>
        ) : null}
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
        {readOnly ? (
          <p className="border-border bg-muted/40 text-muted-foreground m-0 rounded-md border p-2 text-xs">
            The built-in note Shape is immutable.
          </p>
        ) : null}
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground text-xs font-medium">Key</span>
            <code className="border-border bg-muted/40 rounded-sm border px-2 py-1.5 text-xs">
              {shape.key}
            </code>
          </div>
          <div className="flex min-w-48 flex-1 flex-col gap-1">
            <label className="text-muted-foreground text-xs font-medium" htmlFor="shape-label">
              Label
            </label>
            <Input
              id="shape-label"
              aria-label="Shape label"
              value={draft.label}
              disabled={readOnly}
              onValueChange={(label) =>
                onChange({ ...draft, label, dirty: true, saveState: "unsaved" })
              }
            />
          </div>
        </div>
        {issues.length > 0 ? (
          <div className="flex flex-col gap-1">
            {issues.map((issue, index) => (
              <p
                key={`${issue.path}-${index}`}
                role="alert"
                className="text-destructive m-0 text-xs"
              >
                {issue.message}
              </p>
            ))}
          </div>
        ) : null}
        <div className="flex flex-col gap-2">
          <h3 className="text-muted-foreground m-0 text-xs font-semibold tracking-wide uppercase">
            Fields
          </h3>
          {draft.fields.length === 0 ? (
            <p className="text-muted-foreground m-0 text-xs">No Fields yet.</p>
          ) : (
            draft.fields.map((field, index) => (
              <ShapeFieldRow
                key={field.key}
                field={field}
                index={index}
                total={draft.fields.length}
                disabled={readOnly}
                onChange={(nextField) =>
                  onChange({
                    ...draft,
                    fields: draft.fields.map((item) => (item.key === field.key ? nextField : item)),
                    dirty: true,
                    saveState: "unsaved",
                  })
                }
                onMove={(direction) => {
                  const next = [...draft.fields];
                  const target = index + direction;
                  const current = next[index];
                  const swap = next[target];
                  if (current && swap) {
                    next[index] = swap;
                    next[target] = current;
                    onChange({ ...draft, fields: next, dirty: true, saveState: "unsaved" });
                  }
                }}
                onRemove={() =>
                  onChange({
                    ...draft,
                    fields: draft.fields.filter((item) => item.key !== field.key),
                    dirty: true,
                    saveState: "unsaved",
                  })
                }
              />
            ))
          )}
          {!readOnly ? (
            <div className="border-border flex flex-wrap items-end gap-2 rounded-md border border-dashed p-3">
              <div className="flex min-w-32 flex-1 flex-col gap-1">
                <label
                  className="text-muted-foreground text-[11px] font-medium"
                  htmlFor="new-field-key"
                >
                  New field key
                </label>
                <Input
                  id="new-field-key"
                  aria-label="New field key"
                  value={newFieldKey}
                  onValueChange={setNewFieldKey}
                  placeholder="pages"
                />
              </div>
              <div className="flex min-w-40 flex-1 flex-col gap-1">
                <label
                  className="text-muted-foreground text-[11px] font-medium"
                  htmlFor="new-field-label"
                >
                  New field label
                </label>
                <Input
                  id="new-field-label"
                  aria-label="New field label"
                  value={newFieldLabel}
                  onValueChange={setNewFieldLabel}
                  placeholder="Pages"
                />
              </div>
              <Button variant="outline" size="sm" onClick={addField}>
                Add Field
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
