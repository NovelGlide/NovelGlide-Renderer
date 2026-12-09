import { FoliateBlobDataSource } from '@src/core/foliate/data/data_sources/FoliateBlobDataSource';

const WEBKIT_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const CHROMIUM_USER_AGENT = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36';

/** A blob whose text is [html], or whose text cannot be read. */
class TextBlob extends Blob {
    constructor(private readonly _html: string | null) {
        super([_html ?? '']);
    }

    text(): Promise<string> {
        return this._html === null ? Promise.reject(new Error('unreadable')) : Promise.resolve(this._html);
    }
}

/** The iframe `src` accessor of the platform, which records what it is set to. */
class NativeSrcAccessor {
    readonly setTo: string[] = [];

    readonly descriptor: PropertyDescriptor = {
        configurable: true,
        enumerable: true,
        get: (): string => '',
        set: (value: string): void => {
            this.setTo.push(value);
        },
    };
}

describe('FoliateBlobDataSource.installIframeSrcdocPolyfill', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;

    let native: NativeSrcAccessor;
    let registry: FoliateBlobDataSource;
    let counter: number;

    function setUserAgent(userAgent: string): void {
        Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: userAgent });
    }

    /** A blob: URL the registry holds [blob] under. */
    function registerBlob(blob: Blob): string {
        return URL.createObjectURL(blob);
    }

    async function settleAsync(): Promise<void> {
        for (let i = 0; i < 3; i++) {
            await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
        }
    }

    beforeEach(() => {
        counter = 0;
        URL.createObjectURL = (): string => {
            counter += 1;
            return `blob:https://reader/${counter}`;
        };
        URL.revokeObjectURL = (): void => undefined;
        native = new NativeSrcAccessor();
        Object.defineProperty(HTMLIFrameElement.prototype, 'src', native.descriptor);
        registry = new FoliateBlobDataSource();
        registry.install();
    });

    afterEach(() => {
        Object.defineProperty(HTMLIFrameElement.prototype, 'src', originalDescriptor!);
        URL.createObjectURL = originalCreate;
        URL.revokeObjectURL = originalRevoke;
        Reflect.deleteProperty(window.navigator, 'userAgent');
    });

    it('on WebKit a registered blob: URL becomes the iframe\'s srcdoc, the blob\'s text, and the native setter is not called', async () => {
        setUserAgent(WEBKIT_USER_AGENT);
        registry.installIframeSrcdocPolyfill();
        const frame = document.createElement('iframe');

        frame.src = registerBlob(new TextBlob('<p>section</p>'));
        await settleAsync();

        expect(frame.srcdoc).toBe('<p>section</p>');
        expect(native.setTo).toEqual([]);
    });

    it('on WebKit a blob whose text cannot be read goes to the native setter with the same URL', async () => {
        setUserAgent(WEBKIT_USER_AGENT);
        registry.installIframeSrcdocPolyfill();
        const frame = document.createElement('iframe');
        const url = registerBlob(new TextBlob(null));

        frame.src = url;
        await settleAsync();

        expect(native.setTo).toEqual([url]);
        expect(frame.srcdoc).toBe('');
    });

    it.each([
        ['a non-blob URL', 'https://reader/section.xhtml'],
        ['a blob: URL nobody registered', 'blob:https://reader/unregistered'],
    ])('on WebKit %s goes straight to the native setter', async (_label, url) => {
        setUserAgent(WEBKIT_USER_AGENT);
        registry.installIframeSrcdocPolyfill();
        const frame = document.createElement('iframe');

        frame.src = url;
        await settleAsync();

        expect(native.setTo).toEqual([url]);
        expect(frame.srcdoc).toBe('');
    });

    it('on Chromium the iframe src setter is left as it was', () => {
        setUserAgent(CHROMIUM_USER_AGENT);

        registry.installIframeSrcdocPolyfill();

        expect(Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src')?.set).toBe(native.descriptor.set);
    });
});

describe('FoliateBlobDataSource.install', () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;

    afterEach(() => {
        URL.createObjectURL = originalCreate;
        URL.revokeObjectURL = originalRevoke;
    });

    it('installing again wraps nothing more: createObjectURL and revokeObjectURL stay the ones the first install left', () => {
        URL.createObjectURL = (): string => 'blob:https://reader/1';
        URL.revokeObjectURL = (): void => undefined;
        const registry = new FoliateBlobDataSource();
        registry.install();
        const create = URL.createObjectURL;
        const revoke = URL.revokeObjectURL;

        registry.install();

        expect(URL.createObjectURL).toBe(create);
        expect(URL.revokeObjectURL).toBe(revoke);
    });
});

describe('FoliateBlobDataSource.installIframeSrcdocPolyfill: an iframe src accessor it cannot wrap', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');

    afterEach(() => {
        Object.defineProperty(HTMLIFrameElement.prototype, 'src', originalDescriptor!);
        Reflect.deleteProperty(window.navigator, 'userAgent');
    });

    function readSrcDescriptor(): PropertyDescriptor | undefined {
        return Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
    }

    function installOnWebKitWith(descriptor: PropertyDescriptor | null): void {
        Reflect.deleteProperty(HTMLIFrameElement.prototype, 'src');
        if (descriptor !== null) {
            Object.defineProperty(HTMLIFrameElement.prototype, 'src', descriptor);
        }
        Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: WEBKIT_USER_AGENT });
        new FoliateBlobDataSource().installIframeSrcdocPolyfill();
    }

    it('no src accessor at all: nothing is installed and nothing throws', () => {
        expect(() => installOnWebKitWith(null)).not.toThrow();

        expect(readSrcDescriptor()).toBeUndefined();
    });

    it('a src with a getter and no setter is left as it was', () => {
        const descriptor: PropertyDescriptor = { configurable: true, enumerable: true, get: (): string => '' };

        installOnWebKitWith(descriptor);

        expect(readSrcDescriptor()).toEqual(descriptor);
    });

    it('a src with a setter and no getter is left as it was', () => {
        const descriptor: PropertyDescriptor = { configurable: true, enumerable: true, set: (): void => undefined };

        installOnWebKitWith(descriptor);

        expect(readSrcDescriptor()).toEqual(descriptor);
    });
});
