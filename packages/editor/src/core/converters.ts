import type { ConversionWarningCode } from "./types.ts";
import type { Nodes as MdastNode, Root } from "mdast";
import type { Attrs, Mark, Node as PmNode, Schema } from "prosemirror-model";

/** An mdast node known to have children (parent-like). */
export type MdastParentNode = MdastNode & { readonly children: readonly MdastNode[] };

/** Context passed to `fromMdast` conversion entries. */
export interface FromMdastContext {
  /** Resolved ProseMirror schema. */
  readonly schema: Schema;
  /** Whether the caller currently expects block or inline content. */
  readonly kind: "block" | "inline";

  /** Create a ProseMirror node, filling required content when needed. */
  node(
    type: string,
    attrs?: Attrs | null,
    content?: readonly PmNode[] | null,
    marks?: readonly Mark[] | null,
  ): PmNode;

  /** Create a non-empty ProseMirror text node, or `null` for empty text. */
  text(value: string, marks?: readonly Mark[] | null): PmNode | null;

  /** Create a ProseMirror mark by schema name and attributes. */
  mark(name: string, attrs?: Attrs | null): Mark;

  /** Add a mark to every inline node in `nodes`. */
  applyMark(nodes: readonly PmNode[], name: string, attrs?: Attrs | null): readonly PmNode[];

  /** Convert one mdast node in the given content mode. */
  convert(node: MdastNode, kind?: "block" | "inline"): readonly PmNode[];

  /** Convert the children of an mdast parent. */
  convertChildren(parent: MdastParentNode, kind: "block" | "inline"): readonly PmNode[];

  /** Emit a conversion warning. */
  warn(code: ConversionWarningCode, message: string, node: MdastNode): void;
}

/** Context passed to `toMdast` conversion entries. */
export interface ToMdastContext {
  /** Resolved ProseMirror schema. */
  readonly schema: Schema;

  /** Convert a ProseMirror node to mdast, including its marks. */
  convert(node: PmNode): MdastNode[];

  /** Convert the children of a ProseMirror node to mdast. */
  convertChildren(node: PmNode): MdastNode[];

  /** Emit a conversion warning. */
  warn(code: ConversionWarningCode, message: string, node: PmNode): void;
}

/** Result of converting one mdast node to ProseMirror content. */
export type PmNodeOutput = PmNode | readonly PmNode[] | null | undefined;

/** Result of converting one ProseMirror node to mdast content. */
export type MdastContentOutput = MdastNode | readonly MdastNode[] | null | undefined;

/** Converter entry for an mdast node that becomes a ProseMirror node. */
export interface FromMdastNodeConverter<TNode extends MdastNode = MdastNode> {
  readonly kind?: "node";
  /** Target ProseMirror node type name, or a function choosing one. */
  readonly pmType: string | ((node: TNode) => string);
  /** Map mdast fields to ProseMirror node attributes. */
  readonly attrs?: (node: TNode) => Attrs | null | undefined;
  /**
   * How to convert children for container nodes.
   *
   * Defaults to `"block"` when the mdast node has children and `"none"`
   * otherwise. Ignored when {@link convert} is provided.
   */
  readonly content?: "block" | "inline" | "none";
  /** Custom conversion escape hatch. */
  readonly convert?: (node: TNode, ctx: FromMdastContext) => PmNodeOutput;
}

/** Converter entry for an mdast node that becomes a ProseMirror mark. */
export interface FromMdastMarkConverter<TNode extends MdastNode = MdastNode> {
  readonly kind: "mark";
  /** Target ProseMirror mark type name. */
  readonly markType: string;
  /** Map mdast fields to ProseMirror mark attributes. */
  readonly attrs?: (node: TNode) => Attrs | null | undefined;
  /**
   * Custom conversion for marks whose mdast node is not a parent.
   *
   * When omitted, the entry converts `node.children` as inline content and
   * applies the mark to every resulting inline node.
   */
  readonly convert?: (node: TNode, ctx: FromMdastContext) => PmNodeOutput;
}

/** A converter from an mdast node type to ProseMirror. */
export type FromMdastConverter = FromMdastNodeConverter | FromMdastMarkConverter;

/** Converter entry for a ProseMirror node type that becomes mdast. */
export interface ToMdastNodeConverter<TNode extends PmNode = PmNode> {
  readonly kind?: "node";
  /** Name of the mdast node type this converter produces. */
  readonly mdastType: string;
  /** Convert the ProseMirror node into mdast content. */
  readonly convert: (node: TNode, ctx: ToMdastContext) => MdastContentOutput;
}

/** Converter entry for a ProseMirror mark type that wraps mdast content. */
export interface ToMdastMarkConverter<TMark extends Mark = Mark> {
  readonly kind: "mark";
  /** Name of the mdast node type this mark produces. */
  readonly mdastType: string;
  /** Wrap converted inline mdast content with this mark. */
  readonly wrap: (
    children: readonly MdastNode[],
    mark: TMark,
    ctx: ToMdastContext,
  ) => MdastContentOutput;
}

/** A converter from a ProseMirror node or mark to mdast. */
export type ToMdastConverter = ToMdastNodeConverter | ToMdastMarkConverter;

/** Merged converter tables contributed by extensions. */
export interface ConverterTables {
  readonly toMdast: {
    readonly nodes: Readonly<Record<string, ToMdastNodeConverter>>;
    readonly marks: Readonly<Record<string, ToMdastMarkConverter>>;
  };
  readonly fromMdast: Readonly<Record<string, FromMdastConverter>>;
}

/** Options for conversion functions. */
export interface ConversionOptions {
  /** Called for each non-fatal conversion warning. */
  onWarn?: (warning: { code: ConversionWarningCode; message: string; nodeType: string }) => void;
}

/** Canonical mdast Root type alias re-exported for convenience. */
export type { Root };
