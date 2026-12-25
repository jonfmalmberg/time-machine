/* How the natural voice reads (speak.js; tools/voice/tell.mjs uses it too): years and capitals as people say them, names in the language they
   come from, and all of it as the signs for sounds that the voice was taught. `talker` is eSpeak NG. */

/* ---- in which language a name is said ---- */
/* The language of a country, where it is written in Latin letters. Names from elsewhere are written the way they sound, with plain vowels and
   English consonants, and Swahili is read just so. */
const HOME = {
    'es-419': 'MX AR CL CO PE VE UY PY BO EC CU DO PR GT HN NI CR PA SV GR CY',
    es: 'ES GQ',
    'pt-br': 'BR',
    pt: 'PT AO MZ CV GW ST',
    fr: 'FR HT GP MQ RE MC',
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
    sr: 'RS ME MK',
    bs: 'BA',
    sl: 'SI',
    sq: 'AL XK',
    lt: 'LT',
    lv: 'LV',
    et: 'EE',
    tr: 'TR',
    az: 'AZ',
    id: 'ID PH TH KH LA MM TL',
    ms: 'MY BN',
    vi: 'VN',
    lb: 'LU',
    mt: 'MT',
    '': 'US GB AU IE NZ CA JM TT BB BS BZ GY AG KN LC VC GD DM BM KR HK CN TW SG JP',
  },
  FRENCH = /^(?:BE|CD|CG|CI|SN|ML|GN|BF|NE|TG|BJ|CM|GA|DZ|TN|MA|MG|CH|LU|CA)$/, // where a name may be French, and looks it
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
    ['af', /\b(?:die|ek|nie|jou|vir)\b/iu],
  ],
  bare = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const LOOKS_FRENCH = /[éèêàçôœ]/i;
