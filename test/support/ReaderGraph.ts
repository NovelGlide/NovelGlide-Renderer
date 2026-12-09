import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { LookupDocumentRepositoryImpl } from '@src/features/lookup/data/repositories/LookupDocumentRepositoryImpl';
import { TextStyleDocumentRepositoryImpl } from '@src/features/text-style/data/repositories/TextStyleDocumentRepositoryImpl';
import { PageNavigationSwipeRepositoryImpl } from '@src/features/page-navigation/data/repositories/PageNavigationSwipeRepositoryImpl';
import { TextMarkDrawingRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { FootnoteNoteRepositoryImpl } from '@src/features/footnote/data/repositories/FootnoteNoteRepositoryImpl';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadAloudBookRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudBookRepositoryImpl';
import { ReadAloudHighlightRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHighlightRepositoryImpl';
import { ReadAloudTextRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudTextRepositoryImpl';
import { ReadAloudHostRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHostRepositoryImpl';
import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { LookupHostRepositoryImpl } from '@src/features/lookup/data/repositories/LookupHostRepositoryImpl';
import { HighlightHostRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { FootnoteHostRepositoryImpl } from '@src/features/footnote/data/repositories/FootnoteHostRepositoryImpl';
import { BookOpenHostRepositoryImpl } from '@src/features/book-open/data/repositories/BookOpenHostRepositoryImpl';
import { TextMarkHostRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import { ImageTapImageRepositoryImpl } from '@src/features/image-tap/data/repositories/ImageTapImageRepositoryImpl';
import { ImageTapHostRepositoryImpl } from '@src/features/image-tap/data/repositories/ImageTapHostRepositoryImpl';
import { ReadingPositionHostRepositoryImpl } from '@src/features/reading-position/data/repositories/ReadingPositionHostRepositoryImpl';
import { TextStyleHostRepositoryImpl } from '@src/features/text-style/data/repositories/TextStyleHostRepositoryImpl';
import { PageNavigationHostRepositoryImpl } from '@src/features/page-navigation/data/repositories/PageNavigationHostRepositoryImpl';
import { BookOpenService } from '@src/features/book-open/domain/services/BookOpenService';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ColumnLayoutHostRepositoryImpl } from '@src/features/column-layout/data/repositories/ColumnLayoutHostRepositoryImpl';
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
import { FakeFlutterChannelDataSource } from './FakeFlutterChannelDataSource';
import { FakeFoliateBlobDataSource } from './FakeFoliateBlobDataSource';
import { FlutterRouteCaller } from './FlutterRouteCaller';

/**
 * The reader's parts built by hand, each with the `<Class>Dependencies` the
 * container hands it, over a `FakeFlutterChannelDataSource` and a
 * `FakeFoliateBlobDataSource`: the five reader services, the four
 * `reader/` runners, and the services they call (`ReadAloudService` builds its own
 * runners), one of each, with no Awilix in between. The seven foliate listeners are set the way `AppContainer.start()`
 * sets them, before anything connects. Build it in `beforeEach`, after the
 * test's `jest.mock` calls and a `document.getElementById('app')` exist: the
 * bridge reads `#app` when built.
 */
export class ReaderGraph {
    readonly flutterChannelDataSource = new FakeFlutterChannelDataSource();

    /** Flutter sending to the routes the services registered on `flutterChannelDataSource`. */
    readonly flutter = new FlutterRouteCaller(this.flutterChannelDataSource);

    readonly foliateBlobDataSource = new FakeFoliateBlobDataSource();

    readonly foliateStaleColumnizeDataSource = new FoliateStaleColumnizeDataSource();

    readonly foliateReaderRepository: FoliateReaderRepositoryImpl;

    readonly bookTextDocumentRepository = new BookTextDocumentRepositoryImpl();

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
        const { flutterChannelDataSource, foliateBlobDataSource, foliateStaleColumnizeDataSource, bookTextDocumentRepository } = this;
        const foliateReaderRepository = new FoliateReaderRepositoryImpl({ foliateStaleColumnizeDataSource });
        this.foliateReaderRepository = foliateReaderRepository;
        this.readingAidService = new ReadingAidService({ readingAidDocumentRepository: new ReadingAidDocumentRepositoryImpl(), readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDrawingRepository: new ReadingAidDrawingRepositoryImpl(), bookTextDocumentRepository, readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(), foliateReaderRepository });
        const { readingAidService } = this;
        this.textMarkService = new TextMarkService({ textMarkHostRepository: new TextMarkHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository, readingAidService, textMarkDrawingRepository: new TextMarkDrawingRepositoryImpl(), bookTextDocumentRepository });
        const { textMarkService } = this;
        this.highlightService = new HighlightService({ highlightDocumentRepository: new HighlightDocumentRepositoryImpl(), highlightHostRepository: new HighlightHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository });
        this.lookupService = new LookupService({ lookupHostRepository: new LookupHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository, readingAidService, lookupDocumentRepository: new LookupDocumentRepositoryImpl({ bookTextDocumentRepository }) });
        this.footnoteService = new FootnoteService({ footnoteHostRepository: new FootnoteHostRepositoryImpl({ flutterChannelDataSource }), footnoteNoteRepository: new FootnoteNoteRepositoryImpl(), bookTextDocumentRepository });
        this.imageTapService = new ImageTapService({
            imageTapHostRepository: new ImageTapHostRepositoryImpl({ flutterChannelDataSource }),
            imageTapImageRepository: new ImageTapImageRepositoryImpl({ foliateBlobDataSource }),
            foliateReaderRepository,
        });
        this.readAloudService = new ReadAloudService({
            readAloudHostRepository: new ReadAloudHostRepositoryImpl({ flutterChannelDataSource }),
            readAloudTextRepository: new ReadAloudTextRepositoryImpl({ foliateReaderRepository, bookTextDocumentRepository }),
            readAloudHighlightRepository: new ReadAloudHighlightRepositoryImpl({ foliateReaderRepository, bookTextDocumentRepository }),
            readAloudBookRepository: new ReadAloudBookRepositoryImpl({ foliateReaderRepository }),
        foliateReaderRepository,
        textMarkService,
        });
        const { highlightService, lookupService, footnoteService, imageTapService, readAloudService } = this;

        this.pageNavigationService = new PageNavigationService({ pageNavigationSwipeRepository: new PageNavigationSwipeRepositoryImpl(), pageNavigationHostRepository: new PageNavigationHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository });
        const { pageNavigationService } = this;
        this.bookOpenService = new BookOpenService({
            bookOpenHostRepository: new BookOpenHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository, readAloudService, pageNavigationService,
        });
        const { bookOpenService } = this;
        this.readingPositionService = new ReadingPositionService({ readingPositionHostRepository: new ReadingPositionHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository });
        const { readingPositionService } = this;
        this.textStyleService = new TextStyleService({ textStyleDocumentRepository: new TextStyleDocumentRepositoryImpl(), textStyleHostRepository: new TextStyleHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository, readingAidService, bookTextDocumentRepository });
        const { textStyleService } = this;
        this.columnLayoutService = new ColumnLayoutService({
            columnLayoutHostRepository: new ColumnLayoutHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository,
        });

        this.readerDocumentLoadedService = new ReaderDocumentLoadedService({
            pageNavigationService, imageTapService, highlightService, lookupService, textStyleService, readingAidService,
        });
        this.readerActiveSectionLoadedService = new ReaderActiveSectionLoadedService({
            foliateReaderRepository, textStyleService, bookOpenService, highlightService, footnoteService, readingAidService,
        });
        this.readerPageChangedService = new ReaderPageChangedService({
            readAloudService, textMarkService, readingAidService,
        });
        this.readerLayoutSettledService = new ReaderLayoutSettledService({
            foliateReaderRepository, readingAidService, bookTextDocumentRepository, readAloudService, readingPositionService,
        });

        foliateReaderRepository.setDocumentLoadedListener(this.readerDocumentLoadedService);
        foliateReaderRepository.setActiveSectionLoadedListener(this.readerActiveSectionLoadedService);
        foliateReaderRepository.setWritingModeListener(readingPositionService);
        foliateReaderRepository.setPositionListener(readingPositionService);
        foliateReaderRepository.setPageChangedListener(this.readerPageChangedService);
        foliateReaderRepository.setPaintConfirmedListener(readingPositionService);
        foliateReaderRepository.setLayoutSettledListener(this.readerLayoutSettledService);
    }

    /** The five services Flutter's routes were once one class, built again over [flutterChannelDataSource], so a test reads the routes they alone register. */
    buildRouteServices(flutterChannelDataSource: FakeFlutterChannelDataSource): object[] {
        const { foliateReaderRepository, readAloudService, pageNavigationService, readingAidService } = this;
        return [
            new BookOpenService({ bookOpenHostRepository: new BookOpenHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository, readAloudService, pageNavigationService }),
            new PageNavigationService({ pageNavigationSwipeRepository: new PageNavigationSwipeRepositoryImpl(), pageNavigationHostRepository: new PageNavigationHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository }),
            new ReadingPositionService({ readingPositionHostRepository: new ReadingPositionHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository }),
            new TextStyleService({ textStyleDocumentRepository: new TextStyleDocumentRepositoryImpl(), textStyleHostRepository: new TextStyleHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository, readingAidService }),
            new ColumnLayoutService({
            columnLayoutHostRepository: new ColumnLayoutHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository,
        }),
        ];
    }
}
