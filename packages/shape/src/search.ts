import type { FieldDefinition, FieldValue } from "./types.ts";

interface QueryToken {
  text: string;
  phrase: boolean;
}

function parseQueryTokens(input: string): QueryToken[] {
  const tokens: QueryToken[] = [];
  let index = 0;
  while (index < input.length) {
    while (index < input.length && /\s/.test(input[index] ?? "")) {
      index += 1;
    }
    if (index >= input.length) {
      break;
    }
    if (input[index] === '"') {
      index += 1;
      let text = "";
      while (index < input.length) {
        const char = input[index];
        if (char === '"') {
          if (input[index + 1] === '"') {
            text += '"';
            index += 2;
            continue;
          }
          index += 1;
          break;
        }
        text += char;
        index += 1;
      }
      if (text.trim().length > 0) {
        tokens.push({ text: text.trim(), phrase: true });
      }
    } else {
      let text = "";
      while (index < input.length && !/\s/.test(input[index] ?? "")) {
        text += input[index];
        index += 1;
      }
      if (text.length > 0) {
        tokens.push({ text, phrase: false });
      }
    }
  }
  return tokens;
}

export function buildFtsQuery(search: string): string | null {
  const tokens = parseQueryTokens(search);
  if (tokens.length === 0) {
    return null;
  }
  const parts = tokens.map((token, index) => {
    const escaped = token.text.replaceAll('"', '""');
    const quoted = `"${escaped}"`;
    if (!token.phrase && index === tokens.length - 1) {
      return `${quoted}*`;
    }
    return quoted;
  });
  return parts.join(" AND ");
}

function isTextualField(field: FieldDefinition): boolean {
  return (
    field.kind === "text" ||
    field.kind === "longText" ||
    field.kind === "select" ||
    field.kind === "multiSelect"
  );
}

export function buildFieldText(
  fields: FieldDefinition[],
  values: Record<string, FieldValue>,
): string {
  const parts: string[] = [];
  for (const field of fields) {
    if (!isTextualField(field)) {
      continue;
    }
    const value = values[field.key];
    if (value === undefined) {
      continue;
    }
    if (typeof value === "string") {
      if (field.kind === "select") {
        const option = field.options?.find((candidate) => candidate.key === value);
        parts.push(value);
        if (option !== undefined) {
          parts.push(option.label);
        }
      } else {
        parts.push(value);
      }
    } else if (Array.isArray(value)) {
      for (const optionKey of value) {
        parts.push(optionKey);
        const option = field.options?.find((candidate) => candidate.key === optionKey);
        if (option !== undefined) {
          parts.push(option.label);
        }
      }
    }
  }
  return parts.join(" ");
}
