import type { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import { BookTextBlockEntity } from '@src/core/book-text/domain/entities/BookTextBlockEntity';
import { BookTextPositionEntity } from '@src/core/book-text/domain/entities/BookTextPositionEntity';
import { BookTextReadingEntity } from '@src/core/book-text/domain/entities/BookTextReadingEntity';
import { ReadAloudSectionTextDataSource } from '@src/features/read-aloud/data/data_sources/ReadAloudSectionTextDataSource';
import { ReadAloudSectionTextEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSectionTextEntity';
import { ReadAloudSentenceSpanEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceSpanEntity';
import { buildBookTextBlockDataSource } from './CoreParts';
import { buildSectionCfi } from './FoliateCfi';

/**
 * A `ReadAloudSectionTextDataSource` over a `BookTextBlockDataSource` that
 * reads each block as [readBlock] says, so a test hands the data source the
 * read text it means, whatever the markup.
 */
export function buildSectionTextDataSourceReading(
    readBlock: (block: BookTextBlockEntity) => BookTextReadingEntity,
): ReadAloudSectionTextDataSource {
    const bookTextBlockDataSource: BookTextBlockDataSource = buildBookTextBlockDataSource();
    jest.spyOn(bookTextBlockDataSource, 'readBlock').mockImplementation(readBlock);
    return new ReadAloudSectionTextDataSource(bookTextBlockDataSource);
}

/** [block]'s first text node read as it is: every code unit, none dropped or collapsed. */
function readRawText(block: BookTextBlockEntity): BookTextReadingEntity {
    const node = block.first;
    return new BookTextReadingEntity(
        node.data,
        Array.from({ length: node.data.length }, (_, offset) => new BookTextPositionEntity(node, offset)),
    );
}

/**
 * A data source that reads each block's one text node as it is, with no
 * whitespace collapsed; built for each use, as a test may restore every
 * spy after it.
 */
function buildRawTextDataSource(): ReadAloudSectionTextDataSource {
    return buildSectionTextDataSourceReading(readRawText);
}

/** One block in a section of its own: [text] as the only text node of a `<p>`, read as it is. */
function buildRawSection(text: string): ReadAloudSectionTextEntity {
    const doc = document.implementation.createHTMLDocument('t');
    const paragraph = doc.createElement('p');
    const node = doc.createTextNode(text);
    paragraph.append(node);
    doc.body.append(paragraph);
    return new ReadAloudSectionTextEntity(doc, [new BookTextBlockEntity(paragraph, node, [])], buildSectionCfi(3));
}

/** The offset a CFI into one block's only text node ends on. */
function readCfiOffset(cfi: string): number {
    return Number(/:(\d+)\)$/.exec(cfi)![1]);
}

/**
 * [text] cut into the sentences read aloud, as the data source cuts a block
 * whose read text is [text]: each sentence's text, and where it lies in
 * [text], read off the CFIs of its first character and of the place after its
 * last.
 */
export function cutSentences(text: string): ReadAloudSentenceSpanEntity[] {
    return buildRawTextDataSource().buildSentencesReply('r', buildRawSection(text), null, Infinity, false).sentences.map(
        (sentence) => new ReadAloudSentenceSpanEntity(
            sentence.text,
            readCfiOffset(sentence.startCfi),
            readCfiOffset(sentence.endCfi),
        ),
    );
}

/** [text] as read aloud: the cleaned text of its sentences, one per line. */
export function readAloud(text: string): string {
    return cutSentences(text).map((sentence) => sentence.text).join('\n');
}

/**
 * How many UTF-16 code units [text] holds once cleaned, as the data source
 * counts the read characters of a block whose read text is [text].
 */
export function countCleaned(text: string): number {
    const section = buildRawSection(text);
    const node = section.blocks[0].first;
    const start = section.doc.createRange();
    start.setStart(node, 0);
    const end = section.doc.createRange();
    end.setStart(node, text.length);
    return buildRawTextDataSource().buildOffsetInRangeReply('r', section, start, end, end).offset;
}
