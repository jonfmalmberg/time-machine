/* A listening room (core/party.js, worker/party.js): what is on, what is coming, what people ask the DJ for, and who is here.
   On a phone it fills the screen, with the song at the top, the lists below and the line to the DJ at the foot. On a desktop the lists
   stand beside the song. On a big screen in the living room it shows the code that lets people in. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { encode } from 'uqr';
import { Icon, Mark } from '../ui/icons.jsx';
import {
  Art,
  Empty,
  Li,
  Sec,
  Seg,
  Sheet,
  Skeleton,
  Spin,
  Switch,
  Top,
  openMenu,
  openSheet,
  songMenu,
  Face,
  useKeyboard,
} from '../ui/kit.jsx';
import { palette } from '../ui/player.jsx';
import { card as spot } from '../ui/whole.jsx';
import * as P from '../core/player.js';
import { base, here, inviteUrl, myName, openRoom, parties, party } from '../core/party.js';
import { chatUrl, djHere, djWords, nameOf, opens } from '../core/assistant.js';
import { friends, send } from '../core/friends.js';
import { core, dig, keep } from '../core/data.js';
import { back, go } from '../core/router.js';
import { copy, get, plural, put, share, shape, toast } from '../core/store.js';
import { profile } from '../core/account.js';
import { flag, fold, song } from '../../shared/model.js';

const clock = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`,
  small = t => t.replace(/^./, c => c.toLowerCase()),
  SONG = 225; // seconds, until a player has said how long a song is

/* The way to a chat with these words in it. */
const away = text => ({ href: chatUrl(text), out: /^https/.test(chatUrl(text)) });

/* ---- opening one ---- */
export const guests = signal([]); // friends who get an invitation as soon as the room is open
const IDEAS = [
  ['Family evening', "Family evening at my mother's. From 8 to 80 years old. Dinner first, later we dance."],
  ['Friends far away', 'Two old friends in two cities, catching up. Whatever we feel like, nothing too loud.'],
  ['Dinner', 'Dinner for eight. Quiet at first, livelier with the dessert.'],
  ['A party', 'A birthday party in the living room. Everybody should want to dance.'],
  ['On the road', 'A long drive with four people. Songs to sing along to.'],
  ['Christmas Eve', 'Christmas Eve with the family. Some Christmas songs, and good music for the rest.'],
];
const invite = (name, id, title) =>
  send(name, '', { k: 'room', id, title: title.slice(0, 60) }).catch(e => toast(e.message));
export function NewParty() {
  const [t, set] = useState(() => get('evening', '')),
    [h, setH] = useState(3),
    [n, setN] = useState(myName.value || profile.value?.handle || ''),
    [who] = useState(guests.value), // friends this room is opened for
    [talks, setTalks] = useState(() => get('dj', true)),
    [busy, setBusy] = useState(false),
    from = base.value,
    able = n.trim() && (t.trim() || from || who.length);
  useEffect(() => {
    put('evening', t);
  }, [t]);
  useEffect(() => () => (guests.value = []), []); // left without opening it: nobody is invited
  async function open() {
    if (busy || !able) return;
    setBusy(true);
    try {
      myName.value = n.trim();
      const id = await openRoom({
        ...(who.length ? { title: `${n.trim()} and ${who.join(', ')}` } : {}),
        text: t.trim() || (who.length ? 'Friends listening together. Whatever they feel like.' : ''),
        minutes: h * 60,
        voice: talks,
        from: from && { title: from.title, songs: from.songs },
      });
      base.value = null;
      put('evening', '');
      party(id);
      for (const f of guests.value) invite(f, id, from?.title || t.trim());
      guests.value = [];
      go('/room/' + id, { replace: true });
    } catch (e) {
      toast(e.message);
      setBusy(false);
    }
  }
  return (
    <main class="page narrow">
      <Top backTo="/playlists" />
      <h1 class="big">Listen together</h1>
      <p class="lead" style="margin:6px 0 18px">
        A room with a DJ. People come in by a link or a code, without an account. They ask for songs and vote on what
        comes next, and the DJ plays for all of them.
      </p>
      {guests.value.length > 0 && (
        <div class="group" style="margin-bottom:14px">
          {guests.value.map(f => (
            <div key={f} class="li">
              <Face n={f} size={30} />
              <span class="grow t trunc">{f} gets an invitation</span>
              <button
                class="ib sm fill"
                aria-label={`Not to ${f}`}
                onClick={() => (guests.value = guests.value.filter(x => x !== f))}
              >
                <Icon n="x" />
              </button>
            </div>
          ))}
        </div>
      )}
      {from && (
        <div class="group" style="margin-bottom:14px">
          <Li
            icon="playlists"
            tint="#3f72b5"
            title={from.title}
            sub={`Begins with its ${plural(from.songs.length, 'song')}`}
          >
            <button class="ib sm fill" aria-label="Without this playlist" onClick={() => (base.value = null)}>
              <Icon n="x" />
            </button>
          </Li>
        </div>
      )}
      <textarea
        class="ta"
        rows={4}
        value={t}
        maxLength={800}
        placeholder={
          from || who.length
            ? 'What is the occasion? This can stay empty.'
            : 'What is the occasion? Who is there, and what happens when?'
        }
        aria-label="What is the occasion?"
        onInput={e => set(e.currentTarget.value)}
        onKeyDown={e => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && open()}
      />
      <div class="chips" style="margin-top:12px">
        {IDEAS.map(([l, x]) => (
          <button key={l} class="chip" onClick={() => set(x)}>
            {l}
          </button>
        ))}
      </div>
      <div class="group" style="margin-top:22px">
        <div class="li">
          <span class="grow t">Hours</span>
          <button class="ib sm fill" aria-label="Fewer" onClick={() => setH(Math.max(1, h - 1))}>
            <Icon n="minus" />
          </button>
          <b class="num" style="width:34px;text-align:center">
            {h}
          </b>
          <button class="ib sm fill" aria-label="More" onClick={() => setH(Math.min(12, h + 1))}>
            <Icon n="plus" />
          </button>
        </div>
        <div class="li">
          <span class="grow">
            <span class="t" style="display:block">
              The DJ speaks
            </span>
            <span class="cap" style="display:block">
              A few words now and then: who asked for a song, and where it comes from
            </span>
          </span>
          <Switch
            label="The DJ speaks"
            on={talks}
            onChange={v => {
              setTalks(v);
              put('dj', v);
            }}
          />
        </div>
        <label class="li">
          <span class="t">Your name</span>
          <input
            class="inl"
            value={n}
            maxLength={24}
            autocomplete="given-name"
            placeholder="As the others know you"
            onInput={e => setN(e.currentTarget.value)}
          />
        </label>
      </div>
      <button class="btn prime wide" style="margin-top:22px" disabled={busy || !able} onClick={open}>
        {busy ? <Spin /> : <Icon n="people" />}
        Open the room
      </button>
      {opens() && !from && !who.length && (
        <div class="group" style="margin-top:12px">
          <Li
            icon="bolt"
            tint="#8d6bff"
            title={`${nameOf()} as the DJ`}
            sub={
              t.trim()
                ? 'Opens a chat with this in it. Your own assistant opens the room'
                : 'First say what the occasion is'
            }
            {...(t.trim() ? away(djWords(t.trim(), h)) : {})}
          />
        </div>
      )}
      <p class="gf">
        The songs play whole, from YouTube. One device can play for the whole room, or each person listens on their own,
        in step.
      </p>
    </main>
  );
}

