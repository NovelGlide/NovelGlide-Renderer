/**
 * One load the coordinator starts in a slot: its identity, and what to wait
 * on. [done] settles once the load's layout has ended — laid out, failed, or
 * superseded — and never rejects; how it ended is read off the slot, which
 * still holds this load (`slot.load === load`) only while it has its role.
 */
export class FoliateSlotLoadEntity {
    constructor(readonly done: Promise<void>) {}
}
