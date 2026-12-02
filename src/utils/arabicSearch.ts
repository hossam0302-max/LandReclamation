/**
 * Normalizes Arabic text for forgiving search matching (alef variants, ta marbuta, alef maqsura).
 */
export function normalizeArabicText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}