/* ---- in the room ---- */
export function PartyView({ id }) {
  const [L] = useState(() => party(id)),
    s = L.state.value;
  useEffect(() => L.look(), []);
  if (s === 'joining') return <Wait />;
  if (s === 'gone' || s === 'out' || s === 'full')
    return (
      <main class="page narrow">
        <h1 class="big" style="margin-top:20vh">
          {{ gone: 'This room is closed', out: 'The host has shown you out', full: 'The room is full' }[s]}
        </h1>
        <p class="lead" style="margin:10px 0 24px">
          {
            {
              gone: 'Rooms are cleared away a month after the last visit.',
              out: 'You can open a room of your own.',
              full: 'Nobody else fits in.',
            }[s]
          }
        </p>
        <a class="btn prime" href="/room/new">
          Open a room
        </a>
      </main>
    );
  return s === 'name' ? <Door L={L} /> : <Room L={L} />;
}
const Wait = () => (
  <div class="rm wait">
    <Spin />
  </div>
);
/* The colours of the song that is on, behind everything. */
function useWash(s) {
  const [c, set] = useState(null);
  useEffect(() => {
    let on = true;
    if (s) palette(s).then(c => on && set(c));
    return () => {
      on = false;
    };
  }, [s?.id]);
  return c ? { '--a': c[0], '--b': c[1] } : null;
}
const songOf = x => x && keep(song(x.s));

