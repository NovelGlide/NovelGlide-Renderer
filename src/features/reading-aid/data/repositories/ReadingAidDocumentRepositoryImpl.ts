import { ReadingAidTextStyleEntity } from '../../domain/entities/ReadingAidTextStyleEntity';
import type { ReadingAidDocumentRepository } from '../../domain/repositories/ReadingAidDocumentRepository';

/** Reads a section document's DOM and computed style, and sets its edge reserve. */
export class ReadingAidDocumentRepositoryImpl implements ReadingAidDocumentRepository {
    hasBody(doc: Document): boolean {
        return !!doc.body;
    }

    readWritingMode(doc: Document): string {
        return doc.defaultView?.getComputedStyle(doc.body).writingMode ?? '';
    }

    readBodyText(doc: Document): string | undefined {
        return doc.body?.textContent;
    }

    listTextNodes(doc: Document): Text[] {
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        const nodes: Text[] = [];
        // SHOW_TEXT hands the walker text nodes only.
        let node = walker.nextNode() as Text | null;
        while (node) {
            nodes.push(node);
            node = walker.nextNode() as Text | null;
        }
        return nodes;
    }

    readTextStyle(node: Text): ReadingAidTextStyleEntity {
        const parent = node.parentElement;
        const style = parent
            ? node.ownerDocument.defaultView?.getComputedStyle(parent) ?? null
            : null;
        if (style === null) {
            return new ReadingAidTextStyleEntity(0, 0, undefined);
        }
        return new ReadingAidTextStyleEntity(
            this._parsePx(style.fontSize),
            this._parsePx(style.letterSpacing),
            style.color,
        );
    }

    buildReadingRange(node: Text, start: number, length: number): Range | null {
        const range = node.ownerDocument.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + length);
        return range.getClientRects().length === 0 ? null : range;
    }

    reserveVerticalEdge(doc: Document, reserve: string): void {
        // foliate re-asserts html padding (inline !important) on every
        // render, so a stylesheet rule never wins.
        doc.documentElement.style.setProperty('padding-block-start', reserve, 'important');
    }

    releaseVerticalEdge(doc: Document): void {
        doc.documentElement.style.removeProperty('padding-block-start');
    }

    /** A computed length in px; 0 when it is not a number. */
    private _parsePx(value: string): number {
        return parseFloat(value) || 0;
    }
}
