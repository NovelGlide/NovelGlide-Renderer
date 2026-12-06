import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';

/// [ReaderWebMessageDto] is the envelope for EVERY message crossing the
/// JS↔Dart bridge in both directions (`ReaderCoreRepository` is the contract
/// with the renderer) — `route` names the message, `data`
/// carries its (route-specific, untyped-here) payload. Covers the hand-
/// written `fromJson` / `toJson` pair (this DTO predates `@freezed` codegen
/// for the feature and is intentionally plain).
void main() {
  group('ReaderWebMessageDto.fromJson', () {
    test('TC-DTO-WVMSG-01 [Scenario]: decodes route + a Map data payload', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'route': 'onSetState',
        'data': <String, dynamic>{'chapterCurrentPage': 1},
      };

      final ReaderWebMessageDto dto = ReaderWebMessageDto.fromJson(payload);

      expect(dto.route, equals('onSetState'));
      expect(dto.data, equals(<String, dynamic>{'chapterCurrentPage': 1}));
    });

    test('TC-DTO-WVMSG-02 [Boundary]: a route with no `data` key decodes to a '
        'null payload — routes that carry no data (a bare signal) must not '
        'require one', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'route': 'narrationCurrentSection',
      };

      final ReaderWebMessageDto dto = ReaderWebMessageDto.fromJson(payload);

      expect(dto.route, equals('narrationCurrentSection'));
      expect(dto.data, isNull);
    });

    test('TC-DTO-WVMSG-03 [EP]: a non-Map data payload (a bare String, as the '
        'outbound page colour route sends) decodes verbatim — '
        '`data` is untyped `dynamic` by design, not JSON-object-shaped', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'route': 'setPageColor',
        'data': '#FF0000',
      };

      final ReaderWebMessageDto dto = ReaderWebMessageDto.fromJson(payload);

      expect(dto.data, equals('#FF0000'));
    });
  });

  group('ReaderWebMessageDto — setPageColor', () {
    test('[S16] the outbound page colour route carries its CSS colour string '
        'verbatim, both ways', () {
      const ReaderWebMessageDto original = ReaderWebMessageDto(
        route: 'setPageColor',
        data: 'rgba(18.0, 18.0, 18.0, 1.0)',
      );

      final Map<String, dynamic> json = original.toJson();

      expect(
        json,
        equals(<String, dynamic>{
          'route': 'setPageColor',
          'data': 'rgba(18.0, 18.0, 18.0, 1.0)',
        }),
      );
      expect(ReaderWebMessageDto.fromJson(json), equals(original));
    });
  });

  group('ReaderWebMessageDto.toJson', () {
    test('TC-DTO-WVMSG-04 [Scenario]: encodes route + data under their exact '
        'wire keys', () {
      const ReaderWebMessageDto dto = ReaderWebMessageDto(
        route: 'searchInWholeBook',
        data: 'query text',
      );

      final Map<String, dynamic> json = dto.toJson();

      expect(
        json,
        equals(<String, dynamic>{
          'route': 'searchInWholeBook',
          'data': 'query text',
        }),
      );
    });

    test('TC-DTO-WVMSG-05 [Boundary]: a null data payload still emits the '
        '`data` key (as null), never omits it — the renderer\'s message '
        'parser expects the key to always be present', () {
      const ReaderWebMessageDto dto = ReaderWebMessageDto(
        route: 'narrationCurrentSection',
      );

      final Map<String, dynamic> json = dto.toJson();

      expect(json.containsKey('data'), isTrue);
      expect(json['data'], isNull);
    });

    test('TC-DTO-WVMSG-06 [Mutation]: fromJson(toJson(x)) round-trips to an '
        'equal DTO (Equatable props) — pins that no field is dropped or '
        'renamed across the encode/decode boundary', () {
      const ReaderWebMessageDto original = ReaderWebMessageDto(
        route: 'setPageColor',
        data: '#00FF00',
      );

      final ReaderWebMessageDto roundTripped = ReaderWebMessageDto.fromJson(
        original.toJson(),
      );

      expect(roundTripped, equals(original));
    });
  });
}
