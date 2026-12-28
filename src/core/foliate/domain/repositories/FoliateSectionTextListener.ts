/** Prepares the text of a reflowed section before foliate loads it. */
export interface FoliateSectionTextListener {
    /**
     * The document foliate loads for a section, given its [text] of
     * [mediaType] with every link in it resolved. The section waits for the
     * answer. The elements and their text must stay as they are: every CFI
     * counts them. Only attributes may be added.
     */
    onSectionTextLoadedAsync(text: string, mediaType: string): Promise<string>;
}
