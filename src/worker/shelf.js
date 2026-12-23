/* The library as the Worker reads it: the same small files the page uses, kept in memory while this object is awake. */
import { DATA } from './generated.js';
import { Kitchen } from '../shared/cook.js';
import { patient } from '../shared/apple.js';
import { fold, song, flag, bucket, bare, forms, sounds, bones, alike } from '../shared/model.js';
export class Shelf {
  constructor(env) {
    this.env = env;
    this.F = new Map();
    this.kitchen = new Kitchen(p => this.file(p));
  }
  file(p) {
    if (!this.F.has(p)) {
      if (this.F.size > 48) this.F.delete(this.F.keys().next().value);
      this.F.set(
        p,
        this.env.ASSETS.fetch(new Request(`https://site/d/${DATA}/${p}`))
          .then(r => (r.ok ? r.json() : null))
          .catch(() => {
            this.F.delete(p);
            return null;
          }),
      );
    }
    return this.F.get(p);
  }
  core() {
    return this.kitchen.core();
  }
  async song(id) {
    id = String(id || '').replace(/^s_/, '');
    const b = /^[a-z0-9]{6,14}$/.test(id) ? await this.file(`s/${bucket(id)}.json`) : null,
      r = b && b[id];
    if (r?.to) return this.song(r.to); // it was joined to another
    return r ? { ...r, song: song(r.t) } : null;
  }
  async artist(id) {
    id = String(id || '').replace(/^a_/, '');
    const b = /^[a-z0-9]{6,14}$/.test(id) ? await this.file(`a/${bucket(id)}.json`) : null,
      r = b && b[id];
    if (r?.to) return this.artist(r.to);
    return r ? { ...r, id, songs: r.s.map(song) } : null;
  }
  /* One long line of text per song, best known first: id, title, artists, year, country, how well known. A search reads it
     straight through and loads only the songs that are needed. */
  text() {
    return (this.T ||= Promise.all(
      ['find.txt', 'find2.txt'].map(f =>
        this.env.ASSETS.fetch(new Request(`https://site/d/${DATA}/${f}`)).then(r => r.text()),
      ),
    ));
  }
  async lines(q, { limit = 20, cc = '', from = 0, to = 0, known = false } = {}) {
    const W = fold(q).split(' ').filter(Boolean);
    if (!W.length) return [];
    const f = W.join(' '),
      key = [...W].sort((a, b) => b.length - a.length)[0],
      out = [];
    for (const T of await this.text()) {
      let i = 0,
        seen = 0;
      while (seen < 8000 && (i = T.indexOf(key, i)) >= 0) {
        const a = T.lastIndexOf('\n', i) + 1,
          z = T.indexOf('\n', i);
        i = z < 0 ? T.length : z; // the next look starts on the next line
        seen++;
        const [id, t, ar, year, c, pop] = T.slice(a, i).split('\t'),
          h = ' ' + t.replaceAll('|', ' ') + ' ' + ar + ' ';
        let v = 0;
        for (const w of W) {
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
        v += forms.includes(f) ? 9 : t.startsWith(f) ? 4 : 0;
        v += ar.split(' / ').includes(f) ? 9 : ar.startsWith(f) ? 5 : 0;
        out.push({ id, forms, a: ar, y, cc: c, pop: +pop, v: v + +pop / 16 });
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
    return (await Promise.all(L.map(x => this.song(x.id)))).filter(Boolean);
  }
  /* An artist by name: the lines of the one meant, not of everyone with that word in the name. In a line the artists and their
     other names stand apart with " / ". */
  async byArtist(name, o = {}) {
    const f = fold(name),
      bare = n => n.replace(/^the /, '');
    if (!f) return [];
    const L = (await this.lines(name, { limit: 500, ...o })).filter(l => (' ' + l.a + ' ').includes(' ' + f + ' ')),
      best = (a, b) => b.pop - a.pop,
      own = L.filter(l => l.a.split(' / ').some(n => bare(n) === bare(f)));
    if (own.length) return own.sort(best);
    const N = new Map();
    for (const l of L)
      for (const n of l.a.split(' / '))
        if ((' ' + n + ' ').includes(' ' + f + ' '))
          N.set(n, (N.get(n) || 0) + l.pop + (n.startsWith(f + ' ') ? 40 : 0));
    const who = [...N].sort((a, b) => b[1] - a[1])[0]?.[0];
    return who ? L.filter(l => l.a.split(' / ').includes(who)).sort(best) : [];
  }
  /* "Artist - Title" or a song id, to one song of the library, or null. The title has to be the same in one of its forms, or nearly
     so among the songs of that artist; a wrong song is worse than none. */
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
        : [['', ref]];
    let hit = null;
    for (const [by, title] of ways) {
      const T = forms(title).map(bare),
        same = l => l.forms.some(x => T.includes(bare(x))),
        his = by ? madeBy(by) : () => true;
      if (!T.length) continue;
      hit = (await this.lines(fold(by + ' ' + title), { limit: 40 })).find(l => same(l) && his(l));
      for (const f of forms(title).slice(0, 2))
        hit ||= (await this.lines(f, { limit: 400 })).find(l => same(l) && his(l));
      if (hit) break;
    }
    if (!hit && rest) {
      /* known by its composer, or by a singer we do not name: only when one song alone has that title */
      const f = forms(rest).pop(),
        long = /[a-z]/.test(f) ? f.length > 9 && f.includes(' ') : f.length > 3,
        L = long ? (await this.lines(f, { limit: 60 })).filter(l => l.forms.includes(f)) : [];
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
    return hit ? (await this.song(hit.id))?.song || null : null;
  }
  /* Outside the library: does Apple's catalogue have it, or Deezer's when Apple has no time for us (it answers our server seldom)?
     For songs an agent asks for that we do not hold. */
  async outside(artist, title, cc = 'us') {
    const ft = fold(title),
      fa = fold(artist),
      near = (name, by, more) => {
        const t = fold(name),
          a = fold(by);
        let v = t === ft ? 5 : t.startsWith(ft) || ft.startsWith(t) ? 3.5 : t.includes(ft) && ft.length > 3 ? 2 : 0;
        if (!v) return 0;
        v +=
          a === fa
            ? 5
            : a.includes(fa) || fa.includes(a)
              ? 4
              : fa.split(' ').some(w => w.length > 3 && a.includes(w))
                ? 2
                : 0;
        return /karaoke|tribute|made famous|originally performed/i.test(name + by + more) ? v - 8 : v;
      },
      best = (L, of) => {
        let b = null,
          bv = 6.9;
        for (const x of L || []) {
          const v = near(...of(x));
          if (v > bv) {
            bv = v;
            b = x;
          }
        }
        return b;
      };
    for (const c of new Set([String(cc || 'us').toLowerCase(), 'us']))
      try {
        const r = await patient(
          `https://itunes.apple.com/search?media=music&entity=song&limit=10&country=${c}&term=${encodeURIComponent(artist + ' ' + title)}`,
        );
        if (!r.ok) continue;
        const x = best((await r.json()).results, x => [x.trackName, x.artistName, x.collectionName]);
        if (x)
          return {
            ap: x.trackId,
            title: tidy(x.trackName),
            artist: x.artistName,
            year: +String(x.releaseDate || '').slice(0, 4) || 0,
            art: artRef(x.artworkUrl100),
            prev: prevRef(x.previewUrl),
          };
      } catch (e) {}
    try {
      const r = await patient(`https://api.deezer.com/search?limit=10&q=${encodeURIComponent(artist + ' ' + title)}`),
        x = best((await r.json()).data, x => [x.title, x.artist?.name, x.album?.title]);
      if (x) {
        const m = x.md5_image || x.album?.md5_image;
        return { dz: x.id, title: tidy(x.title), artist: x.artist.name, year: 0, art: m ? 'dz:' + m : '', prev: '' };
      }
    } catch (e) {}
    return null;
  }
}
/* Whether a line's song is by the artist someone wrote down: one of several named together, or the name with more or less around it. */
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
/* The same library for a room. On the free plan one piece of work may open fifty files, and a long playlist needs more. So a
   room asks the desk, many things in one question, and each question has fifty of its own. */
export class RemoteShelf extends Shelf {
  constructor(env) {
    super(env);
    this.R = new Map();
    this.Q = [];
  }
  get desk() {
    return this.env.DESKS.get(this.env.DESKS.idFromName('desk'));
  }
  file(p) {
    if (!this.F.has(p)) {
      if (this.F.size > 60) this.F.delete(this.F.keys().next().value);
      this.F.set(
        p,
        new Promise((ok, no) => {
          this.Q.push([p, ok, no]);
          if (this.Q.length === 1) setTimeout(() => this.flush(), 0);
        }).catch(() => {
          this.F.delete(p);
          return null;
        }),
      );
    }
    return this.F.get(p);
  }
  flush() {
    const L = this.Q.splice(0);
    for (let i = 0; i < L.length; i += 24) {
      const part = L.slice(i, i + 24);
      this.desk.texts(part.map(x => x[0])).then(
        T => part.forEach((x, k) => x[1](T[k] ? JSON.parse(T[k]) : null)),
        e => part.forEach(x => x[2](e)),
      );
    }
  }
  async songs(ids) {
    const id = ids.map(i => String(i || '').replace(/^s_/, '')),
      want = [...new Set(id)].filter(i => !this.R.has(i)),
      P = [];
    for (let i = 0; i < want.length; i += 40) {
      const part = want.slice(i, i + 40);
      P.push(this.desk.songs(part).then(L => L.forEach((r, k) => this.R.set(part[k], r))));
    }
    await Promise.all(P);
    return id.map(i => this.R.get(i) || null);
  }
  async song(id) {
    return (await this.songs([id]))[0];
  }
  async resolveAll(refs) {
    const out = [],
      P = [];
    for (let i = 0; i < refs.length; i += 24)
      P.push(
        this.desk.resolveAll(refs.slice(i, i + 24)).then(L =>
          L.forEach((r, k) => {
            out[i + k] = r;
            if (r) this.R.set(r.song.id, r);
          }),
        ),
      );
    await Promise.all(P);
    return refs.map((_, i) => out[i] || null);
  }
  async resolve(ref) {
    return (await this.resolveAll([ref]))[0]?.song || null;
  }
  byArtist(name, o) {
    return this.desk.byArtist(name, o);
  }
  /* Songs that have one of these words in the title. Two words a call: the desk may open fifty files at a time. */
  async titled(words) {
    const P = [];
    for (let i = 0; i < words.length; i += 2) P.push(this.desk.titled(words.slice(i, i + 2)));
    const L = (await Promise.all(P)).flat().filter(Boolean);
    for (const r of L) this.R.set(r.song.id, r);
    return L.map(r => r.song);
  }
  /* [{artist, title, cc}] looked up outside the library, twenty-four at most. */
  async outsideAll(L) {
    const out = [],
      P = [];
    for (let i = 0; i < Math.min(24, L.length); i += 8)
      P.push(
        this.desk.outsideAll(L.slice(i, i + 8)).then(R =>
          R.forEach((r, k) => {
            out[i + k] = r;
          }),
        ),
      );
    await Promise.all(P);
    return L.map((_, i) => out[i] || null);
  }
}
/* A title as people know it: "Rain", not "Rain (Remastered 2009)" or "Rain (feat. Somebody)". */
const tidy = t =>
  String(t || '')
    .replace(/\s*[([](?:feat\.?|ft\.?|with (?=[A-Z0-9])(?!You\b|Me\b))[^)\]]*[)\]]/g, '')
    .replace(/\s*[([][^)\]]*\b(?:re-?master(?:ed)?|album version|radio edit|explicit|mono|stereo)\b[^)\]]*[)\]]/gi, '')
    .replace(/\s+-\s+(?:\d{4}\s+)?(?:digital\s+)?re-?master.*$/i, '')
    .trim() || t;
export const artRef = u => {
  const m = /thumb\/([^/]+)\/v4\/..\/..\/..\/([0-9a-f-]{36})\/(.+)\/\d+x\d+/.exec(u || '');
  if (m) return `${m[1]}/${m[2].replace(/-/g, '')}/${m[3]}`;
  const n = /\/image\/thumb\/(.+)\/\d+x\d+/.exec(u || '');
  return n ? '~' + n[1] : '';
};
export const prevRef = u => {
  const m = /itunes-assets\/AudioPreview(\d*)\/v4\/..\/..\/..\/([0-9a-f-]{36})\/mzaf_(\d+)\.(.+)$/.exec(u || '');
  if (m) return `${m[1]}/${m[2].replace(/-/g, '')}/${m[3]}${m[4] === 'plus.aac.p.m4a' ? '' : '/' + m[4]}`;
  const n = /audio-ssl\.itunes\.apple\.com\/itunes-assets\/(.+)$/.exec(u || '');
  return n ? '~' + n[1] : '';
};
export { flag };