/* The door: who are you, and where does the music play? The tap that answers it is also what lets a browser make sound. */
function Door({ L }) {
  const h = L.head.value,
    on = songOf(L.now.value),
    [n, set] = useState(myName.value),
    [busy, setBusy] = useState(false),
    wash = useWash(on),
    mine = !!L.row.key,
    inn = plays => {
      if (!n.trim() || busy) return;
      setBusy(true);
      L.join(n.trim());
      if (plays) L.play();
    };
  return (
    <div class="rm door" style={wash}>
      <div class="rm-wash" />
      <div class="in">
        {on ? <Art s={on} size={132} r={28} px={440} eager /> : <Mark class="mk" />}
        <div>
          <h1 class="big">{h?.title}</h1>
          <p class="sub">
            {[
              on && `Now ${on.title} by ${on.artist}`,
              L.people.value.length > 0 && `${plural(L.people.value.length, 'person', 'people')} here`,
            ]
              .filter(Boolean)
              .join(' · ') || 'A listening room with a DJ'}
          </p>
        </div>
        <label class="field">
          <Icon n="person" />
          <input
            value={n}
            maxLength={24}
            placeholder="Your name"
            aria-label="Your name"
            autocomplete="given-name"
            onInput={e => set(e.currentTarget.value)}
          />
        </label>
        <div class="two">
          <button class="btn prime" disabled={!n.trim() || busy} onClick={() => inn(false)}>
            {busy ? <Spin /> : <Icon n="people" />}
            <span>
              Come in
              <small>{mine ? 'Another device plays the music' : 'The music plays over there'}</small>
            </span>
          </button>
          <button class="btn tint" disabled={!n.trim() || busy} onClick={() => inn(true)}>
            <Icon n="sound" />
            <span>
              Come in and play here
              <small>This device plays, in step with the others</small>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

const tv = signal(false); // the big screen
function Room({ L }) {
  const [tab, setTab] = useState('next'),
    [seenAsks, setSeen] = useState(0),
    box = useRef(),
    h = L.head.value,
    n = L.now.value,
    s = songOf(n),
    wash = useWash(s),
    over = h.state === 'over',
    asks = L.asks.value,
    news = asks.filter(a => !a.quiet && a.who !== L.me.value?.i && a.at > seenAsks).length,
    both = useWide(1460) && !tv.value;
  useEffect(() => {
    if (tab === 'asks' || both) setSeen(asks.at(-1)?.at || 0);
  }, [tab, both, asks.length]);
  useEffect(() => {
    if (over && tab !== 'asks') setTab('past');
  }, [over]);
  useKeyboard(box);
  useEffect(() => () => (tv.value = false), []);
  return (
    <div
      class={
        'rm' + (L.plays ? ' loud' : '') + (tv.value ? ' tv dark' : '') + (both ? ' both' : '') + (over ? ' over' : '')
      }
      style={wash}
      ref={box}
    >
      <div class="rm-wash" />
      <Bar L={L} />
      <Stage L={L} s={s} />
      {tv.value ? (
        <Screen L={L} />
      ) : (
        <>
          <section class="rm-list">
            {!both && (
              <div class="rm-seg">
                <Seg
                  label="Lists"
                  value={tab}
                  onChange={setTab}
                  options={[
                    ...(over ? [] : [['next', 'Coming']]),
                    ['asks', <>Requests{news > 0 && tab !== 'asks' && <em class="dot" />}</>],
                    ['past', 'Played'],
                  ]}
                />
              </div>
            )}
            {both && (
              <div class="rm-seg">
                <Seg
                  label="Lists"
                  value={tab === 'past' ? 'past' : 'next'}
                  onChange={setTab}
                  options={[...(over ? [] : [['next', 'Coming']]), ['past', 'Played']]}
                />
              </div>
            )}
            {tab === 'past' ? <Past L={L} /> : tab === 'asks' && !both ? <Asks L={L} /> : <Coming L={L} />}
            {!both && !over && <Line L={L} open={tab === 'asks'} asked={() => setTab('asks')} />}
          </section>
          {both && (
            <section class="rm-list">
              <div class="rm-seg hd">Requests</div>
              <Asks L={L} />
              {!over && <Line L={L} open />}
            </section>
          )}
        </>
      )}
    </div>
  );
}
const useWide = px => {
  const q = matchMedia(`(min-width:${px}px) and (min-height:500px)`),
    [on, set] = useState(q.matches);
  useEffect(() => {
    const f = () => set(q.matches);
    q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  return on;
};
/* ---- the bar at the top ---- */
/* What part of the evening it is, and until when: from the minutes of music played, so a pause moves it. */
function partNow(L) {
  const h = L.head.value,
    n = L.now.value;
  if (!h?.arc.length) return null;
  const m = h.spent + Math.max(0, Math.min(L.pos(), n?.dur || 600)) / 60,
    i = Math.max(
      0,
      h.arc.findIndex(a => m < a.to),
    ),
    a = m >= h.arc.at(-1).to ? h.arc.at(-1) : h.arc[i];
  return { a, next: h.arc[h.arc.indexOf(a) + 1], left: Math.max(0, a.to - m), m };
}
function Bar({ L }) {
  const h = L.head.value,
    P0 = L.people.value,
    me = L.me.value,
    p = partNow(L),
    n = L.now.value;
  L.beat.value; // the minute hand
  const line =
    L.state.value === 'away'
      ? 'No connection. Trying again'
      : h.state === 'over'
        ? 'The evening is over'
        : h.state === 'thinking'
          ? 'The DJ is planning the evening'
          : p &&
            (n?.at
              ? p.next
                ? `${p.a.title} until about ${clock(Date.now() + p.left * 6e4)}`
                : p.a.title
              : h.arc
                  .map(a => small(a.title))
                  .join(', then ')
                  .replace(/^./, c => c.toUpperCase()));
  return (
    <header class="rm-bar">
      <button class="ib fill sm bk" aria-label="Back" onClick={() => back('/playlists')}>
        <Icon n="back" />
      </button>
      <button class="nm" onClick={() => openSheet(({ close }) => <Evening L={L} close={close} />)}>
        <b class="trunc">{h.title}</b>
        <span class="trunc">{line}</span>
      </button>
      <button
        class="pile"
        aria-label={`${plural(P0.length, 'person', 'people')} here. Invite`}
        onClick={() => openSheet(({ close }) => <People L={L} close={close} />)}
      >
        {P0.slice(0, shape.value === 'wide' ? 5 : 2).map(p => (
          <Face key={p.i} p={p} />
        ))}
        {P0.length > (shape.value === 'wide' ? 5 : 2) && <span class="face more">{P0.length}</span>}
        <span class="face add">
          <Icon n="invite" />
        </span>
      </button>
      <button class="ib fill sm" aria-label="More" onClick={e => menu(e.currentTarget, L, me)}>
        <Icon n="more" />
      </button>
    </header>
  );
}
const say = (title, label, value, max, rows, on) =>
  openSheet(({ close }) => {
    const [t, set] = useState(value);
    return (
      <Sheet title={title} onClose={close}>
        {shut => (
          <>
            {rows ? (
              <textarea
                class="ta"
                rows={rows}
                value={t}
                maxLength={max}
                aria-label={label}
                onInput={e => set(e.currentTarget.value)}
              />
            ) : (
              <label class="field">
                <input value={t} maxLength={max} aria-label={label} onInput={e => set(e.currentTarget.value)} />
              </label>
            )}
            <button
              class="btn prime wide"
              style="margin-top:14px"
              disabled={!t.trim()}
              onClick={() => {
                on(t.trim());
                shut();
              }}
            >
              Done
            </button>
          </>
        )}
      </Sheet>
    );
  });
async function keepIt(L) {
  try {
    const id = await L.keep();
    toast('Kept as a playlist', ['Open', () => go('/p/' + id)]);
  } catch (e) {
    toast(e.message);
  }
}
function menu(el, L, me) {
  const h = L.head.value,
    n = L.now.value,
    over = h.state === 'over',
    host = me?.host && !over;
  openMenu(el, [
    !over && {
      icon: L.plays ? 'mute' : 'sound',
      label: L.plays ? 'Stop playing here' : 'Play here',
      sub: L.plays ? 'This device stays a remote' : 'On this device, in step with the others',
      on: () => L.play(!L.plays),
    },
    matchMedia('(min-width:900px) and (min-height:500px)').matches && {
      icon: 'film',
      label: tv.value ? 'Leave the big screen' : 'Big screen',
      sub: tv.value ? null : 'With the code that lets people in',
      on: () => screen(!tv.value),
    },
    null,
    host &&
      n && {
        icon: n.held ? 'play' : 'pause',
        label: n.held ? 'Go on' : 'Pause for everybody',
        on: () => L.send({ t: 'pause', on: !n.held }),
      },
    host && n && { icon: 'next', label: 'Next song', on: () => L.send({ t: 'skip' }) },
    host && {
      icon: 'host',
      label: h.voice ? 'The DJ keeps quiet' : 'Let the DJ speak',
      sub: h.voice ? 'Only music from now on' : 'A few words between the songs',
      on: () => L.send({ t: 'voice', on: !h.voice }),
    },
    host &&
      opens() && {
        icon: 'bolt',
        label: `${nameOf()} as the DJ`,
        sub: h.dj ? 'Opens another chat about this room' : 'Your own assistant, in a chat',
        ...away(djHere(h.title, inviteUrl(L.id, true))),
      },
    host && {
      icon: 'clock',
      label: 'An hour longer',
      on: () => (L.send({ t: 'longer', by: 60 }), toast('One hour more')),
    },
    host && {
      icon: 'pencil',
      label: 'Change the evening',
      on: () =>
        say('Change the evening', 'What is the occasion?', me.about || '', 800, 5, text =>
          L.send({ t: 'about', text }),
        ),
    },
    host && {
      icon: 'note',
      label: 'Rename the room',
      on: () => say('Rename the room', 'Name', h.title, 60, 0, title => L.send({ t: 'title', title })),
    },
    null,
    me && {
      icon: 'person',
      label: 'Change my name',
      on: () =>
        say('Your name', 'Your name', me.n, 24, 0, name => ((myName.value = name), L.send({ t: 'name', name }))),
    },
    h.played > 0 && {
      icon: 'playlists',
      label: 'Keep as a playlist',
      sub: 'What was played so far',
      on: () => keepIt(L),
    },
    host && {
      icon: 'moon',
      label: 'End the evening',
      danger: true,
      on: () =>
        openSheet(({ close }) => (
          <Sheet title="End the evening?" onClose={close}>
            {shut => (
              <>
                <p class="sub">
                  The music stops for everybody. What was played stays here and can be kept as a playlist.
                </p>
                <button class="btn prime wide" style="margin-top:18px" onClick={() => (L.send({ t: 'end' }), shut())}>
                  End it
                </button>
              </>
            )}
          </Sheet>
        )),
    },
  ]);
}
const screen = on => {
  tv.value = on;
  if (on) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
};
document.addEventListener('fullscreenchange', () => !document.fullscreenElement && (tv.value = false));

/* ---- what is on ---- */
function Stage({ L, s }) {
  const h = L.head.value,
    n = L.now.value,
    me = L.me.value,
    hole = useRef(),
    film = L.plays && P.film.value === 'youtube' && P.now.value?.id === s?.id,
    lost = L.lost.value && L.lost.value === n?.q,
    stands = L.plays && L.stalled.value > 0,
    again = !L.plays && L.row.loud && h.state === 'open',
    saying = (L.beat.value, L.plays && n?.say && n.at && L.pos() < -0.5);
  /* the service's player lies in the place the page keeps free for it */
  useLayoutEffect(() => {
    if (!film) return;
    const lay = () => {
      const r = hole.current?.getBoundingClientRect(),
        o = spot.peek();
      if (
        r &&
        (!o || ['x', 'y', 'w', 'h'].some((k, i) => Math.abs(o[k] - [r.left, r.top, r.width, r.height][i]) > 0.5))
      )
        spot.value = { x: r.left, y: r.top, w: r.width, h: r.height, flat: true };
    };
    lay();
    const o = new ResizeObserver(lay);
    o.observe(hole.current);
    o.observe(document.documentElement);
    const t = setInterval(lay, 400); // the title above it may take a second line
    addEventListener('resize', lay);
    window.visualViewport?.addEventListener('resize', lay);
    return () => {
      o.disconnect();
      clearInterval(t);
      removeEventListener('resize', lay);
      window.visualViewport?.removeEventListener('resize', lay);
      spot.value = null;
    };
  }, [film]);
  if (h.state === 'over')
    return (
      <div class="rm-stage end">
        <div class="tx">
          <b>That was the evening</b>
          <span>{plural(h.played, 'song')}</span>
        </div>
        {h.played > 0 && (
          <button class="btn prime" onClick={() => keepIt(L)}>
            <Icon n="playlists" />
            Keep as a playlist
          </button>
        )}
      </div>
    );
  if (!s)
    return (
      <div class="rm-stage none">
        <div class="tx">
          <b>{h.state === 'thinking' ? 'One moment' : 'Where should it play?'}</b>
          <span>
            {h.state === 'thinking'
              ? 'The DJ reads what you said of the evening and looks for songs.'
              : 'The music begins when the first device plays it. The others can ask and vote.'}
          </span>
        </div>
        {h.state === 'open' ? (
          <button class="btn prime" onClick={() => L.play()}>
            <Icon n="sound" />
            Play here
          </button>
        ) : (
          <Spin />
        )}
      </div>
    );
  const cc = s.cc && core.value?.cty[s.cc];
  return (
    <div class="rm-stage">
      <div class={'pic' + (film ? ' film' : '')} ref={hole}>
        {!film && <Art key={s.id} s={s} fluid r={L.plays ? 22 : 16} px={640} eager />}
        {saying && !film && (
          <span class="ov dj">
            <small>
              <Icon n="host" />
              {n.from || 'The DJ'}
            </small>
            <span class={n.say.length > 220 ? 'long' : ''}>{n.say}</span>
          </span>
        )}
        {L.plays && !film && P.waiting.value && (
          <span class="ov">
            <Spin />
          </span>
        )}
      </div>
      <div class="tx">
        <a class="t" href={'/song/' + s.id}>
          {s.title}
        </a>
        <span class="a">
          {s.aids?.[0] ? <a href={'/artist/' + s.aids[0]}>{s.artist}</a> : s.artist}
          {s.year ? ` · ${s.year}` : ''}
          {cc ? ` · ${flag(s.cc)}` : ''}
        </span>
        {n.who && (
          <span class="by">
            <Face p={{ n: n.who, c: n.c }} size={17} /> {n.who === me?.n ? 'You asked for it' : `${n.who} asked for it`}
          </span>
        )}
      </div>
      <Votes L={L} x={n} big />
      <Time L={L} />
      <div class="rm-more">
        <Arc L={L} />
        <div class="acts">
          {me?.host && (
            <>
              <button class="btn small" onClick={() => L.send({ t: 'pause', on: !n.held })}>
                <Icon n={n.held ? 'play' : 'pause'} />
                {n.held ? 'Go on' : 'Pause'}
              </button>
              <button class="btn small" onClick={() => L.send({ t: 'skip' })}>
                <Icon n="next" />
                Next song
              </button>
            </>
          )}
          <button class="btn small" onClick={() => screen(true)}>
            <Icon n="film" />
            Big screen
          </button>
          <button class="btn small" onClick={() => L.play(!L.plays)}>
            <Icon n={L.plays ? 'mute' : 'sound'} />
            {L.plays ? 'Stop playing here' : 'Play here'}
          </button>
        </div>
      </div>
      {(lost || again || stands || (!n.at && h.state === 'open')) && (
        <div class="rm-note">
          {lost ? (
            <span>It cannot be played on this device. The others hear it, and you are back in with the next one.</span>
          ) : n.held ? (
            <>
              <span>Paused by the host.</span>
              {me?.host && (
                <button class="btn small" onClick={() => L.send({ t: 'pause', on: false })}>
                  Go on
                </button>
              )}
            </>
          ) : stands ? (
            <>
              <span>Paused on this device. The room goes on.</span>
              <button class="btn small prime" onClick={() => L.again()}>
                Go on here
              </button>
            </>
          ) : again ? (
            <>
              <span>This device played the music.</span>
              <button class="btn small prime" onClick={() => L.play()}>
                Play here again
              </button>
            </>
          ) : (
            !L.plays && (
              <>
                <span>No device plays just now.</span>
                <button class="btn small prime" onClick={() => L.play()}>
                  Play here
                </button>
              </>
            )
          )}
        </div>
      )}
    </div>
  );
}
function Time({ L }) {
  L.beat.value;
  const n = L.now.value,
    dur = n?.dur || 0,
    at = Math.max(0, Math.min(L.pos(), dur || 1e9));
  return (
    <div class="rm-time" aria-hidden="true">
      <i style={{ '--p': dur ? at / dur : 0 }} />
      <span>{n?.at || at ? mmss(at) : ''}</span>
      <span>{dur ? mmss(dur) : ''}</span>
    </div>
  );
}

/* Yes or no with one tap, love or hate with the next. */
const UP = { 0: 1, 1: 2, 2: 0 },
  DOWN = { 0: -1, '-1': -2, '-2': 0 };
function Votes({ L, x, big }) {
  const v = L.me.value?.v[x.q] || 0,
    n = x.n || {},
    yes = (n.yes || 0) + (n.love || 0),
    no = (n.no || 0) + (n.hate || 0),
    vote = (e, to) => {
      e.stopPropagation();
      put('voted', get('voted', 0) + 1);
      L.vote(x.q, to);
    };
  return (
    <span class={'votes' + (big ? ' big' : '')}>
      <button
        class={v < 0 ? 'on no' + (v < -1 ? ' much' : '') : ''}
        aria-label={`${v === -1 ? 'Anything but this' : v === -2 ? 'Take back' : 'No'}: ${x.s[1]}. ${plural(no, 'person', 'people')} said no`}
        aria-pressed={v < 0}
        onClick={e => vote(e, DOWN[Math.min(0, v)])}
      >
        <Icon n={v === -2 ? 'ban' : v === -1 ? 'nope_fill' : 'nope'} />
        {no > 0 && <em>{no}</em>}
      </button>
      <button
        class={v > 0 ? 'on yes' + (v > 1 ? ' much' : '') : ''}
        aria-label={`${v === 1 ? 'Love it' : v === 2 ? 'Take back' : 'Yes'}: ${x.s[1]}. ${plural(yes, 'person', 'people')} said yes`}
        aria-pressed={v > 0}
        onClick={e => vote(e, UP[Math.max(0, v)])}
      >
        <Icon n={v === 2 ? 'heart_fill' : v === 1 ? 'thumb_fill' : 'thumb'} />
        {yes > 0 && <em>{yes}</em>}
      </button>
    </span>
  );
}

/* ---- what is coming ---- */
const still = matchMedia('(prefers-reduced-motion: reduce)');
/* Songs that change places travel there, so that one sees what a vote does. */
function useTravel(ref, keys) {
  const was = useRef(new Map());
  useLayoutEffect(() => {
    const now = new Map();
    for (const el of ref.current?.children || []) {
      const k = el.dataset.k;
      if (!k) continue;
      now.set(k, el.offsetTop);
      const y = was.current.get(k);
      if (still.matches || !was.current.size) continue;
      if (y === undefined)
        el.animate(
          [
            { opacity: 0, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 320, easing: 'ease-out' },
        );
      else if (Math.abs(y - el.offsetTop) > 2)
        el.animate([{ transform: `translateY(${y - el.offsetTop}px)` }, { transform: 'none' }], {
          duration: 520,
          easing: 'cubic-bezier(.22,.9,.3,1)',
        });
    }
    was.current = now;
  }, [keys]);
}
function Coming({ L }) {
  const box = useRef(),
    N = L.next.value,
    h = L.head.value,
    n = L.now.value,
    me = L.me.value,
    p = partNow(L),
    m0 = h.spent + (n?.dur || SONG) / 60; // when the next song begins, in minutes of music
  useTravel(box, N.map(x => x.q).join());
  if (h.state === 'thinking')
    return (
      <div class="rm-scroll">
        <Skeleton n={7} />
      </div>
    );
  let was = p?.a;
  return (
    <div class="rm-scroll" ref={box}>
      {get('voted', 0) < 2 && N.length > 0 && <p class="hint">Tap once for yes or no, twice for love or hate.</p>}
      {N.map((x, i) => {
        const m = m0 + (i * SONG) / 60,
          a = h.arc.find(a => m < a.to) || h.arc.at(-1),
          turn = a && was && a !== was,
          s = songOf(x);
        was = a;
        return [
          turn && (
            <div class="part" key={'p' + a.title} data-k={'p' + a.title}>
              {a.title}
              {n?.at ? <span>from about {clock(Date.now() + Math.max(0, (m - (p?.m || 0)) * 6e4))}</span> : null}
            </div>
          ),
          <div class={'rq' + (i ? '' : ' first')} key={x.q} data-k={'q' + x.q}>
            <button
              class="hit"
              aria-label={`${s.title}, ${s.artist}. More`}
              onClick={e => rowMenu(e.currentTarget, s, x, L, me)}
            >
              <Art s={s} size={48} />
              <span class="tx">
                <span class="tt trunc">{s.title}</span>
                <span class="ar trunc">
                  {!i && <i>Next</i>}
                  {!i && ' · '}
                  {[s.artist, s.year || null].filter(Boolean).join(' · ')}
                </span>
                {x.who && (
                  <span class="by">
                    <Face p={{ n: x.who, c: x.c }} size={15} /> {x.who}
                  </span>
                )}
              </span>
            </button>
            <Votes L={L} x={x} />
          </div>,
        ];
      })}
      {h.state === 'open' && !N.length && (
        <Empty icon="note" title="Nothing more is coming">
          Ask for a song.
        </Empty>
      )}
    </div>
  );
}
const rowMenu = (el, s, x, L, me) =>
  songMenu(el, s, {
    first: [
      me?.host && { icon: 'trash', label: 'Take it off the list', on: () => L.send({ t: 'drop', q: x.q }) },
      me?.host && null,
    ],
  });

/* ---- what people ask for ---- */
function Asks({ L }) {
  const box = useRef(),
    A = L.asks.value,
    me = L.me.value,
    low = useRef(true);
  useLayoutEffect(() => {
    const b = box.current;
    if (b && low.current) b.scrollTop = b.scrollHeight;
  }, [A]);
  return (
    <div
      class="rm-scroll chat"
      ref={box}
      role="log"
      aria-label="Requests"
      onScroll={e => {
        const b = e.currentTarget;
        low.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60;
      }}
    >
      {A.map((a, i) =>
        a.quiet ? (
          <p key={a.i} class="qt">
            {a.say}
          </p>
        ) : a.by ? (
          <div key={a.i} class={'msg ag' + (A[i - 1]?.by && !A[i - 1].quiet ? ' same' : '')}>
            <span class={'face' + (A[i - 1]?.by && !A[i - 1].quiet ? ' no' : '')}>
              <Icon n="host" />
            </span>
            <div class="mb">
              {!(A[i - 1]?.by && !A[i - 1].quiet) && <b>{a.by}</b>}
              <div class="bub them">{a.say}</div>
            </div>
          </div>
        ) : a.say ? (
          <div key={a.i} class="msg dj">
            <Mark class="face" />
            <div class="bub them">{a.say}</div>
          </div>
        ) : (
          <Ask
            key={a.i}
            a={a}
            L={L}
            own={a.who === me?.i}
            same={A[i - 1]?.who === a.who && !A[i - 1].quiet}
            v={me?.v[a.i] || 0}
          />
        ),
      )}
    </div>
  );
}
function Ask({ a, L, own, same, v }) {
  const s = a.s && songOf(a);
  return (
    <div class={'msg' + (own ? ' own' : '') + (same ? ' same' : '')}>
      {!own && (same ? <span class="face no" /> : <Face p={{ n: a.name, c: a.c }} size={30} />)}
      <div class="mb">
        {!own && !same && <b>{a.name}</b>}
        <div class={'bub ' + (own ? 'me' : 'them')}>{a.text}</div>
        {!a.chat && (
          <div class="fate">
            {a.note === '…' ? (
              <span class="dots" aria-label="The DJ is thinking">
                <i />
                <i />
                <i />
              </span>
            ) : (
              <>
                {s && <Art s={s} size={22} r={5} />}
                <span class="nt">
                  {a.note}
                  {s && !fold(a.text).includes(fold(s.title)) && <> · {s.title}</>}
                </span>
                <span class="ud">
                  <button
                    aria-label={`For it. ${a.up}`}
                    aria-pressed={v > 0}
                    class={v > 0 ? 'on' : ''}
                    onClick={() => L.up(a.i, v > 0 ? 0 : 1)}
                  >
                    <Icon n="rise" />
                    {a.up > 0 && a.up}
                  </button>
                  <button
                    aria-label={`Against it. ${a.down}`}
                    aria-pressed={v < 0}
                    class={v < 0 ? 'on no' : ''}
                    onClick={() => L.up(a.i, v < 0 ? 0 : -1)}
                  >
                    <Icon n="fall" />
                    {a.down > 0 && a.down}
                  </button>
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
const QUICK = [
  'Livelier',
  'Calmer',
  'Something to dance to',
  'A slow song',
  'Something from the 80s',
  'Jazz',
  'Something Italian',
];
/* The line to the DJ. While somebody types, songs, artists and styles of the library are offered: a tap asks for exactly that one. */
function Line({ L, open, asked }) {
  const [t, set] = useState(''),
    [S, setS] = useState([]),
    [on, setOn] = useState(false),
    ab = useRef(null),
    inp = useRef();
  useEffect(() => {
    ab.current?.abort();
    const q = t.trim();
    if (q.length < 2) return setS([]);
    const c = (ab.current = new AbortController()),
      w = setTimeout(async () => {
        try {
          setS(offers(q, await dig(q, c.signal)));
        } catch (e) {}
      }, 220);
    return () => clearTimeout(w);
  }, [t]);
  const send = (text = t.trim(), ref) => {
    if (!text) return;
    L.ask(text, ref);
    set('');
    setS([]);
    inp.current?.blur();
    asked?.();
  };
  return (
    <div class="rm-line">
      {on && S.length > 0 && (
        <div class="offers" role="listbox" onPointerDown={e => e.preventDefault()}>
          {S.map(o => (
            <button key={o.k} role="option" onClick={() => send(o.text, o.ref)}>
              {o.s ? (
                <Art s={o.s} size={38} r={o.ref.artist ? 19 : 8} />
              ) : (
                <span class="gi">
                  <Icon n="guitar" />
                </span>
              )}
              <span class="tx">
                <span class="trunc">{o.name}</span>
                <small class="trunc">{o.sub}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      {open && !t && (
        <div class="chips">
          {QUICK.map(q => (
            <button key={q} class="chip" onClick={() => send(q)}>
              {q}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={e => {
          e.preventDefault();
          send();
        }}
      >
        <label class="field">
          <input
            ref={inp}
            value={t}
            maxLength={200}
            enterkeyhint="send"
            placeholder="Ask for a song, an artist, a mood"
            aria-label="Ask the DJ"
            autocomplete="off"
            onFocus={() => setOn(true)}
            onBlur={() => setTimeout(() => setOn(false), 120)}
            onInput={e => set(e.currentTarget.value)}
          />
        </label>
        <button class="ib go" aria-label="Ask" disabled={!t.trim()}>
          <Icon n="send" />
        </button>
      </form>
    </div>
  );
}
/* Of what was typed: an artist or two, a style, and songs that can be played whole here. */
function offers(q, L) {
  const f = fold(q),
    fits = n => (' ' + fold(n)).includes(' ' + f),
    A = new Map(),
    out = [];
  for (const s of L)
    s.artist.split(', ').forEach((n, i) => {
      if (s.aids?.[i] && fits(n)) {
        const a = A.get(s.aids[i]) || { n: 0, name: n, s };
        a.n += s.pop + (fold(n) === f ? 200 : 0);
        A.set(s.aids[i], a);
      }
    });
  for (const [id, a] of [...A].sort((x, y) => y[1].n - x[1].n).slice(0, 2))
    out.push({ k: 'a' + id, name: a.name, sub: 'Something by them', text: a.name, s: a.s, ref: { artist: id } });
  const G = Object.values(core.value?.gen || {})
    .filter(g => fits(g.name.replace(/\s*\(.*\)/, '')))
    .sort((a, b) => b.n - a.n)
    .slice(0, 1);
  for (const g of G) out.push({ k: 'g' + g.id, name: g.name, sub: 'Style', text: g.name, ref: { genre: g.id } });
  for (const s of L.filter(s => s.sv & 12).slice(0, 5 - out.length))
    out.push({
      k: s.id,
      name: s.title,
      sub: [s.artist, s.year].filter(Boolean).join(' · '),
      text: `${s.title} by ${s.artist.split(', ')[0]}`,
      s,
      ref: { song: s.id },
    });
  return out;
}

/* ---- what was played ---- */
function Past({ L }) {
  const h = L.head.value,
    R = L.past.value;
  useEffect(() => {
    L.send({ t: 'past' });
  }, [h.played]);
  if (!R) return <div class="rm-scroll" />;
  let was = '';
  return (
    <div class="rm-scroll">
      {R.length === 0 && (
        <Empty icon="clock" title="Nothing yet">
          What was played stands here.
        </Empty>
      )}
      {(h.state === 'over' ? R : [...R].reverse()).map((x, i) => {
        const s = songOf(x),
          turn = x.part && x.part !== was;
        was = x.part;
        return [
          turn && h.arc.length > 1 && (
            <div class="part" key={'p' + i}>
              {x.part}
            </div>
          ),
          <div class="rq" key={s.id + i}>
            <button
              class="hit"
              aria-label={`${s.title}, ${s.artist}. More`}
              onClick={e => songMenu(e.currentTarget, s)}
            >
              <Art s={s} size={48} />
              <span class="tx">
                <span class="tt trunc">{s.title}</span>
                <span class="ar trunc">{[s.artist, s.year || null].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
            {x.at > 0 && <span class="cap num">{clock(x.at)}</span>}
          </div>,
        ];
      })}
    </div>
  );
}

/* ---- who is here, and how others come in ---- */
export function Code({ text }) {
  const { data, size } = encode(text, { border: 2 });
  let d = '';
  data.forEach((r, y) => r.forEach((on, x) => on && (d += `M${x} ${y}h1v1h-1z`)));
  return (
    <svg class="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Code to scan" shape-rendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#17130d" />
    </svg>
  );
}
function People({ L, close }) {
  const [host, setHost] = useState(false),
    [sent, setSent] = useState([]),
    me = L.me.value,
    url = inviteUrl(L.id, host);
  return (
    <Sheet title="Invite" onClose={close}>
      <div class="inv">
        <Code text={url} />
        <p class="sub">
          {host
            ? 'This code makes whoever scans it a host, who can pause, skip and end the evening. It is meant for a device of yours.'
            : 'Point a camera at it, type a name, and you are in. No account.'}
        </p>
        <div class="pair">
          <button class="btn prime" onClick={() => share(url, L.head.value.title)}>
            <Icon n="share" />
            Send the link
          </button>
          <button class="btn tint" onClick={() => copy(url, 'Link copied')}>
            <Icon n="copy" />
            Copy it
          </button>
        </div>
        {L.row.key && (
          <button class="lnk" onClick={() => setHost(!host)}>
            {host ? 'Back to the code for guests' : 'A second device as host'}
          </button>
        )}
      </div>
      {friends.value.length > 0 && (
        <>
          <div class="gh">Friends</div>
          <div class="group">
            {friends.value.map(f => (
              <div key={f.name} class="li" style="--ind:59px">
                <Face n={f.name} size={30} />
                <span class="grow t trunc">{f.name}</span>
                <button
                  class="btn small"
                  disabled={sent.includes(f.name)}
                  onClick={() => {
                    setSent([...sent, f.name]);
                    invite(f.name, L.id, L.head.value.title);
                  }}
                >
                  {sent.includes(f.name) ? 'Invited' : 'Invite'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      <div class="gh">{plural(L.people.value.length, 'person', 'people')} here</div>
      <div class="group">
        {L.head.value.dj && (
          <div class="li" style="--ind:59px">
            <span class="ico" style="--tint:#8d6bff;border-radius:50%">
              <Icon n="host" />
            </span>
            <span class="grow">
              <span class="t">{L.head.value.dj}</span>
              <span class="cap" style="display:block">
                The DJ
              </span>
            </span>
          </div>
        )}
        {L.people.value.map(p => (
          <div class="li" key={p.i} style="--ind:59px">
            <Face p={p} size={30} />
            <span class="grow">
              <span class="t">{p.n}</span>
              <span class="cap" style="display:block">
                {[p.i === me?.i && 'You', p.host && 'Host', p.plays && 'Plays the music'].filter(Boolean).join(' · ')}
              </span>
            </span>
            {p.plays && <Icon n="sound" style="width:17px;height:17px;color:var(--fg-3)" />}
            {me?.host && !p.host && (
              <button
                class="ib sm"
                aria-label={`More about ${p.n}`}
                onClick={e =>
                  openMenu(e.currentTarget, [
                    { icon: 'out', label: `Show ${p.n} out`, danger: true, on: () => L.send({ t: 'out', p: p.i }) },
                  ])
                }
              >
                <Icon n="more" />
              </button>
            )}
          </div>
        ))}
      </div>
    </Sheet>
  );
}
/* The evening as a line: low where people talk over dinner, high where they dance. From one part to the next it goes over within a quarter
   of an hour, as the DJ does it (shared/dj.js, `moment`). */
function Arc({ L }) {
  L.beat.value;
  const A = L.head.value.arc,
    p = partNow(L),
    all = A.at(-1)?.to || 1,
    level = m => {
      const a = A.find(a => m < a.to) || A.at(-1);
      return a.e[0] + (a.e[1] - a.e[0]) * Math.max(0, Math.min(1, (m - a.from) / Math.max(1, a.to - a.from)));
    },
    w = Math.min(3.5, all / 24),
    y = m =>
      74 -
      (([-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((s, k) => s + level(Math.max(0, m + (k * w) / 2)), 0) / 9 - 1) / 8) * 66,
    P1 = Array.from({ length: 81 }, (_, i) => [(i / 80) * 600, y((i / 80) * all)]),
    line = 'M' + P1.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L'),
    at = p && Math.min(all, p.m),
    on = L.now.value?.at;
  if (!A.length) return null;
  return (
    <div class="arc" aria-hidden="true">
      <div class="g">
        <svg viewBox="0 0 600 80" preserveAspectRatio="none">
          <path class="f" d={line + 'L600 80L0 80Z'} />
          <path class="l" d={line} vector-effect="non-scaling-stroke" />
          {at > 0 && (
            <path
              class="l on"
              d={
                'M' +
                P1.filter(q => q[0] <= (at / all) * 600)
                  .concat([[(at / all) * 600, y(at)]])
                  .map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1))
                  .join('L')
              }
              vector-effect="non-scaling-stroke"
            />
          )}
        </svg>
        {p && <i style={{ left: (at / all) * 100 + '%', top: (y(at) / 80) * 100 + '%' }} />}
      </div>
      <div class="n">
        {A.map(a => (
          <span key={a.title + a.from} class={p?.a === a ? 'on' : ''} style={{ flex: a.to - a.from }}>
            <b class="trunc">{a.title}</b>
            <small class="trunc">
              {p?.a === a && on
                ? p.next
                  ? 'until about ' + clock(Date.now() + p.left * 6e4)
                  : 'now'
                : on && a.from >= p.m
                  ? 'from about ' + clock(Date.now() + (a.from - p.m) * 6e4)
                  : p && a.to <= p.m
                    ? 'over'
                    : `${Math.round((a.to - a.from) / 5) * 5} minutes`}
            </small>
          </span>
        ))}
      </div>
    </div>
  );
}
function Evening({ L, close }) {
  const h = L.head.value,
    me = L.me.value;
  return (
    <Sheet title={h.title} onClose={close}>
      <Arc L={L} />
      <p class="gf">
        The DJ takes turns between people, keeps lively songs for the lively part, and moves a song when people vote.
        One that half the room does not want is not played. The very next song stands.
      </p>
      {me?.host && me.about && <p class="gf">What you told the DJ: {me.about}</p>}
    </Sheet>
  );
}

/* ---- the big screen ---- */
function Screen({ L }) {
  const url = inviteUrl(L.id),
    A = L.asks.value.filter(a => a.text && !a.chat).slice(-3);
  return (
    <section class="rm-tv">
      <button class="ib fill sm out" aria-label="Leave the big screen" onClick={() => screen(false)}>
        <Icon n="x" />
      </button>
      <div class="inv">
        <Code text={url} />
        <div>
          <b>Ask for a song</b>
          <span>Point your phone at the code</span>
        </div>
      </div>
      <h2>Coming</h2>
      {L.next.value.slice(0, 4).map(x => {
        const s = songOf(x);
        return (
          <div class="rq" key={x.q}>
            <Art s={s} size={56} />
            <span class="tx">
              <span class="tt trunc">{s.title}</span>
              <span class="ar trunc">{[s.artist, x.who && `for ${x.who}`].filter(Boolean).join(' · ')}</span>
            </span>
            {x.n && (x.n.yes || 0) + (x.n.love || 0) > 0 && (
              <span class="votes">
                <Icon n="thumb_fill" />
                {(x.n.yes || 0) + (x.n.love || 0)}
              </span>
            )}
          </div>
        );
      })}
      <div class="last">
        {A.map(a => (
          <div key={a.i} class="msg">
            <Face p={{ n: a.name, c: a.c }} size={30} />
            <div class="bub them">{a.text}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* For the page with the playlists: rooms of the last days that one can go back to. */
export const Rooms = () => {
  const L = parties.value.filter(r => r.title && Date.now() - r.at < 30 * 864e5).slice(0, 6);
  return L.length ? (
    <Sec title="Rooms">
      <div class="group">
        {L.map(r => (
          <Li
            key={r.id}
            icon="people"
            tint="#7a4fb5"
            title={r.title}
            sub={
              here.value === r.id
                ? 'Plays here now'
                : r.over
                  ? 'Over'
                  : new Date(r.at).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })
            }
            href={'/room/' + r.id}
          />
        ))}
      </div>
    </Sec>
  ) : null;
};
