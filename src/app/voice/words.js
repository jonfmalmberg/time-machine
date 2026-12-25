/* What is done to the host's words before the natural voice reads them (speak.js): years and capitals as people say them, and names in the
   language they come from. */

/* ---- in which language a name is said ---- */
/* The main language of a country, where it is written in Latin letters. */
const HOME = {
    'es-419': 'MX AR CL CO PE VE UY PY BO EC CU DO PR GT HN NI CR PA SV',
    es: 'ES GQ',
    'pt-br': 'BR',
    pt: 'PT AO MZ CV GW ST',
    fr: 'FR CD CG CI SN ML GN BF NE TG BJ CM GA HT GP MQ RE MC DZ TN MA MG',
    it: 'IT SM',
    de: 'DE AT CH LI',
    nl: 'NL BE SR',
    sv: 'SE',
    nb: 'NO',
    da: 'DK GL FO',
    fi: 'FI',
    is: 'IS',
    pl: 'PL',
    cs: 'CZ',
    sk: 'SK',
    hu: 'HU',
    ro: 'RO MD',
    hr: 'HR',
    sr: 'RS ME',
    bs: 'BA',
    sl: 'SI',
    sq: 'AL XK',
    lt: 'LT',
    lv: 'LV',
    et: 'EE',
    tr: 'TR',
    az: 'AZ',
    id: 'ID',
    ms: 'MY BN',
    vi: 'VN',
    sw: 'KE TZ UG',
    af: 'ZA',
    lb: 'LU',
    mt: 'MT',
  },
  TONGUE = Object.fromEntries(Object.entries(HOME).flatMap(([l, c]) => c.split(' ').map(c => [c, l]))),
  /* small words that give a language away, for names from elsewhere */
  SMALL = [
    [
      'fr',
      /\b(?:les?|des|du|une|je|mon|ma|mes|dans|pour|avec|sur|est|et|au|aux|sans|qui|que)\b|\b(?:c|l|d|j|qu|n|s)['’](?=\p{L}{2})/iu,
    ],
    ['es-419', /\b(?:el|los|las|una|mi|del|y|por|para|con|te|muy|corazón|amor)\b/iu],
    ['pt-br', /\b(?:os|um|uma|não|você|meu|minha|do|das|dos)\b/iu],
    ['it', /\b(?:il|gli|di|che|non|ti|sono|amore|della)\b/iu],
    ['de', /\b(?:der|das|ein|eine|ich|und|nicht|im|mein|wir)\b/iu],
  ],
  bare = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/* `english`: the words that make a title an English one. Answers '' for English. */
export function tongue(t, cc, english) {
  const W = bare(t).match(/[a-z']+/g) || [],
    marks = bare(t) !== t.toLowerCase(),
    small = SMALL.find(x => x[1].test(t))?.[0] || '';
  if (!marks && W.filter(w => english.has(w)).length * 2 >= W.length) return '';
  return (cc === 'BE' && small === 'fr' ? small : TONGUE[cc]) || small;
}

/* A year in the two halves in which it is said. */
const year = (m, a, b, s) => {
  if (b === '00') return (a === '20' ? '2000' : a + ' hundred') + s;
  if (+b < 10) return (a === '20' ? m.slice(0, 4) : `${a} oh ${+b}`) + s;
  return `${a} ${b}${s}`;
};
export const plain = t =>
  t
    .normalize('NFC')
    .replace(/[‘’]/g, "'")
    .replace(/[“”„«»]/g, '"')
    .replace(/\s*[–—]\s*/g, ' — ')
    .replace(/&/g, ' and ')
    .replace(/(?<=[A-Z])\/(?=[A-Z])/g, ' ')
    .replace(/\b(?=\p{Lu}*[AEIOUY])\p{Lu}{4,}\b/gu, w => w[0] + w.slice(1).toLowerCase()) // ABBA is a word, BTS is not
    .replace(/\b(\p{Lu})\.\s?(?=\p{L})/gu, '$1 ') // B.B. King, and no pause after a letter
    .replace(/[*_#`>[\]]/g, ' ')
    .replace(/\b(1[1-9]|20)(\d\d)(s?)\b/g, year)
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\bNo\. (?=\d)/g, 'number ')
    .replace(/\s+/g, ' ')
    .trim();
/* The text in stretches of one language: [{t, l}]. `names`: [{t, cc}], names and where they come from; they are said as people say them
   there. */
export function split(text, names, l, english) {
  let L = [{ t: plain(text), l }];
  for (const n of [...names].sort((a, b) => b.t.length - a.t.length)) {
    const w = plain(n.t),
      own = w.length > 1 && tongue(n.t, n.cc, english);
    if (!own || !L.some(x => x.l === l && x.t.includes(w))) continue;
    const whole = new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u'); // "Ana" is not in "banana"
    L = L.flatMap(x =>
      x.l !== l
        ? [x]
        : x.t.split(whole).flatMap((p, i) => [...(i ? [{ t: w, l: own }] : []), ...(p ? [{ t: p, l }] : [])]),
    );
  }
  return L;
}
