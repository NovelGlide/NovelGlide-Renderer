import { FoliateVoicePageMoveException } from '@src/core/foliate/domain/exceptions/FoliateVoicePageMoveException';

describe('FoliateVoicePageMoveException', () => {
    // A page move of a voice's that
    // fails is a named error, so a crash report tells it from a programming error.
    it('is an error named FoliateVoicePageMoveException, saying the view could not follow the voice, with the page move\'s own failure as its cause', () => {
        const failure = new Error('goTo failed');

        const error = new FoliateVoicePageMoveException(failure);

        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe('FoliateVoicePageMoveException');
        expect(error.message.length).toBeGreaterThan(0);
        expect(error.cause).toBe(failure);
    });
});
