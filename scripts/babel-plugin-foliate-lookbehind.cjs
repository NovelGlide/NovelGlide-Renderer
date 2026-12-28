'use strict';

// foliate-js/paginator.js strips the `-epub-` prefix from a stylesheet with
//
//     .replace(/(?<=[{\s;])-epub-/gi, '')
//
// A regex lookbehind is a syntax error before Safari 16.4 (iOS 16.4), and a
// syntax error stops the whole bundle from running, not just that call. Babel
// has no transform for lookbehind, and our fork keeps upstream's code so an
// upstream merge doesn't conflict, so the build rewrites this one call into the same thing without it: the
// character before the prefix becomes a captured group, put back by `$1`.
//
// The two are the same on every input: the match ends in `-`, which is not in
// the character class, so a match never uses up the character the next match
// would look behind at.
//
// The plugin knows this one call and nothing else. Any other lookbehind in the
// code Babel handles fails the build with its position, so a foliate update
// that adds one is met here, and not by a reader that does not start.
// Other packages under node_modules are not run through Babel; see CLAUDE.md #44.

const KNOWN_PATTERN = String.raw`(?<=[{\s;])-epub-`;
const REWRITTEN_PATTERN = String.raw`([{\s;])-epub-`;
const LOOKBEHIND_RE = /(?<!\\)\(\?<[=!]/;

module.exports = ({ types: t }) => ({
    name: 'foliate-lookbehind',
    visitor: {
        RegExpLiteral(path) {
            const { pattern, flags } = path.node;
            if (!LOOKBEHIND_RE.test(pattern)) {
                return;
            }

            const call = path.parentPath;
            const [, replacement] = call.node.arguments ?? [];
            const isKnownCall = pattern === KNOWN_PATTERN
                && call.isCallExpression()
                && call.node.arguments[0] === path.node
                && t.isMemberExpression(call.node.callee)
                && t.isIdentifier(call.node.callee.property, { name: 'replace' })
                && t.isStringLiteral(replacement, { value: '' });

            if (!isKnownCall) {
                throw path.buildCodeFrameError(
                    `Regex lookbehind /${pattern}/ is a syntax error before iOS 16.4. `
                    + 'Rewrite it without one, or teach scripts/babel-plugin-foliate-lookbehind.cjs this call.',
                );
            }

            path.replaceWith(t.regExpLiteral(REWRITTEN_PATTERN, flags));
            call.node.arguments[1] = t.stringLiteral('$1');
        },
    },
});
