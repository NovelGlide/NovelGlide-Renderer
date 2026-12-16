import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import { FlatCompat } from '@eslint/eslintrc';
import path from 'path';
import { fileURLToPath } from 'url';
import kaiTw from '@kai-tw/eslint-config';
import novelGlide from './eslint-rules/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// The shared naming options from the browser config, without their severity.
// ESLint replaces a rule's options whole, so the private-member selector below
// is appended to them rather than set on its own.
const sharedNamingOptions = kaiTw.configs.browser[0]
    .rules['@typescript-eslint/naming-convention'].slice(1);

const compat = new FlatCompat({
    baseDirectory: __dirname,
    resolvePluginsRelativeTo: __dirname,
});

export default tseslint.config(
    // Base configs.
    eslint.configs.recommended,
    tseslint.configs.recommended,

    // Airbnb base JS style rules via FlatCompat bridge.
    ...compat.extends('airbnb-base'),

    // Shared rules from @kai-tw/eslint-config, pinned by tag in package.json.
    ...kaiTw.configs.browser,

    // airbnb-typescript/base cannot be loaded directly because it
    // references @typescript-eslint stylistic rules (brace-style,
    // indent, quotes, etc.) that were removed in @typescript-eslint
    // v8 and moved to @stylistic. The semantic rule overrides from
    // airbnb-typescript are applied manually below.

    {
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.es2021,
            },
            parserOptions: {
                project: './tsconfig.json',
                tsconfigRootDir: __dirname,
            },
        },
        plugins: {
            'novel-glide': novelGlide,
        },
        rules: {
            // ── Project-local rules ───────────────────────────────────
            // Rules written for this project.
            'novel-glide/avoid-empty-catch': 'error',
            'novel-glide/avoid-then-in-async': 'error',

            // Architecture rules: `eslint-rules/src-layout.js`.
            'novel-glide/name-matches-folder': 'error',
            'novel-glide/module-boundary': 'error',
            'novel-glide/layer-direction': 'error',
            'novel-glide/flutter-channel-in-data': 'error',
            'novel-glide/no-dom-in-domain': 'error',

            // ── airbnb-typescript semantic overrides ──────────────────
            // These replace base JS rules with their type-aware
            // @typescript-eslint equivalents (from airbnb-typescript/base).

            'default-param-last': 'off',
            '@typescript-eslint/default-param-last': 'error',

            'dot-notation': 'off',
            '@typescript-eslint/dot-notation': 'error',

            'no-array-constructor': 'off',
            '@typescript-eslint/no-array-constructor': 'error',

            'no-implied-eval': 'off',
            '@typescript-eslint/no-implied-eval': 'error',

            'no-loop-func': 'off',
            '@typescript-eslint/no-loop-func': 'error',

            'no-redeclare': 'off',
            '@typescript-eslint/no-redeclare': 'error',

            'no-shadow': 'off',
            '@typescript-eslint/no-shadow': 'error',

            'no-throw-literal': 'off',
            '@typescript-eslint/only-throw-error': 'error',

            'no-unused-expressions': 'off',
            '@typescript-eslint/no-unused-expressions': ['error', {
                allowShortCircuit: false,
                allowTernary: false,
                allowTaggedTemplates: false,
            }],

            'no-unused-vars': 'off',
            '@typescript-eslint/no-unused-vars': ['error', {
                vars: 'all',
                args: 'after-used',
                ignoreRestSiblings: true,
                // A leading underscore marks an error dropped on purpose, the
                // way `@kai-tw/no-empty-catch` asks for it.
                argsIgnorePattern: '^_',
                caughtErrorsIgnorePattern: '^_',
            }],

            'no-use-before-define': 'off',
            '@typescript-eslint/no-use-before-define': ['error', {
                functions: false,
                classes: true,
                variables: true,
                enums: true,
                typedefs: true,
            }],

            'no-useless-constructor': 'off',
            '@typescript-eslint/no-useless-constructor': 'error',

            // The leading-underscore convention
            // for private members. TypeScript's `private` modifier is
            // compile-time-only; the underscore makes the privacy
            // visible at every call site.
            '@typescript-eslint/naming-convention': [
                'error',
                ...sharedNamingOptions,
                {
                    selector: 'memberLike',
                    modifiers: ['private'],
                    format: ['camelCase'],
                    leadingUnderscore: 'require',
                },
                // The shared options give async members their own option,
                // which beats the one above, so a private async member would
                // lose the underscore. This one asks for both.
                {
                    selector: ['classMethod', 'classProperty'],
                    modifiers: ['private', 'async'],
                    format: ['camelCase'],
                    leadingUnderscore: 'require',
                    suffix: ['Async'],
                },
            ],

            // Airbnb forbids leading-underscore identifiers, but our
            // naming-convention rule above REQUIRES them on private
            // members. The two rules are in direct conflict — defer
            // to the project-specific naming-convention rule.
            'no-underscore-dangle': 'off',

            'no-return-await': 'off',
            '@typescript-eslint/return-await': ['error', 'in-try-catch'],

            // ── Project-specific overrides ────────────────────────────

            // The codebase intentionally uses `any` for epubjs types
            // that lack full typings.
            '@typescript-eslint/no-explicit-any': 'warn',

            // This project uses named exports exclusively.
            'import/prefer-default-export': 'off',

            // Allow for-of loops.
            'no-restricted-syntax': 'off',

            // Allow class methods that don't use `this`.
            'class-methods-use-this': 'off',

            // 4-space indent (matches existing codebase).
            indent: ['error', 4],

            // Allow ++ in for loops.
            'no-plusplus': 'off',

            // Allow reassigning properties on parameters.
            'no-param-reassign': ['error', { props: false }],

            // Airbnb requires extensions; TypeScript handles resolution.
            'import/extensions': 'off',

            // Airbnb's import/no-unresolved doesn't understand TS paths.
            'import/no-unresolved': 'off',

            // Allow console (used for fallback logging in
            // FlutterChannel).
            'no-console': ['warn', { allow: ['log', 'warn', 'error'] }],

            // Allow bitwise (used in page calculations).
            'no-bitwise': 'off',

            // Allow lines-between-class-members for compact field
            // declarations.
            'lines-between-class-members': ['error', 'always', {
                exceptAfterSingleLine: true,
            }],

            // Allow consistent multi-line function arguments.
            'function-paren-newline': ['error', 'consistent'],

            // A named function is a `function` declaration, never an arrow or
            // function expression assigned to a variable. Inline callbacks and
            // class methods are not variable declarations, so they pass.
            'func-style': ['error', 'declaration'],
        },
    },
    {
        ignores: ['node_modules/', 'dist/', 'test/'],
    },
);
