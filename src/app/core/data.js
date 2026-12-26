/* The library as the page sees it: small files, fetched when a screen needs them and kept for the visit. */
import { signal } from '@preact/signals';
import { song, fold, bucket, setHan } from '../../shared/model.js';
const BASE = '/d/' + __DATA__ + '/';
const files = new Map();
export function load(path) {
  if (!files.has(path))
    files.set(
      path,
      get(path).catch(e => {
        files.delete(path);
        throw e;
      }),
    );
  return files.get(path);
}
/* A missing file means there is none, or that the site has moved to a newer library since this page was opened. The files that
   are always there get a second try, because a new version takes a moment to reach every server. */
async function get(path, again) {
  const r = await fetch(BASE + path, again ? { cache: 'reload' } : undefined);
  if (r.ok) return r.json();
  if (r.status !== 404) throw new Error('The library did not answer (' + r.status + ').');
  moved();
  if (!path.includes('/') && !again) {
    await new Promise(ok => setTimeout(ok, 1500));
    return get(path, true);
  }
  return null;
}
let asked = 0;
export const onMoved = { fn: () => location.reload() }; // main.jsx decides what to do while a song plays
async function moved() {
  if (Date.now() - asked < 6e4) return;
  asked = Date.now();
  try {
    const v = (await (await fetch('/api/health', { cache: 'no-store' })).json()).data;
    if (v && v !== __DATA__ && sessionStorage.getItem('wmtm.moved') !== v) {
      sessionStorage.setItem('wmtm.moved', v);
      onMoved.fn();
    }
  } catch (e) {}
}
export const core = signal(null);
export const songs = new Map();
/* One record for each song, wherever it is met. A list of plays knows only a title and a name; whoever knows more adds it. */
const none = v => !v || (Array.isArray(v) && !v.length);
export function keep(s) {
  const o = songs.get(s.id);
  if (o) {
    for (const k in s) if (none(o[k]) && !none(s[k])) o[k] = s[k];
    if (s.sv !== undefined) o.sv |= s.sv;
    return o;
  }
  songs.set(s.id, s);
  return s;
}
export const unpack = L => (L || []).map(t => keep(song(t)));

export async function start() {
  /* The head of the page has asked for it already, before this script was here. Safari does not use what a preload link has brought. */
  const r = await window.first?.catch(() => null),
    c = r?.ok ? await r.json() : await load('core.json');
  c.cty = Object.fromEntries(
    c.countries.map((r, i) => [
      r[0],
      {
        id: r[0],
        name: r[1],
        region: r[2],
        lat: r[3],
        lon: r[4],
        n: r[5],
        years: r[6],
        i,
        the: r[7] || '',
        zoom: r[8] || 0,
        made: r[9] || 0,
      },
    ]),
  );
  c.gen = Object.fromEntries(
    c.genres.map(r => [
      r[0],
      {
        id: r[0],
        name: r[1],
        family: r[2],
        began: r[3],
        ended: r[4],
        lat: r[5],
        lon: r[6],
        where: r[7],
        cc: r[8],
        parents: r[9] || [],
        n: r[10],
        tier: r[11],
        pop: r[12],
        sound: r[13] || '',
        alias: r[14] || '',
        kids: [],
      },
    ]),
  );
  for (const g of Object.values(c.gen)) for (const p of g.parents) if (c.gen[p]) c.gen[p].kids.push(g.id);
  c.fam = Object.fromEntries(c.families.map(r => [r[0], { id: r[0], name: r[1], color: r[2] }]));
  core.value = c;
  return c;
}

export const country = iso => core.value?.cty[iso];
export const genre = id => core.value?.gen[id];
export const place = iso => {
  const c = country(iso);
  return c ? c.name : iso;
};
/* "in the Netherlands", "in Japan" */
export const inPlace = iso => {
  const c = country(iso);
  return c ? (c.the ? 'the ' : '') + c.name : iso;
};
/* how much there is to hear in a country in a year, 0 to 9 */
export const heat = (iso, y) => {
  const c = country(iso);
  if (!c || !c.years) return 0;
  const k = y - core.value.y0;
  return k >= 0 && k < c.years.length ? +c.years[k] : 0;
};

