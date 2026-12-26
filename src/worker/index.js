/* The Worker. It answers nine things and leaves every other file to Cloudflare's static hosting:
   the page itself (so a shared link shows what it links to), /api/rooms (playlists), /api/party (listening rooms), /api/now (today's charts), /api/new (what artists put
   out lately), /api/sound (a song's half minute, for phones that cannot ask Apple), /api/bell and /api/ring (a sign on a friend's phone), /mcp (outside agents) and the addresses with which an agent signs in (connect.js). */
import { DATA } from './generated.js'; // first: it also sets the library's newest year
import { Room, rpc } from './room.js';
import { Party } from './party.js';
import { Desk } from './desk.js';
import { newId } from './ids.js';
import { Bells, tell } from './bell.js';
import { CONNECT, connect } from './connect.js';
import { Files } from './files.js';
import { RemoteShelf, Shelf } from './shelf.js';
import { artRef } from './outside.js';
import { NOW, artUrl, bucket } from '../shared/model.js';
import { appleSearch, names, ofDeezer, pickDeezer } from '../shared/apple.js';
import { names as people } from '../shared/both.js';
export { Room, Party, Desk, Bells, Files };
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
/* Playlists can also be opened from the player inside a chat, which runs at another address. There is no sign-in on these routes: a
   playlist's key says what may be done with it (room.js). */
const open = r => {
  if (r.status === 101) return r;
  const o = new Response(r.body, r);
  o.headers.set('Access-Control-Allow-Origin', '*');
  o.headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  o.headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Key');
  o.headers.set('Access-Control-Max-Age', '86400');
  return o;
};

