/* Playlists: the list of them, asking for one, and the playlist itself, where a person listens, judges and sends it back. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { signal, useSignal } from '@preact/signals';
import { Icon } from '../ui/icons.jsx';
import {
  Art,
  Mosaic,
  Sec,
  Seg,
  Sheet,
  Switch,
  openSheet,
  openMenu,
  Empty,
  Spin,
  Eq,
  SongMenu,
  Top,
  Flag,
  Li,
  share,
  copy,
  SERVICE,
  elsewhere,
  ink,
} from '../ui/kit.jsx';
import { Avatar } from '../ui/shell.jsx';
import { palette } from '../ui/player.jsx';
import * as P from '../core/player.js';
import { rooms, ago, toast, plural, born, get, put, service, taste as tasteOf } from '../core/store.js';
import { create, Live, songsOf, wipe, editRoom, pullRooms } from '../core/rooms.js';
import { at, go, back } from '../core/router.js';
import { core, country, lib, tick, place } from '../core/data.js';
import { artUrl, song, flag } from '../../shared/model.js';
import { exportText } from '../../shared/export.js';
import { readList } from '../../shared/paste.js';
import { SearchField, findPlaces, useSearch } from './search.jsx';
import { SmartTiles } from './smart.jsx';
import { EditRoom } from './edit.jsx';
import { rowsOf } from '../core/smart.js';
import { user } from '../core/account.js';

/* ---- the list ---- */
const STATE = {
  reading: 'Being made',
  choosing: 'Being made',
  working: 'Being changed',
  ordering: 'Being changed',
  waiting: 'Sent back',
};
export function Playlists() {
  const L = rooms.value;
  useEffect(() => {
    pullRooms();
  }, [user.value]);
  return (
    <main class="page">
      <div class="top">
        <div class="grow" />
        <Avatar />
      </div>
      <h1 class="big" style="margin-bottom:16px">
        Playlists
      </h1>
      <div class="choices">
        <a class="choice" href="/new">
          <Icon n="sparkles" />
          <b>Ask for one</b>
          <span>A person, a mood, an occasion. A list is made, you judge it by ear.</span>
        </a>
        <a class="choice" href="/life">
          <Icon n="journey" />
          <b>A life in songs</b>
          <span>Set the places and years, one after another.</span>
        </a>
        <a class="choice" href="/connect">
          <Icon n="bolt" />
          <b>With your own agent</b>
          <span>Connect Claude or another assistant.</span>
        </a>
      </div>
      {(rowsOf('loved').length > 0 || rowsOf('lately').length > 0) && (
        <Sec title="Your songs">
          <div class="rail" style={{ '--w': '148px' }}>
            <SmartTiles few />
          </div>
        </Sec>
      )}
      {L.length ? (
        <Sec title="Your playlists">
          <div class="grid">
            {L.map(r => (
              <a key={r.id} class="tile" href={'/p/' + r.id}>
                <Mosaic songs={(r.art || []).map((a, i) => ({ id: r.id + i, art: a, title: r.title }))} r={18} />
                {!r.art?.length && null}
                <div class="t trunc">{r.title}</div>
                <div class="c trunc">
                  {STATE[r.state] ||
                    [r.n ? plural(r.n, 'song') : null, r.for ? 'for ' + r.for : null].filter(Boolean).join(', ') ||
                    ago(r.at)}
                </div>
              </a>
            ))}
          </div>
          {!user.value && (
            <p class="gf" style="margin:18px 0 0">
              Kept on this device.{' '}
              <a href="/you" style="color:var(--accent)">
                Sign in
              </a>{' '}
              to have them everywhere.
            </p>
          )}
        </Sec>
      ) : (
        <Empty icon="playlists" title="No playlists yet">
          Everything you make, and every playlist someone shares with you, is kept here.
        </Empty>
      )}
    </main>
  );
}

