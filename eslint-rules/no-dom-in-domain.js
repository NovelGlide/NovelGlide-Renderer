// `domain/` never touches the DOM, the layout or the browser: what reads or
// changes a document, measures it, draws, listens for events or schedules a
// frame is data, behind a repository interface in `domain/repositories/`. A
// domain file may name DOM types and pass DOM objects it was handed along
// (an entity may hold a `Range`), but it reaches none of them:
// - no value reference to a browser global (`document`, `window`,
//   `getComputedStyle`, `NodeFilter`, `Node`, `Element`, …); a type
//   reference is free;
// - no access to a member only the DOM has (`createRange`,
//   `getBoundingClientRect`, `addEventListener`, `parentElement`, …).
// Member names that ordinary values share (`style`, `remove`, `contains`,
// `data`) are left out, so the list cannot catch every DOM use: it catches
// the ones no value of ours has. Folder classification: `src-layout.js`.

import { DOMAIN_LAYER, MODULE_AREAS, classify, getPathUnderSrc } from './src-layout.js';

export const DOM_GLOBALS = [
    'document', 'window', 'navigator', 'getComputedStyle', 'getSelection',
    'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'CSS',
    'NodeFilter', 'Node', 'Element', 'HTMLElement', 'SVGElement', 'Text',
    'Range', 'Document', 'DOMRect', 'DOMParser', 'MutationObserver',
    'ResizeObserver', 'IntersectionObserver', 'customElements', 'localStorage',
];

export const DOM_MEMBERS = [
    'addEventListener', 'removeEventListener', 'dispatchEvent',
    'createRange', 'createTreeWalker', 'createElement', 'createElementNS',
    'createTextNode', 'createDocumentFragment',
    'getBoundingClientRect', 'getClientRects', 'getComputedStyle',
    'caretRangeFromPoint', 'caretPositionFromPoint', 'elementFromPoint',
    'querySelector', 'querySelectorAll', 'getElementById',
    'getElementsByTagName', 'getElementsByTagNameNS', 'getElementsByClassName',
    'closest', 'matches',
    'getAttribute', 'getAttributeNS', 'setAttribute', 'setAttributeNS',
    'removeAttribute', 'removeAttributeNS', 'hasAttribute', 'hasAttributeNS',
    'classList', 'setProperty', 'removeProperty', 'getPropertyValue',
    'appendChild', 'removeChild', 'insertBefore', 'replaceChildren',
    'textContent', 'innerHTML', 'outerHTML', 'innerText',
    'setStart', 'setEnd', 'setStartBefore', 'setStartAfter', 'setEndBefore',
    'setEndAfter', 'selectNode', 'selectNodeContents', 'collapse',
    'cloneRange', 'compareBoundaryPoints', 'comparePoint', 'isPointInRange',
    'startContainer', 'startOffset', 'endContainer', 'endOffset',
    'commonAncestorContainer', 'collapsed',
    'defaultView', 'documentElement', 'ownerDocument', 'body',
    'parentNode', 'parentElement', 'childNodes', 'firstChild', 'lastChild',
    'nextSibling', 'previousSibling', 'firstElementChild', 'nextElementSibling',
    'nodeType', 'nodeName', 'localName', 'tagName', 'namespaceURI',
    'getSelection', 'removeAllRanges', 'addRange', 'getRangeAt', 'rangeCount',
    'frameElement', 'scrollTop', 'scrollLeft', 'scrollHeight', 'scrollWidth',
    'clientWidth', 'clientHeight', 'offsetWidth', 'offsetHeight',
    'fonts', 'measureText', 'getContext',
];

const DOM_GLOBAL_SET = new Set(DOM_GLOBALS);
const DOM_MEMBER_SET = new Set(DOM_MEMBERS);

function getMemberName(node) {
    if (node.computed) {
        return node.property.type === 'Literal' ? String(node.property.value) : null;
    }
    return node.property.type === 'Identifier' ? node.property.name : null;
}

export default {
    meta: {
        type: 'problem',
        docs: { description: 'Keep the DOM, the layout and the browser out of `domain/`.' },
        schema: [],
        messages: {
            domGlobal:
                '`domain/` must not use `{{ name }}`: reach the document through a repository '
                + 'interface in `domain/repositories/`.',
            domMember:
                '`domain/` must not reach `.{{ name }}`, which only the DOM has: reach the document '
                + 'through a repository interface in `domain/repositories/`.',
        },
    },

    create(context) {
        const fromPath = getPathUnderSrc(context.filename);
        if (fromPath === null) {
            return {};
        }
        const from = classify(fromPath);
        if (!MODULE_AREAS.includes(from.area) || from.layer !== DOMAIN_LAYER) {
            return {};
        }
        return {
            MemberExpression(node) {
                const name = getMemberName(node);
                if (name !== null && DOM_MEMBER_SET.has(name)) {
                    context.report({ node: node.property, messageId: 'domMember', data: { name } });
                }
            },
            'Program:exit'(program) {
                const globalScope = context.sourceCode.getScope(program);
                for (const reference of globalScope.through) {
                    const { name } = reference.identifier;
                    // `typeof document` in a type names the global's type, not its value.
                    const isInTypeQuery = reference.identifier.parent?.type === 'TSTypeQuery';
                    const isValue = reference.isValueReference !== false
                        && reference.isTypeReference !== true
                        && !isInTypeQuery;
                    if (isValue && DOM_GLOBAL_SET.has(name)) {
                        context.report({ node: reference.identifier, messageId: 'domGlobal', data: { name } });
                    }
                }
            },
        };
    },
};
