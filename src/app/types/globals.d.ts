import { FoliateBridge } from '../../foliate/FoliateBridge';
import type { FlutterChannel } from '../../flutter/FlutterChannel';
import type { FlutterAppApi } from '../../flutter/types/flutter-app-api';

declare global {
    interface Window {
        foliateBridge: FoliateBridge;
        communicationService: FlutterChannel;
        // Injected by Flutter's addJavaScriptChannel before the page loads.
        // Optional: on some WebViews (Chrome 150+) the injection lands a tick
        // after this module's script runs, so it may be absent momentarily.
        appApi?: FlutterAppApi;
    }
}
