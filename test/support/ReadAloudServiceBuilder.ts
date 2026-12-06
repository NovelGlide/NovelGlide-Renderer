import { BookTextReadableFinder } from '@src/book-text/BookTextReadableFinder';
import type { FlutterChannel } from '@src/flutter/FlutterChannel';
import type { FoliateBridge } from '@src/foliate/FoliateBridge';
import { ReadAloudService } from '@src/read-aloud/ReadAloudService';
import type { TextMarkService } from '@src/text-mark/TextMarkService';
import { FakeTextMarkService } from './FakeTextMarkService';

/**
 * A `ReadAloudService` built the way the container builds it, with the
 * `ReadAloudServiceDependencies` it is handed, over a `FakeTextMarkService`
 * and a new `BookTextReadableFinder`. It registers its 8 routes when built.
 */
export function buildReadAloudService(
    flutterChannel: FlutterChannel,
    foliateBridge: FoliateBridge,
): ReadAloudService {
    return buildReadAloudServiceReading(flutterChannel, foliateBridge, new BookTextReadableFinder());
}

/** As {@link buildReadAloudService}, over the [bookTextReadableFinder] a test reads and spies on. */
export function buildReadAloudServiceReading(
    flutterChannel: FlutterChannel,
    foliateBridge: FoliateBridge,
    bookTextReadableFinder: BookTextReadableFinder,
): ReadAloudService {
    return buildReadAloudServiceMarking(
        flutterChannel,
        foliateBridge,
        new FakeTextMarkService(),
        bookTextReadableFinder,
    );
}

/** As {@link buildReadAloudService}, over the [textMarkService] a test draws through and the [bookTextReadableFinder] it reads through. */
export function buildReadAloudServiceMarking(
    flutterChannel: FlutterChannel,
    foliateBridge: FoliateBridge,
    textMarkService: TextMarkService,
    bookTextReadableFinder: BookTextReadableFinder,
): ReadAloudService {
    return new ReadAloudService({
        flutterChannel,
        foliateBridge,
        textMarkService,
        bookTextReadableFinder,
    });
}