const decades = new Map();
export function decade(iso, d) {
  const k = iso + d;
  if (!decades.has(k))
    decades.set(
      k,
      load(`c/${iso}/${d}.json`).then(j => {
        if (j) for (const t of j.s) keep(song(t));
        return j;
      }),
    );
  return decades.get(k);
}

/* Countries that hear much the same music are grouped (tools/site_data.py). For a year without charts of its own, a place is
   shown what its neighbours were playing: their own best known songs, and the hits that crossed most borders. */
export const group = iso => {
  const c = core.value;
  if (!c.groupOf) {
    c.groupOf = {};
    for (const g in c.near)
      for (const i of c.near[g][1].split(' '))
        c.groupOf[i] = { id: g, name: c.near[g][0], n: c.near[g][1].split(' ').length };
  }
  return c.groupOf[iso] || null;
};
export async function around(iso, y) {
  const g = group(iso);
  if (!g) return [];
  const d = Math.floor(y / 10) * 10,
    [near, world] = await Promise.all([g.n > 1 ? load(`r/${g.id}/${d}.json`) : null, load(`r/world/${d}.json`)]),
    out = new Map(),
    nm = i => country(i)?.name || i;
  const add = (t, v, sub) => {
    const s = keep(song(t));
    if (s.cc === iso) return;
    const o = out.get(s.id);
    if (!o || o.v < v) out.set(s.id, { ...s, v, sub });
  };
  for (const [i, yy, rank, n, top] of near?.f || [])
    if (yy === y)
      add(
        near.s[i],
        60 - rank * 0.5 + n * 5 + (group(near.s[i][11])?.id === g.id ? 14 : 0),
        n > 1 ? `on the charts in ${n} countries` : `on the charts in ${nm(top)}`,
      );
  for (const [i, yy, p] of near?.h || []) if (yy === y) add(near.s[i], 34 + p * 0.55, nm(near.s[i][11]));
  for (const [i, yy, rank, n] of world?.f || [])
    if (yy === y) add(world.s[i], 44 - rank * 0.6 + n, `a hit in ${n} countries`);
  return [...out.values()].sort((a, b) => b.v - a.v).slice(0, 50);
}
export async function songInfo(id) {
  const b = await load('s/' + bucket(id) + '.json');
  const r = b && b[id];
  if (!r) return null;
  if (r.to) return songInfo(r.to); // it was joined to another
  const s = keep(song(r.t));
  return { ...r, song: s };
}
export async function artistInfo(id) {
  const b = await load('a/' + bucket(id) + '.json');
  const r = b && b[id];
  if (!r) return null;
  if (r.to) return artistInfo(r.to);
  return { ...r, songs: unpack(r.s) };
}
/* Those with a story, the oldest first. */
export const people = async () =>
  ((await load('people.json')) || []).map(([id, name, cc, b, e, art, say, one, own]) => {
    return { id, name, cc, b, e, art, say, one, own };
  });
export async function genreInfo(id) {
  const g = await load('g/' + id + '.json');
  return g ? { ...g, all: unpack(g.s) } : null;
}

/* Somebody who wrote or produced songs: {n the name, songs, r what they did for each, w, p how many of both, a an artist's page}. */
export const slug = name => fold(name).replace(/ /g, '-');
export async function makerInfo(id) {
  const r = (await load('b/' + bucket(id) + '.json'))?.[id];
  return r ? { ...r, songs: unpack(r.s) } : null;
}
/* Songs about a country, each with the town in it that it is about. */
export async function sungOf(iso) {
  const j = await load('p/' + iso + '.json');
  return j ? unpack(j.s).map((s, i) => ({ ...s, town: j.at[i] })) : [];
}

/* What people put into lists of their own country's music, the most kept first: {n: how many lists were read, s: songs, each with `in`, how
   many hold it}; and the first song of every country, with `of`, whose it is. */
export async function keptIn(iso) {
  const j = await load('o/' + iso + '.json');
  return j && { n: j.n, s: unpack(j.s).map((s, i) => ({ ...s, in: j.in[i] })) };
}
export async function favourites() {
  const j = await load('loved.json');
  return unpack((j || []).map(r => r[3])).map((s, i) => ({ ...s, of: j[i][0], in: j[i][2], n: j[i][1] }));
}

