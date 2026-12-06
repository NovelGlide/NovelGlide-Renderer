import { removeCssComments } from './BookContentCss';

// Reads the CSS that hides a footnote's content as text. jsdom's cascade
// ignores every rule that holds a namespaced selector (`[epub|type~="…"]`)
// and `Element.matches` throws on one, so a test cannot learn from jsdom
// whether these rules hide anything; it checks what they say instead. What
// they do in a real engine is a device check.

const OPS_NAMESPACE = 'http://www.idpf.org/2007/ops';

/**
 * The prefix [namespaceRule] binds the OPS namespace to. Throws when it is not
 * one `@namespace <prefix> url("…ops")` / `"…ops"` declaration of that namespace.
 */
export function findOpsPrefixOf(namespaceRule: string): string {
    const match = /^@namespace\s+([A-Za-z_][\w-]*)\s+(?:url\(\s*"([^"]*)"\s*\)|"([^"]*)")\s*;$/
        .exec(namespaceRule.trim());
    if (match === null || (match[2] ?? match[3]) !== OPS_NAMESPACE) {
        throw new Error(`not an @namespace rule for the OPS namespace: ${namespaceRule}`);
    }
    return match[1];
}

/** The three ways a book writes a marker: namespaced `epub:type`, plain `epub:type`, and `role`. */
export class MarkerForms {
    constructor(
        readonly namespaced: string,
        readonly plain: string,
        readonly role: string,
    ) {}
}

/** The attribute selectors of a footnote, in each of the three forms, the namespaced one under [prefix]. */
export function listFootnoteSelectors(prefix: string): MarkerForms {
    return new MarkerForms(
        `[${prefix}|type~="footnote"]`,
        '[epub\\:type~="footnote"]',
        '[role~="doc-footnote"]',
    );
}

/** The attribute selectors of a noteref, in each of the three forms, the namespaced one under [prefix]. */
export function listNoterefSelectors(prefix: string): MarkerForms {
    return new MarkerForms(
        `[${prefix}|type~="noteref"]`,
        '[epub\\:type~="noteref"]',
        '[role~="doc-noteref"]',
    );
}

/** One footnote-body selector taken apart: what it matches on and what its `:not()`s leave out. */
export class FootnoteBodySelectorParts {
    constructor(
        readonly target: string,
        readonly excluded: readonly string[],
    ) {}
}

/**
 * Takes [selector] apart as one attribute selector followed only by
 * `:not(<attribute selector>)`s. Throws on any other shape, so a selector
 * that also names an element, a combinator or a nested `:not` fails the test.
 */
export function splitFootnoteBodySelector(selector: string): FootnoteBodySelectorParts {
    const attribute = String.raw`\[[^\[\]]+\]`;
    const shape = new RegExp(`^(${attribute})((?::not\\(${attribute}\\))*)$`);
    const match = shape.exec(selector.trim());
    if (match === null) {
        throw new Error(`not an attribute selector with :not()s: ${selector}`);
    }
    const excluded = Array.from(match[2].matchAll(new RegExp(`:not\\((${attribute})\\)`, 'g')), (m) => m[1]);
    return new FootnoteBodySelectorParts(match[1], excluded);
}

/** One rule of a stylesheet: its selector and its declarations, both trimmed. */
export class CssRuleText {
    constructor(
        readonly selector: string,
        readonly declarations: string,
    ) {}
}

/**
 * [selector] with its white space collapsed and every attribute value quoted:
 * Sass drops the quotes around a value that is a plain word (`[role~=doc-footnote]`),
 * so a compiled stylesheet and a hand-written one say the same selector two ways.
 */
function normalizeSelector(selector: string): string {
    return selector.trim()
        .replace(/\s+/g, ' ')
        .replace(/([~|^$*]?=)([^"'\]\s]+)\]/g, '$1"$2"]');
}

/**
 * The innermost rules of [css], comments left out, one per selector of a
 * selector list. The lists split at every comma: no selector a test reads here
 * holds a comma of its own.
 */
export function parseCssRules(css: string): CssRuleText[] {
    return Array.from(removeCssComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)).flatMap((m) => {
        // Text before a rule may end a statement, such as `@namespace …;`.
        const selectorList = m[1].split(';').pop() ?? '';
        return selectorList.split(',').map((selector) => new CssRuleText(
            normalizeSelector(selector),
            m[2].trim().replace(/\s+/g, ' '),
        ));
    });
}

/** The innermost rules of [css] whose selector names a footnote. */
export function findFootnoteRules(css: string): CssRuleText[] {
    return parseCssRules(css).filter((rule) => /footnote/.test(rule.selector));
}
