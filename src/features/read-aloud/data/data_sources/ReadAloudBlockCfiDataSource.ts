import { ReadAloudCfiTextPositionEntity } from '../../domain/entities/ReadAloudCfiTextPositionEntity';
import type { BookTextPositionEntity } from '../../../../core/book-text/domain/entities/BookTextPositionEntity';

/** A CFI as foliate writes it, the path inside `epubcfi(…)`. */
const CFI_PATTERN = /^epubcfi\((.*)\)$/;

/**
 * Writes the CFI of a character in a section's text, the same string
 * `view.getCFI(index, range)` gives for a range collapsed there. One instance
 * serves one section's document.
 *
 * foliate's `fromRange` re-reads a node's whole sibling list, and each
 * ancestor's, for every position it is asked about, so a section of N sibling
 * blocks costs N² steps; its `nodeToParts` and `indexChildNodes`
 * (`foliate-js/epubcfi.js`) are private to that module and cannot be handed a
 * cache. This reads each sibling list once per instance, by the same rules:
 * only element and character-data children count; elements take the even
 * steps from 2 and the text between two elements one odd step, its nodes
 * joined so an offset counts from the chunk's first; the path stops below the
 * document element, and an element's `id` is written in brackets with
 * foliate's escaping.
 */
export class ReadAloudBlockCfiDataSource {
    /** The path of each element whose sibling list has been read; held as long as the instance. */
    private readonly _elementPaths = new Map<Node, string>();

    /** The position of each character-data node whose sibling list has been read. */
    private readonly _textPositions = new Map<Node, ReadAloudCfiTextPositionEntity>();

    /** [_baseCfi] is the section's own, as `view.getCFI(index)` gives it. */
    constructor(private readonly _baseCfi: string) {}

    /** The CFI of the character at [offset] in [node]. */
    writeCfi({ node, offset }: BookTextPositionEntity): string {
        if (!this._textPositions.has(node)) {
            this._readChildren(node.parentNode as Element);
        }
        const { path, chunkOffset } = this._textPositions
            .get(node) as ReadAloudCfiTextPositionEntity;
        return this._joinIndirection(`${path}:${chunkOffset + offset}`);
    }

    /**
     * [localPath] after the section's CFI, past an indirection step: foliate's
     * `joinIndir` (`foliate-js/epubcfi.js`), which unwraps each part from
     * `epubcfi(…)`, joins them with `!` and wraps the whole again.
     */
    private _joinIndirection(localPath: string): string {
        const base = CFI_PATTERN.exec(this._baseCfi)?.[1] ?? this._baseCfi;
        return `epubcfi(${base}!${localPath})`;
    }

    private _findPath(element: Element): string {
        if (element === element.ownerDocument.documentElement) {
            return '';
        }
        if (!this._elementPaths.has(element)) {
            this._readChildren(element.parentNode as Element);
        }
        return this._elementPaths.get(element) as string;
    }

    /** Notes the path of each child of [parent]. */
    private _readChildren(parent: Element): void {
        const parentPath = this._findPath(parent);
        // foliate's virtual "before" step.
        let step = 0;
        let chunkLength = 0;
        parent.childNodes.forEach((child) => {
            if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
                if (step % 2 === 0) {
                    step += 1;
                    chunkLength = 0;
                }
                this._textPositions.set(child, new ReadAloudCfiTextPositionEntity(`${parentPath}/${step}`, chunkLength));
                chunkLength += (child as CharacterData).data.length;
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                // Two elements in a row have an empty chunk between them.
                step += step % 2 === 0 ? 2 : 1;
                const { id } = child as Element;
                this._elementPaths.set(
                    child,
                    `${parentPath}/${step}${id ? `[${id.replace(/[\^[\](),;=]/g, '^$&')}]` : ''}`,
                );
            }
        });
    }
}
