import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/core/android_web_view_settings/data/data_sources/android_web_view_settings_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/ios_web_view_settings/data/data_sources/ios_web_view_settings_data_source.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

class BridgeWebViewDataSourceImpl implements BridgeWebViewDataSource {
  factory BridgeWebViewDataSourceImpl(
    WebViewController controller,
    IosWebViewSettingsDataSource iosWebViewSettingsDataSource,
    AndroidWebViewSettingsDataSource androidWebViewSettingsDataSource, {
    bool isInspectable = kProfileMode,
  }) {
    final BridgeWebViewDataSourceImpl instance = BridgeWebViewDataSourceImpl._(
      controller,
    );

    controller.enableZoom(false);
    // Transparent: the host paints the page behind the WebView.
    controller.setBackgroundColor(const Color(0x00000000));
    controller.setJavaScriptMode(JavaScriptMode.unrestricted);
    controller.addJavaScriptChannel(
      _channelName,
      onMessageReceived: instance._receive,
    );

    // Setup of one platform's WebView only. Fire-and-forget like the setup calls above:
    // nothing waits on it.
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      final Object platform = controller.platform;
      if (platform is WebKitWebViewController) {
        // The reader never scrolls natively, and a scrollable WKWebView takes
        // the swipes that turn the page while the keyboard is up.
        unawaited(
          iosWebViewSettingsDataSource.disableScroll(
            webViewIdentifier: platform.webViewIdentifier,
          ),
        );
        // The link this menu item copies from a book opens nothing.
        unawaited(
          iosWebViewSettingsDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: platform.webViewIdentifier,
          ),
        );
        // A profile build lets Safari's Web Inspector attach to the reader,
        // so a renderer fault on a test device can be read where it happened.
        // Release and debug builds keep the WebKit default. [isInspectable] is
        // a parameter only because `kProfileMode` is fixed false under
        // `flutter test`; production wiring never passes it.
        if (isInspectable) {
          unawaited(platform.setInspectable(true));
        }
      }
    } else if (defaultTargetPlatform == TargetPlatform.android) {
      final Object platform = controller.platform;
      if (platform is AndroidWebViewController) {
        // A table shrunk to the page's width may need text under 8 px.
        unawaited(
          androidWebViewSettingsDataSource.removeMinimumFontSize(
            webViewIdentifier: platform.webViewIdentifier,
          ),
        );
      }
    }

    return instance;
  }

  BridgeWebViewDataSourceImpl._(this._controller);

  static const String _channelName = 'appApi';

  final WebViewController _controller;
  bool _isDisposed = false;

  final StreamController<BridgeMessageDto> _messageStreamController =
      StreamController<BridgeMessageDto>.broadcast();
  final StreamController<void> _pageGoneStreamController =
      StreamController<void>.broadcast();

  /// What the bridge itself does with a message. Every other route is for a
  /// feature, which reads it off [onMessage]. `late` because the entries tear
  /// off instance methods — a plain `final` field initializer runs before
  /// `this` exists, which `implicit_this_reference_in_initializer` forbids.
  late final Map<String, void Function(dynamic)> _routeHandlers =
      <String, void Function(dynamic)>{
        // The page connected its channel anew, so the one before is gone.
        'channelReady': (dynamic _) => _notifyPageGone(),
        'infoLog': _handleInfoLog,
        'warningLog': _handleWarningLog,
        'reportError': _handleReportError,
      };

  void _receive(JavaScriptMessage message) {
    // Decode the raw JS payload.
    final Map<String, dynamic> data = jsonDecode(message.message);

    if (data['route'] is String) {
      LogSystem.debug("Reader: Receive - ${data['route']} ${data['data']}");

      final BridgeMessageDto message = BridgeMessageDto(
        route: data['route'],
        data: data['data'],
      );

      _routeHandlers[message.route]?.call(message.data);
      _messageStreamController.add(message);
    }
  }

  // A book closed while its server was still starting loads its page after the
  // reader is gone.
  void _notifyPageGone() {
    if (!_pageGoneStreamController.isClosed) {
      _pageGoneStreamController.add(null);
    }
  }

  void _handleInfoLog(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String msg = (data['message'] as String?) ?? '';
      // Renderer's own info channel is free-form dev diagnostics —
      // device-local only (debug is release-suppressed), never egressed
      // to a remote sink where the arbitrary content would risk PII.
      LogSystem.debug('Renderer: $msg');
    }
  }

  void _handleWarningLog(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String msg = (data['message'] as String?) ?? '';
      // Renderer's own warning channel is free-form text we don't fully
      // control; kept device-local (debug). Genuine renderer faults
      // arrive via 'reportError' below and do reach the remote sink.
      LogSystem.debug('Renderer: $msg');
    }
  }

  void _handleReportError(dynamic data) {
    if (data is Map<String, dynamic>) {
      // Extract the fields the renderer sent.
      final String errorMessage =
          (data['message'] as String?) ?? 'Unknown renderer error';
      final String? source = data['source'] as String?;
      final int? line = data['line'] as int?;
      final int? column = data['column'] as int?;

      // Build the location suffix out of whichever of source/line/column
      // the renderer actually sent.
      final StringBuffer details = StringBuffer(errorMessage);
      if (source != null) {
        details.write(' at $source');
        if (line != null) {
          details.write(':$line');
          if (column != null) {
            details.write(':$column');
          }
        }
      }

      // Literal breadcrumb; the free-form renderer error text +
      // source location ride the error: channel — printed in full on
      // the device console, reduced to a type-name surrogate at the
      // remote-sink boundary (CWE-532). The renderer-supplied JS stack
      // is deliberately NOT forwarded: the foliate content iframe is
      // same-origin + allow-scripts, so EPUB-embedded script can throw
      // an attacker-controlled message that leads `Error.stack`, and
      // the stackTrace: channel is NOT redacted — forwarding it would
      // re-open the very CWE-532 egress this boundary closes.
      //
      // So that the reports can still be told apart off the device, the
      // message names two things that never come from the book: the class
      // of the error, only when it is one the platform defines, and whether
      // the error was thrown by the page or by a book document.
      final _RendererErrorName name = _RendererErrorName.fromWire(
        data['name'] as String?,
      );
      final _RendererErrorOrigin origin = _RendererErrorOrigin.fromSource(
        source,
      );
      LogSystem.error(
        'Renderer error: $name from $origin',
        error: details.toString(),
      );
    }
  }

  @override
  int? get webViewIdentifier {
    final Object platform = _controller.platform;
    return switch (platform) {
      WebKitWebViewController() => platform.webViewIdentifier,
      AndroidWebViewController() => platform.webViewIdentifier,
      _ => null,
    };
  }

  @override
  bool get isDisposed => _isDisposed;

  @override
  Stream<BridgeMessageDto> get onMessage => _messageStreamController.stream;

  @override
  Stream<void> get onPageGone => _pageGoneStreamController.stream;

  @override
  void loadPage(Uri uri) {
    _notifyPageGone();
    _controller.loadRequest(uri);
  }

  @override
  void send(BridgeMessageDto message) {
    _controller.runJavaScript(
      'window.communicationService.receive("${message.route}", '
      '${message.data != null ? jsonEncode(message.data) : 'undefined'})',
    );
  }

  @override
  Future<void> dispose() async {
    _isDisposed = true;
    _notifyPageGone();
    // Disconnect the source before closing the sinks: removing the JS channel
    // stops `_receive` from firing, so no late channel message can add to a
    // stream controller after it is closed below. Order is load-bearing.
    await _controller.removeJavaScriptChannel(_channelName);

    // Every stream a feature reads off the bridge ends with these.
    await _pageGoneStreamController.close();
    await _messageStreamController.close();
  }
}