/* The whole library in columns, best known first, fetched when search or the library is opened: the songs people know at
   once, the rest a moment later. Artwork and sound addresses come separately, a thousand songs at a time, when a row is
   about to be seen. */
export const lib = signal(null);
export const size = signal(0); // how many songs of the library have arrived
export const tick = signal(0); // goes up when more artwork has arrived
let libP = null,
  nextP = null;
/* The best known songs come first, and are enough for most of what people look for. `every` waits for all of them, some 22 MB. */
export async function library(every) {
  const L = await (libP ||= load('lib.json').then(
    async j => {
      setHan(j.han);
      const L = shelf(j);
      await rows(L, j);
      L.total = j.total;
      lib.value = L;
      size.value = L.n;
      return L;
    },
    e => {
      libP = null;
      throw e;
    },
  ));
  while (every && L.parts > L.got) if (!(await further())) break;
  return L;
}
/* The next of the files that follow. What has arrived can be looked through already. */
export const further = () =>
  (nextP ||= (async () => {
    const L = await library();
    if (L.parts > L.got) {
      const k = await load(`lib${L.got + 1}.json`);
      if (k) await rows(L, k);
      L.got++;
      size.value = L.n;
    }
    return true;
  })()
    .catch(() => false)
    .finally(() => (nextP = null)));
export async function dig(q, signal) {
  const r = await fetch('/api/find?q=' + encodeURIComponent(q), { signal });
  return r.ok ? unpack((await r.json()).songs) : [];
}
const chunks = new Map();
function chunk(L, n) {
  if (chunks.has(n)) return;
  chunks.set(
    n,
    load('m/' + n + '.json').then(M => {
      if (!M) return;
      M.forEach((m, k) => {
        const i = n * 1000 + k;
        const s = songs.get(L.ids[i]);
        if (s && s.thin) {
          s.art = s.art || m[0];
          s.prev = m[1];
          s.dz = m[2];
          s.yt = m[3];
          s.thin = false;
        }
        L.med[i] = m;
      });
      tick.value++;
    }),
  );
}
function shelf(j) {
  const P = { n: 0, id: [], name: [], alias: [], cc: [], count: [], top: [], song: [], at: new Map() };
  const L = {
    n: 0,
    got: 1, // files that have arrived, of `parts`
    parts: j.parts,
    hayA: [],
    ids: [],
    title: [],
    by: [],
    year: [],
    gen: [],
    pop: [],
    cc: [],
    hayT: [],
    at: new Map(),
    med: [],
    genres: j.genres,
    ccs: j.ccs,
    word: '',
    sv: '',
    words: j.words,
    artists: P,
  };
  L.row = i => {
    const m = L.med[i],
      met = songs.get(L.ids[i]),
      o =
        (met?.pop && met) ||
        keep({
          id: L.ids[i],
          title: L.title[i],
          artist: L.by[i].map(k => P.name[k]).join(', '),
          aids: L.by[i].map(k => P.id[k]),
          year: L.year[i],
          genres: L.gen[i].map(k => j.genres[k]).filter(g => g[0] !== '~'),
          tags: L.gen[i].map(k => j.genres[k]),
          art: '',
          prev: '',
          dz: 0,
          yt: '',
          pop: L.pop[i],
          cc: j.ccs[L.cc[i]] || '',
          sv: parseInt(L.sv[i], 16),
          thin: true,
        });
    if (o.thin) {
      if (m) {
        o.art = o.art || m[0];
        o.prev = m[1];
        o.dz = m[2];
        o.yt = m[3];
        o.thin = false;
      } else chunk(L, Math.floor(i / 1000));
    }
    return o;
  };
  L.pic = i => {
    const m = L.med[i];
    if (m) return m[0];
    if (i >= 0) chunk(L, Math.floor(i / 1000));
    return '';
  };
  return L;
}
/* How the songs of the library sound, their keys and what they are about (ui/mood.jsx), in the library's order. Fetched when somebody
   asks for it. */
export const moods = signal(null);
let moodP = null;
export const sounds = () =>
  (moodP ||= load('mood.json').then(
    j => {
      const sets = {};
      moods.value = {
        ...j,
        /* the places in the library of the songs about something, each written as the distance from the one before */
        about: t => {
          if (!sets[t] && j.ab[t]) {
            let i = -1;
            sets[t] = new Set(j.ab[t].map(d => (i += d)));
          }
          return sets[t];
        },
      };
    },
    () => (moodP = null),
  ));
