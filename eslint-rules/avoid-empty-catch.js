// Flags two forms of silent error swallowing:
//
//   1. `try { ... } catch (e) { }` — a catch clause with an empty
//      block body.
//   2. `promise.catch(() => {})` / `.catch(function () {})` — a
//      Promise rejection handler whose body is an empty block.
//
// To intentionally ignore an error, log it via `console.warn` /
// `console.error` (which the renderer forwards to Flutter) or rethrow. There is no
// "discard" exemption — every renderer-side error
// must surface.

export default {
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow empty catch clauses and empty Promise '
                + '`.catch()` handlers. Silent error swallow is the '
                + 'anti-pattern this rule exists to prevent.',
        },
        schema: [],
        messages: {
            emptyCatchClause:
                'Empty catch clause swallows errors silently. Log via '
                + 'console.warn/error or rethrow.',
            emptyCatchHandler:
                'Empty `.catch()` handler swallows promise rejections '
                + 'silently. Log via console.warn/error or rethrow.',
        },
    },

    create(context) {
        return {
            CatchClause(node) {
                if (node.body.body.length === 0) {
                    context.report({
                        node,
                        messageId: 'emptyCatchClause',
                    });
                }
            },

            CallExpression(node) {
                const { callee } = node;
                if (
                    callee.type !== 'MemberExpression'
                    || callee.computed
                    || callee.property.type !== 'Identifier'
                    || callee.property.name !== 'catch'
                    || node.arguments.length !== 1
                ) {
                    return;
                }

                const handler = node.arguments[0];
                if (
                    handler.type !== 'ArrowFunctionExpression'
                    && handler.type !== 'FunctionExpression'
                ) {
                    return;
                }

                if (
                    handler.body.type === 'BlockStatement'
                    && handler.body.body.length === 0
                ) {
                    context.report({
                        node,
                        messageId: 'emptyCatchHandler',
                    });
                }
            },
        };
    },
};
