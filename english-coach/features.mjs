export function normal(text) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[‐‑–—-]/g, ' ')
    .replace(/\b([ap])\s*\.\s*m\.?/g, '$1m')
    .replace(/\b(e|c)\.?([sd]?)\.?t\./g, '$1$2t')
    .replace(/\b(i|we|you|they)'ve\b/g, '$1 have')
    .replace(/\b(i|we|you|they)'?ll\b/g, '$1 will')
    .replace(/\bi (?:can not|cannot|cant)\b/g, "i can't")
    .replace(/\b(?:cannot|can not|cant)\b/g, "can't")
    .replace(/\b(?:won't|wont)\b/g, 'will not')
    .replace(/\b(?:don'?t)\b/g, 'do not')
    .replace(/\b(?:isn'?t|aren'?t|wasn'?t|wouldn'?t|couldn'?t|shouldn'?t|haven'?t)\b/g, 'not')
    .replace(/\bguar(?:an|en|a)n?t(?:ee|y|ie)(?:s|d|ing)?\b|\bguarentee\b/g, 'guarantee')
    .replace(/\s+/g, ' ')
    .trim()
}
export function features(s) {
  const tokens =
    normal(s)
      .replace(/\b\d+(?:[.,:]\d+)*\b/g, 'amount')
      .match(/[a-z']+/g) || []
  const f = new Map()
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    f.set(t, 1)
    if (i) f.set(tokens[i - 1] + ' ' + t, 1.2)
    if (i > 1) f.set(tokens[i - 2] + ' _ ' + t, 0.55)
    if (t.length > 4) for (let j = 0; j <= t.length - 4; j++) f.set('#' + t.slice(j, j + 4), 0.24)
  }
  const len = Math.hypot(...f.values()) || 1
  return [...f].map(([k, x]) => [k, x / len])
}
