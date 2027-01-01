import {
    asFunction, createContainer, InjectionMode,
} from 'awilix/browser';
import { FootnoteHandler } from '@foliate/footnotes.js';

import { ReadingAidDocumentRepositoryImpl } from '../features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { HighlightDocumentRepositoryImpl } from '../features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { LookupDocumentRepositoryImpl } from '../features/lookup/data/repositories/LookupDocumentRepositoryImpl';
import { TextStyleBookCssDataSource } from '../features/text-style/data/data_sources/TextStyleBookCssDataSource';
import { TextStyleDocumentRepositoryImpl } from '../features/text-style/data/repositories/TextStyleDocumentRepositoryImpl';
import { BookOpenService } from '../features/book-open/domain/services/BookOpenService';
import { BookOpenHostRepositoryImpl } from '../features/book-open/data/repositories/BookOpenHostRepositoryImpl';
import { BookTextDocumentRepositoryImpl } from '../core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { BookTextBackdropDataSource } from '../core/book-text/data/data_sources/BookTextBackdropDataSource';
import { BookTextBlockDataSource } from '../core/book-text/data/data_sources/BookTextBlockDataSource';
import { BookTextEpubMarkerDataSource } from '../core/book-text/data/data_sources/BookTextEpubMarkerDataSource';
import { ColumnLayoutService } from '../features/column-layout/domain/services/ColumnLayoutService';
import { ColumnLayoutHostRepositoryImpl } from '../features/column-layout/data/repositories/ColumnLayoutHostRepositoryImpl';
import { FlutterChannelDataSource } from '../core/flutter/data/data_sources/FlutterChannelDataSource';
import { FlutterLogDataSource } from '../core/flutter/data/data_sources/FlutterLogDataSource';
import { FoliateReaderRepositoryImpl } from '../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { FoliateBlobDataSource } from '../core/foliate/data/data_sources/FoliateBlobDataSource';
import { FoliateTrailingBlankPageDataSource } from '../core/foliate/data/data_sources/FoliateTrailingBlankPageDataSource';
import { FoliatePictureLimitDataSource } from '../core/foliate/data/data_sources/FoliatePictureLimitDataSource';
import { FoliateStaleColumnizeDataSource } from '../core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FoliatePreloadDataSource } from '../core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliateBookEntryDataSource } from '../core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateFixedLayoutDataSource } from '../core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateFootnoteDataSource } from '../core/foliate/data/data_sources/FoliateFootnoteDataSource';
import { FoliateSectionHrefDataSource } from '../core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import { FormulaService } from '../features/formula/domain/services/FormulaService';
import { FormulaDocumentRepositoryImpl } from '../features/formula/data/repositories/FormulaDocumentRepositoryImpl';
import { FormulaElementaryMathDataSource } from '../features/formula/data/data_sources/FormulaElementaryMathDataSource';
import { FormulaNotationDataSource } from '../features/formula/data/data_sources/FormulaNotationDataSource';
import { FormulaHostRepositoryImpl } from '../features/formula/data/repositories/FormulaHostRepositoryImpl';
import { FormulaRenderingRepositoryImpl } from '../features/formula/data/repositories/FormulaRenderingRepositoryImpl';
import { FootnoteService } from '../features/footnote/domain/services/FootnoteService';
import { FootnoteNoteRepositoryImpl } from '../features/footnote/data/repositories/FootnoteNoteRepositoryImpl';
import { FootnoteHostRepositoryImpl } from '../features/footnote/data/repositories/FootnoteHostRepositoryImpl';
import { HighlightService } from '../features/highlight/domain/services/HighlightService';
import { HighlightHostRepositoryImpl } from '../features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { ImageTapService } from '../features/image-tap/domain/services/ImageTapService';
import { ImageTapImageRepositoryImpl } from '../features/image-tap/data/repositories/ImageTapImageRepositoryImpl';
import { ImageTapHostRepositoryImpl } from '../features/image-tap/data/repositories/ImageTapHostRepositoryImpl';
import { LookupService } from '../features/lookup/domain/services/LookupService';
import { LookupEnglishWordFinder } from '../features/lookup/domain/services/lookup/LookupEnglishWordFinder';
import { LookupSentenceFinder } from '../features/lookup/domain/services/lookup/LookupSentenceFinder';
import { LookupHostRepositoryImpl } from '../features/lookup/data/repositories/LookupHostRepositoryImpl';
import { PageNavigationService } from '../features/page-navigation/domain/services/PageNavigationService';
import { PageNavigationHostRepositoryImpl } from '../features/page-navigation/data/repositories/PageNavigationHostRepositoryImpl';
import { ReadAloudService } from '../features/read-aloud/domain/services/ReadAloudService';
import { ReadAloudBookRepositoryImpl } from '../features/read-aloud/data/repositories/ReadAloudBookRepositoryImpl';
import { ReadAloudHighlightRepositoryImpl } from '../features/read-aloud/data/repositories/ReadAloudHighlightRepositoryImpl';
import { ReadAloudTextRepositoryImpl } from '../features/read-aloud/data/repositories/ReadAloudTextRepositoryImpl';
import { ReadAloudHostRepositoryImpl } from '../features/read-aloud/data/repositories/ReadAloudHostRepositoryImpl';
import { ReadAloudSectionTextDataSource } from '../features/read-aloud/data/data_sources/ReadAloudSectionTextDataSource';
import { ReaderActiveSectionLoadedService } from '../features/reader/domain/services/ReaderActiveSectionLoadedService';
import { ReaderDocumentLoadedService } from '../features/reader/domain/services/ReaderDocumentLoadedService';
import { ReaderLayoutSettledService } from '../features/reader/domain/services/ReaderLayoutSettledService';
import { ReaderPageLandedService } from '../features/reader/domain/services/ReaderPageLandedService';
import { ReaderPageChangedService } from '../features/reader/domain/services/ReaderPageChangedService';
import { ReadingAidService } from '../features/reading-aid/domain/services/ReadingAidService';
import { ReadingAidDictionaryRepositoryImpl } from '../features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '../features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { ReadingAidHostRepositoryImpl } from '../features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingAidAboveDrawDataSource } from '../features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import { ReadingAidZhuyinDrawDataSource } from '../features/reading-aid/data/data_sources/ReadingAidZhuyinDrawDataSource';
import { ReadingAidLanguageResolver } from '../features/reading-aid/domain/services/reading-aid/ReadingAidLanguageResolver';
import { ReadingAidWordFinder } from '../features/reading-aid/domain/services/reading-aid/ReadingAidWordFinder';
import { ReadingAidFuriganaFinder } from '../features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaFinder';
import { ReadingAidJaSpokenReadingFinder } from '../features/reading-aid/domain/services/reading-aid/ReadingAidJaSpokenReadingFinder';
import { ReadingAidNumberedPinyinSpeller } from '../features/reading-aid/domain/services/reading-aid/ReadingAidNumberedPinyinSpeller';
import { ReadingAidZhSpokenReadingFinder } from '../features/reading-aid/domain/services/reading-aid/ReadingAidZhSpokenReadingFinder';
import { ReadingAidFuriganaAligner } from '../features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaAligner';
import {
    READING_AID_PINYIN_FILE_PATH, READING_AID_ZHUYIN_FILE_PATH, ReadingAidZhReadingFinder,
} from '../features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import { ReadingAidZhContextRule } from '../features/reading-aid/domain/services/reading-aid/ReadingAidZhContextRule';
import { ReadingAidZhVariantMapper } from '../features/reading-aid/domain/services/reading-aid/ReadingAidZhVariantMapper';
import { ReadingAidZhWordMatcher } from '../features/reading-aid/domain/services/reading-aid/ReadingAidZhWordMatcher';
import { ReadingAidToneSandhiRule } from '../features/reading-aid/domain/services/reading-aid/ReadingAidToneSandhiRule';
import { ReadingAidZhuyinToneReader } from '../features/reading-aid/domain/services/reading-aid/ReadingAidZhuyinToneReader';
import { ReadingAidPinyinToneReader } from '../features/reading-aid/domain/services/reading-aid/ReadingAidPinyinToneReader';
import { PageNumberService } from '../features/page-number/domain/services/PageNumberService';
import { PageNumberHostRepositoryImpl } from '../features/page-number/data/repositories/PageNumberHostRepositoryImpl';
import { PageNumberMarginRepositoryImpl } from '../features/page-number/data/repositories/PageNumberMarginRepositoryImpl';
import { PagePreloadService } from '../features/page-preload/domain/services/PagePreloadService';
import { PagePreloadHostRepositoryImpl } from '../features/page-preload/data/repositories/PagePreloadHostRepositoryImpl';
import { ReadingPositionService } from '../features/reading-position/domain/services/ReadingPositionService';
import { ReadingPositionHostRepositoryImpl } from '../features/reading-position/data/repositories/ReadingPositionHostRepositoryImpl';
import { ScreenReaderService } from '../features/screen-reader/domain/services/ScreenReaderService';
import { ScreenReaderHostRepositoryImpl } from '../features/screen-reader/data/repositories/ScreenReaderHostRepositoryImpl';
import { ScreenReaderDocumentRepositoryImpl } from '../features/screen-reader/data/repositories/ScreenReaderDocumentRepositoryImpl';
import { ScreenReaderPieceDataSource } from '../features/screen-reader/data/data_sources/ScreenReaderPieceDataSource';
import { SearchService } from '../features/search/domain/services/SearchService';
import { SearchHostRepositoryImpl } from '../features/search/data/repositories/SearchHostRepositoryImpl';
import { TextMarkService } from '../features/text-mark/domain/services/TextMarkService';
import { TextMarkColorRepositoryImpl } from '../features/text-mark/data/repositories/TextMarkColorRepositoryImpl';
import { TextMarkDrawingRepositoryImpl } from '../features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
import { TextMarkHostRepositoryImpl } from '../features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import { TextMarkColorDataSource } from '../features/text-mark/data/data_sources/TextMarkColorDataSource';
import { TextMarkBackingDataSource } from '../features/text-mark/data/data_sources/TextMarkBackingDataSource';
import { TextMarkNegativeDrawDataSource } from '../features/text-mark/data/data_sources/TextMarkNegativeDrawDataSource';
import { TextMarkOutlineDrawDataSource } from '../features/text-mark/data/data_sources/TextMarkOutlineDrawDataSource';
import { TextMarkTextBoxDataSource } from '../features/text-mark/data/data_sources/TextMarkTextBoxDataSource';
import { TextStyleService } from '../features/text-style/domain/services/TextStyleService';
import { TextStyleHostRepositoryImpl } from '../features/text-style/data/repositories/TextStyleHostRepositoryImpl';
import { WideContentShrinkService } from '../features/wide-content/domain/services/WideContentShrinkService';
import { WideContentTapService } from '../features/wide-content/domain/services/WideContentTapService';
import { WideContentDocumentRepositoryImpl } from '../features/wide-content/data/repositories/WideContentDocumentRepositoryImpl';
import { WideContentBadgeDataSource } from '../features/wide-content/data/data_sources/WideContentBadgeDataSource';
import { WideContentFormulaDataSource } from '../features/wide-content/data/data_sources/WideContentFormulaDataSource';
import { WideContentHostRepositoryImpl } from '../features/wide-content/data/repositories/WideContentHostRepositoryImpl';
import { WideContentLayoutDataSource } from '../features/wide-content/data/data_sources/WideContentLayoutDataSource';
import { WideContentMarkupDataSource } from '../features/wide-content/data/data_sources/WideContentMarkupDataSource';
import { WideContentStyleDataSource } from '../features/wide-content/data/data_sources/WideContentStyleDataSource';

