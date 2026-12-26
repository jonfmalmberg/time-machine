/* One song, one artist, one genre. */
import { useMemo, useState } from 'preact/hooks';
import {
  songInfo,
  artistInfo,
  genreInfo,
  makerInfo,
  genre,
  country,
  place,
  inPlace,
  core,
  decade,
} from '../core/data.js';
import { flag, artUrl, decadeOf, WORDS } from '../../shared/model.js';
import {
  Top,
  SongList,
  Skeleton,
  Empty,
  Flag,
  Sec,
  GenreChip,
  useLoad,
  share,
  Art,
  Li,
  Mosaic,
  doors,
  doorsOf,
  whereabouts,
  openMenu,
  SongRow,
  Seg,
  Lazy,
  Sources,
} from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { PlayPair } from '../ui/ways.jsx';
import { Around, Beside, Charted, Times } from '../ui/times.jsx';
import { Sound, Written } from '../ui/mood.jsx';
import { feel, unlike } from '../../shared/flow.js';
import { Follow } from './artists.jsx';
import { plays } from '../core/artists.js';
import { go } from '../core/router.js';
import { create } from '../core/rooms.js';
import { love, loved, fmtYear, service, plural, toast } from '../core/store.js';
import * as P from '../core/player.js';
import { station } from '../core/station.js';

const ord = n =>
  n +
  (n % 10 === 1 && n % 100 !== 11
    ? 'st'
    : n % 10 === 2 && n % 100 !== 12
      ? 'nd'
      : n % 10 === 3 && n % 100 !== 13
        ? 'rd'
        : 'th');
