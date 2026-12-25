/* The first round by ear (shared/ear.js): before a playlist for a life is made, a few songs from each stage of it. One tap plays a song,
   another says whether it was theirs. The playlist grows from those. Nothing has to be answered.
   Whoever has opened their listening history here (views/years.jsx) finds the songs they really played in the years it covers. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Art, Eq, Skeleton, Spin, Top, useLoad } from '../ui/kit.jsx';
import * as P from '../core/player.js';
import { keep, lib, library, place, tick } from '../core/data.js';
import { played, years } from '../core/past.js';
import { byEar, readRoom } from '../core/rooms.js';
import { at, go } from '../core/router.js';
import { saved, toast } from '../core/store.js';
import { track } from '../core/track.js';
import { song } from '../../shared/model.js';

const EACH = 8; // songs of a stage, as in shared/ear.js, which would bring the whole playlist engine along
/* What was said so far stays on the device until the playlist is made, so that leaving the page loses nothing. */
const said = saved('ear', { of: '', at: 0, v: {}, more: {} });
const post = async body => {
  const r = await fetch('/api/ear', { method: 'POST', body: JSON.stringify(body) }),
    j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'That did not work. Try again.');
  return j;
};
const asked = L => L.map(x => ({ id: x.s[0], y: x.y, s: keep(song(x.s)) }));
/* The stages as the site knows them. Where the listener's own history has enough songs, those stand there instead. */
async function begin(life, ask = post) {
  const { stages } = await ask({ born: life.born, legs: life.legs }),
    S = stages.map(c => ({ ...c, songs: asked(c.songs) }));
  if (life.who.trim() || !years.value.length) return S;
  await library(true);
  for (const c of S) {
    const by = new Map(),
      P = played(c.from, c.to)
        .filter(x => lib.value.at.has(x.id))
        .map(x => ({ ...x, s: lib.value.row(lib.value.at.get(x.id)) }))
        .filter(x => {
          const n = by.get(x.s.artist) || 0;
          by.set(x.s.artist, n + 1);
          return n < 2;
        });
    if (P.length > 4) Object.assign(c, { own: true, songs: P.slice(0, EACH) });
  }
  return S;
}
/* `life`: {who, born, legs: [{place, city, from, to}]}; `done(ear)` makes the playlist from {yes, no}, each [[song, year]]. In a list that
   several people make `ask` brings the stages, and `end` is what the last button says. */
export function Ear({ life, done, busy, from = '/life', ask, end }) {
  const of = JSON.stringify([life.born, life.legs]),
    [S, setS] = useState(null), // the stages, each with its songs
    [wait, setWait] = useState(false),
    top = useRef(),
    a = said.value.of === of ? said.value : { of, at: 0, v: {}, more: {} },
    set = x => (said.value = { ...a, ...x }),
    who = life.who.trim(),
    whose = who ? (who.length > 14 ? 'theirs' : `${who}'s`) : 'yours'; // "my grandmother Rosa" is said once
  useEffect(() => {
    let on = true;
    begin(life, ask || undefined)
      .then(L => on && setS(L))
      .catch(e => on && (toast(e.message), setS([])));
    return () => {
      on = false;
    };
  }, [of]);
  useEffect(() => {
    if (S && !S.length) done(null); // there is nothing to ask about
  }, [S]);
  if (!S || !S.length)
    return (
      <main class="page narrow">
        <Top backTo={from} />
        <Skeleton n={8} />
      </main>
    );
  void tick.value; // pictures of the listener's own songs arrive a little later
  const i = Math.min(a.at, S.length - 1),
    c = S[i],
    of1 = c => [...c.songs, ...asked(a.more[c.id] || [])],
    rows = of1(c),
    all = S.flatMap(of1),
    says = x => a.v[x.id] ?? (x.n ? 1 : 0), // what somebody played most was theirs, unless they say otherwise
    L = rows.map(x => x.s),
    mine = rows.filter(x => says(x) > 0),
    count = all.filter(x => says(x) > 0).length,
    mark = (x, v) => set({ v: { ...a.v, [x.id]: says(x) === v ? 0 : v } }),
    step = k => {
      set({ at: k });
      P.stop();
      top.current?.scrollIntoView({ block: 'start' });
    };
  /* {yes, no} out of what was said, each song with the year it was heard */
  const told = () => {
    const of = k => all.filter(x => says(x) === k).map(x => [x.id, x.y]);
    return { yes: of(1), no: of(-1) };
  };
  const finish = () => {
    const e = told();
    P.clear();
    track('ear', { yes: e.yes.length, no: e.no.length });
    done(e);
  };
  async function deeper() {
    setWait(true);
    try {
      const j = await post({ born: life.born, legs: life.legs, stage: c.id, ...told(), seen: all.map(x => x.id) });
      if (!j.songs.length) toast('That is all there is from these years');
      set({ more: { ...a.more, [c.id]: [...(a.more[c.id] || []), ...j.songs] } });
    } catch (e) {
      toast(e.message);
    }
    setWait(false);
  }
  const last = i === S.length - 1,
    age = life.born && c.from - life.born >= 0 ? [c.from - life.born, c.to - life.born] : null;
  return (
    <main class="page narrow ear" ref={top}>
      <Top onBack={() => (i ? step(i - 1) : go(from, { replace: true }))}>
        {!last && (count > 0 || !end) && (
          <button class="btn small" disabled={busy} onClick={finish}>
            {end || (count ? 'Make it now' : 'Skip this')}
          </button>
        )}
      </Top>
      <div class="ear-at" role="img" aria-label={`${i + 1} of ${S.length}`}>
        {S.map((x, k) => (
          <i key={x.id} class={k <= i ? 'on' : ''} />
        ))}
      </div>
      <h1 class="big">
        {c.city || place(c.place)}, {c.from} to {c.to}
      </h1>
      <p class="lead" style="margin:6px 0 16px">
        {who
          ? `${who[0].toUpperCase()}${who.slice(1)} was ${age ? `${age[0]} to ${age[1]}` : 'there'}. Which of these were ${whose}?`
          : `You were ${age ? `${age[0]} to ${age[1]}` : 'there'}. ${c.own ? 'These you played most.' : 'Which of these were yours?'}`}
      </p>
      <div class="group ears">
        {rows.map((x, k) => (
          <Row key={x.id} s={x.s} n={x.n} v={says(x)} play={() => P.play(L, k, ctx())} mark={v => mark(x, v)} />
        ))}
      </div>
      {mine.length > 0 && (
        <button class="btn wide" style="margin-top:12px" disabled={wait} onClick={deeper}>
          {wait ? <Spin /> : <Icon n="plus" />}
          More like {mine.length > 1 ? 'those' : 'that one'}
        </button>
      )}
      <p class="gf">
        {c.own
          ? 'Take the heart from a song that was not really yours. The others are in the list, with what goes with them.'
          : `Known is not enough: a heart is for a song that was really ${whose}. A no helps as much. What you leave open counts for nothing.`}
      </p>
      <div class="ear-foot">
        <button class="btn prime wide" disabled={busy} onClick={() => (last ? finish() : step(i + 1))}>
          {busy ? <Spin /> : last && !end && <Icon n="sparkles" />}
          {last ? end || 'Make the playlist' : `Next: ${S[i + 1].city || place(S[i + 1].place)}, ${S[i + 1].from}`}
        </button>
      </div>
    </main>
  );
}
const ctx = () => ({ kind: 'ear', title: 'Which were yours?', href: at.value.path, quick: true });
/* The same for a playlist that was made from a few written words: its agent has read the years and the places out of them, and the list is made
   again in its place. */
