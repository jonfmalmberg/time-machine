/* The Worker. It answers five things and leaves every other file to Cloudflare's static hosting:
   the page itself (so a shared link shows what it links to), /api/rooms (playlists), /api/now (today's charts), /api/sound (a song's
   half minute, for phones that cannot ask Apple) and /mcp (outside agents). */
import { DATA } from './generated.js'; // first: it also sets the library's newest year
import { Room } from './room.js';
import { Desk } from './desk.js';
import { newId } from './mcp.js';
import { Files } from './files.js';
import { artRef } from './outside.js';
import { artUrl, bucket } from '../shared/model.js';
import { appleSearch, names, ofDeezer, pickDeezer } from '../shared/apple.js';
export { Room, Desk, Files };
const DB = {
  live: ['https://gbexturopkketdzeopdf.supabase.co', 'sb_publishable_rHZ5oxuln5GwfI1GktnHsw_ttp0e1-r'],
  dev: ['https://wpuowfaqrkgjqavhavcj.supabase.co', 'sb_publishable_SnXygi9HXus_5GjIel4eWw_SxMS6aiI'],
};
const json = (x, status = 200, h = {}) => Response.json(x, { status, headers: { 'Cache-Control': 'no-store', ...h } }),
  bad = (t, s = 400) => json({ error: t }, s);
const who = async r => {
  const b = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(
      'wmtm' + (r.headers.get('CF-Connecting-IP') || '') + new Date().toISOString().slice(0, 10),
    ),
  );
  return [...new Uint8Array(b)]
    .slice(0, 8)
    .map(x => x.toString(16).padStart(2, '0'))
    .join('');
};
const ID = /^[A-Za-z0-9]{12}$/;
/* Playlists can also be read and marked from the player inside a chat, which runs at another address. There is no sign-in on
   these routes and nothing private behind them: the playlist's own address is the key. */
const open = r => {
  if (r.status === 101) return r;
  const o = new Response(r.body, r);
  o.headers.set('Access-Control-Allow-Origin', '*');
  o.headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  o.headers.set('Access-Control-Allow-Headers', 'Content-Type');
  o.headers.set('Access-Control-Max-Age', '86400');
  return o;
};

async function rooms(request, env, url) {
  const [, , , id, act] = url.pathname.split('/'),
    body = async () => {
      const t = await request.text();
      if (t.length > 40000) throw new Error('too long');
      return t ? JSON.parse(t) : {};
    };
  if (!id) {
    if (request.method !== 'POST') return bad('Not found', 404);
    if (env.LIMIT && !(await env.LIMIT.limit({ key: 'new' + (await who(request)) })).success)
      return bad('That is a lot of playlists in one minute. Wait a moment.', 429);
    const b = await body(),
      n = newId(),
      room = env.ROOMS.get(env.ROOMS.idFromName(n));
    if (b.songs || b.chapters) {
      const r = await room.open(n, {
        ...b,
        agent: '',
        chapters: b.chapters || [{ title: b.title || 'Songs', songs: b.songs }],
      });
      await room.hand('house');
      return json({ id: n, doc: { ...r.doc, agent: 'house' }, miss: r.miss });
    }
    if (!String(b.text || '').trim()) return bad('Say what it should be.');
    return json({ id: n, doc: await room.start(n, b) });
  }
  if (!ID.test(id)) return bad('Not found', 404);
  const room = env.ROOMS.get(env.ROOMS.idFromName(id));
  if (act === 'live') return room.fetch(request);
  if (request.method === 'GET' && !act) {
    const d = await room.read();
    return d ? json(d) : bad('No such playlist', 404);
  }
  if (request.method === 'DELETE' && !act) {
    await room.wipe();
    return json({ ok: true });
  }
  if (request.method !== 'POST') return bad('Not found', 404);
  const b = await body();
  if (act === 'mark') return json((await room.mark(String(b.id), b)) || {});
  if (act === 'review') {
    if (env.LIMIT && !(await env.LIMIT.limit({ key: 'rev' + (await who(request)) })).success)
      return bad('One moment, then send again.', 429);
    const d = await room.review(b.text, b.by);
    return d ? json({ ok: true, state: d.state }) : bad('No such playlist', 404);
  }
  if (act === 'edit') {
    const r = await room.edit(b, 'listener');
    return r ? json({ ok: true, miss: r.miss, added: r.added }) : bad('No such playlist', 404);
  }
  if (act === 'flow') {
    if (env.LIMIT && !(await env.LIMIT.limit({ key: 'rev' + (await who(request)) })).success)
      return bad('One moment, then try again.', 429);
    const d = await room.order();
    return d ? json({ ok: true, state: d.state }) : bad('No such playlist', 404);
  }
  if (act === 'hand') {
    const d = await room.hand(b.to);
    return d ? json({ ok: true }) : bad('No such playlist', 404);
  }
  return bad('Not found', 404);
}