export function SongView({ id }) {
  const { d, on } = useLoad(() => songInfo(id), [id]);
  if (on && !d)
    return (
      <main class="page narrow">
        <Top backTo="/" />
        <Skeleton />
      </main>
    );
  if (!d)
    return (
      <main class="page narrow">
        <Top backTo="/" title="Song not found" />
      </main>
    );
  const s = d.song,
    now = P.now.value?.id === s.id;
  const ctx = { kind: 'song', title: s.title, href: '/song/' + id };
  /* where it was heard: one line per country, its best year first */
  const seen = new Map();
  for (const h of d.in || []) {
    const o = seen.get(h[0]);
    if (!o || (h[3] || 99) < (o[3] || 99)) seen.set(h[0], h);
  }
  const heard = [...seen.values()].sort((a, b) => (a[3] || 99) - (b[3] || 99) || (b[4] || 0) - (a[4] || 0));
  return (
    <main class="page narrow">
      <Top backTo="/">
        <button class="ib fill sm" aria-label="Share" onClick={() => share(location.href, `${s.title} by ${s.artist}`)}>
          <Icon n="share" />
        </button>
      </Top>
      <div style="display:grid;justify-items:center;text-align:center;gap:6px">
        <div class="spic">
          <Art s={s} fluid r={20} px={640} eager />
        </div>
        <h1 class="h1">{s.title}</h1>
        {d.aka && <div class="cap">Also called {d.aka}</div>}
        <div class="sub" style="font-size:19px">
          {s.artist.split(', ').map((a, i) => (
            <span key={i}>
              {i > 0 && ', '}
              {s.aids[i] ? (
                <a href={'/artist/' + s.aids[i]} style="color:var(--accent)">
                  {a}
                </a>
              ) : (
                a
              )}
            </span>
          ))}
        </div>
        <div class="cap">
          {[
            s.year && (
              <a key="y" href={s.cc && s.year >= 1900 ? `/place/${s.cc}/${s.year}` : null}>
                {s.year}
              </a>
            ),
            s.cc && (
              <span key="c">
                <Flag iso={s.cc} /> {place(s.cc)}
              </span>
            ),
          ]
            .filter(Boolean)
            .reduce((a, x, i) => (i ? [...a, ' · ', x] : [x]), [])}
        </div>
      </div>
      <div class="pair" style="margin:20px auto 0">
        <button class="btn prime" onClick={() => (now ? P.toggle() : P.play([s], 0, ctx))}>
          <Icon n={now && P.playing.value ? 'pause' : 'play'} />
          {now && P.playing.value ? 'Pause' : 'Play'}
        </button>
        <button class="btn tint" onClick={() => love(s)}>
          <Icon n={loved.value[s.id] ? 'heart_fill' : 'heart'} />
          {loved.value[s.id] ? 'Loved' : 'Love'}
        </button>
      </div>
      {!s.genres.length && s.tags?.[0] && (
        <div class="wrap" style="justify-content:center;margin-top:18px">
          <span class="chip still">{WORDS[s.tags[0].slice(1)]}</span>
        </div>
      )}
      {s.genres.length > 0 && (
        <div class="wrap" style="justify-content:center;margin-top:18px">
          {s.genres.map(g => (
            <GenreChip key={g} id={g} />
          ))}
        </div>
      )}
      <Sound s={s} w={d.w} />
      {(heard.length > 0 || d.kept) && (
        <>
          <div class="gh">Where people heard it</div>
          <div class="group">
            {d.kept && (
              <Li
                icon="heart"
                href={core.value.loved?.[s.cc] ? '/loved/' + s.cc : '/place/' + s.cc}
                title={`Loved in ${inPlace(s.cc)}`}
                sub={`In ${d.kept[0]} of ${d.kept[1]} lists people made of its music`}
              />
            )}
            {heard.slice(0, 14).map(h => (
              <Li
                key={h[0]}
                href={`/place/${h[0]}/${h[1]}`}
                title={
                  <>
                    <Flag iso={h[0]} /> {place(h[0])}
                  </>
                }
                sub={
                  h[4] > 1
                    ? `${h[4]} weeks at number one in ${h[1]}`
                    : h[3] === 1
                      ? `Number one in ${h[1]}`
                      : h[3]
                        ? `Reached ${ord(h[3])} in ${h[1]}`
                        : h[2]
                          ? `${ord(h[2])} on the year's list, ${h[1]}`
                          : `${h[1]}`
                }
              />
            ))}
          </div>
          {d.src && (
            <p class="gf">
              From published charts:{' '}
              {d.src.slice(0, 3).map((u, i) => (
                <span key={i}>
                  {i > 0 && ', '}
                  <a
                    style="text-decoration:underline;text-underline-offset:2px"
                    target="_blank"
                    rel="noopener"
                    href={u[1]}
                  >
                    {u[0]}
                  </a>
                </span>
              ))}
              .
            </p>
          )}
        </>
      )}
      <Written w={d.w} />
      <Whole s={s} d={d} />
      <Lazy>{() => <Alike s={s} />}</Lazy>
      <Lazy>{() => <More s={s} />}</Lazy>
    </main>
  );
}
/* Every service, and what it does with this song: plays it here, opens it, or only has a search for it. */
function Whole({ s, d }) {
  const { d: ap } = useLoad(async () => (await whereabouts(s))[1], [s.id]);
  return (
    <>
      <div class="gh">Hear all of it</div>
      <div class="group">
        {doors(s, d, ap).map(o => (
          <Li
            key={o.href}
            href={o.href}
            out
            title={o.label}
            sub={
              o.sub ||
              (o.k === 'archive'
                ? 'Plays whole on this page'
                : P.PLAYERS.value.includes(o.k) && P.has(o.k, s) && o.sure
                  ? 'Also plays whole on this page'
                  : null)
            }
          >
            <i class={'svc ' + o.k} style="order:-1" />
          </Li>
        ))}
      </div>
    </>
  );
}
/* Songs of the same styles that sound most like it: about as lively and as fast, in a key that goes with it, not too far off in time, and
   one of each artist. */
function Alike({ s }) {
  const { d } = useLoad(async () => {
    if (!feel(s.feel)?.sure) return null;
    const G = await Promise.all(s.genres.slice(0, 2).map(g => genreInfo(g))),
      by = new Set(s.aids),
      out = [];
    for (const x of new Map(G.flatMap(g => g?.all || []).map(x => [x.id, x])).values()) {
      const u = x.id === s.id || x.aids.some(a => by.has(a)) ? null : unlike(s.feel, x.feel);
      if (u !== null) out.push([u + Math.abs((x.year || s.year) - s.year) / 60 - x.pop / 250, x]);
    }
    return out
      .sort((a, b) => a[0] - b[0])
      .map(x => x[1])
      .filter(x => !by.has(x.aids[0]) && by.add(x.aids[0]))
      .slice(0, 8);
  }, [s.id]);
  return d?.length > 3 ? (
    <Sec title="Sounds like it">
      <SongList songs={d} ctx={{ kind: 'alike', title: `Like ${s.title}`, href: '/song/' + s.id }} />
    </Sec>
  ) : null;
}
function More({ s }) {
  const { d } = useLoad(() => (s.aids[0] ? artistInfo(s.aids[0]) : null), [s.id]);
  const L = (d?.songs || []).filter(x => x.id !== s.id).slice(0, 12);
  return L.length ? (
    <Sec title={'More by ' + d.name} href={'/artist/' + s.aids[0]}>
      <SongList songs={L} ctx={{ kind: 'artist', title: d.name, href: '/artist/' + s.aids[0] }} />
    </Sec>
  ) : null;
}

