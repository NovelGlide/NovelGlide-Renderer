import { FlutterErrorReportDto } from '../data_transfer_objects/FlutterErrorReportDto';
import { FlutterLogDto } from '../data_transfer_objects/FlutterLogDto';
import type { FlutterChannelDataSource } from './FlutterChannelDataSource';

/** What the container hands a `FlutterLogDataSource`. */
export interface FlutterLogDataSourceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/**
 * Renderer → Flutter diagnostics bridge: forwards uncaught errors, unhandled
 * rejections, and every `console.log` / `warn` / `error`. Install once at shell
 * startup, AFTER the services are wired so their construction-time logs still use
 * the native console (matching the original load order).
 *
 * This class IS the `console.*` → bridge intercept, so it is the one place that
 * calls `FlutterChannelDataSource.send` for logs directly — the rest of the renderer
 * must use `console.*` (routing through it would recurse here).
 */
export class FlutterLogDataSource {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: FlutterLogDataSourceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    install(): void {
        // Uncaught errors + unhandled rejections → reportError.
        window.addEventListener('error', (event) => this._onError(event));
        window.addEventListener('unhandledrejection', (event) => this._onUnhandledRejection(event));

        // console.log → infoLog. The native log is intentionally dropped — the
        // renderer forwards everything to the host's logging.
        console.log = (...args: unknown[]): void => {
            this._flutterChannelDataSource.send('infoLog', new FlutterLogDto(this._formatArgs(...args)));
        };

        // console.warn → warningLog (native output kept).
        const writeNativeWarn: (...args: unknown[]) => void = console.warn.bind(console);
        console.warn = (...args: unknown[]): void => {
            writeNativeWarn(...args);
            this._flutterChannelDataSource.send('warningLog', new FlutterLogDto(this._formatArgs(...args)));
        };

        // console.error → reportError (native output kept). foliate-js catches
        // errors internally and logs them instead of throwing, so the window
        // 'error' handler never sees them.
        const writeNativeError: (...args: unknown[]) => void = console.error.bind(console);
        console.error = (...args: unknown[]): void => {
            writeNativeError(...args);

            const first: unknown = args[0];
            if (first instanceof Error) {
                this._flutterChannelDataSource.send(
                    'reportError',
                    new FlutterErrorReportDto(first.message, null, null, null, first.stack ?? null),
                );
            } else {
                this._flutterChannelDataSource.send(
                    'reportError',
                    new FlutterErrorReportDto(args.map(String).join(' '), null, null, null, null),
                );
            }
        };
    }

    private _onError(event: ErrorEvent): void {
        if (event.message?.includes?.('ResizeObserver loop')) {
            // Benign per the ResizeObserver spec — fires when a callback causes
            // further layout that can't be delivered in the same frame. Skip it.
            return;
        }

        this._flutterChannelDataSource.send('reportError', new FlutterErrorReportDto(
            event.message,
            event.filename,
            event.lineno,
            event.colno,
            event.error?.stack ?? null,
        ));
    }

    private _onUnhandledRejection(event: PromiseRejectionEvent): void {
        const { reason } = event;
        this._flutterChannelDataSource.send('reportError', new FlutterErrorReportDto(
            reason?.message ?? String(reason),
            null,
            null,
            null,
            reason?.stack ?? null,
        ));
    }

    // Format console arguments into a single string for the bridge payload.
    private _formatArgs(...args: unknown[]): string {
        return args.map((a: unknown) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
    }
}
