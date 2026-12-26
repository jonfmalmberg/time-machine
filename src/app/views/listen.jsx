/* Home. One tap and something is playing. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { Globe } from '../ui/globe.js';
import { Icon } from '../ui/icons.jsx';
import { KeepAll } from '../ui/keep.jsx';
import { Art, Pic, Flag, Sec, Mosaic, SongRow, SongList, Lazy, useLoad, useNear, Skeleton, Spin } from '../ui/kit.jsx';
import { Avatar } from '../ui/shell.jsx';
import { PlayPair } from '../ui/ways.jsx';
import { core, country, genre, genreInfo, keep } from '../core/data.js';
import { artUrl, flag, NOW, song } from '../../shared/model.js';
import { isDark, year, rooms, born, ago, shape } from '../core/store.js';
import * as P from '../core/player.js';
import { go } from '../core/router.js';
import { track } from '../core/track.js';
import { log } from '../core/passport.js';
import { lately } from '../core/party.js';
import { FromFriends } from './friends.jsx';
import { LovedRail } from './loved.jsx';
import { NewRail } from './artists.jsx';
import { heatArray, listFor, playPlace, surprise, zoomFor, placeCtx } from './globe.jsx';

const spot = signal(null); // {iso, year, songs}: what the front globe is turned to
async function tune(iso, y) {
  if (spot.value?.iso !== iso || spot.value.year !== y) spot.value = { iso, year: y, songs: [] }; // where and when at once, its songs after
  const songs = await listFor(iso, y, 40);
  spot.value = { iso, year: y, songs };
  return songs;
}

/* The front globe: large and half below the edge, or whole at the left on a phone held sideways. */
const FRONT = {
  wide: () => ({ z: 1.5, pad: { t: 60, b: -150 } }),
  flat: () => ({ z: 1.02, pad: { t: 12, b: 6, x: -innerWidth * 0.22 } }),
  tall: () => ({ z: 1.32, pad: { t: 44, b: -60 } }),
};
function Hero() {
  const cv = useRef(),
    g = useRef(null),
    c = core.value,
    s = spot.value,
    [spinning, set] = useState(false),
    ctx = P.context.value,
    mine = s && ctx?.kind === 'place' && ctx.iso === s.iso && ctx.year === s.year && P.now.value;
  useEffect(() => {
    const M = c.moments,
      first = !spot.value;
    const start = first
      ? M[Math.floor(Math.random() * Math.min(M.length, 14))]
      : { c: spot.value.iso, y: spot.value.year };
    const o = country(start.c),
      F = FRONT[shape.value]();
    const G = (g.current = new Globe(cv.current, {
      lon: o.lon - (first ? 42 : 0),
      lat: Math.max(-30, Math.min(38, o.lat * 0.8)),
      z: F.z,
      minZ: 0.9,
      maxZ: 4,
      light: !isDark(),
      interactive: false,
      spin: 0,
      dpr: shape.value === 'wide' ? 1.5 : 2,
      pad: F.pad,
    }));
    if (!G.failed) {
      G.setHeat(heatArray(start.y));
      G.sel = o.i + 1;
      if (first)
        G.fly({ lat: Math.max(-34, Math.min(42, o.lat * 0.86)), lon: o.lon, z: G.z }, 2600, () => {
          if (g.current === G) G.spin = 0;
        });
    }
    if (first) tune(start.c, start.y);
    return () => G.destroy();
  }, []);
  useEffect(() => {
    if (g.current && !g.current.failed) {
      Object.assign(g.current, FRONT[shape.value]());
      g.current.size();
    }
  }, [shape.value]);
  useEffect(() => {
    if (g.current && !g.current.failed) {
      g.current.light = isDark() ? 0 : 1;
      g.current.wake();
    }
  }, [isDark()]);
  async function spin() {
    if (spinning) return;
    set(true);
    const n = surprise(),
      o = country(n.iso),
      G = g.current;
    track('random', { p: n.iso, y: n.year });
    if (G && !G.failed) {
      G.setHeat(heatArray(n.year));
      G.sel = 0;
      const d = ((o.lon - G.lon + 540) % 360) - 180;
      G.lon -= 0;
      G.fly({ lat: Math.max(-34, Math.min(42, o.lat * 0.86)), lon: o.lon, z: G.z }, 1900, () => {
        G.sel = o.i + 1;
        G.wake();
      });
    }
    year.value = n.year;
    const L = await tune(n.iso, n.year);
    if (L.length) P.play(L, 0, placeCtx(n.iso, n.year), true);
    setTimeout(() => set(false), 900);
  }
  const o = s && country(s.iso),
    five = s ? s.songs.filter((x, i, A) => x.art && A.findIndex(y => y.art === x.art) === i).slice(0, 5) : [];
  return (
    <div class="hero">
      <canvas ref={cv} aria-hidden="true" />
      <div class="hbar">
        <h1 class="vh">World Music Time Machine</h1>
        <span class="grow" />
        <Avatar />
      </div>
      <div class="say">
        <a class="fan" href={s ? `/place/${s.iso}/${s.year}` : null} aria-hidden="true" tabIndex={-1}>
          {five.map(x => (
            <Art key={x.id} s={x} size={54} r={11} px={160} eager />
          ))}
        </a>
        <a class="yr num" href={s ? `/place/${s.iso}/${s.year}` : null}>
          {s ? s.year : ' '}
        </a>
        <a class="pl" href={s ? `/place/${s.iso}/${s.year}` : null}>
          {o ? (
            <>
              <Flag iso={s.iso} /> {o.name}
            </>
          ) : (
            ' '
          )}
        </a>
        <div class="acts">
          <button
            class="btn prime"
            style="min-width:128px"
            disabled={!s?.songs.length}
            onClick={() => (mine ? P.toggle() : P.play(s.songs, 0, placeCtx(s.iso, s.year), true))}
          >
            <Icon n={mine && P.playing.value ? 'pause' : 'play'} />
            {mine && P.playing.value ? 'Pause' : 'Play'}
          </button>
          <button class="btn glass" style="min-width:128px" onClick={spin}>
            {spinning ? <Spin /> : <Icon n="dice" />}Spin
          </button>
        </div>
      </div>
    </div>
  );
}

