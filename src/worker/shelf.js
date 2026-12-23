/* The library as the Worker reads it: the same small files the page uses, kept in memory while this object is awake. */
import { DATA } from './generated.js';
import { Kitchen } from '../shared/cook.js';
import { patient } from '../shared/apple.js';
import { fold, song, flag, bucket, sounds, alike } from '../shared/model.js';
export class Shelf {
  constructor(env) {
    this.env = env;
    this.F = new Map();
    this.kitchen = new Kitchen(p => this.file(p));
  }
  file(p) {
    if (!this.F.has(p)) {
      if (this.F.size > 90) this.F.delete(this.F.keys().next().value);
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
  async text() {
    return (this.T ||= this.env.ASSETS.fetch(new Request(`https://site/d/${DATA}/find.txt`)).then(r => r.text()));
  }
  async lines(q, { limit = 20, cc = '', from = 0, to = 0 } = {}) {
    const T = await this.text(),
      W = fold(q).split(' ').filter(Boolean);
    if (!W.length) return [];
    const f = W.join(' '),
      key = [...W].sort((a, b) => b.length - a.length)[0],
      out = [];
    let i = 0,
      seen = 0,
      last = -1;
    while (seen < 8000 && (i = T.indexOf(key, i)) >= 0) {
      const a = T.lastIndexOf('\n', i) + 1,
        z = T.indexOf('\n', i);
      i = z < 0 ? T.length : z;
      if (a === last) continue;
      last = a;
      seen++;
      const [id, t, ar, year, c, pop] = T.slice(a, i).split('\t'),
        h = ' ' + t + ' ' + ar + ' ';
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
      v += t === f ? 9 : t.startsWith(f) ? 4 : 0;
      v += ar.startsWith(f) ? 6 : 0;
      out.push({ id, t, a: ar, y, cc: c, pop: +pop, v: v + +pop / 16 });
      if (z < 0) break;
    }
    return out.sort((a, b) => b.v - a.v).slice(0, limit);
  }
  async find(q, o = {}) {
    const L = await this.lines(q, { limit: 20, ...o });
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
  /* "Artist - Title" or a song id, to one song of the library. */
  async resolve(ref) {
    if (ref && typeof ref === 'object') ref = ref.id || [ref.artist, ref.title].filter(Boolean).join(' - ');
    ref = String(ref || '').trim();
    if (/^(s_)?[0-9a-z]{10}$/.test(ref)) {
      const r = await this.song(ref);
      if (r) return r.song;
    }
    const m = ref.split(/\s+[-–—]\s+/),
      A = m.length > 1 ? fold(m[0]) : '',
      t = fold(m.length > 1 ? m.slice(1).join(' ') : ref);
    if (!t) return null;
    const ok = (l, a, b) =>
      (l.t === b || l.t.startsWith(b + ' ') || b.startsWith(l.t + ' ')) &&
      (!a ||
        l.a.includes(a) ||
        a.includes(l.a) ||
        a.split(' ').some(w => w.length > 3 && (' ' + l.a + ' ').includes(' ' + w + ' ')));
    let L = await this.lines((A + ' ' + t).trim(), { limit: 14 }),
      hit = L.find(l => ok(l, A, t)) || (A && L.find(l => ok(l, t, A)));
    if (!hit && A) {
      L = await this.lines(t, { limit: 60 });
      hit = L.find(l => ok(l, A, t));
    }
    if (!hit && A) {
      L = await this.lines(t + ' ' + A.split(' ')[0], { limit: 3 });
      if (L.length === 1) hit = L[0];
    }
    if (!hit && A) {
      /* the same song spelled another way: "Vulindlela" and "Vuli Ndlela" */
      const q = sounds(t);
      let best = q.length > 5 ? 0.84 : 0.99;
      for (const l of await this.byArtist(m[0])) {
        const v = alike(sounds(l.t), q);
        if (v > best) {
          best = v;
          hit = l;
        }
      }
    }
    return hit ? (await this.song(hit.id))?.song || null : null;
  }
  /* Outside the library: does Apple's catalogue have it? Used for songs an agent asks for that we do not hold. */
  async apple(artist, title, cc = 'us') {
    try {
      for (const c of [...new Set([String(cc || 'us').toLowerCase(), 'us'])]) {
        const r = await patient(
          `https://itunes.apple.com/search?media=music&entity=song&limit=10&country=${c}&term=${encodeURIComponent(artist + ' ' + title)}`,
        );
        if (!r.ok) continue;
        const j = await r.json(),
          ft = fold(title),
          fa = fold(artist);
        let best = null,
          bv = 0;
        for (const x of j.results || []) {
          const t = fold(x.trackName),
            a = fold(x.artistName);
          let v = t === ft ? 5 : t.startsWith(ft) || ft.startsWith(t) ? 3.5 : t.includes(ft) && ft.length > 3 ? 2 : 0;
          if (!v) continue;
          v +=
            a === fa
              ? 5
              : a.includes(fa) || fa.includes(a)
                ? 4
                : fa.split(' ').some(w => w.length > 3 && a.includes(w))
                  ? 2
                  : 0;
          if (/karaoke|tribute|made famous|originally performed/i.test(x.trackName + x.artistName + x.collectionName))
            v -= 8;
          if (v > bv) {
            bv = v;
            best = x;
          }
        }
        if (best && bv >= 7)
          return {
            ap: best.trackId,
            title: best.trackName,
            artist: best.artistName,
            year: +String(best.releaseDate || '').slice(0, 4) || 0,
            art: artRef(best.artworkUrl100),
            prev: prevRef(best.previewUrl),
          };
      }
    } catch (e) {}
    return null;
  }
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
  /* [{artist, title, cc}] looked up in Apple's catalogue, twenty-four at most. */
  async appleAll(L) {
    const out = [],
      P = [];
    for (let i = 0; i < Math.min(24, L.length); i += 8)
      P.push(
        this.desk.appleAll(L.slice(i, i + 8)).then(R =>
          R.forEach((r, k) => {
            out[i + k] = r;
          }),
        ),
      );
    await Promise.all(P);
    return L.map((_, i) => out[i] || null);
  }
}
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
