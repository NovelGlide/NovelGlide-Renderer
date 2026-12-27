/** `nearbyPageHidden {requestId}`: the page in view is drawn again, as [requestId] asked. */
export class NearbyPageHiddenDto {
    constructor(readonly requestId: string) {}
}