/* `english`: the words that make a title an English one. Answers '' for English. */
export function tongue(t, cc, english) {
  const W = bare(t).match(/[a-z']+/g) || [],
    marks = bare(t) !== t.toLowerCase(),
    small = SMALL.find(x => x[1].test(t))?.[0] || '',
    home = TONGUE[cc] ?? (cc ? 'sw' : '');
  if (!marks && W.filter(w => english.has(w)).length * 2 >= W.length) return '';
  if (FRENCH.test(cc) && (small === 'fr' || LOOKS_FRENCH.test(t))) return 'fr';
  return (cc === 'ZA' && small === 'af' ? small : home) || small;
}
/* A singer whose name is written as it sounds may have a first name from elsewhere: "King Sunny Adé". Each word of it is looked at alone. */
const alone = (n, english) =>
  !n.p || n.s || !/^(?:sw|id)$/.test(TONGUE[n.cc] ?? (n.cc ? 'sw' : ''))
    ? [n]
    : n.t
        .split(/\s+/)
        .filter(w => w.length > 2 && !english.has(bare(w)))
        .map(t => ({ t, cc: n.cc }));

/* Chinese and Japanese names in Latin letters follow rules of their own. Both answer '' when a name does not. */
const byRule = (t, syllable, stressed) => {
  const out = [];
  for (const w of bare(t)
    .split(/[\s-]+/)
    .filter(Boolean)) {
    const S = [];
    let i = 0;
    while (i < w.length) {
      syllable.re.lastIndex = i;
      const m = syllable.re.exec(w);
      if (!m || S.length === syllable.most) return '';
      S.push(syllable.say(m));
      i = syllable.re.lastIndex;
    }
    const k = stressed(S.length);
    out.push(S.map((s, n) => (n === k ? s.replace(/(?=[aeiouyAIOWɑɔəɛɪʊ])/u, 'ˈ') : s)).join(''));
  }
  return out.join(' ');
};
const FIRST = { zh: 'ʤ', ch: 'ʧ', sh: 'ʃ', j: 'ʤ', q: 'ʧ', x: 'ʃ', r: 'ɹ', z: 'dz', c: 'ts', g: 'ɡ' },
  LAST = {
    ...{ a: 'ɑ', o: 'ɔ', e: 'ə', i: 'i', u: 'u', v: 'u', ai: 'I', ei: 'A', ao: 'W', ou: 'O', an: 'ɑn', en: 'ən' },
    ...{ ang: 'ɑŋ', eng: 'əŋ', ong: 'ʊŋ', er: 'ɑɹ', ia: 'jɑ', ie: 'jɛ', iao: 'jW', iu: 'jO', ian: 'jɛn', in: 'in' },
    ...{ iang: 'jɑŋ', ing: 'iŋ', iong: 'jʊŋ', ua: 'wɑ', uo: 'wɔ', uai: 'wI', ui: 'wA', uan: 'wɑn', un: 'wən' },
    ...{ uang: 'wɑŋ', ue: 'wɛ', ve: 'wɛ' },
  },
  /* after y the vowel is another one than it is written as */
  Y = {
    a: 'jɑ',
    e: 'jɛ',
    ao: 'jW',
    ou: 'jO',
    an: 'jɛn',
    ang: 'jɑŋ',
    ong: 'jʊŋ',
    u: 'ju',
    ue: 'jwɛ',
    uan: 'jwɛn',
    un: 'jʊn',
  },
  PINYIN = {
    most: 2, // in one word of a name
    re: /(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(iang|iong|uang|iao|ian|ing|uai|uan|ang|eng|ong|ai|ei|ao|ou|an|en|er|ia|ie|iu|in|ua|uo|ui|un|ue|ve|[aoeiuv])/y,
    say: ([, a = '', b]) => {
      if (a === 'y') return Y[b] || LAST[b];
      if (a === 'w') return b === 'u' ? 'wu' : 'w' + LAST[b];
      if (b === 'i' && /^(?:[zcs]h?|r)$/.test(a))
        return FIRST[a] ? FIRST[a] + (a === 'z' || a === 'c' ? 'ə' : 'əɹ') : 'sə';
      if (/^[jqx]$/.test(a) && b === 'uan') return FIRST[a] + 'wɛn';
      return (FIRST[a] || a) + LAST[b];
    },
  },
  ON = {
    ky: 'kj',
    gy: 'ɡj',
    sh: 'ʃ',
    ch: 'ʧ',
    ny: 'nj',
    hy: 'hj',
    by: 'bj',
    py: 'pj',
    my: 'mj',
    ry: 'ɾj',
    j: 'ʤ',
    g: 'ɡ',
    y: 'j',
    r: 'ɾ',
  },
  AN = { a: 'ɑ', i: 'i', u: 'u', e: 'ɛ', o: 'o', aa: 'ɑː', ii: 'iː', uu: 'uː', ee: 'ɛː', oo: 'oː', ou: 'oː', ei: 'A' },
  ROMAJI = {
    re: /(?:([kstp])(?=\1|ch))?(ky|gy|sh|ch|ts|ny|hy|by|py|my|ry|[kgsztdnhfbpmyrwj])?(aa|ii|uu|ee|oo|ou|ei|[aiueo])|(n)(?![aiueoy])/y,
    say: ([, , a = '', b, n]) => (n ? 'n' : (ON[a] || a) + AN[b]),
  };
const asIsSaid = (t, cc) =>
  /^(?:CN|TW|SG)$/.test(cc)
    ? byRule(t, PINYIN, n => n - 1)
    : cc === 'JP'
      ? byRule(t, ROMAJI, n => Math.max(0, n - 2))
      : '';

/* ---- what is written, as it is said ---- */
/* A year in its two halves, and a decade. */
const TENS = ['', 'tens', 'twenties', 'thirties', 'forties', 'fifties', 'sixties', 'seventies', 'eighties', 'nineties'],
  year = (m, a, b, s) => {
    if (b === '00') return (a === '20' ? 'two thousand' : a + ' hundred') + s;
    if (+b < 10) return (a === '20' ? `two thousand ${+b}` : `${a} oh ${+b}`) + s;
    return `${a} ${s && b[1] === '0' ? TENS[b[0]] : b + s}`;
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
    .replace(/'?\b([2-9])0s\b/g, (m, a) => TENS[a])
    .replace(/\b([389])0([389])(?=s?\b)/g, (m, a, b) => `${a} oh ${b}`) // the drum machines
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\bNo\. (?=\d)/g, 'number ')
    .replace(/\s+/g, ' ')
    .trim();
/* The text in stretches of one language: [{t, l, s}]. `names`: [{t, cc, p, s}], names and where they come from, said as people say them there,
   or as `s` has it, in the signs for sounds; `p`: it is somebody, and not a title. */
export function split(text, names, l, english) {
  let L = [{ t: plain(text), l }];
  for (const n of names.flatMap(n => alone(n, english)).sort((a, b) => b.t.length - a.t.length)) {
    const w = plain(n.t),
      s = n.s || (english.has(bare(n.t)) ? '' : asIsSaid(n.t, n.cc)),
      own = s ? l : w.length > 1 && tongue(n.t, n.cc, english);
    if (!own || !L.some(x => x.l === l && !x.s && x.t.includes(w))) continue;
    const whole = new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u'); // "Ana" is not in "banana"
    L = L.flatMap(x =>
      x.l !== l || x.s
        ? [x]
        : x.t
            .split(whole)
            .flatMap((p, i) => [...(i ? [{ t: w, l: own, ...(s ? { s } : {}) }] : []), ...(p ? [{ t: p, l }] : [])]),
    );
  }
  return L;
}

/* ---- words to sounds ---- */
/* What the voice was taught to read for the double sounds of English (after Kokoro's own reader, misaki). */
const DOUBLE = { aɪ: 'I', aʊ: 'W', dʒ: 'ʤ', eɪ: 'A', tʃ: 'ʧ', ɔɪ: 'Y', oʊ: 'O', əʊ: 'Q' },
  /* sounds it has no sign for, and the nearest one that it has */
  NEAR = {
    ...{ ʉ: 'u', ɵ: 'ø', ɧ: 'ʃ', ʀ: 'ʁ', ɭ: 'l', ɴ: 'ŋ', ʍ: 'w', ɱ: 'm', ħ: 'h', ʕ: '', ɬ: 'l', ɮ: 'l', ɫ: 'l' },
    ...{ ɘ: 'ə', ɞ: 'ɜ', ɶ: 'œ', ʏ: 'y', ɦ: 'h', ɺ: 'ɾ', ɢ: 'ɡ', g: 'ɡ' },
  };
function sign(p, l) {
  p = p.replace(/-/g, '');
  const two = DOUBLE[p.slice(0, 2)];
  if (two) return two + (p.length > 2 ? sign(p.slice(2), l) : ''); // "fire" has three
  if (/^en/.test(l)) {
    if (p === 'ɚ') return 'əɹ';
    if (p === 'ɜː') return l === 'en' ? 'ɜː' : 'ɜɹ';
    if (p === 'əl') return 'ᵊl';
    if (p === 'iə' && l === 'en') return 'ɪə';
    p = p.replace('ɐ', 'ə').replace('r', 'ɹ').replace('x', 'k');
    if (l !== 'en') p = p.replace('ː', '');
  }
  return p;
}
/* One stretch of words in one language. */
function sounds(talker, text, l) {
  if (talker.set_voice(l) !== 0) talker.set_voice((l = 'en-us'));
  return (talker.synthesize_ipa(text).ipa || '')
    .replace(/\([a-z-]+\)/g, '') // where it changes into another language by itself
    .trim()
    .split(/\s+/)
    .map(w =>
      w
        .split('_')
        .map(p => {
          const s = /^[ˈˌ]?/.exec(p)[0];
          return s + sign(p.slice(s.length), l);
        })
        .join('')
        .replace(/./gu, c => NEAR[c] ?? c),
    )
    .join(' ');
}
const MARKS = /(\s*[;:,.!?…"()—]+\s*)/,
  clauses = (talker, t, l) =>
    t
      .split(MARKS)
      .filter(Boolean)
      .map(p => {
        if (MARKS.test(p)) return p.replace(/\s+/g, ' ');
        return (/^\s/.test(p) ? ' ' : '') + sounds(talker, p, l) + (/\s$/.test(p) ? ' ' : '');
      })
      .join('');
/* A sentence is read as one, with a word that does not exist in the place of each name, so that "the" and "of" stay as short as they are; then
   the names take their places. */
const HOLD = 'Bimbamu',
  HELD = /bImbˈɑː?muː?/g;
export function read(talker, text, names, l, english) {
  const L = split(text, names, l, english),
    is = x => x.s || x.l !== l,
    N = L.filter(is);
  let i = 0;
  return clauses(talker, L.map(x => (is(x) ? HOLD : x.t)).join(''), l)
    .replace(HELD, () => {
      const x = N[i++];
      return x.s || clauses(talker, x.t, x.l);
    })
    .replace(/ɹɹ/g, 'ɹ')
    .replace(/ +/g, ' ')
    .trim();
}

/* Whole sentences together, as many as fit in one breath. `vocab`: the signs the voice knows. */
const MOST = 380; // it takes 510
export function breaths(s, vocab) {
  const count = s => [...s].filter(c => vocab[c] !== undefined).length,
    out = [];
  let b = '';
  for (const x of s.match(/[^.!?…]+[.!?…"]*\s*/g) || [s]) {
    if (b && count(b + x) > MOST) {
      out.push(b);
      b = '';
    }
    b += x;
    while (count(b) > MOST) {
      const cut = b.lastIndexOf(' ', b.length / 2 + 40) + 1 || Math.floor(b.length / 2); // one sentence that is too long
      out.push(b.slice(0, cut));
      b = b.slice(cut);
    }
  }
  if (b.trim()) out.push(b);
  return out;
}
