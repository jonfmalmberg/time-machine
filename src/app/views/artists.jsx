/* The artists somebody follows: the button on an artist's page, all of them on one page with what they put out lately, and the page where they
   are chosen. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Art, Li, Sec, Sheet, Skeleton, SongList, Top, openMenu, openSheet, useLoad } from '../ui/kit.jsx';
import { Keep, device } from '../ui/keep.jsx';
import { PlayPair } from '../ui/ways.jsx';
import { SearchField, useSearch } from './search.jsx';
import * as P from '../core/player.js';
import { best, fresh, lookOut, meet, offer, songsOf } from '../core/artists.js';
import { user } from '../core/account.js';
import { country, lib, tick } from '../core/data.js';
import { pullArtists } from '../core/passport.js';
import { at, back, go } from '../core/router.js';
import { create } from '../core/rooms.js';
import { ago, follow, followed, plural, toast } from '../core/store.js';
import { track } from '../core/track.js';

const HOME = '/you/artists',
  CHOOSE = '/you/artists/choose';
/* The newest first: [{id, name, art, cc}]. */
const mine = () =>
  Object.entries(followed.value)
    .sort((a, b) => b[1].at - a[1].at)
    .map(([id, x]) => ({ id, name: x.n, art: x.art, cc: x.c }));

/* ---- on an artist's page ---- */
export function Follow({ a }) {
  const on = !!followed.value[a.id];
  return (
    <button
      class={'btn small follow' + (on ? ' on' : ' tint')}
      aria-pressed={on}
      onClick={() => {
        if (!follow(a)) return;
        track('follow');
        const n = Object.keys(followed.value).length;
        if (n < 4) toast(n > 1 ? `You follow ${n} artists` : `You follow ${a.name}`, ['Your artists', () => go(HOME)]);
      }}
    >
      <Icon n={on ? 'heart_fill' : 'heart'} />
      {on ? 'Following' : 'Follow'}
    </button>
  );
}

/* ---- what they put out lately ---- */
const when = t => (Date.now() - t < 1296e5 ? 'New today' : ago(t)),
  said = r => (r.kind === 'Album' ? `Album, ${plural(r.songs.length, 'song')}` : r.kind),
  ctxOf = r => ({ kind: 'new', title: r.title, href: HOME });
function Record({ r }) {
  const S = useMemo(() => songsOf(r), [r.id]),
    on = P.listOn(S) && P.playing.value;
  return (
    <div class="tile rec">
      <button
        class="cover"
        aria-label={`${r.title}, ${r.by}`}
        onClick={() => openSheet(({ close }) => <RecordSheet r={r} close={close} />)}
      >
        <Art s={{ id: r.id, title: r.title, art: r.art }} fluid r={16} px={440} />
        <span class="t trunc">{r.title}</span>
        <span class="c trunc">{r.by}</span>
        <span class="c trunc">
          {r.kind} · {when(r.at)}
        </span>
      </button>
      <button
        class="pplay sm"
        aria-label={(on ? 'Pause ' : 'Play ') + r.title}
        onClick={() => (P.listOn(S) ? P.toggle() : P.play(S, 0, ctxOf(r)))}
      >
        <Icon n={on ? 'pause' : 'play'} />
      </button>
    </div>
  );
}
function RecordSheet({ r, close }) {
  const S = useMemo(() => songsOf(r), [r.id]),
    path = at.value.path,
    here = useRef(path);
  useEffect(() => {
    if (path !== here.current) close(); // a link in it, or in a song's menu, leads somewhere else
  }, [path]);
  return (
    <Sheet title={r.title} onClose={close}>
      <div class="row" style="gap:16px;margin-bottom:18px">
        <Art s={{ id: r.id, title: r.title, art: r.art }} size={96} r={14} px={240} />
        <div class="grow">
          <a href={'/artist/' + r.of} class="h3" style="color:var(--accent)">
            {r.by}
          </a>
          <p class="cap" style="margin-top:3px">
            {said(r)}
            <br />
            {when(r.at)}
          </p>
        </div>
      </div>
      <PlayPair songs={S} ctx={ctxOf(r)} />
      <div style="height:10px" />
      <SongList songs={S} ctx={ctxOf(r)} />
    </Sheet>
  );
}
/* On the front page, for whoever follows somebody who has something new. */
export function NewRail() {
  const n = Object.keys(followed.value).length,
    L = fresh.value;
  useEffect(() => {
    const t = n && setTimeout(lookOut, 1500);
    return () => clearTimeout(t);
  }, [n]);
  return L.length ? (
    <Sec title="New from your artists" href={HOME} more="All artists">
      <div class="rail" style={{ '--w': '148px' }}>
        {L.slice(0, 16).map(r => (
          <Record key={r.id} r={r} />
        ))}
      </div>
    </Sec>
  ) : null;
}

/* ---- on the passport, and on the page of a friend ---- */
const Round = ({ a, size = 64 }) => (
  <a href={'/artist/' + a.id}>
    <Art s={{ id: a.id, title: a.name, art: a.art }} size={size} r={size / 2} px={240} />
    <span class="trunc">{a.name}</span>
  </a>
);
export const Rounds = ({ L, children }) => (
  <div class="faces rail">
    {L.map(a => (
      <Round key={a.id} a={a} />
    ))}
    {children}
  </div>
);
export function ArtistsRail() {
  const L = mine();
  return L.length ? (
    <Sec title="Your artists" href={HOME} more={L.length > 5 ? `All ${L.length}` : 'See all'}>
      <Rounds L={L.slice(0, 24)}>
        <a href={CHOOSE}>
          <span class="face add" style="--s:64px">
            <Icon n="plus" style="width:24px;height:24px" />
          </span>
          <span>Add</span>
        </a>
      </Rounds>
    </Sec>
  ) : (
    <div class="group" style="margin:28px 0">
      <Li
        icon="mic"
        tint="#b0447d"
        title="Choose the artists you like"
        sub="You see what they put out, and playlists can lean on them"
        href={CHOOSE}
        chev
      />
    </div>
  );
}

