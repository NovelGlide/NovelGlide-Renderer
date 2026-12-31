/** A foliate view that holds no book yet. */
class FakeBooklessView {
    readonly book = null;
}

/**
 * The bridge of a page nobody opened a book on: a service built over it answers
 * only what needs no book, and reads nothing from the view.
 */
export class FakeBooklessFoliateReaderRepository {
    readonly view = new FakeBooklessView();

    getAllLoadedContents(): readonly [] {
        return [];
    }
}
