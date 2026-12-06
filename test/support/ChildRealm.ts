/** The window of the one hidden iframe of this test file, made on first use. */
let childRealmWindow: (Window & typeof globalThis) | null = null;

/**
 * The child window every fake section document of this test file is made in.
 * Its nodes belong to its realm, as a frame's do in production, so `node
 * instanceof Element` against the test's own window is false for them.
 * A section document has no iframe of its own: an iframe per document keeps
 * its jsdom Window alive for the rest of the test file, so the one iframe is
 * created here, once, and stays. It hangs under the root element, not the
 * body, so a test clearing the body does not detach it.
 */
export function findChildRealmWindow(): Window & typeof globalThis {
    if (childRealmWindow === null) {
        const realmFrame = document.createElement('iframe');
        realmFrame.style.display = 'none';
        document.documentElement.appendChild(realmFrame);
        childRealmWindow = realmFrame.contentWindow as Window & typeof globalThis;
    }
    return childRealmWindow;
}

/**
 * The window a fake section document reports as its `defaultView`: reads go
 * to the shared child window except for [overrides], and a write lands in
 * [overrides], never on the shared window, so no test sees what another set.
 */
export class SectionWindowProxyHandler implements ProxyHandler<Window> {
    constructor(private readonly _overrides: Record<string | symbol, unknown>) {}

    get(target: Window, key: string | symbol): unknown {
        return key in this._overrides ? this._overrides[key] : Reflect.get(target, key, target);
    }

    set(_target: Window, key: string | symbol, value: unknown): boolean {
        this._overrides[key] = value;
        return true;
    }
}
