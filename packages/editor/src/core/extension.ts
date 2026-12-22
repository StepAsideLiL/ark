import type { FromMdastConverter, ToMdastConverter } from "./converters.ts";
import type { InputRule } from "prosemirror-inputrules";
import type { MarkSpec, NodeSpec, Schema } from "prosemirror-model";
import type { Command, Plugin } from "prosemirror-state";
import type { NodeViewConstructor } from "prosemirror-view";

/** Runtime context passed to extension factories once the schema is known. */
export interface ExtensionContext {
  /** Resolved ProseMirror schema built from all extension node and mark specs. */
  readonly schema: Schema;
}

/** Factory returning ProseMirror plugins for an extension. */
export type ExtensionPluginFactory = (ctx: ExtensionContext) => readonly Plugin[];

/** Keymap binding map (`key` -> ProseMirror command). */
export type KeymapBindings = Record<string, Command>;

/** Factory returning keymap bindings for an extension. */
export type ExtensionKeymapFactory = (ctx: ExtensionContext) => KeymapBindings;

/** Factory returning ProseMirror input rules for an extension. */
export type ExtensionInputRuleFactory = (ctx: ExtensionContext) => readonly InputRule[];

/** Factory creating a named command once the schema is resolved. */
export type CommandFactory = (ctx: ExtensionContext) => Command;

/** Input accepted by {@link defineExtension}. */
export interface ExtensionDefinition {
  /** Unique extension name. */
  readonly name: string;
  /** Higher priority extensions resolve first. Defaults to `0`. */
  readonly priority?: number;
  /** Names of extensions that must be present in the same extension list. */
  readonly dependencies?: readonly string[];
  /** ProseMirror node specs keyed by node name. */
  readonly nodes?: Readonly<Record<string, NodeSpec>>;
  /** ProseMirror mark specs keyed by mark name. */
  readonly marks?: Readonly<Record<string, MarkSpec>>;
  /** Plugin factories invoked when a rich surface is created. */
  readonly plugins?: ExtensionPluginFactory;
  /** Keymap factory invoked when a rich surface is created. */
  readonly keymap?: ExtensionKeymapFactory;
  /** Input-rule factory invoked when a rich surface is created. */
  readonly inputRules?: ExtensionInputRuleFactory;
  /** Named ProseMirror command factories. */
  readonly commands?: Readonly<Record<string, CommandFactory>>;
  /**
   * Converters from ProseMirror node or mark names to mdast.
   *
   * Entries with `kind: "mark"` wrap inline mdast content; all other entries
   * convert a ProseMirror node to mdast.
   */
  readonly toMdast?: Readonly<Record<string, ToMdastConverter>>;
  /** Converters from mdast node types to ProseMirror nodes or marks. */
  readonly fromMdast?: Readonly<Record<string, FromMdastConverter>>;
  /** ProseMirror node view constructors keyed by node name. */
  readonly nodeViews?: Readonly<Record<string, NodeViewConstructor>>;
}

/**
 * Normalized, immutable extension descriptor.
 *
 * Prefer {@link defineExtension} to construct instances.
 */
export class Extension {
  readonly name: string;
  readonly priority: number;
  readonly dependencies: readonly string[];
  readonly nodes: Readonly<Record<string, NodeSpec>>;
  readonly marks: Readonly<Record<string, MarkSpec>>;
  readonly plugins?: ExtensionPluginFactory;
  readonly keymap?: ExtensionKeymapFactory;
  readonly inputRules?: ExtensionInputRuleFactory;
  readonly commands: Readonly<Record<string, CommandFactory>>;
  readonly toMdast: Readonly<Record<string, ToMdastConverter>>;
  readonly fromMdast: Readonly<Record<string, FromMdastConverter>>;
  readonly nodeViews: Readonly<Record<string, NodeViewConstructor>>;

  constructor(definition: ExtensionDefinition) {
    if (typeof definition.name !== "string" || definition.name.trim().length === 0) {
      throw new Error("Extension name must be a non-empty string.");
    }

    const priority = definition.priority ?? 0;
    if (!Number.isFinite(priority)) {
      throw new Error(`Extension "${definition.name}" priority must be a finite number.`);
    }

    const dependencies = definition.dependencies ? [...definition.dependencies] : [];
    for (const dependency of dependencies) {
      if (typeof dependency !== "string" || dependency.trim().length === 0) {
        throw new Error(
          `Extension "${definition.name}" has an invalid dependency: every dependency must be a non-empty string.`,
        );
      }
      if (dependency === definition.name) {
        throw new Error(`Extension "${definition.name}" cannot depend on itself.`);
      }
    }

    this.name = definition.name;
    this.priority = priority;
    this.dependencies = Object.freeze([...new Set(dependencies)]);
    this.nodes = Object.freeze({ ...definition.nodes });
    this.marks = Object.freeze({ ...definition.marks });
    this.plugins = definition.plugins;
    this.keymap = definition.keymap;
    this.inputRules = definition.inputRules;
    this.commands = Object.freeze({ ...definition.commands });
    this.toMdast = Object.freeze({ ...definition.toMdast });
    this.fromMdast = Object.freeze({ ...definition.fromMdast });
    this.nodeViews = Object.freeze({ ...definition.nodeViews });
    Object.freeze(this);
  }
}

/**
 * Define an editor extension.
 *
 * @example
 * ```ts
 * const bold = defineExtension({
 *   name: "bold",
 *   marks: { strong: { parseDOM: [{ tag: "strong" }], toDOM: () => ["strong", 0] } },
 * });
 * ```
 */
export function defineExtension(definition: ExtensionDefinition): Extension {
  return new Extension(definition);
}
