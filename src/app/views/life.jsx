/* A life in songs: the places someone lived, laid along one line of years. Add places in order, drag the joins. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Top, Flag, Li, Seg, Sheet, openSheet, useLoad } from '../ui/kit.jsx';
import { Dial } from '../ui/dial.jsx';
import { Ear, forgetEar } from './ear.jsx';
import { SearchField } from './search.jsx';
import { core, country, place, load } from '../core/data.js';
import { spanOf, years } from '../core/past.js';
import { flag, fold, NOW } from '../../shared/model.js';
import { saved, taste, toast, born as myBorn } from '../core/store.js';
import { create } from '../core/rooms.js';
import { go } from '../core/router.js';
const draft = saved('life', { who: '', born: 0, legs: [], n: 40 });
const HUE = ['#f59a1b', '#4d8fe0', '#3bb273', '#c65fd6', '#e0605a', '#22a6a1', '#d7a31a', '#8a78e6'];
export const bornOf = d => d.born || myBorn.value || 1985;
export const legsOf = d => d.legs.map(l => ({ place: l.iso, city: l.city || '', from: l.from, to: l.to }));
/* When somebody was born and where they lived, with which every list for a life begins. `d`: {born, legs}, changed through `set`; what is
   given inside stands above the year. */
export function Lived({ d, set, children }) {
  const born = bornOf(d);
  const add = p => {
    const L = d.legs.map(l => ({ ...l })),
      last = L[L.length - 1];
    let from = last ? last.to : born,
      to = Math.min(NOW, from + 10);
    if (last && last.to >= NOW - 1) {
      const mid = Math.round((last.from + NOW) / 2);
      last.to = mid;
      from = mid;
      to = NOW;
    } else if (!last) to = Math.min(NOW, born + 32);
    L.push({ ...p, from, to });
    set({ legs: L, born });
  };
  const setLeg = (i, x) => {
    const L = d.legs.map(l => ({ ...l }));
    Object.assign(L[i], x);
    set({ legs: L });
  };
  return (
    <>
      <div class="group">
        {children}
        <button
          class="li"
          onClick={() =>
            openSheet(({ close }) => (
              <YearSheet
                title="Born in"
                value={born}
                from={1915}
                to={2020}
                on={y => {
                  const L = d.legs.map(l => ({ ...l }));
                  if (L.length && L[0].from === born) L[0].from = Math.min(y, L[0].to);
                  set({ born: y, legs: L });
                }}
                close={close}
              />
            ))
          }
        >
          <span class="t grow">Born in</span>
          <span class="v" style="color:var(--accent);font-weight:600">
            {born}
          </span>
        </button>
      </div>
      <div class="gh">Places</div>
      {d.legs.length > 0 && <Line legs={d.legs} born={born} onChange={L => set({ legs: L })} />}
      <div class="group">
        {d.legs.map((l, i) => (
          <div key={i} class="li">
            <i class="ldot" style={{ background: HUE[i % HUE.length] }} />
            <span class="grow">
              <span class="t" style="display:block">
                <Flag iso={l.iso} /> {l.city || place(l.iso)}
              </span>
              <span class="cap" style="display:block">
                {l.city ? place(l.iso) + ' · ' : ''}age {Math.max(0, l.from - born)} to {l.to - born}
              </span>
            </span>
            <button
              class="chip num"
              onClick={() =>
                openSheet(({ close }) => <SpanSheet leg={l} born={born} on={x => setLeg(i, x)} close={close} />)
              }
            >
              {l.from} to {l.to >= NOW ? 'now' : l.to}
            </button>
            <button
              class="ib sm"
              aria-label={'Remove ' + (l.city || place(l.iso))}
              onClick={() => set({ legs: d.legs.filter((_, k) => k !== i) })}
            >
              <Icon n="x" style="width:12px;height:12px" />
            </button>
          </div>
        ))}
        <button
          class="li"
          onClick={() => openSheet(({ close }) => <PlaceSheet on={add} near={d.legs.map(l => l.iso)} close={close} />)}
        >
          <span class="ico" style={{ '--tint': '#f59a1b' }}>
            <Icon n="plus" />
          </span>
          <span class="t" style="color:var(--accent)">
            {d.legs.length ? 'Add the next place' : 'Add the first place'}
          </span>
        </button>
      </div>
    </>
  );
}
export function Life({ step }) {
  const d = draft.value,
    set = x => {
      draft.value = { ...draft.value, ...x };
    },
    born = bornOf(d),
    mine = taste(),
    [busy, setBusy] = useState(false);
  async function make(ear) {
    setBusy(true);
    const legs = legsOf(d),
      who = d.who.trim();
    try {
      const r = await create({
        kind: 'life',
        for: who,
        text: `A life in songs${who ? ' for ' + who : ''}. Born ${born}. ${d.legs.map(l => `${l.city ? l.city + ', ' : ''}${place(l.iso)} from ${l.from} to ${l.to}`).join('; ')}.`,
        given: {
          born,
          legs,
          length: d.n,
          mix: 'both',
          ...(who ? { for: who } : mine.enough ? { likes: { artists: mine.artists, genres: [] } } : {}),
          ...(ear ? { ear } : {}),
        },
      });
      forgetEar();
      go('/p/' + r.id, { replace: true });
    } catch (e) {
      toast(e.message);
      setBusy(false);
    }
  }
  if (step === 'ear' && d.legs.length)
    return <Ear life={{ who: d.who, born, legs: legsOf(d) }} done={make} busy={busy} />;
  return (
    <main class="page narrow">
      <Top backTo="/playlists" />
      <h1 class="big">A life in songs</h1>
      <p class="lead" style="margin:6px 0 18px">
        Where they lived, and when. The list follows it in order.
      </p>
      <Lived d={d} set={set}>
        <label class="li">
          <span class="t">Whose life</span>
          <input
            class="inl grow"
            placeholder="Mine"
            value={d.who}
            maxLength={60}
            onInput={e => set({ who: e.currentTarget.value })}
          />
        </label>
      </Lived>
      <div class="gh">Length</div>
      <Seg
        label="Length"
        value={String(d.n)}
        onChange={v => set({ n: +v })}
        options={[
          ['25', '25 songs'],
          ['40', '40'],
          ['60', '60'],
          ['80', '80'],
        ]}
      />
      <button
        class="btn prime wide"
        style="margin-top:24px"
        disabled={!d.legs.length || busy}
        onClick={() => {
          set({ born });
          go('/life/ear');
        }}
      >
        Next: which songs were {d.who.trim() ? `${d.who.trim()}'s` : 'yours'}
      </button>
      <p class="gf">
        A few songs from each stage, known to everybody who was there. The list grows from the ones that were really{' '}
        {d.who.trim() ? 'theirs' : 'yours'}.
      </p>
      {!d.who.trim() && (
        <div class="group" style="margin-top:22px">
          <Li
            icon="clock"
            tint="#c2702a"
            title="What you played"
            sub={
              years.value.length
                ? `${spanOf()}. Your own songs stand in those years`
                : 'With the file from Spotify or Apple Music your own songs stand in those years'
            }
            href="/you/years"
          />
          <Li
            icon="mic"
            tint="#b0447d"
            title="Your artists"
            sub={mine.by ? 'The list leans on them' : 'Choose the ones you like, and the list leans on them'}
            value={mine.by || ''}
            href={mine.by ? '/you/artists' : '/you/artists/choose'}
          />
        </div>
      )}
    </main>
  );
}
/* The line of years. Each join between two places can be dragged. */
function Line({ legs, born, onChange }) {
  const r = useRef(),
    a = Math.min(born, legs[0].from),
    z = Math.max(NOW - 0, ...legs.map(l => l.to)),
    pc = y => ((y - a) / Math.max(1, z - a)) * 100,
    [hold, setHold] = useState(null);
  const at = e => {
    const b = r.current.getBoundingClientRect();
    return Math.round(a + ((e.clientX - b.left) / b.width) * (z - a));
  };
  const move = (i, side) => ({
    onPointerDown: e => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setHold([i, side]);
    },
    onPointerMove: e => {
      if (!hold) return;
      const L = legs.map(l => ({ ...l })),
        y = at(e);
      if (side === 'to') {
        const nx = L[i + 1],
          join = nx && nx.from === L[i].to,
          v = Math.max(L[i].from + 1, Math.min(nx ? nx.to - 1 : NOW, y));
        L[i].to = v;
        if (nx && (join || nx.from < v)) nx.from = v;
      } else L[i].from = Math.max(a, Math.min(L[i].to - 1, y));
      if (L[i][side] !== legs[i][side]) onChange(L);
    },
    onPointerUp: () => setHold(null),
    onPointerCancel: () => setHold(null),
  });
  return (
    <div class="lline">
      <div class="lbar" ref={r}>
        {legs.map((l, i) => (
          <span
            key={i}
            class="lseg"
            style={{
              left: pc(l.from) + '%',
              width: `calc(${pc(l.to) - pc(l.from)}% - 2px)`,
              background: HUE[i % HUE.length],
            }}
          >
            {pc(l.to) - pc(l.from) > 11 && <b>{flag(l.iso)}</b>}
          </span>
        ))}
        {legs.map((l, i) => (
          <button
            key={'h' + i}
            class={'lh' + (hold?.[0] === i ? ' on' : '')}
            style={{ left: pc(l.to) + '%' }}
            aria-label={`${place(l.iso)} until ${l.to}`}
            {...move(i, 'to')}
          >
            <i />
            {hold?.[0] === i && <em class="num">{l.to}</em>}
          </button>
        ))}
      </div>
      <div class="lyr num">
        <span>{a}</span>
        <span>{Math.round((a + z) / 2)}</span>
        <span>{z}</span>
      </div>
    </div>
  );
}
export function YearSheet({ title, value, from, to, on, close }) {
  const [y, set] = useState(value);
  return (
    <Sheet title={title} onClose={close}>
      {shut => (
        <>
          <div class="num" style="text-align:center;font:700 58px/1 var(--round);letter-spacing:-.03em">
            {y}
          </div>
          <Dial value={y} onChange={set} from={from} to={to} />
          <button
            class="btn prime wide"
            style="margin-top:12px"
            onClick={() => {
              on(y);
              shut();
            }}
          >
            Done
          </button>
        </>
      )}
    </Sheet>
  );
}
function SpanSheet({ leg, born, on, close }) {
  const [k, set] = useState('from'),
    [v, setV] = useState({ from: leg.from, to: leg.to });
  return (
    <Sheet title={leg.city || place(leg.iso)} onClose={close}>
      {shut => (
        <>
          <Seg
            label="Which year"
            value={k}
            onChange={set}
            options={[
              ['from', `From ${v.from}`],
              ['to', `To ${v.to >= NOW ? 'now' : v.to}`],
            ]}
          />
          <div class="num" style="text-align:center;font:700 58px/1 var(--round);letter-spacing:-.03em;margin-top:18px">
            {v[k]}
          </div>
          <p class="cap" style="text-align:center">
            age {Math.max(0, v[k] - born)}
          </p>
          <Dial
            key={k}
            value={v[k]}
            onChange={y =>
              setV(o => (k === 'from' ? { from: y, to: Math.max(y, o.to) } : { to: y, from: Math.min(y, o.from) }))
            }
            from={1900}
            to={NOW}
          />
          <button
            class="btn prime wide"
            style="margin-top:12px"
            onClick={() => {
              on(v);
              shut();
            }}
          >
            Done
          </button>
        </>
      )}
    </Sheet>
  );
}
/* Any city on the map, by any name it has had; a town that is not on the map keeps its name and takes the country's songs. */
export function PlaceSheet({ on, near: was = [], close }) {
  const [q, set] = useState(''),
    f = fold(q),
    c = core.value,
    { d: towns } = useLoad(() => load('towns.json'), []);
  const L = useMemo(() => {
      if (!f)
        return c.countries
          .filter(r => r[5] > 300)
          .sort((a, b) => (a[1] < b[1] ? -1 : 1))
          .map(r => ({ iso: r[0], n: r[1] }));
      const A = c.countries.filter(r => (' ' + fold(r[1])).includes(' ' + f)).map(r => ({ iso: r[0], n: r[1] })),
        B = [];
      for (const t of towns || []) {
        const was = !fold(t[0]).startsWith(f) && t[4]?.find(n => fold(n).startsWith(f));
        if ((was || fold(t[0]).startsWith(f)) && country(t[1])) B.push({ iso: t[1], city: t[0], n: t[0], was });
        if (B.length > 14) break;
      }
      return [...A, ...B].slice(0, 30);
    }, [f, towns]),
    last = [...was],
    near =
      !L.length && f && towns
        ? [
            ...new Set([
              ...last.reverse(),
              ...c.countries
                .filter(r => r[5] > 900)
                .sort((a, b) => b[5] - a[5])
                .map(r => r[0]),
            ]),
          ].slice(0, 40)
        : null;
  return (
    <Sheet
      title="Where"
      onClose={close}
      head={<SearchField value={q} onInput={set} placeholder="City or country" auto />}
    >
      {shut => {
        const pick = r => {
          on({ iso: r.iso, city: r.city || '' });
          shut();
        };
        return (
          <>
            {near ? (
              <>
                <p class="gf" style="margin:14px 4px 8px">
                  {q.trim()} is not on the map. Which country is it in?
                </p>
                <div class="group">
                  {near.map(i => (
                    <button key={i} class="li" onClick={() => pick({ iso: i, city: q.trim().slice(0, 60) })}>
                      <span class="t">
                        <Flag iso={i} /> {place(i)}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div class="group" style="margin-top:12px">
                {L.map(r => (
                  <button key={r.iso + r.n} class="li" onClick={() => pick(r)}>
                    <span class="grow">
                      <span class="t">
                        <Flag iso={r.iso} /> {r.n}
                      </span>
                      {r.city && (
                        <span class="cap" style="display:block">
                          {place(r.iso)}
                          {r.was ? `, once ${r.was}` : ''}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        );
      }}
    </Sheet>
  );
}