/* What a page may ask of a playlist: the act in room.js, and what goes along. */
const ACTS = {
  mark: b => [String(b.id), b],
  review: b => [b.text, b.by],
  edit: b => [b, 'listener'],
  flow: () => [],
  hand: b => [b.to, b.name],
  host: b => [b],
  share: b => [b],
  ear: b => [b],
  round: b => [b],
  enter: b => [b],
  together: () => [],
};
async function rooms(request, env, url) {
  const [, , , id, act, what] = url.pathname.split('/'),
    body = async () => {
      const t = await request.text();
      if (t.length > 60000) throw new Error('too long');
      return t ? JSON.parse(t) : {};
    },
    few = async k => !env.LIMIT || (await env.LIMIT.limit({ key: k + (await who(request)) })).success;
  if (!id) {
    if (request.method !== 'POST') return bad('Not found', 404);
    if (!(await few('new'))) return bad('That is a lot of playlists in one minute. Wait a moment.', 429);
    const b = await body(),
      n = newId(),
      room = env.ROOMS.get(env.ROOMS.idFromName(n));
    if (b.songs || b.chapters) {
      const r = await room.open(n, {
        ...b,
        agent: '',
        chapters: b.chapters || [{ title: b.title || 'Songs', songs: b.songs }],
      });
      return json({ id: n, key: r.key, doc: r.doc, miss: r.miss, other: r.other || 0 });
    }
    if (b.kind === 'both') {
      if (!Array.isArray(b.legs) || !b.legs.length) return bad('Say first where you lived, and when.');
      return json({ id: n, ...(await room.gather(n, b)) });
    }
    if (!String(b.text || '').trim()) return bad('Say what it should be.');
    return json({ id: n, ...(await (b.agent ? room.blank(n, b) : room.start(n, b))) });
  }
  if (!ID.test(id)) return bad('Not found', 404);
  const room = env.ROOMS.get(env.ROOMS.idFromName(id)),
    key = request.headers.get('X-Key') || '',
    ask = async (what, ...a) => {
      const r = await room.ask(key, what, ...a);
      return r.none
        ? bad('No such playlist', 404)
        : r.shut
          ? json({ error: r.sees ? 'Only its maker can do that.' : 'This playlist is private.', shut: true }, 403)
          : r.v;
    };
  if (act === 'live') return room.fetch(request);
  if (request.method === 'GET' && !act) {
    const d = await ask('read');
    return d instanceof Response ? d : json(d);
  }
  if (act === 'voice' && request.method === 'GET') {
    const v = await ask('voice', String(what || '').slice(0, 14));
    if (v instanceof Response) return v;
    return v.sound
      ? new Response(v.sound, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' } })
      : bad('Nothing is recorded there', 404);
  }
  if (act === 'voice' && request.method === 'POST') {
    const b = new Uint8Array(await request.arrayBuffer());
    if (b.length > 6e5 || b.length < 200) return bad('That is no recording.');
    const h = k => request.headers.get(k) || '',
      v = await ask('record', String(what || '').slice(0, 14), { v: h('X-Voice'), m: h('X-Seal') }, b);
    return v instanceof Response ? v : json({ ok: !!v.ok });
  }
  if (request.method === 'DELETE' && !act) {
    const d = await ask('wipe');
    return d instanceof Response ? d : json({ ok: true });
  }
  if (request.method !== 'POST' || !Object.hasOwn(ACTS, act || '')) return bad('Not found', 404);
  const b = await body();
  if ((act === 'review' || act === 'flow') && !(await few('rev'))) return bad('One moment, then try again.', 429);
  if (act === 'round' && !(await few('ear'))) return bad('One moment, then try again.', 429);
  if ((act === 'round' || act === 'enter') && (!Array.isArray(b.legs) || !b.legs.length))
    return bad('Say first where you lived, and when.');
  const v = await ask(act === 'flow' ? 'order' : act, ...ACTS[act](b));
  if (v instanceof Response) return v;
  if (act === 'mark' || act === 'share' || act === 'round') return json(v || {});
  if (act === 'edit') return json({ ok: true, miss: v.miss, added: v.added, other: v.other || 0 });
  return json({ ok: true, state: v.state });
}

/* The first round by ear (shared/ear.js), before a playlist for a life is made. */
async function ear(request, env) {
  if (env.LIMIT && !(await env.LIMIT.limit({ key: 'ear' + (await who(request)) })).success)
    return bad('One moment, then try again.', 429);
  const t = await request.text();
  if (t.length > 20000) return bad('That is too long.');
  const b = JSON.parse(t);
  if (!Array.isArray(b.legs) || !b.legs.length) return bad('Say first where they lived, and when.');
  return json(await env.DESKS.get(env.DESKS.idFromName('desk')).ear(b));
}

/* Listening rooms (party.js): opened here, and looked at by whoever has the address before they come in. Everything else goes over the live
   connection. */
async function party(request, env, url) {
  const [, , , id, act] = url.pathname.split('/'),
    few = async k => !env.LIMIT || (await env.LIMIT.limit({ key: k + (await who(request)) })).success;
  if (!id) {
    if (request.method !== 'POST') return bad('Not found', 404);
    if (!(await few('new'))) return bad('That is a lot of rooms in one minute. Wait a moment.', 429);
    const t = await request.text();
    if (t.length > 4000) return bad('That is too long.');
    const n = newId();
    return json(await env.PARTIES.get(env.PARTIES.idFromName(n)).start(n, { ...(t ? JSON.parse(t) : {}), dj: null }));
  }
  if (!ID.test(id)) return bad('Not found', 404);
  const p = env.PARTIES.get(env.PARTIES.idFromName(id));
  if (act === 'live') return p.fetch(request);
  if (request.method === 'GET' && !act) {
    const d = await p.look();
    return d ? json(d) : bad('No such room', 404);
  }
  /* the evening as a playlist, for whoever asks: each gets one of their own */
  if (request.method === 'POST' && act === 'keep') {
    if (!(await few('new'))) return bad('One moment, then try again.', 429);
    const d = await p.songs();
    if (!d) return bad('No such room', 404);
    if (!d.chapters.length) return bad('Nothing has been played yet.');
    const n = newId(),
      r = await env.ROOMS.get(env.ROOMS.idFromName(n)).open(n, { ...d, agent: '' });
    return json({ id: n, key: r.key, doc: r.doc });
  }
  return bad('Not found', 404);
}

/* Starts a run of the person's own task at Claude (docs: platform.claude.com, "Trigger a routine through the API"). A page may not call that
   address itself, so it is passed on from here. The address is built from the task's number alone, so nothing else can be reached this
   way, and neither the token nor the words are kept or written down. */
async function helper(request, env) {
  if (env.LIMIT && !(await env.LIMIT.limit({ key: 'help' + (await who(request)) })).success)
    return bad('One moment, then try again.', 429);
  const b = await request.json().catch(() => ({})),
    task = /\btrig_[A-Za-z0-9]{10,60}\b/.exec(String(b.url || ''))?.[0],
    token = /^sk-ant-[\w-]{20,300}$/.exec(String(b.token || '').trim())?.[0];
  if (!task) return bad('That is not the address of a task. It has “trig_” in it.');
  if (!token) return bad('That is not a token of a task. It begins with “sk-ant-”.');
  const r = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${task}/fire`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: String(b.text || '').slice(0, 8000) }),
      signal: AbortSignal.timeout(20000),
    }).catch(() => null),
    j = await r?.json().catch(() => ({}));
  if (r?.ok)
    return json({
      ok: true,
      url: /^https:\/\/claude\.ai\//.test(j.claude_code_session_url || '') ? j.claude_code_session_url : '',
    });
  return bad(
    {
      400: 'Claude would not start: the task may be paused.',
      401: 'Claude did not accept the token. Make a new one and paste it in Settings.',
      403: 'Your plan at Claude does not allow this.',
      404: 'Claude knows no such task.',
      429: 'Claude has started too many runs this hour. Try again later.',
    }[r?.status] || 'Claude does not answer just now. Try again.',
    502,
  );
}

/* Today's most played songs in a country, from Apple's public feed, kept for three hours. A song that the library has comes with its record
   (`t`), and so with its video, its year and its page. */
/* The sign on a friend's phone (bell.js). /api/bell gives the site's key and takes the address of a device that wants to be told; /api/ring
   is asked right after somebody has written. A friend who has the conversation open has read it a few seconds later, and is not told. */
async function bell(request, env, url, ctx) {
  const B = env.BELLS.get(env.BELLS.idFromName('all')),
    id = url.pathname.split('/')[3] || '',
    few = async k => !env.LIMIT || (await env.LIMIT.limit({ key: k + (await who(request)) })).success;
  if (url.pathname === '/api/ring' && request.method === 'POST') {
    const token = /^Bearer (\S+)$/.exec(request.headers.get('Authorization') || '')?.[1],
      { to } = await request.json();
    if (!token || !to) return bad('Sign in first.', 401);
    if (await few('ring'))
      ctx.waitUntil(
        (async () => {
          await new Promise(ok => setTimeout(ok, 6000));
          const r = await rpc(env, 'ring', { name: String(to).slice(0, 24) }, token),
            m = r.ok && (await r.json());
          if (m?.bells?.length) await B.ring(m.bells, tell(m), url.origin);
        })().catch(e => console.warn('ring', e.message)),
      );
    return json({ ok: true });
  }
  if (request.method === 'GET' && !id) return json({ key: await B.key() });
  if (request.method === 'POST' && !id) {
    if (!(await few('bell'))) return bad('One moment, then try again.', 429);
    const n = await B.add(await request.json());
    return n ? json({ id: n }) : bad('This browser gave an address that is not known here.');
  }
  if (request.method === 'DELETE' && /^[A-Za-z0-9]{24}$/.test(id)) {
    await B.drop(id);
    return json({ ok: true });
  }
  return bad('Not found', 404);
}
async function now(cc, env, ctx) {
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
    const desk = env.DESKS.get(env.DESKS.idFromName('desk')),
      parts = [0, 24, 48].map(i => songs.slice(i, i + 24)).filter(L => L.length),
      R = await Promise.all(parts.map(L => desk.resolveAll(L.map(s => `${s.artist} - ${s.title}`)))).catch(() => []);
    R.flat().forEach((r, i) => {
      if (r && !r.other) songs[i].t = r.t;
    });
  }
  const out = json({ songs }, 200, { 'Cache-Control': `public, max-age=${songs.length ? 10800 : 3600}` });
  ctx.waitUntil(caches.default.put(key, out.clone()));
  return out;
}

/* What the artists somebody follows have put out lately: {new: {artist's key: [record]}}, each record with its songs (releases.js). Whoever has died
   puts out nothing new, whatever a label does. What the library knows from earlier years is an old song on a new single, or a best-of. */
const FRESH = 72000; // seconds
async function releases(request, env, ctx, url) {
  const ids = [...new Set((url.searchParams.get('a') || '').split(','))]
      .filter(i => /^[0-9a-z]{10}$/.test(i))
      .slice(0, 12),
    cc = (/^[A-Z]{2}$/.test(request.cf?.country || '') ? request.cf.country : 'US').toLowerCase(),
    at = i => new Request(`https://cache.site/new/${cc}/${i}?v=${DATA}`),
    out = {};
  await Promise.all(
    ids.map(async i => {
      const hit = await caches.default.match(at(i));
      if (hit) out[i] = await hit.json();
    }),
  );
  const ask = ids.filter(i => !out[i]);
  if (!ask.length) return json({ new: out });
  if (!(await env.DESKS.get(env.DESKS.idFromName('desk')).may('new' + (await who(request)), 20, 6e4)))
    return bad('One moment, then try again.', 429);
  const shelf = new RemoteShelf(env, ctx.exports.Files),
    A = await Promise.all(ask.map(i => shelf.record('a', i).catch(() => null))),
    lives = ask
      .map((i, k) => [i, A[k]])
      .filter(([, r]) => r?.ap && !(r.person && (r.e ? r.e < NOW : r.b && r.b < NOW - 95))),
    L = lives.length
      ? await ctx.exports.Files.releases(
          lives.map(([, r]) => r.ap),
          cc,
        )
      : [];
  if (!L) return json({ new: out }); // Apple did not answer: asked again the next time
  const S = L.flat().flatMap(r => r.songs.slice(0, 12)),
    K = await shelf.resolveAll(S.map(s => `${s.artist} - ${s.title}`)).catch(() => []),
    ours = new Map(S.map((s, i) => [s.id, K[i] && !K[i].other ? K[i] : null]));
  ask.forEach(i => (out[i] = []));
  lives.forEach(([i], k) => {
    out[i] = L[k]
      .map(r => {
        const known = r.songs.map(s => ours.get(s.id)).filter(Boolean),
          old = known.filter(x => x.song.year && x.song.year < new Date(r.at).getUTCFullYear() - 1);
        return old.length * 2 > known.length || (old.length && r.kind === 'Single')
          ? null
          : { ...r, songs: r.songs.map(s => (ours.get(s.id) ? { ...s, t: ours.get(s.id).t } : s)) };
      })
      .filter(Boolean);
  });
  for (const i of ask)
    ctx.waitUntil(caches.default.put(at(i), json(out[i], 200, { 'Cache-Control': 'public, max-age=' + FRESH })));
  return json({ new: out });
}

/* Half a minute of a song the library has no sound for, on behalf of a page that cannot find it itself: Apple first, then Deezer.
   What is found at Apple is kept a month, and that a song is not there a day; Deezer's addresses run out after some minutes. */
async function sound(request, env, ctx, url) {
  const q = (k, n) => (url.searchParams.get(k) || '').trim().slice(0, n),
    s = { title: q('t', 160), artist: q('a', 160), cc: /^[A-Z]{2}$/.test(q('c', 2)) ? q('c', 2) : '' },
    dz = /^\d{1,12}$/.test(q('d', 12)) ? q('d', 12) : '',
    home = /^[A-Z]{2}$/.test(request.cf?.country || '') ? request.cf.country : '';
  if (!s.title || !s.artist) return bad('Say which song.');
  /* a record from before 1926 plays whole, from the Internet Archive */
  const old =
    /^[a-z0-9]{10}$/.test(q('i', 10)) &&
    (await new Shelf(env, ctx.exports.Files).song(q('i', 10)).catch(() => null))?.ia;
  if (old)
    return json(
      { url: 'https://archive.org/download/' + old.split('/').map(encodeURIComponent).join('/'), from: 'archive' },
      200,
      { 'Cache-Control': 'public, max-age=86400' },
    );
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

/* The records of up to 120 songs, for a page that knows them only by name: [[id asked for, record]]. */
async function records(request, env, ctx) {
  const b = await request.json().catch(() => ({})),
    ids = (Array.isArray(b.ids) ? b.ids : []).filter(i => /^[0-9a-z]{10}$/.test(i)).slice(0, 120);
  if (!(await env.DESKS.get(env.DESKS.idFromName('desk')).may('songs' + (await who(request)), 240, 6e4)))
    return bad('One moment, then try again.', 429);
  const R = await new Shelf(env, ctx.exports.Files).songs(ids);
  return json({ songs: ids.map((id, i) => [id, R[i]?.t || null]) });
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
    const { v: d, shut } = await env.ROOMS.get(env.ROOMS.idFromName(b)).ask('', 'read');
    if (shut) return { t: 'A private playlist', d: 'It opens for the person who made it.' };
    if (d?.state === 'gather')
      return {
        t: `${people(d.with.map(p => p.name))} ${d.with.length > 1 ? 'want' : 'wants'} to make a playlist with you`,
        d: 'Each of you says which songs were yours. One list is made of that.',
      };
    return d
      ? {
          t: d.title,
          d: `${d.songs.length} songs${d.for ? ` for ${d.for}` : ''}. Listen, and see where they come from.`,
          art: d.songs.find(s => s.s[6])?.s[6],
        }
      : null;
  }
  if (a === 'room' && ID.test(b || '')) {
    const d = await env.PARTIES.get(env.PARTIES.idFromName(b)).look();
    return d
      ? {
          t: d.title,
          d:
            d.state === 'over'
              ? 'This evening is over.'
              : 'Come in, ask the DJ for songs, and vote on what comes next.',
          art: d.now?.[6],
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
  if (a === 'place' || a === 'globe' || a === 'genre' || a === 'now' || (a === 'loved' && b)) {
    CORE ||= await file('names.json');
    if (!CORE) return null;
    if (a === 'loved')
      return CORE.c[b]
        ? {
            t: `Loved in ${CORE.c[b][0]}`,
            d: 'The songs its people put into their own lists most.',
            art: CORE.c[b][1],
          }
        : null;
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
      authorize: { t: 'Connect an assistant', d: 'Let your assistant put playlists into your account.' },
      loved: {
        t: 'Loved at home',
        d: 'One song from every country: the one its people put into their own lists most.',
      },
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
      ...(/^\/(p|listen|admin|you|authorize)\b/.test(url.pathname) ? { 'X-Robots-Tag': 'noindex' } : {}),
      /* nobody may put the page where a person says yes inside a page of their own */
      ...(url.pathname === '/authorize'
        ? {
            'X-Frame-Options': 'DENY',
            'Content-Security-Policy': "frame-ancestors 'none'",
            'Referrer-Policy': 'no-referrer',
          }
        : {}),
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
      if (CONNECT.test(p)) return await connect(request, env, url);
      if (p.startsWith('/api/rooms'))
        return open(
          request.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await rooms(request, env, url),
        );
      if (p.startsWith('/api/party')) return await party(request, env, url);
      if (p === '/api/helper' && request.method === 'POST') return await helper(request, env);
      if (p.startsWith('/api/now/')) return await now(p.slice(9), env, ctx);
      if (p === '/api/new') return await releases(request, env, ctx, url);
      if (p === '/api/ear' && request.method === 'POST') return await ear(request, env);
      if (p === '/api/sound') return open(await sound(request, env, ctx, url));
      if (p === '/api/songs' && request.method === 'POST') return await records(request, env, ctx);
      if (p === '/api/find') return open(await find(request, env, ctx, url)); // the chat's player asks too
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
      if (p === '/api/ring' || p.startsWith('/api/bell')) return await bell(request, env, url, ctx);
      /* The country the question comes from, given back to the one who asks and written down nowhere: a song is sold under another
         number in each country's store. */
      if (p === '/api/where')
        return json({ cc: /^[A-Z]{2}$/.test(request.cf?.country || '') ? request.cf.country : '' });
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
