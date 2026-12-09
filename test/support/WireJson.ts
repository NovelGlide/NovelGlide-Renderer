/**
 * What Flutter receives of [message]: the JSON `FlutterChannelDataSource.send` writes
 * for it, read back, so a field left out, one written as `null` and one a
 * class adds on its own all show.
 */
export function readWireOf(message: unknown): unknown {
    return JSON.parse(JSON.stringify(message));
}
