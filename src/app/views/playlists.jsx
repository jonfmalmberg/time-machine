/* Playlists: the list of them, asking for one, and the playlist itself, where a person listens, judges and sends it back. */
import { Fragment } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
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
  Marks,
  songMenu,
  Top,
  Flag,
  Li,
  share,
  copy,
  SongRow,
  doors,
  ink,
} from '../ui/kit.jsx';
import { Avatar } from '../ui/shell.jsx';
import { palette } from '../ui/player.jsx';
import { KeepList } from '../ui/keep.jsx';
import { take } from '../ui/take.jsx';
import { Heard, PlayPair } from '../ui/ways.jsx';
import { HostSwitch, Said, hostSheet, sayBefore, spoken } from '../ui/host.jsx';
import * as V from '../core/voice.js';
import { card as spot } from '../ui/whole.jsx';
import { base } from '../core/party.js';
import { Rooms } from './party.jsx';
import * as P from '../core/player.js';
import { rooms, ago, toast, plural, born, get, put, taste as tasteOf } from '../core/store.js';
import {
  create,
  Live,
  songsOf,
  wordsIn,
  record,
  wipe,
  editRoom,
  pullRooms,
  keyOf,
  roomUrl,
  takeKey,
  LISTENS,
  EDITS,
  MADE,
} from '../core/rooms.js';
import { auto, chatUrl, nameOf, nudge, opens, words } from '../core/assistant.js';
import { at, go, back } from '../core/router.js';
import { core, country, lib, tick, place } from '../core/data.js';
import { Rise } from '../ui/rise.jsx';
import * as F from '../core/friends.js';
import { listItem, sendTo } from './friends.jsx';
import { artUrl, song, flag } from '../../shared/model.js';
import { readList } from '../../shared/paste.js';
import { SearchField, findPlaces, useSearch } from './search.jsx';
import { SmartTiles } from './smart.jsx';
import { EditRoom } from './edit.jsx';
import { Gather } from './both.jsx';
import { rowsOf } from '../core/smart.js';
import { user, signIn } from '../core/account.js';

