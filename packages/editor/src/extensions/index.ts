import type { Extension } from "../core/extension.ts";
import type { HeadingExtensionOptions } from "./heading.ts";

import { blockquoteExtension } from "./blockquote.ts";
import { boldExtension } from "./bold.ts";
import { codeBlockExtension } from "./codeBlock.ts";
import { documentExtension } from "./document.ts";
import { hardBreakExtension } from "./hardBreak.ts";
import { headingExtension } from "./heading.ts";
import { horizontalRuleExtension } from "./horizontalRule.ts";
import { imageExtension } from "./image.ts";
import { inlineCodeExtension } from "./inlineCode.ts";
import { italicExtension } from "./italic.ts";
import { linkExtension } from "./link.ts";
import { listsExtension } from "./lists.ts";
import { strikeExtension } from "./strike.ts";
import { tableExtension } from "./table.ts";

export { blockquoteExtension } from "./blockquote.ts";
export { boldExtension } from "./bold.ts";
export { codeBlockExtension } from "./codeBlock.ts";
export { documentExtension } from "./document.ts";
export type { HeadingExtensionOptions } from "./heading.ts";
export { headingExtension } from "./heading.ts";
export { hardBreakExtension } from "./hardBreak.ts";
export { horizontalRuleExtension } from "./horizontalRule.ts";
export { imageExtension } from "./image.ts";
export { inlineCodeExtension } from "./inlineCode.ts";
export { italicExtension } from "./italic.ts";
export { linkExtension } from "./link.ts";
export { listsExtension } from "./lists.ts";
export { strikeExtension } from "./strike.ts";
export { tableExtension } from "./table.ts";

/** Options for {@link starterKit}. */
export interface StarterKitOptions {
  /** Heading options forwarded to {@link headingExtension}. */
  heading?: HeadingExtensionOptions;
}

/**
 * Bundle every starter extension in a deterministic order.
 */
export function starterKit(options: StarterKitOptions = {}): Extension[] {
  return [
    documentExtension(),
    hardBreakExtension(),
    headingExtension(options.heading),
    blockquoteExtension(),
    listsExtension(),
    horizontalRuleExtension(),
    codeBlockExtension(),
    boldExtension(),
    italicExtension(),
    strikeExtension(),
    inlineCodeExtension(),
    linkExtension(),
    imageExtension(),
    tableExtension(),
  ];
}
