// Han is the single block U+3400-U+FAFF, so Yi, Hangul syllables, surrogates
// and private use count as Han too.
export const READING_AID_HAN_PATTERN = /[\u3400-\uFAFF]/;

// The hiragana and katakana blocks: text with one is definitively Japanese.
export const READING_AID_KANA_PATTERN = /[\u3040-\u309F\u30A0-\u30FF]/;
