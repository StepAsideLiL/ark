import type { Root } from "mdast";

/** Serialization formats supported for source documents. */
export type SourceFormat = "markdown" | "html";

/** Editing modes supported by the editor. */
export type Mode = "rich" | "code";

/**
 * A document value in one of the supported representations.
 *
 * The canonical model is an mdast {@link Root}; markdown and HTML are
 * import/export formats around it.
 */
export type DocumentValue =
  | { format: "mdast"; value: Root }
  | { format: SourceFormat; value: string };

/** Formats accepted by `Editor.getValue`. */
export type DocumentFormat = DocumentValue["format"];

/**
 * A directional selection range.
 *
 * For {@link RichSurface} the values are ProseMirror document positions; for
 * `CodeSurface` they are character offsets into the serialized source.
 */
export interface SelectionOffset {
  from: number;
  to: number;
}

/**
 * Approximate selection location used to map a cursor across rich and code
 * modes.
 */
export interface BlockSelection {
  /** Zero-based index of the top-level mdast/ProseMirror block. */
  blockIndex: number;
  /** Character offset into the block's text content. */
  offsetInBlock: number;
}

/** A callback that removes a previously registered listener. */
export type Unsubscribe = () => void;

/** Arbitrary ProseMirror node or mark attributes. */
export type NodeAttrs = Record<string, unknown>;

/** Warning codes emitted by the conversion engine. */
export type ConversionWarningCode = "unknown-mdast-node" | "unknown-pm-node" | "missing-converter";

/** A non-fatal diagnostic emitted while converting documents. */
export interface ConversionWarning {
  code: ConversionWarningCode;
  message: string;
  nodeType: string;
}
