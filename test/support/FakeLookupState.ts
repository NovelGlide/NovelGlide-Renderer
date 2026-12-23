/** What `HighlightService` reads of `LookupService`: whether a word is being looked up. */
export class FakeLookupState {
    constructor(public isLookingUp: boolean = false) {}
}
