/**
 * Project-local autofixable oxlint rules.
 */

const noArraySortRule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Prefer Array#toSorted() over the mutating Array#sort().",
    },
    fixable: "code",
    schema: [],
    messages: {
      preferToSorted:
        "Use `Array#toSorted()` instead of `Array#sort()`. `Array#sort()` mutates the original array.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type !== "MemberExpression" || callee.computed) {
          return;
        }
        if (callee.property.type !== "Identifier" || callee.property.name !== "sort") {
          return;
        }
        context.report({
          node,
          messageId: "preferToSorted",
          fix(fixer) {
            return fixer.replaceText(callee.property, "toSorted");
          },
        });
      },
    };
  },
};

const UNSAFE_LOOP_STATEMENTS = new Set([
  "BreakStatement",
  "ContinueStatement",
  "ReturnStatement",
  "YieldExpression",
  "WithStatement",
]);

const FUNCTION_BOUNDARIES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "ClassDeclaration",
  "ClassExpression",
]);

function scanLoopBody(body) {
  let hasAwait = false;
  let unsafe = false;

  function scan(node) {
    if (!node || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        scan(item);
      }
      return;
    }
    if (typeof node.type !== "string") {
      return;
    }
    if (FUNCTION_BOUNDARIES.has(node.type)) {
      return;
    }
    if (node.type === "AwaitExpression") {
      hasAwait = true;
    }
    if (UNSAFE_LOOP_STATEMENTS.has(node.type)) {
      unsafe = true;
    }
    if (node.type === "VariableDeclaration" && node.kind === "var") {
      unsafe = true;
    }
    for (const [key, value] of Object.entries(node)) {
      if (
        key === "parent" ||
        key === "loc" ||
        key === "range" ||
        key === "start" ||
        key === "end"
      ) {
        continue;
      }
      scan(value);
    }
  }

  scan(body);
  return { hasAwait, unsafe };
}

const noAwaitInLoopRule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow unexpected await expressions inside loops.",
    },
    fixable: "code",
    schema: [],
    messages: {
      unexpectedAwait: "Unexpected `await` inside a loop.",
    },
  },
  create(context) {
    return {
      ForOfStatement(node) {
        const scan = scanLoopBody(node.body);
        if (!scan.hasAwait) {
          return;
        }
        const sourceCode = context.sourceCode;
        const canParallelize =
          !node.await &&
          !scan.unsafe &&
          node.left.type === "VariableDeclaration" &&
          node.left.declarations.length === 1;
        if (!canParallelize) {
          context.report({ node, messageId: "unexpectedAwait" });
          return;
        }
        const declaration = node.left.declarations[0];
        if (!declaration || !declaration.id) {
          context.report({ node, messageId: "unexpectedAwait" });
          return;
        }
        const parameter = sourceCode.getText(declaration.id);
        const iterable = sourceCode.getText(node.right);
        const body = node.body;
        const bodyText =
          body.type === "BlockStatement"
            ? sourceCode.getText(body).slice(1, -1)
            : sourceCode.getText(body);
        context.report({
          node,
          messageId: "unexpectedAwait",
          fix(fixer) {
            return fixer.replaceText(
              node,
              `await Promise.all((${iterable}).map((${parameter}) => (async () => {${bodyText}})()));`,
            );
          },
        });
      },
    };
  },
};

export default {
  meta: { name: "ark" },
  rules: {
    "no-array-sort": noArraySortRule,
    "no-await-in-loop": noAwaitInLoopRule,
  },
};
