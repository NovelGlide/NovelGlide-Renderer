import 'package:flutter_test/flutter_test.dart';

import 'log_capture.dart';

/// Registers the tests every hand-written enum code table owes, against a
/// table the calling file writes out by literal.
///
/// [codes] is each member's stored code. It stays literal in the caller —
/// never built from `.name` or `values` — so a changed code turns a test red
/// instead of the expectation following the change, and the decode case is
/// what proves the strings already on devices still read back.
///
/// [decode] reads one code. A code no member owns must give
/// [unknownOutcome] — a value matcher, or a `throwsA` matcher when
/// [unknownThrows] — and log exactly one warning containing [warning] and
/// never the stored value. A table that documents no warning leaves
/// [warning] null, and must then log nothing at all. Leave [decode] null for
/// an encode-only table.
void verifyEnumCodeTable<E extends Enum>({
  required List<E> values,
  required Map<E, String> codes,
  required String Function(E value) encode,
  Object? Function(String code)? decode,
  Matcher? unknownOutcome,
  bool unknownThrows = false,
  String? warning,
}) {
  late LogCapture logs;

  setUp(() => logs = LogCapture()..start());
  tearDown(() => logs.stop());

  test('[Census] the code table names every member, each code once', () {
    expect(codes.keys.toSet(), equals(values.toSet()));
    expect(codes.values.toSet(), hasLength(values.length));
  });

  test('[DT] encode writes each member as its pinned code', () {
    codes.forEach((E member, String code) {
      expect(encode(member), equals(code), reason: '$member');
    });
  });

  // An encode-only table has no read side: the decode cases are skipped.
  final Object? Function(String code)? read = decode;
  if (read == null) {
    return;
  }

  test('[DT] each pinned code, as stored today, reads back as its member, '
      'logging nothing', () {
    codes.forEach((E member, String code) {
      expect(read(code), equals(member), reason: code);
    });
    expect(logs.messages, isEmpty);
  });

  test('[Round trip] every member survives encode then decode', () {
    for (final E member in values) {
      expect(read(encode(member)), equals(member));
    }
  });

  const String unknown = 'notAStoredCode';
  void expectUnknownOutcome() {
    if (unknownThrows) {
      expect(() => read(unknown), unknownOutcome);
    } else {
      expect(read(unknown), unknownOutcome);
    }
  }

  final String? documentedWarning = warning;
  if (documentedWarning == null) {
    test('[FMEA] an unknown code gives the documented outcome and logs '
        'nothing', () {
      expectUnknownOutcome();

      expect(logs.messages, isEmpty);
    });
    return;
  }

  test('[FMEA] an unknown code gives the documented outcome with one warning '
      'naming the enum and not the stored value', () {
    expectUnknownOutcome();

    expect(logs.messages, hasLength(1));
    expect(logs.containsWarning(documentedWarning), isTrue);
    expect(logs.contains(unknown), isFalse);
  });
}
