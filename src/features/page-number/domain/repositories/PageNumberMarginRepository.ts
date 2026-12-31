import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import type { PageNumberPlaceEntity } from '../entities/PageNumberPlaceEntity';

/** The bottom margin of the page, where the numbers stand. */
export interface PageNumberMarginRepository {
    /**
     * Which page of the section [doc] holds its view shows; null when it has none
     * (the view is gone, or shows no pages).
     */
    readPlace(doc: Document): PageNumberPlaceEntity | null;

    /**
     * Prints [numbers], one for each side in reading order, under the page of
     * [doc]'s view; null leaves a side with none.
     */
    writeNumbers(doc: Document, numbers: readonly (number | null)[]): void;

    /** Shows the numbers of [doc]'s view in [color]. */
    writeColor(doc: Document, color: SharedCssColorEntity): void;

    /** Shows every number [fontSize] CSS pixels tall, or as tall as the margin takes. */
    writeFontSize(fontSize: number): void;
}
