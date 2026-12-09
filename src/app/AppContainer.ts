import {
    asClass, createContainer, InjectionMode,
} from 'awilix/browser';

import { BookOpenService } from '../book-open/BookOpenService';
import { BookTextReadableFinder } from '../book-text/BookTextReadableFinder';
import { ColumnLayoutService } from '../column-layout/ColumnLayoutService';
import { FlutterChannel } from '../flutter/FlutterChannel';
import { FlutterLogForwarder } from '../flutter/runners/FlutterLogForwarder';
import { FoliateBridge } from '../foliate/FoliateBridge';
import { FoliateBlobRegistry } from '../foliate/runners/FoliateBlobRegistry';
import { FoliatePatchInstaller } from '../foliate/runners/FoliatePatchInstaller';
import { FoliateStaleColumnizePatcher } from '../foliate/runners/FoliateStaleColumnizePatcher';
import { FootnoteService } from '../footnote/FootnoteService';
import { HighlightService } from '../highlight/HighlightService';
import { ImageTapService } from '../image-tap/ImageTapService';
import { LookupService } from '../lookup/LookupService';
import { PageNavigationService } from '../page-navigation/PageNavigationService';
import { ReadAloudService } from '../read-aloud/ReadAloudService';
import { ReaderActiveSectionLoadedRunner } from '../reader/runners/ReaderActiveSectionLoadedRunner';
import { ReaderDocumentLoadedRunner } from '../reader/runners/ReaderDocumentLoadedRunner';
import { ReaderLayoutSettledRunner } from '../reader/runners/ReaderLayoutSettledRunner';
import { ReaderPageChangedRunner } from '../reader/runners/ReaderPageChangedRunner';
import { ReadingAidService } from '../reading-aid/ReadingAidService';
import { ReadingPositionService } from '../reading-position/ReadingPositionService';
import { SearchService } from '../search/SearchService';
import { TextMarkService } from '../text-mark/TextMarkService';
import { TextStyleService } from '../text-style/TextStyleService';

/** Every part of the page the container builds, by the class name in lowerCamelCase. */
export interface AppCradle {
    readonly flutterChannel: FlutterChannel;
    readonly flutterLogForwarder: FlutterLogForwarder;
    readonly foliateBridge: FoliateBridge;
    readonly foliatePatchInstaller: FoliatePatchInstaller;
    readonly foliateStaleColumnizePatcher: FoliateStaleColumnizePatcher;
    readonly foliateBlobRegistry: FoliateBlobRegistry;
    readonly bookTextReadableFinder: BookTextReadableFinder;
    readonly bookOpenService: BookOpenService;
    readonly pageNavigationService: PageNavigationService;
    readonly readingPositionService: ReadingPositionService;
    readonly textStyleService: TextStyleService;
    readonly columnLayoutService: ColumnLayoutService;
    readonly readerDocumentLoadedRunner: ReaderDocumentLoadedRunner;
    readonly readerActiveSectionLoadedRunner: ReaderActiveSectionLoadedRunner;
    readonly readerPageChangedRunner: ReaderPageChangedRunner;
    readonly readerLayoutSettledRunner: ReaderLayoutSettledRunner;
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
            flutterChannel: asClass(FlutterChannel).singleton(),
            flutterLogForwarder: asClass(FlutterLogForwarder).singleton(),
            foliateBridge: asClass(FoliateBridge).singleton(),
            foliatePatchInstaller: asClass(FoliatePatchInstaller).singleton(),
            foliateStaleColumnizePatcher: asClass(FoliateStaleColumnizePatcher).singleton(),
            foliateBlobRegistry: asClass(FoliateBlobRegistry).singleton(),
            bookTextReadableFinder: asClass(BookTextReadableFinder).singleton(),
            bookOpenService: asClass(BookOpenService).singleton(),
            pageNavigationService: asClass(PageNavigationService).singleton(),
            readingPositionService: asClass(ReadingPositionService).singleton(),
            textStyleService: asClass(TextStyleService).singleton(),
            columnLayoutService: asClass(ColumnLayoutService).singleton(),
            readerDocumentLoadedRunner: asClass(ReaderDocumentLoadedRunner).singleton(),
            readerActiveSectionLoadedRunner: asClass(ReaderActiveSectionLoadedRunner).singleton(),
            readerPageChangedRunner: asClass(ReaderPageChangedRunner).singleton(),
            readerLayoutSettledRunner: asClass(ReaderLayoutSettledRunner).singleton(),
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
        const foliatePatchInstaller = container.resolve('foliatePatchInstaller');
        const foliateBlobRegistry = container.resolve('foliateBlobRegistry');
        foliatePatchInstaller.installShadowDomOpenMode();
        foliateBlobRegistry.install();
        foliateBlobRegistry.installIframeSrcdocPolyfill();
        foliatePatchInstaller.installPaginatorGuard();
        foliatePatchInstaller.installFixedLayoutOverlayer();
        foliatePatchInstaller.installFixedLayoutArrivalSide();

        // Every part that registers its own FlutterChannel routes is built before
        // Flutter sends, so each handler is ready.
        const flutterChannel = container.resolve('flutterChannel');
        window.communicationService = flutterChannel;
        const foliateBridge = container.resolve('foliateBridge');
        window.foliateBridge = foliateBridge;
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
        foliateBridge.setDocumentLoadedListener(container.resolve('readerDocumentLoadedRunner'));
        foliateBridge.setActiveSectionLoadedListener(container.resolve('readerActiveSectionLoadedRunner'));
        foliateBridge.setWritingModeListener(readingPositionService);
        foliateBridge.setPositionListener(readingPositionService);
        foliateBridge.setPageChangedListener(container.resolve('readerPageChangedRunner'));
        foliateBridge.setPaintConfirmedListener(readingPositionService);
        foliateBridge.setLayoutSettledListener(container.resolve('readerLayoutSettledRunner'));

        // Renderer → Flutter diagnostics bridge — after the parts, so their
        // construction-time logs still use the native console.
        container.resolve('flutterLogForwarder').install();

        // Bootstrap handshake — connect the Dart-registered `window.appApi` channel and
        // announce readiness (`channelReady`) now that every part has registered its
        // FlutterChannel routes. Flutter delivers the initial `main` on that signal
        // (the reliable "renderer JS is ready to receive" moment), NOT the WebView's
        // `onPageFinished`, which on iOS fires too early / for the initial `about:blank`
        // (CLAUDE.md gotchas #26/#28). `connect()` waits for `window.appApi` —
        // on Chrome 150+ WebViews its injection lands a tick after this script runs.
        flutterChannel.connect();
    }
}
