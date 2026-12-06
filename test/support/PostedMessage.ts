/** A message the page posted to Flutter, as the channel's `postMessage` received it. */
export class PostedMessage {
    constructor(readonly route: string, readonly data: unknown) {}
}