/** Every part of the page the container builds, by the class name in lowerCamelCase. */
export interface AppCradle {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly flutterLogDataSource: FlutterLogDataSource;
    readonly foliateReaderRepository: FoliateReaderRepositoryImpl;
    readonly foliateStaleColumnizeDataSource: FoliateStaleColumnizeDataSource;
    readonly foliatePictureLimitDataSource: FoliatePictureLimitDataSource;
    readonly foliateBlobDataSource: FoliateBlobDataSource;
    readonly foliateTrailingBlankPageDataSource: FoliateTrailingBlankPageDataSource;
    readonly foliatePreloadDataSource: FoliatePreloadDataSource;
    readonly foliateBookEntryDataSource: FoliateBookEntryDataSource;
    readonly foliateFixedLayoutDataSource: FoliateFixedLayoutDataSource;
    readonly foliateSectionHrefDataSource: FoliateSectionHrefDataSource;
    readonly foliateFootnoteDataSource: FoliateFootnoteDataSource;
    readonly bookTextDocumentRepository: BookTextDocumentRepositoryImpl;
    readonly bookTextBlockDataSource: BookTextBlockDataSource;
    readonly bookTextBackdropDataSource: BookTextBackdropDataSource;
    readonly bookTextEpubMarkerDataSource: BookTextEpubMarkerDataSource;
    readonly bookOpenService: BookOpenService;
    readonly bookOpenHostRepository: BookOpenHostRepositoryImpl;
    readonly pageNavigationService: PageNavigationService;
    readonly pageNavigationHostRepository: PageNavigationHostRepositoryImpl;
    readonly pageNumberService: PageNumberService;
    readonly pageNumberHostRepository: PageNumberHostRepositoryImpl;
    readonly pageNumberMarginRepository: PageNumberMarginRepositoryImpl;
    readonly pagePreloadService: PagePreloadService;
    readonly pagePreloadHostRepository: PagePreloadHostRepositoryImpl;
    readonly readingPositionService: ReadingPositionService;
    readonly readingPositionHostRepository: ReadingPositionHostRepositoryImpl;
    readonly textStyleService: TextStyleService;
    readonly textStyleHostRepository: TextStyleHostRepositoryImpl;
    readonly textStyleDocumentRepository: TextStyleDocumentRepositoryImpl;
    readonly textStyleBookCssDataSource: TextStyleBookCssDataSource;
    readonly columnLayoutService: ColumnLayoutService;
    readonly columnLayoutHostRepository: ColumnLayoutHostRepositoryImpl;
    readonly readerDocumentLoadedService: ReaderDocumentLoadedService;
    readonly readerActiveSectionLoadedService: ReaderActiveSectionLoadedService;
    readonly readerPageLandedService: ReaderPageLandedService;
    readonly readerPageChangedService: ReaderPageChangedService;
    readonly readerLayoutSettledService: ReaderLayoutSettledService;
    readonly footnoteService: FootnoteService;
    readonly footnoteHostRepository: FootnoteHostRepositoryImpl;
    readonly footnoteNoteRepository: FootnoteNoteRepositoryImpl;
    readonly footnoteHandler: FootnoteHandler;
    readonly formulaService: FormulaService;
    readonly formulaHostRepository: FormulaHostRepositoryImpl;
    readonly formulaDocumentRepository: FormulaDocumentRepositoryImpl;
    readonly formulaNotationDataSource: FormulaNotationDataSource;
    readonly formulaElementaryMathDataSource: FormulaElementaryMathDataSource;
    readonly formulaRenderingRepository: FormulaRenderingRepositoryImpl;
    readonly highlightService: HighlightService;
    readonly highlightHostRepository: HighlightHostRepositoryImpl;
    readonly highlightDocumentRepository: HighlightDocumentRepositoryImpl;
    readonly imageTapService: ImageTapService;
    readonly imageTapHostRepository: ImageTapHostRepositoryImpl;
    readonly imageTapImageRepository: ImageTapImageRepositoryImpl;
    readonly lookupService: LookupService;
    readonly lookupHostRepository: LookupHostRepositoryImpl;
    readonly lookupDocumentRepository: LookupDocumentRepositoryImpl;
    readonly lookupEnglishWordFinder: LookupEnglishWordFinder;
    readonly lookupSentenceFinder: LookupSentenceFinder;
    readonly readingAidService: ReadingAidService;
    readonly readingAidHostRepository: ReadingAidHostRepositoryImpl;
    readonly readingAidDocumentRepository: ReadingAidDocumentRepositoryImpl;
    readonly readingAidDictionaryRepository: ReadingAidDictionaryRepositoryImpl;
    readonly readingAidDrawingRepository: ReadingAidDrawingRepositoryImpl;
    readonly readingAidAboveDrawDataSource: ReadingAidAboveDrawDataSource;
    readonly readingAidZhuyinDrawDataSource: ReadingAidZhuyinDrawDataSource;
    readonly readingAidLanguageResolver: ReadingAidLanguageResolver;
    readonly readingAidWordFinder: ReadingAidWordFinder;
    readonly readingAidFuriganaFinder: ReadingAidFuriganaFinder;
    readonly readingAidZhSpokenReadingFinder: ReadingAidZhSpokenReadingFinder;
    readonly readingAidJaSpokenReadingFinder: ReadingAidJaSpokenReadingFinder;
    readonly readingAidNumberedPinyinSpeller: ReadingAidNumberedPinyinSpeller;
    readonly readingAidFuriganaAligner: ReadingAidFuriganaAligner;
    readonly readingAidZhuyinReadingFinder: ReadingAidZhReadingFinder;
    readonly readingAidPinyinReadingFinder: ReadingAidZhReadingFinder;
    readonly readingAidZhVariantMapper: ReadingAidZhVariantMapper;
    readonly readingAidZhWordMatcher: ReadingAidZhWordMatcher;
    readonly readingAidZhContextRule: ReadingAidZhContextRule;
    readonly readingAidToneSandhiRule: ReadingAidToneSandhiRule;
    readonly readingAidZhuyinToneReader: ReadingAidZhuyinToneReader;
    readonly readingAidPinyinToneReader: ReadingAidPinyinToneReader;
    readonly screenReaderService: ScreenReaderService;
    readonly screenReaderHostRepository: ScreenReaderHostRepositoryImpl;
    readonly screenReaderDocumentRepository: ScreenReaderDocumentRepositoryImpl;
    readonly screenReaderPieceDataSource: ScreenReaderPieceDataSource;
    readonly searchService: SearchService;
    readonly searchHostRepository: SearchHostRepositoryImpl;
    readonly textMarkService: TextMarkService;
    readonly textMarkHostRepository: TextMarkHostRepositoryImpl;
    readonly textMarkDrawingRepository: TextMarkDrawingRepositoryImpl;
    readonly textMarkColorRepository: TextMarkColorRepositoryImpl;
    readonly textMarkColorDataSource: TextMarkColorDataSource;
    readonly textMarkBackingDataSource: TextMarkBackingDataSource;
    readonly textMarkNegativeDrawDataSource: TextMarkNegativeDrawDataSource;
    readonly textMarkOutlineDrawDataSource: TextMarkOutlineDrawDataSource;
    readonly textMarkTextBoxDataSource: TextMarkTextBoxDataSource;
    readonly wideContentShrinkService: WideContentShrinkService;
    readonly wideContentTapService: WideContentTapService;
    readonly wideContentDocumentRepository: WideContentDocumentRepositoryImpl;
    readonly wideContentBadgeDataSource: WideContentBadgeDataSource;
    readonly wideContentFormulaDataSource: WideContentFormulaDataSource;
    readonly wideContentHostRepository: WideContentHostRepositoryImpl;
    readonly wideContentLayoutDataSource: WideContentLayoutDataSource;
    readonly wideContentMarkupDataSource: WideContentMarkupDataSource;
    readonly wideContentStyleDataSource: WideContentStyleDataSource;
    readonly readAloudService: ReadAloudService;
    readonly readAloudHostRepository: ReadAloudHostRepositoryImpl;
    readonly readAloudTextRepository: ReadAloudTextRepositoryImpl;
    readonly readAloudHighlightRepository: ReadAloudHighlightRepositoryImpl;
    readonly readAloudBookRepository: ReadAloudBookRepositoryImpl;
    readonly readAloudSectionTextDataSource: ReadAloudSectionTextDataSource;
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
            flutterChannelDataSource: asFunction(() => new FlutterChannelDataSource()).singleton(),
            flutterLogDataSource: asFunction((c: AppCradle) => new FlutterLogDataSource(
                c.flutterChannelDataSource,
            )).singleton(),
            foliateReaderRepository: asFunction((c: AppCradle) => new FoliateReaderRepositoryImpl(
                c.foliatePreloadDataSource,
                c.foliateStaleColumnizeDataSource,
                c.foliateBookEntryDataSource,
                c.foliateFixedLayoutDataSource,
                c.foliateSectionHrefDataSource,
                c.foliatePictureLimitDataSource,
            )).singleton(),
            foliateStaleColumnizeDataSource: asFunction(
                () => new FoliateStaleColumnizeDataSource(),
            ).singleton(),
            foliatePictureLimitDataSource: asFunction(
                () => new FoliatePictureLimitDataSource(),
            ).singleton(),
            foliateBlobDataSource: asFunction(() => new FoliateBlobDataSource()).singleton(),
            foliateTrailingBlankPageDataSource: asFunction(
                () => new FoliateTrailingBlankPageDataSource(),
            ).singleton(),
            foliatePreloadDataSource: asFunction((c: AppCradle) => new FoliatePreloadDataSource(
                document.getElementById('app')!,
                c.foliateStaleColumnizeDataSource,
                c.foliateFixedLayoutDataSource,
                c.foliateBookEntryDataSource,
            )).singleton(),
            foliateBookEntryDataSource: asFunction(
                () => new FoliateBookEntryDataSource(),
            ).singleton(),
            foliateFixedLayoutDataSource: asFunction(
                (c: AppCradle) => new FoliateFixedLayoutDataSource(
                    c.foliateSectionHrefDataSource,
                ),
            ).singleton(),
            foliateSectionHrefDataSource: asFunction(
                () => new FoliateSectionHrefDataSource(),
            ).singleton(),
            foliateFootnoteDataSource: asFunction((c: AppCradle) => new FoliateFootnoteDataSource(
                c.footnoteHandler,
            )).singleton(),
            bookTextDocumentRepository: asFunction(
                (c: AppCradle) => new BookTextDocumentRepositoryImpl(
                    c.bookTextBlockDataSource,
                    c.bookTextEpubMarkerDataSource,
                    c.foliateSectionHrefDataSource,
                ),
            ).singleton(),
            bookTextBlockDataSource: asFunction((c: AppCradle) => new BookTextBlockDataSource(
                c.bookTextEpubMarkerDataSource,
            )).singleton(),
            bookTextBackdropDataSource: asFunction(
                () => new BookTextBackdropDataSource(),
            ).singleton(),
            bookTextEpubMarkerDataSource: asFunction(
                () => new BookTextEpubMarkerDataSource(),
            ).singleton(),
            bookOpenService: asFunction((c: AppCradle) => new BookOpenService(
                c.bookOpenHostRepository,
                c.foliateReaderRepository,
                c.readAloudService,
                c.pageNavigationService,
            )).singleton(),
            bookOpenHostRepository: asFunction((c: AppCradle) => new BookOpenHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            pageNavigationService: asFunction((c: AppCradle) => new PageNavigationService(
                c.pageNavigationHostRepository,
                c.foliateReaderRepository,
            )).singleton(),
            pageNavigationHostRepository: asFunction(
                (c: AppCradle) => new PageNavigationHostRepositoryImpl(
                    c.flutterChannelDataSource,
                ),
            ).singleton(),
            pageNumberService: asFunction((c: AppCradle) => new PageNumberService(
                c.pageNumberHostRepository,
                c.pageNumberMarginRepository,
            )).singleton(),
            pageNumberHostRepository: asFunction(
                (c: AppCradle) => new PageNumberHostRepositoryImpl(
                    c.flutterChannelDataSource,
                ),
            ).singleton(),
            pageNumberMarginRepository: asFunction(
                (c: AppCradle) => new PageNumberMarginRepositoryImpl(
                    c.foliateTrailingBlankPageDataSource,
                ),
            ).singleton(),
            pagePreloadService: asFunction((c: AppCradle) => new PagePreloadService(
                c.pagePreloadHostRepository,
                c.foliateReaderRepository,
                c.highlightService,
                c.searchService,
                c.readingAidService,
                c.textMarkService,
            )).singleton(),
            pagePreloadHostRepository: asFunction(
                (c: AppCradle) => new PagePreloadHostRepositoryImpl(
                    c.flutterChannelDataSource,
                ),
            ).singleton(),
            readingPositionService: asFunction((c: AppCradle) => new ReadingPositionService(
                c.readingPositionHostRepository,
                c.foliateReaderRepository,
            )).singleton(),
            readingPositionHostRepository: asFunction(
                (c: AppCradle) => new ReadingPositionHostRepositoryImpl(
                    c.flutterChannelDataSource,
                ),
            ).singleton(),
            textStyleService: asFunction((c: AppCradle) => new TextStyleService(
                c.textStyleDocumentRepository,
                c.textStyleHostRepository,
                c.foliateReaderRepository,
                c.readingAidService,
                c.textMarkService,
                c.pageNumberService,
            )).singleton(),
            textStyleHostRepository: asFunction((c: AppCradle) => new TextStyleHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            textStyleDocumentRepository: asFunction(
                (c: AppCradle) => new TextStyleDocumentRepositoryImpl(
                    c.textStyleBookCssDataSource,
                    c.bookTextBackdropDataSource,
                ),
            ).singleton(),
            textStyleBookCssDataSource: asFunction(
                () => new TextStyleBookCssDataSource(),
            ).singleton(),
            columnLayoutService: asFunction((c: AppCradle) => new ColumnLayoutService(
                c.columnLayoutHostRepository,
                c.foliateReaderRepository,
            )).singleton(),
            columnLayoutHostRepository: asFunction(
                (c: AppCradle) => new ColumnLayoutHostRepositoryImpl(
                    c.flutterChannelDataSource,
                ),
            ).singleton(),
            readerDocumentLoadedService: asFunction(
                (c: AppCradle) => new ReaderDocumentLoadedService(
                    c.imageTapService,
                    c.wideContentTapService,
                    c.highlightService,
                    c.lookupService,
                    c.textStyleService,
                    c.readingAidService,
                    c.formulaService,
                ),
            ).singleton(),
            readerActiveSectionLoadedService: asFunction(
                (c: AppCradle) => new ReaderActiveSectionLoadedService(
                    c.foliateReaderRepository,
                    c.textStyleService,
                    c.bookOpenService,
                    c.highlightService,
                    c.footnoteService,
                    c.readingAidService,
                ),
            ).singleton(),
            readerPageLandedService: asFunction((c: AppCradle) => new ReaderPageLandedService(
                c.pageNumberService,
                c.screenReaderService,
            )).singleton(),
            readerPageChangedService: asFunction((c: AppCradle) => new ReaderPageChangedService(
                c.readAloudService,
                c.textMarkService,
                c.readingAidService,
            )).singleton(),
            readerLayoutSettledService: asFunction((c: AppCradle) => new ReaderLayoutSettledService(
                c.textStyleService,
                c.wideContentShrinkService,
                c.readingAidService,
                c.bookTextDocumentRepository,
                c.readAloudService,
                c.readingPositionService,
                c.screenReaderService,
            )).singleton(),
            footnoteService: asFunction((c: AppCradle) => new FootnoteService(
                c.footnoteHostRepository,
                c.footnoteNoteRepository,
                c.bookTextDocumentRepository,
            )).singleton(),
            footnoteHostRepository: asFunction((c: AppCradle) => new FootnoteHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            footnoteNoteRepository: asFunction((c: AppCradle) => new FootnoteNoteRepositoryImpl(
                c.footnoteHandler,
                c.foliateFixedLayoutDataSource,
                c.foliateSectionHrefDataSource,
                c.bookTextBlockDataSource,
            )).singleton(),
            footnoteHandler: asFunction(() => new FootnoteHandler()).singleton(),
            formulaService: asFunction((c: AppCradle) => new FormulaService(
                c.formulaHostRepository,
                c.formulaDocumentRepository,
                c.formulaRenderingRepository,
            )).singleton(),
            formulaHostRepository: asFunction((c: AppCradle) => new FormulaHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            formulaDocumentRepository: asFunction(
                (c: AppCradle) => new FormulaDocumentRepositoryImpl(
                    c.formulaNotationDataSource,
                    c.formulaElementaryMathDataSource,
                ),
            ).singleton(),
            formulaNotationDataSource: asFunction(
                () => new FormulaNotationDataSource(),
            ).singleton(),
            formulaElementaryMathDataSource: asFunction(
                () => new FormulaElementaryMathDataSource(),
            ).singleton(),
            formulaRenderingRepository: asFunction(
                () => new FormulaRenderingRepositoryImpl(),
            ).singleton(),
            highlightService: asFunction((c: AppCradle) => new HighlightService(
                c.highlightDocumentRepository,
                c.highlightHostRepository,
                c.foliateReaderRepository,
                c.lookupService,
                c.textMarkService,
            )).singleton(),
            highlightHostRepository: asFunction((c: AppCradle) => new HighlightHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            highlightDocumentRepository: asFunction(
                (c: AppCradle) => new HighlightDocumentRepositoryImpl(
                    c.foliateReaderRepository,
                    c.bookTextBlockDataSource,
                    c.textMarkColorRepository,
                ),
            ).singleton(),
            imageTapService: asFunction((c: AppCradle) => new ImageTapService(
                c.imageTapHostRepository,
                c.imageTapImageRepository,
                c.foliateReaderRepository,
            )).singleton(),
            imageTapHostRepository: asFunction((c: AppCradle) => new ImageTapHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            imageTapImageRepository: asFunction((c: AppCradle) => new ImageTapImageRepositoryImpl(
                c.foliateBlobDataSource,
            )).singleton(),
            lookupService: asFunction((c: AppCradle) => new LookupService(
                c.lookupHostRepository,
                c.foliateReaderRepository,
                c.readingAidService,
                c.lookupDocumentRepository,
                c.lookupEnglishWordFinder,
                c.lookupSentenceFinder,
                c.textMarkColorRepository,
            )).singleton(),
            lookupEnglishWordFinder: asFunction(() => new LookupEnglishWordFinder()).singleton(),
            lookupSentenceFinder: asFunction(() => new LookupSentenceFinder()).singleton(),
            lookupHostRepository: asFunction((c: AppCradle) => new LookupHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            lookupDocumentRepository: asFunction((c: AppCradle) => new LookupDocumentRepositoryImpl(
                c.bookTextDocumentRepository,
                c.foliateFootnoteDataSource,
            )).singleton(),
            readingAidService: asFunction((c: AppCradle) => new ReadingAidService(
                c.readingAidDocumentRepository,
                c.readingAidHostRepository,
                c.foliateReaderRepository,
                c.readingAidDrawingRepository,
                c.bookTextDocumentRepository,
                c.readingAidLanguageResolver,
                c.readingAidDictionaryRepository,
                c.readingAidWordFinder,
                c.readingAidZhuyinReadingFinder,
                c.readingAidPinyinReadingFinder,
                c.readingAidFuriganaFinder,
                c.readingAidZhSpokenReadingFinder,
                c.readingAidJaSpokenReadingFinder,
            )).singleton(),
            readingAidHostRepository: asFunction((c: AppCradle) => new ReadingAidHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            readingAidDocumentRepository: asFunction(
                () => new ReadingAidDocumentRepositoryImpl(),
            ).singleton(),
            readingAidDictionaryRepository: asFunction(
                () => new ReadingAidDictionaryRepositoryImpl(),
            ).singleton(),
            readingAidDrawingRepository: asFunction(
                (c: AppCradle) => new ReadingAidDrawingRepositoryImpl(
                    c.readingAidAboveDrawDataSource,
                    c.readingAidZhuyinDrawDataSource,
                ),
            ).singleton(),
            readingAidAboveDrawDataSource: asFunction(
                () => new ReadingAidAboveDrawDataSource(),
            ).singleton(),
            readingAidZhuyinDrawDataSource: asFunction(
                () => new ReadingAidZhuyinDrawDataSource(),
            ).singleton(),
            readingAidLanguageResolver: asFunction((c: AppCradle) => new ReadingAidLanguageResolver(
                c.foliateReaderRepository,
            )).singleton(),
            readingAidWordFinder: asFunction((c: AppCradle) => new ReadingAidWordFinder(
                c.readingAidDictionaryRepository,
                c.readingAidFuriganaAligner,
            )).singleton(),
            readingAidFuriganaFinder: asFunction((c: AppCradle) => new ReadingAidFuriganaFinder(
                c.readingAidDictionaryRepository,
                c.readingAidFuriganaAligner,
            )).singleton(),
            readingAidZhSpokenReadingFinder: asFunction(
                (c: AppCradle) => new ReadingAidZhSpokenReadingFinder(
                    c.readingAidZhuyinReadingFinder,
                    c.readingAidNumberedPinyinSpeller,
                ),
            ).singleton(),
            readingAidJaSpokenReadingFinder: asFunction(
                (c: AppCradle) => new ReadingAidJaSpokenReadingFinder(
                    c.readingAidFuriganaFinder,
                    c.readingAidFuriganaAligner,
                ),
            ).singleton(),
            readingAidNumberedPinyinSpeller: asFunction(
                () => new ReadingAidNumberedPinyinSpeller(),
            ).singleton(),
            readingAidFuriganaAligner: asFunction(
                () => new ReadingAidFuriganaAligner(),
            ).singleton(),
            // One class, two Finders: each loads its own file and reads its tone its own way.
            readingAidZhuyinReadingFinder: asFunction(
                (c: AppCradle) => new ReadingAidZhReadingFinder(
                    c.readingAidDictionaryRepository,
                    c.readingAidZhWordMatcher,
                    c.readingAidZhVariantMapper,
                    c.readingAidZhContextRule,
                    c.readingAidToneSandhiRule,
                    c.readingAidZhuyinToneReader,
                    READING_AID_ZHUYIN_FILE_PATH,
                ),
            ).singleton(),
            readingAidPinyinReadingFinder: asFunction(
                (c: AppCradle) => new ReadingAidZhReadingFinder(
                    c.readingAidDictionaryRepository,
                    c.readingAidZhWordMatcher,
                    c.readingAidZhVariantMapper,
                    c.readingAidZhContextRule,
                    c.readingAidToneSandhiRule,
                    c.readingAidPinyinToneReader,
                    READING_AID_PINYIN_FILE_PATH,
                ),
            ).singleton(),
            readingAidZhVariantMapper: asFunction(
                () => new ReadingAidZhVariantMapper(),
            ).singleton(),
            readingAidZhWordMatcher: asFunction((c: AppCradle) => new ReadingAidZhWordMatcher(
                c.readingAidZhVariantMapper,
            )).singleton(),
            readingAidZhContextRule: asFunction(
                () => new ReadingAidZhContextRule(),
            ).singleton(),
            readingAidToneSandhiRule: asFunction(
                () => new ReadingAidToneSandhiRule(),
            ).singleton(),
            readingAidZhuyinToneReader: asFunction(
                () => new ReadingAidZhuyinToneReader(),
            ).singleton(),
            readingAidPinyinToneReader: asFunction(
                () => new ReadingAidPinyinToneReader(),
            ).singleton(),
            screenReaderService: asFunction((c: AppCradle) => new ScreenReaderService(
                c.screenReaderHostRepository,
                c.screenReaderDocumentRepository,
                c.foliateReaderRepository,
            )).singleton(),
            screenReaderHostRepository: asFunction(
                (c: AppCradle) => new ScreenReaderHostRepositoryImpl(
                    c.flutterChannelDataSource,
                ),
            ).singleton(),
            screenReaderDocumentRepository: asFunction(
                (c: AppCradle) => new ScreenReaderDocumentRepositoryImpl(
                    c.screenReaderPieceDataSource,
                    c.wideContentDocumentRepository,
                ),
            ).singleton(),
            screenReaderPieceDataSource: asFunction(
                (c: AppCradle) => new ScreenReaderPieceDataSource(c.bookTextBlockDataSource),
            ).singleton(),
            searchService: asFunction((c: AppCradle) => new SearchService(
                c.searchHostRepository,
                c.foliateReaderRepository,
                c.textMarkColorRepository,
            )).singleton(),
            searchHostRepository: asFunction((c: AppCradle) => new SearchHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            textMarkService: asFunction((c: AppCradle) => new TextMarkService(
                c.textMarkHostRepository,
                c.foliateReaderRepository,
                c.readingAidService,
                c.textMarkDrawingRepository,
                c.textMarkColorRepository,
            )).singleton(),
            textMarkHostRepository: asFunction((c: AppCradle) => new TextMarkHostRepositoryImpl(
                c.flutterChannelDataSource,
            )).singleton(),
            textMarkDrawingRepository: asFunction(
                (c: AppCradle) => new TextMarkDrawingRepositoryImpl(
                    c.textMarkNegativeDrawDataSource,
                    c.textMarkBackingDataSource,
                    c.textMarkOutlineDrawDataSource,
                    c.textMarkColorDataSource,
                ),
            ).singleton(),
            textMarkColorRepository: asFunction((c: AppCradle) => new TextMarkColorRepositoryImpl(
                c.textMarkColorDataSource,
            )).singleton(),
            textMarkColorDataSource: asFunction((c: AppCradle) => new TextMarkColorDataSource(
                c.bookTextBackdropDataSource,
            )).singleton(),
            textMarkBackingDataSource: asFunction(
                (c: AppCradle) => new TextMarkBackingDataSource(c.bookTextBlockDataSource),
            ).singleton(),
            textMarkNegativeDrawDataSource: asFunction(
                (c: AppCradle) => new TextMarkNegativeDrawDataSource(
                    c.bookTextBlockDataSource,
                    c.textMarkTextBoxDataSource,
                ),
            ).singleton(),
            textMarkOutlineDrawDataSource: asFunction(
                (c: AppCradle) => new TextMarkOutlineDrawDataSource(c.textMarkTextBoxDataSource),
            ).singleton(),
            textMarkTextBoxDataSource: asFunction(
                (c: AppCradle) => new TextMarkTextBoxDataSource(c.bookTextBlockDataSource),
            ).singleton(),
            wideContentShrinkService: asFunction((c: AppCradle) => new WideContentShrinkService(
                c.wideContentDocumentRepository,
                c.wideContentHostRepository,
                c.foliateReaderRepository,
            )).singleton(),
            wideContentTapService: asFunction((c: AppCradle) => new WideContentTapService(
                c.wideContentDocumentRepository,
                c.wideContentHostRepository,
                c.readingAidService,
            )).singleton(),
            wideContentDocumentRepository: asFunction(
                (c: AppCradle) => new WideContentDocumentRepositoryImpl(
                    c.wideContentLayoutDataSource,
                    c.wideContentStyleDataSource,
                    c.wideContentMarkupDataSource,
                    c.wideContentBadgeDataSource,
                ),
            ).singleton(),
            wideContentHostRepository: asFunction(
                (c: AppCradle) => new WideContentHostRepositoryImpl(c.flutterChannelDataSource),
            ).singleton(),
            wideContentBadgeDataSource: asFunction(
                () => new WideContentBadgeDataSource(),
            ).singleton(),
            wideContentFormulaDataSource: asFunction(
                () => new WideContentFormulaDataSource(),
            ).singleton(),
            wideContentLayoutDataSource: asFunction(
                () => new WideContentLayoutDataSource(),
            ).singleton(),
            wideContentMarkupDataSource: asFunction(
                (c: AppCradle) => new WideContentMarkupDataSource(
                    c.foliateBlobDataSource,
                    c.wideContentFormulaDataSource,
                ),
            ).singleton(),
            wideContentStyleDataSource: asFunction(
                (c: AppCradle) => new WideContentStyleDataSource(c.wideContentLayoutDataSource),
            ).singleton(),
            readAloudService: asFunction((c: AppCradle) => new ReadAloudService(
                c.readAloudHostRepository,
                c.readAloudTextRepository,
                c.readAloudHighlightRepository,
                c.readAloudBookRepository,
                c.foliateReaderRepository,
                c.textMarkService,
                c.readingAidService,
            )).singleton(),
            readAloudHostRepository: asFunction(
                (c: AppCradle) => new ReadAloudHostRepositoryImpl(c.flutterChannelDataSource),
            ).singleton(),
            readAloudTextRepository: asFunction((c: AppCradle) => new ReadAloudTextRepositoryImpl(
                c.foliateReaderRepository,
                c.bookTextDocumentRepository,
                c.readAloudSectionTextDataSource,
                c.foliateSectionHrefDataSource,
            )).singleton(),
            readAloudHighlightRepository: asFunction(
                (c: AppCradle) => new ReadAloudHighlightRepositoryImpl(
                    c.foliateReaderRepository,
                    c.bookTextDocumentRepository,
                    c.bookTextBlockDataSource,
                    c.readAloudSectionTextDataSource,
                ),
            ).singleton(),
            readAloudBookRepository: asFunction((c: AppCradle) => new ReadAloudBookRepositoryImpl(
                c.foliateReaderRepository,
                c.foliateSectionHrefDataSource,
            )).singleton(),
            readAloudSectionTextDataSource: asFunction(
                (c: AppCradle) => new ReadAloudSectionTextDataSource(c.bookTextBlockDataSource),
            ).singleton(),
        });

        // Global blob: URL patches — must run before any section (and its resource
        // blob: URLs) loads, so before the bridge is built.
        const foliateBlobDataSource = container.resolve('foliateBlobDataSource');
        foliateBlobDataSource.install();
        foliateBlobDataSource.installIframeSrcdocPolyfill();
        container.resolve('foliateTrailingBlankPageDataSource').install();
        container.resolve('foliatePictureLimitDataSource').install();

        // Every part that registers its own FlutterChannelDataSource routes is built before
        // Flutter sends, so each handler is ready.
        const flutterChannelDataSource = container.resolve('flutterChannelDataSource');
        window.communicationService = flutterChannelDataSource;
        const foliateReaderRepository = container.resolve('foliateReaderRepository');
        container.resolve('readAloudService');
        container.resolve('textMarkService');
        container.resolve('searchService');
        container.resolve('readingAidService');
        container.resolve('lookupService');
        container.resolve('highlightService');
        container.resolve('footnoteService');
        container.resolve('imageTapService');
        container.resolve('bookOpenService');
        const pageNavigationService = container.resolve('pageNavigationService');
        container.resolve('textStyleService');
        container.resolve('columnLayoutService');
        container.resolve('pagePreloadService');
        const readingPositionService = container.resolve('readingPositionService');

        // One listener for each moment of foliate, all set before Flutter is told
        // the page is ready.
        foliateReaderRepository.setSectionTextListener(container.resolve('formulaService'));
        foliateReaderRepository.setDocumentLoadedListener(container.resolve('readerDocumentLoadedService'));
        foliateReaderRepository.setSectionLaidOutListener(container.resolve('wideContentShrinkService'));
        foliateReaderRepository.setActiveSectionLoadedListener(container.resolve('readerActiveSectionLoadedService'));
        foliateReaderRepository.setWritingModeListener(readingPositionService);
        foliateReaderRepository.setPageLandedListener(container.resolve('readerPageLandedService'));
        foliateReaderRepository.setPositionListener(readingPositionService);
        foliateReaderRepository.setPageChangedListener(container.resolve('readerPageChangedService'));
        foliateReaderRepository.setNavigationLandedListener(readingPositionService);
        foliateReaderRepository.setLinkJumpListener(pageNavigationService);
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
