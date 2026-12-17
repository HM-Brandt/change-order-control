/** First letter of the first and the last word: "Glen Harper" → "GH". One word or an email → one. */
export function getInitials(name: string): string {
  const words = name.split(/\s+/).filter((word) => word !== '');
  if (words.length === 0) return '';
  const picked = words.length === 1 ? words : [words[0], words[words.length - 1]];
  // Array.from splits by code point, so a letter outside the BMP is not cut in half.
  return picked.map((word) => Array.from(word)[0].toUpperCase()).join('');
}
