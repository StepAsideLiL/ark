import type {
  ConversionOptions,
  ConverterTables,
  FromMdastContext,
  FromMdastConverter,
  FromMdastMarkConverter,
  FromMdastNodeConverter,
  MdastParentNode,
  PmNodeOutput,
} from "../core/converters.ts";
import type { ConversionWarningCode } from "../core/types.ts";
import type { Nodes as MdastNode, Root } from "mdast";
import type { Attrs, Mark, Node as PmNode, Schema } from "prosemirror-model";

interface WarningSink {
  warn(code: ConversionWarningCode, message: string, nodeType: string): void;
}

function isMdastParent(node: MdastNode): node is MdastParentNode {
  return "children" in node && Array.isArray((node as { children?: unknown }).children);
}

function flattenOutput(output: PmNodeOutput): PmNode[] {
  if (!output) {
    return [];
  }
  return Array.isArray(output) ? [...output] : [output as PmNode];
}

function hasIdenticalMarks(a: readonly Mark[], b: readonly Mark[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((mark) => b.some((other) => mark.eq(other)));
}

/**
 * Converts mdast to ProseMirror using only converter tables supplied by
 * extensions.
 */
export class MdastToProseMirrorConverter {
  private readonly schema: Schema;
  private readonly tables: ConverterTables;
  private readonly warnings: WarningSink;

  constructor(schema: Schema, tables: ConverterTables, warnings: WarningSink) {
    this.schema = schema;
    this.tables = tables;
    this.warnings = warnings;
  }

  /** Convert a canonical mdast root into a ProseMirror document node. */
  convert(root: Root): PmNode {
    const converter = this.tables.fromMdast.root;
    if (!converter) {
      throw new Error(
        'No fromMdast converter for mdast "root". Include documentExtension() in the extension list.',
      );
    }
    const nodes = this.convertNode(root, converter, "block");
    const first = nodes[0];
    if (!first) {
      throw new Error('The fromMdast converter for mdast "root" produced no ProseMirror node.');
    }
    if (nodes.length > 1) {
      throw new Error(
        'The fromMdast converter for mdast "root" must produce exactly one top-level ProseMirror node.',
      );
    }
    return first;
  }

  private makeContext(kind: "block" | "inline"): FromMdastContext {
    return {
      schema: this.schema,
      kind,
      node: (type, attrs, content, marks) => this.createNode(type, attrs, content, marks),
      text: (value, marks) => this.createText(value, marks),
      mark: (name, attrs) => this.createMark(name, attrs),
      applyMark: (nodes, name, attrs) => this.applyMark(nodes, name, attrs),
      convert: (node, targetKind) => this.convertAny(node, targetKind ?? kind),
      convertChildren: (parent, childKind) => this.convertChildren(parent, childKind),
      warn: (code, message, node) => {
        this.warn(code, message, node.type);
      },
    };
  }

  private convertAny(node: MdastNode, kind: "block" | "inline"): PmNode[] {
    const converter = this.tables.fromMdast[node.type];
    if (!converter) {
      return this.convertUnknown(node, kind);
    }
    return this.convertNode(node, converter, kind);
  }

  private convertNode(
    node: MdastNode,
    converter: FromMdastConverter,
    kind: "block" | "inline",
  ): PmNode[] {
    if (converter.kind === "mark") {
      return this.convertMarkNode(node, converter, kind);
    }
    return this.convertRegularNode(node, converter, kind);
  }

  private convertRegularNode(
    node: MdastNode,
    converter: FromMdastNodeConverter,
    kind: "block" | "inline",
  ): PmNode[] {
    const ctx = this.makeContext(kind);

    if (converter.convert) {
      return this.normalizeNodes(flattenOutput(converter.convert(node, ctx)));
    }

    const typeName =
      typeof converter.pmType === "function" ? converter.pmType(node) : converter.pmType;
    const nodeType = this.schema.nodes[typeName];
    if (!nodeType) {
      this.warn("missing-converter", `Unknown ProseMirror node type "${typeName}"`, node.type);
      return [];
    }

    const attrs = converter.attrs?.(node) ?? null;
    const contentMode = converter.content ?? (isMdastParent(node) ? "block" : "none");
    const content =
      contentMode === "none" || !isMdastParent(node) ? [] : this.convertChildren(node, contentMode);

    const pmNode = nodeType.createAndFill(attrs, content);
    if (!pmNode) {
      throw new Error(
        `Could not create ProseMirror node "${typeName}" for mdast node "${node.type}". Check the schema content expression and converter output.`,
      );
    }
    return [pmNode];
  }

  private convertMarkNode(
    node: MdastNode,
    converter: FromMdastMarkConverter,
    kind: "block" | "inline",
  ): PmNode[] {
    const ctx = this.makeContext(kind);
    if (converter.convert) {
      return this.normalizeNodes(flattenOutput(converter.convert(node, ctx)));
    }

    if (!isMdastParent(node)) {
      this.warn(
        "missing-converter",
        `Mark converter for mdast node "${node.type}" requires either children or a custom convert function.`,
        node.type,
      );
      return [];
    }

    const attrs = converter.attrs?.(node) ?? null;
    const children = this.convertChildren(node, "inline");
    return this.normalizeNodes([...this.applyMark(children, converter.markType, attrs)]);
  }

  private convertChildren(parent: MdastParentNode, kind: "block" | "inline"): PmNode[] {
    const result: PmNode[] = [];
    for (const child of parent.children) {
      result.push(...this.convertAny(child, kind));
    }
    return this.normalizeNodes(result);
  }

  private convertUnknown(node: MdastNode, kind: "block" | "inline"): PmNode[] {
    const targetType = kind === "inline" ? "unknown_inline" : "unknown_block";
    this.warn(
      "unknown-mdast-node",
      `No fromMdast converter for mdast node "${node.type}"; preserving it in "${targetType}".`,
      node.type,
    );

    const nodeType = this.schema.nodes[targetType];
    if (!nodeType) {
      this.warn(
        "missing-converter",
        `Schema is missing "${targetType}" node; mdast node "${node.type}" was dropped.`,
        node.type,
      );
      return [];
    }

    const preserved = nodeType.createAndFill({ mdast: node });
    if (!preserved) {
      this.warn(
        "missing-converter",
        `Could not create "${targetType}" for mdast node "${node.type}".`,
        node.type,
      );
      return [];
    }
    return [preserved];
  }

  private createNode(
    type: string,
    attrs?: Attrs | null,
    content?: readonly PmNode[] | null,
    marks?: readonly Mark[] | null,
  ): PmNode {
    const nodeType = this.schema.nodes[type];
    if (!nodeType) {
      throw new Error(`Unknown ProseMirror node type "${type}".`);
    }
    const normalizedContent = content ? this.normalizeNodes([...content]) : [];
    const node = nodeType.createAndFill(attrs ?? null, normalizedContent, marks ?? undefined);
    if (!node) {
      throw new Error(`Could not create ProseMirror node "${type}" with the supplied content.`);
    }
    return node;
  }

  private createText(value: string, marks?: readonly Mark[] | null): PmNode | null {
    if (value.length === 0) {
      return null;
    }
    return this.schema.text(value, marks ?? undefined);
  }

  private createMark(name: string, attrs?: Attrs | null): Mark {
    const markType = this.schema.marks[name];
    if (!markType) {
      throw new Error(`Unknown ProseMirror mark type "${name}".`);
    }
    return markType.create(attrs ?? null);
  }

  private applyMark(
    nodes: readonly PmNode[],
    name: string,
    attrs?: Attrs | null,
  ): readonly PmNode[] {
    const mark = this.createMark(name, attrs);
    return nodes.map((node) => {
      return node.mark(mark.addToSet(node.marks));
    });
  }

  private normalizeNodes(nodes: readonly PmNode[]): PmNode[] {
    const result: PmNode[] = [];
    for (const node of nodes) {
      if (node.isText) {
        const text = node.text ?? "";
        if (text.length === 0) {
          continue;
        }
        const previous = result.at(-1);
        if (
          previous?.isText &&
          previous.type === node.type &&
          hasIdenticalMarks(previous.marks, node.marks)
        ) {
          const merged = `${previous.text ?? ""}${text}`;
          result[result.length - 1] = this.schema.text(merged, previous.marks);
          continue;
        }
      }
      result.push(node);
    }
    return result;
  }

  private warn(code: ConversionWarningCode, message: string, nodeType: string): void {
    this.warnings.warn(code, message, nodeType);
  }
}

/**
 * Convert mdast to a ProseMirror document using extension-provided converter
 * tables.
 */
export function mdastToProseMirror(
  root: Root,
  schema: Schema,
  tables: ConverterTables,
  options: ConversionOptions = {},
): PmNode {
  const warnings: WarningSink = {
    warn(code, message, nodeType) {
      options.onWarn?.({ code, message, nodeType });
    },
  };
  return new MdastToProseMirrorConverter(schema, tables, warnings).convert(root);
}
