/* A list taken along to a service: any list of the site, not only a playlist. */
import { useState } from 'preact/hooks';
import { exportText } from '../../shared/export.js';
import { song } from '../../shared/model.js';
import { fill, keep } from '../core/data.js';
import { has } from '../core/player.js';
import { copy, plural, service } from '../core/store.js';
import { track } from '../core/track.js';
import { Icon } from './icons.jsx';
import { openSheet, Seg, SERVICE, Sheet, Spin, useLoad } from './kit.jsx';

export const TAKERS = ['apple', 'spotify', 'youtube', 'more'];
/* TuneMyMusic builds a playlist of exactly these songs in any service. Spotify's own AI can do it too, but adds notes of its own. */
const TUNE = { spotify: 'spotify', apple: 'apple-music', youtube: 'youtube-music' },
  MOST = 500, // what TuneMyMusic moves for nothing
  ROW = 50; // videos YouTube takes in one address
/* `list`: a playlist as its room holds it, or {title, songs}. */
export const take = (list, to = TAKERS.includes(service.value) ? service.value : 'apple') =>
  openSheet(({ close }) => <TakeSheet list={list} to={to} close={close} />);

function TakeSheet({ list, to, close }) {
  const [k, set] = useState(to),
    doc = list.chapters
      ? list
      : {
          title: list.title,
          chapters: [{ id: 'a', title: list.title }],
          songs: list.songs
            .slice(0, MOST)
            .map(s => ({ id: s.id, ch: 'a', s: [s.id, s.title, s.artist, s.aids, s.year] })),
        };
  const go = v => {
    set(v);
    track('take', { k: v, n: doc.songs.length });
  };
  return (
    <Sheet title="Open in…" onClose={close}>
      <Seg label="Where to" value={k} onChange={go} options={TAKERS.map(x => [x, SERVICE[x] || 'More'])} />
      {list.songs.length > MOST && (
        <p class="gf" style="margin:12px 4px 0">
          The first {MOST} of {list.songs.length.toLocaleString('en')} songs.
        </p>
      )}
      {k === 'more' ? <Files doc={doc} /> : k === 'youtube' ? <Tube list={list} doc={doc} /> : <Tune doc={doc} k={k} />}
    </Sheet>
  );
}
const lines = doc => exportText(doc, 'lines')[0];
function Tune({ doc, k }) {
  const [ai, setAi] = useState(false),
    text = lines(doc),
    name = k === 'youtube' ? 'YouTube Music' : SERVICE[k],
    parts = ai && k === 'spotify' ? exportText(doc, 'spotify', 1950) : [];
  return (
    <>
      <ol class="steps">
        <li>The button copies the {plural(text.split('\n').length, 'song')} and opens TuneMyMusic.</li>
        <li>Paste them there.</li>
        <li>Sign in to {name} and start. The songs arrive in this order.</li>
      </ol>
      <a
        class="btn prime wide"
        href={`https://www.tunemymusic.com/transfer/freetext-to-${TUNE[k]}`}
        target="_blank"
        rel="noopener"
        onClick={() => copy(text, 'Songs copied')}
      >
        <Icon n="copy" />
        Copy and open TuneMyMusic
      </a>
      <p class="gf" style="margin:10px 2px 0;text-align:center">
        Free for up to {MOST} songs.
      </p>
      {k === 'spotify' && !ai && (
        <button class="btn wide" style="margin-top:18px" onClick={() => setAi(true)}>
          Or with Spotify's own AI
        </button>
      )}
      {parts.length > 0 && (
        <p class="sub" style="margin:22px 2px 10px">
          In Spotify, tap Create, then AI or Prompted Playlist, and paste this. It needs Premium, and Spotify writes a
          note under every song.{parts.length > 1 ? ` It is long, so it comes in ${parts.length} parts.` : ''}
        </p>
      )}
      {parts.map((p, i) => (
        <div key={i} class="paste">
          <pre>{p}</pre>
          <button class="btn small prime" onClick={() => copy(p, parts.length > 1 ? `Part ${i + 1} copied` : 'Copied')}>
            <Icon n="copy" />
            {parts.length > 1 ? `Copy part ${i + 1}` : 'Copy'}
          </button>
        </div>
      ))}
    </>
  );
}
/* YouTube makes a list of whatever videos stand in one address, at most fifty, without an account. */
function Tube({ list, doc }) {
  const [all, setAll] = useState(false),
    S = list.chapters
      ? list.songs.filter(x => !(list.marks?.[x.id]?.v < 0)).map(x => keep(song(x.s)))
      : list.songs.slice(0, MOST),
    { d: V, on } = useLoad(
      async () => (await Promise.all(S.filter(s => has('youtube', s)).map(fill))).map(s => s.yt).filter(Boolean),
      [doc],
    );
  if (all) return <Tune doc={doc} k="youtube" />;
  if (on)
    return (
      <div style="display:grid;place-items:center;height:160px">
        <Spin />
      </div>
    );
  const rows = [];
  for (let i = 0; i < V.length; i += ROW) rows.push(V.slice(i, i + ROW));
  return (
    <>
      <p class="sub" style="margin:16px 4px 16px">
        {V.length === S.length
          ? `All ${plural(S.length, 'song')} have a video. They open there as one list, whole songs, no account needed.`
          : V.length
            ? `We know a video of ${V.length} of the ${plural(S.length, 'song')}. They open there as one list, no account needed. A playlist in YouTube Music finds the others by name.`
            : 'We know no video of these songs. A playlist in YouTube Music finds them by name.'}
      </p>
      <div class="stack">
        {rows.map((R, i) => (
          <a
            key={i}
            class={'btn wide' + (i ? '' : ' prime')}
            href={'https://www.youtube.com/watch_videos?video_ids=' + R.join(',')}
            target="_blank"
            rel="noopener"
          >
            <Icon n="ext" />
            {rows.length > 1 ? `Songs ${i * ROW + 1} to ${i * ROW + R.length}` : 'Open on YouTube'}
          </a>
        ))}
        <button class="btn wide" onClick={() => setAll(true)}>
          As a playlist in YouTube Music
        </button>
      </div>
    </>
  );
}
const Files = ({ doc }) => (
  <div class="stack" style="margin-top:18px">
    {[
      ['text', 'Copy as a list', 'Artist and title, with the sections'],
      ['lines', 'Copy the songs only', 'One on each line, for any service that moves playlists'],
      ['csv', 'Copy as a table', 'For a spreadsheet'],
    ].map(([f, l, sub]) => (
      <button key={f} class="btn wide two" onClick={() => copy(exportText(doc, f)[0], 'Copied')}>
        <span>{l}</span>
        <small>{sub}</small>
      </button>
    ))}
  </div>
);
