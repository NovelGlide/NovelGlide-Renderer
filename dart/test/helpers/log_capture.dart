import 'package:log_system/log_system.dart';
import 'package:logger/logger.dart';

/// Captures what `LogSystem` actually emitted, so a logging-only catch arm
/// can be asserted on.
///
/// A catch arm whose entire effect is a log line has no other observable, so
/// a normal assertion cannot tell the arm apart from an empty one. This taps
/// the real wiring (`LogSystem` -> `LoggerAdapter` -> `package:logger`)
/// through logger's own listener hook, which is the only in-process seam
/// either package exposes — `dart:developer`'s `log` has none at all, which
/// is why code that must be pinned this way cannot use it.
///
/// The tap is [Logger.addLogListener], not `addOutputListener`: it delivers
/// the unformatted message ahead of the printer, so an assertion never
/// depends on `PrettyPrinter`'s box drawing or line wrapping.
class LogCapture {
  LogCapture() {
    _listener = (LogEvent event) => _events.add(event);
  }

  late final void Function(LogEvent) _listener;
  final List<LogEvent> _events = <LogEvent>[];

  /// `LogSystem` is a no-op until wired, and the wiring is global — done once
  /// per process rather than per capture.
  static bool _isLogSystemWired = false;

  /// Wires `LogSystem` (console sink only — there is no remote sink under
  /// test) and begins recording. Error handlers stay uninstalled: `init`
  /// otherwise reassigns two global handlers, which would outlive the test.
  void start() {
    if (!_isLogSystemWired) {
      LogSystem.init(installErrorHandlers: false);
      _isLogSystemWired = true;
    }
    _events.clear();
    Logger.addLogListener(_listener);
  }

  /// Detaches the tap. Call from `tearDown` — the listener list is static, so
  /// a capture left attached keeps recording into a dead test's list.
  void stop() {
    Logger.removeLogListener(_listener);
  }

  /// Every message recorded since [start], in emission order.
  List<String> get messages =>
      _events.map((LogEvent e) => '${e.message}').toList();

  /// The messages logged with `LogSystem.warning`, in emission order.
  List<String> get warnings => <String>[
    for (final LogEvent e in _events)
      if (e.level == Level.warning) '${e.message}',
  ];

  /// The object each event passed as `error:`, stringified, for the events
  /// that carried one — the half of a log line [messages] leaves out.
  List<String> get attachedErrors => <String>[
    for (final LogEvent e in _events)
      if (e.error != null) '${e.error}',
  ];

  /// Whether some message contains [fragment], at any level.
  bool contains(String fragment) => _containsAt(fragment, null);

  /// Whether some `LogSystem.debug` message contains [fragment].
  bool containsDebug(String fragment) => _containsAt(fragment, Level.debug);

  /// Whether some `LogSystem.info` message contains [fragment].
  bool containsInfo(String fragment) => _containsAt(fragment, Level.info);

  /// Whether some `LogSystem.warning` message contains [fragment].
  bool containsWarning(String fragment) => _containsAt(fragment, Level.warning);

  /// Whether some `LogSystem.error` message contains [fragment].
  bool containsError(String fragment) => _containsAt(fragment, Level.error);

  bool _containsAt(String fragment, Level? level) {
    return _events.any(
      (LogEvent e) =>
          (level == null || e.level == level) &&
          '${e.message}'.contains(fragment),
    );
  }
}