/// The class of a renderer error, kept only when the platform defines it:
/// the page's own error classes, and anything a book's script throws, could
/// carry a name that quotes the book.
enum _RendererErrorName {
  error('Error'),
  aggregateError('AggregateError'),
  evalError('EvalError'),
  rangeError('RangeError'),
  referenceError('ReferenceError'),
  syntaxError('SyntaxError'),
  typeError('TypeError'),
  uriError('URIError'),
  abortError('AbortError'),
  dataCloneError('DataCloneError'),
  encodingError('EncodingError'),
  hierarchyRequestError('HierarchyRequestError'),
  indexSizeError('IndexSizeError'),
  invalidAccessError('InvalidAccessError'),
  invalidCharacterError('InvalidCharacterError'),
  invalidStateError('InvalidStateError'),
  networkError('NetworkError'),
  notAllowedError('NotAllowedError'),
  notFoundError('NotFoundError'),
  notSupportedError('NotSupportedError'),
  quotaExceededError('QuotaExceededError'),
  securityError('SecurityError'),
  timeoutError('TimeoutError'),

  /// An error class the platform does not define.
  other(null),

  /// No error object came with the report.
  none(null);

  const _RendererErrorName(this.wireName);

  /// The `name` the page sends for this class.
  final String? wireName;

  static _RendererErrorName fromWire(String? wireName) {
    if (wireName == null) {
      return none;
    }
    for (final _RendererErrorName name in values) {
      if (name.wireName == wireName) {
        return name;
      }
    }
    return other;
  }

  /// The class as the page names it, so a report reads `TypeError`.
  @override
  String toString() => wireName ?? name;
}

/// Where a renderer error was thrown.
enum _RendererErrorOrigin {
  /// The renderer page's own script.
  page,

  /// A book document: foliate loads each section from a `blob:` URL.
  book,

  /// The report names no script, as a logged or rejected error doesn't.
  unknown;

  static _RendererErrorOrigin fromSource(String? source) {
    if (source == null || source.isEmpty) {
      return unknown;
    }
    if (source.startsWith('blob:')) {
      return book;
    }
    return page;
  }

  @override
  String toString() => name;
}
