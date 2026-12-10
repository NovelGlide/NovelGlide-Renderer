/**
 * A spine section: its container-relative file name [href], and whether it
 * is linear. A non-linear one (`linear="no"`) is shown only when a link leads
 * to it, and a forward page turn from it goes on to the next linear section.
 */
export class ReadAloudSpineSectionEntity {
    constructor(
        readonly href: string,
        readonly isLinear: boolean,
    ) {}
}