/* Today's most played songs in a country, from Apple's public feed, kept for three hours. */
async function now(cc, ctx) {
  cc = cc.toLowerCase();
  if (!/^[a-z]{2}$/.test(cc)) return bad('Not found', 404);
  const key = new Request('https://cache.site/now/' + cc),
    hit = await caches.default.match(key);
  if (hit) return hit;
  const r = await fetch(`https://rss.marketingtools.apple.com/api/v2/${cc}/music/most-played/50/songs.json`);
  let songs = [];
  if (r.ok) {
    const j = await r.json();
    songs = (j.feed?.results || []).map(x => ({
      id: 'ap' + x.id,
      title: x.name,
      artist: x.artistName,
      ap: +x.id,
      art: artRef(x.artworkUrl100),
      year: +String(x.releaseDate || '').slice(0, 4) || 0,
    }));
  }
  const out = json({ songs }, 200, { 'Cache-Control': `public, max-age=${songs.length ? 10800 : 3600}` });
  ctx.waitUntil(caches.default.put(key, out.clone()));
  return out;
}

/* Half a minute of a song the library has no sound for, on behalf of a page that cannot find it itself: Apple first, then Deezer.
   What is found at Apple is kept a month, and that a song is not there a day; Deezer's addresses run out after some minutes. */
async function sound(request, env, ctx, url) {
  const q = (k, n) => (url.searchParams.get(k) || '').trim().slice(0, n),
    s = { title: q('t', 160), artist: q('a', 160), cc: /^[A-Z]{2}$/.test(q('c', 2)) ? q('c', 2) : '' },
    dz = /^\d{1,12}$/.test(q('d', 12)) ? q('d', 12) : '',
    home = /^[A-Z]{2}$/.test(request.cf?.country || '') ? request.cf.country : '';
  if (!s.title || !s.artist) return bad('Say which song.');
  const key = new Request('https://cache.site/sound?' + new URLSearchParams({ ...s, home })),
    hit = await caches.default.match(key);
  if (hit) return hit;
  if (!(await env.DESKS.get(env.DESKS.idFromName('desk')).may('sound' + (await who(request)), 60, 6e4)))
    return bad('One moment, then try again.', 429);
  let f = await appleSearch(s, home);
  const said = f !== undefined;
  const ask = async path => {
    try {
      const r = await fetch('https://api.deezer.com/' + path);
      return r.ok ? await r.json() : {};
    } catch (e) {
      return {};
    }
  };
  if (!f && dz) {
    const x = await ask('track/' + dz);
    if (x.preview) f = ofDeezer(x);
  }
  for (const a of names(s))
    f ||= pickDeezer((await ask('search?limit=10&q=' + encodeURIComponent(a + ' ' + s.title))).data, s, a);
  if (!f && !said) return bad('Nobody is answering just now.', 503);
  const age = !f ? 86400 : f.from === 'deezer' ? 300 : 2592000,
    { at, ...rest } = f || { none: true },
    out = json(rest, 200, { 'Cache-Control': 'public, max-age=' + age });
  ctx.waitUntil(caches.default.put(key, out.clone()));
  return out;
}

