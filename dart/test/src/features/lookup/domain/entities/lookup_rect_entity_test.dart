// Unit tests for LookupRectEntity.props
// (lib/src/features/lookup/domain/entities/lookup_rect_entity.dart).
//
// The constructor is already exercised through a non-const call site
// elsewhere (`LookupWordTappedDataDto.toDomain()`), so this file is scoped
// to `props`. Two `const LookupRectEntity` literals built with identical
// arguments are canonicalized to ONE instance by the front end, and
// `Equatable.==`'s `identical()` check short-circuits before `props` ever
// runs — so every pair below is built through a non-const helper to force
// distinct identities and force a genuine field-by-field comparison.
//
// Technique: Mutation sensitivity — one field isolated per case, so a
// mutant dropping any one of x / y / width / height from `props` flips the
// assertion.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_rect_entity.dart';

LookupRectEntity _build({
  double x = 1,
  double y = 2,
  double width = 3,
  double height = 4,
}) => LookupRectEntity(x: x, y: y, width: width, height: height);

void main() {
  group('LookupRectEntity — props / equality contract', () {
    test('TC-RR-01 [EP]: instances built from the same field values are '
        'equal and share hashCode', () {
      expect(_build(), equals(_build()));
      expect(_build().hashCode, _build().hashCode);
    });

    test(
      'TC-RR-02 [Mutation]: differing only in x makes instances unequal',
      () {
        expect(_build(x: 1), isNot(equals(_build(x: 9))));
      },
    );

    test(
      'TC-RR-03 [Mutation]: differing only in y makes instances unequal',
      () {
        expect(_build(y: 2), isNot(equals(_build(y: 9))));
      },
    );

    test('TC-RR-04 [Mutation]: differing only in width makes instances '
        'unequal', () {
      expect(_build(width: 3), isNot(equals(_build(width: 9))));
    });

    test('TC-RR-05 [Mutation]: differing only in height makes instances '
        'unequal', () {
      expect(_build(height: 4), isNot(equals(_build(height: 9))));
    });
  });
}
