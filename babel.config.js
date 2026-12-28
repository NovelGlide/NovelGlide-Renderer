const path = require('path');
const foliateLookbehind = require('./scripts/babel-plugin-foliate-lookbehind.cjs');
const foliateNestedCss = require('./scripts/babel-plugin-foliate-nested-css.cjs');

// Jest loads every module as CommonJS, where `import.meta` is a syntax error.
// The `.mjs` build tools under test locate themselves with `import.meta.url`,
// so tests get the CommonJS equivalent of that one expression. It fetches
// `node:url` without `require`: the taiwan reading-map generator declares its
// own module-level `require`, which the replacement would bind to while that
// binding is still uninitialised.
const importMetaUrlAsCommonJs = ({ template, types }) => ({
    visitor: {
        MemberExpression(memberPath) {
            const { object, property, computed } = memberPath.node;
            if (types.isMetaProperty(object) && object.meta.name === 'import'
                && !computed && types.isIdentifier(property, { name: 'url' })) {
                memberPath.replaceWith(template.expression.ast`process.getBuiltinModule('node:url').pathToFileURL(__filename).href`);
            }
        },
    },
});

module.exports = (api) => {
    const isTest = api.env('test');

    if (isTest) {
        return {
            presets: [
                ['@babel/preset-env', { targets: { node: 'current' } }],
                '@babel/preset-typescript',
            ],
            plugins: [importMetaUrlAsCommonJs],
        };
    }

    // Production / development (used by webpack).
    //
    // The floor is iOS 15.0, the app's own: syntax newer than that is
    // transformed, and a built-in newer than that (`Object.groupBy`,
    // `Array.prototype.at`, ...) gets its core-js polyfill where the code uses
    // it, which only installs it when the engine lacks it. Chrome stays at
    // the last two versions, as an Android WebView updates with the browser.
    // CLAUDE.md #44 says what this covers and what it does not.
    return {
        presets: [
            ['@babel/preset-env', {
                targets: 'last 2 Chrome versions, ios_saf 15.0',
                useBuiltIns: 'usage',
                corejs: '3.51',
            }],
            '@babel/preset-typescript',
        ],
        plugins: [foliateLookbehind, foliateNestedCss],
        include: [
            path.resolve(__dirname, 'src/'),
            path.resolve(__dirname, 'node_modules/foliate-js/'),
        ],
    };
};
