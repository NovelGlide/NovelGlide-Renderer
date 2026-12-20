import { FlutterErrorReportDto } from '@src/core/flutter/data/data_transfer_objects/FlutterErrorReportDto';
import { readWireOf } from '../../../../support/WireJson';

/** `FlutterErrorReportDto` (`src/core/flutter/data/data_transfer_objects/FlutterErrorReportDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('FlutterErrorReportDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new FlutterErrorReportDto('bad', 'a.js', 3, 4, 'at x', 'TypeError'))).toEqual({ message: 'bad', source: 'a.js', line: 3, column: 4, stack: 'at x', name: 'TypeError' });
    });

    it('sends a missing optional field as null', () => {
        expect(readWireOf(new FlutterErrorReportDto('bad', null, null, null, null, null))).toEqual({ message: 'bad', source: null, line: null, column: null, stack: null, name: null });
    });
});
