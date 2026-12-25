/* A place in a year: what was made there, and what was on its charts. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { country, decade, genre, heat, inPlace, core, around, group, sungOf } from '../core/data.js';
import { made, charted, decadeOf, flag, NOW } from '../../shared/model.js';
import { Top, Seg, SongList, Skeleton, Empty, Flag, Sec, GenreChip, useLoad, share, Lazy } from '../ui/kit.jsx';
import { Dial } from '../ui/dial.jsx';
import { PlayPair } from '../ui/ways.jsx';
import { Icon } from '../ui/icons.jsx';
import { year, fmtYear } from '../core/store.js';
import { go } from '../core/router.js';
import { LovedHere } from './loved.jsx';
import { PeopleOf } from './people.jsx';

export function PlaceBody({ iso, y, setY, sheet }) {
  const c = country(iso),
    d0 = decadeOf(y),
    { d, on } = useLoad(() => decade(iso, d0), [iso, d0]),
    [tab, setTab] = useState('made');
  const M = useMemo(() => made(d, y, { want: 60 }), [d, y]),
    C = useMemo(() => charted(d, y), [d, y]);
  /* a year with no charts of its own borrows its neighbours' */
  const gr = group(iso),
    lend = !!d && !C.length && y >= 1950,
    { d: A0 } = useLoad(() => (lend ? around(iso, y) : []), [iso, y, lend]),
    A = lend && A0 ? A0 : [];
  const T = [
      M.length && ['made', 'Made there'],
      C.length && ['charts', 'On the charts'],
      A.length >= 6 && ['near', 'Heard around it'],
    ].filter(Boolean),
    show = T.some(t => t[0] === tab) ? tab : T[0]?.[0] || 'made',
    L = show === 'made' ? M : show === 'charts' ? C : A;
  const ctx = { kind: 'place', iso, year: y, title: `${c.name}, ${y}`, href: `/place/${iso}/${y}` };
  const G = useMemo(() => {
    const n = new Map();
    for (const s of [...M, ...C.filter(s => s.cc === iso)])
      for (const g of s.genres.slice(0, 2)) n.set(g, (n.get(g) || 0) + 1);
    return [...n]
      .filter(x => genre(x[0]))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(x => x[0]);
  }, [M, C]);
  const near = M.length && M.filter(s => !s.off && s.year === y).length < Math.min(8, M.length),
    beside = M.some(s => s.off),
    unknown = M.some(s => !s.year);
  return (
    <>
      <div class="years">
        <div class="yy">
          <b class="num">{y}</b>
          <span class="cap">{on ? '' : M.length + C.length ? '' : 'Nothing collected yet'}</span>
        </div>
        <Dial value={y} onChange={setY} heat={k => heat(iso, k)} height={84} />
      </div>
      {T.length > 1 ? (
        <div style="margin-bottom:16px;max-width:420px">
          <Seg label="Which songs" value={show} onChange={setTab} options={T} />
        </div>
      ) : null}
      {L.length > 0 && <PlayPair songs={L} ctx={ctx} />}
      <p class="cap" style="margin:14px 2px 8px">
        {L.length === 0 ? (
          ''
        ) : show === 'near' ? (
          <>
            There is no chart on record for {inPlace(iso)} in {y}. This is what crossed borders that year
            {gr.n > 1 ? <>, and what {gr.name} was playing</> : ''}.
          </>
        ) : show === 'charts' ? (
          <>
            What people in {inPlace(iso)} were hearing in {y}
            {C[0]?.weeks ? ', by weeks at number one' : ''}.
          </>
        ) : near ? (
          <>
            Songs by artists from {inPlace(iso)}. {y} has few on record, so{' '}
            {[beside && 'the years on either side', unknown && 'songs without a year, by artists of that time,']
              .filter(Boolean)
              .join(' and ')}{' '}
            are included.
          </>
        ) : (
          <>
            Songs by artists from {inPlace(iso)}, the best known first.
            {unknown && ' Those without a year are by artists who were recording then.'}
          </>
        )}
      </p>
      {(on || (lend && !A0)) && !L.length ? (
        <Skeleton n={7} />
      ) : L.length ? (
        <SongList
          key={show + iso + y}
          songs={L}
          ctx={ctx}
          ranked={show === 'charts'}
          cols={!sheet}
          max={sheet ? 25 : 60}
          sub={
            show === 'near'
              ? s => [s.artist, s.sub].filter(Boolean).join(' · ')
              : show === 'charts'
                ? s =>
                    [s.artist, s.weeks > 1 ? `${s.weeks} weeks at no. 1` : s.peak === 1 ? 'No. 1' : null]
                      .filter(Boolean)
                      .join(' · ')
                : s => [s.artist, !s.year ? 'year not known' : s.year !== y ? s.year : null].filter(Boolean).join(' · ')
          }
        />
      ) : (
        <Empty icon="radio" title={`Quiet in ${y}`}>
          Nothing from {inPlace(iso)} has been collected for this year. The amber bars on the dial show the years that
          have music.
        </Empty>
      )}
      {G.length > 0 && (
        <Sec title={`What ${y} sounded like`} style="margin-top:26px">
          <div class="wrap">
            {G.map(g => (
              <GenreChip key={g} id={g} />
            ))}
          </div>
        </Sec>
      )}
    </>
  );
}

/* Songs about the place, from everywhere and of all years. */
function Sung({ iso }) {
  const { d } = useLoad(() => sungOf(iso), [iso]),
    title = `Songs about ${inPlace(iso)}`;
  return d?.length ? (
    <Sec title={title}>
      <SongList
        songs={d}
        cols
        max={8}
        ctx={{ kind: 'about', iso, title, href: '/place/' + iso }}
        sub={s => [s.artist, s.year, s.town].filter(Boolean).join(' · ')}
      />
    </Sec>
  ) : null;
}
export function PlaceView({ iso, y: y0 }) {
  const c = country(iso),
    first = parseInt(y0, 10),
    y = first || year.value;
  useEffect(() => {
    if (first) year.value = first;
  }, [first]);
  if (!c)
    return (
      <main class="page">
        <Top backTo="/library/places" title="No such place" />
      </main>
    );
  const setY = v => {
    year.value = v;
    go(`/place/${iso}/${v}`, { quiet: true });
  };
  return (
    <main class="page">
      <Top backTo="/globe" small="">
        <button class="ib fill sm" aria-label="Share" onClick={() => share(location.href, `${c.name}, ${y}`)}>
          <Icon n="share" />
        </button>
        <a class="ib fill sm" aria-label="On the globe" href={`/globe?p=${iso}&y=${y}`}>
          <Icon n="globe" />
        </a>
      </Top>
      <div class="phead">
        <h1 class="big">
          <Flag iso={iso} /> {c.name}
        </h1>
        <p class="sub">{core.value.regions[c.region]}</p>
      </div>
      <PlaceBody iso={iso} y={y} setY={setY} />
      {core.value.who?.[iso] > 0 && <Lazy>{() => <PeopleOf iso={iso} />}</Lazy>}
      {core.value.loved?.[iso] > 0 && <Lazy>{() => <LovedHere iso={iso} />}</Lazy>}
      {core.value.sung?.[iso] > 2 && <Lazy>{() => <Sung iso={iso} />}</Lazy>}
      <Sec title="Take it further">
        <div class="stack">
          <a class="btn wide" href={`/new?place=${iso}&year=${y}`}>
            <Icon n="sparkles" />
            Make a playlist from here
          </a>
        </div>
      </Sec>
    </main>
  );
}