/* ---- the list ---- */
const STATE = {
  reading: 'Being made',
  choosing: 'Being made',
  working: 'Being changed',
  ordering: 'Being changed',
  waiting: 'Sent back',
  asked: 'Waiting to be made',
  gather: 'Waiting for the others',
};
export function Playlists() {
  const L = rooms.value.filter(r => r.title); // one without was opened by its link and never came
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
      <div class={'choices' + (L.length ? ' brief' : '')}>
        <a class="choice" href="/new">
          <Icon n="sparkles" />
          <b>Ask for one</b>
          <span>A person, a mood, an occasion. A list is made, you judge it by ear.</span>
        </a>
        <a class="choice" href="/life">
          <Icon n="journey" />
          <b>A life in songs</b>
          <span>The places, the years, and which songs were theirs.</span>
        </a>
        <a class="choice" href="/both">
          <Icon n="both" />
          <b>Make one together</b>
          <span>Each of you says which songs were yours. One list is made of that.</span>
        </a>
        <a class="choice" href="/room/new">
          <Icon n="people" />
          <b>Listen together</b>
          <span>A room with a DJ. Everybody asks and votes.</span>
        </a>
        <a class="choice" href="/connect">
          <Icon n="bolt" />
          <b>Your assistant</b>
          <span>Let Claude or another one make them.</span>
        </a>
        <button class="choice" onClick={() => openSheet(({ close }) => <PasteSheet close={close} />)}>
          <Icon n="doc" />
          <b>Paste one</b>
          <span>From any service. Judge it here, and have it improved.</span>
        </button>
      </div>
      <Rooms />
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
                    [
                      r.n ? plural(r.n, 'song') : null,
                      r.for ? 'for ' + r.for : null,
                      r.may && r.may < MADE ? 'shared with you' : null,
                    ]
                      .filter(Boolean)
                      .join(', ') ||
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
  ['A run', 'A run at 170 steps a minute. Starts easy, ends fast.'],
  ['Studying', 'Music to study by. Nobody singing.'],
  ['Grandmother', 'What my grandmother danced to in Manila around 1965.'],
  ['A road trip', 'A road trip across Brazil in the 1970s. Only Brazilian music.'],
  ['Like this song', 'Songs that feel like Dreams by Fleetwood Mac, from anywhere in the world.'],
  ['A sound', '25 songs that explain highlife and Afrobeat.'],
];
const the = (n, w) => (n > 1 ? `the ${plural(n, w)}` : `the ${w}`);
export function NewPlaylist() {
  const q = at.value.q,
    pl = q.place && country(q.place),
    [t, set] = useState(() => q.text || (pl ? `${pl.name}${q.year ? ', ' + q.year : ''}. ` : '') || get('draft', '')),
    [n, setN] = useState(30),
    [taste, setTaste] = useState('mixed'),
    [busy, setBusy] = useState(false),
    r = useRef(),
    mine = useMemo(tasteOf, []),
    [lean, setLean] = useState(() => get('lean', false)),
    [host, setHost] = useState(() => get('hosted', false)),
    [own, setOwn] = useState(() => get('maker', 'house') === 'own'),
    helper = nameOf();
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
        ...(own ? { agent: helper } : {}),
        given: {
          length: n,
          ...(taste === 'mixed' ? {} : { taste }), // left as it is, the request itself may say it
          ...(lean && mine.enough ? { likes: { artists: mine.artists, genres: mine.genres } } : {}),
          ...(host ? { host } : {}),
        },
      });
      put('draft', '');
      if (own && auto()) runs.set(x.id, nudge(x.doc));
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
        <div class="li">
          <span class="grow">
            <span class="t" style="display:block">
              A host between the songs
            </span>
            <span class="cap" style="display:block">
              Says a few words before some of them, like on the radio
            </span>
          </span>
          <Switch
            label="A host between the songs"
            on={host}
            onChange={v => {
              setHost(v);
              put('hosted', v);
            }}
          />
        </div>
        {mine.enough ? (
          <div class="li">
            <span class="grow">
              <span class="t" style="display:block">
                Lean on my taste
              </span>
              <span class="cap" style="display:block">
                {`From ${[
                  mine.by && `${the(mine.by, 'artist')} you follow`,
                  mine.songs && `${the(mine.songs, 'song')} you gave a heart`,
                ]
                  .filter(Boolean)
                  .join(' and ')}`}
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
        ) : (
          <Li
            title="Lean on my taste"
            sub="Choose the artists you like, and it can"
            href="/you/artists/choose"
            ind="16px"
            chev
          />
        )}
      </div>
      <div class="gh">Made by</div>
      <Seg
        label="Made by"
        value={own ? 'own' : 'house'}
        onChange={v => {
          setOwn(v === 'own');
          put('maker', v);
        }}
        options={[
          ['house', 'This site'],
          ['own', helper[0].toUpperCase() + helper.slice(1)],
        ]}
      />
      <p class="gf">
        {!own
          ? 'The agent that comes with the site makes it here, in about a minute.'
          : auto()
            ? 'Claude starts by itself, and the list fills while you watch.'
            : `The next screen opens ${helper} with your request in it. The songs appear here as it writes them.`}{' '}
        {own && (
          <a href="/connect" style="color:var(--accent)">
            Set it up
          </a>
        )}
      </p>
      <button class="btn prime wide" style="margin-top:18px" disabled={!t.trim() || busy} onClick={send}>
        {busy ? <Spin /> : <Icon n="sparkles" />}
        {own ? `Ask ${helper}` : 'Make the playlist'}
      </button>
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
                toast(
                  [
                    miss ? `${plural(miss, 'song')} could not be found` : 'All songs found',
                    x.other && `${x.other} in another recording`,
                  ]
                    .filter(Boolean)
                    .join(', '),
                );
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
const runs = new Map(); // playlist -> the promise of the address of a run just started for it
function useRoom(id) {
  const [L] = useState(() => {
    takeKey(id);
    let o = live.get(id);
    if (!o || o.dead) {
      o = new Live(id);
      live.set(id, o);
    }
    o.users = (o.users || 0) + 1;
    clearTimeout(o.leaves);
    return o;
  });
  useEffect(
    () => () => {
      L.users--;
      L.leaves = setTimeout(() => {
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
const ctxOf = d => ({
  kind: 'room',
  room: d.id,
  title: d.title,
  href: '/p/' + d.id,
  words: wordsIn(() => live.get(d.id)?.doc.value || d),
});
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
    editing = useSignal(false),
    tell = d?.state === 'ready' && d.may >= EDITS && spoken(d) && V.able();
  /* with a natural voice on this device the host's words are recorded while one looks at the playlist */
  useEffect(() => {
    if (tell) record(id, () => live.get(id)?.doc.value);
  }, [tell, d?.v, V.who.value]);
  if (L.gone.value)
    return (
      <main class="page narrow">
        <Top backTo="/playlists" />
        <Empty icon="playlists" title="This playlist is gone">
          It was deleted, or the link was cut short.
        </Empty>
      </main>
    );
  if (L.shut.value) return <Private />;
  if (!d)
    return (
      <main class="page narrow">
        <Top backTo="/playlists" />
        <div class="empty">
          <Spin />
        </div>
      </main>
    );
  if (d.state === 'gather') return <Gather d={d} L={L} />;
  if (d.may === LISTENS) return <Shared d={d} />;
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
        {d.songs.length > 0 && (
          <button
            class="ib fill sm"
            aria-label="Share"
            onClick={() =>
              d.may === MADE
                ? openSheet(({ close }) => <ShareSheet L={L} close={close} />)
                : share(roomUrl(d.id), d.title)
            }
          >
            <Icon n="share" />
          </button>
        )}
        <button
          class="ib fill sm"
          aria-label="More"
          onClick={e => openMenu(e.currentTarget, roomMenu(d, L, addSong, flow))}
        >
          <Icon n="more" />
        </button>
      </Top>
      <div class="ghero">
        {d.state !== 'asked' && (
          <div class="gpic">
            <Mosaic songs={S} r={22} eager wide />
          </div>
        )}
        <div class="grow">
          {d.for && <div class="eyebrow">For {d.for}</div>}
          <h1 class="big">{d.title}</h1>
          <p class="sub">
            {[
              d.songs.length && `${plural(d.songs.length, 'song')}${d.rev > 1 ? `, version ${d.rev}` : ''}`,
              d.agent === 'guest' && `with ${d.guest || 'your agent'}`,
              d.with ? 'made together' : d.may < MADE && 'shared with you',
            ]
              .filter(Boolean)
              .join(' · ')}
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
          {playable.length > 0 && <Heard songs={playable} list={d} />}
          <HostSwitch d={d} />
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
      </div>
      {d.may === MADE &&
        d.state === 'ready' &&
        d.agent === 'house' &&
        d.rev === 1 &&
        kept + out === 0 &&
        !d.brief.ear &&
        d.brief.born > 0 &&
        d.brief.legs?.length > 0 && (
          <div class="group" style="margin:16px 0 6px">
            <Li
              icon="heart_fill"
              tint="#d0485a"
              title={`Which songs were really ${d.for ? `${d.for}'s` : 'yours'}?`}
              sub="A few from each stage, yes or no. Then the list is made again from those."
              href={'/life/ear/' + d.id}
            />
          </div>
        )}
      {(d.state === 'waiting' || d.state === 'asked') &&
        (d.may === MADE ? (
          <Turn d={d} L={L} />
        ) : (
          <section class="turn">
            <div class="h3">Sent back</div>
            <p class="sub">The agent of whoever made this playlist reads it next.</p>
          </section>
        ))}
      {d.may === MADE && d.state === 'ready' && (d.rev > 1 || kept + out > 0) && <KeepList />}
      {(!busy || d.state === 'ordering') && <Rise d={d} />}
      {d.chapters.map(c => {
        const C = d.songs.filter(s => s.ch === c.id),
          only = d.chapters.length === 1 && c.title === d.title; // a list without sections has one, called like itself
        if (!C.length && !busy) return null;
        return (
          <section key={c.id} class={'chap' + (only ? ' only' : '')}>
            {!only && (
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
            )}
            <Said o={c} L={L} name={c.title} />
            {C.length ? (
              C.map(x => (
                <Fragment key={x.id}>
                  <Said o={x} L={L} name={x.s[1]} />
                  <JudgeRow x={x} s={by[x.id]} m={M[x.id]} L={L} list={S} i={S.indexOf(by[x.id])} ctx={ctx} />
                </Fragment>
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
const toQueue = S => ({ icon: 'next', label: 'Add to queue', on: () => P.enqueue(...S) });
const roomMenu = (d, L, addSong, flow) => {
  const some = d.songs.length > 0,
    mine = d.may === MADE;
  return [
    some && {
      icon: 'ext',
      label: 'Open in…',
      on: () => take(d),
    },
    some && toQueue(songsOf(d)),
    some && {
      icon: 'people',
      label: 'Listen to it together',
      on: () => {
        base.value = { title: d.title, songs: d.songs.map(s => s.id) };
        go('/room/new');
      },
    },
    some && { icon: 'plus', label: 'Add a song', on: () => addSong() },
    some && { icon: 'host', label: 'A host between the songs', on: () => hostSheet(d, L) },
    d.songs.length > 3 && { icon: 'sort', label: 'Order for the best flow', on: flow },
    { icon: 'pencil', label: 'Rename', on: () => openSheet(({ close }) => <RenameSheet d={d} L={L} close={close} />) },
    d.brief?.text &&
      some &&
      d.agent === 'house' && { icon: 'refresh', label: 'Make another, with new songs', on: () => another(d) },
    d.gone?.length && {
      icon: 'undo',
      label: `See the ${d.gone.length} taken out`,
      on: () => openSheet(({ close }) => <GoneSheet d={d} L={L} close={close} />),
    },
    null,
    mine &&
      (d.agent === 'house'
        ? {
            icon: 'bolt',
            label: `Hand it to ${nameOf()}`,
            on: () => openSheet(({ close }) => <HandSheet d={d} L={L} close={close} />),
          }
        : { icon: 'sparkles', label: "Let the site's agent take over", on: () => L.hand('house') }),
    null,
    mine
      ? {
          icon: 'trash',
          label: 'Delete',
          danger: true,
          on: () => openSheet(({ close }) => <DeleteSheet d={d} close={close} />),
        }
      : offList(d),
  ];
};
const offList = d => ({
  icon: 'x',
  label: 'Take it off my list',
  on: () => {
    go('/playlists', { replace: true });
    setTimeout(() => wipe(d.id, false), 300);
  },
});
/* It is the person's own assistant's turn: it is told by itself, or opened with the words in it. */
function Turn({ d, L }) {
  const who = d.guest && d.guest !== 'Your agent' ? d.guest : nameOf(),
    [run, setRun] = useState(null), // null: nothing started; else its address, which may be empty
    [busy, setBusy] = useState(() => runs.has(d.id)),
    text = words(d);
  const go_ = p => {
    setBusy(true);
    p.then(u => {
      setRun(u);
      setBusy(false);
    });
  };
  useEffect(() => {
    const p = runs.get(d.id);
    runs.delete(d.id);
    if (p) go_(p);
  }, [d.v]);
  const on = busy || run !== null;
  return (
    <section class="turn">
      <div class="h3">
        {on ? `${nameOf()} is on it` : d.state === 'asked' ? `Ready for ${who}` : `Sent back to ${who}`}
        {on && (
          <span class="dots">
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
      <p class="sub">
        {on
          ? 'It takes a few minutes. The songs appear here as it writes them; you can leave the page.'
          : d.state === 'asked'
            ? 'Open a chat with your request in it and press send there. The songs appear here.'
            : 'Open a chat with the message in it, or say in the one you have that you sent it back.'}
      </p>
      <div class="pair">
        {on
          ? run && (
              <a class="btn tint" href={run} target="_blank" rel="noopener">
                See what it is doing
              </a>
            )
          : auto() && (
              <button class="btn prime" onClick={() => go_(nudge(d))}>
                <Icon n="bolt" />
                Start Claude
              </button>
            )}
        {!on && !auto() && opens() && (
          <a
            class="btn prime"
            href={chatUrl(text)}
            target={/^https/.test(chatUrl(text)) ? '_blank' : null}
            rel="noopener"
          >
            <Icon n="ext" />
            Open {nameOf()}
          </a>
        )}
        {!on && (
          <button class="btn" onClick={() => copy(text, 'Message copied')}>
            <Icon n="copy" />
            Copy the message
          </button>
        )}
      </div>
      {!on && (
        <p class="cap">
          The first time, {nameOf()} has to know this site.{' '}
          <a href="/connect" style="color:var(--accent)">
            Connect it
          </a>
        </p>
      )}
      {d.may === MADE && (
        <button class="cap" style="color:var(--accent)" onClick={() => L.hand('house')}>
          Have this site make it instead
        </button>
      )}
    </section>
  );
}
/* Closed to whoever is looking. */
function Private() {
  return (
    <main class="page narrow">
      <Top backTo="/playlists" />
      <Empty icon="lock" title="This playlist is private">
        {user.value
          ? 'It is not in your account. If it is yours, open it with the whole link your assistant gave you.'
          : 'It opens for the person who made it. If that is you, sign in, or use the whole link your assistant gave you.'}
      </Empty>
      {!user.value && (
        <button class="btn prime wide" onClick={signIn}>
          <Icon n="logo_google" />
          Sign in
        </button>
      )}
    </main>
  );
}
/* A playlist somebody else made and shared, to listen to. */
function Shared({ d }) {
  const S = songsOf(d),
    by = Object.fromEntries(S.map(s => [s.id, s])),
    ctx = ctxOf(d),
    on = P.context.value?.room === d.id && P.playing.value;
  return (
    <main class="page room">
      <Wash s={S.find(s => s.art)} />
      <Top backTo="/playlists">
        <button class="ib fill sm" aria-label="Share" onClick={() => share(roomUrl(d.id), d.title)}>
          <Icon n="share" />
        </button>
        <button
          class="ib fill sm"
          aria-label="More"
          onClick={e =>
            openMenu(e.currentTarget, [
              S.length > 0 && {
                icon: 'ext',
                label: 'Open in…',
                on: () => take(d),
              },
              S.length > 0 && toQueue(S),
              F.friends.value.length > 0 && {
                icon: 'comment',
                label: 'Send to a friend',
                on: () => sendTo(listItem({ id: d.id, title: d.title, art: [S.find(s => s.art)?.art] })),
              },
              null,
              offList(d),
            ])
          }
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
          <p class="sub">{S.length ? plural(S.length, 'song') : 'Still being made'}</p>
          {S.length > 0 && (
            <div style="margin-top:16px;max-width:460px">
              <PlayPair songs={S} ctx={ctx} list={d} />
            </div>
          )}
          <HostSwitch d={d} />
        </div>
      </div>
      <Rise d={d} />
      {d.chapters.map(c => {
        const C = d.songs.filter(s => s.ch === c.id);
        return C.length ? (
          <section key={c.id} class="chap">
            {c.title !== d.title && (
              <header>
                <div class="grow">
                  <h2 class="h2">{c.title}</h2>
                </div>
              </header>
            )}
            <Said o={c} />
            <div class="songs">
              {C.map(x => {
                const s = by[x.id];
                return (
                  <Fragment key={x.id}>
                    <Said o={x} />
                    <SongRow
                      s={s}
                      list={S}
                      i={S.indexOf(s)}
                      ctx={ctx}
                      sub={
                        <>
                          {[s.artist, s.year || null].filter(Boolean).join(' · ')}
                          {x.note && <span class="nt2">{x.note}</span>}
                        </>
                      }
                    />
                  </Fragment>
                );
              })}
            </div>
          </section>
        ) : null;
      })}
      <a class="btn wide" style="margin-top:28px" href="/new">
        <Icon n="sparkles" />
        Have one made for someone
      </a>
    </main>
  );
}
/* Who else may open it. What was asked for and what was said stays with the maker whatever is chosen. */
const WHO = [
  ['', 'lock', 'Only you', 'It opens on your devices and for nobody else'],
  ['listen', 'listen', 'Others can listen', 'Anyone with the link hears the songs'],
  ['edit', 'pencil', 'Others can work on it', 'They can also mark songs, comment, add and move them'],
];
function ShareSheet({ L, close }) {
  const d = L.doc.value,
    is = d.kept ? d.open || '' : null, // from before playlists could be private
    mine = rooms.value.find(r => r.id === d.id),
    [busy, setBusy] = useState(null),
    set = async s => {
      setBusy(s.open ?? null);
      await L.share(s);
      if (s.open === '' && mine?.shown) F.showList(d.id, false).catch(() => {});
      setBusy(null);
    },
    friend = F.friends.value.length > 0 && (
      <button class="btn wide" style="margin-top:10px" onClick={() => sendTo(listItem(mine))}>
        <Icon n="comment" />
        Send to a friend
      </button>
    );
  return (
    <Sheet title="Share" onClose={close}>
      <div class="group" role="radiogroup" aria-label="Who can open it">
        {WHO.map(([k, icon, t, sub]) => (
          <button
            key={k}
            class="li"
            role="radio"
            aria-checked={is === k}
            style="--ind:59px"
            onClick={() => set({ open: k })}
          >
            <span class="ico" style={{ '--tint': k ? '#3a9d6e' : '#8e8e93' }}>
              <Icon n={icon} />
            </span>
            <span class="grow">
              <span class="t" style="display:block">
                {t}
              </span>
              <span class="cap" style="display:block">
                {sub}
              </span>
            </span>
            {busy === k ? <Spin /> : is === k && <Icon n="check" style="width:18px;height:18px;color:var(--accent)" />}
          </button>
        ))}
      </div>
      {is === null && (
        <p class="gf">
          This one is from before playlists could be private: whoever has its link sees and changes everything. Choose
          one to end that.
        </p>
      )}
      {is ? (
        <>
          <div class="group" style="margin-top:14px">
            <div class="li">
              <span class="grow">
                <span class="t" style="display:block">
                  Show the notes under the songs
                </span>
                <span class="cap" style="display:block">
                  The reasons your agent gave
                </span>
              </span>
              <Switch label="Show the notes under the songs" on={!d.bare} onChange={v => set({ bare: !v })} />
            </div>
            {F.page.value.seen !== 'nobody' && (
              <div class="li">
                <span class="grow">
                  <span class="t" style="display:block">
                    Show it on your page
                  </span>
                  <span class="cap" style="display:block">
                    {F.page.value.seen === 'friends' ? 'Friends find it there' : 'Anyone finds it there'}
                  </span>
                </span>
                <Switch
                  label="Show it on your page"
                  on={mine?.shown}
                  onChange={v => F.showList(d.id, v).catch(e => toast(e.message))}
                />
              </div>
            )}
          </div>
          <p class="gf">They never see what you asked for or what was said about it.</p>
          <button class="btn prime wide" style="margin-top:16px" onClick={() => share(roomUrl(d.id), d.title)}>
            <Icon n="share" />
            Send the link
          </button>
          {friend}
        </>
      ) : is === '' ? (
        <>
          <p class="gf">
            {user.value
              ? 'It is in your account, so it opens wherever you are signed in.'
              : 'It opens on this device. Sign in to have it on your others, or open your own link there and keep that to yourself.'}
          </p>
          {!user.value && (
            <button
              class="btn wide"
              style="margin-top:14px"
              onClick={() => copy(roomUrl(d.id, true), 'Your own link copied')}
            >
              <Icon n="copy" />
              Copy your own link
            </button>
          )}
          {friend}
        </>
      ) : null}
    </Sheet>
  );
}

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
        ...(d.brief.ear ? { ear: d.brief.ear } : {}),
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
    other = m?.by && m.by !== get('name', '') ? m.by : '', // in a list by several people, one of the others said it
    set = k => {
      lastKept.value = v !== k && k > 0 ? s.id : '';
      L.mark(s.id, { v: v === k ? 0 : k });
    };
  return (
    <div class={`jr${v < 0 ? ' no' : ''}${now ? ' now' : ''}${P.plays(s) === null ? ' off' : ''}`}>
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
          <Marks s={s} />
        </span>
        <span class="ar trunc">{s.artist}</span>
        <span class="wy">{[x.note, why].filter(Boolean).join(' · ')}</span>
        {m?.note && (
          <span class="nt">
            <Icon n="comment" />
            {other && other + ': '}
            {m.note}
          </span>
        )}
        {other && v !== 0 && !m.note && (
          <span class="nt">
            <Icon n={v < 0 ? 'x' : 'check'} />
            {other}
          </span>
        )}
        {mute && <span class="wy">No service has sound for this one</span>}
      </button>
      {(v < 0 || (v > 0 && lastKept.value === s.id)) && !m?.note && !other && (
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
        aria-label={'More for ' + s.title}
        onClick={e =>
          songMenu(e.currentTarget, s, {
            first: [
              { icon: 'comment', label: m?.note ? 'Change the comment' : 'Comment', on: () => noteSheet(L, x, m) },
              {
                icon: 'host',
                label: x.talk ? 'Change what the host says' : 'Let a host say something',
                on: () => sayBefore(L, x, s.title),
              },
            ],
          })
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

/* With a task set up at Claude the next run starts as soon as the playlist is sent back. */
function sendBack(L, text) {
  const d = L.doc.value,
    sent = L.review(text);
  if (d.agent === 'guest' && auto())
    runs.set(
      d.id,
      sent.then(() => nudge({ ...d, state: 'waiting' })),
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
            sendBack(L, t);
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
    frame = useRef(null), // where the video stands on the card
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
  /* A song that has no preview but a video plays a piece of it, in the place of the picture. */
  const film = !!P.film.value && !!s && P.now.value?.id === s.id;
  useLayoutEffect(() => {
    if (!film) return;
    const lay = () => {
      const r = card.current?.querySelector('.lart')?.getBoundingClientRect();
      if (r) spot.value = frame.current = { x: r.left, y: r.top, w: r.width, h: r.height };
    };
    lay();
    const t = setTimeout(lay, 420); // the card has come to rest
    addEventListener('resize', lay);
    return () => {
      clearTimeout(t);
      removeEventListener('resize', lay);
      spot.value = null;
    };
  }, [film, s?.id]);
  /* the next and back keys of a headset or the lock screen move the card too */
  useEffect(() => {
    const n = P.now.value;
    if (!n || P.context.value?.room !== id) return;
    const k = Q.findIndex(q => q.id === n.id);
    if (k >= 0 && k !== i) setI(k);
  }, [P.now.value?.id]);
  useEffect(() => {
    /* only someone who may judge goes through it card by card */
    if (L.shut.value || L.gone.value || d?.may === LISTENS) go('/p/' + id, { replace: true });
  }, [L.shut.value, L.gone.value, d?.may]);
  if (!d || d.may === LISTENS)
    return (
      <div class="lt">
        <Spin />
      </div>
    );
  const done = i >= Q.length;
  const step = v => {
    if (!x || fly) return;
    if (v !== null) L.mark(x.id, { v });
    if (film) P.stop();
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
      if (film) spot.value = { ...frame.current, x: frame.current.x + k };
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
        if (film) spot.value = frame.current;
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
                <a target="_blank" rel="noopener" href={doors(s).find(o => o.k === 'youtube').href}>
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
            {mute
              ? ''
              : film
                ? 'Thirty seconds of the video, from YouTube'
                : P.via.value === 'archive'
                  ? 'Thirty seconds of the record, from the Internet Archive'
                  : s.from === 'deezer'
                    ? 'Preview from Deezer'
                    : 'Preview provided courtesy of iTunes'}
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
          sendBack(L, t.trim());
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
  const who = nameOf(),
    msg = words({ ...d, state: 'waiting' }),
    over = () => L.hand('guest', who[0].toUpperCase() + who.slice(1));
  return (
    <Sheet title={`Hand it to ${who}`} onClose={close}>
      {shut => (
        <>
          <p class="sub" style="margin-bottom:14px">
            It sees what you kept, what you took out and what you wrote, and changes the playlist while you watch.
          </p>
          <div class="paste">
            <pre>{msg}</pre>
          </div>
          <div class="stack">
            {auto() ? (
              <button
                class="btn prime wide"
                onClick={() => {
                  over();
                  runs.set(d.id, nudge({ ...d, state: 'waiting' }));
                  shut();
                }}
              >
                <Icon n="bolt" />
                Start Claude
              </button>
            ) : (
              opens() && (
                <a
                  class="btn prime wide"
                  href={chatUrl(msg)}
                  target={/^https/.test(chatUrl(msg)) ? '_blank' : null}
                  rel="noopener"
                  onClick={over}
                >
                  <Icon n="ext" />
                  Open {who}
                </a>
              )
            )}
            <button
              class="btn wide"
              onClick={() => {
                copy(msg, 'Message copied');
                over();
              }}
            >
              <Icon n="copy" />
              Copy the message
            </button>
          </div>
          <p class="gf" style="text-align:center;margin-top:14px">
            It needs this site as a connector, once.{' '}
            <a href="/connect" style="color:var(--accent)" onClick={shut}>
              How
            </a>
          </p>
        </>
      )}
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
        toast(
          !r?.added?.length
            ? 'No such song was found'
            : r.other
              ? 'Only another recording was found. It is in'
              : 'Added',
        );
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
            {rooms.value
              .filter(r => r.title && (r.may || MADE) >= EDITS && r.state !== 'asked')
              .slice(0, 40)
              .map(r => (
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
