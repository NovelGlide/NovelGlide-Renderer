import {
    asClass, createContainer, InjectionMode,
} from 'awilix/browser';

import { ReadingAidDocumentRepositoryImpl } from '../features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { HighlightDocumentRepositoryImpl } from '../features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { LookupDocumentRepositoryImpl } from '../features/lookup/data/repositories/LookupDocumentRepositoryImpl';
import { TextStyleDocumentRepositoryImpl } from '../features/text-style/data/repositories/TextStyleDocumentRepositoryImpl';
import { PageNavigationSwipeRepositoryImpl } from '../features/page-navigation/data/repositories/PageNavigationSwipeRepositoryImpl';
import { BookOpenService } from '../features/book-open/domain/services/BookOpenService';
import { BookOpenHostRepositoryImpl } from '../features/book-open/data/repositories/BookOpenHostRepositoryImpl';
import { BookTextDocumentRepositoryImpl } from '../core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ColumnLayoutService } from '../features/column-layout/domain/services/ColumnLayoutService';
import { ColumnLayoutHostRepositoryImpl } from '../features/column-layout/data/repositories/ColumnLayoutHostRepositoryImpl';
import { FlutterChannelDataSource } from '../core/flutter/data/data_sources/FlutterChannelDataSource';
import { FlutterLogDataSource } from '../core/flutter/data/data_sources/FlutterLogDataSource';
import { FoliateReaderRepositoryImpl } from '../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { FoliateBlobDataSource } from '../core/foliate/data/data_sources/FoliateBlobDataSource';
import { FoliatePatchDataSource } from '../core/foliate/data/data_sources/FoliatePatchDataSource';
import { FoliateStaleColumnizeDataSource } from '../core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FootnoteService } from '../features/footnote/domain/services/FootnoteService';
import { FootnoteNoteRepositoryImpl } from '../features/footnote/data/repositories/FootnoteNoteRepositoryImpl';
import { FootnoteHostRepositoryImpl } from '../features/footnote/data/repositories/FootnoteHostRepositoryImpl';
import { HighlightService } from '../features/highlight/domain/services/HighlightService';
import { HighlightHostRepositoryImpl } from '../features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { ImageTapService } from '../features/image-tap/domain/services/ImageTapService';
import { ImageTapImageRepositoryImpl } from '../features/image-tap/data/repositories/ImageTapImageRepositoryImpl';
import { ImageTapHostRepositoryImpl } from '../features/image-tap/data/repositories/ImageTapHostRepositoryImpl';
import { LookupService } from '../features/lookup/domain/services/LookupService';
import { LookupHostRepositoryImpl } from '../features/lookup/data/repositories/LookupHostRepositoryImpl';
import { PageNavigationService } from '../features/page-navigation/domain/services/PageNavigationService';
import { PageNavigationHostRepositoryImpl } from '../features/page-navigation/data/repositories/PageNavigationHostRepositoryImpl';
import { ReadAloudService } from '../features/read-aloud/domain/services/ReadAloudService';
import { ReadAloudBookRepositoryImpl } from '../features/read-aloud/data/repositories/ReadAloudBookRepositoryImpl';
import { ReadAloudHighlightRepositoryImpl } from '../features/read-aloud/data/repositories/ReadAloudHighlightRepositoryImpl';
import { ReadAloudTextRepositoryImpl } from '../features/read-aloud/data/repositories/ReadAloudTextRepositoryImpl';
import { ReadAloudHostRepositoryImpl } from '../features/read-aloud/data/repositories/ReadAloudHostRepositoryImpl';
import { ReaderActiveSectionLoadedService } from '../features/reader/domain/services/ReaderActiveSectionLoadedService';
import { ReaderDocumentLoadedService } from '../features/reader/domain/services/ReaderDocumentLoadedService';
import { ReaderLayoutSettledService } from '../features/reader/domain/services/ReaderLayoutSettledService';
import { ReaderPageChangedService } from '../features/reader/domain/services/ReaderPageChangedService';
import { ReadingAidService } from '../features/reading-aid/domain/services/ReadingAidService';
import { ReadingAidDictionaryRepositoryImpl } from '../features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '../features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { ReadingAidHostRepositoryImpl } from '../features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingPositionService } from '../features/reading-position/domain/services/ReadingPositionService';
import { ReadingPositionHostRepositoryImpl } from '../features/reading-position/data/repositories/ReadingPositionHostRepositoryImpl';
import { SearchService } from '../features/search/domain/services/SearchService';
import { SearchHostRepositoryImpl } from '../features/search/data/repositories/SearchHostRepositoryImpl';
import { TextMarkService } from '../features/text-mark/domain/services/TextMarkService';
import { TextMarkDrawingRepositoryImpl } from '../features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
import { TextMarkHostRepositoryImpl } from '../features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import { TextStyleService } from '../features/text-style/domain/services/TextStyleService';
import { TextStyleHostRepositoryImpl } from '../features/text-style/data/repositories/TextStyleHostRepositoryImpl';

