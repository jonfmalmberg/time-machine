/* What people put into the lists they make of their own country's music: the songs a country keeps, whatever the charts said. */
import { useMemo } from 'preact/hooks';
import { core, country, inPlace, keptIn, favourites } from '../core/data.js';
import { Empty, Flag, Sec, Skeleton, SongList, SongRow, Top, Art, useLoad, share } from '../ui/kit.jsx';
import { PlayPair } from '../ui/ways.jsx';
import { Icon } from '../ui/icons.jsx';

const from = iso => `music from ${inPlace(iso)}`;
const ctxOf = iso => ({ kind: 'loved', iso, title: `Loved in ${inPlace(iso)}`, href: '/loved/' + iso });
const line = s => [s.artist, s.year].filter(Boolean).join(' · ');

/* On a country's page: the first ten, and the way to the rest. */
export function LovedHere({ iso }) {
  const { d } = useLoad(() => keptIn(iso), [iso]);
  return d ? (
    <Sec title={`Loved in ${inPlace(iso)}`} href={'/loved/' + iso} more="All">
      <p class="cap" style="margin:-4px 2px 10px">
        The songs that stand most often in the lists people make of {from(iso)}.
      </p>
      <SongList songs={d.s.slice(0, 10)} cols ranked ctx={ctxOf(iso)} sub={line} />
    </Sec>
  ) : null;
}

export function LovedView({ iso }) {
  return iso ? <OfOne iso={iso} /> : <OfAll />;
}

function OfOne({ iso }) {
  const c = country(iso),
    { d, on } = useLoad(() => c && keptIn(iso), [iso]);
  if (!c || (!on && !d))
    return (
      <main class="page">
        <Top backTo="/loved" />
        <Empty icon="heart" title="Nothing to show here">
          Too few lists of its music have been found.
        </Empty>
      </main>
    );
  return (
    <main class="page">
      <Top backTo="/loved" small={`Loved in ${c.name}`}>
        <button class="ib fill sm" aria-label="Share" onClick={() => share(location.href, `Loved in ${inPlace(iso)}`)}>
          <Icon n="share" />
        </button>
        <a class="ib fill sm" aria-label={'The page of ' + inPlace(iso)} href={'/place/' + iso}>
          <Icon n="globe" />
        </a>
      </Top>
      <div class="phead">
        <h1 class="big">
          <Flag iso={iso} /> Loved in {inPlace(iso)}
        </h1>
        <p class="sub">
          {d ? `The songs that stand most often in the lists people make of ${from(iso)}. ${d.n} were read.` : ' '}
        </p>
      </div>
      {d ? (
        <>
          <PlayPair songs={d.s} ctx={ctxOf(iso)} />
          <div style="height:14px" />
          <SongList songs={d.s} cols ranked ctx={ctxOf(iso)} sub={s => `${line(s)} · ${s.in} lists`} />
        </>
      ) : (
        <Skeleton n={10} />
      )}
    </main>
  );
}
const CTX = { kind: 'loved', title: 'Loved at home', href: '/loved' };
function OfAll() {
  const { d } = useLoad(favourites, []),
    regions = core.value.regions,
    /* by region and name, and played in that order too */
    L = useMemo(() => {
      const at = Object.keys(regions);
      return (d || [])
        .filter(s => country(s.of))
        .sort(
          (a, b) =>
            at.indexOf(country(a.of).region) - at.indexOf(country(b.of).region) ||
            country(a.of).name.localeCompare(country(b.of).name),
        );
    }, [d]),
    by = Object.keys(regions)
      .map(r => [r, L.map((s, i) => [s, i]).filter(([s]) => country(s.of).region === r)])
      .filter(x => x[1].length);
  return (
    <main class="page">
      <Top backTo="/" small="Loved at home">
        <button class="ib fill sm" aria-label="Share" onClick={() => share(location.href, 'Loved at home')}>
          <Icon n="share" />
        </button>
      </Top>
      <div class="phead">
        <h1 class="big">Loved at home</h1>
        <p class="sub">
          One song from every country: the one its people put in their own lists most.
          {d ? ` ${L.length} countries.` : ''}
        </p>
      </div>
      {d ? (
        <>
          <PlayPair songs={L} ctx={CTX} />
          {by.map(([r, R]) => (
            <Sec key={r} title={regions[r]}>
              <div class="songs cols">
                {R.map(([s, i]) => (
                  <SongRow
                    key={s.id}
                    s={s}
                    list={L}
                    i={i}
                    ctx={CTX}
                    sub={
                      <>
                        <Flag iso={s.of} /> {country(s.of).name} · {s.artist}
                      </>
                    }
                    end={
                      core.value.loved?.[s.of] ? (
                        <a
                          class="ib sm"
                          href={'/loved/' + s.of}
                          aria-label={`More that is loved in ${inPlace(s.of)}`}
                          onClick={e => e.stopPropagation()}
                        >
                          <Icon n="chev" />
                        </a>
                      ) : null
                    }
                  />
                ))}
              </div>
            </Sec>
          ))}
        </>
      ) : (
        <Skeleton n={12} />
      )}
    </main>
  );
}

/* On the start page: some countries with the song each of them keeps, others every day. */
export function LovedRail({ rot }) {
  const { d } = useLoad(favourites, []),
    L = useMemo(() => rot((d || []).filter(s => s.art && core.value.loved?.[s.of] >= 20)).slice(0, 16), [d]);
  return (
    <div class="rail" style={{ '--w': '148px' }}>
      {L.map(s => (
        <a key={s.of} class="tile" href={'/loved/' + s.of}>
          <Art s={s} fluid r={16} px={440} />
          <div class="t trunc">
            <Flag iso={s.of} /> {country(s.of).name}
          </div>
          <div class="c trunc">{s.title}</div>
        </a>
      ))}
    </div>
  );
}
