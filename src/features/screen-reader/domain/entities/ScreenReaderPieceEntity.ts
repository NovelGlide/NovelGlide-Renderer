import { ScreenReaderPieceKindEnum } from './ScreenReaderPieceKindEnum';

/** The kinds that are running text, which one piece may hold several stretches of. */
const TEXT_KINDS: ReadonlySet<ScreenReaderPieceKindEnum> = new Set([
    ScreenReaderPieceKindEnum.Text,
    ScreenReaderPieceKindEnum.Heading,
    ScreenReaderPieceKindEnum.Link,
]);

const WHITE_SPACE = /\s+/g;

/**
 * One thing a screen reader stops at: a paragraph as far as one column shows
 * it, a link, a picture. Its box is where it is on the screen once its page
 * is in view.
 */
export class ScreenReaderPieceEntity {
    constructor(
        /** Names the piece among all of the book, the same each time its page is cut alike. */
        readonly key: string,
        readonly kind: ScreenReaderPieceKindEnum,
        /** What is read; empty for a picture or a formula the book gives no words for. */
        readonly text: string,
        /** The language the book gives the text; empty when it gives none. */
        readonly language: string,
        /** The column of its section it is in, counted from 0. */
        readonly column: number,
        readonly left: number,
        readonly top: number,
        readonly right: number,
        readonly bottom: number,
        /** The element of the page a double tap acts on; null when it does nothing. */
        readonly target: Element | null,
    ) {}

    /** Whether [next], right after this piece in the same block, is read on with it. */
    isContinuedBy(next: ScreenReaderPieceEntity): boolean {
        return TEXT_KINDS.has(this.kind)
            && this.kind === next.kind
            && this.target === next.target
            && this.column === next.column;
    }

    /** This piece with [next] added to it, in the language of the longer one. */
    join(next: ScreenReaderPieceEntity): ScreenReaderPieceEntity {
        return new ScreenReaderPieceEntity(
            this.key,
            this.kind,
            this.text + next.text,
            next.text.length > this.text.length ? next.language : this.language,
            this.column,
            Math.min(this.left, next.left),
            Math.min(this.top, next.top),
            Math.max(this.right, next.right),
            Math.max(this.bottom, next.bottom),
            this.target,
        );
    }

    /** This piece reading [text] in place of its own. */
    withText(text: string): ScreenReaderPieceEntity {
        return new ScreenReaderPieceEntity(
            this.key,
            this.kind,
            text,
            this.language,
            this.column,
            this.left,
            this.top,
            this.right,
            this.bottom,
            this.target,
        );
    }

    /** This piece with the white space of the book's source collapsed. */
    trim(): ScreenReaderPieceEntity {
        return this.withText(this.text.replace(WHITE_SPACE, ' ').trim());
    }

    /** Whether there is nothing to read in it: a stretch of white space. */
    get isBlank(): boolean {
        return TEXT_KINDS.has(this.kind) && this.text.trim() === '';
    }
}
