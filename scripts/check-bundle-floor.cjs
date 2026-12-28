'use strict';

// Usage: node scripts/check-bundle-floor.cjs [bundle]   (default dist/index.js)
//
// Checks the built page for syntax a WebKit of iOS 15.0 cannot parse. A
// syntax error there stops the whole bundle, so the reader would not start.
// Babel keeps this out of src/ and foliate-js (babel.config.js); other packages
// under node_modules are not run through Babel, so a package update can bring
// it in, and this is what meets it. CLAUDE.md #44.
//
// It reads the bundle as ES2022 (class fields and private methods are in
// iOS 15.0; later syntax does not parse) and then looks, token by token, for
// what ES2022 still allows and iOS 15.0 lacks: a regex lookbehind, a class
// static block (iOS 16.4) and `#x in object`. A regex `v` flag is ES2024, so
// the ES2022 read already refuses it.
//
// It also reads the strings and template text that look like a stylesheet
// (the page builds some in script) and refuses a rule nested in another
// rule, which is CSS nesting: Safari before 16.5 drops it, and with it the
// declarations. Babel flattens the nesting of the `<style>` blocks of our
// code and foliate's (scripts/babel-plugin-foliate-nested-css.cjs).
//
// It looks at syntax only. A built-in that is missing is the polyfills' work.

const fs = require('fs');
const path = require('path');
const acorn = require('acorn');
const postcss = require('postcss');

const LOOKBEHIND_RE = /(?<!\\)\(\?<[=!]/;
const STYLE_BLOCK_RE = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
// At-rules that can sit inside a style rule only through nesting.
const NESTED_AT_RULES = new Set(['media', 'supports', 'container', 'layer', 'scope']);

function describeLine(source, offset) {
    const line = source.slice(0, offset).split('\n').length;
    return `line ${line}`;
}

/** The stylesheets [text] holds: its `<style>` blocks, or [text] itself when it has none. */
function listStylesheets(text) {
    const blocks = Array.from(text.matchAll(STYLE_BLOCK_RE), (match) => match[1]);
    return blocks.length > 0 ? blocks : [text];
}

/**
 * Whether [selector] reads as the key of a JSON object (`"a":`) and not as a
 * selector, which is what a string of JSON looks like to a CSS parser.
 */
function isJsonKey(selector) {
    return /^["']/.test(selector) || selector.endsWith(':');
}

/** What of [text], read as CSS, Safari before 16.5 drops: the first nested rule, or null. */
function findNestedRule(text) {
    if (!text.includes('{') || !text.includes('}')) {
        return null;
    }
    return listStylesheets(text).reduce((found, css) => found ?? findNestedRuleIn(css), null);
}

function findNestedRuleIn(css) {
    let root;
    try {
        root = postcss.parse(css);
    } catch {
        // Not a stylesheet: a string that only has braces in it.
        return null;
    }
    let found = null;
    root.walkRules((rule) => {
        if (found === null && rule.parent.type === 'rule' && !isJsonKey(rule.selector.trim())) {
            found = `nested CSS rule ${rule.selector.slice(0, 40)} (iOS 16.5)`;
        }
    });
    root.walkAtRules((atRule) => {
        if (found === null && atRule.parent.type === 'rule' && NESTED_AT_RULES.has(atRule.name)) {
            found = `nested CSS @${atRule.name} rule (iOS 16.5)`;
        }
    });
    return found;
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
        if (token.type.label === 'template' || token.type.label === 'string') {
            const nested = findNestedRule(token.value);
            if (nested !== null) {
                violations.push(`${where()}: ${nested}`);
            }
        }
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
