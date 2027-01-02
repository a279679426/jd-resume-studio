// Wording-distance checks detect cosmetic edits, not truth or recruiting quality.
const clean = value => String(value || '').toLowerCase().replace(/与/g, '和').replace(/[^\p{L}\p{N}]/gu, '');
export function rewriteDistance(before, after) {
  const a = Array.from(clean(before)).slice(0,600);
  const b = Array.from(clean(after)).slice(0,600);
  if (!a.length) return b.length ? 1 : 0;
  let row = Array.from({length:b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j-1]+1, row[j]+1, row[j-1]+(a[i-1] === b[j-1] ? 0 : 1));
    row = next;
  }
  return row[b.length] / Math.max(a.length,b.length,1);
}
export const materiallyChanged = (before, after) => rewriteDistance(before,after) >= .22;
