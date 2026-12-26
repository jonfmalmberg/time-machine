/* The library as the Worker reads it: the same small files the page uses, kept in memory while this object is awake. */
import { DATA } from './generated.js';
import { Kitchen } from '../shared/cook.js';
import { fold, song, bare, forms, version, tells, sounds, bones, alike } from '../shared/model.js';
const PART = 40, // files one call to files.js reads: a call may open fifty addresses
  ABROAD = 5; // songs one call looks for elsewhere, each of which may take nine questions
/* Askers of the same moment share one question of at most `size` things. A question that fails is asked again, and one that keeps
   failing is an error and never an empty answer: "not there" and "could not look" are different things to say. */
export const together = (size, ask) => {
  let Q = [];
  const go = (L, n) =>
      ask(L.map(x => x.k)).then(
        R => L.forEach((x, i) => x.ok(R[i] ?? null)),
        e => (n < 3 ? setTimeout(() => go(L, n + 1), 150 * 3 ** n) : L.forEach(x => x.no(e))),
      ),
    flush = () => {
      const L = Q;
      Q = [];
      for (let i = 0; i < L.length; i += size) go(L.slice(i, i + size), 0);
    };
  return k =>
    new Promise((ok, no) => {
      if (Q.push({ k, ok, no }) === 1) setTimeout(flush, 0);
    });
};
/* Kept while there is room; what failed is not kept. */
const keep = (M, k, max, make) => {
  if (!M.has(k)) {
    if (M.size >= max) M.delete(M.keys().next().value);
    const p = make();
    M.set(k, p);
    p.catch(() => M.get(k) === p && M.delete(k));
  }
  return M.get(k);
};
const AND = /^(?:and|or|&|y|et|und|och|e)$/i,
  SMALL =
    /^(?:a|an|my|our|his|her|their|in|on|at|it|this|that|these|those|when|what|to|for|women|men|girls|boys|ladies|children|kids|people|friends|female|male|young|old|new|unknown|different|various|local)\b/i;
