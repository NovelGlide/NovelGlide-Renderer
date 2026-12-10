'use strict';

// Usage: node scripts/check-bundle-floor.cjs [bundle]   (default dist/index.js)
//
// Checks the built page for syntax a WebKit of iOS 15.0 cannot parse. A
// syntax error there stops the whole bundle, so the reader would not start.
// Babel keeps this out of src/ and foliate-js/ (babel.config.js); packages
// under node_modules are not run through Babel, so a package update can bring
// it in, and this is what meets it. CLAUDE.md #44.
//
// It reads the bundle as ES2022 (class fields and private methods are in
// iOS 15.0; later syntax does not parse) and then looks, token by token, for
// what ES2022 still allows and iOS 15.0 lacks: a regex lookbehind, a class
// static block (iOS 16.4) and `#x in object`. A regex `v` flag is ES2024, so
// the ES2022 read already refuses it.
//
// It looks at syntax only. A built-in that is missing is the polyfills' work.

const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

const LOOKBEHIND_RE = /(?<!\\)\(\?<[=!]/;

function describeLine(source, offset) {
    const line = source.slice(0, offset).split('\n').length;
    return `line ${line}`;
}

/** What in `source` an iOS 15.0 WebKit cannot parse, one sentence each. */
function findFloorViolations(source) {
    const tokens = [];
    try {
        acorn.parse(source, {
            ecmaVersion: 2022,
            sourceType: 'script',
            onToken: (token) => tokens.push(token),
        });
    } catch (error) {
        return [`does not parse as ES2022: ${error.message}`];
    }

    const violations = [];
    tokens.forEach((token, index) => {
        const next = tokens[index + 1];
        const where = () => describeLine(source, token.start);
        if (token.type.label === 'regexp') {
            const { pattern } = token.value;
            if (LOOKBEHIND_RE.test(pattern)) {
                violations.push(`${where()}: regex lookbehind /${pattern.slice(0, 40)}/ (iOS 16.4)`);
            }
        }
        if (token.type.keyword === 'static' || token.value === 'static') {
            if (next?.type.label === '{') {
                violations.push(`${where()}: class static block (iOS 16.4)`);
            }
        }
        if (token.type.label === 'privateId' && next?.type.keyword === 'in') {
            violations.push(`${where()}: #${token.value} in object (iOS 16.4)`);
        }
    });
    return violations;
}

function main(argv) {
    const bundle = path.resolve(argv[2] ?? path.join(__dirname, '..', 'dist', 'index.js'));
    const violations = findFloorViolations(fs.readFileSync(bundle, 'utf8'));
    if (violations.length > 0) {
        process.stderr.write(`${bundle} is beyond the iOS 15.0 floor:\n  ${violations.join('\n  ')}\n`);
        return 1;
    }
    process.stdout.write(`${bundle}: syntax within the iOS 15.0 floor\n`);
    return 0;
}

if (require.main === module) {
    process.exitCode = main(process.argv);
}

module.exports = { findFloorViolations };
