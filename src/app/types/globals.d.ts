import { FoliateReaderRepositoryImpl } from '../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FlutterChannelDataSource } from '../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FlutterAppApi } from '../../core/flutter/types/flutter-app-api';

declare global {
    interface Window {
        foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
        communicationService: FlutterChannelDataSource;
        // Injected by Flutter's addJavaScriptChannel before the page loads.
        // Optional: on some WebViews (Chrome 150+) the injection lands a tick
        // after this module's script runs, so it may be absent momentarily.
        appApi?: FlutterAppApi;
    }
}
