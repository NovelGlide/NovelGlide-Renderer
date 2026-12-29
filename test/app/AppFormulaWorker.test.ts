import * as fs from 'fs';

import { AppFormulaWorker } from '@src/app/AppFormulaWorker';
import { resolveRepoPath } from '../support/RepoPath';

/** The worker's global scope, with the page's end of it in the test's hands. */
class FakeWorkerScope {
    readonly postMessage = jest.fn();

    readonly importScripts = jest.fn((path: string) => {
        jest.requireActual(path.replace(/^fonts/, '@mathjax/mathjax-newcm-font/svg/dynamic'));
    });

    readonly addEventListener = jest.fn();

    /** The page posts [data]. */
    receive(data: unknown): void {
        const [type, listener] = this.addEventListener.mock.calls[0];
        expect(type).toBe('message');
        listener({ data });
    }
}

describe('AppFormulaWorker', () => {
    const scope = new FakeWorkerScope();

    beforeAll(() => {
        new AppFormulaWorker(scope).start();
        Object.assign(globalThis, { MathJax: Reflect.get(scope, 'MathJax') });
    });

    afterAll(() => {
        Reflect.deleteProperty(globalThis, 'MathJax');
    });

    it('answers a request once, with a drawing or null for each formula in order, under its id', () => {
        const build = (content: string): string => `<math xmlns="http://www.w3.org/1998/Math/MathML">${content}</math>`;

        scope.receive({ id: 7, sources: [build('<mi>x</mi>'), build('<mfoo/>'), build('<mi mathvariant="double-struck">C</mi>')] });

        expect(scope.postMessage).toHaveBeenCalledTimes(1);
        const [reply] = scope.postMessage.mock.calls[0];
        expect(reply.id).toBe(7);
        expect(reply.drawings.map((drawing: unknown) => drawing !== null)).toEqual([true, false, true]);
        expect(reply.drawings[0].svg).toContain('<svg');
        // The font's file, beside the worker's script.
        expect(scope.importScripts.mock.calls).toEqual([['fonts/double-struck.js']]);
        // It crosses to the page as a copy.
        expect(JSON.parse(JSON.stringify(reply))).toEqual({ ...reply, drawings: reply.drawings.map((drawing: object | null) => drawing && { ...drawing }) });
    });

    it('its entry adds Object.hasOwn before MathJax, which iOS before 15.4 lacks', () => {
        const source = fs.readFileSync(resolveRepoPath('src/app/formula-worker.js'), 'utf8');

        expect(source.indexOf("import 'core-js/actual/object/has-own';")).toBeGreaterThan(-1);
        expect(source.indexOf("import 'core-js/actual/object/has-own';"))
            .toBeLessThan(source.indexOf("import { AppFormulaWorker }"));
    });
});
