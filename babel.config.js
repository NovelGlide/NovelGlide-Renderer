const path = require('path');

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
    return {
        presets: [
            ['@babel/preset-env', {
                targets: 'last 2 Chrome versions, last 2 Safari versions',
                useBuiltIns: false,
            }],
            '@babel/preset-typescript',
        ],
        include: [
            path.resolve(__dirname, 'src/'),
            path.resolve(__dirname, 'foliate-js/'),
        ],
    };
};
