/* One playlist made by several people (shared/both.js). Whoever starts it says where they lived and which songs were theirs. The others do the
   same on their own devices, through a link, and nobody sees what anybody else chose until the list is made. */
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Empty, Face, share, Skeleton, Spin, Top, useLoad } from '../ui/kit.jsx';
import { Ear, forgetEar } from './ear.jsx';
import { Lived, bornOf, legsOf } from './life.jsx';
import { listItem, sendTo } from './friends.jsx';
import * as F from '../core/friends.js';
import { MADE, create, readRoom, roomUrl, roundOf, takePart } from '../core/rooms.js';
import { plural, rooms, saved, toast } from '../core/store.js';
import { myName } from '../core/party.js';
import { go } from '../core/router.js';

/* The listener's own life, for this list and the next one; and who this device is in which list, which only it knows. */
const mine = saved('mine', { born: 0, legs: [] });
const inside = saved('inside', {});
const names = L => (L.length < 3 ? L.join(' and ') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
const secret = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => (x % 36).toString(36)).join('');

/* Without `id` a new one is started, with it somebody joins. `step` is 'ear' while the songs are gone through. */
export function Both({ id = '', step }) {
  const { d: list, e } = useLoad(() => (id ? readRoom(id) : Promise.resolve(null)), [id]),
    d = mine.value,
    set = x => (mine.value = { ...mine.value, ...x }),
    [busy, setBusy] = useState(false),
    here = id ? '/both/' + id : '/both',
    others = list?.with?.map(p => p.name) || [],
    ready = myName.value.trim() && d.legs.length > 0;
  useEffect(() => {
    if (list && list.state !== 'gather') go('/p/' + id, { replace: true });
    if (step && !ready) go(here, { replace: true });
  }, [list, step]);
  if (id && e)
    return (
      <main class="page narrow">
        <Top backTo="/playlists" />
        <Empty icon="playlists" title="This playlist is not open">
          {e.message}
        </Empty>
      </main>
    );
  if (id && !list)
    return (
      <main class="page narrow">
        <Top backTo="/playlists" />
        <Skeleton n={4} />
      </main>
    );
  async function done(ear) {
    if (!ear?.yes.length) return toast('Say yes to at least one song');
    setBusy(true);
    const me = inside.value[id] || secret(),
      b = { me, name: myName.value.trim(), born: bornOf(d), legs: legsOf(d), ear };
    try {
      const to = id || (await create({ kind: 'both', ...b })).id;
      if (id) await takePart(id, b);
      inside.value = { ...inside.value, [to]: me };
      forgetEar();
      go('/p/' + to, { replace: true });
    } catch (x) {
      toast(x.message);
      setBusy(false);
    }
  }
  if (step && ready)
    return (
      <Ear
        life={{ who: '', born: bornOf(d), legs: legsOf(d) }}
        from={here}
        busy={busy}
        end="Done"
        ask={id && (b => roundOf(id, { ...b, me: inside.value[id] || '' }))}
        done={done}
      />
    );
  return (
    <main class="page narrow">
      <Top backTo="/playlists" />
      <h1 class="big">
        {id
          ? `${names(others)} ${others.length > 1 ? 'want' : 'wants'} to make a playlist with you`
          : 'Make one together'}
      </h1>
      <p class="lead" style="margin:6px 0 18px">
        Each of you says which songs were yours, on a phone of your own. One list is made of that: what you have in
        common, your years side by side, and a few songs nobody thought of.
      </p>
      <Lived d={d} set={set}>
        <label class="li">
          <span class="t">Your name</span>
          <input
            class="inl grow"
            placeholder="As your friends call you"
            autocomplete="given-name"
            value={myName.value}
            maxLength={24}
            onInput={e => (myName.value = e.currentTarget.value)}
          />
        </label>
      </Lived>
      <button
        class="btn prime wide"
        style="margin-top:24px"
        disabled={!ready}
        onClick={() => {
          set({ born: bornOf(d) });
          go(here + '/ear');
        }}
      >
        Next: which songs were yours
      </button>
      <p class="gf">
        In the finished list a line under each of your songs says that it was yours, with the place and the year. The
        others do not see when you were born.
      </p>
    </main>
  );
}

/* Until the list is made: who is in, and what they have in common so far. */
export function Gather({ d, L }) {
  const me = inside.value[d.id],
    n = d.with.length,
    [busy, setBusy] = useState(false),
    out = !me && d.may !== MADE;
  useEffect(() => {
    if (out) go('/both/' + d.id, { replace: true });
  }, [out]);
  if (out)
    return (
      <main class="page narrow">
        <Skeleton n={4} />
      </main>
    );
  const mineIs = me && d.with.findIndex(p => p.name === myName.value.trim()),
    make = async () => {
      setBusy(true);
      if (!(await L.together())) setBusy(false);
    },
    send = () => share(roomUrl(d.id), d.title);
  return (
    <main class="page narrow">
      <Top backTo="/playlists" />
      <h1 class="big">
        {n < 2 ? 'Now the others' : d.same ? `${plural(d.same, 'song')} in common` : 'Is everybody in?'}
      </h1>
      <p class="lead" style="margin:6px 0 18px">
        {n < 2
          ? 'Send them the link. They go through the songs of their own years, and some of yours are among them.'
          : d.same
            ? `${n > 2 ? 'More than one of you' : 'You both'} chose ${d.same === 1 ? 'it' : 'them'}. The list will say which.`
            : 'No song was chosen twice. The list begins with your years, side by side.'}
      </p>
      <div class="group">
        {d.with.map((p, i) => (
          <div key={i} class="li" style="--ind:66px">
            <Face n={p.name} size={38} />
            <span class="grow">
              <span class="t" style="display:block">
                {p.name}
              </span>
              <span class="cap" style="display:block">
                {plural(p.n, 'song')}
              </span>
            </span>
            {i === mineIs ? (
              <a href={'/both/' + d.id} style="color:var(--accent)">
                Change
              </a>
            ) : (
              <Icon n="check" style="width:18px;height:18px;color:var(--accent)" />
            )}
          </div>
        ))}
        {n < 2 && (
          <div class="li" style="--ind:66px">
            <span class="face add" style="--s:38px">
              <Icon n="plus" style="width:15px;height:15px" />
            </span>
            <span class="grow cap">Somebody you know</span>
          </div>
        )}
      </div>
      {n > 1 && (
        <button class="btn prime wide" style="margin-top:22px" disabled={busy} onClick={make}>
          {busy ? <Spin /> : <Icon n="sparkles" />}
          Make the playlist
        </button>
      )}
      <button
        class={'btn wide' + (n < 2 ? ' prime' : '')}
        style={{ marginTop: n < 2 ? '22px' : '10px' }}
        onClick={send}
      >
        <Icon n="share" />
        {n < 2 ? 'Send the link' : 'Invite somebody else'}
      </button>
      {F.friends.value.length > 0 && (
        <button
          class="btn wide"
          style="margin-top:10px"
          onClick={() => sendTo(listItem(rooms.value.find(r => r.id === d.id) || d))}
        >
          <Icon n="comment" />
          Send to a friend
        </button>
      )}
      <p class="gf">Nobody sees what the others chose until the list is made. Whoever has the link can take part.</p>
    </main>
  );
}
