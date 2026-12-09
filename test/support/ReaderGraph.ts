import { BookOpenService } from '@src/book-open/BookOpenService';
import { BookTextReadableFinder } from '@src/book-text/BookTextReadableFinder';
import { ColumnLayoutService } from '@src/column-layout/ColumnLayoutService';
import { FoliateBridge } from '@src/foliate/FoliateBridge';
import { FoliateStaleColumnizePatcher } from '@src/foliate/runners/FoliateStaleColumnizePatcher';
import { FootnoteService } from '@src/footnote/FootnoteService';
import { HighlightService } from '@src/highlight/HighlightService';
import { ImageTapService } from '@src/image-tap/ImageTapService';
import { LookupService } from '@src/lookup/LookupService';
import { PageNavigationService } from '@src/page-navigation/PageNavigationService';
import { ReadAloudService } from '@src/read-aloud/ReadAloudService';
import { ReaderActiveSectionLoadedRunner } from '@src/reader/runners/ReaderActiveSectionLoadedRunner';
import { ReaderDocumentLoadedRunner } from '@src/reader/runners/ReaderDocumentLoadedRunner';
import { ReaderLayoutSettledRunner } from '@src/reader/runners/ReaderLayoutSettledRunner';
import { ReaderPageChangedRunner } from '@src/reader/runners/ReaderPageChangedRunner';
import { ReadingAidService } from '@src/reading-aid/ReadingAidService';
import { ReadingPositionService } from '@src/reading-position/ReadingPositionService';
import { TextMarkService } from '@src/text-mark/TextMarkService';
import { TextStyleService } from '@src/text-style/TextStyleService';
import { FakeFlutterChannel } from './FakeFlutterChannel';
import { FakeFoliateBlobRegistry } from './FakeFoliateBlobRegistry';
import { FlutterRouteCaller } from './FlutterRouteCaller';

/**
 * The reader's parts built by hand, each with the `<Class>Dependencies` the
 * container hands it, over a `FakeFlutterChannel` and a
 * `FakeFoliateBlobRegistry`: the five reader services, the four
 * `reader/` runners, and the services they call (`ReadAloudService` builds its own
 * runners), one of each, with no Awilix in between. The seven foliate listeners are set the way `AppContainer.start()`
 * sets them, before anything connects. Build it in `beforeEach`, after the
 * test's `jest.mock` calls and a `document.getElementById('app')` exist: the
 * bridge reads `#app` when built.
 */
export class ReaderGraph {
    readonly flutterChannel = new FakeFlutterChannel();

    /** Flutter sending to the routes the services registered on `flutterChannel`. */
    readonly flutter = new FlutterRouteCaller(this.flutterChannel);

    readonly foliateBlobRegistry = new FakeFoliateBlobRegistry();

    readonly foliateStaleColumnizePatcher = new FoliateStaleColumnizePatcher();

    readonly foliateBridge: FoliateBridge;

    readonly bookTextReadableFinder = new BookTextReadableFinder();

    readonly readingAidService: ReadingAidService;

    readonly textMarkService: TextMarkService;

    readonly highlightService: HighlightService;

    readonly lookupService: LookupService;

    readonly footnoteService: FootnoteService;

    readonly imageTapService: ImageTapService;

    readonly readAloudService: ReadAloudService;

    readonly pageNavigationService: PageNavigationService;

    readonly bookOpenService: BookOpenService;

    readonly readingPositionService: ReadingPositionService;

    readonly textStyleService: TextStyleService;

    readonly columnLayoutService: ColumnLayoutService;

    readonly readerDocumentLoadedRunner: ReaderDocumentLoadedRunner;

    readonly readerActiveSectionLoadedRunner: ReaderActiveSectionLoadedRunner;

    readonly readerPageChangedRunner: ReaderPageChangedRunner;

    readonly readerLayoutSettledRunner: ReaderLayoutSettledRunner;

    constructor() {
        const { flutterChannel, foliateBlobRegistry, foliateStaleColumnizePatcher, bookTextReadableFinder } = this;
        const foliateBridge = new FoliateBridge({ foliateStaleColumnizePatcher });
        this.foliateBridge = foliateBridge;
        this.readingAidService = new ReadingAidService({ flutterChannel, foliateBridge });
        const { readingAidService } = this;
        this.textMarkService = new TextMarkService({ flutterChannel, foliateBridge, readingAidService });
        const { textMarkService } = this;
        this.highlightService = new HighlightService({ flutterChannel, foliateBridge });
        this.lookupService = new LookupService({ flutterChannel, foliateBridge, readingAidService });
        this.footnoteService = new FootnoteService({ flutterChannel });
        this.imageTapService = new ImageTapService({ flutterChannel, foliateBlobRegistry });
        this.readAloudService = new ReadAloudService({
            flutterChannel, foliateBridge, textMarkService, bookTextReadableFinder,
        });
        const { highlightService, lookupService, footnoteService, imageTapService, readAloudService } = this;

        this.pageNavigationService = new PageNavigationService({ flutterChannel, foliateBridge });
        const { pageNavigationService } = this;
        this.bookOpenService = new BookOpenService({
            flutterChannel, foliateBridge, readAloudService, pageNavigationService,
        });
        const { bookOpenService } = this;
        this.readingPositionService = new ReadingPositionService({ flutterChannel, foliateBridge });
        const { readingPositionService } = this;
        this.textStyleService = new TextStyleService({ flutterChannel, foliateBridge, readingAidService });
        const { textStyleService } = this;
        this.columnLayoutService = new ColumnLayoutService({ flutterChannel, foliateBridge });

        this.readerDocumentLoadedRunner = new ReaderDocumentLoadedRunner({
            foliateBridge, pageNavigationService, imageTapService, highlightService, lookupService, textStyleService, readingAidService,
        });
        this.readerActiveSectionLoadedRunner = new ReaderActiveSectionLoadedRunner({
            foliateBridge, textStyleService, bookOpenService, highlightService, footnoteService, readingAidService,
        });
        this.readerPageChangedRunner = new ReaderPageChangedRunner({
            readAloudService, textMarkService, readingAidService,
        });
        this.readerLayoutSettledRunner = new ReaderLayoutSettledRunner({
            foliateBridge, readingAidService, bookTextReadableFinder, readAloudService, readingPositionService,
        });

        foliateBridge.setDocumentLoadedListener(this.readerDocumentLoadedRunner);
        foliateBridge.setActiveSectionLoadedListener(this.readerActiveSectionLoadedRunner);
        foliateBridge.setWritingModeListener(readingPositionService);
        foliateBridge.setPositionListener(readingPositionService);
        foliateBridge.setPageChangedListener(this.readerPageChangedRunner);
        foliateBridge.setPaintConfirmedListener(readingPositionService);
        foliateBridge.setLayoutSettledListener(this.readerLayoutSettledRunner);
    }

    /** The five services Flutter's routes were once one class, built again over [flutterChannel], so a test reads the routes they alone register. */
    buildRouteServices(flutterChannel: FakeFlutterChannel): object[] {
        const { foliateBridge, readAloudService, pageNavigationService, readingAidService } = this;
        return [
            new BookOpenService({ flutterChannel, foliateBridge, readAloudService, pageNavigationService }),
            new PageNavigationService({ flutterChannel, foliateBridge }),
            new ReadingPositionService({ flutterChannel, foliateBridge }),
            new TextStyleService({ flutterChannel, foliateBridge, readingAidService }),
            new ColumnLayoutService({ flutterChannel, foliateBridge }),
        ];
    }
}
