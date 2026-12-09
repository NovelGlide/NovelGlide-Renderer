import type { ReadingAidKuromojiTokenEntity } from '../entities/ReadingAidKuromojiTokenEntity';

/** Splits Japanese text into morphemes, built from the kuromoji dictionary. */
export interface ReadingAidTokenizerRepository {
    /** The morphemes of [text], in order. */
    tokenize(text: string): ReadingAidKuromojiTokenEntity[];
}
