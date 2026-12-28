/** What Flutter tells the marks over the text. */
export interface TextMarkHostRepository {
    /** Hands [onPageColor] each page colour `setPageColor` sends, a CSS colour. */
    listenPageColor(onPageColor: (color: string) => void): void;

    /** Hands [onOutlineColor] each colour `setMarkOutlineColor` sends, a CSS colour. */
    listenOutlineColor(onOutlineColor: (color: string) => void): void;
}
