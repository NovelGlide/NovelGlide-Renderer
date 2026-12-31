import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { HighlightHostRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { ReportedErrors } from '../../../../support/ReportedErrors';
import { FakeLookupState } from '../../../../support/FakeLookupState';
import { FakeTextMarkService } from '../../../../support/FakeTextMarkService';
import { FakeAnnotationReaderRepository, FakeAnnotationView } from '../../../../support/FakeAnnotationView';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

/**
 * `HighlightService`: what foliate's `addAnnotation` / `deleteAnnotation`
 * reject with while a highlight is added, loaded, removed or restored reaches
 * Flutter as a `reportError` with the error's message and stack (one test
 * per place the service calls them).
 */

const CFI = 'epubcfi(/6/4!/4/2/1:0)';
const END_CFI = 'epubcfi(/6/4!/4/2/1:9)';

const HIGHLIGHT = {
    id: 'highlight-001', cfi: CFI, endCfi: END_CFI, color: '#ffeb3b', style: 'highlight',
};

/** A `<foliate-view>` stand-in: real events, no book. */
function makeView(): FakeAnnotationView {
    return new FakeAnnotationView({ index: 0 });
}

describe('HighlightService — errors foliate rejects with', () => {
    const reported = new ReportedErrors();
    let view: FakeAnnotationView;
    let service: HighlightService;

    beforeEach(() => {
        reported.install();
        view = makeView();
        service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(reported.flutterChannelDataSource), new FakeAnnotationReaderRepository(view) as any, new FakeLookupState() as any, new FakeTextMarkService());
    });

    afterEach(() => {
        reported.uninstall();
    });

    it('adding a highlight to the section being restored: the rejection is reported', async () => {
        reported.flutterChannelDataSource.receive('addHighlight', HIGHLIGHT);
        const error = new Error('restore failed');
        view.addAnnotation.mockRejectedValueOnce(error);

        service.attachToView(view);
        view.dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 0 } }));
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });

    it('removing the highlights a load replaces: the rejection is reported', async () => {
        reported.flutterChannelDataSource.receive('loadHighlights', { highlights: [HIGHLIGHT] });
        const error = new Error('delete failed');
        view.deleteAnnotation.mockRejectedValueOnce(error);

        reported.flutterChannelDataSource.receive('loadHighlights', { highlights: [] });
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });

    it('adding the highlights a load brings: the rejection is reported', async () => {
        const error = new Error('load failed');
        view.addAnnotation.mockRejectedValueOnce(error);

        reported.flutterChannelDataSource.receive('loadHighlights', { highlights: [HIGHLIGHT] });
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });

    it('adding one highlight: the rejection is reported', async () => {
        const error = new Error('add failed');
        view.addAnnotation.mockRejectedValueOnce(error);

        reported.flutterChannelDataSource.receive('addHighlight', HIGHLIGHT);
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });

    it('removing one highlight: the rejection is reported', async () => {
        reported.flutterChannelDataSource.receive('addHighlight', HIGHLIGHT);
        const error = new Error('remove failed');
        view.deleteAnnotation.mockRejectedValueOnce(error);

        reported.flutterChannelDataSource.receive('removeHighlight', { id: HIGHLIGHT.id });
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });
});
