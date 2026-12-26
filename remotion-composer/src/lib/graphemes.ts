/// <reference lib="es2022.intl" />
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * Splits text into the characters a reader sees, for letter-by-letter animation. `split("")` cuts
 * between a Thai consonant and its vowel and tone marks; each piece is then drawn in its own box,
 * where the marks cannot be stacked and land on top of one another.
 */
export const splitGraphemes = (text: string): string[] =>
  Array.from(segmenter.segment(text), ({ segment }) => segment);