/* Songs beyond the best known ones a page keeps for itself, for the search field. */
async function find(request, env, ctx, url) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  if (q.length < 2) return bad('Say what to look for.');
  const key = new Request('https://cache.site/find?' + new URLSearchParams({ q: q.toLowerCase(), v: DATA })),
    hit = await caches.default.match(key);
  if (hit) return hit;
  const desk = env.DESKS.get(env.DESKS.idFromName('desk'));
  if (!(await desk.may('find' + (await who(request)), 240, 6e4))) return bad('One moment, then try again.', 429);
  const out = json({ songs: await desk.find(q) }, 200, { 'Cache-Control': 'public, max-age=3600' });
  ctx.waitUntil(caches.default.put(key, out.clone()));
  return out;
}

/* What a shared link should say in a chat app. */
const NAME = 'World Music Time Machine';
let CORE = null;
async function about(path, env) {
  const [, a, b, c] = path.split('/'),
    file = async p => {
      const r = await env.ASSETS.fetch(new Request(`https://site/d/${DATA}/${p}`));
      return r.ok ? r.json() : null;
    },
    entry = async (kind, id) => {
      const r = (await file(`${kind}/${bucket(id)}.json`))?.[id];
      return r?.to ? entry(kind, r.to) : r; // one that was joined to another
    };
  if (a === 'p' || a === 'listen') {
    if (!ID.test(b || '')) return null;
    const d = await env.ROOMS.get(env.ROOMS.idFromName(b)).read();
    return d
      ? {
          t: d.title,
          d: `${d.songs.length} songs${d.for ? ` for ${d.for}` : ''}. Listen, keep what fits, send the rest back.`,
          art: d.songs.find(s => s.s[6])?.s[6],
        }
      : null;
  }
  if (a === 'song' && b) {
    const x = await entry('s', b);
    return x
      ? {
          t: `${x.t[1]} by ${x.t[2]}`,
          d: [x.t[4], 'Hear it on the World Music Time Machine.'].filter(Boolean).join('. '),
          art: x.t[6],
        }
      : null;
  }
  if (a === 'artist' && b) {
    const x = await entry('a', b);
    return x ? { t: x.name, d: `${x.s.length} songs to hear.`, art: x.s.find(t => t[6])?.[6] } : null;
  }
  if (a === 'place' || a === 'globe' || a === 'genre' || a === 'now') {
    CORE ||= await file('names.json');
    if (!CORE) return null;
    if (a === 'genre') return CORE.g[b] ? { t: CORE.g[b][0], d: CORE.g[b][1], art: CORE.g[b][2] } : null;
    if (a !== 'globe' && CORE.c[b])
      return {
        t: `${CORE.c[b][0]}${c ? ', ' + c : a === 'now' ? ' today' : ''}`,
        d: c ? `What ${CORE.c[b][0]} was listening to in ${c}.` : `The music of ${CORE.c[b][0]}, year by year.`,
        art: CORE.c[b][1],
      };
  }
  return (
    {
      history:
        b === 'china'
          ? {
              t: 'Music history, told from China',
              d: 'Nine short chapters, from the scholar’s strings to the internet, with the songs playing as you read.',
            }
          : b === 'africa'
            ? {
                t: 'Music history, told from Africa',
                d: 'Nine short chapters, from the griots of Mali to amapiano, with the songs playing as you read.',
              }
            : { t: 'How music moved', d: 'Eleven short chapters, with the songs playing as you read.' },
      tree: { t: 'The family tree of music', d: 'Every genre, what it came from and what it led to.' },
      connect: { t: 'Connect your own agent', d: 'Let Claude or another assistant make playlists here with you.' },
      life: { t: 'A life in songs', d: 'Say where you lived and when, and hear it.' },
    }[a] || null
  );
}

