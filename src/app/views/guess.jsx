/* "Guess the music": a song is heard, everybody says when it came out or where it is from, and then it tells what it is. In a listening room
   (worker/game.js) everybody answers on their own phone while one device plays. Alone, a page plays ten songs and asks for both, place and
   year; today's ten are the same for everybody. The rules are in shared/quiz.js. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Art, Face, Flag, Li, openSheet, Seg, Sheet, songMenu, Spin, Switch, Top } from '../ui/kit.jsx';
import { Dial } from '../ui/dial.jsx';
import { useSpot } from '../ui/whole.jsx';
import { palette } from '../ui/player.jsx';
import { Code, tv, useTravel } from './party.jsx';
import { PlaceSheet, YearSheet } from './life.jsx';
import * as P from '../core/player.js';
import { inviteUrl, myName, openRoom, party } from '../core/party.js';
import { artistInfo, core, genreInfo, keep, load, place, songInfo } from '../core/data.js';
import { back, go } from '../core/router.js';
import { born, copy, get, plural, put, saved, share, toast } from '../core/store.js';
import { profile } from '../core/account.js';
import { track } from '../core/track.js';
import { NOW, song } from '../../shared/model.js';
import * as Q from '../../shared/quiz.js';

export const home = saved('home', ''); // the country somebody grew up in, once they have said it
const FROM = 36; // seconds into a song, where most have come to the point

/* ---- parts that a room and a game alone share ---- */
/* The time that is left, as a ring that empties. */
function Ring({ till, sec, off = 0, children }) {
  const r = useRef();
  useLayoutEffect(() => {
    if (!till) return;
    const left = Math.max(1, till - Date.now() - off),
      a = r.current.animate(
        [{ strokeDashoffset: -100 * (1 - Math.min(1, left / (sec * 1000))) }, { strokeDashoffset: -100 }],
        {
          duration: left,
          fill: 'forwards',
        },
      );
    return () => a.cancel();
  }, [till]);
  return (
    <span class={'gm-ring' + (till ? '' : ' full')}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" />
        <circle ref={r} cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="100" />
      </svg>
      {children}
    </span>
  );
}
const Bars = ({ still }) => (
  <span class={'gm-bars' + (still ? ' still' : '')} aria-hidden="true">
    {[0, 1, 2, 3, 4, 5, 6].map(i => (
      <i key={i} />
    ))}
  </span>
);
const label = (G, o) => (G.kind === 'where' ? place(o) : o);
/* Four answers. Before the end the chosen one is marked and can still be changed; then the right one is, and who said what. */
function Choices({ G, v, right, who, pick }) {
  const done = right !== undefined;
  return (
    <div class={'gm-opts' + (done ? ' done' : '')} data-n={G.opts.length} role="group" aria-label={Q.ASK[G.kind]}>
      {G.opts.map((o, i) => (
        <button
          key={i}
          class={(v === i ? 'mine' : '') + (done ? (i === right ? ' right' : v === i ? ' wrong' : ' off') : '')}
          aria-pressed={v === i}
          disabled={done || !pick}
          onClick={() => pick(i)}
        >
          {G.kind === 'where' && <Flag iso={o} />}
          {G.kind === 'whose' && <Face p={{ n: o, c: G.table?.find(r => r[0] === G.ids[i])?.[3] || 0 }} size={34} />}
          <span class="o">{label(G, o)}</span>
          {done && i === right && <Icon n="check" class="ok" />}
          {done && who && (
            <span class="fs">
              {who(i).map(p => (
                <Face key={p.i} p={p} size={22} />
              ))}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
/* A year on the dial. What stands there when the time is up counts, if somebody has moved it. */
function When({ v, sent, send, till, off = 0 }) {
  const [y, set] = useState(v ?? 1980),
    at = useRef({ y: v, moved: false }),
    turn = x => {
      at.current = { y: x, moved: true };
      set(x);
    };
  useEffect(() => {
    if (!till) return;
    const t = setTimeout(
      () => at.current.moved && at.current.y !== sent && send(at.current.y),
      Math.max(0, till - Date.now() - off - 900),
    );
    return () => clearTimeout(t);
  }, [till, sent]);
  return (
    <div class="gm-when">
      <b class="num">{y}</b>
      <Dial value={y} onChange={turn} from={1920} to={NOW} height={84} />
      <button class={'btn wide ' + (sent === y ? 'tint' : 'prime')} disabled={sent === y} onClick={() => send(y)}>
        {sent === y ? <Icon n="check" /> : null}
        {sent === y ? `You say ${y}` : sent ? `Change it to ${y}` : `It came out in ${y}`}
      </button>
    </div>
  );
}
/* Everybody's year on one line, and the right one. */
function Ruler({ right, all }) {
  const Y = [right, ...all.map(a => a.y)],
    low = Math.min(...Y),
    wide = Math.max(24, Math.max(...Y) - low),
    a = low - wide * 0.08,
    z = low + wide * 1.08,
    pc = y => ((y - a) / (z - a)) * 100,
    lanes = [];
  const L = [...all]
    .sort((p, q) => p.y - q.y)
    .map(p => {
      let n = lanes.findIndex(x => pc(p.y) - x > 8);
      if (n < 0) n = lanes.length;
      lanes[n] = pc(p.y);
      return { ...p, n };
    });
  return (
    <div class="gm-line" style={{ '--n': Math.max(1, lanes.length) }}>
      {L.map(p => (
        <span
          key={p.i}
          class="p"
          style={{ left: pc(p.y) + '%', '--l': p.n }}
          title={`${p.n0}: ${p.y}`}
          aria-label={`${p.n0} said ${p.y}`}
        >
          <Face p={{ n: p.n0, c: p.c }} size={26} />
        </span>
      ))}
      <i />
      {Array.from({ length: 12 }, (_, k) => Math.ceil(a / 10) * 10 + k * 10)
        .filter(y => y <= z && y <= NOW && Math.abs(pc(y) - pc(right)) > 13)
        .map(y => (
          <small key={y} style={{ left: pc(y) + '%' }}>
            {y}
          </small>
        ))}
      <em class="num" style={{ left: pc(right) + '%' }}>
        {right}
      </em>
    </div>
  );
}
/* What the song is, once it is out. */
function Told({ s, cc, told, whose }) {
  return (
    <div class="gm-told">
      <div class="tx">
        <button class="t" onClick={e => songMenu(e.currentTarget, s)}>
          {s.title}
        </button>
        <span class="a">
          {s.artist} · {s.year} {cc && <Flag iso={s.cc} />}
        </span>
      </div>
      {whose && (
        <p class="wh">
          <Face p={whose} size={24} />
          <span>
            From {whose.n}'s youth.
            {whose.age > 3 && whose.age < 60 ? ` ${whose.n} was ${whose.age}.` : ''}
          </span>
        </p>
      )}
      {told?.map(t => (
        <p key={t}>{t}</p>
      ))}
    </div>
  );
}

/* ---- in a room ---- */
export function Game({ L, s }) {
  const G = L.game.value;
  return G.phase === 'lobby' ? (
    <Lobby L={L} G={G} />
  ) : G.phase === 'over' ? (
    <Over L={L} G={G} />
  ) : (
    <Round L={L} G={G} s={s} />
  );
}
const act = (L, x, more) => L.send({ t: 'game', do: x, ...more });
/* The people who play, the best first. They change places as the points do. */
function Standing({ G, me, gain }) {
  const box = useRef();
  useTravel(box, G.table.map(r => r[0]).join());
  return (
    <ol class="gm-rank" ref={box}>
      {G.table.map(([i, pts, n, c], k) => (
        <li key={i} data-k={i} class={i === me?.i ? 'me' : ''}>
          <span class="no num">{G.table.findIndex(r => r[1] === pts) + 1}</span>
          <Face p={{ n, c }} size={28} />
          <span class="grow trunc">{n}</span>
          {gain && gain[i] > 0 && <span class="plus num">+{gain[i]}</span>}
          <b class="num">{pts}</b>
        </li>
      ))}
    </ol>
  );
}
function Round({ L, G, s }) {
  const me = L.me.value,
    host = me?.host,
    ask = G.phase === 'ask',
    show = G.phase === 'show',
    runs = G.runs && G.runs === me?.i,
    film = L.plays && P.film.value === 'youtube' && P.now.value?.id === s?.id,
    hole = useSpot(film),
    v = me?.guess,
    out = show ? keep(song(G.s)) : null,
    by = new Map(G.table.map(([i, , n, c]) => [i, { i, n, c }])),
    waits = ask ? L.people.value.filter(p => p.i !== G.runs && by.has(p.i) && !G.in.includes(p.i)) : [],
    send = x => L.send({ t: 'guess', v: x }),
    lost = L.lost.value && L.lost.value === L.now.value?.q,
    stands = L.plays && L.stalled.value > 0;
  if (G.phase === 'deal' || G.phase === 'wait')
    return (
      <div class="gm mid">
        {G.phase === 'deal' ? (
          <>
            <Spin />
            <p class="sub">Choosing the songs</p>
          </>
        ) : (
          <>
            <h2>No device plays just now</h2>
            <p class="sub">The game goes on as soon as one does.</p>
            <button class="btn prime" onClick={() => L.play()}>
              <Icon n="sound" />
              Play here
            </button>
            {host && (
              <button class="btn small" onClick={() => act(L, 'stop')}>
                End the game
              </button>
            )}
          </>
        )}
      </div>
    );
  return (
    <div class={'gm' + (show ? ' show' : '')} key={G.i}>
      <div class="gm-top">
        <div class={'pic' + (film ? ' film' : '')} ref={hole}>
          {!film &&
            (show ? (
              <Art s={out} fluid r={22} px={640} eager />
            ) : (
              <Ring till={G.till} sec={G.sec} off={L.off}>
                <Bars />
              </Ring>
            ))}
        </div>
        {film && ask && <Thin till={G.till} sec={G.sec} off={L.off} />}
        {(stands || lost) && (
          <div class="rm-note">
            <span>
              {lost ? 'It cannot be played here. Another song comes.' : 'Paused on this device. The game goes on.'}
            </span>
            {stands && (
              <button class="btn small prime" onClick={() => L.again()}>
                Go on here
              </button>
            )}
          </div>
        )}
      </div>
      <div class="gm-mid">
        {show ? (
          <>
            <Told s={out} cc told={G.told} whose={G.whose && { ...G.whose, c: by.get(G.whose.i)?.c }} />
            {G.kind === 'when' ? (
              <Ruler
                right={G.right}
                all={Object.entries(G.all)
                  .filter(([i]) => by.has(i))
                  .map(([i, y]) => ({ i, y, n0: by.get(i).n, c: by.get(i).c }))}
              />
            ) : (
              <Choices
                G={G}
                v={v}
                right={G.right}
                who={k =>
                  Object.entries(G.all)
                    .filter(([i, x]) => x === k && by.has(i))
                    .map(([i]) => by.get(i))
                }
              />
            )}
            <Standing G={G} me={me} gain={G.gain} />
          </>
        ) : (
          <>
            <h2>{Q.ASK[G.kind]}</h2>
            {runs || tv.value ? (
              G.kind === 'when' ? null : (
                <Choices G={G} />
              )
            ) : G.kind === 'when' ? (
              <When key={G.i} v={v} sent={v} send={send} till={G.till} off={L.off} />
            ) : (
              <Choices G={G} v={v} pick={send} />
            )}
            <p class="gm-in" aria-live="polite">
              {G.table
                .filter(r => G.in.includes(r[0]))
                .map(([i, , n, c]) => (
                  <Face key={i} p={{ n, c }} size={24} />
                ))}
              <span>
                {!waits.length
                  ? 'Everybody has answered'
                  : waits.length > 3 || (v === undefined && !runs && !tv.value)
                    ? `${G.in.length} of ${G.in.length + waits.length} have answered`
                    : `Waiting for ${waits.map(p => p.n).join(', ')}`}
              </span>
            </p>
          </>
        )}
      </div>
      {host && (
        <div class="gm-foot">
          {show ? (
            <>
              <button class="btn" onClick={() => act(L, 'hold', { on: !G.held })}>
                {G.held ? 'Go on' : 'Wait'}
              </button>
              <button class="btn prime grow" onClick={() => act(L, 'next')}>
                {!G.held && <Ring key={G.till} till={G.till} sec={18} off={L.off} />}
                {G.i >= G.n ? 'Who has won' : 'Next song'}
              </button>
            </>
          ) : (
            <button class="btn grow" onClick={() => act(L, 'next')}>
              Show the answer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
/* Under a video the time runs as a line. */
function Thin({ till, sec, off }) {
  const r = useRef();
  useLayoutEffect(() => {
    const left = Math.max(1, till - Date.now() - off),
      a = r.current.animate(
        [{ transform: `scaleX(${Math.min(1, left / (sec * 1000))})` }, { transform: 'scaleX(0)' }],
        {
          duration: left,
          fill: 'forwards',
        },
      );
    return () => a.cancel();
  }, [till]);
  return (
    <span class="gm-thin" aria-hidden="true">
      <i ref={r} />
    </span>
  );
}

/* ---- before it begins ---- */
function Young({ L }) {
  const me = L.me.value,
    [y, setY] = useState(me?.born || born.value || 0),
    [h, setH] = useState(me?.home || home.value || ''),
    tell = (y, h) => {
      if (y) born.value = y;
      if (h) home.value = h;
      if (y && h) L.send({ t: 'young', born: y, home: h });
    };
  /* what this device knows already is told to the room without asking again, when the game needs it */
  useEffect(() => {
    if (!me?.born && y && h) tell(y, h);
  }, []);
  return (
    <div class="group">
      <Li
        icon="clock"
        tint="#c2702a"
        title="Born"
        value={y || 'Choose'}
        chev
        onClick={() =>
          openSheet(({ close }) => (
            <YearSheet
              title="When were you born?"
              value={y || 1980}
              from={1915}
              to={NOW - 5}
              on={v => (setY(v), tell(v, h))}
              close={close}
            />
          ))
        }
      />
      <Li
        icon="pin"
        tint="#2f7f6f"
        title="Grew up in"
        value={h ? place(h) : 'Choose'}
        chev
        onClick={() => openSheet(({ close }) => <PlaceSheet on={r => (setH(r.iso), tell(y, r.iso))} close={close} />)}
      />
    </div>
  );
}
const SAY = {
  ours: 'What each of you heard at ten to twenty, where you grew up',
  known: 'The best known songs of every decade',
  world: 'What each country loves most of its own',
};
function Lobby({ L, G }) {
  const me = L.me.value,
    host = me?.host,
    url = inviteUrl(L.id),
    ready = new Map(G.ready),
    here = L.people.value,
    loud = here.some(p => p.plays),
    set = m => act(L, 'set', m),
    young = here.filter(p => ready.has(p.i)).length;
  /* A guest has come in already and is asked for the years first; a host lets people in first. The big screen answers nothing. */
  const invite = (
    <>
      <div class="gm-inv">
        <Code text={url} />
        <div>
          <b>Point a camera at it</b>
          <span class="sub">Type a name, and you are in. No account.</span>
          <button class="btn small" onClick={() => share(url, 'Guess the music')}>
            <Icon n="share" />
            Send the link
          </button>
        </div>
      </div>
      <div class="gh">{plural(here.length, 'person', 'people')} here</div>
      <div class="gm-who">
        {here.map(p => (
          <span key={p.i} class={ready.has(p.i) ? 'on' : ''}>
            <Face p={p} size={34} />
            <span class="trunc">{p.n}</span>
            {ready.has(p.i) && <Flag iso={ready.get(p.i)} />}
          </span>
        ))}
      </div>
    </>
  );
  const years = (G.of === 'ours' || !host) && !tv.value && (
    <>
      <div class="gh">When were you young?</div>
      <Young L={L} />
      <p class="gf">
        Then some of the songs come from your youth, and the others learn how old you were. Leave it if you would rather
        not say.
      </p>
    </>
  );
  return (
    <div class="gm lobby">
      <div class="gm-mid">
        <div class="gm-part">
          <div class="hd">
            <h2>Guess the music</h2>
            <p class="sub">
              One device plays a song and everybody answers on their own. Who comes closest gets the most points, not
              who is fastest.
            </p>
          </div>
          {host ? invite : years}
        </div>
        <div class="gm-part">
          {host ? (
            <>
              {years}
              <div class="gh">Songs</div>
              <div class="group" role="radiogroup" aria-label="Which songs">
                {Object.entries(Q.WHOSE).map(([k, t]) => (
                  <button key={k} class="li" role="radio" aria-checked={G.of === k} onClick={() => set({ of: k })}>
                    <span class="grow">
                      <span class="t" style="display:block">
                        {t}
                      </span>
                      <span class="cap" style="display:block">
                        {SAY[k]}
                      </span>
                    </span>
                    {G.of === k && <Icon n="check" class="tick" />}
                  </button>
                ))}
              </div>
              <div class="group">
                <div class="li">
                  <span class="grow t">How many</span>
                  <span style="width:168px">
                    <Seg
                      label="How many songs"
                      value={G.n}
                      onChange={n => set({ n })}
                      options={[5, 10, 20].map(n => [n, n])}
                    />
                  </span>
                </div>
                {!tv.value && (
                  <div class="li">
                    <span class="grow">
                      <span class="t" style="display:block">
                        I only run it
                      </span>
                      <span class="cap" style="display:block">
                        Then it also asks who sings and what the song is called. The video gives that away, so nobody
                        else may see this screen.
                      </span>
                    </span>
                    <Switch label="I only run it" on={!!G.runs} onChange={on => set({ runs: on })} />
                  </div>
                )}
              </div>
            </>
          ) : (
            invite
          )}
        </div>
      </div>
      <div class="gm-foot">
        {host ? (
          <>
            <button class="btn" onClick={() => act(L, 'stop')}>
              Not now
            </button>
            <button
              class="btn prime grow"
              onClick={() => {
                if (!loud) L.play();
                act(L, 'start');
                track('game', { k: G.of, n: here.length });
              }}
            >
              <Icon n="play" />
              {loud ? 'Start' : 'Start, and play here'}
            </button>
          </>
        ) : (
          <p class="sub" style="margin:0 auto">
            {G.of === 'ours' && !ready.has(me?.i) && !young ? 'Say when you were young, then ' : 'Soon it begins: '}
            the host starts it.
          </p>
        )}
      </div>
    </div>
  );
}

/* ---- when it is over ---- */
function Over({ L, G }) {
  const me = L.me.value,
    host = me?.host,
    top = G.table.slice(0, 3).filter(r => r[1] > 0),
    [busy, setBusy] = useState(false);
  return (
    <div class="gm lobby">
      <div class="gm-mid">
        <div class="gm-part">
          <div class="gm-pod" data-n={top.length}>
            {top.map(([i, pts, n, c], k) => (
              <span key={i} class={'n' + (G.table.findIndex(r => r[1] === pts) + 1)} style={{ order: [2, 1, 3][k] }}>
                <Face p={{ n, c }} size={k ? 48 : 64} />
                <b class="trunc">{n}</b>
                <i>
                  <em class="num">{pts}</em>
                </i>
              </span>
            ))}
          </div>
          {G.table.length > 3 && <Standing G={G} me={me} />}
        </div>
        <div class="gm-part">
          <div class="gh">The songs</div>
          <div class="gm-songs">
            {G.songs.map(x => {
              const s = keep(song(x.s));
              return (
                <button key={s.id} class="rq" onClick={e => songMenu(e.currentTarget, s)}>
                  <Art s={s} size={48} />
                  <span class="tx">
                    <span class="tt trunc">{s.title}</span>
                    <span class="ar trunc">
                      {[s.artist, s.year, x.for && `for ${x.for}`].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {G.songs.length > 0 && (
            <button
              class="btn wide"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const id = await L.keep();
                  toast('Kept as a playlist', ['Open', () => go('/p/' + id)]);
                } catch (e) {
                  toast(e.message);
                }
                setBusy(false);
              }}
            >
              {busy ? <Spin /> : <Icon n="playlists" />}
              Keep the songs as a playlist
            </button>
          )}
        </div>
      </div>
      {host && (
        <div class="gm-foot">
          <button class="btn" onClick={() => act(L, 'stop')}>
            Let the DJ play
          </button>
          <button class="btn prime grow" onClick={() => act(L, 'lobby')}>
            Once more
          </button>
        </div>
      )}
    </div>
  );
}

/* ---- the page: today's ten, ten more, or with others ---- */
const day = () => new Date().toLocaleDateString('en-CA'); // 2026-12-25, where the listener is
const nice = d => new Date(d + 'T12:00').toLocaleDateString([], { day: 'numeric', month: 'long' });
const games = saved('guess', { n: 0, best: 0, days: {} });
/* Ten songs: half of them known everywhere, half loved in one country. The same word gives the same ten. */
function ten(F, how, word) {
  const chance = word ? Q.dice(word) : Math.random,
    mix = L => L.map(s => ({ s, r: chance() })).sort((a, b) => a.r - b.r),
    A = Q.draw(mix(F.known).slice(0, 420), how === 'known' ? 14 : how === 'world' ? 0 : 8, { chance }),
    B = Q.draw(mix(F.world).slice(0, 420), how === 'world' ? 14 : how === 'known' ? 0 : 8, { chance }),
    out = [];
  for (let i = 0; i < 16; i++) out.push(...[A[i], B[i]].filter(Boolean));
  return out.map(x => x.s);
}
/* `on`: the game itself, at an address of its own, so that the way back leads out of it. */
export function Guess({ on }) {
  const [g, set] = useState(null),
    F = useRef(),
    T = games.value.days[day()];
  useEffect(() => {
    if (on && !g) go('/guess', { replace: true });
    if (on || !g) return;
    P.unfollow();
    set(null);
  }, [on]);
  async function begin(how, word, title) {
    P.follow({
      title: 'Guess the music',
      href: '/guess',
      over() {},
      none() {},
      length() {},
      paused() {},
      toggle() {},
      leave() {},
      ask() {},
    }); // this tap lets the page make sound
    try {
      F.current ||= await load('guess.json');
      set({ songs: ten(F.current, how, word), title, day: word && day() });
      go('/guess/on');
      track('game', { k: word ? 'day' : how });
    } catch (e) {
      P.unfollow();
      toast('The songs did not arrive. Try again.');
    }
  }
  if (on) return g && <Alone key={g.songs[0][0]} {...g} done={() => back('/guess')} />;
  return (
    <main class="page narrow">
      <Top backTo="/" />
      <h1 class="big">Guess the music</h1>
      <p class="lead" style="margin:6px 0 20px">
        You hear a song. Where is it from, and when did it come out?
      </p>
      <div class="ask today">
        <div class="h2">Today's ten</div>
        <p class="sub" style="margin-top:3px">
          {T
            ? `${T.pts} of 2000 points. Tomorrow there are ten others.`
            : `The same ten songs for everybody on ${nice(day())}.`}
        </p>
        {T && <Squares G={T.got} />}
        <div class="acts">
          {T ? (
            <button class="btn prime" onClick={() => tellOf(T, day())}>
              <Icon n="share" />
              Share it
            </button>
          ) : (
            <button class="btn prime" onClick={() => begin('both', day(), "Today's ten")}>
              <Icon n="play" />
              Start
            </button>
          )}
        </div>
      </div>
      <div class="gh">Ten more</div>
      <div class="group">
        <Li
          icon="globe"
          tint="#3769b0"
          title="Known everywhere"
          sub="The best known songs of every decade"
          chev
          onClick={() => begin('known', '', 'Known everywhere')}
        />
        <Li
          icon="heart_fill"
          tint="#bf3f5e"
          title="From all over the world"
          sub="What each country loves most of its own"
          chev
          onClick={() => begin('world', '', 'From all over the world')}
        />
      </div>
      <WithOthers />
      {games.value.n > 0 && (
        <p class="gf">
          {plural(games.value.n, 'game')} so far. Your best: {games.value.best} of 2000.
        </p>
      )}
      <p class="gf">The songs play whole, from YouTube, with the video in sight.</p>
    </main>
  );
}
function WithOthers() {
  const [n, setN] = useState(myName.value || profile.value?.handle || ''),
    [busy, setBusy] = useState(false);
  async function open() {
    if (!n.trim() || busy) return;
    setBusy(true);
    try {
      myName.value = n.trim();
      const id = await openRoom({ title: 'Guess the music', minutes: 120, voice: false, game: { of: 'ours', n: 10 } });
      party(id);
      go('/room/' + id);
    } catch (e) {
      toast(e.message);
      setBusy(false);
    }
  }
  return (
    <>
      <div class="gh">With others</div>
      <div class="group">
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
      <button class="btn prime wide" style="margin-top:12px" disabled={!n.trim() || busy} onClick={open}>
        {busy ? <Spin /> : <Icon n="people" />}
        Open a room
      </button>
      <p class="gf">
        One device plays, and everybody answers on their own phone. The songs can come from the years when each of you
        was young.
      </p>
    </>
  );
}
const square = p => (p >= 84 ? '🟩' : p >= 36 ? '🟨' : '⬛');
const Squares = ({ G }) => (
  <div class="gm-sq" aria-hidden="true">
    {[0, 1].map(k => (
      <span key={k}>
        <Icon n={k ? 'clock' : 'pin'} />
        {G.map((g, i) => (
          <i key={i} class={g[k] >= 84 ? 'a' : g[k] >= 36 ? 'b' : ''} />
        ))}
      </span>
    ))}
  </div>
);
/* The result without the songs, so that nobody is told what comes. */
async function tellOf(T, d) {
  const text = `Guess the music, ${nice(d)}: ${T.pts} of 2000\n🌍 ${T.got.map(g => square(g[0])).join('')}\n📅 ${T.got.map(g => square(g[1])).join('')}\n${location.origin}/guess`;
  if (navigator.share && matchMedia('(pointer:coarse)').matches)
    try {
      return await navigator.share({ text });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  copy(text, 'Copied');
}

/* One person, ten songs, two questions each. No clock runs. */
function Alone({ songs, title, day: D, done }) {
  const [i, setI] = useState(0),
    [n, setN] = useState(0), // which of the songs that were drawn: some may not play here
    [step, setStep] = useState('where'),
    [a, setA] = useState({}),
    [got, setGot] = useState([]), // points for place and year
    [told, setTold] = useState(null),
    [wash, setWash] = useState(null),
    t = songs[n],
    s = useMemo(() => t && keep(song(t)), [n]),
    q = useMemo(
      () => t && Q.question({ s: t }, 'where', { C: core.value, chance: D ? Q.dice(D + t[0]) : Math.random }),
      [n],
    ),
    film = P.film.value === 'youtube' && P.now.value?.id === s?.id,
    hole = useSpot(film && step !== 'end'),
    sum = got.reduce((x, g) => x + g[0] + g[1], 0),
    off = useRef(),
    wait = useRef();
  off.current = () => {
    if (step !== 'where' || n + 1 >= songs.length) return;
    clearTimeout(wait.current); // it does not play here: another one, and its own question
    setA({});
    setN(n + 1);
  };
  useEffect(() => {
    P.follow({
      title: 'Guess the music',
      href: '/guess',
      over: () => P.playAt(s, 0),
      none: () => off.current(),
      length() {},
      paused() {},
      toggle: () => (P.playing.value ? P.rest() : P.resume(P.second())),
      leave() {},
      ask() {},
    });
    return () => P.unfollow();
  }, []);
  useEffect(() => {
    if (!s) return;
    P.playAt(s, FROM);
    setWash(null);
  }, [s?.id]);
  useEffect(() => {
    if (step !== 'show') return;
    let on = true;
    palette(s).then(c => on && setWash(c));
    (async () => {
      const g = s.genres.find(g => core.value.gen[g]),
        [rec, by, G] = await Promise.all([
          songInfo(s.id).catch(() => null),
          s.aids[0] ? artistInfo(s.aids[0]).catch(() => null) : null,
          g ? genreInfo(g).catch(() => null) : null,
        ]);
      if (on) setTold(Q.tells(t, { rec, by, hook: G?.hook, style: core.value.gen[g]?.name, C: core.value }));
    })();
    return () => {
      on = false;
    };
  }, [step, s?.id]);
  const where = v => {
      setA({ where: v });
      wait.current = setTimeout(() => setStep('when'), 900);
    },
    when = y => {
      const p = [Q.points(q, a.where), Q.points({ kind: 'when', right: t[4] }, y)];
      setA(x => ({ ...x, when: y }));
      setTold(null);
      setGot([...got, p]);
      setStep('show');
    },
    on = () => {
      if (i + 1 >= 10 || n + 1 >= songs.length) {
        P.unfollow();
        const g = games.value;
        games.value = {
          n: g.n + 1,
          best: Math.max(g.best, sum),
          days: D ? { ...Object.fromEntries(Object.entries(g.days).slice(-40)), [D]: { pts: sum, got } } : g.days,
        };
        return setStep('end');
      }
      setI(i + 1);
      setN(n + 1);
      setA({});
      setStep('where');
    };
  if (step === 'end' || !s)
    return (
      <div class="rm game solo">
        <div class="rm-wash" />
        <SoloBar title={title} line="That was it" done={done} />
        <div class="gm lobby">
          <div class="gm-mid">
            <div class="gm-end">
              <b class="num">{sum}</b>
              <span class="sub">of 2000 points</span>
              <Squares G={got} />
            </div>
            <div class="gm-songs">
              {songs.slice(0, n + 1).map((x, k) => {
                const s = keep(song(x));
                return (
                  <button key={s.id} class="rq" onClick={e => songMenu(e.currentTarget, s)}>
                    <Art s={s} size={48} />
                    <span class="tx">
                      <span class="tt trunc">{s.title}</span>
                      <span class="ar trunc">
                        {s.artist} · {s.year} <Flag iso={s.cc} />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div class="gm-foot">
            <button class="btn" onClick={done}>
              Done
            </button>
            <button class="btn prime grow" onClick={() => tellOf({ pts: sum, got }, D || day())}>
              <Icon n="share" />
              Share it
            </button>
          </div>
        </div>
      </div>
    );
  const G = { kind: 'where', opts: q.opts };
  return (
    <div class="rm game solo loud" style={wash ? { '--a': wash[0], '--b': wash[1] } : null}>
      <div class="rm-wash" />
      <SoloBar title={title} line={`Song ${i + 1} of 10`} pts={sum} done={done} />
      <div class={'gm' + (step === 'show' ? ' show' : '')} key={s.id}>
        <div class="gm-top">
          <div class={'pic' + (film ? ' film' : '')} ref={hole}>
            {!film &&
              (step === 'show' ? (
                <Art s={s} fluid r={22} px={640} eager />
              ) : (
                <Ring>{P.waiting.value ? <Spin /> : <Bars still={!P.playing.value} />}</Ring>
              ))}
          </div>
        </div>
        <div class="gm-mid">
          {step === 'where' && (
            <>
              <h2>{Q.ASK.where}</h2>
              <Choices G={G} v={a.where} right={a.where === undefined ? undefined : q.right} pick={where} />
            </>
          )}
          {step === 'when' && (
            <>
              <p class="gm-had">
                <Flag iso={s.cc} /> {a.where === q.right ? `Yes, ${place(s.cc)}.` : `No, ${place(s.cc)}.`}
              </p>
              <h2>{Q.ASK.when}</h2>
              <When key={s.id} send={when} />
            </>
          )}
          {step === 'show' && (
            <>
              <Told s={s} cc told={told} />
              <Ruler right={t[4]} all={[{ i: 'me', y: a.when, n0: myName.value || 'You', c: 0 }]} />
              <p class="gm-got">
                <span>
                  <Icon n="pin" /> {got.at(-1)[0]}
                </span>
                <span>
                  <Icon n="clock" /> {got.at(-1)[1]}
                </span>
                <b class="num">+{got.at(-1)[0] + got.at(-1)[1]}</b>
              </p>
            </>
          )}
        </div>
        {step === 'show' && (
          <div class="gm-foot">
            <button class="btn prime grow" onClick={on}>
              {i + 1 >= 10 ? 'See the result' : 'Next song'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
const SoloBar = ({ title, line, pts, done }) => (
  <header class="rm-bar">
    <button class="ib fill sm bk" aria-label="Back" onClick={done}>
      <Icon n="back" />
    </button>
    <span class="nm">
      <b class="trunc">{title}</b>
      <span class="trunc">{line}</span>
    </span>
    {pts !== undefined && <b class="gm-sum num">{pts}</b>}
  </header>
);
