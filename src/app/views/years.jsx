/* What somebody played before they came here, year by year, out of the file their music service gives them (core/past.js reads it on this
   device and sends it nowhere). From here it becomes a playlist, or the beginning of a life in songs. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Fold, Li, Skeleton, SongList, Spin, Top, useLoad } from '../ui/kit.jsx';
import { forget, past, readFiles, years } from '../core/past.js';
import { lib, library, tick } from '../core/data.js';
import { create } from '../core/rooms.js';
import { go } from '../core/router.js';
import { plural, toast } from '../core/store.js';
import { track } from '../core/track.js';
import { and } from '../../shared/quiz.js';

/* How each service hands it out. As their own help pages say on 25 December 2026. */
const FROM = [
  {
    id: 'spotify',
    name: 'Spotify',
    sub: 'Everything since you joined. It can take up to 30 days.',
    href: 'https://www.spotify.com/account/privacy/',
    open: 'Open the privacy page',
    steps: [
      'Sign in, and go down to where your data can be downloaded.',
      'Tick the extended streaming history and nothing else, and confirm it in the email that comes.',
      'When the second email comes, download the file and open it here just as it is.',
    ],
  },
  {
    id: 'apple',
    name: 'Apple Music',
    sub: 'Every day you listened. It takes about a week.',
    href: 'https://privacy.apple.com/',
    open: 'Open privacy.apple.com',
    steps: [
      'Sign in, and ask for a copy of your data.',
      'Tick Apple Media Services information and nothing else.',
      'When Apple writes to you, download the file and open it here just as it is.',
    ],
  },
  {
    id: 'youtube',
    name: 'YouTube Music',
    sub: 'What you watched and heard, out of Google Takeout',
    href: 'https://takeout.google.com/',
    open: 'Open Google Takeout',
    steps: [
      'Deselect everything, then tick YouTube and YouTube Music.',
      'Of its parts keep only the history, and choose JSON as its format.',
      'When Google writes to you, download the file and open it here just as it is.',
    ],
  },
  {
    id: 'other',
    name: 'Last.fm and ListenBrainz',
    sub: 'An export as CSV or JSON',
    steps: [
      'ListenBrainz has an export in its settings.',
      'Last.fm gives no file itself. A CSV from one of the tools that read your page there will do.',
    ],
  },
];
const num = n => n.toLocaleString('en');
export function Past() {
  const [open, set] = useState([]),
    [says, setSays] = useState(''),
    file = useRef(),
    H = past.value;
  async function read(e) {
    const F = [...e.currentTarget.files];
    e.currentTarget.value = '';
    if (!F.length) return;
    setSays('Reading');
    try {
      await readFiles(F, setSays);
      track('past');
    } catch (x) {
      toast(x instanceof SyntaxError ? 'This file could not be read. Download it again.' : x.message);
    }
    setSays('');
  }
  const pick = (
    <input
      ref={file}
      type="file"
      multiple
      hidden
      accept=".zip,.json,.jsonl,.csv,application/zip,application/json,text/csv"
      onChange={read}
    />
  );
  if (says)
    return (
      <main class="page narrow">
        <Top backTo="/you" />
        <h1 class="big">What you played</h1>
        <div class="card past-read" role="status">
          <Spin />
          <b class="trunc">{says}</b>
          <span class="sub">Keep this page open. A long history takes a minute.</span>
        </div>
      </main>
    );
  if (H?.years) return <Years H={H} more={() => file.current.click()} pick={pick} />;
  return (
    <main class="page narrow">
      <Top backTo="/you" />
      <h1 class="big">What you played</h1>
      <p class="lead" style="margin:6px 0 18px">
        Your music service remembers every song you have played there. Ask it for the file and open it here: then each
        of your years has its songs, and a playlist can begin with them.
      </p>
      <Fold
        open={open}
        set={set}
        groups={FROM.map(f => ({ ...f, rows: [f] }))}
        row={f => (
          <div key={f.id} class="past-how">
            <ol class="steps">
              {f.steps.map(s => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {f.href && (
              <a class="btn small" href={f.href} target="_blank" rel="noopener">
                <Icon n="out" />
                {f.open}
              </a>
            )}
          </div>
        )}
      />
      {pick}
      <button class="btn prime wide" style="margin-top:20px" onClick={() => file.current.click()}>
        <Icon n="plus" />
        Open the file
      </button>
      <p class="gf">
        It is read on this device and sent nowhere. What stays, on this device too, is which songs you played most in
        each year.
      </p>
    </main>
  );
}
/* The songs of a year that the library has, as songs; the most played first. */
const found = (L, Y) =>
  Y.top
    .filter(r => r[3] && L.at.has(r[3]))
    .map(r => ({ s: L.row(L.at.get(r[3])), n: r[2] }))
    .filter((x, i, A) => A.findIndex(y => y.s.id === x.s.id) === i);
function Years({ H, more, pick }) {
  const Y = years.value,
    big = Y.reduce((a, y) => (H.years[y].n > H.years[a].n ? y : a), Y[0]),
    [y, set] = useState(big),
    [busy, setBusy] = useState(false),
    at = H.years[y] ? y : big,
    mx = H.years[big].n,
    { on } = useLoad(() => library(true), []),
    L = lib.value,
    art = tick.value, // the pictures of the songs arrive a little later
    S = useMemo(() => (L && !on ? found(L, H.years[at]) : null), [L, on, at, H, art]),
    who = useMemo(() => {
      const M = new Map();
      for (const [a, , n] of H.years[at].top) M.set(a, (M.get(a) || 0) + n);
      return [...M]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(x => x[0]);
    }, [at, H]),
    all = Y.reduce((n, y) => n + H.years[y].n, 0),
    times = new Map((S || []).map(x => [x.s.id, x.n]));
  /* A playlist of all years: the most played songs of each, every song once, in the year it was played most, and two by one artist in a
     year at most. */
  async function make() {
    setBusy(true);
    const best = new Map(),
      each = Math.max(3, Math.min(12, Math.round(60 / Y.length)));
    for (const y of Y)
      for (const x of found(L, H.years[y]))
        if (!best.has(x.s.id) || best.get(x.s.id).n < x.n) best.set(x.s.id, { ...x, y });
    const chapters = Y.map(y => {
      const by = new Map(),
        P = [];
      for (const x of [...best.values()].filter(x => x.y === y).sort((a, b) => b.n - a.n)) {
        const a = x.s.aids[0] || x.s.artist;
        if (P.length >= each || (by.get(a) || 0) > 1) continue;
        by.set(a, (by.get(a) || 0) + 1);
        P.push({ id: x.s.id, why: `Played ${x.n === 1 ? 'once' : `${num(x.n)} times`} in ${y}` });
      }
      return { title: String(y), from: y, to: y, songs: P };
    }).filter(c => c.songs.length);
    try {
      const r = await create({ title: 'My years in songs', chapters, kind: 'past' });
      go('/p/' + r.id);
    } catch (e) {
      toast(e.message);
      setBusy(false);
    }
  }
  return (
    <main class="page narrow">
      <Top backTo="/you" />
      <h1 class="big">What you played</h1>
      <p class="lead" style="margin:6px 0 18px">
        {and(H.from)}, {Y[0]}
        {Y.length > 1 ? ` to ${Y.at(-1)}` : ''}. {num(all)} songs played.
      </p>
      <div class="card past-bars" role="group" aria-label="Years">
        {Array.from({ length: Y.at(-1) - Y[0] + 1 }, (_, i) => Y[0] + i).map(v => {
          const n = H.years[v]?.n || 0;
          return (
            <button
              key={v}
              class={v === at ? 'on' : ''}
              disabled={!n}
              aria-pressed={v === at}
              aria-label={`${v}: ${plural(n, 'song')} played`}
              onClick={() => set(v)}
            >
              <b>
                <i style={{ height: n ? 4 + (96 * n) / mx + '%' : '3px' }} />
              </b>
              <span class="num">{String(v).slice(2)}</span>
            </button>
          );
        })}
      </div>
      <div class="past-y">
        <h2 class="h2 num">{at}</h2>
        <p class="sub">
          {num(H.years[at].n)} played{who.length ? `, most of all ${and(who)}` : ''}
        </p>
      </div>
      {!S ? (
        <Skeleton n={6} />
      ) : S.length ? (
        <SongList
          key={at}
          songs={S.map(x => x.s)}
          max={10}
          ctx={{ kind: 'past', title: `What you played in ${at}`, href: '/you/years' }}
          end={s => (
            <span class="times num" aria-label={`played ${plural(times.get(s.id), 'time')}`}>
              {num(times.get(s.id))}×
            </span>
          )}
        />
      ) : (
        <p class="sub">None of the songs of this year are in the library.</p>
      )}
      <button class="btn prime wide" style="margin-top:26px" disabled={busy || !L || on} onClick={make}>
        {busy ? <Spin /> : <Icon n="playlists" />}
        Make a playlist of all your years
      </button>
      <p class="gf">Its songs go to the site, as with every playlist. The rest stays on this device.</p>
      <div class="group" style="margin-top:22px">
        <Li
          icon="journey"
          tint="#c2702a"
          title="A life in songs"
          sub="Begins with what you played, where there is something"
          href="/life"
        />
        <Li icon="plus" tint="#4f6b8a" title="Open another file" onClick={more} />
        <Li
          icon="trash"
          tint="#8e8e93"
          title="Forget what I played"
          onClick={() => {
            const was = past.value;
            forget();
            toast('Forgotten', ['Undo', () => (past.value = was)]);
          }}
        />
      </div>
      {pick}
    </main>
  );
}