async function page(request, env, url) {
  const res = await env.ASSETS.fetch(new Request(new URL('/index.html', url)));
  if (request.method !== 'GET' || !res.ok) return res;
  let m = null;
  try {
    if (url.pathname !== '/') m = await about(decodeURI(url.pathname), env);
  } catch (e) {}
  const img = m?.art ? artUrl(m.art, 1000).replace('.webp', '.jpg') : url.origin + '/share.jpg',
    set = v => ({
      element(e) {
        e.setAttribute('content', v);
      },
    });
  const h = new HTMLRewriter()
    .on('meta[property="og:url"]', set(url.origin + url.pathname))
    .on('meta[property="og:image"],meta[name="twitter:image"]', set(img));
  if (m)
    h.on('title', {
      element(e) {
        e.setInnerContent(`${m.t} · ${NAME}`);
      },
    })
      .on('meta[property="og:title"],meta[name="twitter:title"]', set(m.t))
      .on('meta[property="og:description"],meta[name="twitter:description"],meta[name="description"]', set(m.d))
      .on('meta[name="twitter:card"]', set(m.art ? 'summary' : 'summary_large_image'));
  const out = h.transform(res);
  return new Response(out.body, {
    status: 200,
    headers: {
      ...Object.fromEntries(out.headers),
      'Cache-Control': 'no-cache',
      ...(/^\/(p|listen|admin|you)\b/.test(url.pathname) ? { 'X-Robots-Tag': 'noindex' } : {}),
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url),
      p = url.pathname;
    try {
      if (p === '/mcp') {
        const r = new Request(request);
        r.headers.set('X-Who', await who(request));
        r.headers.set('X-Site', url.origin);
        return env.DESKS.get(env.DESKS.idFromName('desk')).fetch(r);
      }
      if (p.startsWith('/api/rooms'))
        return open(
          request.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await rooms(request, env, url),
        );
      if (p.startsWith('/api/now/')) return await now(p.slice(9), ctx);
      if (p === '/api/sound') return open(await sound(request, env, ctx, url));
      if (p === '/api/find') return await find(request, env, ctx, url);
      if (p === '/api/missing' && request.method === 'POST') {
        if (env.LIMIT && !(await env.LIMIT.limit({ key: 'miss' + (await who(request)) })).success)
          return bad('One moment, then try again.', 429);
        const b = await request.json();
        return json(
          await env.DESKS.get(env.DESKS.idFromName('desk')).missing(
            [
              {
                artist: b.artist,
                title: b.title,
                year: b.year,
                place: b.place,
                why: b.why || 'Missing, reported by a visitor',
              },
            ],
            'visitor',
          ),
        );
      }
      if (p === '/api/health') return json({ ok: true, data: DATA });
      if (p.startsWith('/api/')) return bad('Not found', 404);
      if (/\.[a-z0-9]{2,12}$/i.test(p) && p !== '/index.html') {
        const r = await env.ASSETS.fetch(request);
        return r.status === 404
          ? new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })
          : r;
      }
      return await page(request, env, url);
    } catch (e) {
      console.error(p, e?.stack || e);
      return p.startsWith('/api/')
        ? bad(
            e?.message === 'too long' ? 'That is too long.' : 'Something went wrong here. Try again.',
            e?.message === 'too long' ? 413 : 500,
          )
        : env.ASSETS.fetch(new Request(new URL('/index.html', url)));
    }
  },
  /* Once a day: a small question to the accounts database, so the free project is not put to sleep for want of use. */
  async scheduled(ev, env, ctx) {
    ctx.waitUntil(
      Promise.all(
        Object.values(DB).map(([u, k]) =>
          fetch(`${u}/rest/v1/rpc/awake`, {
            method: 'POST',
            headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' },
            body: '{}',
          }).catch(() => {}),
        ),
      ),
    );
  },
};