/* Adds artists and songs a few thousand at a time, so the page stays smooth while the rest of the library arrives. */
async function rows(L, j) {
  const P = L.artists,
    [name, alias, also] = [j.artist, j.alias, j.also].map(x => x.split('\n')),
    aid = j.aid ? j.aid.split(' ') : [];
  for (let i = 0; i < aid.length; i++) {
    if (i && i % 6000 === 0) await new Promise(r => setTimeout(r));
    L.hayA.push([name[i], alias[i], also[i]].filter(Boolean).map(fold).join(' '));
    P.at.set(aid[i], P.id.length);
    P.id.push(aid[i]);
    P.name.push(name[i]);
    P.alias.push(alias[i]);
    P.cc.push(j.acc[i]);
    P.count.push(j.acount[i]);
    P.top.push(j.atop[i]);
    P.song.push(-1);
  }
  const ids = j.id.split(' '),
    title = j.title.split('\n'),
    rom = j.rom.split('\n'),
    at0 = L.n;
  for (let i = 0; i < ids.length; i++) {
    if (i && i % 6000 === 0) await new Promise(r => setTimeout(r));
    L.hayT[at0 + i] = fold(title[i]) + (rom[i] ? ' ' + rom[i] : '');
    L.at.set(ids[i], at0 + i);
    const a = j.by[i][0];
    if (a != null && P.song[a] < 0) P.song[a] = at0 + i;
  }
  for (const [k, v] of [
    ['ids', ids],
    ['title', title],
    ['by', j.by],
    ['year', j.year],
    ['gen', j.gen],
    ['pop', j.pop],
    ['cc', j.cc],
  ])
    L[k] = at0 ? L[k].concat(v) : v;
  L.word += j.word;
  L.sv += j.sv;
  L.n = at0 + ids.length;
  P.n = P.id.length;
}
/* A row from the library index may have no sound address yet; the song's own file has. */
export async function fill(s) {
  if (!s.thin) return s;
  const L = lib.value,
    i = L?.at.get(s.id);
  if (i != null) {
    chunk(L, Math.floor(i / 1000));
    await chunks.get(Math.floor(i / 1000));
    L.row(i);
    return s;
  }
  const r = await songInfo(s.id);
  if (r) {
    s.thin = false;
    for (const k of ['art', 'prev', 'dz', 'yt']) s[k] = s[k] || r.song[k];
  }
  return s;
}

/* A heart, or the log of what was heard, keeps a song's name and little else. Whoever shows such a song asks for the rest here; what is
   asked for in one moment goes to the server together. */
export const filled = signal(0); // goes up when some have arrived
let want = new Set();
export function complete(L) {
  const first = !want.size;
  for (const s of L) if (s.sv === undefined && !s.asked && /^[0-9a-z]{10}$/.test(s.id)) want.add(s);
  for (const s of want) s.asked = true;
  if (first && want.size) setTimeout(send, 20);
}
async function send() {
  const L = [...want],
    part = async P => {
      try {
        const r = await fetch('/api/songs', { method: 'POST', body: JSON.stringify({ ids: P.map(s => s.id) }) });
        if (!r.ok) return;
        const got = new Map((await r.json()).songs);
        for (const s of P) {
          const t = got.get(s.id);
          if (!t) continue;
          keep({ ...song(t), id: s.id });
          s.thin = false;
        }
        filled.value++;
      } catch (e) {}
    };
  want = new Set();
  for (let i = 0; i < L.length; i += 300)
    await Promise.all(
      [0, 100, 200]
        .map(k => L.slice(i + k, i + k + 100))
        .filter(P => P.length)
        .map(part),
    );
}

/* Every word must be found, in the title or in the artist's name; short words only where a word begins. `more` are songs the server
   found deeper in the library. */
