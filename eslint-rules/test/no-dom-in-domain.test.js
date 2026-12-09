import { describe, it } from 'node:test';

import { parser } from 'typescript-eslint';
import { RuleTester } from 'eslint';

import rule from '../no-dom-in-domain.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const LOOKUP = 'src/features/lookup';
const SERVICE = `${LOOKUP}/domain/services/LookupService.ts`;
const ENTITY = `${LOOKUP}/domain/entities/LookupRectEntity.ts`;
const REPOSITORY = `${LOOKUP}/domain/repositories/LookupDocumentRepository.ts`;
const CORE_SERVICE = 'src/core/book-text/domain/services/book-text/BookTextFinder.ts';
const IMPL = `${LOOKUP}/data/repositories/LookupDocumentRepositoryImpl.ts`;
const DATA_SOURCE = `${LOOKUP}/data/data_sources/LookupCaretDataSource.ts`;

ruleTester.run('novel-glide/no-dom-in-domain', rule, {
    valid: [
        // DOM types are free: a domain file names them and passes them along.
        { filename: SERVICE, code: 'function f(doc: Document, range: Range): Text | null { return null; }' },
        { filename: ENTITY, code: 'class E { constructor(readonly range: Range, readonly box: DOMRect) {} }' },
        { filename: REPOSITORY, code: 'interface R { listTextNodes(doc: Document): Text[]; }' },
        { filename: SERVICE, code: 'let x: typeof document | null = null;' },
        { filename: SERVICE, code: 'this._repository.readSelection(doc);' },
        // Members ordinary values share are left alone.
        { filename: SERVICE, code: 'node.data.charAt(offset); overlayer.remove(key); set.add(x); view.renderer.getContents();' },
        { filename: SERVICE, code: 'point.text.length; place.range; tap.target;' },
        // A local of a DOM global's name is not the global.
        { filename: SERVICE, code: 'const document = load(); document.title;' },
        { filename: SERVICE, code: 'function f(window: number) { return window + 1; }' },
        // data/, app/ and files outside the classification may touch the DOM.
        { filename: IMPL, code: 'doc.addEventListener("pointerup", f); document.createRange();' },
        { filename: DATA_SOURCE, code: 'node.parentElement.getBoundingClientRect();' },
        { filename: 'src/app/AppContainer.ts', code: 'window.communicationService = x;' },
        { filename: 'src/sass/x.ts', code: 'document.body;' },
    ],
    invalid: [
        // A value reference to a browser global.
        { filename: SERVICE, code: 'document.documentElement;', errors: [{ messageId: 'domGlobal' }, { messageId: 'domMember' }] },
        { filename: SERVICE, code: 'const t = window.setTimeout(f, 0);', errors: [{ messageId: 'domGlobal' }] },
        { filename: SERVICE, code: 'getComputedStyle(el);', errors: [{ messageId: 'domGlobal' }] },
        { filename: ENTITY, code: 'const isText = n === Node.TEXT_NODE;', errors: [{ messageId: 'domGlobal' }] },
        { filename: SERVICE, code: 'const box = new DOMRect(0, 0, 1, 1);', errors: [{ messageId: 'domGlobal' }] },
        { filename: CORE_SERVICE, code: 'requestAnimationFrame(f);', errors: [{ messageId: 'domGlobal' }] },
        // A member only the DOM has, however it is reached.
        { filename: SERVICE, code: 'doc.addEventListener("pointerup", f);', errors: [{ messageId: 'domMember' }] },
        { filename: SERVICE, code: 'const r = doc.createRange();', errors: [{ messageId: 'domMember' }] },
        { filename: SERVICE, code: 'range.getBoundingClientRect();', errors: [{ messageId: 'domMember' }] },
        { filename: SERVICE, code: 'doc["defaultView"];', errors: [{ messageId: 'domMember' }] },
        { filename: ENTITY, code: 'range.setEnd(end.startContainer, end.startOffset);', errors: [{ messageId: 'domMember' }, { messageId: 'domMember' }, { messageId: 'domMember' }] },
        { filename: REPOSITORY, code: 'const x = y?.ownerDocument;', errors: [{ messageId: 'domMember' }] },
        {
            filename: SERVICE,
            code: 'doc.getSelection()?.removeAllRanges();',
            errors: [{ messageId: 'domMember', data: { name: 'getSelection' } }, { messageId: 'domMember', data: { name: 'removeAllRanges' } }],
        },
    ],
});