/* ---- asking for one ---- */
const IDEAS = [
  ['My dad', 'For my dad. Born 1973, grew up in Vancouver, worked in Antofagasta in Chile around 1999 to 2003.'],
  ['Dinner', 'Dinner for eight. Starts quietly, ends with everyone dancing in the kitchen.'],
  ['Christmas', 'Christmas songs from the last fifteen years, none of the old ones everybody plays.'],
  ['Rainy Sunday', 'A rainy Sunday morning with coffee and a book. Nothing sad.'],
  ['One night', 'Tokyo after midnight, 1984. City pop.'],
  ['Workout', 'An hour in the gym: warm up, heavy lifting, cool down. Loud guitars.'],
  ['Grandmother', 'What my grandmother danced to in Manila around 1965.'],
  ['A road trip', 'A road trip across Brazil in the 1970s. Only Brazilian music.'],
  ['Like this song', 'Songs that feel like Dreams by Fleetwood Mac, from anywhere in the world.'],
  ['A sound', '25 songs that explain highlife and Afrobeat.'],
];
export function NewPlaylist() {
  const q = at.value.q,
    pl = q.place && country(q.place),
    [t, set] = useState(() => q.text || (pl ? `${pl.name}${q.year ? ', ' + q.year : ''}. ` : '') || get('draft', '')),
    [n, setN] = useState(30),
    [taste, setTaste] = useState('mixed'),
    [busy, setBusy] = useState(false),
    r = useRef(),
    mine = useMemo(tasteOf, []),
    [lean, setLean] = useState(() => get('lean', false));
  useEffect(() => {
    if (matchMedia('(hover:hover)').matches) r.current?.focus();
  }, []);
  useEffect(() => {
    put('draft', t);
  }, [t]);
  async function send() {
    if (!t.trim() || busy) return;
    setBusy(true);
    try {
      const x = await create({
        text: t.trim(),
        given: {
          length: n,
          ...(taste === 'mixed' ? {} : { taste }), // left as it is, the request itself may say it
          ...(lean && mine.n > 4 ? { likes: { artists: mine.artists, genres: mine.genres } } : {}),
        },
      });
      put('draft', '');
      go('/p/' + x.id, { replace: true });
    } catch (e) {
      toast(e.message);
      setBusy(false);
    }
  }
  return (
    <main class="page narrow">
      <Top backTo="/playlists" />
      <h1 class="big">What should it be?</h1>
      <p class="lead" style="margin:6px 0 18px">
        A person, a place, a mood, an occasion, a sound. For someone, say when they were born and where they lived.
      </p>
      <textarea
        ref={r}
        class="ta"
        rows={5}
        value={t}
        maxLength={1200}
        placeholder="Friends over for dinner. Starts quietly, ends with everyone dancing in the kitchen."
        onInput={e => set(e.currentTarget.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send();
        }}
        aria-label="What the playlist should be"
      />
      <div class="chips" style="margin-top:12px">
        {IDEAS.map(([l, x]) => (
          <button
            key={l}
            class="chip"
            onClick={() => {
              set(x);
              r.current?.focus();
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <div class="group" style="margin-top:22px">
        <div class="li">
          <span class="grow t">Songs</span>
          <button class="ib sm fill" aria-label="Fewer" onClick={() => setN(Math.max(10, n - 5))}>
            <Icon n="minus" />
          </button>
          <b class="num" style="width:34px;text-align:center">
            {n}
          </b>
          <button class="ib sm fill" aria-label="More" onClick={() => setN(Math.min(80, n + 5))}>
            <Icon n="plus" />
          </button>
        </div>
        <div class="li" style="display:block">
          <div class="t" style="margin:4px 0 10px">
            How familiar
          </div>
          <Seg
            label="How familiar"
            value={taste}
            onChange={setTaste}
            options={[
              ['known', 'Familiar'],
              ['mixed', 'A mix'],
              ['deep', 'Discoveries'],
            ]}
          />
        </div>
        {mine.n > 4 && (
          <div class="li">
            <span class="grow">
              <span class="t" style="display:block">
                Lean on my taste
              </span>
              <span class="cap" style="display:block">
                From the {plural(mine.n, 'song')} you gave a heart
              </span>
            </span>
            <Switch
              label="Lean on my taste"
              on={lean}
              onChange={v => {
                setLean(v);
                put('lean', v);
              }}
            />
          </div>
        )}
      </div>
      <button class="btn prime wide" style="margin-top:20px" disabled={!t.trim() || busy} onClick={send}>
        {busy ? <Spin /> : <Icon n="sparkles" />}Make the playlist
      </button>
      <p class="gf" style="text-align:center;margin-top:14px">
        Made by the agent that comes with the site. Prefer your own?{' '}
        <a href="/connect" style="color:var(--accent)">
          Connect it
        </a>
        .
      </p>
      <Sec title="Already have one?">
        <div class="group">
          <Li
            icon="doc"
            tint="#3f72b5"
            title="Paste a playlist"
            sub="From any service. Judge it here, and let the agent improve it"
            onClick={() => openSheet(({ close }) => <PasteSheet close={close} />)}
            chev
          />
        </div>
      </Sec>
    </main>
  );
}
function PasteSheet({ close }) {
  const [t, set] = useState(''),
    [nm, setNm] = useState(''),
    [b, busy] = useState(false),
    L = useMemo(() => readList(t), [t]),
    links = /open\.spotify\.com\/(track|playlist)/.test(t) && !L.length;
  return (
    <Sheet title="Paste a playlist" onClose={close}>
      {shut => (
        <>
          <textarea
            class="ta"
            rows={8}
            value={t}
            maxLength={30000}
            placeholder={'Eric Clapton - Layla\nManá - Rayando el sol\n…'}
            aria-label="The songs"
            onInput={e => set(e.currentTarget.value)}
          />
          <p class="gf">
            {links
              ? 'Those are links, which do not say what the songs are. Export the playlist as text or CSV first, with Exportify or TuneMyMusic.'
              : L.length
                ? `${plural(Math.min(L.length, 100), 'song')} found${L.length > 100 ? ', the first 100 are taken' : ''}. First: ${[L[0].title, L[0].artist].filter(Boolean).join(' by ')}`
                : 'One song on each line: artist, dash, title. A CSV file from Exportify or TuneMyMusic can be pasted too.'}
          </p>
          <label class="field" style="margin-top:14px">
            <input
              value={nm}
              maxLength={60}
              placeholder="What to call it"
              aria-label="Name"
              onInput={e => setNm(e.currentTarget.value)}
            />
          </label>
          <button
            class="btn prime wide"
            style="margin-top:14px"
            disabled={!L.length || b}
            onClick={async () => {
              busy(true);
              try {
                const x = await create({
                  kind: 'paste',
                  title: nm.trim() || 'Pasted playlist',
                  songs: L.slice(0, 100).map(s => [s.artist, s.title].filter(Boolean).join(' - ')),
                });
                shut();
                go('/p/' + x.id);
                const miss = x.miss?.length || 0;
                toast(miss ? `${plural(miss, 'song')} could not be found` : 'All songs found');
              } catch (e) {
                toast(e.message);
              }
              busy(false);
            }}
          >
            {b ? <Spin /> : null}Bring it in
          </button>
        </>
      )}
    </Sheet>
  );
}

/* ---- one playlist ---- */
const live = new Map();
function useRoom(id) {
  const [L] = useState(() => {
    let o = live.get(id);
    if (!o || o.dead) {
      o = new Live(id);
      live.set(id, o);
    }
    o.users = (o.users || 0) + 1;
    clearTimeout(o.shut);
    return o;
  });
  useEffect(
    () => () => {
      L.users--;
      L.shut = setTimeout(() => {
        if (!L.users) {
          L.close();
          live.delete(id);
        }
      }, 3000);
    },
    [],
  );
  return L;
}
const ctxOf = d => ({ kind: 'room', room: d.id, title: d.title, href: '/p/' + d.id });
const BUSY = {
  reading: ['Reading your request', 'Working out what it needs.'],
  choosing: ['Choosing songs', 'Section by section, from songs that can be heard.'],
  working: ['Reading your notes', 'Keeping what you kept, replacing what you did not.'],
  ordering: ['Finding the best order', 'No song is added or taken out.'],
};
/* What to do next is always one sentence and one button at the foot of the list. */
export function RoomView({ id }) {
  const L = useRoom(id),
    d = L.doc.value,
    say = useSignal(''),
    editing = useSignal(false);
  if (L.gone.value)
    return (
      <main class="page narrow">
        <Top backTo="/playlists" />
        <Empty icon="playlists" title="This playlist is gone">
          It was deleted, or the link was cut short.
        </Empty>
      </main>
    );
  if (!d)
    return (
      <main class="page narrow">
        <Top backTo="/playlists" />
        <div class="empty">
          <Spin />
        </div>
      </main>
    );
  const addSong = to => openSheet(({ close }) => <AddSheet L={L} to={to} close={close} />),
    flow = () => {
      editing.value = false;
      scrollTo(0, 0);
      L.flow();
    };
  if (editing.value && !BUSY[d.state])
    return (
      <EditRoom
        d={d}
        L={L}
        add={addSong}
        flow={flow}
        done={() => {
          editing.value = false;
        }}
      />
    );
  const S = songsOf(d),
    by = Object.fromEntries(S.map(s => [s.id, s])),
    M = d.marks,
    kept = d.songs.filter(s => M[s.id]?.v > 0).length,
    out = d.songs.filter(s => M[s.id]?.v < 0).length,
    notes = Object.values(M).filter(m => m.note).length,
    busy = BUSY[d.state],
    ctx = ctxOf(d),
    on = P.context.value?.room === d.id && P.playing.value,
    fresh = d.songs.filter(s => s.fresh && !M[s.id]),
    left = d.songs.filter(s => !M[s.id]).length,
    playable = d.songs.filter(s => !(M[s.id]?.v < 0)).map(s => by[s.id]);
  const talk = d.log.filter(l => l.text || l.k === 'review');
  return (
    <main class="page room">
      <Wash s={S.find(s => s.art)} />
      <Top backTo="/playlists">
        {d.songs.length > 0 && !busy && (
          <button
            class="btn small"
            onClick={() => {
              editing.value = true;
              scrollTo(0, 0);
            }}
          >
            Edit
          </button>
        )}
        <button class="ib fill sm" aria-label="Share" onClick={() => share(location.origin + '/p/' + d.id, d.title)}>
          <Icon n="share" />
        </button>
        <button
          class="ib fill sm"
          aria-label="More"
          onClick={e => openMenu(e.currentTarget, roomMenu(d, L, addSong, flow))}
        >
          <Icon n="more" />
        </button>
      </Top>
      <div class="ghero">
        <div class="gpic">
          <Mosaic songs={S} r={22} eager wide />
        </div>
        <div class="grow">
          {d.for && <div class="eyebrow">For {d.for}</div>}
          <h1 class="big">{d.title}</h1>
          <p class="sub">
            {d.songs.length ? `${plural(d.songs.length, 'song')}${d.rev > 1 ? `, version ${d.rev}` : ''}` : ' '}
            {d.agent === 'guest' ? ` · with ${d.guest || 'your agent'}` : ''}
          </p>
          {d.songs.length > 0 && (
            <div class="pair" style="margin-top:16px;max-width:460px">
              <a class="btn prime" href={'/listen/' + d.id}>
                <Icon n="play" />
                {fresh.length && fresh.length < d.songs.length
                  ? `Hear the ${fresh.length} new`
                  : left
                    ? 'Listen through'
                    : 'Listen again'}
              </a>
              <button class="btn tint" onClick={() => (on ? P.toggle() : P.play(playable, 0, ctx, true))}>
                <Icon n={on ? 'pause' : 'note'} />
                {on ? 'Pause' : 'Just play'}
              </button>
            </div>
          )}
        </div>
      </div>
      <div class="talk">
        {talk.slice(-4).map((l, i) => (
          <div key={l.at + l.k} class={'bub ' + (l.k === 'say' ? 'them' : 'me')}>
            {l.k === 'say' && <b>{l.by === 'guest' ? d.guest || 'Your agent' : 'The agent'}</b>}
            {l.text || (l.k === 'review' ? 'Sent back without a note.' : '')}
            {l.k === 'review' && (
              <small>
                {l.kept} kept, {l.out} out
              </small>
            )}
          </div>
        ))}
        {busy && (
          <div class="bub them on">
            <b>{busy[0]}</b>
            {busy[1]}
            <span class="dots">
              <i />
              <i />
              <i />
            </span>
          </div>
        )}
        {d.state === 'waiting' && (
          <div class="bub them on">
            <b>Waiting for {d.guest || 'your agent'}</b>Tell it you have sent the playlist back.{' '}
            <button style="color:var(--accent);font-weight:600" onClick={() => L.hand('house')}>
              Or let the site's agent do it
            </button>
          </div>
        )}
      </div>
      {d.chapters.map(c => {
        const C = d.songs.filter(s => s.ch === c.id);
        if (!C.length && !busy) return null;
        return (
          <section key={c.id} class="chap">
            <header>
              <div class="grow">
                <h2 class="h2">{c.title}</h2>
                <p class="cap">
                  {[
                    c.place && `${flag(c.place)} ${c.city ? c.city + ', ' : ''}${place(c.place)}`,
                    c.from ? (c.to && c.to !== c.from ? `${c.from} to ${c.to}` : c.from) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || c.feel}
                </p>
              </div>
            </header>
            {C.length ? (
              C.map(x => (
                <JudgeRow key={x.id} x={x} s={by[x.id]} m={M[x.id]} L={L} list={S} i={S.indexOf(by[x.id])} ctx={ctx} />
              ))
            ) : (
              <div class="row" style="padding:14px 0">
                <Spin />
                <span class="cap">Looking…</span>
              </div>
            )}
          </section>
        );
      })}
      {d.songs.length > 0 && !busy && d.state !== 'waiting' && (
        <SendBar d={d} L={L} say={say} kept={kept} out={out} notes={notes} />
      )}
    </main>
  );
}
function Wash({ s }) {
  const [c, set] = useState(null);
  useEffect(() => {
    let on = true;
    if (s) palette(s).then(x => on && set(x));
    return () => {
      on = false;
    };
  }, [s?.art]);
  return (
    <div
      class="ahead"
      style={
        c
          ? {
              background: `radial-gradient(90% 100% at 18% 0%,${c[0]},transparent 72%),radial-gradient(90% 100% at 90% 10%,${c[1]},transparent 70%)`,
            }
          : null
      }
    />
  );
}
const roomMenu = (d, L, addSong, flow) => [
  {
    icon: 'doc',
    label: 'Take it to Spotify or elsewhere',
    on: () => openSheet(({ close }) => <ExportSheet d={d} close={close} />),
  },
  { icon: 'plus', label: 'Add a song', on: () => addSong() },
  d.songs.length > 3 && { icon: 'sort', label: 'Order for the best flow', on: flow },
  { icon: 'pencil', label: 'Rename', on: () => openSheet(({ close }) => <RenameSheet d={d} L={L} close={close} />) },
  d.brief?.text &&
    d.agent === 'house' && { icon: 'refresh', label: 'Make another, with new songs', on: () => another(d) },
  d.gone?.length && {
    icon: 'undo',
    label: `See the ${d.gone.length} taken out`,
    on: () => openSheet(({ close }) => <GoneSheet d={d} L={L} close={close} />),
  },
  null,
  d.agent === 'house'
    ? {
        icon: 'bolt',
        label: 'Hand it to your own agent',
        on: () => openSheet(({ close }) => <HandSheet d={d} L={L} close={close} />),
      }
    : { icon: 'sparkles', label: "Let the site's agent take over", on: () => L.hand('house') },
  null,
  {
    icon: 'trash',
    label: 'Delete',
    danger: true,
    on: () => openSheet(({ close }) => <DeleteSheet d={d} close={close} />),
  },
];

/* The same request again, with none of the songs already offered. */
async function another(d) {
  try {
    const x = await create({
      kind: 'again',
      text: d.brief.text,
      given: {
        length: d.brief.length || 30,
        taste: d.brief.taste || 'mixed',
        skip: [
          ...new Set([...(d.brief.skip || []), ...d.songs.map(s => s.id), ...(d.gone || []).map(g => g.id)]),
        ].slice(-400),
        ...(d.brief.likes ? { likes: d.brief.likes } : {}),
      },
    });
    go('/p/' + x.id);
  } catch (e) {
    toast(e.message);
  }
}
const lastKept = signal(''); // only the song just kept offers a comment; a song taken out always asks why
function JudgeRow({ x, s, m, L, list, i, ctx }) {
  const mute = P.silent.value.has(s.id),
    here = country(L.doc.value.chapters.find(c => c.id === x.ch)?.place),
    /* the chapter already says where; the year and the age stay on one line */
    why = (x.why || '')
      .replace(here ? ` in ${here.the ? 'the ' : ''}${here.name}` : '\0', '')
      .replace(/^(Made|From|Heard)(?=, )/, '$1 there')
      .replace(/(\d{4}) · age (\d+)/, '$1\u00a0·\u00a0age\u00a0$2'),
    now = P.now.value?.id === s.id,
    on = now && P.playing.value,
    v = m?.v || 0,
    set = k => {
      lastKept.value = v !== k && k > 0 ? s.id : '';
      L.mark(s.id, { v: v === k ? 0 : k });
    };
  return (
    <div class={`jr${v < 0 ? ' no' : ''}${now ? ' now' : ''}`}>
      <button
        class="jart"
        aria-label={`${on ? 'Pause' : 'Play'} ${s.title}`}
        onClick={() => (now ? P.toggle() : P.play(list, i, ctx))}
      >
        <Art s={s} size={56} r={11} px={160}>
          <span
            class={'ov' + (now ? '' : ' hov')}
            style="position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.4);color:#fff"
          >
            {now ? (
              P.waiting.value ? (
                <span class="spin" />
              ) : (
                <Eq still={!on} />
              )
            ) : (
              <Icon n="play" style="width:18px;height:18px" />
            )}
          </span>
        </Art>
      </button>
      <button class="jt" onClick={() => (now ? P.toggle() : P.play(list, i, ctx))}>
        <span class="tt trunc">
          {s.title}
          {x.fresh && !v ? <em>New</em> : null}
        </span>
        <span class="ar trunc">{s.artist}</span>
        <span class="wy">{[x.note, why].filter(Boolean).join(' · ')}</span>
        {m?.note && (
          <span class="nt">
            <Icon n="comment" />
            {m.note}
          </span>
        )}
        {mute && <span class="wy">No service has sound for this one</span>}
      </button>
      {(v < 0 || (v > 0 && lastKept.value === s.id)) && !m?.note && (
        <button class="sayw" onClick={() => noteSheet(L, x, m)}>
          {v < 0 ? 'Say why' : 'Add a comment'}
        </button>
      )}
      <span class="jv">
        <button
          class={'v no' + (v < 0 ? ' on' : '')}
          aria-label={'Take out ' + s.title}
          aria-pressed={v < 0}
          onClick={() => set(-1)}
        >
          <Icon n="x" />
        </button>
        <button
          class={'v yes' + (v > 0 ? ' on' : '')}
          aria-label={'Keep ' + s.title}
          aria-pressed={v > 0}
          onClick={() => set(1)}
        >
          <Icon n="check" />
        </button>
      </span>
      <button
        class="jm"
        aria-label={'Say something about ' + s.title}
        onClick={e =>
          openMenu(
            e.currentTarget,
            [
              { icon: 'comment', label: m?.note ? 'Change the comment' : 'Comment', on: () => noteSheet(L, x, m) },
              {
                icon: 'info',
                label: 'About this song',
                href: /^(ap|dz)\d+$/.test(s.id) ? null : '/song/' + s.id,
                on: () => {},
              },
              { icon: 'plus', label: 'Add to another playlist', on: () => addTo(s) },
            ].filter(z => z.href !== null),
          )
        }
      >
        <Icon n="more" />
      </button>
    </div>
  );
}
const noteSheet = (L, x, m, done) =>
  openSheet(({ close }) => <NoteSheet L={L} x={x} m={m} close={close} done={done} />);
const QUICK = {
  no: [
    'Too slow',
    'Too obvious',
    'Never heard it there',
    'Wrong years',
    'Not the version they know',
    'Not this artist',
  ],
  yes: ['More like this', 'This is the one', 'Heard it everywhere'],
};
function NoteSheet({ L, x, m, close, done }) {
  const [t, set] = useState(m?.note || ''),
    v = m?.v || 0;
  return (
    <Sheet title={x.s[1]} onClose={close}>
      {shut => (
        <>
          <textarea
            class="ta"
            rows={3}
            value={t}
            maxLength={300}
            placeholder="What should the agent know about this one?"
            onInput={e => set(e.currentTarget.value)}
            autofocus
          />
          <div class="wrap" style="margin:12px 0 18px">
            {(v > 0 ? QUICK.yes : QUICK.no).map(q => (
              <button key={q} class="chip" onClick={() => set(t ? t.replace(/[.\s]*$/, '. ') + q : q)}>
                {q}
              </button>
            ))}
          </div>
          <button
            class="btn prime wide"
            onClick={() => {
              L.mark(x.id, { note: t.trim() });
              shut();
              done?.();
            }}
          >
            Save
          </button>
        </>
      )}
    </Sheet>
  );
}

function SendBar({ d, L, say, kept, out, notes }) {
  const ready = kept + out + notes > 0 || say.value.trim(),
    who = d.agent === 'guest' ? d.guest || 'your agent' : 'the agent';
  return (
    <section class="sendbar">
      <div class="h3">{kept + out ? `${kept} kept, ${out} out` : 'Listen, then send it back'}</div>
      <p class="cap" style="margin:2px 0 12px">
        {kept + out
          ? `${who[0].toUpperCase() + who.slice(1)} replaces what you took out and leaves the rest alone.`
          : 'Keep or take out songs as you hear them, or just say what you would change.'}
      </p>
      <label class="sayf">
        <textarea
          rows={1}
          maxLength={1200}
          value={say.value}
          placeholder="More from Chile, fewer ballads"
          aria-label="Message to the agent"
          onInput={e => {
            say.value = e.currentTarget.value;
            e.currentTarget.style.height = 'auto';
            e.currentTarget.style.height = Math.min(160, e.currentTarget.scrollHeight) + 'px';
          }}
        />
        <button
          disabled={!ready}
          aria-label="Send back"
          onClick={() => {
            const t = say.value.trim();
            say.value = '';
            L.review(t);
            scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <Icon n="send" />
        </button>
      </label>
    </section>
  );
}

/* ---- listening through: one song at a time, full screen, keep or not ---- */
export function RoomListen({ id }) {
  const L = useRoom(id),
    d = L.doc.value,
    order = useRef(null),
    [i, setI] = useState(0),
    [fly, setFly] = useState(''),
    dg = useRef(null),
    card = useRef(),
    [col, setCol] = useState(null);
  if (d && !order.current && d.songs.length) {
    const un = d.songs.filter(s => !d.marks[s.id]),
      fr = un.filter(s => s.fresh);
    order.current = (fr.length ? fr : un.length ? un : d.songs).map(s => s.id);
  }
  const Q = order.current && d ? order.current.map(k => d.songs.find(s => s.id === k)).filter(Boolean) : [],
    x = Q[i],
    s = x && songsOf({ songs: [x] })[0],
    m = x && d.marks[x.id],
    mute = !!s && P.silent.value.has(s.id);
  useEffect(() => {
    P.hold.value = true;
    return () => {
      P.hold.value = false;
    };
  }, []);
  useEffect(() => {
    if (s)
      P.play(
        Q.map(q => songsOf({ songs: [q] })[0]),
        i,
        ctxOf(d),
      );
  }, [s?.id]);
  useEffect(() => {
    if (s) palette(s).then(c => setCol(c || ink(s.id)));
  }, [s?.id, s?.art]);
  /* the next and back keys of a headset or the lock screen move the card too */
  useEffect(() => {
    const n = P.now.value;
    if (!n || P.context.value?.room !== id) return;
    const k = Q.findIndex(q => q.id === n.id);
    if (k >= 0 && k !== i) setI(k);
  }, [P.now.value?.id]);
  if (!d)
    return (
      <div class="lt">
        <Spin />
      </div>
    );
  const done = i >= Q.length;
  const step = v => {
    if (!x || fly) return;
    if (v !== null) L.mark(x.id, { v });
    setFly(v > 0 ? 'r' : v < 0 ? 'l' : 'u');
    setTimeout(() => {
      setFly('');
      if (card.current) card.current.style.transform = '';
      setI(k => k + 1);
      if (i + 1 >= Q.length) P.pause();
    }, 230);
  };
  const drag = {
    onPointerDown: e => {
      if (e.target.closest('button,a')) return;
      dg.current = { x: e.clientX, d: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: e => {
      if (!dg.current) return;
      const k = (dg.current.d = e.clientX - dg.current.x);
      card.current.style.transition = 'none';
      card.current.style.transform = `translateX(${k}px) rotate(${k / 26}deg)`;
      card.current.style.setProperty('--y', Math.max(0, Math.min(1, k / 90)));
      card.current.style.setProperty('--n', Math.max(0, Math.min(1, -k / 90)));
    },
    onPointerUp: () => {
      if (!dg.current) return;
      const k = dg.current.d;
      dg.current = null;
      const c = card.current;
      c.style.transition = '';
      c.style.setProperty('--y', 0);
      c.style.setProperty('--n', 0);
      if (Math.abs(k) > 96) step(k > 0 ? 1 : -1);
      else {
        c.style.transform = '';
        if (Math.abs(k) < 6) P.toggle();
      }
    },
  };
  const kept = Q.filter(q => d.marks[q.id]?.v > 0).length,
    out = Q.filter(q => d.marks[q.id]?.v < 0).length;
  return (
    <div class="lt" style={col ? { '--a': col[0], '--b': col[1] } : null}>
      <div class="lwash" />
      <header>
        <button class="x" aria-label="Close" onClick={() => back('/p/' + id)}>
          <Icon n="x" />
        </button>
        <div class="prog">
          {Q.map((q, k) => (
            <i
              key={q.id}
              class={d.marks[q.id]?.v > 0 ? 'y' : d.marks[q.id]?.v < 0 ? 'n' : k < i ? 's' : k === i ? 'c' : ''}
              style={k === i ? { '--p': P.progress.value } : null}
            />
          ))}
        </div>
        <span class="num cap" style="color:rgba(255,255,255,.7)">
          {Math.min(i + 1, Q.length)} of {Q.length}
        </span>
        {i > 0 && !done && (
          <button class="x" aria-label="The one before" onClick={() => setI(i - 1)}>
            <Icon n="undo" />
          </button>
        )}
      </header>
      {done ? (
        <DoneCard
          d={d}
          L={L}
          id={id}
          kept={kept}
          out={out}
          again={() => {
            order.current = d.songs.map(s => s.id);
            setI(0);
          }}
        />
      ) : (
        <>
          <div class="lc-ch">{d.chapters.find(c => c.id === x.ch)?.title}</div>
          <div class={'lc ' + (fly ? 'fly-' + fly : '')} ref={card} key={x.id} {...drag}>
            <div class="lart">
              <Art s={s} fluid r={26} px={640} eager />
              <span class="stampy y">Keep</span>
              <span class="stampy n">Out</span>
              {!P.playing.value && !P.waiting.value && !mute && (
                <span class="big-play">
                  <Icon n="play" />
                </span>
              )}
            </div>
            <h2>{s.title}</h2>
            <p class="la">
              {s.artist}
              {s.year ? `, ${s.year}` : ''}
            </p>
            <p class="lw">{[x.note, x.why].filter(Boolean).join(' · ')}</p>
            {x.note && x.why && <p class="lf">{x.why}</p>}
            {m?.note && <p class="lf">“{m.note}”</p>}
            {mute && (
              <p class="lq">
                No service has sound for this one.{' '}
                <a target="_blank" rel="noopener" href={elsewhere(s).youtube}>
                  Look on YouTube
                </a>
                , or judge it from memory.
              </p>
            )}
          </div>
          <div class="lb">
            <button class="r no" aria-label="Take it out" onClick={() => step(-1)}>
              <Icon n="x" />
            </button>
            <button class="r sm" aria-label="Comment" onClick={() => noteSheet(L, x, m)}>
              <Icon n="comment" />
            </button>
            <button class="r sm" aria-label="Skip" onClick={() => step(null)}>
              <Icon n="next" />
            </button>
            <button class="r yes" aria-label="Keep it" onClick={() => step(1)}>
              <Icon n="check" />
            </button>
          </div>
          <div class="src">
            {mute ? '' : s.from === 'deezer' ? 'Preview from Deezer' : <>Preview provided courtesy of iTunes</>}
          </div>
        </>
      )}
    </div>
  );
}
function DoneCard({ d, L, id, kept, out, again }) {
  const [t, set] = useState('');
  const who = d.agent === 'guest' ? d.guest || 'your agent' : 'the agent';
  return (
    <div class="ldone">
      <div class="h1">{out ? `${kept} kept, ${out} out` : kept ? `All ${kept} kept` : 'That was all of them'}</div>
      <p>
        {out
          ? `Anything else ${who} should know before it finds ${out === 1 ? 'a replacement' : 'replacements'}?`
          : `Say what you would still change, or call it done.`}
      </p>
      <textarea
        class="ta"
        rows={3}
        value={t}
        maxLength={1200}
        placeholder="More from Chile, fewer ballads"
        onInput={e => set(e.currentTarget.value)}
      />
      <button
        class="btn prime wide"
        disabled={!out && !t.trim()}
        onClick={() => {
          L.review(t.trim());
          go('/p/' + id, { replace: true });
        }}
      >
        <Icon n="send" />
        Send it back
      </button>
      <div class="pair">
        <button class="btn" onClick={again}>
          Listen again
        </button>
        <button class="btn" onClick={() => go('/p/' + id, { replace: true })}>
          See the list
        </button>
      </div>
    </div>
  );
}

/* ---- sheets ---- */
/* TuneMyMusic builds a playlist of exactly these songs in any service. Spotify's own AI can do it too, but adds notes of its own. */
const TUNE = { spotify: 'spotify', apple: 'apple-music', youtube: 'youtube-music' };
const TO = [
  ['spotify', 'Spotify'],
  ['apple', 'Apple Music'],
  ['youtube', 'YouTube'],
  ['', 'Other'],
];
function ExportSheet({ d, close }) {
  const [k, set] = useState(TUNE[service.value] ? service.value : 'spotify'),
    [ai, setAi] = useState(false),
    name = k === 'youtube' ? 'YouTube Music' : SERVICE[k],
    lines = exportText(d, 'lines')[0],
    parts = ai && k === 'spotify' ? exportText(d, 'spotify', 1950) : [];
  return (
    <Sheet title="Take it elsewhere" onClose={close}>
      <Seg label="Where to" value={k} onChange={set} options={TO} />
      {k ? (
        <>
          <ol class="steps">
            <li>The button copies the {plural(lines.split('\n').length, 'song')} and opens TuneMyMusic.</li>
            <li>Paste them there.</li>
            <li>Sign in to {name} and start. The songs arrive in this order.</li>
          </ol>
          <a
            class="btn prime wide"
            href={`https://www.tunemymusic.com/transfer/freetext-to-${TUNE[k]}`}
            target="_blank"
            rel="noopener"
            onClick={() => copy(lines, 'Songs copied')}
          >
            <Icon n="copy" />
            Copy and open TuneMyMusic
          </a>
          <p class="gf" style="margin:10px 2px 0;text-align:center">
            Free for up to 500 songs.
          </p>
          {k === 'spotify' && !ai && (
            <button class="btn wide" style="margin-top:18px" onClick={() => setAi(true)}>
              Or with Spotify's own AI
            </button>
          )}
          {parts.length > 0 && (
            <p class="sub" style="margin:22px 2px 10px">
              In Spotify, tap Create, then AI or Prompted Playlist, and paste this. It needs Premium, and Spotify writes
              a note under every song.{parts.length > 1 ? ` It is long, so it comes in ${parts.length} parts.` : ''}
            </p>
          )}
          {parts.map((p, i) => (
            <div key={i} class="paste">
              <pre>{p}</pre>
              <button
                class="btn small prime"
                onClick={() => copy(p, parts.length > 1 ? `Part ${i + 1} copied` : 'Copied')}
              >
                <Icon n="copy" />
                {parts.length > 1 ? `Copy part ${i + 1}` : 'Copy'}
              </button>
            </div>
          ))}
        </>
      ) : (
        <div class="stack" style="margin-top:18px">
          {[
            ['text', 'Copy as a list', 'Artist and title, with the sections'],
            ['lines', 'Copy the songs only', 'One on each line, for any service that moves playlists'],
            ['csv', 'Copy as a table', 'For a spreadsheet'],
          ].map(([f, l, sub]) => (
            <button key={f} class="btn wide two" onClick={() => copy(exportText(d, f)[0], 'Copied')}>
              <span>{l}</span>
              <small>{sub}</small>
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
function RenameSheet({ d, L, close }) {
  const [t, set] = useState(d.title),
    [f, setF] = useState(d.for || '');
  return (
    <Sheet title="Rename" onClose={close}>
      {shut => (
        <div class="stack">
          <label class="field">
            <input value={t} maxLength={80} aria-label="Title" onInput={e => set(e.currentTarget.value)} />
          </label>
          <label class="field">
            <span class="cap">For</span>
            <input value={f} maxLength={60} aria-label="Who it is for" onInput={e => setF(e.currentTarget.value)} />
          </label>
          <button
            class="btn prime wide"
            disabled={!t.trim()}
            onClick={() => {
              L.edit({ title: t.trim(), for: f.trim() });
              shut();
            }}
          >
            Save
          </button>
        </div>
      )}
    </Sheet>
  );
}
function GoneSheet({ d, L, close }) {
  return (
    <Sheet title="Taken out" onClose={close}>
      <div class="group">
        {[...d.gone].reverse().map(g => (
          <div key={g.id} class="li">
            <span class="grow">
              <span class="t" style="display:block">
                {g.t}
              </span>
              <span class="cap" style="display:block">
                {g.a}
                {g.note ? `. “${g.note}”` : ''}
              </span>
            </span>
            <button
              class="btn small"
              onClick={() => {
                L.edit({ add: [{ id: g.id }] });
                toast('Put back');
              }}
            >
              Put back
            </button>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
function DeleteSheet({ d, close }) {
  return (
    <Sheet title="Delete this playlist?" onClose={close}>
      {shut => (
        <>
          <p class="sub" style="margin-bottom:18px">
            “{d.title}” is removed for everyone who has the link. This cannot be undone.
          </p>
          <div class="stack">
            <button
              class="btn wide danger"
              onClick={async () => {
                try {
                  await wipe(d.id);
                  shut();
                  go('/playlists', { replace: true });
                  toast('Deleted');
                } catch (e) {
                  toast(e.message);
                }
              }}
            >
              Delete
            </button>
            <button class="btn wide" onClick={shut}>
              Keep it
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
function HandSheet({ d, L, close }) {
  const url = location.origin + '/mcp',
    msg = `Please take over my playlist ${location.origin}/p/${d.id} on the World Music Time Machine. Read it with read_playlist, look at what I kept and rejected, and improve it.`;
  return (
    <Sheet title="Use your own agent" onClose={close}>
      <p class="sub" style="margin-bottom:14px">
        Connect it once, then send it this. It sees your verdicts and can change the playlist while you watch.
      </p>
      <div class="paste">
        <pre>{msg}</pre>
        <button
          class="btn small prime"
          onClick={() => {
            copy(msg);
            L.hand('guest');
          }}
        >
          <Icon n="copy" />
          Copy
        </button>
      </div>
      <a class="btn wide" style="margin-top:12px" href="/connect" onClick={close}>
        How to connect it
      </a>
    </Sheet>
  );
}
/* `to`: the section it goes into. In a list that follows a life the year says where a song belongs, until another section is chosen. */
function AddSheet({ L, close, to }) {
  const [q, set] = useState(''),
    d = L.doc.value,
    C = d.chapters,
    years = C.some(c => c.place && c.from),
    [ch, setCh] = useState(to || (years ? '' : C[C.length - 1]?.id || '')),
    F = useSearch(q, { songs: 24 });
  tick.value;
  const R = q ? F.songs : [],
    have = new Set(d.songs.map(s => s.id)),
    sec = s => C.find(c => c.id === ch) || C.find(c => s?.year >= c.from && s?.year <= c.to) || C[C.length - 1];
  return (
    <Sheet
      title="Add a song"
      onClose={close}
      head={
        <>
          <SearchField value={q} onInput={set} placeholder="Title or artist" auto />
          {C.length > 1 && (
            <button
              class="chip"
              style="margin-top:10px;max-width:100%"
              onClick={e =>
                openMenu(e.currentTarget, [
                  years && { label: 'Where its year fits', sel: !ch, on: () => setCh('') },
                  years && null,
                  ...C.map(c => ({ label: c.title, sel: ch === c.id, on: () => setCh(c.id) })),
                ])
              }
            >
              <span class="trunc">{ch ? `At the end of “${sec().title}”` : 'Where its year fits'}</span>
              <Icon n="down" />
            </button>
          )}
        </>
      }
    >
      <div style="min-height:44vh">
        {!lib.value ? (
          <div class="empty">
            <Spin />
          </div>
        ) : (
          R.map(s => {
            const now = P.now.value?.id === s.id;
            return (
              <div key={s.id} class="song" style="cursor:default">
                <button
                  aria-label={(now && P.playing.value ? 'Pause ' : 'Play ') + s.title}
                  onClick={() => (now ? P.toggle() : P.play([s], 0, null))}
                >
                  <Art s={s} size={48}>
                    <span class={'ov' + (now ? '' : ' hov')}>
                      {now ? <Eq still={!P.playing.value} /> : <Icon n="play" />}
                    </span>
                  </Art>
                </button>
                <span style="min-width:0">
                  <span class="tt">
                    <span>{s.title}</span>
                  </span>
                  <span class="ar" style="display:block">
                    {s.artist}
                    {s.year ? ` · ${s.year}` : ''}
                  </span>
                </span>
                <button
                  class="btn small"
                  disabled={have.has(s.id)}
                  onClick={() => {
                    const c = sec(s);
                    L.edit({ add: [{ id: s.id, chapter: c?.id }] });
                    toast(c && C.length > 1 ? `Added to “${c.title}”` : 'Added');
                  }}
                >
                  {have.has(s.id) ? 'In it' : 'Add'}
                </button>
              </div>
            );
          })
        )}
        {q && F.done && !R.length && <Missing q={q} L={L} ch={ch} />}
      </div>
    </Sheet>
  );
}
/* A song the library lacks: Apple's catalogue is asked, and the wish is passed on. Inside a playlist the song goes in at once. */
export function Missing({ q, L, ch }) {
  const cut = q.split(/\s+[-–—]\s+/),
    [a, setA] = useState(cut[1] ? cut[0] : ''),
    [t, setT] = useState(cut[1] || q),
    [s, setS] = useState('');
  async function send() {
    setS('busy');
    try {
      if (L) {
        const r = await L.edit({ add: [{ song: `${a.trim()} - ${t.trim()}`, why: '', chapter: ch || undefined }] });
        toast(r?.added?.length ? 'Added' : 'No such song was found');
        setS('');
      } else {
        const r = await fetch('/api/missing', {
            method: 'POST',
            body: JSON.stringify({ artist: a.trim(), title: t.trim() }),
          }),
          j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setS('sent');
      }
    } catch (e) {
      setS('');
      toast(e.message);
    }
  }
  if (s === 'sent')
    return (
      <p class="sub" style="text-align:center;padding:10px 0 30px">
        Thank you. It is on the list of songs to add.
      </p>
    );
  return (
    <div class="card" style="max-width:520px;margin:10px auto">
      <div class="h3">Is a song missing?</div>
      <p class="cap" style="margin:4px 0 12px">
        {L
          ? 'Give the artist and title. If it exists it goes into your playlist, and is passed on for the library.'
          : 'Give the artist and title and it goes on the list of songs to add.'}
      </p>
      <div class="stack">
        <label class="field">
          <input placeholder="Artist" aria-label="Artist" value={a} onInput={e => setA(e.currentTarget.value)} />
        </label>
        <label class="field">
          <input placeholder="Title" aria-label="Title" value={t} onInput={e => setT(e.currentTarget.value)} />
        </label>
        <button class="btn prime wide" disabled={!a.trim() || !t.trim() || s === 'busy'} onClick={send}>
          {s === 'busy' ? <Spin /> : L ? 'Find and add' : 'Send'}
        </button>
      </div>
    </div>
  );
}
export function addTo(s) {
  openSheet(({ close }) => (
    <Sheet title="Add to a playlist" onClose={close}>
      {shut => (
        <>
          <div class="group">
            <button
              class="li"
              onClick={async () => {
                shut();
                try {
                  const r = await create({ title: 'New playlist', songs: [{ id: s.id }], kind: 'song' });
                  toast('Playlist made');
                  go('/p/' + r.id);
                } catch (e) {
                  toast(e.message);
                }
              }}
            >
              <span class="ico" style={{ '--tint': '#f59a1b' }}>
                <Icon n="plus" />
              </span>
              <span class="t">New playlist</span>
            </button>
            {rooms.value.slice(0, 40).map(r => (
              <button
                key={r.id}
                class="li"
                onClick={async () => {
                  shut();
                  try {
                    const x = await editRoom(r.id, { add: [{ id: s.id }] });
                    toast(x.added?.length ? `Added to ${r.title}` : 'It is already there');
                  } catch (e) {
                    toast(e.message);
                  }
                }}
              >
                <span class="t grow trunc">{r.title}</span>
                <span class="v">{r.n || ''}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  ));
}
