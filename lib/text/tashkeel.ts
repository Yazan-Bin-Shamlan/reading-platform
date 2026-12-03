// Hiding Arabic diacritics (tashkeel) in Reading mode without changing the
// text that highlights, notes and Smart Assist point into: the page text keeps
// its marks, the screen shows it without them, and these convert positions
// between the two.

/** Harakat, tanween, shadda, sukun, dagger alif and Quranic annotation marks. */
const MARK = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۤۧۨ-ۭ]/;
const MARKS = new RegExp(MARK.source, "g");

export const isMark = (ch: string) => MARK.test(ch);
export const hasMarks = (text: string) => MARK.test(text);
export const stripMarks = (text: string) => text.replace(MARKS, "");

/** Position `i` in `text` → the same place in stripMarks(text). */
export function toShown(text: string, i: number): number {
  let n = 0;
  for (let k = 0; k < i && k < text.length; k++) if (!isMark(text[k])) n++;
  return n;
}

/**
 * Position `j` in stripMarks(text) → `text`. A position right after a letter
 * also takes the marks on that letter, so a selection never cuts a letter
 * from its harakat.
 */
export function toOriginal(text: string, j: number): number {
  let n = 0;
  let k = 0;
  while (k < text.length && n < j) {
    if (!isMark(text[k])) n++;
    k++;
  }
  while (k < text.length && isMark(text[k])) k++;
  return k;
}
