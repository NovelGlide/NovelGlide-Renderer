import { ReadAloudReplyBuildException } from '@src/features/read-aloud/domain/exceptions/ReadAloudReplyBuildException';

describe('ReadAloudReplyBuildException', () => {
    it('is an error named ReadAloudReplyBuildException, saying building a reply failed, with what it threw as its cause', () => {
        const failure = new TypeError('a bug of our own');

        const error = new ReadAloudReplyBuildException(failure);

        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe('ReadAloudReplyBuildException');
        expect(error.message.length).toBeGreaterThan(0);
        expect(error.cause).toBe(failure);
    });
});
