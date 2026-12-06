// Flags `.then()` calls inside `async` function
// bodies — use `await` instead. Outside async bodies (top-level
// modules, sync callbacks) `.then()` stays valid because there is
// no `await` available.
//
// Note: `.catch()` and `.finally()` are not covered by this rule.
// They sometimes have legitimate uses even inside async bodies
// (e.g. attaching a fire-and-forget rejection handler to a Promise
// stored as a class field).

export default {
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow `.then()` inside `async` function bodies. '
                + 'Use `await` instead.',
        },
        schema: [],
        messages: {
            thenInAsync:
                '`.then()` inside an `async` function body. Use '
                + '`await` for the resolved value instead.',
        },
    },

    create(context) {
        const { sourceCode } = context;

        function enclosingFunction(node) {
            const ancestors = sourceCode.getAncestors(node);
            for (let i = ancestors.length - 1; i >= 0; i -= 1) {
                const ancestor = ancestors[i];
                if (
                    ancestor.type === 'FunctionDeclaration'
                    || ancestor.type === 'FunctionExpression'
                    || ancestor.type === 'ArrowFunctionExpression'
                ) {
                    return ancestor;
                }
            }
            return null;
        }

        return {
            CallExpression(node) {
                const { callee } = node;
                if (
                    callee.type !== 'MemberExpression'
                    || callee.computed
                    || callee.property.type !== 'Identifier'
                    || callee.property.name !== 'then'
                ) {
                    return;
                }

                const fn = enclosingFunction(node);
                if (fn && fn.async) {
                    context.report({
                        node,
                        messageId: 'thenInAsync',
                    });
                }
            },
        };
    },
};