const IDEAS = [
  'For my dad, born 1973, Vancouver and Chile',
  'A dinner that turns into dancing',
  'What my grandmother danced to in Manila in 1965',
  'Songs about rain, from anywhere',
  'Tokyo after midnight, 1984',
  'A run at 170 steps a minute',
];
function Ask() {
  const [i, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set(x => (x + 1) % IDEAS.length), 3600);
    return () => clearInterval(t);
  }, []);
  return (
    <a class="ask" href="/new">
      <div class="h2">Ask for a playlist</div>
      <p class="sub" style="margin-top:3px">
        For somebody's life, a mood or an evening. Listen, keep what fits, send the rest back.
      </p>
      <div class="fake">
        <span class="trunc" key={i} style="animation:page-in .5s var(--ease)">
          {IDEAS[i]}
        </span>
        <i>
          <Icon n="send" />
        </i>
      </div>
    </a>
  );
}

/* The way into a room with a DJ, or back into the one somebody is in. */
function Together() {
  const r = lately();
  return (
    <a class="ask with" href={r ? '/room/' + r.id : '/room/new'}>
      <div class="h2 trunc">{r ? r.title : 'Listen together'}</div>
      <p class="sub" style="margin-top:3px">
        {r
          ? 'Your listening room. The DJ takes requests.'
          : 'A room with a DJ, at one table or in several cities. Everybody asks for songs and votes on what comes next.'}
      </p>
      <div class="crowd" aria-hidden="true">
        {['heart_fill', 'thumb_fill', 'comment', 'note'].map((n, i) => (
          <i key={n} class={'face f' + [3, 1, 4, 0][i]}>
            <Icon n={n} />
          </i>
        ))}
        <span class="btn small prime">{r ? 'Go in' : 'Open a room'}</span>
      </div>
    </a>
  );
}

/* The game: a song is heard, and one says where and when it is from. */
const Game = () => (
  <a class="ask play" href="/guess">
    <div class="h2">Guess the music</div>
    <p class="sub" style="margin-top:3px">
      You hear a song. Where is it from, and when did it come out? Ten new ones every day, or a game with the whole
      room.
    </p>
    <div class="crowd" aria-hidden="true">
      {['pin', 'clock'].map((n, i) => (
        <i key={n} class={'face f' + [4, 1][i]}>
          <Icon n={n} />
        </i>
      ))}
      <span class="btn small prime">Play</span>
    </div>
  </a>
);