/** Every part of the page the container builds, by the class name in lowerCamelCase. */
export interface AppCradle {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly flutterLogDataSource: FlutterLogDataSource;
    readonly foliateReaderRepository: FoliateReaderRepositoryImpl;
    readonly foliatePatchDataSource: FoliatePatchDataSource;
    readonly foliateStaleColumnizeDataSource: FoliateStaleColumnizeDataSource;
    readonly foliateBlobDataSource: FoliateBlobDataSource;
    readonly bookTextDocumentRepository: BookTextDocumentRepositoryImpl;
    readonly bookOpenService: BookOpenService;
    readonly bookOpenHostRepository: BookOpenHostRepositoryImpl;
    readonly pageNavigationService: PageNavigationService;
    readonly pageNavigationHostRepository: PageNavigationHostRepositoryImpl;
    readonly pageNavigationSwipeRepository: PageNavigationSwipeRepositoryImpl;
    readonly readingPositionService: ReadingPositionService;
    readonly readingPositionHostRepository: ReadingPositionHostRepositoryImpl;
    readonly textStyleService: TextStyleService;
    readonly textStyleHostRepository: TextStyleHostRepositoryImpl;
    readonly textStyleDocumentRepository: TextStyleDocumentRepositoryImpl;
    readonly columnLayoutService: ColumnLayoutService;
    readonly columnLayoutHostRepository: ColumnLayoutHostRepositoryImpl;
    readonly readerDocumentLoadedService: ReaderDocumentLoadedService;
    readonly readerActiveSectionLoadedService: ReaderActiveSectionLoadedService;
    readonly readerPageChangedService: ReaderPageChangedService;
    readonly readerLayoutSettledService: ReaderLayoutSettledService;
    readonly footnoteService: FootnoteService;
    readonly footnoteHostRepository: FootnoteHostRepositoryImpl;
    readonly footnoteNoteRepository: FootnoteNoteRepositoryImpl;
    readonly highlightService: HighlightService;
    readonly highlightHostRepository: HighlightHostRepositoryImpl;
    readonly highlightDocumentRepository: HighlightDocumentRepositoryImpl;
    readonly imageTapService: ImageTapService;
    readonly imageTapHostRepository: ImageTapHostRepositoryImpl;
    readonly imageTapImageRepository: ImageTapImageRepositoryImpl;
    readonly lookupService: LookupService;
    readonly lookupHostRepository: LookupHostRepositoryImpl;
    readonly lookupDocumentRepository: LookupDocumentRepositoryImpl;
    readonly readingAidService: ReadingAidService;
    readonly readingAidHostRepository: ReadingAidHostRepositoryImpl;
    readonly readingAidDocumentRepository: ReadingAidDocumentRepositoryImpl;
    readonly readingAidDictionaryRepository: ReadingAidDictionaryRepositoryImpl;
    readonly readingAidDrawingRepository: ReadingAidDrawingRepositoryImpl;
    readonly searchService: SearchService;
    readonly searchHostRepository: SearchHostRepositoryImpl;
    readonly textMarkService: TextMarkService;
    readonly textMarkHostRepository: TextMarkHostRepositoryImpl;
    readonly textMarkDrawingRepository: TextMarkDrawingRepositoryImpl;
    readonly readAloudService: ReadAloudService;
    readonly readAloudHostRepository: ReadAloudHostRepositoryImpl;
    readonly readAloudTextRepository: ReadAloudTextRepositoryImpl;
    readonly readAloudHighlightRepository: ReadAloudHighlightRepositoryImpl;
    readonly readAloudBookRepository: ReadAloudBookRepositoryImpl;
}

