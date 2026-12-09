import { BookOpenService } from '@src/features/book-open/domain/services/BookOpenService';
import { BookTextReadableService } from '@src/core/book-text/domain/services/BookTextReadableService';
import { ColumnLayoutService } from '@src/features/column-layout/domain/services/ColumnLayoutService';
import { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FootnoteService } from '@src/features/footnote/domain/services/FootnoteService';
import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { ImageTapService } from '@src/features/image-tap/domain/services/ImageTapService';
import { LookupService } from '@src/features/lookup/domain/services/LookupService';
import { PageNavigationService } from '@src/features/page-navigation/domain/services/PageNavigationService';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { ReaderActiveSectionLoadedService } from '@src/features/reader/domain/services/ReaderActiveSectionLoadedService';
import { ReaderDocumentLoadedService } from '@src/features/reader/domain/services/ReaderDocumentLoadedService';
import { ReaderLayoutSettledService } from '@src/features/reader/domain/services/ReaderLayoutSettledService';
import { ReaderPageChangedService } from '@src/features/reader/domain/services/ReaderPageChangedService';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ReadingPositionService } from '@src/features/reading-position/domain/services/ReadingPositionService';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { TextStyleService } from '@src/features/text-style/domain/services/TextStyleService';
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
    readonly flutterChannelDataSource = new FakeFlutterChannel();

    /** Flutter sending to the routes the services registered on `flutterChannelDataSource`. */
    readonly flutter = new FlutterRouteCaller(this.flutterChannelDataSource);

    readonly foliateBlobDataSource = new FakeFoliateBlobRegistry();

    readonly foliateStaleColumnizeDataSource = new FoliateStaleColumnizeDataSource();

    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;

    readonly bookTextReadableService = new BookTextReadableService();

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

    readonly readerDocumentLoadedService: ReaderDocumentLoadedService;

    readonly readerActiveSectionLoadedService: ReaderActiveSectionLoadedService;

    readonly readerPageChangedService: ReaderPageChangedService;

    readonly readerLayoutSettledService: ReaderLayoutSettledService;

    constructor() {
        const { flutterChannelDataSource, foliateBlobDataSource, foliateStaleColumnizeDataSource, bookTextReadableService } = this;
        const foliateReaderRepositoryImpl = new FoliateReaderRepositoryImpl({ foliateStaleColumnizeDataSource });
        this.foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this.readingAidService = new ReadingAidService({ flutterChannelDataSource, foliateReaderRepositoryImpl });
        const { readingAidService } = this;
        this.textMarkService = new TextMarkService({ flutterChannelDataSource, foliateReaderRepositoryImpl, readingAidService });
        const { textMarkService } = this;
        this.highlightService = new HighlightService({ flutterChannelDataSource, foliateReaderRepositoryImpl });
        this.lookupService = new LookupService({ flutterChannelDataSource, foliateReaderRepositoryImpl, readingAidService });
        this.footnoteService = new FootnoteService({ flutterChannelDataSource });
        this.imageTapService = new ImageTapService({ flutterChannelDataSource, foliateBlobDataSource });
        this.readAloudService = new ReadAloudService({
            flutterChannelDataSource, foliateReaderRepositoryImpl, textMarkService, bookTextReadableService,
        });
        const { highlightService, lookupService, footnoteService, imageTapService, readAloudService } = this;

        this.pageNavigationService = new PageNavigationService({ flutterChannelDataSource, foliateReaderRepositoryImpl });
        const { pageNavigationService } = this;
        this.bookOpenService = new BookOpenService({
            flutterChannelDataSource, foliateReaderRepositoryImpl, readAloudService, pageNavigationService,
        });
        const { bookOpenService } = this;
        this.readingPositionService = new ReadingPositionService({ flutterChannelDataSource, foliateReaderRepositoryImpl });
        const { readingPositionService } = this;
        this.textStyleService = new TextStyleService({ flutterChannelDataSource, foliateReaderRepositoryImpl, readingAidService });
        const { textStyleService } = this;
        this.columnLayoutService = new ColumnLayoutService({ flutterChannelDataSource, foliateReaderRepositoryImpl });

        this.readerDocumentLoadedService = new ReaderDocumentLoadedService({
            foliateReaderRepositoryImpl, pageNavigationService, imageTapService, highlightService, lookupService, textStyleService, readingAidService,
        });
        this.readerActiveSectionLoadedService = new ReaderActiveSectionLoadedService({
            foliateReaderRepositoryImpl, textStyleService, bookOpenService, highlightService, footnoteService, readingAidService,
        });
        this.readerPageChangedService = new ReaderPageChangedService({
            readAloudService, textMarkService, readingAidService,
        });
        this.readerLayoutSettledService = new ReaderLayoutSettledService({
            foliateReaderRepositoryImpl, readingAidService, bookTextReadableService, readAloudService, readingPositionService,
        });

        foliateReaderRepositoryImpl.setDocumentLoadedListener(this.readerDocumentLoadedService);
        foliateReaderRepositoryImpl.setActiveSectionLoadedListener(this.readerActiveSectionLoadedService);
        foliateReaderRepositoryImpl.setWritingModeListener(readingPositionService);
        foliateReaderRepositoryImpl.setPositionListener(readingPositionService);
        foliateReaderRepositoryImpl.setPageChangedListener(this.readerPageChangedService);
        foliateReaderRepositoryImpl.setPaintConfirmedListener(readingPositionService);
        foliateReaderRepositoryImpl.setLayoutSettledListener(this.readerLayoutSettledService);
    }

    /** The five services Flutter's routes were once one class, built again over [flutterChannelDataSource], so a test reads the routes they alone register. */
    buildRouteServices(flutterChannelDataSource: FakeFlutterChannel): object[] {
        const { foliateReaderRepositoryImpl, readAloudService, pageNavigationService, readingAidService } = this;
        return [
            new BookOpenService({ flutterChannelDataSource, foliateReaderRepositoryImpl, readAloudService, pageNavigationService }),
            new PageNavigationService({ flutterChannelDataSource, foliateReaderRepositoryImpl }),
            new ReadingPositionService({ flutterChannelDataSource, foliateReaderRepositoryImpl }),
            new TextStyleService({ flutterChannelDataSource, foliateReaderRepositoryImpl, readingAidService }),
            new ColumnLayoutService({ flutterChannelDataSource, foliateReaderRepositoryImpl }),
        ];
    }
}
