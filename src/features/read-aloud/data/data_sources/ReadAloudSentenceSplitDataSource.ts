import { ReadAloudSentenceSpanEntity } from '../../domain/entities/ReadAloudSentenceSpanEntity';
import { ReadAloudTextCleanDataSource } from './ReadAloudTextCleanDataSource';

const FULL_WIDTH_END_MARKS: ReadonlySet<string> = new Set(['。', '！', '？']);
const ASCII_END_MARKS: ReadonlySet<string> = new Set(['!', '?', '.']);
const CLOSING_MARKS: ReadonlySet<string> = new Set(['」', '』', '）', ')', '”', '’', '"', '\'', '】', ']']);

/**
 * The whitespace a sentence is trimmed of and an ASCII end mark is cut at:
 * Unicode 6.3 White_Space plus U+FEFF, less the controls the cleaning has
 * already turned into a space. The set must not change, since the host keys
 * its audio by the sentence text. JavaScript's `trim` and `\s` follow the
 * engine's Unicode version and leave out U+0085, so the set is spelled out.
 */
const SPACE = /[\n\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]/u;

/**
 * A letter or a digit, as the engine's Unicode data classes it; a sentence
 * with neither is not read.
 */
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/**
 * A text cleaned and cut into the sentences read aloud, one audio clip each.
 * The cut must not change: the host keys its audio by the sentence text, so a
 * sentence cut differently no longer finds its audio.
 * `test/fixtures/sentence_splitter/sentence_cases.json` pins the cut: each
 * row is a text and the sentences it must cut into, and this splitter's tests
 * check every row.
 *
 * The text is cleaned first, by [ReadAloudTextCleanDataSource]. A line break always
 * ends a sentence: a heading with no end mark is its own sentence, never the
 * start of the paragraph after it. Within a line, a sentence ends after
 * `。！？`, or after an ASCII `.!?` followed by a space, a closing mark or the
 * end of the line; closing marks and further end marks right after it stay
 * with it. A sentence is never cut inside, however long. Sentences are
 * trimmed, and one with no letter or digit (`◇◆◇`, `……。`) is dropped.
 */
export class ReadAloudSentenceSplitDataSource {
    private readonly _cleaner = new ReadAloudTextCleanDataSource();

    split(text: string): ReadAloudSentenceSpanEntity[] {
        const sentences: ReadAloudSentenceSpanEntity[] = [];
        // The current sentence runs from [start] to [end] in [text]: from its
        // first character that the cleaning keeps and that is no whitespace
        // to its last one, so it is already trimmed; [start] is null until it
        // has one. Every character is judged as the cleaning leaves it, and
        // a removed one is skipped. Once [isEnded], the sentence takes only
        // closing and end marks, and the next other character starts a new
        // one. A line break is never such a mark, so it ends the sentence
        // before it; being whitespace, it lies in neither.
        let start: number | null = null;
        let end = 0;
        let isEnded = false;
        let isAfterAsciiEnd = false;
        let offset = 0;
        for (const char of text) {
            const cleanedChar = this._cleaner.cleanChar(char);
            if (cleanedChar !== null) {
                if (this._isEndedBefore(cleanedChar, isAfterAsciiEnd)) {
                    isEnded = true;
                }
                if (this._isStartOfNext(isEnded, cleanedChar)) {
                    this._addSentence(sentences, text, start, end);
                    start = null;
                    isEnded = false;
                }
                if (!SPACE.test(cleanedChar)) {
                    start ??= offset;
                    end = offset + char.length;
                }
                if (FULL_WIDTH_END_MARKS.has(cleanedChar)) {
                    isEnded = true;
                }
                isAfterAsciiEnd = ASCII_END_MARKS.has(cleanedChar);
            }
            offset += char.length;
        }
        this._addSentence(sentences, text, start, end);
        return sentences;
    }

    /**
     * Whether [char] ends the sentence before it: a line break, or a space or
     * closing mark after an ASCII end mark.
     */
    private _isEndedBefore(char: string, isAfterAsciiEnd: boolean): boolean {
        return char === '\n'
            || (isAfterAsciiEnd && (SPACE.test(char) || CLOSING_MARKS.has(char)));
    }

    /**
     * Whether [char] starts a new sentence: the one before it is ended and
     * [char] is no trailing mark.
     */
    private _isStartOfNext(isEnded: boolean, char: string): boolean {
        return isEnded && !this._isTrailingMark(char);
    }

    private _isTrailingMark(char: string): boolean {
        return FULL_WIDTH_END_MARKS.has(char)
            || ASCII_END_MARKS.has(char)
            || CLOSING_MARKS.has(char);
    }

    /**
     * Adds the sentence from [start] to [end] (exclusive) in [text] to
     * [sentences], unless it has no character but whitespace ([start] is
     * null) or holds no letter or digit.
     */
    private _addSentence(
        sentences: ReadAloudSentenceSpanEntity[],
        text: string,
        start: number | null,
        end: number,
    ): void {
        if (start === null) {
            return;
        }
        const sentenceText = this._cleaner.clean(text.slice(start, end));
        if (LETTER_OR_DIGIT.test(sentenceText)) {
            sentences.push(new ReadAloudSentenceSpanEntity(sentenceText, start, end));
        }
    }
}
