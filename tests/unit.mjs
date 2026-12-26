/* The parts that need no browser: names, addresses, charts, the playlist engine, the export text. node tests/unit.mjs */
import * as host from '../src/shared/host.js';
import { plain, split, tongue } from '../src/app/voice/words.js';
import { bare, told } from '../src/shared/tell.js';
import { KNOWN, pass, seal } from '../src/worker/push.js';
import { fits, tally } from '../src/worker/budget.js';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  createDecipheriv,
  createECDH,
  createPublicKey,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  verify,
} from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  fold,
  artUrl,
  prevUrl,
  song,
  made,
  charted,
  flag,
  decadeOf,
  forms,
  version,
  bones,
  sounds,
  alike,
  bucket,
  TYPES,
  NOW,
} from '../src/shared/model.js';
import { dances, Kitchen, tongueOf, whoIn } from '../src/shared/cook.js';
import { basis, onwards, weave } from '../src/shared/onward.js';
import { exportText } from '../src/shared/export.js';
import { artRef } from '../src/shared/apple.js';
import { readList } from '../src/shared/paste.js';
import { called, compose, plainly, plan as planned, short, title, wishes } from '../src/worker/agent.js';
import { apart, astray, carried, carry, feel, fit, keyName, said, unlike } from '../src/shared/flow.js';
import * as DJ from '../src/shared/dj.js';
import { evening as evening0, homes } from '../src/worker/evening.js';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  V = readdirSync(ROOT + '/dist/d')[0],
  file = async p => {
    try {
      return JSON.parse(readFileSync(`${ROOT}/dist/d/${V}/${p}`, 'utf8'));
    } catch (e) {
      return null;
    }
  };
let n = 0;
const test = async (t, f) => {
  try {
    await f();
    n++;
  } catch (e) {
    console.log('FAIL ' + t + '\n  ' + String(e.message).split('\n').slice(0, 12).join('\n  '));
    process.exitCode = 1;
  }
};

await test('names fold the same way in Python and JavaScript', () => {
  const L = readFileSync(`${ROOT}/dist/d/${V}/lib.json`, 'utf8'),
    j = JSON.parse(L),
    T = [...j.title.split('\n').filter((_, i) => i % 23 === 0), ...j.artist.split('\n').filter((_, i) => i % 17 === 0)];
  const py = JSON.parse(
    execFileSync(
      'python3',
      [
        '-c',
        'import sys,json;sys.path.insert(0,"tools");from site_data import fold;print(json.dumps([fold(x) for x in json.load(sys.stdin)]))',
      ],
      { cwd: ROOT, input: JSON.stringify(T), maxBuffer: 1e8 },
    ),
  );
  const bad = T.map((t, i) => [t, fold(t), py[i]]).filter(x => x[1] !== x[2]);
  assert.deepEqual(bad.slice(0, 5), []);
  assert.ok(T.length > 2000);
});
await test('Beyoncé, Sigur Rós and 鄧麗君 fold', () => {
  assert.equal(fold('Beyoncé'), 'beyonce');
  assert.equal(fold('Sigur  Rós!'), 'sigur ros');
  assert.equal(fold('鄧麗君'), '鄧麗君');
  assert.equal(fold("Don't Stop 'Til"), 'dont stop til');
});
await test('the pictures on the globe are the ones the page itself would choose', async () => {
  for (const y of [1931, 1959, 1985, 2012, NOW - 1]) {
    const L = await file(`y/${y}.json`);
    assert.ok(L.length <= 26 && (y < 1950 || L.length > 15), `${y}: ${L.length}`);
    for (const [c, t] of L) {
      const m = made(await file(`c/${c}/${decadeOf(y)}.json`), y, { want: 6 });
      assert.equal(t[0], (m.find(s => s.art) || m[0]).id, `${c} ${y}`);
    }
  }
  const M = (await file('core.json')).moments;
  assert.ok(
    M.every(m => m.a),
    'every place in time has its picture',
  );
});
await test('an artwork address survives being taken apart and put back', () => {
  const u =
      'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/60/f8/a6/60f8a6bc-e875-238d-f2f8-f34a6034e6d2/14UMGIM07615.rgb.jpg/100x100bb.jpg',
    r = artRef(u);
  assert.equal(r, 'Music115/60f8a6bce875238df2f8f34a6034e6d2/14UMGIM07615.rgb.jpg');
  assert.equal(artUrl(r, 100), u.replace('bb.jpg', 'bb.webp'));
  assert.equal(artUrl(''), '');
  assert.equal(
    artUrl('ia:78_my-man-blues_gbia0465410b', 240),
    'https://iiif.archive.org/image/iiif/3/78_my-man-blues_gbia0465410b%2F78_my-man-blues_gbia0465410b_itemimage.jpg/pct:14,14,72,72/240,/0/default.jpg',
  );
  assert.ok(artUrl('ia:loc-jukebox-17457/a label.jpg').includes('/loc-jukebox-17457%2Fa%20label.jpg/'));
  assert.match(
    prevUrl('211/5a153d97651660022b384fec70a10c32/10077693738786116788'),
    /AudioPreview211\/v4\/5a\/15\/3d\/5a153d97-6516-6002-2b38-4fec70a10c32\/mzaf_10077693738786116788\.plus\.aac\.p\.m4a$/,
  );
});
await test('flags and decades', () => {
  assert.equal(flag('BR'), '🇧🇷');
  assert.equal(flag('x'), '');
  assert.equal(decadeOf(1987), 1980);
});
const d70 = await file('c/BR/1970.json');
await test('a place in a year: made there, on the charts there', () => {
  const L = made(d70, 1972);
  assert.ok(L.length >= 12, 'Brazil 1972 has ' + L.length);
  assert.ok(L.every(s => s.title && s.artist));
  const c = charted(d70, 1972);
  assert.ok(c.every((s, i) => !i || s.rank >= c[i - 1].rank));
  assert.equal(made(null, 1972).length, 0);
});
await test('a song without a year stands where its artist was recording, after those that have one', async () => {
  const d = {
    s: [
      ['a', 'A', 'X', ['x'], 1938],
      ['b', 'B', 'Y', ['y']],
      ['c', 'C', 'Z', ['z']],
    ],
    h: [
      [0, 1938, 20],
      [1, 0, 40, 1935, 1942],
      [2, 0, 60, 1944, 1949],
    ],
  };
  const ids = y => made(d, y).map(s => s.id);
  assert.deepEqual(ids(1938), ['a', 'b']);
  assert.deepEqual(ids(1948), ['c']);
  const L = made(await file('c/HU/1930.json'), 1938);
  assert.ok(L.length >= 12, 'Hungary 1938 has ' + L.length);
  assert.ok(L.some(s => !s.year) && L.every(s => !s.year || Math.abs(s.year - 1938) <= 2));
});
await test('every country with songs has files for the years it claims', async () => {
  const c = await file('core.json');
  let k = 0;
  for (const r of c.countries.filter((_, i) => i % 6 === 0))
    for (let y = 0; y < (r[6] || '').length; y += 10)
      if (/[1-9]/.test(r[6].slice(y, y + 10)) && [...r[6].slice(y, y + 10)].some(x => +x > 2)) {
        const f = await file(`c/${r[0]}/${1900 + y}.json`);
        assert.ok(f.s.length, r[0] + (1900 + y));
        k++;
      }
  assert.ok(k > 60);
});

