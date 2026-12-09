import { FoliatePatchInstaller } from '@src/foliate/runners/FoliatePatchInstaller';

/**
 * `FoliatePatchInstaller.installFixedLayoutArrivalSide`: a wrap of
 * `FixedLayout.prototype.goToSpread` that always arrives on the spread's first
 * page (the left page of a left-to-right book, the right page of a
 * right-to-left one), whatever side the caller asked for. Every other
 * argument and the result are foliate's own.
 *
 * `foliate-fxl` is defined here by a stand-in whose `goToSpread` records what
 * it was given; the stand-in's `rtl` is set per test.
 *
 * Techniques: decision table (book direction x side asked for), equivalence
 * partitioning (element registered or not), state transition (installed
 * twice).
 */
class FakeStaleColumnizePatcher {}

/** What one call of the original `goToSpread` received. */
class SpreadCallRecord {
    constructor(
        readonly index: number,
        readonly side: string,
        readonly reason: string | undefined,
        readonly receiver: unknown,
    ) {}
}

describe('FoliatePatchInstaller.installFixedLayoutArrivalSide', () => {
    const installer = new FoliatePatchInstaller({
        foliateStaleColumnizePatcher: new FakeStaleColumnizePatcher() as never,
    });

    it.skip('patches nothing and does not throw while foliate-fxl is not registered (not implemented yet)', () => {
        expect(customElements.get('foliate-fxl')).toBeUndefined();

        expect(() => installer.installFixedLayoutArrivalSide()).not.toThrow();
    });

    describe('when foliate-fxl is registered', () => {
        const calls: SpreadCallRecord[] = [];

        class FakeFixedLayout extends HTMLElement {
            rtl = false;

            async goToSpread(index: number, side: string, reason?: string): Promise<string> {
                calls.push(new SpreadCallRecord(index, side, reason, this));
                return `landed ${index}`;
            }
        }

        beforeAll(() => {
            customElements.define('foliate-fxl', FakeFixedLayout);
        });

        beforeEach(() => {
            calls.length = 0;
        });

        function buildLayout(rtl: boolean): FakeFixedLayout {
            const layout = document.createElement('foliate-fxl') as FakeFixedLayout;
            layout.rtl = rtl;
            return layout;
        }

        it.skip.each([
            ['[B8] a left-to-right book arriving from the back (right asked)', false, 'right', 'left'],
            ['[B8] a left-to-right book arriving from the front (left asked)', false, 'left', 'left'],
            ['[B8] a right-to-left book arriving from the back (left asked)', true, 'left', 'right'],
            ['[B8] a right-to-left book arriving from the front (right asked)', true, 'right', 'right'],
            ['[B8] a spread of one page, centre asked, left-to-right', false, 'center', 'left'],
        ])('%s: the spread opens on its first page (not implemented yet)', async (_name, rtl, asked, arrived) => {
            installer.installFixedLayoutArrivalSide();

            await buildLayout(rtl).goToSpread(3, asked, 'page');

            expect(calls.map((call) => call.side)).toEqual([arrived]);
        });

        it.skip('[B8] keeps the index, the reason, the receiver and the result as foliate gives them (not implemented yet)', async () => {
            installer.installFixedLayoutArrivalSide();
            const layout = buildLayout(false);

            const result = await layout.goToSpread(5, 'right', 'navigation');

            expect(result).toBe('landed 5');
            expect(calls).toEqual([new SpreadCallRecord(5, 'left', 'navigation', layout)]);
        });

        it.skip('[B8] a call with no reason still gives none (not implemented yet)', async () => {
            installer.installFixedLayoutArrivalSide();

            await buildLayout(true).goToSpread(1, 'left');

            expect(calls[0].reason).toBeUndefined();
        });

        it.skip('[B8] a layout whose direction changes between calls arrives on the side of the direction it has now (not implemented yet)', async () => {
            installer.installFixedLayoutArrivalSide();
            const layout = buildLayout(false);

            await layout.goToSpread(1, 'right');
            layout.rtl = true;
            await layout.goToSpread(2, 'left');

            expect(calls.map((call) => call.side)).toEqual(['left', 'right']);
        });
    });
});
