import { FlutterPayloadDto } from '@src/core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/** `FlutterPayloadDto` (`src/core/flutter/data/data_transfer_objects/FlutterPayloadDto.ts`): reads one field of a bridge payload as a given type. */
describe('FlutterPayloadDto', () => {
    describe('readStringAt', () => {
        it('reads a string, an empty one included', () => {
            const payloadReader = new FlutterPayloadDto({ a: 'x', b: '' });

            expect(payloadReader.readStringAt('a')).toBe('x');
            expect(payloadReader.readStringAt('b')).toBe('');
        });

        it.each([['missing', {}], ['a number', { a: 5 }], ['null', { a: null }], ['an array', { a: ['x'] }]])('reads a field that is %s as null', (_label, data) => {
            expect(new FlutterPayloadDto(data).readStringAt('a')).toBeNull();
        });

        it.each([['null', null], ['undefined', undefined]])('reads from a payload that is %s as null', (_label, data) => {
            expect(new FlutterPayloadDto(data).readStringAt('a')).toBeNull();
        });
    });

    describe('readNumberAt', () => {
        it('reads a number: zero, a negative, NaN and an infinity too', () => {
            const payloadReader = new FlutterPayloadDto({ a: 3, b: 0, c: -2, d: NaN, e: Infinity });

            expect(payloadReader.readNumberAt('a')).toBe(3);
            expect(payloadReader.readNumberAt('b')).toBe(0);
            expect(payloadReader.readNumberAt('c')).toBe(-2);
            expect(payloadReader.readNumberAt('d')).toBeNaN();
            expect(payloadReader.readNumberAt('e')).toBe(Infinity);
        });

        it.each([['missing', {}], ['a string', { a: '5' }], ['null', { a: null }], ['a boolean', { a: true }]])('reads a field that is %s as null', (_label, data) => {
            expect(new FlutterPayloadDto(data).readNumberAt('a')).toBeNull();
        });
    });

    describe('readListAt', () => {
        it('reads the items in order, a copy of the array', () => {
            const items = [1, 'a', null];
            const read = new FlutterPayloadDto({ a: items, b: [] }).readListAt('a');

            expect(read).toEqual([1, 'a', null]);
            expect(read).not.toBe(items);
            expect(new FlutterPayloadDto({ b: [] }).readListAt('b')).toEqual([]);
        });

        it.each([['missing', {}], ['a string', { a: 'abc' }], ['an object', { a: { 0: 'x' } }], ['null', { a: null }]])('reads a field that is %s as null', (_label, data) => {
            expect(new FlutterPayloadDto(data).readListAt('a')).toBeNull();
        });
    });

    describe('isObject', () => {
        it.each([['an object', {}], ['an array', []]])('holds for %s', (_label, data) => {
            expect(new FlutterPayloadDto(data).isObject).toBe(true);
        });

        it.each([['undefined', undefined], ['null', null], ['a string', 'x'], ['a number', 5], ['a boolean', true]])('does not hold for %s', (_label, data) => {
            expect(new FlutterPayloadDto(data).isObject).toBe(false);
        });
    });
});