export function MomentCard({ m }) {
  const o = country(m.c);
  return (
    <a class="poster" href={`/place/${m.c}/${m.y}`} style={{ '--ar': '3/4' }}>
      <span class="bgart">{m.a && <Pic src={artUrl(m.a, 600)} />}</span>
      <button
        class="pplay"
        aria-label={`Play ${o.name}, ${m.y}`}
        onClick={e => {
          e.preventDefault();
          e.stopPropagation();
          playPlace(m.c, m.y);
        }}
      >
        <Icon n="play" />
      </button>
      <span class="in">
        <span class="yr num">{m.y}</span>
        <span class="t" style="display:block;margin-top:4px">
          <Flag iso={m.c} /> {o.name}
        </span>
        <span class="c" style="display:block">
          {m.t}
        </span>
      </span>
    </a>
  );
}

/* The most played songs in a country today, from Apple's public feed by way of our own Worker. */
export async function liveChart(iso) {
  const r = await fetch('/api/now/' + iso);
  if (!r.ok) return [];
  const j = await r.json();
  return (j.songs || []).map(({ t, ...s }) =>
    keep(
      t ? { ...song(t), ap: s.ap } : { ...s, aids: [], genres: [], prev: '', dz: 0, yt: '', pop: 50, cc: '', sv: 2 },
    ),
  );
}
const nowCtx = iso => ({ kind: 'now', iso, year: NOW, title: `${country(iso)?.name} today`, href: '/now/' + iso });
export async function playNow(iso) {
  const L = await liveChart(iso);
  if (L.length) P.play(L, 0, nowCtx(iso));
}
const TODAY = [
  'US',
  'NG',
  'JP',
  'BR',
  'FR',
  'IN',
  'KR',
  'MX',
  'GB',
  'ZA',
  'CO',
  'EG',
  'DE',
  'TR',
  'KE',
  'PH',
  'IT',
  'TW',
  'ES',
  'GH',
  'CL',
  'VN',
  'SE',
  'JM',
  'ID',
  'CA',
];
const today = new Date().getDate(),
  rot = (L, n) => [...L.slice(n % L.length), ...L.slice(0, n % L.length)];
function NowTile({ iso }) {
  const [r, near] = useNear('260px'),
    { d } = useLoad(() => near && liveChart(iso), [iso, near]),
    s = d?.[0],
    on = P.context.value?.kind === 'now' && P.context.value.iso === iso && P.playing.value;
  return (
    <a ref={r} class="tile" href={'/now/' + iso}>
      <Art s={s || { id: iso, title: country(iso).name }} fluid r={16} px={440}>
        <button
          class="pplay sm"
          aria-label={'Play ' + country(iso).name}
          onClick={e => {
            e.preventDefault();
            e.stopPropagation();
            on ? P.toggle() : playNow(iso);
          }}
        >
          <Icon n={on ? 'pause' : 'play'} />
        </button>
      </Art>
      <div class="t">
        <Flag iso={iso} /> {country(iso).name}
      </div>
      <div class="c trunc">{s ? s.artist : ' '}</div>
    </a>
  );
}
export function NowView({ iso }) {
  const { d, on } = useLoad(() => liveChart(iso), [iso]),
    ctx = nowCtx(iso);
  return (
    <main class="page">
      <div class="top">
        <a class="ib fill sm" href="/" aria-label="Back">
          <Icon n="back" />
        </a>
      </div>
      <h1 class="big">
        <Flag iso={iso} /> {ctx.title}
      </h1>
      <p class="sub" style="margin-bottom:16px">
        Most played on Apple Music right now
      </p>
      {on ? (
        <Skeleton />
      ) : (
        <>
          {d?.length > 0 && <PlayPair songs={d} ctx={ctx} />}
          <SongList songs={d || []} ranked cols ctx={ctx} />
        </>
      )}
    </main>
  );
}

function GenreTile({ id }) {
  const g = genre(id),
    [r, near] = useNear('260px'),
    { d } = useLoad(() => near && genreInfo(id), [id, near]);
  const L = d ? [...(d.key || []), ...(d.top || [])].map(i => d.all.find(s => s.id === i)).filter(Boolean) : [];
  return (
    <a ref={r} class="tile" href={'/genre/' + id}>
      <Mosaic songs={L} r={16} />
      <div class="t trunc">{g.name}</div>
      <div class="c trunc">{g.where}</div>
    </a>
  );
}

