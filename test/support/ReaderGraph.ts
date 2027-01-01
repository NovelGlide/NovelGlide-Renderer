import { BookTextBackdropDataSource } from '@src/core/book-text/data/data_sources/BookTextBackdropDataSource';
import { FootnoteHandler } from '@foliate/footnotes.js';
import { FormulaElementaryMathDataSource } from '@src/features/formula/data/data_sources/FormulaElementaryMathDataSource';
import { FormulaNotationDataSource } from '@src/features/formula/data/data_sources/FormulaNotationDataSource';
import { FormulaDocumentRepositoryImpl } from '@src/features/formula/data/repositories/FormulaDocumentRepositoryImpl';
import { FormulaHostRepositoryImpl } from '@src/features/formula/data/repositories/FormulaHostRepositoryImpl';
import { FormulaRenderingRepositoryImpl } from '@src/features/formula/data/repositories/FormulaRenderingRepositoryImpl';
import { FormulaService } from '@src/features/formula/domain/services/FormulaService';
import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { LookupDocumentRepositoryImpl } from '@src/features/lookup/data/repositories/LookupDocumentRepositoryImpl';
import { TextStyleBookCssDataSource } from '@src/features/text-style/data/data_sources/TextStyleBookCssDataSource';
import { TextStyleDocumentRepositoryImpl } from '@src/features/text-style/data/repositories/TextStyleDocumentRepositoryImpl';
import { FootnoteNoteRepositoryImpl } from '@src/features/footnote/data/repositories/FootnoteNoteRepositoryImpl';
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
import { ColumnLayoutHostRepositoryImpl } from '@src/features/column-layout/data/repositories/ColumnLayoutHostRepositoryImpl';
import { ColumnLayoutService } from '@src/features/column-layout/domain/services/ColumnLayoutService';
import { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { FoliatePictureLimitDataSource } from '@src/core/foliate/data/data_sources/FoliatePictureLimitDataSource';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliateFootnoteDataSource } from '@src/core/foliate/data/data_sources/FoliateFootnoteDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import { FootnoteService } from '@src/features/footnote/domain/services/FootnoteService';
import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { ImageTapService } from '@src/features/image-tap/domain/services/ImageTapService';
import { LookupService } from '@src/features/lookup/domain/services/LookupService';
import { LookupEnglishWordFinder } from '@src/features/lookup/domain/services/lookup/LookupEnglishWordFinder';
import { LookupSentenceFinder } from '@src/features/lookup/domain/services/lookup/LookupSentenceFinder';
import { FoliateTrailingBlankPageDataSource } from '@src/core/foliate/data/data_sources/FoliateTrailingBlankPageDataSource';
import { PageNumberHostRepositoryImpl } from '@src/features/page-number/data/repositories/PageNumberHostRepositoryImpl';
import { PageNumberMarginRepositoryImpl } from '@src/features/page-number/data/repositories/PageNumberMarginRepositoryImpl';
import { PageNumberService } from '@src/features/page-number/domain/services/PageNumberService';
import { PageNavigationService } from '@src/features/page-navigation/domain/services/PageNavigationService';
import type { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { buildReadAloudServiceMarking } from './ReadAloudServiceBuilder';
import { ReaderActiveSectionLoadedService } from '@src/features/reader/domain/services/ReaderActiveSectionLoadedService';
import { ReaderDocumentLoadedService } from '@src/features/reader/domain/services/ReaderDocumentLoadedService';
import { ReaderLayoutSettledService } from '@src/features/reader/domain/services/ReaderLayoutSettledService';
import { ReaderPageLandedService } from '@src/features/reader/domain/services/ReaderPageLandedService';
import { ScreenReaderPieceDataSource } from '@src/features/screen-reader/data/data_sources/ScreenReaderPieceDataSource';
import { ScreenReaderDocumentRepositoryImpl } from '@src/features/screen-reader/data/repositories/ScreenReaderDocumentRepositoryImpl';
import { ScreenReaderHostRepositoryImpl } from '@src/features/screen-reader/data/repositories/ScreenReaderHostRepositoryImpl';
import { ScreenReaderService } from '@src/features/screen-reader/domain/services/ScreenReaderService';
import { ReaderPageChangedService } from '@src/features/reader/domain/services/ReaderPageChangedService';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ReadingPositionService } from '@src/features/reading-position/domain/services/ReadingPositionService';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { TextStyleService } from '@src/features/text-style/domain/services/TextStyleService';
import { WideContentBadgeDataSource } from '@src/features/wide-content/data/data_sources/WideContentBadgeDataSource';
import { WideContentFormulaDataSource } from '@src/features/wide-content/data/data_sources/WideContentFormulaDataSource';
import { WideContentLayoutDataSource } from '@src/features/wide-content/data/data_sources/WideContentLayoutDataSource';
import { WideContentMarkupDataSource } from '@src/features/wide-content/data/data_sources/WideContentMarkupDataSource';
import { WideContentStyleDataSource } from '@src/features/wide-content/data/data_sources/WideContentStyleDataSource';
import { WideContentDocumentRepositoryImpl } from '@src/features/wide-content/data/repositories/WideContentDocumentRepositoryImpl';
import { WideContentHostRepositoryImpl } from '@src/features/wide-content/data/repositories/WideContentHostRepositoryImpl';
import { WideContentShrinkService } from '@src/features/wide-content/domain/services/WideContentShrinkService';
import { WideContentTapService } from '@src/features/wide-content/domain/services/WideContentTapService';
import { FakeFlutterChannelDataSource } from './FakeFlutterChannelDataSource';
import { FakeFoliateBlobDataSource } from './FakeFoliateBlobDataSource';
import { FlutterRouteCaller } from './FlutterRouteCaller';
import { buildBookTextBlockDataSource, buildBookTextDocumentRepository } from './CoreParts';
import { buildTextMarkDrawingRepository, buildTextMarkColorRepository } from './TextMarkParts';
import { buildReadingAidService } from './ReadingAidParts';

