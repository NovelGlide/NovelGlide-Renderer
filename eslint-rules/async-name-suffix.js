// Enforces an `Async` suffix on every named `async` function so
// async-ness is visible at the call site without inspecting the
// declaration. Mirrors the project convention: `loadDataAsync()`
// reads as obviously-awaitable; `loadData()` could be either.
//
// Covered shapes:
//   - `async function foo() {}`             — FunctionDeclaration
//   - `class X { async foo() {} }`          — MethodDefinition
//   - `{ async foo() {} }` / `{ foo: async () => {} }` — Property
//   - `const foo = async () => {}`          — VariableDeclarator
//
// Skipped:
//   - Anonymous functions (no name to enforce)
//   - Computed property names (not a fixed identifier)
//   - Constructors (cannot be async in JS)
//   - Names already ending with "Async"

const ASYNC_SUFFIX = /Async$/;

function endsWithAsync(name) {
    return ASYNC_SUFFIX.test(name);
}

function nameOfKey(key) {
    if (!key) return null;
    if (key.type === 'Identifier') return key.name;
    if (key.type === 'Literal' && typeof key.value === 'string') {
        return key.value;
    }
    return null;
}

export default {
    meta: {
        type: 'suggestion',
        docs: {
            description:
                'Require named `async` functions to end with the '
                + '`Async` suffix.',
        },
        schema: [],
        messages: {
            missingSuffix:
                "Async function '{{name}}' should end with the "
                + "'Async' suffix (e.g. '{{name}}Async').",
        },
    },

    create(context) {
        function report(node, name) {
            context.report({
                node,
                messageId: 'missingSuffix',
                data: { name },
            });
        }

        return {
            FunctionDeclaration(node) {
                if (!node.async || !node.id) return;
                const { name } = node.id;
                if (!endsWithAsync(name)) {
                    report(node.id, name);
                }
            },

            MethodDefinition(node) {
                if (node.kind === 'constructor') return;
                if (!node.value || !node.value.async) return;
                if (node.computed) return;
                const name = nameOfKey(node.key);
                if (name === null) return;
                if (!endsWithAsync(name)) {
                    report(node.key, name);
                }
            },

            Property(node) {
                if (node.computed) return;
                const value = node.value;
                if (!value) return;
                const isAsyncFn = (
                    (value.type === 'FunctionExpression'
                        || value.type === 'ArrowFunctionExpression')
                    && value.async === true
                );
                if (!isAsyncFn) return;
                const name = nameOfKey(node.key);
                if (name === null) return;
                if (!endsWithAsync(name)) {
                    report(node.key, name);
                }
            },

            VariableDeclarator(node) {
                const init = node.init;
                if (!init) return;
                const isAsyncFn = (
                    (init.type === 'ArrowFunctionExpression'
                        || init.type === 'FunctionExpression')
                    && init.async === true
                );
                if (!isAsyncFn) return;
                if (!node.id || node.id.type !== 'Identifier') return;
                const { name } = node.id;
                if (!endsWithAsync(name)) {
                    report(node.id, name);
                }
            },
        };
    },
};
