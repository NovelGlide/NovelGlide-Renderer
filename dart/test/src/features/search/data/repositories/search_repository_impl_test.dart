import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/search/data/repositories/search_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/search/domain/entities/search_result_entity.dart';

import '../../../../../helpers/common_fixtures.dart';
import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late SearchRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = SearchRepositoryImpl(dataSource);
  });

  group('SearchRepositoryImpl', () {
    test(
      'TC-RCWV-24 [EP]: searchInWholeBook forwards the query verbatim',
      () async {
        await repository.searchInWholeBook('夏目漱石');

        verify(
          () => dataSource.send(
            const BridgeMessageDto(route: 'searchInWholeBook', data: '夏目漱石'),
          ),
        ).called(1);
      },
    );

    // Boundary / error guessing: an empty query is a legal user state (the
    // search field cleared) and must still reach the renderer unchanged
    // rather than being silently dropped or coerced to null.
    test('TC-RCWV-25 [Boundary]: searchInWholeBook forwards an empty query as '
        'an empty string, not null', () async {
      await repository.searchInWholeBook('');

      verify(
        () => dataSource.send(
          const BridgeMessageDto(route: 'searchInWholeBook', data: ''),
        ),
      ).called(1);
    });

    test('TC-RCWV-26 [EP]: clearSearch sends the clearSearch route with no '
        'payload', () async {
      await repository.clearSearch();

      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'clearSearch')),
      ).called(1);
    });

    test(
      'TC-RCWV-27 [EP]: setCurrentSearchResult forwards the target CFI',
      () async {
        await repository.setCurrentSearchResult(testCfi.cfiString);

        verify(
          () => dataSource.send(
            BridgeMessageDto(
              route: 'setCurrentSearchResult',
              data: testCfi.cfiString,
            ),
          ),
        ).called(1);
      },
    );

    test(
      'TC-WVDS-MAP-7 [Scenario]: `setSearchResultList` maps each wire entry '
      "onto the domain list, renaming the wire's `cfi` to `destination`",
      () async {
        final Future<List<SearchResultEntity>> received =
            repository.onSetSearchResultList.first;

        dataSource.addMessage('setSearchResultList', <String, dynamic>{
          'searchResultList': <Map<String, dynamic>>[
            <String, dynamic>{'cfi': 'cfi-1', 'excerpt': 'first'},
            <String, dynamic>{'cfi': 'cfi-2', 'excerpt': 'second'},
          ],
        });

        expect(await received, const <SearchResultEntity>[
          SearchResultEntity(destination: 'cfi-1', excerpt: 'first'),
          SearchResultEntity(destination: 'cfi-2', excerpt: 'second'),
        ]);
      },
    );

    // Boundary: a search that matched nothing emits an EMPTY list, not
    // nothing — the UI needs the "0 results" frame to leave its spinner.
    test('TC-WVDS-MAP-8 [Boundary]: an empty `searchResultList` emits an empty '
        'list rather than being dropped', () async {
      final Future<List<SearchResultEntity>> received =
          repository.onSetSearchResultList.first;

      dataSource.addMessage('setSearchResultList', <String, dynamic>{
        'searchResultList': <Map<String, dynamic>>[],
      });

      expect(await received, isEmpty);
    });

    test(
      'TC-WVDS-SIG-4c [EP]: `onSearchFailed` emits on searchFailed',
      () async {
        final Future<void> received = repository.onSearchFailed.first;

        dataSource.addMessage('searchFailed');

        await expectLater(received, completes);
      },
    );

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onSetSearchResultList,
        repository.onSearchFailed,
      ];
      final Future<void> ended = Future.wait(<Future<void>>[
        for (final Stream<Object?> stream in streams)
          expectLater(stream, emitsDone),
      ]);

      await dataSource.closeReader();

      await ended;
    });
  });
}
