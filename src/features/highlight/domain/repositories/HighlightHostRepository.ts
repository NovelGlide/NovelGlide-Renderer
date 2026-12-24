import type { HighlightEntity } from '../entities/HighlightEntity';

/**
 * What Flutter asks of the highlights, and what it is told back. A payload
 * that holds no highlight (or no list of them, or no id) reaches no listener.
 */
export interface HighlightHostRepository {
    /** Hands [onLoad] the whole list each `loadHighlights` sends. */
    listenLoadHighlights(onLoad: (highlights: readonly HighlightEntity[]) => void): void;

    /** Hands [onAdd] the highlight each `addHighlight` sends. */
    listenAddHighlight(onAdd: (highlight: HighlightEntity) => void): void;

    /** Hands [onRemove] the id each `removeHighlight` names. */
    listenRemoveHighlight(onRemove: (id: string) => void): void;

    /** Hands [onUpdate] the highlight each `updateHighlight` sends. */
    listenUpdateHighlight(onUpdate: (highlight: HighlightEntity) => void): void;

    /** Calls [onClear] on each `clearSelection`. */
    listenClearSelection(onClear: () => void): void;

    /**
     * Hands [onEditing] whether the reader is editing highlights, each time
     * `setHighlightEditing` says so.
     */
    listenHighlightEditing(onEditing: (isEditing: boolean) => void): void;

    /** Hands [onPick] the id each `pickHighlight` names. */
    listenPickHighlight(onPick: (id: string) => void): void;

    /** Calls [onClear] on each `clearPickedHighlight`. */
    listenClearPickedHighlight(onClear: () => void): void;

    /** Tells Flutter the reader tapped the highlight [id] names. */
    sendHighlightTapped(id: string): void;

    /** Tells Flutter the reader, editing highlights, tapped where none is. */
    sendTappedOutsideHighlights(): void;

    /**
     * Tells Flutter the page on screen now shows another selection or other
     * highlights than its last picture of it, and that they are painted.
     */
    sendPageMarksRepainted(): void;

    /** Tells Flutter the selection it was shown is gone. */
    sendSelectionDismissed(): void;

    /** Tells Flutter the reader selected [text], from [startCfi] to [endCfi]. */
    sendTextSelected(startCfi: string, endCfi: string, text: string): void;
}