/**
 * Builds the page: the one Awilix container every part comes from, who
 * builds whom, and the order the page starts in. It holds no state of its own.
 */
export class AppContainer {
    /**
     * Installs the global patches, builds every part, and connects to Flutter.
     * The names are string literals, never `Class.name`: the production bundle
     * shortens class names.
     */
    start(): void {
        const container = createContainer<AppCradle>({
            injectionMode: InjectionMode.PROXY,
            strict: true,
        });
        container.register({
            flutterChannelDataSource: asClass(FlutterChannelDataSource).singleton(),
            flutterLogDataSource: asClass(FlutterLogDataSource).singleton(),
            foliateReaderRepository: asClass(FoliateReaderRepositoryImpl).singleton(),
            foliatePatchDataSource: asClass(FoliatePatchDataSource).singleton(),
            foliateStaleColumnizeDataSource: asClass(FoliateStaleColumnizeDataSource).singleton(),
            foliateBlobDataSource: asClass(FoliateBlobDataSource).singleton(),
            bookTextDocumentRepository: asClass(BookTextDocumentRepositoryImpl).singleton(),
            bookOpenService: asClass(BookOpenService).singleton(),
            bookOpenHostRepository: asClass(BookOpenHostRepositoryImpl).singleton(),
            pageNavigationService: asClass(PageNavigationService).singleton(),
            pageNavigationHostRepository: asClass(PageNavigationHostRepositoryImpl).singleton(),
            pageNavigationSwipeRepository: asClass(PageNavigationSwipeRepositoryImpl).singleton(),
            readingPositionService: asClass(ReadingPositionService).singleton(),
            readingPositionHostRepository: asClass(ReadingPositionHostRepositoryImpl).singleton(),
            textStyleService: asClass(TextStyleService).singleton(),
            textStyleHostRepository: asClass(TextStyleHostRepositoryImpl).singleton(),
            textStyleDocumentRepository: asClass(TextStyleDocumentRepositoryImpl).singleton(),
            columnLayoutService: asClass(ColumnLayoutService).singleton(),
            columnLayoutHostRepository: asClass(ColumnLayoutHostRepositoryImpl).singleton(),
            readerDocumentLoadedService: asClass(ReaderDocumentLoadedService).singleton(),
            readerActiveSectionLoadedService: asClass(ReaderActiveSectionLoadedService).singleton(),
            readerPageChangedService: asClass(ReaderPageChangedService).singleton(),
            readerLayoutSettledService: asClass(ReaderLayoutSettledService).singleton(),
            footnoteService: asClass(FootnoteService).singleton(),
            footnoteHostRepository: asClass(FootnoteHostRepositoryImpl).singleton(),
            footnoteNoteRepository: asClass(FootnoteNoteRepositoryImpl).singleton(),
            highlightService: asClass(HighlightService).singleton(),
            highlightHostRepository: asClass(HighlightHostRepositoryImpl).singleton(),
            highlightDocumentRepository: asClass(HighlightDocumentRepositoryImpl).singleton(),
            imageTapService: asClass(ImageTapService).singleton(),
            imageTapHostRepository: asClass(ImageTapHostRepositoryImpl).singleton(),
            imageTapImageRepository: asClass(ImageTapImageRepositoryImpl).singleton(),
            lookupService: asClass(LookupService).singleton(),
            lookupHostRepository: asClass(LookupHostRepositoryImpl).singleton(),
            lookupDocumentRepository: asClass(LookupDocumentRepositoryImpl).singleton(),
            readingAidService: asClass(ReadingAidService).singleton(),
            readingAidHostRepository: asClass(ReadingAidHostRepositoryImpl).singleton(),
            readingAidDocumentRepository: asClass(ReadingAidDocumentRepositoryImpl).singleton(),
            readingAidDictionaryRepository: asClass(ReadingAidDictionaryRepositoryImpl).singleton(),
            readingAidDrawingRepository: asClass(ReadingAidDrawingRepositoryImpl).singleton(),
            searchService: asClass(SearchService).singleton(),
            searchHostRepository: asClass(SearchHostRepositoryImpl).singleton(),
            textMarkService: asClass(TextMarkService).singleton(),
            textMarkHostRepository: asClass(TextMarkHostRepositoryImpl).singleton(),
            textMarkDrawingRepository: asClass(TextMarkDrawingRepositoryImpl).singleton(),
            readAloudService: asClass(ReadAloudService).singleton(),
            readAloudHostRepository: asClass(ReadAloudHostRepositoryImpl).singleton(),
            readAloudTextRepository: asClass(ReadAloudTextRepositoryImpl).singleton(),
            readAloudHighlightRepository: asClass(ReadAloudHighlightRepositoryImpl).singleton(),
            readAloudBookRepository: asClass(ReadAloudBookRepositoryImpl).singleton(),
        });

        // Global DOM / blob: URL patches — must run before any view is created or any
        // section (and its resource blob: URLs) loads, so before the bridge is built.
        const foliatePatchDataSource = container.resolve('foliatePatchDataSource');
        const foliateBlobDataSource = container.resolve('foliateBlobDataSource');
        foliatePatchDataSource.installShadowDomOpenMode();
        foliateBlobDataSource.install();
        foliateBlobDataSource.installIframeSrcdocPolyfill();
        foliatePatchDataSource.installPaginatorGuard();
        foliatePatchDataSource.installFixedLayoutOverlayer();
        foliatePatchDataSource.installFixedLayoutArrivalSide();

        // Every part that registers its own FlutterChannelDataSource routes is built before
        // Flutter sends, so each handler is ready.
        const flutterChannelDataSource = container.resolve('flutterChannelDataSource');
        window.communicationService = flutterChannelDataSource;
        const foliateReaderRepository = container.resolve('foliateReaderRepository');
        window.foliateReaderRepository = foliateReaderRepository;
        container.resolve('readAloudService');
        container.resolve('textMarkService');
        container.resolve('searchService');
        container.resolve('readingAidService');
        container.resolve('lookupService');
        container.resolve('highlightService');
        container.resolve('footnoteService');
        container.resolve('imageTapService');
        container.resolve('bookOpenService');
        container.resolve('pageNavigationService');
        container.resolve('textStyleService');
        container.resolve('columnLayoutService');
        const readingPositionService = container.resolve('readingPositionService');

        // One listener for each moment of foliate, all set before Flutter is told
        // the page is ready.
        foliateReaderRepository.setDocumentLoadedListener(container.resolve('readerDocumentLoadedService'));
        foliateReaderRepository.setActiveSectionLoadedListener(container.resolve('readerActiveSectionLoadedService'));
        foliateReaderRepository.setWritingModeListener(readingPositionService);
        foliateReaderRepository.setPositionListener(readingPositionService);
        foliateReaderRepository.setPageChangedListener(container.resolve('readerPageChangedService'));
        foliateReaderRepository.setPaintConfirmedListener(readingPositionService);
        foliateReaderRepository.setLayoutSettledListener(container.resolve('readerLayoutSettledService'));

        // Renderer → Flutter diagnostics bridge — after the parts, so their
        // construction-time logs still use the native console.
        container.resolve('flutterLogDataSource').install();

        // Bootstrap handshake — connect the Dart-registered `window.appApi` channel and
        // announce readiness (`channelReady`) now that every part has registered its
        // FlutterChannelDataSource routes. Flutter delivers the initial `main` on that signal
        // (the reliable "renderer JS is ready to receive" moment), NOT the WebView's
        // `onPageFinished`, which on iOS fires too early / for the initial `about:blank`
        // (CLAUDE.md gotchas #26/#28). `connect()` waits for `window.appApi` —
        // on Chrome 150+ WebViews its injection lands a tick after this script runs.
        flutterChannelDataSource.connect();
    }
}