export class Shelf {
  constructor(env, files) {
    this.env = env;
    this.files = files; // files.js
    this.F = new Map();
    this.R = new Map();
    this.texts = new Map();
    this.read = together(24, L => files.texts(L));
    this.one = {
      s: together(PART, L => files.records('s', L)),
      a: together(PART, L => files.records('a', L)),
    };
    this.kitchen = new Kitchen(p => this.file(p));
  }
  /* A file of the library, or null where there is none. */
  file(p) {
    return keep(this.F, p, 60, async () => {
      const t = await this.read(p);
      return t === null ? null : JSON.parse(t);
    });
  }
  core() {
    return this.kitchen.core();
  }
  async record(kind, id) {
    id = String(id || '').replace(/^[as]_/, '');
    if (!/^[a-z0-9]{6,14}$/.test(id)) return null;
    const r = await keep(this.R, kind + id, 2500, async () => {
      const t = await this.one[kind](id);
      return t === null ? null : JSON.parse(t);
    });
    return r?.to ? this.record(kind, r.to) : r && { ...r, id }; // "to": it was joined to another
  }
  async song(id) {
    const r = await this.record('s', id);
    return r && { ...r, song: song(r.t) };
  }
  songs(ids) {
    return Promise.all(ids.map(i => this.song(i)));
  }
  /* These songs, each with whom people put into the same lists as its singer (`be`, shared/ear.js). */
  async inCompany(songs) {
    const A = [...new Set(songs.map(s => s.aids[0]).filter(Boolean))],
      R = await Promise.all(A.map(a => this.record('a', a)));
    return songs.map(s => ({ ...s, be: (R[A.indexOf(s.aids[0])]?.be || []).slice(0, 8).map(b => b[0]) }));
  }
  async artist(id) {
    const r = await this.record('a', id);
    return r && { ...r, songs: r.s.map(song) };
  }
  /* [{artist, title, cc}] looked up outside the library. */
  async outsideAll(L) {
    const P = [];
    for (let i = 0; i < L.length; i += ABROAD) P.push(this.files.outside(L.slice(i, i + ABROAD)));
    return (await Promise.all(P)).flat();
  }
  async outside(artist, title, cc) {
    return (await this.outsideAll([{ artist, title, cc }]))[0];
  }
  /* One long line of text per song, best known first: id, title, artists, year, country, how well known, and for the concert hall
     the other names of the piece. A search reads it straight through and loads only the songs that are needed. */
  text() {
    const get = async (f, n = 0) => {
      try {
        const r = await this.env.ASSETS.fetch(new Request(`https://site/d/${DATA}/${f}`));
        if (!r.ok) throw new Error(`${f}: ${r.status}`);
        return await r.text();
      } catch (e) {
        if (n > 2) throw e;
        await new Promise(ok => setTimeout(ok, 200 * 3 ** n));
        return get(f, n + 1);
      }
    };
    return keep(this.texts, 'all', 1, async () => {
      const n = (await this.file('core.json')).finds;
      return Promise.all(Array.from({ length: n }, (_, i) => get(`find${i + 1}.txt`)));
    });
  }
  async lines(q, { limit = 20, cc = '', from = 0, to = 0, known = false } = {}) {
    const W = fold(q).split(' ').filter(Boolean);
    if (!W.length) return [];
    const f = W.join(' '),
      need = W.some(w => w !== 'the') ? W.filter(w => w !== 'the') : W, // "the carpenters" are Carpenters, "the pixies" Pixies
      key = [...need].sort((a, b) => b.length - a.length)[0],
      out = [];
    for (const T of await this.text()) {
      let i = 0,
        seen = 0;
      while (seen < 8000 && (i = T.indexOf(key, i)) >= 0) {
        const a = T.lastIndexOf('\n', i) + 1,
          z = T.indexOf('\n', i);
        i = z < 0 ? T.length : z; // the next look starts on the next line
        seen++;
        const [id, t, ar, year, c, pop, also] = T.slice(a, i).split('\t'),
          h = ' ' + t.replaceAll('|', ' ') + ' ' + ar + (also ? ' ' + also.replaceAll('|', ' ') : '') + ' ';
        let v = 0;
        for (const w of need) {
          const k = h.indexOf(w);
          if (k < 0) {
            v = -1;
            break;
          }
          v += h[k - 1] === ' ' ? 2 : 0.5;
        }
        if (v < 0) continue;
        const y = +year;
        if ((cc && c !== cc) || (from && (!y || y < from)) || (to && (!y || y > to))) continue;
        const forms = t.split('|');
        v += forms.includes(f) ? 9 : also?.split('|').includes(f) ? 7 : t.startsWith(f) ? 4 : 0;
        v += ar.split(' / ').includes(f) ? 9 : ar.startsWith(f) ? 5 : 0;
        out.push({ id, forms, a: ar, y, cc: c, pop: +pop, v: v + +pop / 16, also });
      }
    }
    return out.sort(known ? (a, b) => b.pop - a.pop : (a, b) => b.v - a.v).slice(0, limit);
  }
  /* The same when nothing is found, for a word written together or apart, with one letter or two: "vulindlela", "awaara hoon". */
  async loose(q, limit) {
    const w = fold(q)
        .replaceAll(' ', '')
        .replace(/(.)\1+/g, '$1'),
      out = [];
    if (w.length < 6 || w.length > 40) return out;
    const re = new RegExp('[\\t| ]' + [...w].map(c => c + '+ ?').join(''), 'g');
    for (const T of await this.text()) {
      re.lastIndex = 0;
      for (let m, n = 0; n < 200 && (m = re.exec(T)); n++) {
        const a = T.lastIndexOf('\n', m.index) + 1,
          z = T.indexOf('\n', m.index),
          [id, , , , , pop] = T.slice(a, z < 0 ? T.length : z).split('\t');
        out.push({ id, pop: +pop });
        if (z < 0) break;
        re.lastIndex = z;
      }
    }
    return out.sort((a, b) => b.pop - a.pop).slice(0, limit);
  }
  async find(q, o = {}) {
    let L = await this.lines(q, { limit: 20, ...o });
    if (!L.length) L = await this.loose(q, o.limit || 20);
    return (await this.songs(L.map(x => x.id))).filter(Boolean);
  }
  /* What comes closest to a name that was not found, for whoever asked to choose from: songs by that artist or composer that share words with
     the title, "Concerto Grosso Op. 6 No. 8 (Pastorale)", and without such an artist the songs that have most of its words. */
  async near(ref, n = 3) {
    const [by, ...more] = String(ref || '').split(/\s+[-–—]\s+/),
      W = [...new Set(fold(more.join(' ') || by).split(' '))].filter(w => w.length > 2 && !LITTLE.test(w)),
      shared = (l, who) =>
        W.filter(w => l.forms.some(f => (' ' + f).includes(' ' + w)) || (who && (' ' + l.a).includes(' ' + w))).length,
      best = (L, least, who) =>
        L.map(l => ({ l, k: shared(l, who) }))
          .filter(x => x.k >= least)
          .sort((a, b) => b.k - a.k || b.l.pop - a.l.pop);
    if (!W.length) return [];
    let L = more.length ? best(await this.byArtist(by), Math.max(1, W.length * 0.3)) : [];
    /* no artist is named, or none that we know: songs with any two of its longer words, the singer's name among them */
    const long = [...W].sort((a, b) => b.length - a.length).slice(0, 4);
    for (let i = 0; i < long.length && !L.length; i++)
      for (let j = i + 1; j < long.length && !L.length; j++)
        L = best(await this.lines(long[i] + ' ' + long[j], { limit: 40 }), Math.max(2, W.length * 0.5), true);
    return (await this.songs(L.slice(0, n).map(x => x.l.id))).filter(Boolean);
  }
  /* An artist by name: the lines of the one meant, not of everyone with that word in the name. In a line the artists and their
     other names stand apart with " / ". With `star`, as people talk: "Marley" is Bob Marley, though somebody unknown is called just that. */
  async byArtist(name, o = {}) {
    const bare = n => n.replace(/^the /, ''),
      f = bare(fold(name));
    if (!f) return [];
    const L = (await this.lines(name, { limit: 500, ...o })).filter(l => (' ' + l.a + ' ').includes(' ' + f + ' ')),
      best = (a, b) => b.pop - a.pop,
      own = L.filter(l => l.a.split(' / ').some(n => bare(n) === f));
    if (own.length && !o.star) return own.sort(best);
    const N = new Map();
    for (const l of L)
      for (const n of l.a.split(' / '))
        if ((' ' + n + ' ').includes(' ' + f + ' '))
          N.set(n, (N.get(n) || 0) + l.pop + (n.startsWith(f + ' ') ? 40 : 0));
    const [who, sum] = [...N].filter(n => bare(n[0]) !== f).sort((a, b) => b[1] - a[1])[0] || [];
    if (own.length && !(sum > 6 * own.reduce((a, l) => a + l.pop, 0))) return own.sort(best);
    return who ? L.filter(l => l.a.split(' / ').includes(who)).sort(best) : [];
  }
  /* The artists whose names a piece of a request begins with: "simon & garfunkel and cat stevens for a rainy day" is two of them. The longest name
     that is one counts. In small letters it has to be somebody known, since nearly every word is the name of some band. */
  async whose(text, no = () => false, titles = false) {
    const out = [],
      bare = n => fold(n).replace(/^the /, '');
    let W = text.trim().split(/\s+/);
    while (W[0] && out.length < 6) {
      let hit = null;
      for (let n = Math.min(6, W.length); n && !hit; n--) {
        const name = W.slice(0, n)
            .join(' ')
            .replace(/^["“«]+|[",:”»]+$/g, ''),
          big = /^(?:the |\d+ )?[\p{Lu}\p{Lo}\d]/u.test(name),
          alone = n === 1 && big && (/,$/.test(W[0]) || !/^\p{Lu}/u.test(W[1] || ''));
        if (!bare(name) || no(name) || (!big && SMALL.test(name))) continue;
        const L = await this.byArtist(name, { star: alone });
        if (!(L[0]?.pop >= (big ? 20 : 45))) continue;
        if (alone || L.some(l => l.a.split(' / ').some(x => bare(x) === bare(name)))) hit = { n, L };
      }
      /* "songs like Bohemian Rhapsody": whoever sings the best known song of that name */
      for (let n = Math.min(6, W.length); titles && n && !hit; n--) {
        const name = W.slice(0, n)
          .join(' ')
          .replace(/^["“«]+|[",:”»]+$/g, '');
        if (name.length < 5 || no(name)) continue;
        const L = (await this.lines(name, { limit: 60 })).filter(l => l.pop >= 60 && l.forms.includes(fold(name)));
        if (L.length) hit = { n, L: L.sort((a, b) => b.pop - a.pop).slice(0, 1) };
      }
      if (!hit) break;
      /* the one who is on most of their best known songs */
      const ids = (await this.songs(hit.L.slice(0, 5).map(l => l.id))).flatMap(r => r?.song?.aids || []),
        id = [...new Set(ids)].sort((a, b) => ids.filter(x => x === b).length - ids.filter(x => x === a).length)[0],
        r = id && (await this.artist(id));
      if (!r) break;
      out.push({ id, ...r });
      const more = /,$/.test(W[hit.n - 1]) || AND.test(W[hit.n] || '');
      W = more ? W.slice(hit.n + (AND.test(W[hit.n] || '') ? 1 : 0)) : [];
    }
    return out;
  }
  /* "Artist - Title" or a song id, to one song of the library, or null. The title has to be the same in one of its forms, or nearly
     so among the songs of that artist; a wrong song is worse than none. A title may name a recording, "(1981 Version)": that one is
     taken, and when only another recording is here the song says so in `other`. */
  async resolve(ref) {
    if (ref && typeof ref === 'object') ref = ref.id || [ref.artist, ref.title].filter(Boolean).join(' - ');
    ref = String(ref || '').trim();
    if (/^(s_)?[0-9a-z]{10}$/.test(ref)) {
      const r = await this.song(ref);
      if (r) return r.song;
    }
    const m = ref.split(/\s+[-–—]\s+/),
      rest = m.slice(1).join(' - '),
      ways = rest
        ? [
            [m[0], rest],
            [rest, m[0]],
          ]
        : [['', ref]],
      which = version(rest || ref);
    let hit = null;
    for (const [by, title] of ways) {
      const T = forms(title).map(bare),
        year = +(/[([](1[89]\d\d|20\d\d)[)\]]\s*$/.exec(title)?.[1] || 0),
        same = l => l.forms.some(x => T.includes(bare(x))),
        his = by ? madeBy(by) : () => true,
        /* of several recordings: the one named, else the one that is only the song, and nearest the year when one is given */
        rank = l =>
          (which.length ? 4 * tells(l.forms[0], which) : T.includes(bare(l.forms[0])) ? 2 : 0) +
          (year && l.y && Math.abs(l.y - year) < 2 ? 1 : 0),
        best = L => L.filter(l => same(l) && his(l)).reduce((a, l) => (a && rank(a) >= rank(l) ? a : l), null);
      if (!T.length) continue;
      hit = best(await this.lines(fold(by + ' ' + title), { limit: 40 }));
      for (const f of forms(title).slice(0, 2))
        if (!hit || (which.length && rank(hit) < 4)) {
          const h = best(await this.lines(f, { limit: 400 }));
          if (h && (!hit || rank(h) > rank(hit))) hit = h;
        }
      if (!hit && by)
        hit = piece((await this.lines(fold(by + ' ' + title), { limit: 200 })).filter(his), forms(title)[0]);
      if (hit) break;
    }
    if (!hit && rest) {
      /* known by its composer, or by a singer we do not name: only when one song alone has that title */
      const f = forms(rest).pop(),
        long = /[a-z]/.test(f) ? f.length > 9 && f.includes(' ') : f.length > 3,
        /* its name, not the words in brackets behind another: "My One and Only" is not "Lily (My One and Only)" */
        whole = l => l.forms.includes(f) && (l.forms.indexOf(f) < 2 || !/[a-z]/.test(l.forms[0])),
        L = long ? (await this.lines(f, { limit: 60 })).filter(whole) : [];
      if (new Set(L.map(l => l.a)).size === 1) hit = L[0];
    }
    if (!hit && !rest) hit = (await this.lines(ref, { limit: 5 })).find(l => l.forms[0].startsWith(fold(ref)));
    if (!hit && rest) {
      /* the same song spelled another way: "Vulindlela" and "Vuli Ndlela", "Alf Leila Wa Leila" and ألف ليلة وليلة */
      const q = sounds(forms(rest).pop()),
        b = bones(rest);
      let best = q.length > 11 ? 0.79 : q.length > 5 ? 0.84 : 0.99;
      for (const l of await this.byArtist(m[0]))
        for (const x of l.forms) {
          const written = /[\u0590-\u07ff]/.test(l.forms[0]) && /^[a-z0-9 ]+$/.test(x), // its consonants, in Latin letters
            v = written && b.length > 2 ? alike(bones(x), b) - (b.length < 5 ? 0.16 : 0) : alike(sounds(x), q);
          if (v > best) {
            best = v;
            hit = l;
          }
        }
      if (!hit) {
        /* a shorter name for it: "Перемен" for "Хочу перемен", when it is the only one of theirs with that word */
        const f = forms(rest)[0],
          L =
            f.length > 4
              ? (await this.byArtist(m[0])).filter(l => l.forms.some(x => has(x, f) && f.length >= x.length / 2))
              : [];
        if (L.length === 1) hit = L[0];
      }
    }
    const s = hit && (await this.song(hit.id))?.song;
    if (s && which.length && tells(fold(s.title), which) < 0.6) s.other = which.join(' ');
    return s || null;
  }
}
/* A piece of the concert hall has a long name on a record and a short one in a conversation: "Symphony No. 5 in C Minor, Op. 67: I. Allegro
   con brio", "Requiem Lacrimosa", "Moonlight Sonata". The short name has to stand in the long one or be another name of it. */