/* Who else is on it, for the artist's own page. */
const others = (all, one) =>
  `, ${all}, `
    .replace(`, ${one}, `, ', ')
    .replace(/^, |, $/g, '')
    .trim();
/* Somebody who wrote songs or produced them, mostly for others. */
export function MakerView({ who }) {
  const { d, on } = useLoad(() => makerInfo(who), [who]),
    [by, set] = useState('top');
  if (!d)
    return (
      <main class="page">
        <Top backTo="/search" title={on ? '' : 'Nobody by that name'} />
        {on && <Skeleton />}
      </main>
    );
  const did = Object.fromEntries(d.songs.map((s, i) => [s.id, +d.r[i]])),
    ctx = { kind: 'maker', title: 'By ' + d.n, href: '/by/' + who },
    L = by === 'top' ? d.songs : [...d.songs].sort((a, b) => (a.year || 9999) - (b.year || 9999)),
    both = d.w > 0 && d.p > 0;
  return (
    <main class="page">
      <Top backTo="/search">
        <button class="ib fill sm" aria-label="Share" onClick={() => share(location.href, d.n)}>
          <Icon n="share" />
        </button>
      </Top>
      <div class="row" style="gap:18px;margin:6px 0 18px">
        <div style="width:104px">
          <Mosaic songs={d.songs} r={22} eager />
        </div>
        <div class="grow">
          <h1 class="h1">{d.n}</h1>
          <div class="sub">
            {[
              d.w && `Wrote ${plural(d.w, 'song')}`,
              d.p && `${both ? 'produced' : 'Produced'} ${both ? d.p : plural(d.p, 'song')}`,
            ]
              .filter(Boolean)
              .join(', ')}
          </div>
          {d.a && (
            <a class="cap" style="color:var(--accent)" href={'/artist/' + d.a}>
              Their own records
            </a>
          )}
        </div>
      </div>
      <PlayPair songs={L} ctx={ctx} />
      <div style="margin:22px 0 8px;max-width:360px">
        <Seg
          label="Order"
          value={by}
          onChange={set}
          options={[
            ['top', 'Best known'],
            ['time', 'By year'],
          ]}
        />
      </div>
      <SongList
        songs={L}
        ctx={ctx}
        cols
        max={40}
        sub={s => [s.artist, s.year, both && ['', '', 'produced', ''][did[s.id]]].filter(Boolean).join(' · ')}
      />
      <p class="gf">Who wrote and produced a song is taken from Wikipedia. Songs without an article are not here.</p>
    </main>
  );
}
export function ArtistView({ id }) {
  const { d, on } = useLoad(() => artistInfo(id), [id]),
    [by, set] = useState('top');
  if (on && !d)
    return (
      <main class="page">
        <Top backTo="/library/artists" />
        <Skeleton />
      </main>
    );
  if (!d)
    return (
      <main class="page">
        <Top backTo="/library/artists" title="Artist not found" />
      </main>
    );
  const ctx = { kind: 'artist', title: d.name, href: '/artist/' + id },
    L = by === 'top' ? d.songs : [...d.songs].sort((a, b) => (a.year || 9999) - (b.year || 9999)),
    pic = d.songs.find(s => s.art && s.aids[0] === id) || d.songs.find(s => s.art), // not the sleeve of somebody they sang with
    own = d.songs.find(s => s.aids[0] === id),
    G = new Map();
  for (const s of d.songs) for (const g of s.genres) G.set(g, (G.get(g) || 0) + 1);
  return (
    <main class="page">
      <div class="ahead">{pic && <img src={artUrl(pic.art, 600)} alt="" />}</div>
      <Top backTo="/library/artists">
        <button class="ib fill sm" aria-label="Share" onClick={() => share(location.href, d.name)}>
          <Icon n="share" />
        </button>
        <button
          class="ib fill sm"
          aria-label="More"
          onClick={e =>
            openMenu(e.currentTarget, [
              {
                icon: 'playlists',
                label: 'Make a playlist from these',
                on: () =>
                  create({ title: d.name, songs: L.slice(0, 60).map(s => ({ id: s.id })), kind: 'smart' }).then(
                    r => go('/p/' + r.id),
                    e => toast(e.message),
                  ),
              },
              own && { icon: 'radio', label: 'Play music like this', on: () => station(own, `Music like ${d.name}`) },
              null,
              ...doorsOf(d).map(o => ({ ...o, svc: o.k, out: true })),
            ])
          }
        >
          <Icon n="more" />
        </button>
      </Top>
      <div class="row" style="gap:18px;margin:6px 0 18px">
        <Art s={pic || d.songs[0] || { id, title: d.name }} size={104} r={52} px={240} eager />
        <div class="grow">
          <h1 class="h1">{d.name}</h1>
          {d.alias && <div class="sub">{d.alias}</div>}
          <div class="cap" style="margin-top:3px">
            {[
              d.cc && (
                <a key="c" href={'/place/' + d.cc}>
                  <Flag iso={d.cc} /> {d.city ? d.city + ', ' : d.maybe ? 'probably ' : ''}
                  {place(d.cc)}
                </a>
              ),
              d.b && (
                <span key="b">
                  {d.person ? `born ${d.b}${d.e ? `, died ${d.e}` : ''}` : d.e ? `${d.b} to ${d.e}` : `since ${d.b}`}
                </span>
              ),
            ]
              .filter(Boolean)
              .reduce((a, x, i) => (i ? [...a, ' · ', x] : [x]), [])}
          </div>
          <Follow a={{ id, name: d.name, art: pic?.art, cc: d.cc, genres: plays(d.songs) }} />
        </div>
      </div>
      <PlayPair songs={L} ctx={ctx} />
      {G.size > 0 && (
        <div class="wrap" style="margin-top:18px">
          {[...G]
            .sort((a, b) => b[1] - a[1])
            .filter((x, i, A) => x[1] >= A[0][1] * 0.2)
            .slice(0, 4)
            .map(([g]) => (
              <GenreChip key={g} id={g} />
            ))}
        </div>
      )}
      {d.st && (
        <div class="story who">
          <p>{d.st[0]}</p>
          <Sources list={[d.st[1]]} />
        </div>
      )}
      <Times d={d} ctx={ctx} />
      <div style="margin:30px 0 8px;max-width:360px">
        <Seg
          label="Order"
          value={by}
          onChange={set}
          options={[
            ['top', 'Best known'],
            ['time', 'By year'],
          ]}
        />
      </div>
      <SongList
        key={by}
        songs={L}
        ctx={ctx}
        cols
        max={by === 'top' && L.length > 16 ? 12 : 40}
        sub={s => [s.year || null, others(s.artist, d.name)].filter(Boolean).join(' · ') || ' '}
      />
      <Beside d={d} id={id} />
      <Around d={d} />
      <Charted d={d} />
    </main>
  );
}