export function EarOf({ id }) {
  const { d, e } = useLoad(() => readRoom(id), [id]),
    [busy, setBusy] = useState(false),
    b = d?.brief;
  useEffect(() => {
    if (e || (d && !b?.legs?.length)) go('/p/' + id, { replace: true });
  }, [d, e]);
  if (!b?.legs?.length)
    return (
      <main class="page narrow">
        <Skeleton n={8} />
      </main>
    );
  return (
    <Ear
      life={{ who: d.for || '', born: b.born, legs: b.legs }}
      from={'/p/' + id}
      busy={busy}
      done={async ear => {
        if (!ear?.yes.length && !ear?.no.length) return go('/p/' + id, { replace: true });
        setBusy(true);
        try {
          await byEar(id, ear);
          forgetEar();
          go('/p/' + id, { replace: true });
        } catch (x) {
          toast(x.message);
          setBusy(false);
        }
      }}
    />
  );
}
export const forgetEar = () => (said.value = { of: '', at: 0, v: {}, more: {} });
/* What somebody said of the songs of their own years holds for the next list with somebody else, too: only the place on the way is reset. */
export const restEar = () => (said.value = { ...said.value, at: 0 });
function Row({ s, n, v, play, mark }) {
  const now = P.now.value?.id === s.id,
    on = now && P.playing.value,
    tap = () => (now ? P.toggle() : play());
  return (
    <div class={`jr${v < 0 ? ' no' : ''}${now ? ' now' : ''}`}>
      <button class="jart" aria-label={`${on ? 'Pause' : 'Play'} ${s.title}`} onClick={tap}>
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
      <button class="jt" onClick={tap}>
        <span class="tt trunc">{s.title}</span>
        <span class="ar">
          <span class="trunc">{s.artist}</span>
          {n ? (
            <span class="num"> · {n.toLocaleString('en')}×</span>
          ) : (
            s.year > 0 && <span class="num"> · {s.year}</span>
          )}
        </span>
      </button>
      <span class="jv">
        <button
          class={'v no' + (v < 0 ? ' on' : '')}
          aria-label={`Not mine: ${s.title}`}
          aria-pressed={v < 0}
          onClick={() => mark(-1)}
        >
          <Icon n="x" />
        </button>
        <button
          class={'v yes' + (v > 0 ? ' on' : '')}
          aria-label={`Mine: ${s.title}`}
          aria-pressed={v > 0}
          onClick={() => mark(1)}
        >
          <Icon n={v > 0 ? 'heart_fill' : 'heart'} />
        </button>
      </span>
    </div>
  );
}