function piece(L, f) {
  const W = f.split(' ').filter(w => !/^(the|a|in|of|from|and)$/.test(w)),
    all = h => W.every(w => (' ' + h).includes(' ' + w)),
    rank = l => {
      const t = l.forms[0];
      return has(t, f)
        ? 4
        : all(t)
          ? 3
          : has(l.also.replaceAll('|', ' | '), f)
            ? 2
            : all(t + ' ' + l.also.replaceAll('|', ' '))
              ? 1
              : 0;
    };
  if (!W.length) return null;
  const R = L.filter(l => l.also !== undefined)
    .map(l => [rank(l), l])
    .filter(r => r[0]);
  return R.sort((a, b) => b[0] - a[0] || b[1].pop - a[1].pop)[0]?.[1] || null;
}
/* Whether a line's song is by the artist someone wrote down: one of several named together, or the name with more or less around it. */
/* Words that say nothing about which piece is meant. */
const LITTLE =
  /^(?:the|and|from|for|with|major|minor|flat|sharp|dur|moll|nos?|op|opus|arr|der|die|das|les|des|del|una|und)$/;
const has = (a, b) => (' ' + a + ' ').includes(' ' + b + ' '); // as whole words
const sorted = s => s.split(' ').sort().join(' ');
function madeBy(by) {
  const P = [
      by,
      ...by.split(/\s*(?:,|;|\/|&|\+|\bx\b|\band\b|\by\b|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b)\s*/i),
    ].map(p => bare(fold(p))),
    parts = [...new Set(P)].filter(p => p.length > 1),
    within = (a, b) => b.length > 3 && has(a, b);
  return l =>
    l.a
      .split(' / ')
      .map(bare)
      .some(n =>
        parts.some(
          p =>
            n === p ||
            within(n, p) ||
            within(p, n) ||
            sorted(n) === sorted(p) || // Hibari Misora, Misora Hibari
            n.split(' ').includes(p.replaceAll(' ', '')) || // Luo Dayou, Luo Da You
            alike(sounds(n), sounds(p)) > 0.85,
        ),
      );
}
/* The same library for a room, which leaves to the desk what needs the text of every title: that takes 25 MB of memory, and the desk
   has it at hand. */
export class RemoteShelf extends Shelf {
  get desk() {
    return this.env.DESKS.get(this.env.DESKS.idFromName('desk'));
  }
  got(r) {
    if (r) this.R.set('s' + r.song.id, Promise.resolve(r));
    return r;
  }
  async resolveAll(refs) {
    const P = [];
    for (let i = 0; i < refs.length; i += 24) P.push(this.desk.resolveAll(refs.slice(i, i + 24)));
    return (await Promise.all(P)).flat().map(r => this.got(r));
  }
  async resolve(ref) {
    return (await this.resolveAll([ref]))[0]?.song || null;
  }
  byArtist(name, o) {
    return this.desk.byArtist(name, o);
  }
  async near(ref, n) {
    return (await this.desk.near(ref, n)).map(r => this.got(r));
  }
  /* Songs that have one of these words in the title. */
  async titled(words) {
    return (await this.desk.titled(words)).map(r => this.got(r).song);
  }
}
