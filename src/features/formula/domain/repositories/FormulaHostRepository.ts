/** What Flutter tells the formulas. */
export interface FormulaHostRepository {
    /**
     * Hands [onErrorText] the text Flutter's `setFormulaErrorText` sends, in
     * the app's language: what stands where a formula can't be drawn.
     */
    listenErrorText(onErrorText: (text: string) => void): void;
}