export function Listen() {
  const c = core.value,
    M = useMemo(() => rot(c.moments, today * 7), []),
    G = useMemo(
      () =>
        rot(
          c.genres
            .filter(r => r[10] >= 14 && r[3] > 1890 && r[12] >= 30)
            .map(r => r[0])
            .sort(
              (a, b) => ((a.charCodeAt(0) * 31 + a.length * 7) % 97) - ((b.charCodeAt(0) * 31 + b.length * 7) % 97),
            ),
          today * 5,
        ).slice(0, 16),
      [],
    ),
    mine = rooms.value.slice(0, 10),
    b = born.value,
    last = log.value
      .slice(0, 40)
      .filter((r, i, L) => r.p && r.y && L.findIndex(x => x.p === r.p && x.y === r.y) === i)
      .slice(0, 8);
  return (
    <main class="page" style="padding-top:0">
      <Hero />
      <div style="margin-top:26px">
        <FromFriends />
        <KeepAll />
        <div class="asks">
          <Ask />
          <Together />
          <Game />
        </div>
      </div>
      {mine.length > 0 && (
        <Sec title="Your playlists" href="/playlists">
          <div class="rail" style={{ '--w': '148px' }}>
            {mine.map(r => (
              <a key={r.id} class="tile" href={'/p/' + r.id}>
                <Mosaic songs={(r.art || []).map((a, i) => ({ id: r.id + i, art: a, title: r.title }))} r={16} />
                <div class="t trunc">{r.title}</div>
                <div class="c trunc">{r.for ? 'For ' + r.for : ago(r.at)}</div>
              </a>
            ))}
          </div>
        </Sec>
      )}
      <NewRail />
      <Sec title="Places in time" href="/library/places" more="All places">
        <div class="rail" style={{ '--w': 'min(236px,62vw)' }}>
          {M.slice(0, 14).map(m => (
            <MomentCard key={m.c + m.y} m={m} />
          ))}
        </div>
      </Sec>
      {b > 0 && (
        <Sec title="When you were fifteen">
          <Fifteen y={b + 15} />
        </Sec>
      )}
      <Lazy h={260}>
        {() => (
          <Sec title="Around the world today">
            <div class="rail" style={{ '--w': '148px' }}>
              {rot(TODAY, today * 3)
                .slice(0, 14)
                .map(i => (
                  <NowTile key={i} iso={i} />
                ))}
            </div>
          </Sec>
        )}
      </Lazy>
      <Lazy h={260}>
        {() => (
          <Sec title="Loved at home" href="/loved" more="All countries">
            <LovedRail rot={L => rot(L, today * 5)} />
          </Sec>
        )}
      </Lazy>
      <Lazy h={260}>
        {() => (
          <Sec title="A sound you may not know" href="/library/genres" more="All genres">
            <div class="rail" style={{ '--w': '148px' }}>
              {G.map(id => (
                <GenreTile key={id} id={id} />
              ))}
            </div>
          </Sec>
        )}
      </Lazy>
      {last.length > 0 && (
        <Sec title="Lately" href="/you">
          <div class="chips">
            {last.map(r => (
              <a key={r.p + r.y} class="chip" href={`/place/${r.p}/${r.y}`}>
                <Flag iso={r.p} />
                {country(r.p)?.name}, {r.y}
              </a>
            ))}
          </div>
        </Sec>
      )}
      <footer class="foot">
        <a href="/history">How music moved</a>
        <a href="/connect">Connect your own agent</a>
        <a href="/about">About and sources</a>
      </footer>
    </main>
  );
}
function Fifteen({ y }) {
  const [iso, set] = useState(() => log.value[0]?.p || 'US');
  return (
    <div class="group" style="padding:6px 14px 12px">
      <PlaceMini iso={iso} y={y} />
    </div>
  );
}
function PlaceMini({ iso, y }) {
  const { d, on } = useLoad(() => listFor(iso, y, 5), [iso, y]);
  return on ? (
    <Skeleton n={4} />
  ) : (
    <>
      <SongList songs={(d || []).slice(0, 5)} ctx={placeCtx(iso, y)} />
      <a class="btn small wide" style="margin-top:8px" href={`/place/${iso}/${y}`}>
        {country(iso).name}, {y}
      </a>
    </>
  );
}
