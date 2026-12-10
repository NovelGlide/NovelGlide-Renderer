import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { TextStyleBackgroundEntity } from '../../domain/entities/TextStyleBackgroundEntity';
import type { TextStyleVariablesEntity } from '../../domain/entities/TextStyleVariablesEntity';
import type { TextStyleDocumentRepository } from '../../domain/repositories/TextStyleDocumentRepository';

/**
 * Writes the text style as inline variables on each document's root and
 * reads its body's computed background.
 */
export class TextStyleDocumentRepositoryImpl implements TextStyleDocumentRepository {
    writeVariables(doc: Document, variables: TextStyleVariablesEntity): void {
        const { style } = doc.documentElement;
        style.setProperty('--reader-font-size', `${variables.fontSize}px`);
        style.setProperty('--reader-line-height', `${variables.lineHeight}`);
        style.setProperty('--reader-font-color', variables.fontColor);
        style.setProperty('--reader-theme-font-color', variables.themeFontColor);
    }

    readBackground(doc: Document): TextStyleBackgroundEntity | null {
        const computedStyle = doc.defaultView?.getComputedStyle(doc.body);
        if (computedStyle === undefined) {
            return null;
        }
        return new TextStyleBackgroundEntity(
            new SharedCssColorEntity(computedStyle.backgroundColor),
            computedStyle.backgroundImage !== 'none',
        );
    }
}
