/**
 * The raw payload of a bridge message Dart sent, before it is parsed into
 * its message class. Each method reads one field as a given type; a field
 * that does not hold that type reads as null.
 */
export class FlutterPayloadReader {
    private readonly _fields: ReadonlyMap<string, unknown>;

    private readonly _isObject: boolean;

    /**
     * Reads [data]'s own fields. A payload that is no JSON object has none of
     * the named fields a message is read by: `null` has no fields at all, and
     * a string or an array has only numbered ones.
     */
    constructor(data: unknown) {
        this._fields = new Map<string, unknown>(Object.entries(Object(data)));
        this._isObject = typeof data === 'object' && data !== null;
    }

    /** Whether the payload is an object or array, not `undefined`, `null`, a string or a number. */
    get isObject(): boolean {
        return this._isObject;
    }

    /** The number at [key], `NaN` and the infinities too; null when missing or not a number. */
    readNumberAt(key: string): number | null {
        const value = this._fields.get(key);
        return typeof value === 'number' ? value : null;
    }

    /** The string at [key], empty or not; null when it is missing or not a string. */
    readStringAt(key: string): string | null {
        const value = this._fields.get(key);
        return typeof value === 'string' ? value : null;
    }

    /** The string at [key]; null when it is missing, not a string, or empty. */
    readNonEmptyStringAt(key: string): string | null {
        const value = this._fields.get(key);
        return typeof value === 'string' && value !== '' ? value : null;
    }

    /** The items at [key], in order; null when it is missing or not an array. */
    readListAt(key: string): unknown[] | null {
        const value = this._fields.get(key);
        return Array.isArray(value) ? [...value] : null;
    }

    /**
     * The strings at [key], in order; null when it is missing, not an array,
     * or holds anything but non-empty strings. An empty array reads as one.
     */
    readNonEmptyStringListAt(key: string): string[] | null {
        const value = this._fields.get(key);
        if (!Array.isArray(value)
            || !value.every((item: unknown) => typeof item === 'string' && item !== '')) {
            return null;
        }
        return [...value];
    }

    /** The number at [key]; null when it is missing or not a whole number of at least 1. */
    readPositiveIntegerAt(key: string): number | null {
        const value = this._fields.get(key);
        // `% 1` leaves NaN for NaN and the infinities, and a fraction for a fraction.
        return typeof value === 'number' && value >= 1 && value % 1 === 0 ? value : null;
    }

    /** Whether [key] holds exactly `true`; a missing or any other value does not. */
    isTrueAt(key: string): boolean {
        return this._fields.get(key) === true;
    }

    /** Whether [key] holds exactly `false`; a missing or any other value does not. */
    isFalseAt(key: string): boolean {
        return this._fields.get(key) === false;
    }

    /** Whether [key] is present and holds null; a missing key does not. */
    isNullAt(key: string): boolean {
        return this._fields.get(key) === null;
    }

    /** Whether [key] is missing or holds null: an optional field given no value. */
    isMissingOrNullAt(key: string): boolean {
        return !this._fields.has(key) || this.isNullAt(key);
    }
}
