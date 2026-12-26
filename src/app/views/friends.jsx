/* Friends: who they are, what they send one another, and the page somebody shows of themselves (core/friends.js). */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import {
  Art,
  Empty,
  Eq,
  Face,
  Li,
  Mosaic,
  Sec,
  Sheet,
  Skeleton,
  SongList,
  SongRow,
  Spin,
  Switch,
  Top,
  openMenu,
  openSheet,
  useKeyboard,
} from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { PlayPair } from '../ui/ways.jsx';
import { Mini } from '../ui/player.jsx';
import { SearchField, useSearch } from './search.jsx';
import { Code, guests } from './party.jsx';
import { Rounds } from './artists.jsx';
import { busy, profile, setHandle, signIn, user } from '../core/account.js';
import { complete, tick } from '../core/data.js';
import * as B from '../core/bell.js';
import * as F from '../core/friends.js';
import * as P from '../core/player.js';
import { go } from '../core/router.js';
import { MADE, pullRooms, shareable } from '../core/rooms.js';
import { ago, copy, plural, rooms, seen, share, toast } from '../core/store.js';

/* What is missing before somebody can have friends: an account, or a name the others know them by. */
const lacks = () => (!user.value ? 'account' : !profile.value ? 'wait' : profile.value.handle ? '' : 'name');
const tell = e => toast(e.message);
const names = L => (L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L.at(-1) : L[0]);

/* ---- a name ---- */
export const nameSheet = then => openSheet(({ close }) => <NameSheet close={close} then={then} />);
function NameSheet({ close, then }) {
  return (
    <Sheet title="Your name here" onClose={close}>
      {shut => (
        <NameField
          done={() => {
            shut();
            then ? then() : toast('Saved');
          }}
        />
      )}
    </Sheet>
  );
}
function NameField({ done, label = 'Save' }) {
  const [t, set] = useState(profile.value?.handle || ''),
    ok = /^[A-Za-z0-9_]{3,24}$/.test(t),
    [b, setB] = useState(false);
  return (
    <form
      onSubmit={async e => {
        e.preventDefault();
        if (!ok || b) return;
        setB(true);
        try {
          await setHandle(t);
          done();
        } catch (x) {
          toast(/duplicate|unique/i.test(x.message) ? 'That name is taken' : x.message);
        }
        setB(false);
      }}
    >
      <label class="field">
        <input
          value={t}
          maxLength={24}
          autocapitalize="off"
          autocomplete="nickname"
          spellcheck={false}
          aria-label="Name"
          placeholder="Letters, digits and _"
          onInput={e => set(e.currentTarget.value.trim())}
        />
      </label>
      <p class="gf">3 to 24 letters, digits or underscores. It is the only name other people see.</p>
      <button class="btn prime wide" style="margin-top:16px" disabled={!ok || b}>
        {b && <Spin />}
        {label}
      </button>
    </form>
  );
}
/* One button that does what is needed next: sign in, choose a name, or `on`. */
function Go({ at, on, children, icon = 'plus', class: c = 'btn prime' }) {
  const w = lacks();
  return (
    <button
      class={c}
      disabled={w === 'wait'}
      onClick={() => (w === 'account' ? signIn(at) : w === 'name' ? nameSheet(on) : on())}
    >
      {busy.value ? <Spin /> : <Icon n={w === 'account' ? 'logo_google' : icon} />}
      {w === 'account' ? 'Sign in' : children}
    </button>
  );
}

/* ---- a notification when a friend has written ---- */
const ringOn = () =>
  B.ringOn().then(
    ok => ok && toast('This device will tell you'),
    () => toast('That did not work. Try again.'),
  );
function BellRow() {
  if (!B.can && !B.HOME) return null;
  const no = B.refused();
  return (
    <Li
      icon="bell"
      tint="#e0524d"
      title="Tell me when a friend writes"
      sub={
        B.HOME
          ? 'On an iPhone, put this app on the Home Screen first'
          : no
            ? 'This browser was told not to allow it. Its settings can change that'
            : 'A notification on this device'
      }
    >
      {B.can &&
        !no &&
        (B.busy.value ? (
          <Spin />
        ) : (
          <Switch label="Tell me when a friend writes" on={B.on()} onChange={v => (v ? ringOn() : B.ringOff())} />
        ))}
    </Li>
  );
}
/* Asked once, where it is of use: after somebody has written and waits for an answer. */
function AskBell({ T, who }) {
  if (!B.can || B.on() || B.refused() || seen.value.bell || !T.list.value?.some(m => m.mine)) return null;
  const done = () => (seen.value = { ...seen.value, bell: 1 });
  return (
    <div class="tk-ask">
      <Icon n="bell" />
      <span class="grow">Be told when {who} answers?</span>
      <button class="btn small prime" onClick={() => ringOn().then(done)}>
        Yes
      </button>
      <button class="ib sm" aria-label="No" onClick={done}>
        <Icon n="x" />
      </button>
    </div>
  );
}

