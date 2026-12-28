'use strict';

// foliate-js/paginator.js builds the stylesheet of its shadow root in a
// template literal, `<style> … </style>` followed by markup, and that
// stylesheet uses CSS nesting: `&.vertical { … }` and a nested
// `@container (orientation: portrait) { … }` inside the `#top` rule. Safari
// before 16.5 (iOS 16.5) does not know nesting and drops every nested rule,
// so below that the vertical-writing size limits and the portrait column
// limit of `#top` are gone. Our fork keeps upstream's stylesheet so an
// upstream merge doesn't conflict, so the build flattens the nesting with postcss-nesting: `#top { … &.vertical { … } }`
// becomes `#top { … } #top.vertical { … }`, in the same order, so the cascade
// is the same.
//
// It looks at the `<style>` blocks of template literals in the code Babel
// handles and leaves a block with no nesting as it was, byte for byte. A
// `<style>` block postcss cannot parse, or that has a backslash in it (the
// template's cooked and raw text would differ), fails the build with its
// position. Other packages under node_modules are not run through Babel;
// `scripts/check-bundle-floor.cjs` looks for nested style rules in the built
// bundle, CLAUDE.md #44.

const postcss = require('postcss');
const postcssNesting = require('postcss-nesting');

const STYLE_BLOCK_RE = /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi;

/** [css] with its nested rules written out; the same text when it has none. */
function flatten(css) {
    return postcss([postcssNesting()]).process(css, { from: undefined }).css;
}

module.exports = () => ({
    name: 'foliate-nested-css',
    visitor: {
        TemplateLiteral(path) {
            // A tag reads the raw text itself, so it is not ours to rewrite (and
            // only a tagged template can have no cooked text).
            if (path.parentPath.isTaggedTemplateExpression()) {
                return;
            }

            const flattenBlock = (block, open, css, close) => {
                let flat;
                try {
                    flat = flatten(css);
                } catch (error) {
                    throw path.buildCodeFrameError(
                        `A <style> block in this template cannot be parsed as CSS: ${error.message}`,
                    );
                }
                if (flat === css) {
                    return block;
                }
                if (css.includes('\\')) {
                    throw path.buildCodeFrameError(
                        'Nested CSS in a template with a backslash in its <style> block cannot be '
                        + 'flattened. Teach scripts/babel-plugin-foliate-nested-css.cjs this template.',
                    );
                }
                return open + flat + close;
            };

            path.node.quasis.forEach((quasi) => {
                const { raw, cooked } = quasi.value;
                const flatRaw = raw.replace(STYLE_BLOCK_RE, flattenBlock);
                if (flatRaw === raw) {
                    return;
                }
                // The blocks that changed have no backslash, so raw and cooked
                // are the same inside them and the same replacement serves both.
                quasi.value = { raw: flatRaw, cooked: cooked.replace(STYLE_BLOCK_RE, flattenBlock) };
            });
        },
    },
});
