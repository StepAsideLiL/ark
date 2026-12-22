import type {
  ConversionOptions,
  ConverterTables,
  MdastContentOutput,
  ToMdastContext,
} from "../core/converters.ts";
import type { ConversionWarningCode } from "../core/types.ts";
import type { Nodes as MdastNode, Root, RootContent } from "mdast";
import type { Mark, Node as PmNode, Schema } from "prosemirror-model";

interface WarningSink {
  warn(code: ConversionWarningCode, message: string, nodeType: string): void;
}

function flattenMdastOutput(output: MdastContentOutput): MdastNode[] {
  if (!output) {
    return [];
  }
  return Array.isArray(output) ? [...output] : [output as MdastNode];
}

/**
 * Converts ProseMirror documents to mdast using only converter tables supplied
 * by extensions.
 */
export class ProseMirrorToMdastConverter {
  private readonly schema: Schema;
  private readonly tables: ConverterTables;
  private readonly warnings: WarningSink;
  private readonly markOrder: ReadonlyMap<string, number>;

  constructor(schema: Schema, tables: ConverterTables, warnings: WarningSink) {
    this.schema = schema;
    this.tables = tables;
    this.warnings = warnings;
    this.markOrder = new Map(Object.keys(schema.marks).map((name, index) => [name, index]));
  }

  /** Convert a ProseMirror document into a canonical mdast root. */
  convert(doc: PmNode): Root {
    const result = this.convertNode(doc, false);
    const first = result[0];
    if (first?.type === "root") {
      return first;
    }
    return { type: "root", children: result as RootContent[] };
  }

  private makeContext(): ToMdastContext {
    return {
      schema: this.schema,
      convert: (node) => this.convertNode(node, true),
      convertChildren: (node) => this.convertChildren(node),
      warn: (code, message, node) => {
        this.warn(code, message, node.type.name);
      },
    };
  }

  private convertChildren(node: PmNode): MdastNode[] {
    const result: MdastNode[] = [];
    for (let index = 0; index < node.childCount; index += 1) {
      const child = node.child(index);
      result.push(...this.convertNode(child, true));
    }
    return result;
  }

  private convertNode(node: PmNode, includeMarks: boolean): MdastNode[] {
    if (node.isText && !(node.text?.length ?? 0)) {
      return [];
    }

    const converter = this.tables.toMdast.nodes[node.type.name];
    if (!converter) {
      this.warn(
        "unknown-pm-node",
        `No toMdast converter for ProseMirror node "${node.type.name}"; node skipped.`,
        node.type.name,
      );
      return [];
    }

    const result = flattenMdastOutput(converter.convert(node, this.makeContext())).filter(
      (content) => !(content.type === "text" && content.value.length === 0),
    );

    if (!includeMarks || node.marks.length === 0 || result.length === 0) {
      return result;
    }

    return this.wrapMarks(result, node.marks);
  }

  private wrapMarks(content: readonly MdastNode[], marks: readonly Mark[]): MdastNode[] {
    const ordered = marks.toSorted((a, b) => {
      const rankA = this.markOrder.get(a.type.name) ?? Number.MAX_SAFE_INTEGER;
      const rankB = this.markOrder.get(b.type.name) ?? Number.MAX_SAFE_INTEGER;
      return rankB - rankA;
    });

    let current: MdastNode[] = [...content];
    for (const mark of ordered) {
      const converter = this.tables.toMdast.marks[mark.type.name];
      if (!converter) {
        this.warn(
          "missing-converter",
          `No toMdast converter for ProseMirror mark "${mark.type.name}"; mark skipped.`,
          mark.type.name,
        );
        continue;
      }
      const wrapped = flattenMdastOutput(converter.wrap(current, mark, this.makeContext())).filter(
        (node) => !(node.type === "text" && node.value.length === 0),
      );
      if (wrapped.length > 0) {
        current = wrapped;
      }
    }
    return current;
  }

  private warn(code: ConversionWarningCode, message: string, nodeType: string): void {
    this.warnings.warn(code, message, nodeType);
  }
}

/**
 * Convert a ProseMirror document to mdast using extension-provided converter
 * tables.
 */
export function proseMirrorToMdast(
  doc: PmNode,
  schema: Schema,
  tables: ConverterTables,
  options: ConversionOptions = {},
): Root {
  const warnings: WarningSink = {
    warn(code, message, nodeType) {
      options.onWarn?.({ code, message, nodeType });
    },
  };
  return new ProseMirrorToMdastConverter(schema, tables, warnings).convert(doc);
}