/* How a genre came about, told through the people who made it: two sentences, and the rest for whoever wants it. */
const BEATS = ['What came before', 'The people', 'How it took shape', 'What it led to'];
function Story({ d }) {
  const [open, set] = useState(false);
  return (
    <Sec title="How it happened">
      <div class="story">
        <p class="hook">{d.hook}</p>
        {open ? (
          d.story.map(
            (t, i) =>
              t && (
                <div key={i}>
                  <h3>{BEATS[i]}</h3>
                  <p>{t}</p>
                </div>
              ),
          )
        ) : (
          <button class="btn small" onClick={() => set(true)}>
            Read the story
          </button>
        )}
        {open && <Sources list={d.src} />}
      </div>
    </Sec>
  );
}

export function GenreView({ id }) {
  const g = genre(id),
    { d, on } = useLoad(() => genreInfo(id), [id]),
    [tab, setTab] = useState('key');
  if (!g)
    return (
      <main class="page">
        <Top backTo="/library/genres" title="No such genre" />
      </main>
    );
  const by = d ? Object.fromEntries(d.all.map(s => [s.id, s])) : {},
    key = (d?.key || []).map(i => by[i]).filter(Boolean),
    pop = (d?.top || []).map(i => by[i]).filter(Boolean),
    L = tab === 'key' && key.length ? key : pop.length ? pop : key,
    after = L === key ? pop.filter(s => !key.includes(s)) : [], // and then the best known, so that the music goes on
    ctx = { kind: 'genre', genre: id, title: g.name, href: '/genre/' + id },
    any = !d || L.length > 0; /* with nothing to play there is no picture and no button */
  const span = `${fmtYear(g.began)} to ${g.ended && g.ended < 2020 ? fmtYear(g.ended) : 'now'}`;
  return (
    <main class="page">
      <div class="ahead">{L[0]?.art && <img src={artUrl(L[0].art, 600)} alt="" />}</div>
      <Top backTo="/library/genres">
        <button class="ib fill sm" aria-label="Share" onClick={() => share(location.href, g.name)}>
          <Icon n="share" />
        </button>
        <a class="ib fill sm" aria-label="In the family tree" href={'/tree?g=' + id}>
          <Icon n="tree" />
        </a>
      </Top>
      <div class="ghero">
        {any && (
          <div class="gpic">
            <Mosaic songs={L} r={22} eager wide />
          </div>
        )}
        <div class="grow">
          <div class="eyebrow">{core.value.fam[g.family]?.name}</div>
          <h1 class="big">{g.name}</h1>
          <p class="sub">{[g.where, span].filter(Boolean).join(' · ')}</p>
          {d?.sound && (
            <p class="lead" style="margin-top:10px">
              {d.sound}
            </p>
          )}
          {any && (
            <div style="margin-top:18px;max-width:420px">
              <PlayPair songs={L} ctx={ctx} then={after} />
            </div>
          )}
        </div>
      </div>
      {d?.markers?.length > 0 && (
        <Sec title="Listen for">
          <ul class="hear">
            {d.markers.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
          {d.note && (
            <p class="sub" style="margin-top:12px">
              {d.note}
            </p>
          )}
        </Sec>
      )}
      {d?.hook && <Story d={d} />}
      <Sec title="Songs">
        {key.length > 0 && pop.length > 0 && (
          <div style="margin-bottom:12px;max-width:360px">
            <Seg
              label="Which songs"
              value={tab}
              onChange={setTab}
              options={[
                ['key', 'Defining'],
                ['top', 'Best known'],
              ]}
            />
          </div>
        )}
        {on && !L.length ? (
          <Skeleton />
        ) : L.length ? (
          <SongList songs={L} ctx={ctx} cols max={30} />
        ) : (
          <Empty title="No songs yet">This genre is on the map, but no songs have been tied to it.</Empty>
        )}
        {d?.lists > 0 && L === pop && (
          <p class="gf" style="margin:14px 0 0">
            The order comes from {d.lists} lists that people made of this music.
          </p>
        )}
      </Sec>
      {(g.parents.length > 0 || g.kids.length > 0) && (
        <Sec title="Family" href={'/tree?g=' + id} more="See the tree">
          <div class="group">
            {g.parents.length > 0 && (
              <div class="li" style="align-items:flex-start">
                <span class="cap" style="width:92px;padding-top:9px">
                  Came from
                </span>
                <span class="wrap grow">
                  {g.parents.map(x => (
                    <GenreChip key={x} id={x} />
                  ))}
                </span>
              </div>
            )}
            {g.kids.length > 0 && (
              <div class="li" style="align-items:flex-start">
                <span class="cap" style="width:92px;padding-top:9px">
                  Led to
                </span>
                <span class="wrap grow">
                  {g.kids.slice(0, 14).map(x => (
                    <GenreChip key={x} id={x} />
                  ))}
                </span>
              </div>
            )}
          </div>
        </Sec>
      )}
      {d?.places?.length > 0 && (
        <Sec title="Where it lives">
          <div class="wrap">
            {d.places.map(([iso, n, y]) => (
              <a key={iso} class="chip" href={`/place/${iso}${y ? '/' + y : ''}`}>
                <Flag iso={iso} />
                {place(iso)}
              </a>
            ))}
          </div>
        </Sec>
      )}
      {d?.at && (
        <p class="gf" style="margin:26px 0 0">
          Place: {d.at}.
        </p>
      )}
      {d?.refs?.length > 0 && (
        <p class="gf" style={d.at ? 'margin:6px 0 0' : 'margin:26px 0 0'}>
          Sources:{' '}
          {d.refs.slice(0, 5).map((u, i) => (
            <span key={i}>
              {i > 0 && ', '}
              <a style="text-decoration:underline;text-underline-offset:2px" target="_blank" rel="noopener" href={u[1]}>
                {u[0]}
              </a>
            </span>
          ))}
          .
        </p>
      )}
    </main>
  );
}
