/** What a pointer event carries that jsdom's `MouseEvent` has not. */
export interface FirePointerFields {
    pointerId?: number;
    isPrimary?: boolean;
    timeStamp?: number;
}

/**
 * Fires a pointer event of [type] at ([x], [y]) on [target]. jsdom has no
 * `PointerEvent`, so it is a `MouseEvent` of the pointer type given the
 * fields a browser's carries: by default the first finger, id 1, at time 0.
 */
export function firePointer(
    target: Element,
    type: 'pointerdown' | 'pointerup' | 'pointercancel',
    x: number,
    y: number,
    { pointerId = 1, isPrimary = true, timeStamp = 0 }: FirePointerFields = {},
): void {
    const event = new MouseEvent(type, {
        clientX: x, clientY: y, bubbles: true, cancelable: true,
    });
    Object.defineProperties(event, {
        pointerId: { value: pointerId },
        isPrimary: { value: isPrimary },
        timeStamp: { value: timeStamp },
    });
    target.dispatchEvent(event);
}
