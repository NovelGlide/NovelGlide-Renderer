import { FoliateRegroupError } from '@src/core/foliate/domain/exceptions/FoliateRegroupError';

// The message and name are what the console error a failed regroup logs
// prints, so they say what failed.
describe('FoliateRegroupError', () => {
    it('says the page in view could not be opened again', () => {
        const error = new FoliateRegroupError();

        expect([error.message, error.name, error instanceof Error])
            .toEqual(['The page in view could not be opened again', 'FoliateRegroupError', true]);
    });
});
