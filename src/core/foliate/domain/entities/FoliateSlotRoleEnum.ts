/**
 * Slot role used to position the `<foliate-view>` in the DOM. The CSS in
 * `sass/main.sass` reads the `data-slot` attribute on the element:
 *
 *   data-slot="active" — transform: none (in viewport)
 *   data-slot="prev"   — transform: translateX(-100%) (off-screen left)
 *   data-slot="next"   — transform: translateX(-100%) (off-screen left)
 *   data-slot="temporary" — transform: translateX(-100%) (off-screen left):
 *                         a view laid out for one read and let go after it,
 *                         never one of the three slots
 *   data-slot="voice"  — transform: translateX(-100%) (off-screen left):
 *                         a view kept laid out for the section a read-aloud
 *                         voice reads, or the one after it, while none of
 *                         the three slots holds that section
 *   data-slot="preloaded-page" — transform: translateX(-100%) (off-screen left):
 *                         a second layout of the section in viewport, whose
 *                         other pages are raised from it to be photographed
 *
 * All but `active` stand to the left, never the right (gotcha #56).
 *
 * The role is independent of `state`: a slot's role says what the view is
 * kept for; `state` describes whether it's loading, ready, or active.
 */
export enum FoliateSlotRoleEnum {
    Active = 'active',
    Prev = 'prev',
    Next = 'next',
    Temporary = 'temporary',
    Voice = 'voice',
    PreloadedPage = 'preloaded-page',
}
