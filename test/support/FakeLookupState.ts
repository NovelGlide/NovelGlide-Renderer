/** What `HighlightService` asks of `LookupService`: whether a word is being looked up, and to stop or start again. */
export class FakeLookupState {
    readonly setEnabled = jest.fn();

    constructor(public isLookingUp: boolean = false) {}
}
