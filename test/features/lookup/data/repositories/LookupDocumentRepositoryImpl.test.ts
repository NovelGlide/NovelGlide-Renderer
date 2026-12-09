import { buildLookupDocumentRepository } from '../../../../support/LookupTaps';

/** A pointer event of [type] at ([x], [y]); jsdom has no `PointerEvent`. */
function buildPointerEvent(type: string, x: number, y: number): Event {
    const event = new Event(type, { bubbles: true });
    Object.defineProperties(event, { clientX: { value: x }, clientY: { value: y } });
    return event;
}

/** `LookupDocumentRepositoryImpl.listenTaps`: what the document's pointers tell the listener. */
describe('LookupDocumentRepositoryImpl.listenTaps', () => {
    it('a pointerdown tells the listener where it went down', () => {
        const doc = document.implementation.createHTMLDocument('t');
        const listener = { onTapStart: jest.fn(), onTapEnd: jest.fn() };
        buildLookupDocumentRepository().listenTaps(doc, listener);

        doc.body.dispatchEvent(buildPointerEvent('pointerdown', 12, 34));

        expect(listener.onTapStart).toHaveBeenCalledTimes(1);
        expect(listener.onTapStart).toHaveBeenCalledWith(expect.objectContaining({ x: 12, y: 34 }));
        expect(listener.onTapEnd).not.toHaveBeenCalled();
    });

    it('a pointerup tells the listener the document, the place and the element under the finger', () => {
        const doc = document.implementation.createHTMLDocument('t');
        const listener = { onTapStart: jest.fn(), onTapEnd: jest.fn() };
        buildLookupDocumentRepository().listenTaps(doc, listener);

        doc.body.dispatchEvent(buildPointerEvent('pointerup', 56, 78));

        expect(listener.onTapEnd).toHaveBeenCalledTimes(1);
        expect(listener.onTapEnd).toHaveBeenCalledWith(expect.objectContaining({
            doc, x: 56, y: 78, target: doc.body,
        }));
        expect(listener.onTapStart).not.toHaveBeenCalled();
    });
});