/* ---- all of them ---- */
export function YourArtists() {
  const L = mine(),
    ids = L.map(a => a.id),
    N = fresh.value,
    ctx = { kind: 'artists', title: 'Your artists', href: HOME },
    { d } = useLoad(() => best(ids), [ids.join()]),
    songs = d || [];
  useEffect(() => {
    pullArtists().then(() => {
      if (Object.keys(followed.value).length) lookOut();
      else if (at.value.path === HOME) go(CHOOSE, { replace: true });
    });
  }, [user.value?.id]);
  async function playlist() {
    try {
      const r = await create({
        title: 'Your artists',
        songs: songs.slice(0, 60).map(s => ({ id: s.id })),
        kind: 'smart',
      });
      go('/p/' + r.id);
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <main class="page">
      <Top backTo="/you">
        <button
          class="ib fill sm"
          aria-label="More"
          onClick={e =>
            openMenu(e.currentTarget, [
              { icon: 'plus', label: 'Choose more artists', href: CHOOSE },
              songs.length > 0 && { icon: 'playlists', label: 'Make a playlist from them', on: playlist },
            ])
          }
        >
          <Icon n="more" />
        </button>
      </Top>
      <h1 class="big">Your artists</h1>
      <p class="sub" style="margin:4px 0 16px">
        {plural(L.length, 'artist')}, each with the songs people know best.
      </p>
      <PlayPair songs={songs} ctx={ctx} />
      <div style="margin-top:20px">
        <Keep at="artists" title="Keep your artists">
          They are only on {device()}. Sign in and they are on every one you use.
        </Keep>
      </div>
      {N.length > 0 && (
        <Sec title="New from them">
          <div class="rail" style={{ '--w': '148px' }}>
            {N.map(r => (
              <Record key={r.id} r={r} />
            ))}
          </div>
        </Sec>
      )}
      <Sec title="Everyone you follow" href={CHOOSE} more="Add">
        <div class="rounds">
          {L.map(a => (
            <a key={a.id} href={'/artist/' + a.id}>
              <Art s={{ id: a.id, title: a.name, art: a.art }} fluid r={99} px={240} />
              <span>{a.name}</span>
              {a.cc && <small class="trunc">{country(a.cc)?.name}</small>}
            </a>
          ))}
        </div>
      </Sec>
    </main>
  );
}

/* ---- where they are chosen ----
   A tap follows, another lets go. Beside whoever was chosen come the ones people put into the same playlists, so the page grows in the direction
   somebody takes. */
export function Choose() {
  tick.value; // pictures arrive a little later
  const [q, setQ] = useState(''),
    [L, setL] = useState(null),
    F = followed.value,
    n = Object.keys(F).length,
    R = useSearch(q.trim(), { songs: 1, artists: 24 }),
    pic = a => a.art || (lib.value && lib.value.pic(a.pic)) || '';
  const more = async k => {
    const O = await offer(k);
    setL(l => {
      const had = l || mine(),
        ids = new Set(had.map(a => a.id));
      return [...had, ...O.filter(a => !ids.has(a.id))];
    });
  };
  useEffect(() => {
    pullArtists()
      .then(() => more(72))
      .catch(e => toast(e.message));
  }, []);
  async function tap(a) {
    if (!follow({ ...a, art: pic(a) })) return;
    track('follow');
    if (q) setL(l => (l && !l.some(x => x.id === a.id) ? [a, ...l] : l));
    const d = await meet(a.id).catch(() => null);
    setL(l => {
      const i = l?.findIndex(x => x.id === a.id);
      if (!d?.be || !(i >= 0)) return l;
      const ids = new Set(l.map(x => x.id)),
        near = d.be.filter(b => !ids.has(b[0])).slice(0, 3);
      return [...l.slice(0, i + 1), ...near.map(([id, name, cc, art]) => ({ id, name, cc, art })), ...l.slice(i + 1)];
    });
  }
  const show = q.trim() ? R.artists : L;
  return (
    <main class="page">
      <Top backTo={HOME} />
      <h1 class="big">Which artists do you like?</h1>
      <p class="lead" style="margin:6px 0 14px">
        Tap them. You see here what they put out, and playlists can lean on them.
      </p>
      <div class="stickys row" style="gap:10px">
        <div class="grow">
          <SearchField value={q} onInput={setQ} placeholder="Any artist" />
        </div>
        {n > 0 && (
          <button class="btn prime done" onClick={() => (q ? setQ('') : back(HOME))}>
            Done
          </button>
        )}
      </div>
      {!show ? (
        <Skeleton n={8} />
      ) : (
        <>
          <div class="rounds pick">
            {show.map(a => (
              <button key={a.id} class={F[a.id] ? 'on' : ''} aria-pressed={!!F[a.id]} onClick={() => tap(a)}>
                <Art s={{ id: a.id, title: a.name, art: pic(a) }} fluid r={99} px={240}>
                  <i>
                    <Icon n="heart_fill" />
                  </i>
                </Art>
                <span>{a.name}</span>
              </button>
            ))}
          </div>
          {q.trim() && R.done && !show.length && <p class="gf">Nobody by that name is in the library.</p>}
          {!q.trim() && show.length < 400 && (
            <button class="btn wide" style="margin-top:24px" onClick={() => more(show.length + 60)}>
              Show more
            </button>
          )}
        </>
      )}
    </main>
  );
}
