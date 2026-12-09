import type { TextStyleBackgroundEntity } from '../entities/TextStyleBackgroundEntity';
import type { TextStyleVariablesEntity } from '../entities/TextStyleVariablesEntity';

/** A section document's side of the text style: the variables on its root and the background it paints. */
export interface TextStyleDocumentRepository {
    /** Writes [variables] on [doc]'s root, where `book-content.sass` reads them. */
    writeVariables(doc: Document, variables: TextStyleVariablesEntity): void;

    /** [doc]'s background as its body computes it; null when its frame is gone (no window to compute in). */
    readBackground(doc: Document): TextStyleBackgroundEntity | null;
}