/* ---- the list ---- */
const LEAD = 'Send each other songs, and see what the others are listening to.';
const Nobody = ({ at }) => (
  <div class="card nobody">
    <div class="pile big" aria-hidden="true">
      <Face n="Ana" size={46} />
      <Face n="Bo" size={46} />
      <Face n="Kim" size={46} />
    </div>
    <div class="h3">Friends</div>
    <p class="sub">{LEAD}</p>
    <Go at={at} on={addFriend} icon="invite">
      Add a friend
    </Go>
  </div>
);
/* What a message says in one line. */
const KIND = { song: 'A song', playlist: 'A playlist', room: 'Come and listen together' };
const inShort = m =>
  (m.mine ? 'You: ' : '') +
  (m.words || (m.item.k === 'room' ? KIND.room : `${KIND[m.item.k]}: ${m.item.title || 'untitled'}`));
const hears = f => F.live(f.now) && !f.new;
function Friend({ f }) {
  return (
    <a class={'li fr' + (f.new ? ' new' : '')} href={'/friends/' + f.name} style="--ind:73px">
      <Face n={f.name} size={44} />
      <span class="grow">
        <span class="t trunc">{f.name}</span>
        <span class="cap trunc">
          {hears(f) ? (
            <>
              <Eq /> {f.now.title}, {f.now.artist}
            </>
          ) : f.last ? (
            inShort(f.last)
          ) : (
            'Say hello'
          )}
        </span>
      </span>
      {f.new > 0 ? (
        <span class="cnt num" aria-label={plural(f.new, 'new message')}>
          {f.new}
        </span>
      ) : (
        f.last && !hears(f) && <span class="tiny num">{ago(+new Date(f.last.at))}</span>
      )}
    </a>
  );
}
const Asks = ({ list }) => (
  <div class="group" style="margin-bottom:14px">
    {list.map(n => (
      <div key={n} class="li" style="--ind:73px">
        <a class="grow row" href={'/u/' + n} style="gap:13px">
          <Face n={n} size={44} />
          <span class="grow">
            <span class="t trunc" style="display:block">
              {n}
            </span>
            <span class="cap" style="display:block">
              Asks to be friends
            </span>
          </span>
        </a>
        <button class="btn small" onClick={() => F.answer(n, false).catch(tell)}>
          No
        </button>
        <button
          class="btn small prime"
          onClick={() =>
            F.answer(n, true)
              .then(() => toast(`You and ${n} are friends`))
              .catch(tell)
          }
        >
          Yes
        </button>
      </div>
    ))}
  </div>
);
const SEEN = { nobody: 'Open to nobody', friends: 'Open to friends', anyone: 'Open to anyone' };
export function Friends() {
  const w = lacks(),
    A = F.people.value;
  useEffect(() => {
    F.look();
  }, [user.value?.id]);
  return (
    <main class="page narrow">
      <Top backTo="/you" title="Friends">
        {!w && (
          <button class="ib fill sm" aria-label="Add a friend" onClick={addFriend}>
            <Icon n="invite" />
          </button>
        )}
      </Top>
      {w === 'wait' || (!w && !A) ? (
        <Skeleton n={4} />
      ) : w || !(A.friends.length || A.asks.length || A.asked.length) ? (
        <Nobody at="friends" />
      ) : (
        <>
          {A.asks.length > 0 && <Asks list={A.asks} />}
          {A.friends.length > 0 && (
            <div class="group">
              {A.friends.map(f => (
                <Friend key={f.name} f={f} />
              ))}
            </div>
          )}
          {A.asked.length > 0 && <p class="gf">No answer yet from {names(A.asked)}.</p>}
          {A.loves.length > 0 && <Loves L={A.loves} />}
        </>
      )}
      {!w && A && (
        <>
          <div class="group" style="margin-top:34px">
            <Li icon="person" tint="#f59a1b" title="Your page" sub={SEEN[F.page.value.seen]} href="/you/page" />
            <BellRow />
          </div>
          {A.blocked.length > 0 && (
            <>
              <div class="gh">Blocked</div>
              <div class="group">
                {A.blocked.map(n => (
                  <div key={n} class="li">
                    <span class="grow t trunc">{n}</span>
                    <button class="btn small" onClick={() => F.block(n, false).catch(tell)}>
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
/* Hearts friends have given lately, for those who show them. */
function Loves({ L }) {
  const S = L.map(F.songIn),
    ctx = { kind: 'friends', title: 'Loved by friends', href: '/friends' };
  return (
    <Sec title="Loved by friends">
      <div class="songs">
        {S.map((s, i) => (
          <SongRow
            key={L[i].name + s.id}
            s={s}
            list={S}
            i={i}
            ctx={ctx}
            sub={
              <>
                {s.artist} · <b style="font-weight:600">{L[i].name}</b>
              </>
            }
          />
        ))}
      </div>
    </Sec>
  );
}
/* On the passport: who is there, and a way in for those who have nobody yet. */
export function FriendsRail() {
  const A = F.people.value,
    w = lacks();
  useEffect(() => {
    F.look(true);
  }, [user.value?.id]);
  if (w === 'wait' || (!w && !A)) return null;
  if (w || !(A.friends.length || A.asks.length || A.asked.length))
    return (
      <div style="margin:28px 0">
        <Nobody at="you" />
      </div>
    );
  return (
    <Sec title="Friends" href="/friends">
      <div class="faces rail">
        {A.asks.map(n => (
          <a key={n} href="/friends">
            <Face n={n} size={64}>
              <em>?</em>
            </Face>
            <span class="trunc">{n}</span>
            <small class="trunc">Asks</small>
          </a>
        ))}
        {A.friends.map(f => (
          <a key={f.name} href={'/friends/' + f.name}>
            <Face n={f.name} size={64}>
              {f.new > 0 ? (
                <em class="num">{f.new}</em>
              ) : (
                F.live(f.now) && (
                  <i>
                    <Eq />
                  </i>
                )
              )}
            </Face>
            <span class="trunc">{f.name}</span>
            <small class="trunc">{F.live(f.now) ? f.now.title : ''}</small>
          </a>
        ))}
        <button onClick={addFriend}>
          <span class="face add" style="--s:64px">
            <Icon n="invite" style="width:24px;height:24px" />
          </span>
          <span>Add</span>
        </button>
      </div>
    </Sec>
  );
}
/* On the front page, as long as something has come that was not looked at. */
export function FromFriends() {
  const A = F.people.value,
    L = F.friends.value.filter(f => f.new && f.last && !f.last.mine).slice(0, 3);
  if (!L.length && !A?.asks.length) return null;
  return (
    <section class="news" aria-label="From friends">
      {A.asks.slice(0, 1).map(n => (
        <a key={n} href="/friends">
          <Face n={n} size={40} />
          <span class="grow">
            <b class="trunc">{n}</b>
            <span class="trunc">Asks to be friends</span>
          </span>
          <Icon n="chev" class="chev" />
        </a>
      ))}
      {L.map(f => (
        <a key={f.name} href={'/friends/' + f.name}>
          <Face n={f.name} size={40} />
          <span class="grow">
            <b class="trunc">{f.new > 1 ? `${f.name}, ${f.new} new` : f.name}</b>
            <span class="trunc">{inShort(f.last)}</span>
          </span>
          {f.last.item?.art && <Art s={f.last.item} size={40} />}
          <Icon n="chev" class="chev" />
        </a>
      ))}
    </section>
  );
}

/* ---- adding one ---- */
export const addFriend = () => openSheet(({ close }) => <AddFriend close={close} />);
function AddFriend({ close }) {
  const [c, set] = useState('');
  useEffect(() => {
    F.newLink().then(set, e => {
      tell(e);
      close();
    });
  }, []);
  const url = F.linkOf(c);
  return (
    <Sheet title="Add a friend" onClose={close}>
      <div class="inv">
        {c ? <Code text={url} /> : <span class="sk qr" style="aspect-ratio:1" />}
        <p class="sub">
          Let them point a camera at it, or send them the link. Whoever opens it first can become your friend. It works
          once, for two weeks.
        </p>
        <div class="pair">
          <button class="btn prime" disabled={!c} onClick={() => share(url, 'Be friends on World Music Time Machine')}>
            <Icon n="share" />
            Send the link
          </button>
          <button class="btn tint" disabled={!c} onClick={() => copy(url, 'Link copied')}>
            <Icon n="copy" />
            Copy it
          </button>
        </div>
      </div>
    </Sheet>
  );
}
/* Where such a link leads. */
export function JoinView({ code }) {
  const [x, set] = useState(null), // whose it is; false when it leads nowhere
    [b, setB] = useState(false),
    w = lacks();
  useEffect(() => {
    F.peek(code).then(
      r => set(r || false),
      () => set(false),
    );
  }, [user.value?.id]);
  async function yes() {
    setB(true);
    try {
      const n = await F.take(code);
      toast(`You and ${n} are friends`);
      go('/friends/' + n, { replace: true });
    } catch (e) {
      tell(e);
      setB(false);
    }
  }
  return (
    <main class="page narrow door1">
      {x === null || w === 'wait' ? (
        <Spin />
      ) : x === false ? (
        <>
          <h1 class="big">This link does not work any more</h1>
          <p class="lead">Each one works once, for two weeks. Ask for a new one.</p>
          <a class="btn prime" href="/">
            Go to the start
          </a>
        </>
      ) : x.mine ? (
        <>
          <Face n={x.name} size={88} />
          <h1 class="big">This is your own link</h1>
          <p class="lead">Send it to whoever you want as a friend.</p>
          <button class="btn prime" onClick={() => share(F.linkOf(code), 'Be friends on World Music Time Machine')}>
            <Icon n="share" />
            Send the link
          </button>
        </>
      ) : (
        <>
          <Face n={x.name} size={88} />
          <h1 class="big">Be friends with {x.name}?</h1>
          <p class="lead">
            You can send each other songs and messages. Neither sees what the other hears until they switch it on.
          </p>
          {w === 'name' ? (
            <div class="nm1">
              <NameField label="Yes" done={yes} />
            </div>
          ) : (
            <button class="btn prime" disabled={b} onClick={() => (w ? signIn('friend') : yes())}>
              {b || busy.value ? <Spin /> : <Icon n={w ? 'logo_google' : 'check'} />}
              {w ? 'Sign in to say yes' : 'Yes'}
            </button>
          )}
        </>
      )}
    </main>
  );
}

/* ---- sending something, from wherever it stands ---- */
/* `item`: a song (F.songItem), or {k: 'playlist' or 'room', id, title, art}. */
export const sendTo = item => openSheet(({ close }) => <SendSheet item={item} close={close} />);
function Thing({ x }) {
  return (
    <div class="row" style="margin-bottom:14px">
      {x.k === 'room' ? (
        <span class="ico2">
          <Icon n="people" />
        </span>
      ) : (
        <Art s={x} size={52} />
      )}
      <span class="grow" style="min-width:0">
        <span class="t trunc" style="display:block;font-weight:600">
          {x.title}
        </span>
        <span class="cap trunc" style="display:block">
          {x.artist || { playlist: 'Playlist', room: 'Listening room' }[x.k]}
        </span>
      </span>
    </div>
  );
}
function SendSheet({ item, close }) {
  const L = F.friends.value,
    [to, set] = useState(L.length === 1 ? [L[0].name] : []),
    [t, setT] = useState(''),
    [b, setB] = useState(false),
    flip = n => set(to.includes(n) ? to.filter(x => x !== n) : [...to, n]);
  return (
    <Sheet title="Send to a friend" onClose={close}>
      {shut =>
        L.length ? (
          <>
            <Thing x={item} />
            <textarea
              class="ta"
              rows={2}
              maxLength={500}
              value={t}
              placeholder="A few words, if you like"
              aria-label="A few words"
              onInput={e => setT(e.currentTarget.value)}
            />
            <div class="group" style="margin-top:14px" role="group" aria-label="To whom">
              {L.map(f => (
                <button
                  key={f.name}
                  class="li"
                  role="checkbox"
                  aria-checked={to.includes(f.name)}
                  style="--ind:61px"
                  onClick={() => flip(f.name)}
                >
                  <Face n={f.name} size={32} />
                  <span class="grow t trunc">{f.name}</span>
                  <span class={'tick' + (to.includes(f.name) ? ' on' : '')}>
                    <Icon n="check" />
                  </span>
                </button>
              ))}
            </div>
            <button
              class="btn prime wide"
              style="margin-top:16px"
              disabled={!to.length || b}
              onClick={async () => {
                setB(true);
                try {
                  if (item.k === 'playlist') await shareable(item.id);
                  for (const n of to) await F.send(n, t.trim(), item);
                  shut();
                  toast(
                    `Sent to ${names(to)}`,
                    to.length === 1 ? ['Open', () => ((P.open.value = false), go('/friends/' + to[0]))] : null,
                  );
                  F.look();
                } catch (e) {
                  tell(e);
                  setB(false);
                }
              }}
            >
              {b ? <Spin /> : <Icon n="send" />}
              Send
            </button>
            {item.k === 'playlist' && (
              <p class="gf">Whoever gets it can listen to it. What you asked for stays with you.</p>
            )}
          </>
        ) : (
          <div style="text-align:center">
            <p class="sub" style="margin:0 auto 18px;max-width:32ch">
              You have no friends here yet. Add one by a link, and songs go to them with one tap.
            </p>
            <Go
              at="send"
              icon="invite"
              on={() => {
                shut();
                setTimeout(addFriend, 320);
              }}
            >
              Add a friend
            </Go>
          </div>
        )
      }
    </Sheet>
  );
}

/* ---- a conversation ---- */
const day = t => {
  const d = new Date(t),
    n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
  return n === 0
    ? 'Today'
    : n === 1
      ? 'Yesterday'
      : d.toLocaleDateString('en', {
          weekday: n < 7 ? 'long' : undefined,
          day: n < 7 ? undefined : 'numeric',
          month: n < 7 ? undefined : 'long',
          year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
        });
};
const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export function TalkView({ name }) {
  const [T, set] = useState(null),
    box = useRef(),
    w = lacks();
  useEffect(() => {
    if (w) return;
    const t = new F.Talk(name);
    set(t);
    return () => t.close();
  }, [name, w]);
  useKeyboard(box);
  const f = F.friends.value.find(x => x.name.toLowerCase() === name.toLowerCase()),
    who = f?.name || name;
  return (
    <div class="tk" ref={box}>
      <TalkBar who={who} T={T} />
      {w === 'account' || w === 'name' ? (
        <div class="tk-mid">
          <Nobody at="friends" />
        </div>
      ) : T?.gone.value ? (
        <div class="tk-mid">
          <Empty icon="people" title={`${who} is not among your friends`}>
            Send them a link, and once they have opened it you can write to each other.
          </Empty>
          <button class="btn prime" onClick={addFriend}>
            <Icon n="invite" />
            Add a friend
          </button>
        </div>
      ) : (
        <>
          <Lines T={T} who={who} />
          <div class="tk-foot">
            {T && <AskBell T={T} who={who} />}
            {P.now.value && <Mini />}
            {T && <Say T={T} who={who} />}
          </div>
        </>
      )}
    </div>
  );
}
function TalkBar({ who, T }) {
  const now = T?.now.value,
    on = F.live(now);
  return (
    <header class="tk-bar">
      <button class="ib fill" aria-label="Back" onClick={() => go('/friends')}>
        <Icon n="back" />
      </button>
      <a class="who" href={'/u/' + who}>
        <Face n={who} size={36} />
        <span class="tx">
          <b class="trunc">{who}</b>
          {on && (
            <span class="trunc">
              <Eq /> {now.title}, {now.artist}
            </span>
          )}
        </span>
      </a>
      {on && (
        <button
          class="btn small tint"
          onClick={() => P.play([F.songIn(now)], 0, { kind: 'friend', title: who, href: '/friends/' + who })}
        >
          Play it too
        </button>
      )}
      {!T?.gone.value && (
        <button class="ib fill" aria-label="More" onClick={e => openMenu(e.currentTarget, aboutThem(who, true))}>
          <Icon n="more" />
        </button>
      )}
    </header>
  );
}
/* What can be done about somebody, the same wherever they are met. */
const aboutThem = (who, friend) => [
  friend && { icon: 'people', label: 'Listen together', sub: 'A room for the two of you', on: () => together(who) },
  friend && null,
  { icon: 'flag', label: `Report ${who}`, on: () => reportSheet(who) },
  { icon: 'lock', label: `Block ${who}`, on: () => sure('block', who) },
  friend && { icon: 'out', label: 'End the friendship', danger: true, on: () => sure('end', who) },
];
function together(who) {
  guests.value = [who];
  go('/room/new');
}
const SURE = {
  block: [
    who => `Block ${who}?`,
    who =>
      `${who} cannot write to you or find your page any more, and is not told. You can take it back under Friends.`,
    'Block',
    who => F.block(who),
  ],
  end: [
    who => `End it with ${who}?`,
    () => 'Neither of you can write to the other, or see what the other shows to friends.',
    'End the friendship',
    who => F.end(who),
  ],
};
const sure = (k, who) =>
  openSheet(({ close }) => (
    <Sheet title={SURE[k][0](who)} onClose={close}>
      {shut => (
        <>
          <p class="sub" style="margin-bottom:18px">
            {SURE[k][1](who)}
          </p>
          <button
            class="btn wide danger"
            onClick={() =>
              SURE[k][3](who).then(() => {
                shut();
                go('/friends', { replace: true });
              }, tell)
            }
          >
            {SURE[k][2]}
          </button>
        </>
      )}
    </Sheet>
  ));
const reportSheet = (who, m) => openSheet(({ close }) => <ReportSheet who={who} m={m} close={close} />);
function ReportSheet({ who, m, close }) {
  const [t, set] = useState(''),
    [bl, setBl] = useState(true),
    [b, setB] = useState(false);
  return (
    <Sheet title={`Report ${who}`} onClose={close}>
      {shut => (
        <>
          {m && (
            <div class="tk-m them" style="margin-bottom:14px">
              <div class="bub them on">{m.words || inShort(m)}</div>
            </div>
          )}
          <textarea
            class="ta"
            rows={3}
            maxLength={300}
            value={t}
            placeholder="What happened?"
            aria-label="What happened?"
            onInput={e => set(e.currentTarget.value)}
          />
          <div class="group" style="margin-top:14px">
            <div class="li">
              <span class="grow t">Block {who} as well</span>
              <Switch label={`Block ${who} as well`} on={bl} onChange={setBl} />
            </div>
          </div>
          <button
            class="btn prime wide"
            style="margin-top:16px"
            disabled={b || (!m && !t.trim())}
            onClick={async () => {
              setB(true);
              try {
                await F.report(who, m?.id || null, t.trim());
                if (bl) await F.block(who);
                shut();
                toast('Thank you. It will be looked at.');
                if (bl) go('/friends', { replace: true });
              } catch (e) {
                tell(e);
                setB(false);
              }
            }}
          >
            Send
          </button>
          <p class="gf">
            {m ? 'The message goes along, to whoever runs this site.' : 'It goes to whoever runs this site.'}
          </p>
        </>
      )}
    </Sheet>
  );
}
/* The messages, the newest at the foot. It stays at the foot when one comes, unless somebody has gone up to read. */
function Lines({ T, who }) {
  const r = useRef(),
    low = useRef(true),
    held = useRef(0),
    L = T?.list.value,
    n = L?.length || 0,
    lastMine = L?.findLast(m => m.mine);
  useLayoutEffect(() => {
    const el = r.current;
    if (!el || !n) return;
    if (held.current) {
      el.scrollTop += el.scrollHeight - held.current;
      held.current = 0;
    } else if (low.current) el.scrollTop = el.scrollHeight;
  }, [n, L?.at(-1)?.id]);
  useEffect(() => {
    const o = new ResizeObserver(() => {
      if (low.current && r.current) r.current.scrollTop = r.current.scrollHeight;
    });
    o.observe(r.current);
    return () => o.disconnect();
  }, []);
  return (
    <div
      class="tk-list"
      ref={r}
      onScroll={e => {
        const el = e.currentTarget;
        low.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
      }}
    >
      <div class="in">
        {T?.more.value && (
          <button
            class="btn small"
            style="justify-self:center"
            onClick={() => {
              held.current = r.current.scrollHeight;
              T.older();
            }}
          >
            Earlier
          </button>
        )}
        {!L ? (
          <Spin />
        ) : !n ? (
          <p class="sub" style="text-align:center;padding:0 0 8vh">
            Nothing yet. What does {who} have to hear?
          </p>
        ) : (
          L.map((m, i) => (
            <Line
              key={m.id}
              m={m}
              T={T}
              who={who}
              head={!i || day(L[i - 1].at) !== day(m.at) ? day(m.at) : ''}
              foot={m === L.at(-1) || (m === lastMine && m.seen)}
            />
          ))
        )}
      </div>
    </div>
  );
}
function Line({ m, T, who, head, foot }) {
  const [open, set] = useState(false),
    more = m.going
      ? []
      : m.mine
        ? [{ icon: 'trash', label: 'Take it back', danger: true, on: () => T.unsend(m).catch(tell) }]
        : [{ icon: 'flag', label: 'Report this message', on: () => reportSheet(who, m) }];
  return (
    <>
      {head && <div class="tk-day">{head}</div>}
      <div class={'tk-m ' + (m.mine ? 'me' : 'them') + (m.going ? ' going' : '')}>
        {m.item && <Sent x={m.item} who={who} more={more} mine={m.mine} />}
        {m.words && (
          <button
            class={'bub ' + (m.mine ? 'me' : 'them')}
            aria-expanded={open}
            onClick={e => {
              if (getSelection()?.toString()) return;
              set(!open);
              e.currentTarget.blur();
            }}
          >
            {m.words}
          </button>
        )}
        {(open || foot) && (
          <div class="tk-by">
            {m.going ? 'Sending' : [clock(m.at), m.mine && m.seen && 'read'].filter(Boolean).join(', ')}
            {open &&
              more.map(x => (
                <button key={x.label} onClick={x.on}>
                  {x.label}
                </button>
              ))}
          </div>
        )}
      </div>
    </>
  );
}
function Sent({ x, who, more, mine }) {
  tick.value;
  if (x.k === 'song') {
    const s = F.songIn(x);
    return (
      <div class="mcard">
        <SongRow
          s={s}
          ctx={{ kind: 'friend', title: mine ? `You and ${who}` : `From ${who}`, href: '/friends/' + who }}
          last={more}
        />
      </div>
    );
  }
  const room = x.k === 'room';
  return (
    <div class="mcard">
      <a class="song" href={(room ? '/room/' : '/p/') + x.id}>
        {room ? (
          <span class="ico2">
            <Icon n="people" />
          </span>
        ) : (
          <Art s={x} size={52} />
        )}
        <span style="min-width:0">
          <span class="tt">
            <span>{room ? 'Come and listen' : x.title}</span>
          </span>
          <span class="ar" style="display:block">
            {room ? x.title || 'A listening room' : 'Playlist'}
          </span>
        </span>
        <span class="end">
          <button
            class="ib sm"
            aria-label={'More for ' + (x.title || 'this')}
            onClick={e => {
              e.preventDefault();
              e.stopPropagation();
              openMenu(e.currentTarget, more);
            }}
          >
            <Icon n="more" />
          </button>
        </span>
      </a>
    </div>
  );
}
const drafts = signal({}); // what was typed to whom, for as long as the page is open
function Say({ T, who }) {
  const t = drafts.value[T.name] || '',
    set = v => (drafts.value = { ...drafts.value, [T.name]: v }),
    inp = useRef(),
    touch = matchMedia('(pointer:coarse)').matches,
    now = P.now.value;
  const fit = () => {
    const el = inp.current;
    el.style.height = 'auto';
    el.style.height = Math.min(140, el.scrollHeight) + 'px';
  };
  useEffect(fit, [t]);
  const send = (words, item) =>
    T.send(words, item).catch(e => {
      tell(e);
      if (words) set(words);
    });
  const say = () => {
    const w = t.trim();
    if (!w) return;
    set('');
    send(w, null);
    inp.current.focus();
  };
  return (
    <div class="tk-say">
      <button
        class="ib fill"
        aria-label="Send a song or something else"
        onClick={e =>
          openMenu(e.currentTarget, [
            now && {
              icon: 'note',
              label: now.title,
              sub: 'What you are hearing',
              on: () => send('', F.songItem(now)),
            },
            now && null,
            { icon: 'search', label: 'A song', on: () => songSheet(s => send('', F.songItem(s))) },
            rooms.value.some(r => r.title && (r.may || MADE) === MADE) && {
              icon: 'playlists',
              label: 'A playlist',
              on: () => listSheet(r => shareable(r.id).then(() => send('', listItem(r)), tell)),
            },
            { icon: 'people', label: 'Listen together', on: () => together(who) },
          ])
        }
      >
        <Icon n="plus" />
      </button>
      <label class="sayf">
        <textarea
          ref={inp}
          rows={1}
          maxLength={500}
          value={t}
          placeholder={`Message ${who}`}
          aria-label={`Message ${who}`}
          onInput={e => set(e.currentTarget.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !touch) {
              e.preventDefault();
              say();
            }
          }}
        />
        <button aria-label="Send" disabled={!t.trim()} onPointerDown={e => e.preventDefault()} onClick={say}>
          <Icon n="send" />
        </button>
      </label>
    </div>
  );
}
export const listItem = r => ({ k: 'playlist', id: r.id, title: r.title, art: r.art?.[0] || '' });
/* One song out of the library. */
const songSheet = on => openSheet(({ close }) => <SongSheet on={on} close={close} />);
function SongSheet({ on, close }) {
  const [q, set] = useState(''),
    f = useSearch(q, { songs: 24 });
  tick.value;
  return (
    <Sheet
      title="Send a song"
      onClose={close}
      head={<SearchField value={q} onInput={set} placeholder="Title or artist" auto />}
    >
      {shut => (
        <div style="min-height:44vh">
          {(q ? f.songs : []).map(s => {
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
                  onClick={() => {
                    shut();
                    on(s);
                  }}
                >
                  Send
                </button>
              </div>
            );
          })}
          {q && f.done && !f.songs.length && (
            <p class="sub" style="text-align:center;padding:30px 0">
              The library has nothing by that name.
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
const listSheet = on =>
  openSheet(({ close }) => (
    <Sheet title="Send a playlist" onClose={close}>
      {shut => (
        <>
          <div class="group">
            {rooms.value
              .filter(r => r.title && (r.may || MADE) === MADE)
              .slice(0, 60)
              .map(r => (
                <button
                  key={r.id}
                  class="li"
                  style="--ind:73px"
                  onClick={() => {
                    shut();
                    on(r);
                  }}
                >
                  <Art s={{ id: r.id, title: r.title, art: r.art?.[0] }} size={44} />
                  <span class="t grow trunc">{r.title}</span>
                  <span class="v">{r.n || ''}</span>
                </button>
              ))}
          </div>
          <p class="gf">Whoever gets one can listen to it. What you asked for stays with you.</p>
        </>
      )}
    </Sheet>
  ));

/* ---- a page ---- */
export function PersonView({ name }) {
  const [d, set] = useState(null), // false when there is nothing to see
    w = lacks(),
    read = () =>
      F.person(name).then(
        r => set(r || false),
        () => set(false),
      );
  useEffect(() => {
    read();
  }, [name, user.value?.id]);
  if (d === null)
    return (
      <main class="page">
        <Top backTo="/friends" />
        <Skeleton n={5} />
      </main>
    );
  if (!d)
    return (
      <main class="page">
        <Top backTo="/friends" />
        <Empty icon="person" title="There is no page here">
          The name may be wrong, or the page is closed.
        </Empty>
      </main>
    );
  const S = (d.loves || []).map(F.songIn),
    A = (d.artists || []).map(a => ({ id: a.artist, name: a.name, art: a.art, cc: a.cc })),
    then = p => p.then(read, tell);
  return (
    <main class="page">
      <Top backTo="/friends">
        {d.open && d.seen === 'anyone' && (
          <button class="ib fill sm" aria-label="Share" onClick={() => share(F.pageOf(d.name), d.name)}>
            <Icon n="share" />
          </button>
        )}
        {!d.mine && !w && (
          <button
            class="ib fill sm"
            aria-label="More"
            onClick={e => openMenu(e.currentTarget, aboutThem(d.name, d.friend === 'yes'))}
          >
            <Icon n="more" />
          </button>
        )}
      </Top>
      <header class="pers">
        <Face n={d.name} size={92} />
        <h1 class="big">{d.name}</h1>
        {d.about && <p class="lead">{d.about}</p>}
        {d.now && F.live(d.now) && (
          <p class="cap on">
            <Eq /> {d.now.title}, {d.now.artist}
          </p>
        )}
        <div class="acts2">
          {d.mine ? (
            <a class="btn tint" href="/you/page">
              <Icon n="pencil" />
              Change your page
            </a>
          ) : d.friend === 'yes' ? (
            <a class="btn prime" href={'/friends/' + d.name}>
              <Icon n="comment" />
              Message
            </a>
          ) : d.friend === 'asks' ? (
            <>
              <button class="btn prime" onClick={() => then(F.answer(d.name, true))}>
                <Icon n="check" />
                Yes, be friends
              </button>
              <button class="btn tint" onClick={() => then(F.answer(d.name, false))}>
                No
              </button>
            </>
          ) : d.friend === 'asked' ? (
            <button class="btn tint" disabled>
              Asked
            </button>
          ) : (
            <Go at="page" icon="invite" on={() => then(F.ask(d.name))}>
              Be friends
            </Go>
          )}
        </div>
      </header>
      {!d.open ? (
        <Empty icon="lock" title="Only for friends">
          {d.name} shows this page to friends.
        </Empty>
      ) : (
        <>
          {d.playlists.length > 0 && (
            <Sec title="Playlists">
              <div class="grid">
                {d.playlists.map(r => (
                  <a key={r.room} class="tile" href={'/p/' + r.room}>
                    <Mosaic songs={(r.art || []).map((a, i) => ({ id: r.room + i, art: a, title: r.title }))} r={18} />
                    <div class="t trunc">{r.title}</div>
                    <div class="c trunc">{plural(r.n, 'song')}</div>
                  </a>
                ))}
              </div>
            </Sec>
          )}
          {A.length > 0 && (
            <Sec title="Artists">
              <Rounds L={A} />
            </Sec>
          )}
          {S.length > 0 && (
            <Sec title="Loved songs">
              <LovedBy S={S} ctx={{ kind: 'person', title: `Loved by ${d.name}`, href: '/u/' + d.name }} />
            </Sec>
          )}
          {!d.playlists.length && !S.length && !A.length && (
            <Empty icon="note" title="Nothing on it yet">
              {d.mine ? 'Choose what stands here under “Change your page”.' : `${d.name} has put nothing here so far.`}
            </Empty>
          )}
        </>
      )}
    </main>
  );
}
function LovedBy({ S, ctx }) {
  useEffect(() => complete(S), [S.length]);
  tick.value;
  return (
    <>
      <div style="max-width:380px;margin-bottom:14px">
        <PlayPair songs={S} ctx={ctx} />
      </div>
      <SongList songs={S} ctx={ctx} max={10} cols />
    </>
  );
}

/* ---- one's own page: what is on it, and who sees it ---- */
const WHO = [
  ['nobody', 'lock', '#8e8e93', 'Nobody', 'There is no page'],
  ['friends', 'people', '#3a9d6e', 'Friends', 'Others see your name, and can ask to be friends'],
  ['anyone', 'globe', '#3f72b5', 'Anyone', 'Whoever has the link or knows your name'],
];
export function PageEdit() {
  const w = lacks(),
    known = !!F.people.value,
    g = F.page.value,
    [about, setAbout] = useState(null),
    L = rooms.value.filter(r => r.title && (r.may || MADE) === MADE),
    [all, setAll] = useState(false),
    put = o => F.setPage(o).catch(tell),
    keepAbout = () => about !== null && about.trim() !== g.about && put({ about: about.trim() });
  useEffect(() => {
    F.look(true);
    pullRooms();
  }, [user.value?.id]);
  return (
    <main class="page narrow">
      <Top backTo="/friends" title="Your page" />
      {w === 'account' || w === 'name' ? (
        <div class="card nobody">
          <p class="sub">A page of your own, with the playlists and songs you want others to see.</p>
          <Go at="page" icon="person" on={() => {}}>
            Choose a name
          </Go>
        </div>
      ) : w || !known ? (
        <Skeleton n={5} />
      ) : (
        <>
          <a class="card me1" href={'/u/' + profile.value.handle}>
            <Face n={profile.value.handle} size={54} />
            <span class="grow">
              <b class="trunc">{profile.value.handle}</b>
              <span class="cap">See it as others do</span>
            </span>
            <Icon n="chev" class="chev" />
          </a>
          <div class="gh">Who can open it</div>
          <div class="group" role="radiogroup" aria-label="Who can open it">
            {WHO.map(([k, icon, tint, t, sub]) => (
              <button
                key={k}
                class="li"
                role="radio"
                aria-checked={g.seen === k}
                style="--ind:59px"
                onClick={() => put({ seen: k })}
              >
                <span class="ico" style={{ '--tint': tint }}>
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
                {g.seen === k && <Icon n="check" style="width:18px;height:18px;color:var(--accent)" />}
              </button>
            ))}
          </div>
          {g.seen !== 'nobody' && (
            <>
              <div class="gh">On it</div>
              <textarea
                class="ta"
                rows={2}
                maxLength={160}
                value={about ?? g.about}
                placeholder="A line about you, or what you listen to"
                aria-label="About you"
                onInput={e => setAbout(e.currentTarget.value)}
                onBlur={keepAbout}
              />
              <div class="group" style="margin-top:12px">
                <Li
                  icon="heart_fill"
                  tint="#e0524d"
                  title="What you love"
                  sub="Your newest hundred songs, and the artists you follow"
                >
                  <Switch label="What you love" on={g.loves} onChange={v => put({ loves: v })} />
                </Li>
              </div>
              {L.length > 0 && (
                <>
                  <div class="gh">Playlists on it</div>
                  <div class="group">
                    {(all ? L : L.slice(0, 8)).map(r => (
                      <div key={r.id} class="li" style="--ind:73px">
                        <Art s={{ id: r.id, title: r.title, art: r.art?.[0] }} size={44} />
                        <span class="grow t trunc">{r.title}</span>
                        <Switch label={r.title} on={r.shown} onChange={v => F.showList(r.id, v).catch(tell)} />
                      </div>
                    ))}
                  </div>
                  {L.length > 8 && !all && (
                    <button class="btn small wide" style="margin-top:10px" onClick={() => setAll(true)}>
                      Show all {L.length}
                    </button>
                  )}
                  <p class="gf">
                    A playlist on your page can be listened to by whoever opens the page. What you asked for stays with
                    you.
                  </p>
                </>
              )}
              {g.seen === 'anyone' && (
                <button
                  class="btn wide"
                  style="margin-top:20px"
                  onClick={() => share(F.pageOf(profile.value.handle), profile.value.handle)}
                >
                  <Icon n="share" />
                  Send the link
                </button>
              )}
            </>
          )}
          <div class="gh">For friends only</div>
          <div class="group">
            <Li icon="sound" tint="#7a5cc0" title="What you are listening to" sub="The song you heard last">
              <Switch label="What you are listening to" on={g.listening} onChange={v => put({ listening: v })} />
            </Li>
          </div>
        </>
      )}
    </main>
  );
}
