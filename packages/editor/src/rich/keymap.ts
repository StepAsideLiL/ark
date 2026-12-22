import type { Node as PmNode, Schema } from "prosemirror-model";
import type { Command, EditorState, Transaction } from "prosemirror-state";

import {
  chainCommands,
  deleteSelection,
  joinBackward,
  selectNodeBackward,
} from "prosemirror-commands";
import { liftListItem } from "prosemirror-schema-list";
import { Selection, TextSelection } from "prosemirror-state";

function ensureParagraphAt(state: EditorState, tr: Transaction, pos: number): Selection | null {
  const paragraphType = state.schema.nodes.paragraph;
  if (!paragraphType) {
    return null;
  }
  const clamped = Math.max(0, Math.min(pos, tr.doc.content.size));
  const resolved = tr.doc.resolve(clamped);
  const canInsert = resolved.parent.canReplaceWith(
    resolved.index(),
    resolved.index(),
    paragraphType,
  );
  if (!canInsert) {
    return null;
  }
  tr.insert(clamped, paragraphType.create());
  return TextSelection.create(tr.doc, clamped + 1);
}

function exitCodeBlock(direction: -1 | 1): Command {
  return (state, dispatch) => {
    const { selection } = state;
    if (!selection.empty) {
      return false;
    }
    const { $from } = selection;
    if ($from.parent.type.spec.code !== true) {
      return false;
    }
    const atStart = $from.parentOffset === 0;
    const atEnd = $from.parentOffset === $from.parent.content.size;
    if ((direction < 0 && !atStart) || (direction > 0 && !atEnd)) {
      return false;
    }

    if (dispatch) {
      const depth = $from.depth;
      const tr = state.tr;
      if (direction > 0) {
        const after = $from.after(depth);
        const parentAfter = $from.node(depth - 1).type.name;
        const hasFollowingBlock = after < tr.doc.content.size;
        if (hasFollowingBlock) {
          const selectionAfter = Selection.near(tr.doc.resolve(after), 1);
          tr.setSelection(selectionAfter);
        } else {
          const created = ensureParagraphAt(state, tr, after);
          tr.setSelection(
            created ?? Selection.near(tr.doc.resolve(Math.min(after, tr.doc.content.size)), 1),
          );
        }
        void parentAfter;
      } else {
        const before = $from.before(depth);
        if (before > 0) {
          tr.setSelection(Selection.near(tr.doc.resolve(before), -1));
        } else {
          const created = ensureParagraphAt(state, tr, 0);
          tr.setSelection(created ?? Selection.near(tr.doc.resolve(0), -1));
        }
      }
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}

function exitCodeBlockOnEmptyLine(): Command {
  return (state, dispatch) => {
    const { selection } = state;
    if (!selection.empty) {
      return false;
    }
    const { $from } = selection;
    if ($from.parent.type.spec.code !== true) {
      return false;
    }
    if ($from.parentOffset !== $from.parent.content.size) {
      return false;
    }
    const text = $from.parent.textContent;
    if (text.length > 0 && !text.endsWith("\n")) {
      return false;
    }
    return exitCodeBlock(1)(state, dispatch);
  };
}

function listBackspace(schema: Schema): Command {
  const itemType = schema.nodes.list_item;
  if (!itemType) {
    return () => false;
  }
  return (state, dispatch) => {
    const { selection } = state;
    if (!selection.empty || selection.$from.parentOffset !== 0) {
      return false;
    }
    const { $from } = selection;
    if ($from.depth < 2 || $from.node($from.depth - 1).type !== itemType) {
      return false;
    }
    return liftListItem(itemType)(state, dispatch);
  };
}

/**
 * Keymap bindings for rich-surface behaviors that span extensions: code-block
 * escape, list backspace, and base keymaps.
 */
export function createBaseKeymapBindings(schema: Schema): Record<string, Command> {
  return {
    ArrowUp: exitCodeBlock(-1),
    ArrowLeft: exitCodeBlock(-1),
    ArrowDown: exitCodeBlock(1),
    ArrowRight: exitCodeBlock(1),
    Enter: exitCodeBlockOnEmptyLine(),
    Backspace: chainCommands(
      listBackspace(schema),
      deleteSelection,
      joinBackward,
      selectNodeBackward,
    ),
  };
}

/** Export for callers that want a single code-block escape command. */
export function exitCodeBlockCommand(direction: -1 | 1): Command {
  return exitCodeBlock(direction);
}

/** Type helper kept internal to the rich surface. */
export type { PmNode };
