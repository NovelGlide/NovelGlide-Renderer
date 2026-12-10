import type { TextStyleBackgroundEntity } from '../entities/TextStyleBackgroundEntity';
import type { TextStyleVariablesEntity } from '../entities/TextStyleVariablesEntity';

/** A section document's side of the text style: its root's variables and its background. */
export interface TextStyleDocumentRepository {
    /** Writes [variables] on [doc]'s root, where `book-content.sass` reads them. */
    writeVariables(doc: Document, variables: TextStyleVariablesEntity): void;

    /** [doc]'s background as its body computes it; null once its frame is gone (no window). */
    readBackground(doc: Document): TextStyleBackgroundEntity | null;
}