/**
 * The reader's parts built by hand, each given positionally the collaborators
 * the container hands it, over a `FakeFlutterChannelDataSource` and a
 * `FakeFoliateBlobDataSource`: the five reader services, the four
 * `reader/` runners, and the services they call, one of each, with no Awilix in between. The foliate listeners but the section text's are set the way `AppContainer.start()`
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

    readonly foliateSectionHrefDataSource = new FoliateSectionHrefDataSource();

    readonly foliateFixedLayoutDataSource = new FoliateFixedLayoutDataSource(this.foliateSectionHrefDataSource);

    readonly foliatePreloadDataSource: FoliatePreloadDataSource;

    readonly foliateReaderRepository: FoliateReaderRepositoryImpl;

    readonly bookTextDocumentRepository = buildBookTextDocumentRepository();

    readonly readingAidService: ReadingAidService;

    readonly textMarkService: TextMarkService;

    readonly highlightService: HighlightService;

    readonly lookupService: LookupService;

    readonly footnoteService: FootnoteService;

    readonly imageTapService: ImageTapService;

    readonly wideContentShrinkService: WideContentShrinkService;

    readonly wideContentTapService: WideContentTapService;

    readonly readAloudService: ReadAloudService;

    readonly pageNavigationService: PageNavigationService;

    readonly bookOpenService: BookOpenService;

    readonly readingPositionService: ReadingPositionService;

    readonly pageNumberService: PageNumberService;
    readonly screenReaderService: ScreenReaderService;

    readonly textStyleService: TextStyleService;

    readonly columnLayoutService: ColumnLayoutService;

    readonly readerDocumentLoadedService: ReaderDocumentLoadedService;

    readonly readerActiveSectionLoadedService: ReaderActiveSectionLoadedService;

    readonly readerPageChangedService: ReaderPageChangedService;

    readonly readerLayoutSettledService: ReaderLayoutSettledService;

    /**
     * [foliateBookEntryDataSource] reads the open book's entries: the real
     * one unless the test hands a fake (`ReaderPage` does).
     */
    constructor(
        readonly foliateBookEntryDataSource: FoliateBookEntryDataSource = new FoliateBookEntryDataSource(),
    ) {
        const { flutterChannelDataSource, foliateBlobDataSource, foliateStaleColumnizeDataSource, bookTextDocumentRepository } = this;
        this.foliatePreloadDataSource = new FoliatePreloadDataSource(
            document.getElementById('app')!,
            foliateStaleColumnizeDataSource,
            this.foliateFixedLayoutDataSource,
            foliateBookEntryDataSource,
        );
        const foliateReaderRepository = new FoliateReaderRepositoryImpl(
            this.foliatePreloadDataSource,
            foliateStaleColumnizeDataSource,
            foliateBookEntryDataSource,
            this.foliateFixedLayoutDataSource,
            this.foliateSectionHrefDataSource,
            new FoliatePictureLimitDataSource(),
        );
        this.foliateReaderRepository = foliateReaderRepository;
        this.readingAidService = buildReadingAidService(foliateReaderRepository, flutterChannelDataSource, bookTextDocumentRepository);
        const { readingAidService } = this;
        this.textMarkService = new TextMarkService(new TextMarkHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository, readingAidService, buildTextMarkDrawingRepository(), buildTextMarkColorRepository());
        const { textMarkService } = this;
        const footnoteHandler = new FootnoteHandler();
        this.lookupService = new LookupService(new LookupHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository, readingAidService, new LookupDocumentRepositoryImpl(bookTextDocumentRepository, new FoliateFootnoteDataSource(footnoteHandler)), new LookupEnglishWordFinder(), new LookupSentenceFinder(), buildTextMarkColorRepository());
        this.highlightService = new HighlightService(new HighlightDocumentRepositoryImpl(foliateReaderRepository, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository, this.lookupService, textMarkService);
        this.footnoteService = new FootnoteService(new FootnoteHostRepositoryImpl(flutterChannelDataSource), new FootnoteNoteRepositoryImpl(footnoteHandler, this.foliateFixedLayoutDataSource, this.foliateSectionHrefDataSource, buildBookTextBlockDataSource()), bookTextDocumentRepository);
        this.imageTapService = new ImageTapService(
            new ImageTapHostRepositoryImpl(flutterChannelDataSource),
            new ImageTapImageRepositoryImpl(foliateBlobDataSource),
            foliateReaderRepository,
        );
        const wideContentHostRepository = new WideContentHostRepositoryImpl(flutterChannelDataSource);
        const wideContentLayoutDataSource = new WideContentLayoutDataSource();
        const wideContentDocumentRepository = new WideContentDocumentRepositoryImpl(
            wideContentLayoutDataSource,
            new WideContentStyleDataSource(wideContentLayoutDataSource),
            new WideContentMarkupDataSource(foliateBlobDataSource, new WideContentFormulaDataSource()),
            new WideContentBadgeDataSource(),
        );
        this.wideContentShrinkService = new WideContentShrinkService(
            wideContentDocumentRepository,
            wideContentHostRepository,
            foliateReaderRepository,
        );
        this.wideContentTapService = new WideContentTapService(wideContentDocumentRepository, wideContentHostRepository, readingAidService);
        this.readAloudService = buildReadAloudServiceMarking(flutterChannelDataSource, foliateReaderRepository, textMarkService, bookTextDocumentRepository, readingAidService);
        const { highlightService, lookupService, footnoteService, imageTapService, readAloudService } = this;

        this.pageNavigationService = new PageNavigationService(new PageNavigationHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository);
        const { pageNavigationService } = this;
        this.bookOpenService = new BookOpenService(
            new BookOpenHostRepositoryImpl(flutterChannelDataSource),
            foliateReaderRepository,
            readAloudService,
            pageNavigationService,
        );
        const { bookOpenService } = this;
        this.readingPositionService = new ReadingPositionService(new ReadingPositionHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository);
        const { readingPositionService } = this;
        this.pageNumberService = new PageNumberService(new PageNumberHostRepositoryImpl(flutterChannelDataSource), new PageNumberMarginRepositoryImpl(new FoliateTrailingBlankPageDataSource()));
        const { pageNumberService } = this;
        this.screenReaderService = new ScreenReaderService(new ScreenReaderHostRepositoryImpl(flutterChannelDataSource), new ScreenReaderDocumentRepositoryImpl(new ScreenReaderPieceDataSource(buildBookTextBlockDataSource()), wideContentDocumentRepository), foliateReaderRepository);
        this.textStyleService = new TextStyleService(new TextStyleDocumentRepositoryImpl(new TextStyleBookCssDataSource(), new BookTextBackdropDataSource()), new TextStyleHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository, readingAidService, textMarkService, pageNumberService);
        const { textStyleService } = this;
        this.columnLayoutService = new ColumnLayoutService(new ColumnLayoutHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository);

        this.readerDocumentLoadedService = new ReaderDocumentLoadedService(
            imageTapService,
            this.wideContentTapService,
            highlightService,
            lookupService,
            textStyleService,
            readingAidService,
            new FormulaService(
                new FormulaHostRepositoryImpl(flutterChannelDataSource),
                new FormulaDocumentRepositoryImpl(new FormulaNotationDataSource(), new FormulaElementaryMathDataSource()),
                new FormulaRenderingRepositoryImpl(),
            ),
        );
        this.readerActiveSectionLoadedService = new ReaderActiveSectionLoadedService(
            foliateReaderRepository,
            textStyleService,
            bookOpenService,
            highlightService,
            footnoteService,
            readingAidService,
        );
        this.readerPageChangedService = new ReaderPageChangedService(readAloudService, textMarkService, readingAidService);
        this.readerLayoutSettledService = new ReaderLayoutSettledService(
            textStyleService,
            this.wideContentShrinkService,
            readingAidService,
            bookTextDocumentRepository,
            readAloudService,
            readingPositionService,
            this.screenReaderService,
        );

        foliateReaderRepository.setDocumentLoadedListener(this.readerDocumentLoadedService);
        foliateReaderRepository.setActiveSectionLoadedListener(this.readerActiveSectionLoadedService);
        foliateReaderRepository.setWritingModeListener(readingPositionService);
        foliateReaderRepository.setPageLandedListener(new ReaderPageLandedService(pageNumberService, this.screenReaderService));
        foliateReaderRepository.setPositionListener(readingPositionService);
        foliateReaderRepository.setPageChangedListener(this.readerPageChangedService);
        foliateReaderRepository.setNavigationLandedListener(readingPositionService);
        foliateReaderRepository.setLinkJumpListener(pageNavigationService);
        foliateReaderRepository.setLayoutSettledListener(this.readerLayoutSettledService);
        foliateReaderRepository.setSectionLaidOutListener(this.wideContentShrinkService);
    }

    /** The five services Flutter's routes were once one class, built again over [flutterChannelDataSource], so a test reads the routes they alone register. */
    buildRouteServices(flutterChannelDataSource: FakeFlutterChannelDataSource): object[] {
        const { foliateReaderRepository, readAloudService, pageNavigationService, readingAidService, textMarkService, pageNumberService } = this;
        return [
            new BookOpenService(new BookOpenHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository, readAloudService, pageNavigationService),
            new PageNavigationService(new PageNavigationHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository),
            new ReadingPositionService(new ReadingPositionHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository),
            new TextStyleService(new TextStyleDocumentRepositoryImpl(new BookTextBackdropDataSource()), new TextStyleHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository, readingAidService, textMarkService, pageNumberService),
            new ColumnLayoutService(new ColumnLayoutHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository),
        ];
    }
}
