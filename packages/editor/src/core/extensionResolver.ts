import type {
  ConverterTables,
  FromMdastConverter,
  ToMdastMarkConverter,
  ToMdastNodeConverter,
} from "./converters.ts";
import type {
  CommandFactory,
  Extension,
  ExtensionContext,
  ExtensionInputRuleFactory,
  ExtensionKeymapFactory,
  ExtensionPluginFactory,
  KeymapBindings,
} from "./extension.ts";
import type { InputRule } from "prosemirror-inputrules";
import type { MarkSpec, NodeSpec } from "prosemirror-model";
import type { Command, Plugin } from "prosemirror-state";
import type { NodeViewConstructor } from "prosemirror-view";

/** Machine-readable reason extension resolution failed. */
export type ExtensionResolutionErrorCode =
  | "duplicate-name"
  | "missing-dependency"
  | "duplicate-node"
  | "duplicate-mark"
  | "duplicate-converter"
  | "duplicate-command"
  | "duplicate-node-view";

/** Error thrown when extension definitions cannot be resolved together. */
export class ExtensionResolutionError extends Error {
  readonly code: ExtensionResolutionErrorCode;

  constructor(code: ExtensionResolutionErrorCode, message: string) {
    super(message);
    this.name = "ExtensionResolutionError";
    this.code = code;
  }
}

/** Schema specification merged from extensions. */
export interface SchemaSpecLike {
  readonly nodes: Readonly<Record<string, NodeSpec>>;
  readonly marks: Readonly<Record<string, MarkSpec>>;
}

/**
 * Result of resolving a list of extensions into one deterministic config.
 */
export class ResolvedExtensions {
  /** Extensions sorted by priority (descending), then name (ascending). */
  readonly extensions: readonly Extension[];
  /** ProseMirror node specs keyed by node name. */
  readonly nodes: Readonly<Record<string, NodeSpec>>;
  /** ProseMirror mark specs keyed by mark name. */
  readonly marks: Readonly<Record<string, MarkSpec>>;
  /** PM node name -> mdast converter. */
  readonly toMdastNodes: Readonly<Record<string, ToMdastNodeConverter>>;
  /** PM mark name -> mdast wrapper converter. */
  readonly toMdastMarks: Readonly<Record<string, ToMdastMarkConverter>>;
  /** mdast node type -> PM converter. */
  readonly fromMdast: Readonly<Record<string, FromMdastConverter>>;
  /** ProseMirror command factories keyed by command name. */
  readonly commands: Readonly<Record<string, CommandFactory>>;
  /** ProseMirror node view constructors keyed by node name. */
  readonly nodeViews: Readonly<Record<string, NodeViewConstructor>>;

  private readonly pluginFactories: readonly ExtensionPluginFactory[];
  private readonly keymapFactories: readonly ExtensionKeymapFactory[];
  private readonly inputRuleFactories: readonly ExtensionInputRuleFactory[];

  constructor(input: {
    extensions: readonly Extension[];
    nodes: Readonly<Record<string, NodeSpec>>;
    marks: Readonly<Record<string, MarkSpec>>;
    toMdastNodes: Readonly<Record<string, ToMdastNodeConverter>>;
    toMdastMarks: Readonly<Record<string, ToMdastMarkConverter>>;
    fromMdast: Readonly<Record<string, FromMdastConverter>>;
    commands: Readonly<Record<string, CommandFactory>>;
    nodeViews: Readonly<Record<string, NodeViewConstructor>>;
    pluginFactories: readonly ExtensionPluginFactory[];
    keymapFactories: readonly ExtensionKeymapFactory[];
    inputRuleFactories: readonly ExtensionInputRuleFactory[];
  }) {
    this.extensions = Object.freeze([...input.extensions]);
    this.nodes = Object.freeze({ ...input.nodes });
    this.marks = Object.freeze({ ...input.marks });
    this.toMdastNodes = Object.freeze({ ...input.toMdastNodes });
    this.toMdastMarks = Object.freeze({ ...input.toMdastMarks });
    this.fromMdast = Object.freeze({ ...input.fromMdast });
    this.commands = Object.freeze({ ...input.commands });
    this.nodeViews = Object.freeze({ ...input.nodeViews });
    this.pluginFactories = Object.freeze([...input.pluginFactories]);
    this.keymapFactories = Object.freeze([...input.keymapFactories]);
    this.inputRuleFactories = Object.freeze([...input.inputRuleFactories]);
  }

  /** Schema spec ready to pass to `new Schema(...)`. */
  get schemaSpec(): SchemaSpecLike {
    return { nodes: this.nodes, marks: this.marks };
  }

  /** Converter tables ready to pass to the conversion engine. */
  get converterTables(): ConverterTables {
    return {
      toMdast: { nodes: this.toMdastNodes, marks: this.toMdastMarks },
      fromMdast: this.fromMdast,
    };
  }

  /** Instantiate all extension plugin factories in resolved order. */
  createPlugins(ctx: ExtensionContext): Plugin[] {
    return this.pluginFactories.flatMap((factory) => [...factory(ctx)]);
  }

  /**
   * Merge all extension keymaps in resolved order.
   *
   * Later extensions override bindings with the same key.
   */
  createKeymap(ctx: ExtensionContext): KeymapBindings {
    const bindings: KeymapBindings = {};
    for (const factory of this.keymapFactories) {
      Object.assign(bindings, factory(ctx));
    }
    return bindings;
  }

