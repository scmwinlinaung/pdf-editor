// Adapted from hexgrad/kokoro kokoro.js/src/phonemize.js (Apache-2.0, © hexgrad / Xenova).
// Text normalization + espeak-ng phonemization, exactly the pipeline Kokoro-82M
// was trained on. Loaded lazily (the phonemizer bundle embeds all of espeak-ng).

import { phonemize as espeakng } from 'phonemizer';

/** Split a string on `regex`, keeping the delimiters. */
function split(text: string, regex: RegExp): Array<{ match: boolean; text: string }> {
  const result: Array<{ match: boolean; text: string }> = [];
  let prev = 0;
  for (const m of text.matchAll(regex)) {
    if (prev < (m.index ?? 0)) result.push({ match: false, text: text.slice(prev, m.index) });
    if (m[0].length > 0) result.push({ match: true, text: m[0] });
    prev = (m.index ?? 0) + m[0].length;
  }
  if (prev < text.length) result.push({ match: false, text: text.slice(prev) });
  return result;
}

/** "1960s" → "nineteen sixties"-style word forms; times → "3 oh 5". */
function split_num(match: string): string {
  if (match.includes('.')) return match;
  if (match.includes(':')) {
    const [h, m] = match.split(':').map(Number);
    if (m === 0) return `${h} o'clock`;
    if (m < 10) return `${h} oh ${m}`;
    return `${h} ${m}`;
  }
  const year = parseInt(match.slice(0, 4), 10);
  if (year < 1100 || year % 1000 < 10) return match;
  const left = match.slice(0, 2);
  const right = parseInt(match.slice(2, 4), 10);
  const suffix = match.endsWith('s') ? 's' : '';
  if (year % 1000 >= 100 && year % 1000 <= 999) {
    if (right === 0) return `${left} hundred${suffix}`;
    if (right < 10) return `${left} oh ${right}${suffix}`;
  }
  return `${left} ${right}${suffix}`;
}

/** "$5" → "five dollars". */
function flip_money(match: string): string {
  const bill = match[0] === '$' ? 'dollar' : 'pound';
  if (isNaN(Number(match.slice(1)))) return `${match.slice(1)} ${bill}s`;
  if (!match.includes('.')) {
    const suffix = match.slice(1) === '1' ? '' : 's';
    return `${match.slice(1)} ${bill}${suffix}`;
  }
  const [b, c] = match.slice(1).split('.');
  const d = parseInt(c.padEnd(2, '0'), 10);
  const coins = match[0] === '$' ? (d === 1 ? 'cent' : 'cents') : d === 1 ? 'penny' : 'pence';
  return `${b} ${bill}${b === '1' ? '' : 's'} and ${d} ${coins}`;
}

/** "3.14" → "three point one four". */
function point_num(match: string): string {
  const [a, b] = match.split('.');
  return `${a} point ${b.split('').join(' ')}`;
}

/** Normalize text so numbers, money and abbreviations read naturally. */
function normalize_text(text: string): string {
  return (
    text
      // 1. quotes and brackets
      .replace(/[‘’]/g, "'")
      .replace(/«/g, '“')
      .replace(/»/g, '”')
      .replace(/[“”]/g, '"')
      .replace(/\(/g, '«')
      .replace(/\)/g, '»')
      // 2. uncommon punctuation
      .replace(/、/g, ', ')
      .replace(/。/g, '. ')
      .replace(/！/g, '! ')
      .replace(/，/g, ', ')
      .replace(/：/g, ': ')
      .replace(/；/g, '; ')
      .replace(/？/g, '? ')
      // 3. whitespace
      .replace(/[^\S \n]/g, ' ')
      .replace(/  +/g, ' ')
      .replace(/(?<=\n) +(?=\n)/g, '')
      // 4. abbreviations
      .replace(/\bD[Rr]\.(?= [A-Z])/g, 'Doctor')
      .replace(/\b(?:Mr\.|MR\.(?= [A-Z]))/g, 'Mister')
      .replace(/\b(?:Ms\.|MS\.(?= [A-Z]))/g, 'Miss')
      .replace(/\b(?:Mrs\.|MRS\.(?= [A-Z]))/g, 'Mrs')
      .replace(/\betc\.(?! [A-Z])/gi, 'etc')
      // 5. casual words
      .replace(/\b(y)eah?\b/gi, "$1e'a")
      // 6. numbers and currencies
      .replace(/\d*\.\d+|\b\d{4}s?\b|(?<!:)\b(?:[1-9]|1[0-2]):[0-5]\d\b(?!:)/g, split_num)
      .replace(/(?<=\d),(?=\d)/g, '')
      .replace(/[$£]\d+(?:\.\d+)?(?: hundred| thousand| (?:[bm]|tr)illion)*\b|[$£]\d+\.\d\d?\b/gi, flip_money)
      .replace(/\d*\.\d+/g, point_num)
      .replace(/(?<=\d)-(?=\d)/g, ' to ')
      .replace(/(?<=\d)S/g, ' S')
      // 7. possessives
      .replace(/(?<=[BCDFGHJ-NP-TV-Z])'?s\b/g, "'S")
      .replace(/(?<=X')S\b/g, 's')
      // 8. hyphenated letters ("U.S." → "U-S")
      .replace(/(?:[A-Za-z]\.){2,} [a-z]/g, (m) => m.replace(/\./g, '-'))
      .replace(/(?<=[A-Z])\.(?=[A-Z])/gi, '-')
      .trim()
  );
}

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PUNCTUATION = ';:,.!?¡¿—…"«»“”(){}[]';
const PUNCTUATION_PATTERN = new RegExp(`(\\s*[${escapeRegExp(PUNCTUATION)}]+\\s*)+`, 'g');

/**
 * Phonemize one sentence with espeak-ng — the exact grapheme-to-phoneme step
 * Kokoro expects, including its phoneme post-processing.
 */
export async function phonemizeSentence(text: string, language: 'a' | 'b' = 'a'): Promise<string> {
  const normalized = normalize_text(text);
  const sections = split(normalized, PUNCTUATION_PATTERN);
  const lang = language === 'a' ? 'en-us' : 'en';
  const ps = (
    await Promise.all(
      sections.map(({ match, text }) => (match ? text : espeakng(text, lang).then((arr) => arr.join(' ')))),
    )
  ).join('');

  let processed = ps
    .replace(/kəkˈoːɹoʊ/g, 'kˈoʊkəɹoʊ')
    .replace(/kəkˈɔːɹəʊ/g, 'kˈəʊkəɹəʊ')
    .replace(/ʲ/g, 'j')
    .replace(/r/g, 'ɹ')
    .replace(/x/g, 'k')
    .replace(/ɬ/g, 'l')
    .replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, ' ')
    .replace(/ z(?=[;:,.!?¡¿—…"«»“” ]|$)/g, 'z');

  if (language === 'a') {
    processed = processed.replace(/(?<=nˈaɪn)ti(?!ː)/g, 'di');
  }
  return processed.trim();
}
