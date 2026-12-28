# Notice: zhuyin-400.woff2 and zhuyin-700.woff2

The font the reader draws zhuyin readings in. It is **not** covered by this
repository's AGPL-3.0 licence. It keeps the licence of the font it comes from.

## Source and licence

Chiron GoRound TC, Copyright 2025 The Chiron GoRound TC Project Authors
(https://github.com/chiron-fonts/chiron-go-round-tc), under the SIL Open Font
License 1.1 (`OFL.txt`, next to this file).

Made from `ofl/chirongoroundtc/ChironGoRoundTC[wght].ttf` of
[google/fonts](https://github.com/google/fonts) at commit
`877f8918ee661764418e085766dc0b073260a3ef` (SHA-256
`47cd5ff5153799d4c0d05bcc64da849e13b8eb842e46728a66bf2d52c480231f`).

## Changes

Cut down to the characters below and to one weight each, with `subset-font`
2.10.0 (`targetFormat: 'woff2'`, `variationAxes: { wght }`). The outlines are
not edited.

| File | Weight | Characters |
|---|---|---|
| `zhuyin-700.woff2` | 700 | U+3105 to U+312F (the zhuyin symbols) and ˙ |
| `zhuyin-400.woff2` | 400 | ˊ ˇ ˋ |

The font draws ˊ ˇ ˋ very small, so the reader sets them larger than the
symbols. The lighter weight then gives them strokes as thick as the symbols'.