await test('the plan and the release notes on the site do not name who hosts it', () => {
  for (const f of ['plan.json', 'notes.json']) {
    const t = readFileSync(`${ROOT}/dist/${f}`, 'utf8');
    JSON.parse(t);
    assert.doesNotMatch(t, /cloudflare|supabase|workers\.dev/i, f);
  }
  assert.ok(JSON.parse(readFileSync(`${ROOT}/dist/plan.json`, 'utf8')).sections.length >= 5);
});
const K = new Kitchen(file);
await K.core();
const cook = async given => {
  const o = K.plan({ text: '', ...given });
  return { o, ...(await K.cook(o)) };
};
await test('a life becomes chapters in order, the right length, two songs an artist at most', async () => {
  const r = await cook({
    born: 1973,
    legs: [
      { place: 'CA', from: 1973, to: 2005 },
      { place: 'Antofagasta', from: 2006, to: 2015 },
    ],
    length: 30,
  });
  assert.ok(r.picks.length >= 28 && r.picks.length <= 30, r.picks.length + ' songs');
  const c = {};
  for (const p of r.picks) c[p.s.aids[0] || p.s.artist] = (c[p.s.aids[0] || p.s.artist] || 0) + 1;
  assert.ok(Math.max(...Object.values(c)) <= 2, JSON.stringify(Object.entries(c).filter(x => x[1] > 2)));
  assert.equal(new Set(r.picks.map(p => p.s.id)).size, r.picks.length);
  const F = r.chapters.map(x => x.from);
  assert.deepEqual(
    F,
    [...F].sort((a, b) => a - b),
  );
  assert.ok(r.chapters.some(x => x.place === 'CL'));
});
await test('plain words are understood without a model', () => {
  const o = K.read('For my dad Fred, born 1973 in Vancouver, he worked in Antofagasta Chile');
  const p = K.plan({ text: 'For my dad Fred, born 1973 in Vancouver, he worked in Antofagasta Chile', ...o });
  assert.equal(p.born, 1973);
  assert.ok(p.legs.some(l => l.place === 'CA'));
  assert.ok(p.legs.some(l => l.place === 'CL'));
});
await test('a country without charts gets its neighbours and the world', async () => {
  const o = K.plan({ born: 1973, legs: [{ place: 'CL', from: 1998, to: 2003 }], length: 20 }),
    P = await K.widePool(o.legs[0], o, 20),
    L = K.shortlist(P, 30);
  assert.ok(
    L.some(x => !x.far) && L.some(x => x.far === 1) && L.some(x => x.far === 2),
    JSON.stringify([0, 1, 2].map(k => L.filter(x => (x.far || 0) === k).length)),
  );
  assert.ok(L.length === 30);
});
await test('what a country loves comes before what the world plays of it, and is said', async () => {
  const best = made(await file('c/SE/1980.json'), 1982, { near: 0, want: 6 }).map(s => s.title);
  assert.ok(best.includes('Sommartider'), best.join(' | '));
  const { o, picks } = await cook({ born: 1952, legs: [{ place: 'SE', from: 1952, to: 1984 }], length: 30 });
  assert.ok(picks.filter(p => p.why.startsWith('Loved in Sweden')).length >= 2, picks.map(p => p.why).join(' | '));
  /* a Swede grew up with Norwegian and Danish songs, and hardly with one in Finnish */
  const near = (await K.widePool(o.legs[0], o, 30)).filter(c => c.far === 1);
  assert.ok(
    near.some(c => c.s.cc === 'DK' || c.s.cc === 'NO') && !near.some(c => c.s.cc === 'FI' && c.s.own !== 2),
    near
      .filter(c => c.s.cc === 'FI')
      .map(c => c.s.title)
      .join(' | '),
  );
});
await test('coming home is called that', () => {
  const o = K.plan({
      born: 1973,
      legs: [
        { place: 'Vancouver', from: 1973, to: 1998 },
        { place: 'Antofagasta', from: 1998, to: 2003 },
        { place: 'Vancouver', from: 2003, to: 2026 },
      ],
    }),
    C = K.chapters(o).map(c => c.title);
  assert.ok(
    C.some(t => t.startsWith('Back in Vancouver')),
    C.join(' | '),
  );
  assert.equal(new Set(C).size, C.length);
});
await test('what a request does not want is not what it asks for', () => {
  const years = t => K.read(t).years,
    not = t => K.dislikes(t).not;
  assert.equal(years('A run, nothing from the eighties'), undefined);
  assert.deepEqual(not('A run, nothing from the eighties'), [[1980, 1989]]);
  assert.deepEqual(years('no 90s eurodance, more from the sixties'), [1960, 1969]);
  assert.deepEqual(K.read('less rap, more soul').genres, ['soul']);
  assert.deepEqual(K.dislikes('less rap, more soul').names, ['rap']);
  assert.deepEqual(K.read('Party music, nothing from America').legs, []);
  assert.deepEqual(K.read('Filipino music from the seventies').legs, [{ place: 'PH', from: 1970, to: 1979 }]);
  assert.deepEqual(K.read('a lullaby for someone in her seventies').years, undefined);
  assert.deepEqual(K.read('romantic songs for a date').genres, []);
  assert.deepEqual(K.read('soft rock and Motown for a long drive').genres, ['soft rock', 'motown']);
  assert.deepEqual(K.read('a string quartet').genres, []);
  assert.equal(K.read('Old hymns for my mom. She does not like modern pop.').years, undefined);
  assert.deepEqual(K.read('Modern jazz for a dinner, no old swing').years, [NOW - 10, NOW]);
  assert.deepEqual(K.read('More from Latin America'), {
    ...K.read('More from Latin America'),
    legs: [],
    genres: ['latin'],
  });
});
await test('a review says what it wants more of', () => {
  const w = t => wishes(K, t).map(x => [x.place, x.from, x.to, x.genres.join(' '), x.n]);
  assert.deepEqual(w('More Filipino love songs from the seventies please, and where are the Carpenters?'), [
    ['PH', 1970, 1979, '', 3],
  ]);
  assert.deepEqual(w('Two more songs from Chile'), [['CL', 0, 0, '', 2]]);
  assert.deepEqual(w('More highlife, less disco'), [['', 0, 0, 'highlife', 3]]);
  assert.deepEqual(w('More Ghanaian highlife please'), [['GH', 0, 0, 'highlife', 3]]);
  assert.deepEqual(w('Add French and Italian songs from the sixties'), [
    ['FR', 1960, 1969, '', 2],
    ['IT', 1960, 1969, '', 2],
  ]);
  assert.deepEqual(
    w('It needs more Cuban son and Brazilian samba').map(x => x.slice(0, 1) + '|' + x[3]),
    ['|cuban son', 'BR|samba'],
  );
  for (const t of [
    'no more ballads',
    "I don't want any more rap",
    'I want nothing from the eighties',
    'Nothing more from the eighties',
    'More songs like Hotel California',
  ])
    assert.deepEqual(w(t), [], t);
  assert.deepEqual(w('Nothing more from Brazil but more Cuban son'), [['', 0, 0, 'cuban son', 3]]);
  assert.deepEqual(w('Nothing more by ABBA, not enough drum and bass'), [['', 0, 0, 'drum and bass', 3]]);
  assert.deepEqual(K.dislikes('not enough drum and bass').names, []);
});
await test('a style is known by the names people use', () => {
  const g = t => K.styled(K.read(t).genres)?.genres || [];
  for (const [t, id] of [
    ['dnb for the gym', 'jungle'],
    ['Lo-fi beats to study to', 'lofihiphop'],
    ['kpop for my niece', 'kpop'],
    ['Boleros for my mother', 'bolero'],
    ['Bollywood dance hits', 'filmi'],
    ['Rockabilly for a garage sale', 'rocknroll'],
    ['Big band for my grandmother', 'swing'],
    ['Show tunes to sing along', 'musical'],
    ['Hair metal for karaoke', 'glammetal'],
  ])
    assert.equal(g(t)[0], id, t);
  for (const t of [
    'High energy songs for a run in March',
    'A house party for thirty people',
    'A drive through the country at night',
    'Songs from many countries for a dinner',
    'Something to rock my baby to sleep',
    'Good for the soul',
    'Music to chill out to',
    'Love songs for a first date',
    'Songs with a good bassline',
  ])
    assert.deepEqual(g(t), [], t);
  /* and by a longer phrase, which is how the model names it */
  assert.deepEqual(K.styled(['OPM love songs', '70s soft rock']).genres, ['opm', 'softrock']);
  assert.equal(K.styled(['love songs']), null);
  assert.equal(K.read('Oldies for a road trip').years[1], 1972);
});
await test('an occasion shapes a list of the styles that were named', () => {
  const p = t => (K.read(t).sections || []).map(s => [s.title, s.genres.join('+'), s.energy[0] < s.energy[1]]);
  assert.deepEqual(p('Oldies for a road trip'), [['On the road', 'oldies', true]]);
  assert.deepEqual(p('Lo-fi beats to study to'), [['Quiet', 'lo fi beats', false]]);
  assert.deepEqual(p('Jazz dinner that turns into disco dancing'), [
    ['At the table', 'jazz', true],
    ['Dancing', 'disco', true],
  ]);
  assert.deepEqual(
    p('Heavy metal for the gym, then ambient to come down and sleep').map(x => x[1]),
    ['heavy metal', 'ambient'],
  );
  /* "Italian songs for a dinner" is an occasion too, and says where every song comes from; a place with its years is a place */
  assert.deepEqual(K.read('Italian songs for a dinner').only, ['IT']);
  assert.deepEqual(K.read('French songs of the sixties for a rainy Sunday').years, [1960, 1969]);
  assert.equal(K.read('Songs from Lagos in 1972 for a party').only, undefined);
  assert.equal(K.read('For my dad from Chile, for a dinner').only, undefined);
  /* no occasion, or one that is in the name of the style: the years give the order */
  for (const t of ['Big band for my grandmother', 'dance pop', 'I love jazz and soul']) assert.deepEqual(p(t), [], t);
});
await test('no request is left with an empty page when there is no model', async () => {
  for (const [text, first] of [
    ['Something for a long flight', 'On the way'],
    ['Music for cleaning the house', 'Hands busy'],
    ['What should I play while painting the fence', 'Hands busy'],
    ['Acoustic guitar for a campfire', 'By the fire'],
    ['Songs that make me feel like a movie star', 'Epic'],
    ['Songs for my cat', 'For a pet'],
    ['A rainy Sunday morning with coffee and a book. Nothing sad.', 'Slow morning'],
    ['Funny songs', 'Funny songs'],
    ['Choir music for a cold church', 'Choir music'],
    ['Songs with whistling', 'For anybody'],
    ['Songs under three minutes', 'For anybody'],
  ]) {
    const o = await planned({ meter: { shut: true } }, K, text);
    assert.equal(o.sections[0]?.title, first, text);
    assert.equal(!!o.lost, first === 'For anybody', text + ': whether it was understood');
    assert.ok((await K.sectionPool(o.sections[0], o, [])).length > 40, text + ': songs to choose from');
  }
  /* what is close to the songs somebody loves comes before what is for anybody, and a life that was set by hand needs no words */
  const near = await planned({ meter: { shut: true } }, K, 'Songs with whistling', {
      likes: { genres: ['fado'], artists: [] },
    }),
    life = await planned({ meter: { shut: true } }, K, 'A life in songs.', {
      born: 1950,
      legs: [{ place: 'Peru', from: 1950, to: 1975 }],
    });
  assert.equal(near.sections[0].title, 'Close to what you love');
  assert.ok(life.legs.length === 1 && !life.sections.length && !life.lost);
  /* what is understood is not lost, whichever way it is said */
  for (const text of [
    'Lagos in 1972',
    'Music like Radiohead',
    'Songs in Spanish',
    'Saxophone',
    'Songs about rain',
    'For my dad, born 1950 in Lima',
  ])
    assert.ok(!K.read(text).lost, text);
});
await test('what goes on after a song is like it, and by many', async () => {
  const art = async id => (await K.file('a/' + bucket(id) + '.json'))?.[id];
  for (const [genre, title, singer] of [
    ['softrock', 'Dreams', 'Fleetwood Mac'],
    ['bossa', 'Chega de Saudade', 'João Gilberto'],
    ['afrobeat', 'Zombie', 'Fela Kuti'],
  ]) {
    const seed = (await K.file(`g/${genre}.json`)).s
        .map(song)
        .find(s => s.title === title && s.artist.startsWith(singer)),
      A = await art(seed.aids[0]),
      near = A.be.map(b => b[0]),
      C = [A, ...(await Promise.all(near.map(art)))].map((x, i) =>
        (x?.s || []).map(song).filter(s => s.aids[0] === (i ? near[i - 1] : seed.aids[0])),
      ),
      L = onwards(seed, C, [], { n: 20, chance: () => 0.5 }),
      who = [seed, ...L].map(s => s.aids[0]);
    assert.equal(L.length, 20);
    assert.ok(
      new Set(who).size > 7 && who.every((x, i) => !who.slice(i + 1, i + 4).includes(x)),
      title + ': one after the other',
    );
    assert.ok(L.filter(s => s.genres.includes(genre)).length > 9, title + ': its style');
    assert.ok(L.filter(s => Math.abs(s.year - seed.year) < 16).length > 14, title + ': its years');
    assert.ok(!L.some(s => fold(s.title) === fold(title)), title + ': not itself again');
  }
  /* a list goes on from three of its last songs, the loved one first, and nobody comes twice among four */
  const at = (id, aid, pop) => ({ id, title: id, artist: aid, aids: [aid], pop, genres: [], tags: [] }),
    L = [
      at('a1', 'a', 90),
      ...Array.from({ length: 9 }, (_, i) => at('b' + i, 'b' + (i % 5), 40 + i)),
      at('z', 'z', 5),
    ];
  assert.deepEqual(
    basis(L, s => s.id === 'z').map(s => s.id),
    ['z', 'b8', 'b7'],
  );
  const W = weave(
    [
      [at('1', 'x', 1), at('2', 'x', 1), at('3', 'y', 1)],
      [at('4', 'w', 1), at('1', 'x', 1), at('5', 'v', 1)],
    ],
    9,
    [at('0', 'w', 1)],
  );
  assert.deepEqual(
    W.map(s => s.id),
    ['1', '3', '5', '4', '2'],
  );
  /* what cannot be heard here is left out, and what was there already */
  const s = { id: 'a', title: 'A', artist: 'X', aids: ['x'], year: 1980, genres: ['pop'], tags: [], pop: 50, feel: 0 },
    M = [1, 2, 3, 4].map(i => ({ ...s, id: 's' + i, title: 'T' + i, aids: ['y' + i] }));
  assert.deepEqual(
    onwards(s, [[], M], [], { not: ['s1'], can: x => (x.id === 's2' ? null : 0) })
      .map(x => x.id)
      .sort(),
    ['s3', 's4'],
  );
});
await test('kinds of songs that are asked for by name, and songs by women', async () => {
  for (const [text, kind, says] of [
    ['One-hit wonders of the eighties', 'onehit', s => s.year >= 1980 && s.year < 1990],
    ['Eurovision songs from Sweden', 'eurovision', s => s.cc === 'SE'],
    ['Eurovision winners', 'winners', () => true],
    ['Duets for a dinner', 'duets', () => true],
    ['Number one hits from 1965 to 1969', 'ones', s => s.year >= 1964 && s.year <= 1970],
    ['James Bond themes', 'bond', () => true],
    ['Italian duets for a dinner', 'duets', s => s.cc === 'IT'],
    ['Duets from Bollywood', 'duets', s => s.genres.includes('filmi')],
    ['Girl groups of the sixties', 'girls', s => s.she && s.year < 1970],
    ['K-pop girl groups', 'girls', s => s.she && s.genres.includes('kpop')],
    ['Songs by women', 'women', s => s.she],
  ]) {
    const o = await planned({ meter: { shut: true } }, K, text),
      top = K.offer((await K.subjectPool(o, [], [])).pool, 12, { used: new Set(), artists: new Map(), cap: 2 });
    assert.equal(o.subject, TYPES[kind].toLowerCase(), text);
    assert.ok(top.length === 12 && top.every(x => says(x.s)), text + ': ' + top.map(x => x.s.title));
  }
  for (const text of [
    'Songs no one knows',
    'For my number one fan',
    'Songs for my father, after his death',
    'A night with the girls',
  ])
    assert.ok(!K.read(text).type, text);
  for (const text of ['Jazz by women', 'Female singers from Mali', 'Songs by female rappers']) {
    const o = await planned({ meter: { shut: true } }, K, text),
      P = (await K.cook({ ...o, length: 14 })).picks;
    assert.ok(P.length > 9 && P.every(x => x.s.she), text + ': ' + P.map(x => x.s.artist));
  }
});
await test('a request for the concert hall hears what is played', async () => {
  const best = async text => {
    const o = K.plan({ ...K.read(text), text });
    o.length = 16;
    const [s] = o.sections;
    return K.offer(await K.sectionPool(s, o, []), 16, {
      used: new Set(),
      artists: new Map(),
      cap: 2,
      energy: s.energy,
    });
  };
  const said = L => L.map(x => x.s.title).join(' | ');
  const piano = await best('Peaceful piano for studying');
  assert.ok(!/symphon|quartet|requiem|violin concerto|\bAct\b/i.test(said(piano)), said(piano));
  const four = await best('Symphonies for a stormy night');
  assert.ok(
    four.filter(x => /symphon|orchest|suite|overture|philharm/i.test(x.s.title + x.s.artist)).length > 10,
    said(four),
  );
});
await test('a country has as large a part in a list as in what the list is made from', async () => {
  const make = async (text, open) => {
    const o = K.plan(K.read(text));
    o.length = 20;
    const [s] = o.sections;
    return K.offer(await K.sectionPool(s, o, []), 20, { used: new Set(), artists: new Map(), cap: 2, fair: !open });
  };
  const us = L => L.filter(x => x.s.cc === 'US').length;
  assert.ok(us(await make('Sad country songs')) > 13, 'country songs are mostly American');
  assert.ok(us(await make('Friends over for dinner', true)) < 9, 'a dinner is not');
  assert.ok(
    (await make('Brazilian music for a dance party')).every(x => x.s.cc === 'BR' && dances(x.s)),
    'and Brazilian music is from Brazil, and people dance to it',
  );
});
await test('a review calls somebody by name', () => {
  const c = t => called(K, t);
  assert.deepEqual(c('More Filipino love songs please, and where are the Carpenters?'), ['the Carpenters']);
  assert.deepEqual(c('more Fela Kuti and less disco'), ['Fela Kuti']);
  assert.deepEqual(c('Add Bella Ciao'), ['Bella Ciao']);
  assert.deepEqual(c('Not enough ABBA'), ['ABBA']);
  for (const t of [
    'No more ABBA',
    'Nothing more by ABBA',
    'Some Beatles songs are not for her',
    'I love the songs by ABBA',
    'More from Brazil',
    'more Motown',
    'more Latin American music',
    'More upbeat. Thanks',
  ])
    assert.deepEqual(c(t), [], t);
});
await test('taste and family are read without a model', () => {
  const b = K.read('For my dad, born 1973 in Vancouver to Swedish parents. He loves Clapton, Tiësto and Maná.');
  assert.deepEqual(b.artists, ['Clapton', 'Tiësto', 'Maná']);
  assert.equal(b.roots[0]?.place, 'SE');
  assert.deepEqual(K.read('Born in 1955 in Manila. She loves ABBA, the Carpenters and 50 Cent.').artists, [
    'ABBA',
    'the Carpenters',
    '50 Cent',
  ]);
});
await test('a list for 1965 has nothing newer than 1965', async () => {
  for (const mix of ['home', 'both']) {
    const r = await cook({ legs: [{ place: 'Manila', from: 1965, to: 1965 }], length: 14, mix });
    assert.ok(r.picks.length === 14, r.picks.length + ' songs');
    assert.ok(
      r.picks.every(p => (p.s.year || 0) <= 1965 && p.y <= 1965),
      r.picks.map(p => p.s.title + ' ' + p.s.year).join(' | '),
    );
  }
});
await test('someone who moved as an adult still hears home', async () => {
  const o = K.plan({
      born: 1960,
      legs: [
        { place: 'HK', from: 1960, to: 1995 },
        { place: 'Vancouver', from: 1995, to: 2010 },
      ],
      length: 20,
    }),
    l = o.legs[1];
  assert.equal(K.homeOf(l, o), 'HK');
  const L = K.shortlist(await K.widePool(l, o, 6), 30);
  assert.ok(L.filter(x => x.far === 3).length >= 6);
  const c = K.plan({
    born: 1990,
    legs: [
      { place: 'HK', from: 1990, to: 1995 },
      { place: 'CA', from: 1995, to: 2010 },
    ],
  });
  assert.equal(K.homeOf(c.legs[1], c), '');
});
await test('a place no one knows gives nothing, not a crash', async () => {
  const r = await cook({ legs: [{ place: 'Nowhereland', from: 1980, to: 1990 }] });
  assert.equal(r.picks.length, 0);
});
await test('old years still give songs', async () => {
  const r = await cook({ legs: [{ place: 'US', from: 1925, to: 1932 }], length: 12 });
  assert.ok(r.picks.length >= 10, r.picks.length + ' songs');
});
await test('the model stops before the allowance does', () => {
  let b = tally(null, 100, 600);
  assert.equal(b.sum, 600);
  b = tally(b.L, 100, -350); // what a list did not use goes back
  assert.deepEqual(b.L, [[100, 250]]);
  b = tally(b.L, 110, 2000);
  assert.equal(b.sum, 2250);
  assert.ok(fits(b.sum, 250, 2500) && !fits(b.sum, 251, 2500) && !fits(0, 1));
  assert.equal(tally(b.L, 124).sum, 2250);
  assert.equal(tally(b.L, 125).sum, 2000);
  assert.equal(tally(b.L, 140).sum, 0);
});
await test('a pasted playlist is read, however it was written', () => {
  const one = (t, title, artist) => assert.deepEqual(readList(t)[0], { title, artist }, t);
  one('Eric Clapton - Layla', 'Layla', 'Eric Clapton');
  one('12. Maná – Rayando el sol  4:10', 'Rayando el sol', 'Maná');
  one('Waka Waka by Shakira', 'Waka Waka', 'Shakira');
  one('99 Luftballons - Nena', 'Nena', '99 Luftballons');
  one('22 - Taylor Swift', 'Taylor Swift', '22');
  one('Layla\tEric Clapton\tLayla and Other Songs', 'Layla', 'Eric Clapton');
  one('- 平凡之路 — 朴树', '朴树', '平凡之路');
  const c = readList(
    '"Track URI","Track Name","Album Name","Artist Name(s)"\n"x","Don\'t Stop, Baby","A","Queen;Someone"\n"y","Two ""2""","B","Prince"',
  );
  assert.deepEqual(c, [
    { title: "Don't Stop, Baby", artist: 'Queen' },
    { title: 'Two "2"', artist: 'Prince' },
  ]);
  assert.equal(readList('https://open.spotify.com/track/abc\nhttps://open.spotify.com/track/def').length, 0);
});
await test('taste leans the choice, and songs already offered stay out', async () => {
  const q = { born: 1973, legs: [{ place: 'GB', from: 1973, to: 2003 }], length: 30 },
    a = await cook(q),
    count = new Map();
  for (const p of a.picks) for (const x of p.s.genres) count.set(x, (count.get(x) || 0) + 1);
  let up = 0;
  for (const [some, was] of [...count].filter(x => x[1] > 1 && x[1] < 6).slice(0, 5))
    up +=
      (await cook({ ...q, likes: { artists: [], genres: [some] } })).picks.filter(p => p.s.genres.includes(some))
        .length - was;
  assert.ok(up >= 4, 'only ' + up + ' more songs in the genres loved');
  const c = await cook({ ...q, skip: a.picks.map(p => p.s.id) }),
    had = new Set(a.picks.map(p => p.s.id));
  assert.ok(c.picks.length >= 28 && c.picks.every(p => !had.has(p.s.id)));
});
await test('the game: every question has one right answer among others that differ', async () => {
  const Q = await import('../src/shared/quiz.js'),
    F = await file('guess.json'),
    C = await K.core(),
    L = [...F.known, ...F.world],
    chance = Q.dice('a word');
  assert.ok(F.known.length > 900 && F.world.length > 250, `${F.known.length} and ${F.world.length}`);
  for (const s of L) assert.ok(Q.fits(s), s[1]);
  assert.ok(new Set(F.world.map(s => s[11])).size > 50);
  for (const s of L.filter((_, i) => i % 7 === 0))
    for (const kind of ['when', 'where', 'who', 'what', 'whose']) {
      const q = Q.question({ s, for: 'p1' }, kind, { pool: L, people: ['p1', 'p2', 'p3'], C, chance });
      if (kind === 'when') {
        assert.equal(q.right, s[4]);
        assert.equal(Q.points(q, s[4]), 100);
        assert.ok(Q.points(q, s[4] - 2) > Q.points(q, s[4] + 5));
        assert.equal(Q.points(q, undefined), 0);
        continue;
      }
      assert.equal(new Set(q.opts).size, kind === 'whose' ? 3 : 4, `${kind} ${s[1]}: ${q.opts}`);
      const own = { where: s[11], who: Q.singer(s), what: Q.spoken(s[1]), whose: 'p1' }[kind];
      assert.equal(q.opts[q.right], own);
      assert.equal(Q.points(q, q.right), 100);
      assert.equal(Q.points(q, (q.right + 1) % q.opts.length), 0);
    }
  /* the same word gives the same songs, another one others, and nobody sings twice */
  const list = w =>
    Q.draw(
      F.known.map(s => ({ s })),
      12,
      { chance: Q.dice(w) },
    ).map(x => x.s[0]);
  assert.deepEqual(list('2026-12-25'), list('2026-12-25'));
  assert.notDeepEqual(list('2026-12-25'), list('2026-12-26'));
  const A = Q.draw(
    F.known.map(s => ({ s })),
    40,
    { chance },
  );
  assert.equal(new Set(A.map(x => x.s[3][0])).size, 40);
  assert.ok(new Set(A.map(x => (x.s[4] / 10) | 0)).size > 5);
});
await test('the game: what is told of a song is a sentence', async () => {
  const Q = await import('../src/shared/quiz.js'),
    C = await K.core();
  const s = ['x', 'Fernando', 'ABBA', ['a'], 1976, ['europop'], '', '', 0, 'v', 80, 'SE', 4];
  const T = Q.tells(
    s,
    {
      rec: {
        in: [
          ['GB', 1976, 1, 1, 4],
          ['AU', 1976, 1, 1, 14],
          ['DE', 1976, 1, 1, 7],
          ['MX', 1976, 1, 1, 3],
        ],
        kept: [40, 116],
        w: {
          by: [
            ['Benny Andersson', 90],
            ['Stig Anderson', 30],
          ],
          at: [['MX', '']],
        },
      },
      by: { name: 'ABBA', city: 'Stockholm' },
      hook: 'In April 1974 four Swedes in satin won a song contest in Brighton with a song about Napoleon. More.',
      style: 'Europop',
      C,
    },
    9,
  );
  assert.equal(T[0], 'Number one in the United Kingdom, Australia, Germany and elsewhere.');
  assert.ok(T.includes('ABBA are from Stockholm.') && T.includes('It is about Mexico.'), T.join(' '));
  assert.ok(T.at(-1).startsWith('The style is Europop. In April 1974'), T.at(-1));
  for (const t of T) assert.match(t, /^[\p{Lu}\d].*\.$/u);
  assert.deepEqual(Q.tells(s, { C }), []);
});
await test('the game: a sentence out of the singer’s story', async () => {
  const { saying } = await import('../src/shared/quiz.js'),
    by = (name, t) => ({ name, st: [t, name] });
  const his = by(
    'Miles Davis',
    'A dentist’s son from near St. Louis, he left the music school in New York. He changed jazz.',
  );
  assert.equal(saying(his), 'A dentist’s son from near St. Louis, he left the music school in New York.');
  const hers = by('Celia Cruz', 'She sang guarachas for fifteen years with one band. More.');
  assert.equal(saying(hers), 'Celia Cruz sang guarachas for fifteen years with one band.');
  assert.equal(saying(hers, true), 'She sang guarachas for fifteen years with one band.');
  /* nothing of death at a party, and no second sentence that hangs on the first */
  assert.equal(
    saying(by('X', 'His brother was murdered on the way to the studio. That is why he never sang again after it.')),
    '',
  );
  assert.equal(saying(null), '');
  const S = Object.values(JSON.parse(readFileSync(new URL('../data/artist_stories.json', import.meta.url), 'utf8'))),
    said = S.map(x => saying({ name: x.src[0], st: [x.t] })).filter(Boolean);
  assert.ok(said.length > S.length * 0.8, said.length);
  for (const t of said) assert.ok(/^"?[\p{Lu}\d]/u.test(t) && /[.!?]$/.test(t) && t.length < 215, t);
});
await test('the pass for Apple Music: signed with the key, for our own addresses, and good for less than half a year', async () => {
  const { pass } = await import('../tools/apple_pass.mjs'),
    { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' }),
    p8 = privateKey.export({ type: 'pkcs8', format: 'pem' });
  for (const key of [p8, p8.replaceAll('\n', '\\n'), p8.replaceAll('\n', ' ')]) {
    const { token, till } = pass({ APPLE_KEY: key, APPLE_KEY_ID: 'ABC123DEFG', APPLE_TEAM: 'DEF123GHIJ' }, 1.8e9),
      [h, b, s] = token.split('.'),
      read = x => JSON.parse(Buffer.from(x, 'base64url'));
    assert.deepEqual(read(h), { alg: 'ES256', kid: 'ABC123DEFG', typ: 'JWT' });
    assert.equal(read(b).iss, 'DEF123GHIJ');
    assert.ok(till - 1.8e9 < 15777000 && read(b).exp === till && read(b).origin.every(o => o.startsWith('https://')));
    const sig = { key: publicKey, dsaEncoding: 'ieee-p1363' };
    assert.ok(verify('sha256', Buffer.from(`${h}.${b}`), sig, Buffer.from(s, 'base64url')));
  }
});
await test('the round by ear: songs that differ, from every stage of a life', async () => {
  const E = await import('../src/shared/ear.js'),
    C = await K.core(),
    o = K.plan({
      kind: 'life',
      born: 1945,
      legs: [
        { place: 'CL', from: 1945, to: 1973 },
        { place: 'SE', from: 1973, to: 2020 },
      ],
      length: 40,
      taste: 'known',
    }),
    S = E.stages(K, o);
  assert.ok(S.length >= 4 && S.length <= 7, S.length);
  assert.ok(S[0].from >= 1949 && S.at(-1).to === 2020);
  for (const c of S.slice(0, 4)) {
    const L = E.ask(K, await K.widePool(c, o, 12), E.EACH);
    assert.equal(L.length, E.EACH);
    assert.equal(new Set(L.map(x => x.s.artist)).size, E.EACH);
    assert.ok(new Set(L.map(x => x.s.tags[0])).size >= 6, L.map(x => x.s.tags[0]).join());
  }
});
await test('those whom people put into the same lists are alike, the nearest the most', async () => {
  const { alike, lean } = await import('../src/shared/ear.js'),
    C = await K.core(),
    by = (a, g, be) => ({ tags: [g], genres: [g], cc: 'CL', feel: 0, aids: [a], be }),
    loved = by('a1', 'nuevacancion', ['a2', 'a3', 'a4']),
    [near, further, stranger] = ['a2', 'a4', 'a9'].map(a => by(a, 'cumbia'));
  assert.ok(alike(loved, near, C) > alike(loved, further, C) && alike(loved, further, C) > alike(loved, stranger, C));
  assert.equal(alike(loved, near, C), alike(near, loved, C));
  const ear = { yes: [{ ...loved, y: 1970 }], no: [] };
  assert.ok(lean(ear, near, 1970, C) > lean(ear, stranger, 1970, C) + 8);
});
await test('what was theirs leans the list, the nearer in life the more', async () => {
  const E = await import('../src/shared/ear.js'),
    C = await K.core(),
    leg = { place: 'CL', from: 1964, to: 1973 },
    o = K.plan({ kind: 'life', born: 1945, legs: [leg], length: 40 }),
    is = g => x => x.s.genres.some(t => C.gen[t]?.family === g || t === g),
    A = await K.widePool(leg, o, 12),
    folk = A.filter(is('nuevacancion')).slice(0, 3),
    beat = A.filter(x => ['GB', 'US'].includes(x.s.cc)).slice(0, 3),
    pack = x => ({ ...x.s, y: x.y });
  assert.ok(folk.length === 3 && beat.length === 3);
  const n = L => L.slice(0, 40).filter(is('nuevacancion')).length,
    abroad = L => L.slice(0, 40).filter(x => ['GB', 'US'].includes(x.s.cc)).length,
    B = await K.widePool(leg, { ...o, ear: { yes: folk.map(pack), no: beat.map(pack) } }, 12),
    D = await K.widePool(leg, { ...o, ear: { yes: beat.map(pack), no: folk.map(pack) } }, 12);
  assert.ok(n(B) > n(A) && n(A) > n(D), `${n(B)}, ${n(A)}, ${n(D)}`);
  assert.ok(abroad(D) > abroad(A) && abroad(A) > abroad(B), `${abroad(D)}, ${abroad(A)}, ${abroad(B)}`);
  const s = folk[0].s,
    ear = { yes: [pack(folk[1])], no: [] };
  assert.ok(E.lean(ear, s, folk[1].y, C) > E.lean(ear, s, folk[1].y + 40, C));
  assert.equal(E.lean({ yes: [], no: [] }, s, 1970, C), 0);
});
await test('listening histories: what each service writes is read', async () => {
  const { Plays, readerOf } = await import('../src/shared/plays.js'),
    P = new Plays();
  assert.ok(
    P.read(
      'my/Streaming_History_Audio_2015-2016_0.json',
      JSON.stringify([
        {
          ts: '2015-03-01T10:00:00Z',
          ms_played: 200000,
          master_metadata_track_name: 'Karma Police',
          master_metadata_album_artist_name: 'Radiohead',
        },
        {
          ts: '2015-03-02T10:00:00Z',
          ms_played: 200000,
          master_metadata_track_name: 'Karma Police',
          master_metadata_album_artist_name: 'Radiohead',
        },
        {
          ts: '2015-03-01T10:04:00Z',
          ms_played: 2000,
          master_metadata_track_name: 'Skipped',
          master_metadata_album_artist_name: 'X',
        },
        { ts: '2016-03-01T10:04:00Z', ms_played: 222000, master_metadata_track_name: null, episode_name: 'A podcast' },
      ]),
    ),
  );
  assert.ok(
    P.read(
      'StreamingHistory_music_0.json',
      '[{"endTime":"2023-01-05 12:34","artistName":"Drake","trackName":"One Dance","msPlayed":100000}]',
    ),
  );
  assert.ok(
    P.read(
      'Apple Music Activity/Apple Music - Play History Daily Tracks.csv',
      '\ufeffCountry,Date Played,Play Duration Milliseconds,Play Count,Track Description\r\nCanada,20190504,400000,2,"Simon & Garfunkel - Mrs. Robinson - From ""The Graduate"""\r\nCanada,20190505,1000,0,Nobody - Skipped\r\n',
    ),
  );
  assert.ok(
    P.read(
      'history/watch-history.json',
      '[{"header":"YouTube Music","title":"Watched Gracias a la vida","subtitles":[{"name":"Mercedes Sosa - Topic"}],"time":"2020-02-02T01:02:03Z"},{"header":"YouTube","title":"Watched a cat","subtitles":[{"name":"Cats"}],"time":"2020-02-02T01:02:03Z"}]',
    ),
  );
  assert.ok(
    P.read(
      'listens/2012/3.jsonl',
      '{"listened_at":1331000000,"track_metadata":{"artist_name":"Beyond","track_name":"光輝歲月"}}\n',
    ),
  );
  assert.ok(P.read('scrobbles.csv', 'Muse,The Resistance,Uprising,"01 Feb 2011 10:00"\n'));
  assert.equal(readerOf('MyData/Payments.json'), undefined);
  assert.equal(readerOf('Apple Music Play Activity.csv'), undefined); // it does not say who sings
  const S = P.sum();
  assert.deepEqual(S.years[2015], { n: 2, top: [['Radiohead', 'Karma Police', 2]] });
  assert.deepEqual(S.years[2019].top, [['Simon & Garfunkel', 'Mrs. Robinson - From "The Graduate"', 2]]);
  assert.deepEqual(Object.keys(S.years), ['2011', '2012', '2015', '2019', '2020', '2023']);
  assert.equal(S.from.length, 5);
});
await test('the Spotify text keeps order and count, and splits when it is long', async () => {
  const r = await cook({ legs: [{ place: 'GB', from: 1977, to: 1999 }], length: 60 }),
    doc = {
      title: 'T',
      chapters: r.chapters,
      songs: r.picks.map(p => ({ id: p.s.id, ch: p.ch, s: [p.s.id, p.s.title, p.s.artist, [], p.s.year] })),
      marks: {},
    };
  const P = exportText(doc, 'spotify', 1000);
  assert.ok(P.length > 1);
  assert.ok(
    P.every(x => x.length <= 1000),
    P.map(x => x.length).join(),
  );
  const all = P.join(' '),
    at = doc.songs.map(s => all.indexOf(s.s[1]));
  assert.ok(at.every(i => i >= 0));
  const csv = exportText(doc, 'csv')[0].trim().split('\n');
  assert.equal(csv.length, doc.songs.length + 1);
  const lines = exportText(doc, 'lines')[0].split('\n');
  assert.equal(lines.length, doc.songs.length);
  assert.ok(lines.every(l => / - /.test(l)));
});
await test('a title says which recording it is, and the text to take elsewhere keeps that', () => {
  const v = t => version(t).join(' ');
  assert.equal(v('Goldberg Variations: Aria (1981 Version)'), '1981');
  assert.equal(v('Layla - Acoustic; Live at MTV Unplugged'), 'acoustic live mtv unplugged');
  assert.equal(v('Shake It Off (Taylor’s Version)'), 'taylors');
  for (const t of [
    'Hotel California - 2013 Remaster',
    'Rain (Remastered Version)',
    'One More Time (Radio Edit)',
    'Dreams (Album Version)',
    'Here Comes the Sun - 2019 Mix',
    'Under Pressure (1981)',
    'Without You (I Can’t Live)',
    'Live and Let Die',
  ])
    assert.equal(v(t), '', t);
  assert.deepEqual(forms('Yesterday (Demo)'), ['yesterday demo', 'yesterday']); // or every demo of theirs had the same name
  const s = (id, t, a) => ({ id, ch: 'c1', s: [id, t, a, [], 1981] }),
    d = {
      title: 'T',
      chapters: [{ id: 'c1', title: 'One' }],
      marks: {},
      songs: [
        s('a', 'Goldberg Variations: Aria (1981 Version)', 'Glenn Gould'),
        s('b', 'Rain (Remastered 2009)', 'The Beatles'),
        s('c', 'Fix You - Live', 'Coldplay'),
      ],
    };
  assert.equal(
    exportText(d, 'lines')[0],
    'Glenn Gould - Goldberg Variations: Aria (1981 Version)\nThe Beatles - Rain\nColdplay - Fix You - Live',
  );
  assert.match(exportText(d, 'spotify')[0], /except where a title names its version/);
  d.songs = [d.songs[1]];
  assert.doesNotMatch(exportText(d, 'spotify')[0], /except where/);
});
await test('what someone is doing counts for more than the hour or the mood, unless one turns into the other', async () => {
  const S = t => K.read(t).sections.map(x => x.title);
  assert.deepEqual(S('A run in the morning, 45 minutes, upbeat'), ['Workout']);
  assert.deepEqual(S('Songs for the drive home on a sunny evening'), ['On the road', 'Summer']);
  assert.deepEqual(S('A slow Sunday morning that turns into dancing'), ['Slow morning', 'Dancing']);
  assert.deepEqual(S('Something upbeat'), ['Good mood']);
});
await test('a country that shares neither a language nor a radio with another has no neighbours in a list', async () => {
  assert.equal(K.C.group.PH, undefined);
  assert.equal(K.C.group.CL, K.C.group.MX);
  assert.notEqual(K.C.group.NG, K.C.group.ZA);
});
await test('a mood, an occasion or a subject is a plan with sections and no life', async () => {
  const o = K.plan({ ...K.read('A rainy Sunday with coffee'), text: 'A rainy Sunday with coffee' });
  assert.equal(o.legs.length, 0);
  assert.equal(o.sections.length, 1);
  assert.ok((await K.sectionPool(o.sections[0], o, [])).length > 100);
  const m = K.plan({
    kind: 'theme',
    text: 'Soul, from the 1970s on',
    years: [1970, 2026],
    sections: [
      { title: 'first', share: 1, genres: ['soul'], songs: ['Ann Peebles - I Can’t Stand the Rain (1973)'] },
      { title: 'Nothing' },
    ],
  });
  assert.equal(m.sections.length, 1);
  assert.equal(m.sections[0].title, 'First');
  assert.deepEqual(m.sections[0].years, [1970, 2026]);
  assert.deepEqual(m.sections[0].songs, ['Ann Peebles - I Can’t Stand the Rain']);
  const L = K.offer(await K.sectionPool(o.sections[0], o, []), 30),
    lands = new Set(L.map(p => p.s.cc));
  assert.ok(L.length === 30 && lands.size >= 6, [...lands].join());
  assert.equal(
    K.plan({ kind: 'life', born: 1973, text: 'x', sections: [{ title: 'a', genres: ['soul'] }] }).sections.length,
    0,
  );
});
await test('a list about a subject holds to it, and goes back in years when there are few', async () => {
  const text = 'New Christmas songs, nothing I have heard a thousand times',
    x = K.plan({ ...K.read(text), text, years: [2016, 2026] });
  assert.equal(x.subject, 'Christmas');
  assert.equal(x.taste, 'deep');
  const { pool, from } = await K.subjectPool(x, [], []);
  assert.ok(pool.length >= 60, pool.length + ' Christmas songs');
  assert.ok(pool.every(p => p.s.tags.includes('~holiday')));
  assert.ok(pool.slice(0, 20).filter(p => p.y >= 2010).length >= 15, 'the newest first, back to ' + from);
  const o = K.plan({ ...K.read('Songs about trains'), text: 'Songs about trains' });
  assert.equal(K.read('Songs about rain for a grey Sunday').subject, 'rain');
  assert.equal(K.read('songs about long roads and trucks').subject, 'long roads');
  assert.equal(o.subject, 'trains');
  assert.ok(o.words.includes('train'));
});
await test('songs in a language and songs about something are found without a model', async () => {
  assert.deepEqual(tongueOf('songs in French'), ['fr', 'french']);
  assert.deepEqual(tongueOf('Swedish-language pop'), ['sv', 'swedish']);
  assert.deepEqual(tongueOf('Some songs in French for a dinner'), ['fr', 'french']);
  for (const [t, part] of [
    ['Songs about the sea for a ferry ride. Quiet ones, some in Norwegian.', 0.3],
    ['Quiet songs for the evening with a few songs in Welsh', 0.2],
    ['Soul for a road trip, half of it in Spanish', 0.5],
    ['Party music, mostly in Spanish', 0.75],
    ['Pop in Spanish and English for a kitchen', 0.5],
    ['Love songs in English and in Arabic', 0.5],
  ])
    assert.equal(tongueOf(t)?.[2], part, t);
  for (const t of ['a dinner in Italian restaurants', 'nothing in German please', 'my mother speaks Swedish'])
    assert.equal(tongueOf(t), null, t);
  const ask = async text => {
      const o = K.plan({ ...K.read(text), text, length: 20 });
      return {
        o,
        L: (o.subject ? (await K.subjectPool(o, [], [])).pool : await K.sectionPool(o.sections[0], o, [])).map(
          x => x.s,
        ),
      };
    },
    es = await ask('Songs in Spanish for a party');
  assert.deepEqual(es.o.only, [], 'not only from Spain');
  assert.ok(new Set(es.L.slice(0, 40).map(s => s.cc)).size > 5);
  const trains = await ask('Songs about trains'),
    names = trains.L.slice(0, 40).map(s => s.title);
  assert.ok(names.includes('Midnight Train to Georgia') && names.includes('Folsom Prison Blues'), names.join());
  const place = await ask('Songs about New York');
  assert.equal(place.o.subject, 'New York');
  assert.ok(place.L.length > 20 && !place.o.legs.length);
  const alone = await ask('songs about being lonely');
  assert.ok(alone.L.slice(0, 30).some(s => !/lone/i.test(s.title)) && alone.L.length > 40);
  /* a country's own language comes before its hits in English */
  const fr = (await ask('French songs for a dinner')).L.slice(0, 30);
  assert.ok(fr.filter(s => s.own === 2).length < 3, fr.map(s => s.title).join());
});
await test('the energy and the tempo of a song are one number, and an estimate is called one', () => {
  assert.deepEqual(feel(67118), { e: 6.7, bpm: 118, plays: false, sure: true, key: -1 });
  assert.deepEqual(feel(109085), { e: 0.9, bpm: 85, plays: true, sure: true, key: -1 });
  assert.deepEqual(feel(22167118), { e: 6.7, bpm: 118, plays: true, sure: true, key: 21 });
  assert.equal(keyName(21), 'A minor');
  assert.equal(said(22067118), 'e7 118', 'the measured key is told to nobody');
  assert.equal(said(43000), 'e~4');
  assert.equal(said(0), '');
  assert.ok(fit(67118, { energy: [6, 8] }) > 0 && fit(23070, { energy: [6, 8] }) < -25);
  assert.ok(fit(70085, { pace: [170, 170] }) > 0 && fit(70171, { pace: [170, 170] }) > 0);
  assert.ok(fit(70120, { pace: [170, 170] }) < 0);
  assert.ok(astray(21070, [6, 9]) && !astray(21000, [6, 9]) && !astray(52100, [6, 9]) && !astray(21070, null));
});
await test('songs are laid along the line of their section, and nobody comes twice in a row', () => {
  const n = [72120, 31080, 55100, 88128, 41095, 64118, 70121, 48104, 81126, 36084],
    who = 'aabbccddee',
    L = n.map((n, i) => ({ n, who: who[i] })),
    way = (L, w) => carry(L, w).map(i => L[i]),
    jump = P => P.slice(1).reduce((a, x, i) => a + Math.abs(feel(x.n).e - feel(P[i].n).e), 0) / (P.length - 1),
    up = way(L, [3, 9]),
    down = way(L, [9, 3]),
    hill = way(L, null);
  assert.deepEqual(
    [...carry(L, [3, 9])].sort((a, b) => a - b),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  );
  assert.ok(feel(up[0].n).e < 4.5 && feel(up.at(-1).n).e > 7.5, 'rises');
  assert.ok(feel(down[0].n).e > 7.5 && feel(down.at(-1).n).e < 4.5, 'falls');
  const top = hill.findIndex(x => x.n === 88128);
  assert.ok(top > 3 && top < 9, 'the liveliest song stands after the middle: ' + top);
  for (const P of [up, down, hill]) {
    assert.ok(jump(P) < jump(L) * 0.7, 'smaller steps');
    for (let i = 1; i < P.length; i++) assert.notEqual(P[i].who, P[i - 1].who);
  }
  /* of two that are as lively and as fast, the one in a key that goes with it comes next: C, G, D and not C, D flat, G */
  assert.ok(apart(0, 21) === 0 && apart(0, 7) === 0.1 && apart(0, 1) > 0.8 && apart(-1, 3) === 0.35);
  const keyed = [0, 1, 7, 2].map((k, i) => ({ n: 1e6 * (k + 1) + 60120, who: 'k' + i })),
    turn = carry(keyed, null).map(i => feel(keyed[i].n).key),
    hard = turn.slice(1).reduce((a, k, i) => a + apart(k, turn[i]), 0);
  assert.ok(hard < 1.3, turn.join());
  assert.ok(unlike(22060120, 1060120) < 0.05 && unlike(60120, 20070) > 1 && unlike(60000, 60120) === null);
  /* songs nobody measured keep the order they came in */
  assert.deepEqual(carry([{ n: 0 }, { n: 55100 }, { n: 0 }, { n: 0 }], [3, 9]), [0, 1, 2, 3]);
});
await test('without a model the sound of the records chooses: a dinner is calm, a dance floor is not, a run has its pace', async () => {
  const make = async text => {
    const o = K.plan({ ...K.read(text), text, length: 24 }),
      N = K.shares(o),
      used = new Set(),
      artists = new Map(),
      out = [];
    for (const [i, s] of o.sections.entries())
      out.push(
        carried(K.offer(await K.sectionPool(s, o, []), N[i], { used, artists, cap: 2 }), s.energy, x => ({
          n: x.s.feel,
          who: x.s.aids?.[0] || x.s.artist,
        })).map(x => feel(x.s.feel)),
      );
    return { o, out };
  };
  const mean = L => L.filter(Boolean).reduce((a, f) => a + f.e, 0) / L.filter(Boolean).length,
    party = (await make('A dinner with friends that turns into dancing after the plates are gone')).out;
  assert.equal(party.length, 2);
  assert.ok(mean(party[0]) < 4.6 && mean(party[1]) > 6, party.map(mean).join(' '));
  assert.ok(party[1][0].e < party[1].at(-1).e, 'the dancing grows');
  const study = await make('Instrumental music for studying, nobody singing');
  assert.equal(study.o.plays, true);
  assert.ok(study.out[0].filter(f => f?.plays).length > 20 && mean(study.out[0]) < 3.5);
  const run = await make('A run at 170 steps a minute');
  assert.deepEqual(run.o.pace, [170, 170]);
  assert.ok(run.out[0].filter(f => [85, 170].some(b => Math.abs((f?.bpm || 0) - b) < 4)).length > 18);
});
await test('a part for dancing takes what people dance to, however loud the rest is', async () => {
  const text = 'A dinner with friends that turns into dancing after the plates are gone',
    plan = more =>
      K.plan({
        text,
        length: 24,
        sections: [
          { title: 'Dinner conversation', feel: 'relaxed, warm', energy: [3, 4], genres: ['jazz', 'pop'] },
          {
            title: 'Dancing after plates are gone',
            feel: 'upbeat, energetic',
            energy: [6, 9],
            genres: ['pop', 'funk'],
          },
          ...more,
        ],
      }),
    o = plan([]);
  assert.deepEqual(
    o.sections.map(s => !!s.dance),
    [false, true],
  );
  const L = (await K.sectionPool(o.sections[1], o, [])).slice(0, 60);
  assert.deepEqual(
    L.filter(x => !dances(x.s)).map(x => x.s.title),
    [],
  );
  assert.ok(new Set(L.map(x => x.s.genres[0])).size > 4, 'not one style alone');
  /* somebody who dances to thrash gets thrash */
  assert.ok(!K.plan({ text, sections: [{ title: 'Dancing', energy: [8, 9], genres: ['thrash'] }] }).sections[0].dance);
});
await test('however the model leans, a list that may draw on the whole world does', async () => {
  const text = 'Songs for a Sunday with friends in the garden',
    make = async (more = {}) => {
      const o = K.plan({
          text,
          length: 20,
          sections: [{ title: 'In the garden', feel: 'easy, sunny', energy: [4, 6], genres: ['pop', 'soul'] }],
          ...more,
        }),
        pool = await K.sectionPool(o.sections[0], o, []),
        /* a model that takes the best known American and British songs it is shown */
        env = {
          AI: {
            run: async (_, { messages }) => {
              const L = [...messages[1].content.matchAll(/^(\d+)\. .*$/gm)].map(m => [+m[1], m[0]]),
                west = L.filter(x => /United States|United Kingdom/.test(x[1])),
                stars = west.filter(x => / \*/.test(x[1]));
              return {
                response: JSON.stringify({
                  sections: [{ id: 'c1', songs: [...stars, ...west, ...L].map(x => x[0]) }],
                  say: 'Tell me if it should be livelier.',
                }),
              };
            },
          },
        },
        C = [{ id: 'c1', title: 'In the garden', energy: [4, 6] }],
        r = await compose(env, K, o, C, [pool], [20], 2);
      return { o, L: r.out[0], more: K.offer(pool, 20 - r.out[0].length, { ...r, cap: 2, have: r.out[0] }) };
    },
    west = L => L.filter(x => /^(US|GB)$/.test(x.s.cc)).length,
    { o, L, more } = await make();
  assert.equal(o.open, true);
  assert.ok(west(L) <= 11 && L.filter(x => x.s.pop >= 86).length <= 8, `${west(L)} of ${L.length}`);
  assert.equal(L.length + more.length, 20);
  assert.ok(west(more) <= more.length / 2, 'what is added makes up for it: ' + west(more) + ' of ' + more.length);
  assert.ok(new Set([...L, ...more].map(x => x.s.cc)).size > 6);
  /* whoever names a country or a style gets that */
  assert.ok(!K.plan({ text: 'American songs for a garden party', sections: o.sections }).open);
  assert.ok(!K.plan({ text, genres: ['country'], sections: o.sections }).open);
});
await test('a return, a region and an old name are read', () => {
  const legs = t => K.plan({ ...K.read(t), text: t }).legs.map(l => `${l.city || l.place} ${l.from}-${l.to}`);
  assert.deepEqual(
    legs('My dad, born 1973 in Vancouver, worked in Antofagasta, Chile from 1998 to 2003, back in Vancouver since.'),
    ['Vancouver 1973-1998', 'Antofagasta 1998-2003', `Vancouver 2003-${NOW}`],
  );
  assert.deepEqual(legs('A woman born 1980 in Salvador, Bahia, who moved to Lisbon in 2010').slice(0, 1), [
    'Salvador 1980-2010',
  ]);
  assert.equal(legs('Born in Bombay in 1960, went to Leeds in 1985')[0], 'Mumbai 1960-1985');
});
await test('a year can open a span or close it', () => {
  const years = t => K.read(t).years;
  for (const [t, y] of [
    ['New Christmas songs, nothing older than 2010, for baking', [2010, NOW]],
    ['jazz since 1990', [1990, NOW]],
    ['Indie from 2005 onwards', [2005, NOW]],
    ['disco, 1978 or later', [1978, NOW]],
    ['songs from before 1960', [1930, 1959]],
    ['Soul up to 1975', [1946, 1975]],
    ['rock, nothing newer than 1990', [1961, 1990]],
    ['soul from 1965 to 1972', [1965, 1972]],
    ['the summer of 1994', [1994, 1994]],
    ['songs for the day after 2 weddings in 2019', [2019, 2019]],
  ])
    assert.deepEqual(years(t), y, t);
  assert.equal(K.dislikes('rock, nothing newer than 1990').after, 1990);
  const l = K.plan({ ...K.read('Born in Bombay in 1960, in Leeds since 1985'), text: '' }).legs;
  assert.deepEqual([l[1].from, l[1].to], [1985, 1992]);
  const p = K.plan({ ...K.read('Music from Brazil since 1990'), text: '' }).legs[0];
  assert.deepEqual([p.place, p.from, p.to], ['BR', 1990, NOW]);
});
await test('the scene of a town counts for someone who lived there', async () => {
  const o = K.plan({
      born: 1980,
      legs: [{ place: 'BR', city: 'Salvador', from: 1990, to: 1999 }],
      length: 12,
      text: '',
    }),
    L = await K.pool(o.legs[0], o);
  assert.ok(L.slice(0, 30).filter(c => c.why.startsWith('From Salvador')).length >= 4);
});
await test('a title is known by each way it is written', () => {
  assert.deepEqual(forms('انت عمري (Enta Omri)').slice(1), ['انت عمري', 'enta omri']);
  assert.ok(forms('真夜中のドア〜Stay With Me').includes('stay with me'));
  assert.deepEqual(forms('Amor eterno (En Vivo)'), ['amor eterno en vivo', 'amor eterno']);
  assert.equal(bones('Alf Leila Wa Leila'), bones('lf lylh wlylh'));
  assert.ok(alike(sounds('Vuli Ndlela'), sounds('Vulindlela')) === 1);
  assert.ok(alike(sounds('Hello'), sounds('Help')) < 0.84);
  assert.ok(alike(sounds('Shabe Eshgh'), sounds('Shabeh Eshgh')) === 1);
});
await test('what the agent says keeps its instructions to itself', () => {
  const said = [
    'I took it as talk until the plates are gone. I kept starred tracks under the limit.',
    'I could not include any of the *‑marked hits because they would exceed the one‑third limit.',
    'I arranged them into three eight‑song sections. Tell me if it should start faster',
    'I used ten relaxed tracks that keep the talk easy, then switched to fourteen upbeat numbers. I built a 24‑song list.',
    'I built a mixed‑taste list of sea‑themed music, balancing folk with pop. Let me know if you need more. Most of it is quiet.',
  ].map(plainly);
  assert.deepEqual(said, [
    'I took it as talk until the plates are gone.',
    '',
    'Tell me if it should start faster.',
    '',
    'Most of it is quiet.',
  ]);
});
await test('who is named as an example, and who is what is wanted', () => {
  for (const [asked, k, who] of [
    ['Music like Nick Drake', 'like', 'Nick Drake'],
    ['something a bit like Enya, please', 'like', 'Enya, please'],
    ['For fans of Björk', 'like', 'Björk'],
    ['in the style of Fela Kuti. Long ones.', 'like', 'Fela Kuti'],
    ['Songs by ABBA', 'by', 'ABBA'],
    ['The best of Queen', 'of', 'Queen'],
    ['My mother likes Queen', '', ''],
    ['A dinner by the sea', '', ''],
  ]) {
    const r = whoIn(asked);
    assert.deepEqual(
      Object.entries(r).filter(x => x[1]),
      k ? [[k, who]] : [],
      asked,
    );
  }
});
await test('a list made by rule is named after what it holds', () => {
  const t = 'Highlife and Afrobeat for a barbecue in the park',
    o = K.plan({ ...K.read(t), text: t });
  assert.equal(title(o, K), 'Highlife and Afrobeat');
});
await test('a list without a title is named after the request', () => {
  assert.equal(short('Friends over for dinner. Starts quietly, ends with dancing.'), 'Friends over for dinner');
  assert.equal(
    short('Make me a playlist for a long drive through the desert, mostly instrumental'),
    'A long drive through the desert',
  );
  assert.equal(
    short('please create a playlist of modern Christmas songs for a family party'),
    'Modern Christmas songs for a family party',
  );
  assert.equal(short('songs about rain'), 'Songs about rain');
  assert.equal(short('Something for cooking'), 'Cooking');
  assert.equal(short('圣诞歌曲'), '圣诞歌曲');
  for (const [asked, name] of [
    ['Songs by women', 'Songs by women'],
    ['Songs with whistling', 'Songs with whistling'],
    ['Songs my dog would like', 'Songs my dog would like'],
    ['Play me some music that sounds like the sea', 'Music that sounds like the sea'],
    ['What should I play while painting the fence?', 'Painting the fence'],
    ['What should I put on for a barbecue', 'A barbecue'],
    ['A playlist for my grandmother', 'For my grandmother'],
    ['Songs that make you want to dance in the kitchen with your best friend', 'Songs that make you want to dance'],
  ])
    assert.equal(short(asked), name);
});

/* ---- the DJ of a listening room ---- */
const tune = (i, more = {}) => ({
    id: 's' + i,
    title: 'Song ' + i,
    artist: 'Artist ' + i,
    e: 4,
    g: 'soul',
    pop: 60,
    ...more,
  }),
  record = o => [
    o.id,
    o.title,
    o.artist,
    [o.aid || 'x' + o.artist],
    1980,
    [o.g],
    '',
    '',
    0,
    'yt',
    o.pop,
    'US',
    4,
    Math.round(o.e * 10) * 1000 + 110,
  ],
  evening = (more = {}) => ({
    arc: DJ.arc(
      [
        { title: 'Dinner', energy: [3, 4], share: 1 },
        { title: 'Dancing', energy: [7, 8], share: 1 },
      ],
      180,
    ),
    spent: 0,
    lift: 0,
    round: 0,
    now: null,
    next: [],
    done: [],
    gone: [],
    asks: [],
    taste: {},
    here: 6,
    count: 0,
    ...more,
  }),
  POOLS = {
    0: Array.from({ length: 60 }, (_, i) => ({ v: 50 - i / 10, t: record(tune(i, { e: 3.5 })) })),
    1: Array.from({ length: 60 }, (_, i) => ({ v: 50 - i / 10, t: record(tune(100 + i, { e: 7.5, g: 'disco' })) })),
  };
let asked = 0;
const wish = (d, who, L, more = {}) => {
    const a = {
      i: 'a' + ++asked,
      who,
      kind: 'song',
      at: asked,
      n: d.done.length,
      votes: { [who]: 1 },
      L: L.map(record),
      ...more,
    };
    d.asks.push(a);
    DJ.turn(d, a);
    return a;
  },
  plan = d => DJ.replan(d, POOLS, 200, () => 0.5),
  places = d => d.next.map(x => x.by);
await test('an evening goes over from one part to the next, and does not jump', () => {
  const { arc } = evening(),
    e = m => DJ.moment(arc, m).e;
  assert.ok(e(0) > 2.9 && e(0) < 3.3);
  assert.ok(e(88) > 4.2 && e(88) < 7, 'on its way: ' + e(88));
  assert.ok(Math.max(...Array.from({ length: 60 }, (_, i) => e(60 + i) - e(59 + i))) < 1, 'no step of more than one');
  assert.equal(DJ.moment(arc, 500).i, 1);
  assert.ok(DJ.moment(arc, 10, 2).e > e(10) + 1.9);
});
await test('everybody gets a turn before anybody gets a second one', () => {
  const d = evening();
  plan(d);
  const [a, b, c] = [1, 2, 3].map(i => wish(d, 'Mia', [tune(200 + i)]));
  plan(d);
  const o = wish(d, 'Opa', [tune(210)]);
  plan(d);
  assert.deepEqual([a.round, b.round, c.round, o.round], [0, 1, 2, 0]);
  const at = x => places(d).indexOf(x.i);
  assert.ok(at(a) > 0 && at(a) < at(o), 'who asked first comes first');
  assert.ok(at(o) < at(b) || at(b) < 0, 'and one’s second wish after somebody’s first: ' + places(d));
  assert.equal(d.next.length, DJ.AHEAD);
});
await test('a vote moves a song a few places, and never the next one', () => {
  const d = evening();
  plan(d);
  const [first, ...rest] = d.next.map(x => x.q),
    last = d.next.at(-1);
  last.votes = { a: 2, b: 2, c: 2 };
  plan(d);
  assert.equal(d.next[0].q, first);
  const at = d.next.findIndex(x => x.q === last.q);
  assert.ok(at >= DJ.AHEAD - 5 && at < DJ.AHEAD - 1, 'it moved to ' + at);
  assert.equal(rest.length, DJ.AHEAD - 1);
});
await test('what half the room does not want is not played, unless as many love it', () => {
  assert.ok(!DJ.unwanted({ a: -1 }, 4));
  assert.ok(DJ.unwanted({ a: -1, b: -1 }, 4));
  assert.ok(!DJ.unwanted({ a: -1, b: -1, c: 2 }, 4));
  assert.ok(DJ.unwanted({ a: -2, b: -1, c: 1 }, 4));
  const d = evening({ here: 4 });
  plan(d);
  const out = d.next[4],
    s = out.s[0];
  out.votes = { a: -1, b: -2 };
  assert.deepEqual(
    plan(d).map(x => x.q),
    [out.q],
  );
  assert.ok(!d.next.some(x => x.s[0] === s));
  assert.ok(d.taste['g' + out.s[5][0]] < 0, 'and the DJ has learned something');
});
await test('a wish that does not fit the moment waits for one that it fits', () => {
  const d = evening();
  plan(d);
  const a = wish(d, 'Mia', [tune(300, { e: 8.4 })]);
  plan(d);
  assert.equal(a.later, 'Dancing');
  assert.ok(!places(d).includes(a.i));
  d.asks[0].votes = { Mia: 1, Opa: 1, Leo: 1 };
  plan(d);
  assert.ok(places(d).includes(a.i), 'unless others want it now');
  const e = evening({ spent: 92 }),
    b = wish(e, 'Mia', [tune(300, { e: 8.4 })]);
  plan(e);
  assert.ok(places(e).includes(b.i));
});
await test('no song comes twice, and nobody sings twice in a row', () => {
  const d = evening(),
    abba = Array.from({ length: 9 }, (_, i) => tune(400 + i, { artist: 'ABBA' }));
  wish(d, 'Mia', abba, { kind: 'artist', votes: { Mia: 1, Opa: 1, Leo: 1, Ana: 1 } });
  for (let i = 0; i < 40; i++) {
    plan(d);
    d.spent += 3.75;
    DJ.step(d, 1);
  }
  const S = d.done.map(x => x.id);
  assert.equal(new Set(S).size, S.length);
  assert.ok(!d.done.some((x, i) => i && x.a === d.done[i - 1].a));
  assert.ok(d.done.filter(x => x.a === 'xABBA').length <= 3);
});
await test('a playlist to begin with is played in its order', () => {
  const d = evening(),
    base = Array.from({ length: 5 }, (_, i) => record(tune(500 + i, { artist: 'Same' })));
  DJ.replan(d, { ...POOLS, base }, 200, () => 0.5);
  assert.deepEqual(
    d.next.slice(0, 5).map(x => x.s[0]),
    base.map(s => s[0]),
  );
  assert.equal(d.next.length, DJ.AHEAD);
});

await test('Christmas, and the countries people come from, turn up all evening long', () => {
  const d = evening(),
    of = (from, cc) => {
      const L = Array.from({ length: 60 }, (_, i) => ({ v: 40, t: record(tune(from + i, { e: 5 })) }));
      for (const x of L) x.t[11] = cc;
      return { 0: L, 1: L };
    },
    spices = [
      { k: 'Christmas', about: 'Christmas', every: [2, 4], L: of(1000, 'GB') },
      { k: 'SE', land: 'SE', every: [6, 6], L: of(2000, 'SE') },
    ],
    share = (L, k) => L.filter(x => x.f === k).length / L.length;
  for (let i = 0; i < 48; i++) {
    if (i === 20) wish(d, 'Mia', [tune('w', { e: 3.5 })]);
    DJ.replan(d, { ...POOLS, spices }, 200, () => 0.5);
    DJ.step(d, 1);
    d.spent += 3.75;
  }
  assert.equal(d.done[0].f, 'Christmas', 'the first song says what day it is');
  const [a, z] = [d.done.slice(0, 20), d.done.slice(28)];
  assert.ok(Math.abs(share(a, 'Christmas') - 0.5) < 0.12, 'half of the dinner: ' + share(a, 'Christmas'));
  assert.ok(Math.abs(share(z, 'Christmas') - 0.25) < 0.12, 'a quarter of the dancing: ' + share(z, 'Christmas'));
  assert.ok(Math.abs(share(d.done, 'SE') - 0.17) < 0.07, 'one in six from Sweden: ' + share(d.done, 'SE'));
});
await test('an evening knows where its people come from', () => {
  const at = t =>
    homes(K, t)
      .map(h => h.iso + (h.music ? ' music' : '') + (h.night ? ' night' : ''))
      .sort();
  assert.deepEqual(at('Christmas Eve, Swedish and Canadian family'), ['CA', 'SE']);
  assert.deepEqual(at('my mom is Swedish and my dad is from Chile'), ['CL', 'SE']);
  assert.deepEqual(at('An Italian dinner for six'), ['IT night']);
  assert.deepEqual(at('Italian songs for a dinner'), ['IT music']);
  assert.deepEqual(at('Music from Brazil on the beach'), ['BR music']);
  assert.deepEqual(at('French house until late'), []);
  assert.deepEqual(at('A nice evening, nothing Swedish please').includes('FR'), false);
});
await test('an evening is read by rule: what happens in it, for whom, on what day', async () => {
  const read = text => evening0({ meter: { shut: true, n: 0 } }, K, text, 180),
    xmas = await read(
      "Christmas Eve at my parents' house: dinner first, then presents, and some dancing. Swedish family.",
    );
  assert.deepEqual(
    xmas.o.sections.map(s => s.title),
    ['Dinner', 'Presents', 'Dancing'],
  );
  assert.deepEqual(
    xmas.spices.map(p => p.k),
    ['Christmas', 'Christmas SE', 'SE'],
  );
  assert.ok(!xmas.o.sections.some(s => s.genres.includes('house')), 'the house of the parents is no style');
  assert.ok(xmas.o.dislikes.genres.includes('hiphop'), 'nothing that needs the words turned down');
  assert.match(xmas.say, /^First dinner, then presents, then dancing: about 3 hours\. Some songs from Sweden/);
  const wedding = await read('A wedding, she is from Brazil and he is from Ireland. Dinner, then we dance.');
  assert.deepEqual(wedding.o.only || [], [], 'not only music from there');
  assert.equal(wedding.spices.length, 2);
  const italian = await read('Italian songs for a dinner');
  assert.deepEqual(italian.o.only, ['IT']);
  assert.equal(italian.spices.length, 0);
  const plain = await read('House party');
  assert.deepEqual(plain.spices, []);
});

await test('the host says what the library knows, and passes over what he cannot read', () => {
  const S = [
      ['a', 'El canto del cuculí', 'Quilapayún', '', 1967, ['nueva'], '', '', 0, '', 60, 'CL'],
      ['b', 'Hey Jude - Remastered 2015', 'The Beatles', '', 1968, ['rock'], '', '', 0, '', 90, 'GB'],
      ['c', '上を向いて歩こう', '坂本九', '', 1961, ['pop'], '', '', 0, '', 70, 'JP'],
      ['d', '七里香', 'Jay Chou', '', 2004, ['pop'], '', '', 0, '', 70, 'TW'],
    ],
    C = {
      cty: {
        CL: { name: 'Chile' },
        GB: { name: 'United Kingdom', the: 1 },
        JP: { name: 'Japan' },
        TW: { name: 'Taiwan' },
      },
      gen: {
        nueva: { name: 'Nueva canción', began: 1960 },
        rock: { name: 'Rock', began: 1955 },
        pop: { name: 'Pop', began: 1950 },
      },
    },
    d = {
      title: 'Four songs',
      chapters: [{ id: 'x', title: 'Four songs' }],
      songs: S.map(s => ({ id: s[0], ch: 'x', s, why: '' })),
    },
    hooks = {
      nueva: 'Violeta Parra collected three thousand songs. After the coup a singer was killed. New songs followed.',
    },
    W = host.script(d, C, hooks);
  assert.equal(W[0].id, 'a');
  assert.match(
    W[0].text,
    /^This is Four songs\. Here is El canto del cuculí, by Quilapayún from Chile, 1967\. The style is Nueva canción\./,
  );
  assert.ok(!/killed/.test(W[0].text) && /New songs followed/.test(W[0].text), W[0].text);
  /* what Wikipedia adds: who wrote it, unless they sing it, and the place it is about, unless the title says so */
  const more = w => host.script(d, C, {}, { a: w })[0].text;
  assert.match(more({ by: [['Víctor Jara', 3]] }), /Víctor Jara/);
  assert.doesNotMatch(more({ by: [['Quilapayún', 3]] }), /wr[oi]t/);
  assert.match(more({ at: [['CL', 'Santiago']] }), /It is about Santiago\./);
  assert.match(more({ at: [['GB', '']] }), /It is about the United Kingdom\./);
  for (let i = 0; i < 4; i++) {
    assert.ok(!/Remaster/.test(host.line(host.facts(S[1], C), i)));
    const [ja, tw] = [S[2], S[3]].map(s => host.line(host.facts(s, C), i));
    assert.match(ja, /song/i);
    assert.match(tw, /Jay Chou/);
    assert.ok(!/[^\x00-\x7f]/.test(ja + tw), ja + tw);
  }
  assert.notEqual(host.seal('one'), host.seal('two'));
});
await test('the natural voice reads years as people say them, and names as they are said at home', () => {
  assert.equal(
    plain('In 1905, 1967, 2005, 2017 and the 1950s'),
    'In 19 oh 5, 19 67, two thousand 5, 20 17 and the 19 fifties',
  );
  assert.equal(plain('1900 – ABBA & AC/DC, 200,000 copies'), '19 hundred — Abba and AC DC, 200000 copies');
  assert.equal(plain('Rico J. Puno, E. T. Mensah and B.B. King. Then'), 'Rico J Puno, E T Mensah and B B King. Then');
  const en = new Set(['yes', 'sir', 'i', 'can', 'boogie', 'hot', 'butter', 'the']);
  assert.equal(tongue('Yes Sir, I Can Boogie', 'ES', en), '');
  assert.equal(tongue('Quilapayún', 'CL', en), 'es-419');
  assert.equal(tongue('Julen är här', 'SE', en), 'sv');
  assert.equal(tongue('La vie en rose', 'US', en), '');
  assert.equal(tongue('Ne me quitte pas, je t’aime', 'BE', en), 'fr');
  assert.deepEqual(
    split(
      'A banana for Ana, by Los Panchos.',
      [
        { t: 'Ana', cc: 'PT' },
        { t: 'Los Panchos', cc: 'MX' },
      ],
      'en-us',
      en,
    ),
    [
      { t: 'A banana for ', l: 'en-us' },
      { t: 'Ana', l: 'pt' },
      { t: ', by ', l: 'en-us' },
      { t: 'Los Panchos', l: 'es-419' },
      { t: '.', l: 'en-us' },
    ],
  );
});

await test('a chapter is told aloud whole: every paragraph once, in order, before a song of its own, and music at the end', async () => {
  let k = 0;
  for (const f of ['course.json', 'course-china.json', 'course-africa.json']) {
    const d = await file(f);
    for (const [i, c] of d.chapters.entries()) {
      const S = [...c.stops].sort((a, b) => (a.p || 0) - (b.p || 0)),
        T = told(c, i + 1, S),
        order = S.flatMap(s => T[s.id] || []);
      assert.equal(order[0], `Chapter ${i + 1}. ${c.title}. ${c.q}`);
      assert.deepEqual(order.slice(1), c.p.map(bare), c.title);
      assert.ok(T[S[0].id].length >= 2, c.title);
      assert.ok(!order.some(x => /\[\[|\]\]/.test(x)), c.title);
      k += order.length;
    }
  }
  assert.ok(k > 100);
});

/* What a browser does with a push message, written after the standard and not after our own code. */
const unseal = (body, priv, pub, auth) => {
  const b = Buffer.from(body),
    e = createECDH('prime256v1'),
    ours = b.subarray(21, 21 + b[20]),
    x = b.subarray(21 + b[20]),
    h = (secret, salt, info, n) => Buffer.from(hkdfSync('sha256', secret, salt, info, n));
  e.setPrivateKey(priv);
  const first = h(e.computeSecret(ours), auth, Buffer.concat([Buffer.from('WebPush: info\0'), pub, ours]), 32),
    d = createDecipheriv(
      'aes-128-gcm',
      h(first, b.subarray(0, 16), 'Content-Encoding: aes128gcm\0', 16),
      h(first, b.subarray(0, 16), 'Content-Encoding: nonce\0', 12),
    );
  d.setAuthTag(x.subarray(-16));
  const p = Buffer.concat([d.update(x.subarray(0, -16)), d.final()]);
  assert.equal(p.at(-1), 2);
  return p.subarray(0, -1).toString();
};
await test('a message to a phone is sealed as the standard asks, signed by the site, and goes to the known services only', async () => {
  const u = t => Buffer.from(t, 'base64url');
  // the example of RFC 8291, which shows that `unseal` is right
  assert.equal(
    unseal(
      u(
        'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
      ),
      u('q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94'),
      u('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'),
      u('BTBZMqHH6r4Tts7J_aSIgg'),
    ),
    'When I grow up, I want to be a watermelon',
  );
  const e = createECDH('prime256v1'),
    auth = randomBytes(16),
    text = JSON.stringify({ t: 'Olga', b: 'Do you know this one? Já, Å, 音楽' });
  e.generateKeys();
  const sealed = await seal(text, { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') });
  assert.equal(unseal(sealed, e.getPrivateKey(), e.getPublicKey(), auth), text);
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']),
    priv = await crypto.subtle.exportKey('jwk', k.privateKey),
    pub = Buffer.from(await crypto.subtle.exportKey('raw', k.publicKey)).toString('base64url'),
    m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(
      await pass('https://web.push.apple.com/abc', { priv, pub }, 'https://a.example', 1e12),
    ),
    says = JSON.parse(u(m[2])),
    key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: priv.x, y: priv.y }, format: 'jwk' });
  assert.equal(m[4], pub);
  assert.deepEqual(says, { aud: 'https://web.push.apple.com', exp: 1e9 + 43200, sub: 'https://a.example' });
  assert.ok(verify('sha256', Buffer.from(m[1] + '.' + m[2]), { key, dsaEncoding: 'ieee-p1363' }, u(m[3])));
  for (const x of [
    'https://web.push.apple.com/x',
    'https://fcm.googleapis.com/fcm/send/x',
    'https://updates.push.services.mozilla.com/wpush/v2/x',
    'https://wns2-by3p.notify.windows.com/w/?token=x',
  ])
    assert.ok(KNOWN.test(x), x);
  for (const x of [
    'http://web.push.apple.com/x',
    'https://evil.com/https://fcm.googleapis.com/',
    'https://fcm.googleapis.com.evil.com/x',
    'https://xfcm.googleapis.com/x',
  ])
    assert.ok(!KNOWN.test(x), x);
});

await test('what an artist put out lately: new songs, each once, and nothing old in new clothes', async () => {
  const { newest, really, songsOf } = await import('../src/shared/releases.js'),
    today = Date.parse('2026-12-25T12:00:00Z'),
    rec = (collectionId, collectionName, day, trackCount = 1, more = {}) => ({
      wrapperType: 'collection',
      collectionId,
      collectionName,
      releaseDate: day + 'T07:00:00Z',
      trackCount,
      artistName: 'Ayo',
      copyright: `℗ ${day.slice(0, 4)} Label`,
      ...more,
    }),
    clean = { collectionExplicitness: 'cleaned' },
    L = newest(
      [
        rec(1, 'Rain - Single', '2026-12-01'),
        rec(2, 'Rain (Acoustic) - Single', '2026-12-09'), // the same song once more
        rec(3, 'Harvest', '2026-11-20', 12, clean),
        rec(4, 'Harvest', '2026-11-20', 12),
        rec(5, 'Old Gold - Single', '2026-12-05', 1, { copyright: '℗ 1998 Label' }),
        rec(6, 'Summer - Single', '2026-05-02'),
        rec(7, 'Summer (Remix) - Single', '2026-12-10'),
        rec(8, 'Moon', '2001-02-01', 10),
        rec(9, 'Moon (Anniversary Edition)', '2026-10-30', 20),
        rec(10, 'Tomorrow - Single', '2027-01-08'),
        rec(11, "Today's Hits (DJ Mix)", '2026-12-20', 40),
        rec(12, 'Christmas Party', '2026-12-02', 20, { artistName: 'Various Artists' }),
        rec(13, 'Dusk (feat. Lali) - EP', '2026-12-18', 4),
      ],
      today,
    );
  assert.deepEqual(
    L.map(r => [r.id, r.title, r.kind]),
    [
      [13, 'Dusk', 'EP'],
      [1, 'Rain', 'Single'],
      [4, 'Harvest', 'Album'],
      [9, 'Moon (Anniversary Edition)', 'Album'],
    ],
  );
  const track = (trackId, collectionId, trackNumber, more = {}) => ({
      wrapperType: 'track',
      kind: 'song',
      trackId,
      collectionId,
      trackNumber,
      discNumber: 1,
      trackName: 'Song ' + trackNumber,
      artistName: 'Ayo',
      previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/x.m4a',
      ...more,
    }),
    T = [track(41, 4, 2), track(42, 4, 1), track(43, 4, 3, { previewUrl: '' }), track(11, 1, 1), track(12, 1, 2)];
  assert.deepEqual(
    songsOf(L[2], T).map(s => s.id),
    ['ap42', 'ap41'],
    'an album in its order, without what cannot be heard',
  );
  assert.deepEqual(
    songsOf(L[1], T).map(s => [s.id, s.year]),
    [['ap11', 2026]],
    'a single is one song',
  );
  const row = (id, year) => [id, 'x', 'Ayo', [], year],
    R = L.map(r => ({
      ...r,
      songs: [1, 2, 3].slice(0, r.kind === 'Single' ? 1 : 3).map(k => ({ id: `${r.id}-${k}` })),
    }));
  assert.deepEqual(
    really(R, { '1-1': row('a', 1998), '4-1': row('b', 2026), '4-2': row('c', 1990), '9-1': row('d', 2001) }).map(r => [
      r.id,
      r.songs.filter(s => s.t).length,
    ]),
    [
      [13, 0],
      [4, 2],
    ],
    'an old song on a new single is not new, nor a record of old songs',
  );
});
await test('hymns for Christmas morning are for Christmas, and hymns', async () => {
  const t = 'Worship songs and old hymns for Christmas morning with my mom. She does not like modern pop.',
    o = K.plan({ kind: 'theme', length: 24, taste: 'known', ...K.read(t), text: t }),
    { pool } = await K.subjectPool(o, [], []),
    L = K.offer(pool, 24, { used: new Set(), artists: new Map(), cap: 2, own: pool.own }),
    sacred = L.filter(x =>
      ['hymns', 'gospel', 'contemporarychrist', 'southerngospel', 'spirituals'].some(g => x.s.tags.includes(g)),
    );
  assert.equal(o.subject, 'Christmas');
  assert.ok(L.every(x => x.s.tags.includes('~holiday')) && sacred.length > 15, `${sacred.length} of ${L.length}`);
  assert.ok(L.filter(x => x.s.year > 2000).length < 10, L.map(x => x.s.title + ' ' + x.s.year).join('; '));
});
await test('some in a language means a part of them', async () => {
  for (const [t, l, lo, hi] of [
    ['Songs about the sea for a ferry ride with my father. Quiet ones, some in Norwegian.', 'NO', 5, 9],
    ['Soul and funk for a dinner, half of them in Spanish', '', 8, 14],
  ]) {
    const o = K.plan({ kind: 'theme', length: 20, taste: 'known', ...K.read(t), legs: [], text: t }),
      pool = o.subject ? (await K.subjectPool(o, [], [])).pool : await K.sectionPool(o.sections[0], o, []),
      L = K.offer(pool, 20, { used: new Set(), artists: new Map(), cap: 2, own: pool.own, quota: pool.quota }),
      n = L.filter(x => pool.quota.is(x.s)).length;
    assert.ok(n >= lo && n <= hi, `${t}: ${n} of ${L.length}`);
    if (l) assert.ok(L.some(x => x.s.cc === l));
  }
});
await test('a quiet list has nothing loud in it', async () => {
  const plan = t => K.plan({ kind: 'theme', length: 24, taste: 'known', ...K.read(t), legs: [], text: t });
  const make = async t => {
    const o = plan(t),
      pool = o.subject ? (await K.subjectPool(o, [], [])).pool : await K.sectionPool(o.sections[0], o, []);
    return { o, L: K.offer(pool, 24, { used: new Set(), artists: new Map(), cap: 2, own: pool.own }).map(x => x.s) };
  };
  const { o, L } = await make('Songs about the sea, quiet ones, for my father'),
    e = L.filter(s => s.feel && s.feel % 1000).map(s => Math.floor((s.feel % 1e5) / 1000) / 10);
  assert.ok(o.hush && L.length === 24 && e.length > 8 && Math.max(...e) < 5, L.length + ': ' + e.join(' '));
  assert.ok(plan('Something to fall asleep to').hush <= 3);
  for (const t of ['Start quiet and end with a party', 'Soft rock of the seventies', 'A calm dinner, then dancing'])
    assert.equal(plan(t).hush, undefined, t);
});
await test('a subject is found in the languages songs are sung in, and where it is asked for', async () => {
  const make = async t => {
    const o = K.plan({ kind: 'theme', length: 24, taste: 'known', ...K.read(t), text: t }),
      { pool, few } = await K.subjectPool(o, [], []);
    return {
      o,
      few,
      L: K.offer(pool, 24, { used: new Set(), artists: new Map(), cap: 2, own: pool.own, quota: pool.quota }).map(
        x => x.s,
      ),
    };
  };
  const rain = await make('Songs about rain from Brazil');
  assert.deepEqual([rain.o.subject, rain.o.only], ['rain', ['BR']]);
  assert.ok(rain.L.filter(s => /chuva|chove/i.test(s.title)).length > 9);
  assert.ok(rain.L.every(s => s.cc === 'BR') && (!rain.few || rain.L.length <= rain.few), 'and nowhere else');
  const sea = await make('Songs about the sea for my father, who sailed out of Bergen. Some in Norwegian');
  assert.equal(sea.o.only.length, 0);
  assert.ok(sea.L.filter(s => s.cc === 'NO').length > 4 && new Set(sea.L.map(s => s.cc)).size > 7);
  assert.ok(
    sea.L.some(s => /\b(?:hav|havet|sjø\w*|sjømann)\b/i.test(s.title)),
    sea.L.map(s => s.title).join('; '),
  );
  assert.equal((await make('Songs about my father')).o.subject, 'father');
});
await test('a list about one kind of music stays with it', async () => {
  for (const [t, g] of [
    ['A summer evening with forró, for people who have never heard it', 'baiao'],
    ['Fado for a quiet night', 'fado'],
  ]) {
    const o = K.plan({ kind: 'theme', length: 24, taste: 'known', ...K.read(t), text: t }),
      P = await K.sectionPool(o.sections[0], o, []),
      L = K.offer(P, 24, { used: new Set(), artists: new Map(), cap: 2, energy: o.sections[0].energy, own: P.own });
    const first = L.filter(x => x.s.genres[0] === g).length;
    assert.ok(L.length === 24 && first >= 22, `${t}: ${first} of ${L.length}`);
  }
});

await test('a playlist by two: what they share, their years side by side, and what goes with both', async () => {
  const { both, sections, shared, turns } = await import('../src/shared/both.js'),
    E = await import('../src/shared/ear.js'),
    asked = new Set();
  const person = async (name, born, legs, likes) => {
    const o = K.plan({ kind: 'life', born, legs, length: 40, taste: 'known' }),
      Q = [];
    for (const c of E.stages(K, o))
      for (const x of E.ask(K, await K.widePool(c, o, 12), E.EACH, { not: new Set(Q.map(x => x.s.id)) })) Q.push(x);
    const yes = Q.filter((x, i) => likes(x.s, i)).map(({ s, y }) => ({ s, y })),
      no = Q.filter((x, i) => !likes(x.s, i) && i % 5 === 0).map(({ s, y }) => ({ s, y }));
    for (const x of [...yes, ...no]) asked.add(x.s.id);
    const ear = L => L.map(x => ({ ...x.s, y: x.y }));
    o.ear = { yes: ear(yes), no: ear(no) };
    return { name, born, legs: o.legs, o, yes, no };
  };
  const A = await person(
      'Ana',
      1993,
      [
        { place: 'CL', city: 'Santiago', from: 1993, to: 2016 },
        { place: 'SE', city: 'Stockholm', from: 2016, to: 2026 },
      ],
      (s, i) => i % 3 < 1,
    ),
    J = await person('Jon', 1995, [{ place: 'CA', city: 'Vancouver', from: 1995, to: 2026 }], (s, i) => i % 3 === 1),
    same = J.yes[0];
  A.yes = [...A.yes.filter(x => x.s.id !== same.s.id), { s: same.s, y: same.y }];
  assert.deepEqual(
    shared([A, J])
      .same.map(x => x.s.id)
      .sort(),
    [...new Set(A.yes.map(x => x.s.id))].filter(i => J.yes.some(x => x.s.id === i)).sort(),
  );
  const r = await both(K, [A, J]),
    ids = r.songs.map(x => x.s.id),
    at = new Map(r.songs.map(x => [x.s.id, x]));
  assert.equal(r.title, 'Ana and Jon');
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 26 && ids.length <= 36, String(ids.length));
  assert.equal(r.chapters[0].title, 'In common');
  assert.ok(at.get(same.s.id).kept && /Ana: .*Jon: |Jon: .*Ana: /.test(at.get(same.s.id).note));
  const of = n => r.songs.filter(x => x.note.startsWith(n + ': ') && !x.kept).length;
  assert.ok(Math.abs(of('Ana') - of('Jon')) <= 3, `${of('Ana')} and ${of('Jon')}`);
  assert.ok(![...A.no, ...J.no].some(x => ids.includes(x.s.id) && !r.songs.find(z => z.s.id === x.s.id).kept));
  const end = r.songs.filter(x => x.ch === r.chapters.at(-1).id);
  assert.equal(r.chapters.at(-1).title, 'Nobody named these');
  assert.ok(
    end.length > 2 && end.every(x => !asked.has(x.s.id) && /Ana's .* and Jon's /.test(x.note)),
    end.map(x => x.note).join(),
  );
  assert.ok(new Set(end.map(x => x.note)).size === end.length, 'each hangs on other songs');
  for (const c of r.chapters.slice(1, -1)) {
    const Y = r.songs.filter(x => x.ch === c.id).map(x => x.y);
    assert.ok(Math.min(...Y) === +c.title.slice(0, 4) && Math.max(...Y) === +c.title.slice(-4), c.title + ' ' + Y);
  }
  assert.ok(
    r.chapters.some(c => /Ana in (Santiago and )?Stockholm, Jon in Vancouver/.test(c.feel)),
    r.chapters.map(c => c.feel).join(' | '),
  );
  /* a cut lies where somebody moved, and nobody has three in a row while the other has one from that time */
  const p = { legs: [{ from: 1980 }, { from: 1991 }] },
    q = { legs: [{ from: 1980 }] },
    S = [1981, 1982, 1984, 1986, 1990, 1991, 1992, 1994, 1996, 1997].map((y, i) => ({ y, p: i % 2 ? p : q }));
  assert.deepEqual(
    sections(S, [p, q]).map(L => L[0].y),
    [1981, 1991],
  );
  const t = turns([p, p, p, q].map((p, i) => ({ p, y: 1990 + i })));
  assert.ok(t[2].p === q);
});

console.log(n + ' unit checks passed');
