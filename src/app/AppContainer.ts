import {
    asClass, createContainer, InjectionMode,
} from 'awilix/browser';

import { BookOpenService } from '../features/book-open/domain/services/BookOpenService';
import { BookTextReadableService } from '../core/book-text/domain/services/BookTextReadableService';
import { ColumnLayoutService } from '../features/column-layout/domain/services/ColumnLayoutService';
import { FlutterChannelDataSource } from '../core/flutter/data/data_sources/FlutterChannelDataSource';
import { FlutterLogDataSource } from '../core/flutter/data/data_sources/FlutterLogDataSource';
import { FoliateReaderRepositoryImpl } from '../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { FoliateBlobDataSource } from '../core/foliate/data/data_sources/FoliateBlobDataSource';
import { FoliatePatchDataSource } from '../core/foliate/data/data_sources/FoliatePatchDataSource';
import { FoliateStaleColumnizeDataSource } from '../core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FootnoteService } from '../features/footnote/domain/services/FootnoteService';
import { HighlightService } from '../features/highlight/domain/services/HighlightService';
import { ImageTapService } from '../features/image-tap/domain/services/ImageTapService';
import { LookupService } from '../features/lookup/domain/services/LookupService';
import { PageNavigationService } from '../features/page-navigation/domain/services/PageNavigationService';
import { ReadAloudService } from '../features/read-aloud/domain/services/ReadAloudService';
import { ReaderActiveSectionLoadedService } from '../features/reader/domain/services/ReaderActiveSectionLoadedService';
import { ReaderDocumentLoadedService } from '../features/reader/domain/services/ReaderDocumentLoadedService';
import { ReaderLayoutSettledService } from '../features/reader/domain/services/ReaderLayoutSettledService';
import { ReaderPageChangedService } from '../features/reader/domain/services/ReaderPageChangedService';
import { ReadingAidService } from '../features/reading-aid/domain/services/ReadingAidService';
import { ReadingPositionService } from '../features/reading-position/domain/services/ReadingPositionService';
import { SearchService } from '../features/search/domain/services/SearchService';
import { TextMarkService } from '../features/text-mark/domain/services/TextMarkService';
import { TextStyleService } from '../features/text-style/domain/services/TextStyleService';

/** Every part of the page the container builds, by the class name in lowerCamelCase. */
export interface AppCradle {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly flutterLogDataSource: FlutterLogDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    readonly foliatePatchDataSource: FoliatePatchDataSource;
    readonly foliateStaleColumnizeDataSource: FoliateStaleColumnizeDataSource;
    readonly foliateBlobDataSource: FoliateBlobDataSource;
    readonly bookTextReadableService: BookTextReadableService;
    readonly bookOpenService: BookOpenService;
    readonly pageNavigationService: PageNavigationService;
    readonly readingPositionService: ReadingPositionService;
    readonly textStyleService: TextStyleService;
    readonly columnLayoutService: ColumnLayoutService;
    readonly readerDocumentLoadedService: ReaderDocumentLoadedService;
    readonly readerActiveSectionLoadedService: ReaderActiveSectionLoadedService;
    readonly readerPageChangedService: ReaderPageChangedService;
    readonly readerLayoutSettledService: ReaderLayoutSettledService;
    readonly footnoteService: FootnoteService;
    readonly highlightService: HighlightService;
    readonly imageTapService: ImageTapService;
    readonly lookupService: LookupService;
    readonly readingAidService: ReadingAidService;
    readonly searchService: SearchService;
    readonly textMarkService: TextMarkService;
    readonly readAloudService: ReadAloudService;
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
            foliateReaderRepositoryImpl: asClass(FoliateReaderRepositoryImpl).singleton(),
            foliatePatchDataSource: asClass(FoliatePatchDataSource).singleton(),
            foliateStaleColumnizeDataSource: asClass(FoliateStaleColumnizeDataSource).singleton(),
            foliateBlobDataSource: asClass(FoliateBlobDataSource).singleton(),
            bookTextReadableService: asClass(BookTextReadableService).singleton(),
            bookOpenService: asClass(BookOpenService).singleton(),
            pageNavigationService: asClass(PageNavigationService).singleton(),
            readingPositionService: asClass(ReadingPositionService).singleton(),
            textStyleService: asClass(TextStyleService).singleton(),
            columnLayoutService: asClass(ColumnLayoutService).singleton(),
            readerDocumentLoadedService: asClass(ReaderDocumentLoadedService).singleton(),
            readerActiveSectionLoadedService: asClass(ReaderActiveSectionLoadedService).singleton(),
            readerPageChangedService: asClass(ReaderPageChangedService).singleton(),
            readerLayoutSettledService: asClass(ReaderLayoutSettledService).singleton(),
            footnoteService: asClass(FootnoteService).singleton(),
            highlightService: asClass(HighlightService).singleton(),
            imageTapService: asClass(ImageTapService).singleton(),
            lookupService: asClass(LookupService).singleton(),
            readingAidService: asClass(ReadingAidService).singleton(),
            searchService: asClass(SearchService).singleton(),
            textMarkService: asClass(TextMarkService).singleton(),
            readAloudService: asClass(ReadAloudService).singleton(),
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
        const foliateReaderRepositoryImpl = container.resolve('foliateReaderRepositoryImpl');
        window.foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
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
        foliateReaderRepositoryImpl.setDocumentLoadedListener(container.resolve('readerDocumentLoadedService'));
        foliateReaderRepositoryImpl.setActiveSectionLoadedListener(container.resolve('readerActiveSectionLoadedService'));
        foliateReaderRepositoryImpl.setWritingModeListener(readingPositionService);
        foliateReaderRepositoryImpl.setPositionListener(readingPositionService);
        foliateReaderRepositoryImpl.setPageChangedListener(container.resolve('readerPageChangedService'));
        foliateReaderRepositoryImpl.setPaintConfirmedListener(readingPositionService);
        foliateReaderRepositoryImpl.setLayoutSettledListener(container.resolve('readerLayoutSettledService'));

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