export function searchLib(q, { songs: ns = 30, artists: na = 12 } = {}, more = []) {
  const L = lib.value,
    f = fold(q);
  if (!L || !f) return { songs: [], artists: [] };
  const typed = f.split(' ').slice(0, 8),
    rest = typed.filter(w => w !== 'the'), // "the carpenters" are Carpenters, "the pixies" Pixies
    words = rest.length ? rest : typed,
    b = rest.length ? f.replace(/^the /, '') : f,
    W = words.length,
    all = (1 << W) - 1,
    has = (h, w) => {
      if (w.length > 2) return h.includes(w);
      for (let i = h.indexOf(w); i >= 0; i = h.indexOf(w, i + 1)) if (!i || h[i - 1] === ' ') return true;
      return false;
    };
  const mask = h => {
      let m = 0;
      for (let k = 0; k < W; k++) if (has(h, words[k])) m |= 1 << k;
      return m;
    },
    rank = h =>
      h === f || h === b || h === 'the ' + b
        ? 4
        : h.startsWith(f) || h.startsWith(b)
          ? 3
          : (' ' + h).includes(' ' + b)
            ? 2
            : 1,
    /* A title that is just what was typed counts for much, and how well known the song is counts for more: "moonlight sonata" is
       Beethoven's before it is anybody's who took the name. */
    close = h => [0, 14, 28, 40, 62][rank(h)];
  const am = new Uint8Array(L.artists.n),
    A = [];
  for (let i = 0; i < L.artists.n; i++) {
    const m = (am[i] = mask(L.hayA[i]));
    if (m === all) A.push([i, rank(L.hayA[i]) * 40 + L.artists.count[i] ** 0.5 * 3 + (L.artists.top[i] || 0) * 0.6]);
  }
  A.sort((a, b) => b[1] - a[1]);
  const near = new Set(A.slice(0, 40).map(x => x[0])),
    whole = h => (' ' + h + ' ').includes(' ' + b + ' '), // the artist's name itself, not a word here and a word there
    named = new Set(A.filter(x => whole(L.hayA[x[0]])).map(x => x[0])),
    S = [];
  for (let i = 0; i < L.n; i++) {
    let m = 0;
    for (const a of L.by[i]) m |= am[a];
    const t = mask(L.hayT[i]);
    const v =
      t === all
        ? close(L.hayT[i]) + L.pop[i]
        : (t | m) !== all
          ? 0
          : L.by[i].some(a => named.has(a))
            ? 74 + L.pop[i] * 0.7
            : m === all
              ? L.by[i].some(a => near.has(a))
                ? 12 + L.pop[i] * 0.8
                : 0
              : 60 + L.pop[i];
    if (v) S.push([i, v]);
  }
  for (const s of more)
    if (!L.at.has(s.id)) {
      const t = mask(fold(s.title)),
        m = mask(fold(s.artist));
      // one found by another name or spelling comes after the plain matches
      S.push([
        s,
        t === all
          ? close(fold(s.title)) + s.pop
          : whole(fold(s.artist)) || s.aids.some(a => named.has(L.artists.at.get(a)))
            ? 74 + s.pop * 0.7
            : (t | m) === all && m !== all
              ? 60 + s.pop
              : 10 + s.pop * 0.8,
      ]);
    }
  S.sort((a, b) => b[1] - a[1]);
  const far = new Map(); // artists of songs from the server, whom the page does not hold yet
  for (const s of more) {
    const N = s.aids.length > 1 ? s.artist.split(', ') : [s.artist];
    if (N.length === s.aids.length)
      s.aids.forEach((id, k) => {
        if (L.artists.at.has(id) || mask(fold(N[k])) !== all) return;
        const a = far.get(id) || { id, name: N[k], cc: k ? '' : s.cc, n: 0, pic: -1, art: s.art };
        far.set(id, { ...a, n: a.n + 1, art: a.art || s.art });
      });
  }
  return {
    songs: S.slice(0, ns).map(x => (typeof x[0] === 'number' ? L.row(x[0]) : x[0])),
    artists: [
      ...A.slice(0, na).map(([i]) => ({
        id: L.artists.id[i],
        name: L.artists.name[i],
        alias: L.artists.alias[i],
        cc: L.ccs[L.artists.cc[i]] || '',
        n: L.artists.count[i],
        pic: L.artists.song[i],
        art: more.find(s => s.art && s.aids.includes(L.artists.id[i]))?.art,
      })),
      ...far.values(),
    ].slice(0, na),
  };
}
