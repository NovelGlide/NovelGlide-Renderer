import { ReadAloudReplyBuildError } from '@src/features/read-aloud/domain/exceptions/ReadAloudReplyBuildError';

describe('ReadAloudReplyBuildError', () => {
    it('is an error named ReadAloudReplyBuildError, saying building a reply failed, with what it threw as its cause', () => {
        const failure = new TypeError('a bug of our own');

        const error = new ReadAloudReplyBuildError(failure);

        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe('ReadAloudReplyBuildError');
        expect(error.message.length).toBeGreaterThan(0);
        expect(error.cause).toBe(failure);
    });
});
