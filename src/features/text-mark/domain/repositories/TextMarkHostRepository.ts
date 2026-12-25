/** What Flutter tells the marks over the text. */
export interface TextMarkHostRepository {
    /**
     * Hands [onPageColor] each page colour `setPageColor` sends, a CSS colour;
     * [onMalformed] is called for one that is no non-empty string.
     */
    listenPageColor(onPageColor: (color: string) => void, onMalformed: () => void): void;

    /**
     * Hands [onOutlineColor] each colour `setMarkOutlineColor` sends, a CSS
     * colour; [onMalformed] is called for one that is no non-empty string.
     */
    listenOutlineColor(onOutlineColor: (color: string) => void, onMalformed: () => void): void;
}