  /** Instantiate all input rules in resolved order. */
  createInputRules(ctx: ExtensionContext): InputRule[] {
    return this.inputRuleFactories.flatMap((factory) => [...factory(ctx)]);
  }

  /** Instantiate all named command factories in resolved order. */
  createCommands(ctx: ExtensionContext): Record<string, Command> {
    const commands: Record<string, Command> = {};
    for (const [name, factory] of Object.entries(this.commands)) {
      commands[name] = factory(ctx);
    }
    return commands;
  }
}

/**
 * Validate and merge extensions into one deterministic configuration.
 *
 * Extensions resolve in descending priority order, with extension name used
 * as a deterministic tie-breaker.
 */
export function resolveExtensions(extensions: readonly Extension[]): ResolvedExtensions {
  const names = new Set<string>();
  for (const extension of extensions) {
    if (names.has(extension.name)) {
      throw new ExtensionResolutionError(
        "duplicate-name",
        `Duplicate extension name "${extension.name}". Extension names must be unique.`,
      );
    }
    names.add(extension.name);
  }

  for (const extension of extensions) {
    for (const dependency of extension.dependencies) {
      if (!names.has(dependency)) {
        throw new ExtensionResolutionError(
          "missing-dependency",
          `Extension "${extension.name}" depends on missing extension "${dependency}".`,
        );
      }
    }
  }

  const sorted = extensions.toSorted((a, b) => {
    if (a.priority !== b.priority) {
      return b.priority - a.priority;
    }
    if (a.name < b.name) {
      return -1;
    }
    if (a.name > b.name) {
      return 1;
    }
    return 0;
  });

  const nodes: Record<string, NodeSpec> = {};
  const marks: Record<string, MarkSpec> = {};
  const toMdastNodes: Record<string, ToMdastNodeConverter> = {};
  const toMdastMarks: Record<string, ToMdastMarkConverter> = {};
  const fromMdast: Record<string, FromMdastConverter> = {};
  const commands: Record<string, CommandFactory> = {};
  const nodeViews: Record<string, NodeViewConstructor> = {};
  const pluginFactories: ExtensionPluginFactory[] = [];
  const keymapFactories: ExtensionKeymapFactory[] = [];
  const inputRuleFactories: ExtensionInputRuleFactory[] = [];

  for (const extension of sorted) {
    for (const [nodeName, spec] of Object.entries(extension.nodes)) {
      if (Object.hasOwn(nodes, nodeName)) {
        throw new ExtensionResolutionError(
          "duplicate-node",
          `Duplicate node "${nodeName}" contributed by extension "${extension.name}".`,
        );
      }
      nodes[nodeName] = spec;
    }

    for (const [markName, spec] of Object.entries(extension.marks)) {
      if (Object.hasOwn(marks, markName)) {
        throw new ExtensionResolutionError(
          "duplicate-mark",
          `Duplicate mark "${markName}" contributed by extension "${extension.name}".`,
        );
      }
      marks[markName] = spec;
    }

    for (const [pmName, converter] of Object.entries(extension.toMdast)) {
      if (Object.hasOwn(toMdastNodes, pmName) || Object.hasOwn(toMdastMarks, pmName)) {
        throw new ExtensionResolutionError(
          "duplicate-converter",
          `Duplicate toMdast converter for "${pmName}" contributed by extension "${extension.name}".`,
        );
      }
      if (converter.kind === "mark") {
        toMdastMarks[pmName] = converter;
      } else {
        toMdastNodes[pmName] = converter;
      }
    }

    for (const [mdastType, converter] of Object.entries(extension.fromMdast)) {
      if (Object.hasOwn(fromMdast, mdastType)) {
        throw new ExtensionResolutionError(
          "duplicate-converter",
          `Duplicate fromMdast converter for "${mdastType}" contributed by extension "${extension.name}".`,
        );
      }
      fromMdast[mdastType] = converter;
    }

    for (const [commandName, factory] of Object.entries(extension.commands)) {
      if (Object.hasOwn(commands, commandName)) {
        throw new ExtensionResolutionError(
          "duplicate-command",
          `Duplicate command "${commandName}" contributed by extension "${extension.name}".`,
        );
      }
      commands[commandName] = factory;
    }

    for (const [nodeName, view] of Object.entries(extension.nodeViews)) {
      if (Object.hasOwn(nodeViews, nodeName)) {
        throw new ExtensionResolutionError(
          "duplicate-node-view",
          `Duplicate node view for "${nodeName}" contributed by extension "${extension.name}".`,
        );
      }
      nodeViews[nodeName] = view;
    }

    if (extension.plugins) {
      pluginFactories.push(extension.plugins);
    }
    if (extension.keymap) {
      keymapFactories.push(extension.keymap);
    }
    if (extension.inputRules) {
      inputRuleFactories.push(extension.inputRules);
    }
  }

  return new ResolvedExtensions({
    extensions: sorted,
    nodes,
    marks,
    toMdastNodes,
    toMdastMarks,
    fromMdast,
    commands,
    nodeViews,
    pluginFactories,
    keymapFactories,
    inputRuleFactories,
  });
}
