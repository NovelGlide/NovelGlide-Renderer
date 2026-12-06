/**
 * Lifecycle state for a `<foliate-view>` instance held by
 * `FoliatePreloadCoordinator`. Slots transition:
 *
 *   Idle → Loading → Ready → Active → discarded
 *
 * - `Idle`     — slot exists in DOM but has no book opened
 * - `Loading`  — `view.open(file)` + adjacent-section `goTo` in flight
 * - `Ready`    — adjacent section fully laid out + image-decoded; off-screen
 * - `Active`   — currently in viewport; the source of truth for bridge events
 *
 * The coordinator may also discard a slot when invalidating (TOC jump,
 * settings layout change). On discard the slot's `view` is
 * removed from the DOM and the slot reference is dropped.
 *
 * Internal only; the values never leave the renderer.
 */
export enum FoliateSlotStateEnum {
    Idle,
    Loading,
    Ready,
    Active,
}
