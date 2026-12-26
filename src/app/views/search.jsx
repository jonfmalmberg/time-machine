/* Search, and the library behind it: every song, artist, genre and place, sorted and filtered as you like. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Missing } from './playlists.jsx';
import {
  core,
  country,
  genre,
  further,
  library,
  lib,
  size,
  tick,
  searchLib,
  dig,
  heat,
  moods,
  sounds,
} from '../core/data.js';
import { fold, flag, INSTRUMENTS, NOW, THEMES, TYPES, WORDS, OLD, spanName, spanOf } from '../../shared/model.js';
import {
  Top,
  SongRow,
  Flag,
  Sec,
  Seg,
  Li,
  Art,
  Empty,
  Skeleton,
  openMenu,
  Spin,
  openSheet,
  Sheet,
  Pick,
  Virtual,
  Fold,
} from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { Heard } from '../ui/ways.jsx';
import { ENERGY, MoodPick, moody, sounding } from '../ui/mood.jsx';
import { Avatar } from '../ui/shell.jsx';
import { go, at } from '../core/router.js';
import { followed, get, put, fmtYear, plural, shape } from '../core/store.js';
import { Rounds } from './artists.jsx';
import { KINDS as OWN, facts, narrow, rowsOf } from '../core/smart.js';
import * as P from '../core/player.js';
import { track } from '../core/track.js';

export const findPlaces = q => {
  const f = fold(q);
  if (!f) return [];
  const c = core.value,
    y = (/\b(1[89]\d\d|20[0-2]\d)\b/.exec(q) || [])[1],
    w = fold(q.replace(/\b(1[89]\d\d|20[0-2]\d)s?\b/, ''));
  if (!w) return [];
  const A = c.countries
    .filter(r => {
      const n = fold(r[1]);
      return n.startsWith(w) || (' ' + n).includes(' ' + w);
    })
    .map(r => ({ iso: r[0], name: r[1], n: r[5], y }));
  const B = (c.cities || [])
    .filter(r => fold(r[0]).startsWith(w) && w.length > 2)
    .slice(0, 4)
    .map(r => ({ iso: r[1], name: r[0], city: true, n: 1, y }));
  return [...A.sort((a, b) => b.n - a.n), ...B.filter(b => country(b.iso))].slice(0, 5);
};
export const findGenres = q => {
  const f = fold(q);
  if (!f) return [];
  return Object.values(core.value.gen)
    .map(g => {
      const n = fold(g.name),
        a = fold(g.alias);
      return [
        g,
        n === f
          ? 5
          : n.startsWith(f)
            ? 4
            : (' ' + n).includes(' ' + f)
              ? 3
              : (' ' + a).includes(' ' + f)
                ? 2
                : f.length > 3 && n.includes(f)
                  ? 1
                  : 0,
      ];
    })
    .filter(x => x[1])
    .sort((a, b) => b[1] - a[1] || b[0].n - a[0].n)
    .slice(0, 6)
    .map(x => x[0]);
};

export function SearchField({ value, onInput, placeholder = 'Songs, artists, places, genres', auto, onEnter }) {
  const r = useRef();
  useEffect(() => {
    if (auto && matchMedia('(hover:hover)').matches) r.current?.focus();
  }, []);
  return (
    <label class="field">
      <Icon n="search" />
      <input
        ref={r}
        type="search"
        enterkeyhint="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        onInput={e => onInput(e.currentTarget.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
            onEnter?.();
          }
          if (e.key === 'Escape') onInput('');
        }}
      />
      {value && (
        <button
          class="x"
          style="width:22px;height:22px"
          aria-label="Clear"
          onClick={e => {
            e.preventDefault();
            onInput('');
            r.current?.focus();
          }}
        >
          <Icon n="x" style="width:9px;height:9px;color:inherit" />
        </button>
      )}
    </label>
  );
}

/* What a search finds: at once among the best known songs, which the page holds, and a moment later in the whole library. */
export function useSearch(q, n) {
  const [more, set] = useState({ q: '', songs: [] }),
    L = lib.value,
    whole = L && size.value >= L.total;
  useEffect(() => {
    library();
  }, []);
  useEffect(() => {
    if (!q || whole) return;
    const c = new AbortController(),
      t = setTimeout(
        () =>
          dig(q, c.signal).then(
            songs => set({ q, songs }),
            () => c.signal.aborted || set({ q, songs: [] }),
          ),
        180,
      );
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [q, whole]);
  const here = more.q === q,
    R = useMemo(() => searchLib(q, n, here ? more.songs : []), [q, L, size.value, here && more]);
  return { ...R, done: whole || here };
}

const HUES = [
  '#e2683c',
  '#3f72b5',
  '#2f8a83',
  '#b54a78',
  '#7b5bb0',
  '#6f8f4e',
  '#c98a1f',
  '#a34a3c',
  '#4d6b8f',
  '#8a6f4a',
];
export function SearchView() {
  const q = at.value.q.q || '',
    own = OWN[at.value.q.in] ? at.value.q.in : '', // among the songs with a heart, or those heard, instead of the whole library
    L = lib.value,
    [t, set] = useState(q),
    tm = useRef(0);
  useEffect(() => {
    set(q);
  }, [q]);
  const input = v => {
    set(v);
    clearTimeout(tm.current);
    tm.current = setTimeout(() => look(v, own), 160);
  };
  const look = (v, w) => {
    const u = new URLSearchParams();
    if (v.trim()) u.set('q', v.trim());
    if (w) u.set('in', w);
    go('/search' + (u.size ? '?' + u : ''), { quiet: true });
  };
  const F = useSearch(own ? '' : q),
    R = q ? { ...F, places: findPlaces(q), genres: findGenres(q) } : null,
    none = R && L && R.done && !R.songs.length && !R.artists.length && !R.places.length && !R.genres.length;
  useEffect(() => {
    if (!q || own) return;
    const x = setTimeout(() => {
      track('search', { q: q.slice(0, 60), n: R ? R.songs.length + R.artists.length : -1 });
      const rec = [q, ...get('recent', []).filter(r => !q.startsWith(r) && r !== q)].slice(0, 8);
      put('recent', rec);
    }, 1600);
    return () => clearTimeout(x);
  }, [q, own, !!L]);
  const ctx = { kind: 'search', title: 'Search: ' + q },
    c = core.value,
    mine = rowsOf('loved').length + rowsOf('lately').length + Object.keys(followed.value).length > 0;
  return (
    <main class="page">
      <div class="top">
        <div class="grow" />
        <Avatar />
      </div>
      <h1 class="big" style="margin-bottom:12px">
        Search
      </h1>
      <div class="stickys">
        <SearchField value={t} onInput={input} auto />
      </div>
      {mine && (
        <div style="margin:10px 0 2px;max-width:420px">
          <Seg
            label="Where to search"
            value={own}
            onChange={w => look(t, w)}
            options={[
              ['', 'Everything'],
              ['loved', 'Loved'],
              ['lately', 'Heard'],
            ]}
          />
        </div>
      )}
      {own ? (
        <Own kind={own} q={q} />
      ) : !q ? (
        <>
          <Browse c={c} />
        </>
      ) : (
        <div style="padding-top:8px">
          {R.places.length > 0 && (
            <div class="group" style="margin:10px 0">
              {R.places.map(p => (
                <Li
                  key={p.iso + p.name}
                  href={`/place/${p.iso}${p.y ? '/' + p.y : ''}`}
                  title={
                    <>
                      <Flag iso={p.iso} /> {p.name}
                      {p.y ? ', ' + p.y : ''}
                    </>
                  }
                  sub={p.city ? country(p.iso).name : null}
                />
              ))}
            </div>
          )}
          {R.genres.length > 0 && (
            <div class="group" style="margin:10px 0">
              {R.genres.map(g => (
                <Li
                  key={g.id}
                  href={'/genre/' + g.id}
                  title={g.name}
                  sub={[c.fam[g.family]?.name, g.where].filter(Boolean).join(' · ')}
                />
              ))}
            </div>
          )}
          {!L ? (
            <Skeleton />
          ) : (
            <>
              {R.artists.length > 0 && (
                <Sec title="Artists" style="margin-top:22px">
                  <div class="rail" style={{ '--w': '112px' }}>
                    {R.artists.map(a => (
                      <ArtistTile key={a.id} a={a} />
                    ))}
                  </div>
                </Sec>
              )}
              {R.songs.length > 0 && (
                <Sec title="Songs" style="margin-top:18px">
                  <SongsOf rows={R.songs} ctx={ctx} />
                </Sec>
              )}
            </>
          )}
          {none && (
            <>
              <Empty icon="search" title={`Nothing for “${q}”`}>
                Check the spelling, or try the artist's name.
              </Empty>
              <Missing q={q} />
            </>
          )}
        </div>
      )}
    </main>
  );
}
/* A search among one's own songs. Without words it is the whole list. */
function Own({ kind, q }) {
  useEffect(() => {
    facts();
  }, []);
  const all = rowsOf(kind),
    L = useMemo(() => narrow(all, { q, sort: 'new' }), [all, q]),
    f = fold(q),
    A =
      kind === 'loved'
        ? Object.entries(followed.value)
            .filter(([, x]) => fold(x.n).includes(f))
            .sort((a, b) => b[1].at - a[1].at)
            .slice(0, 24)
            .map(([id, x]) => ({ id, name: x.n, art: x.art }))
        : [];
  return L.length || A.length ? (
    <>
      {A.length > 0 && (
        <div style="margin-top:16px">
          <Rounds L={A} />
        </div>
      )}
      {L.length > 0 && (
        <div class="row" style="margin:14px 0 2px">
          <span class="cap grow num">{plural(L.length, 'song')}</span>
          <a
            class="cap"
            style="color:var(--accent);font-weight:600"
            href={'/smart/' + kind + (q ? '?q=' + encodeURIComponent(q) : '')}
          >
            {OWN[kind].title}
          </a>
        </div>
      )}
      <SongsOf rows={L.slice(0, 300).map(r => r.s)} ctx={{ kind, title: OWN[kind].title, href: '/smart/' + kind }} />
    </>
  ) : (
    <Empty icon={OWN[kind].icon} title={q ? `Nothing for “${q}” here` : 'Nothing here yet'}>
      {kind === 'loved'
        ? 'Tap the heart on a song, or follow an artist, and it is found here.'
        : 'Songs you listen to are found here.'}
    </Empty>
  );
}
export function ArtistTile({ a }) {
  tick.value;
  const L = lib.value;
  return (
    <a class="tile" href={'/artist/' + a.id} style="text-align:center">
      <Art s={{ id: a.id, title: a.name, art: (L && L.pic(a.pic)) || a.art || '' }} fluid r={80} px={240} />
      <div class="t trunc">{a.name}</div>
      <div class="c trunc">{a.alias || (a.cc ? country(a.cc)?.name : '')}</div>
    </a>
  );
}
export function SongsOf({ rows, ctx, ranked }) {
  tick.value;
  return (
    <div class="songs cols">
      {rows.map((s, i) => (
        <SongRow key={s.id} s={s} list={rows} i={i} ctx={ctx} rank={ranked ? i + 1 : null} />
      ))}
    </div>
  );
}

function Browse({ c }) {
  const [all, setAll] = useState(false),
    rec = get('recent', []),
    fams = c.families.filter(f => c.genres.some(g => g[2] === f[0])),
    regs = Object.entries(c.regions);
  return (
    <>
      {rec.length > 0 && (
        <div class="chips" style="margin-top:14px">
          {rec.map(r => (
            <a key={r} class="chip" href={'/search?q=' + encodeURIComponent(r)}>
              <Icon n="clock" />
              {r}
            </a>
          ))}
        </div>
      )}
      <Sec title="Browse" style="margin-top:22px">
        <div class="bgrid">
          {[
            ['songs', 'Songs', c.stats.songs, 'note'],
            ['artists', 'Artists', c.stats.artists, 'mic'],
            ['genres', 'Genres', c.genres.length, 'guitar'],
            ['places', 'Places', c.stats.places, 'pin'],
          ].map(([k, l, n, i], x) => (
            <a key={k} class="bcard" href={'/library/' + k} style={{ '--h': HUES[x] }}>
              <Icon n={i} />
              <b>{l}</b>
              <span class="num">{n.toLocaleString('en')}</span>
            </a>
          ))}
        </div>
      </Sec>
      <Sec title="By decade">
        <div class="bgrid dec">
          {[OLD, 1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map((d, i) => (
            <a key={d} class="bcard sm" href={`/library/songs?d=${d}`} style={{ '--h': HUES[(i + 3) % HUES.length] }}>
              <b class="num">{spanName(d)}</b>
            </a>
          ))}
        </div>
      </Sec>
      <Sec title="By mood">
        <div class="bgrid dec">
          {[...ENERGY.map(x => ['e=' + x[0], x[1]]), ['b=1', 'Slow'], ['v=2', 'No singing']].map(([q, l], i) => (
            <a key={q} class="bcard sm" href={'/library/songs?' + q} style={{ '--h': HUES[(i + 7) % HUES.length] }}>
              <b>{l}</b>
            </a>
          ))}
        </div>
      </Sec>
      {c.themes?.length > 0 && (
        <Sec title="What they are about">
          <div class="bgrid dec">
            {c.themes.slice(0, all ? 99 : 9).map(([t], i) => (
              <a key={t} class="bcard sm" href={`/library/songs?t=${t}`} style={{ '--h': HUES[(i + 2) % HUES.length] }}>
                <b>{THEMES[t]}</b>
              </a>
            ))}
          </div>
          {!all && c.themes.length > 9 && (
            <button class="btn small wide" style="margin-top:12px" onClick={() => setAll(true)}>
              Show all {c.themes.length}
            </button>
          )}
        </Sec>
      )}
      {c.kinds?.length > 0 && (
        <Sec title="Kinds of songs">
          <div class="chips">
            {c.kinds.map(([k]) => (
              <a key={k} class="chip" href={`/library/songs?w=${k}`}>
                {TYPES[k]}
              </a>
            ))}
          </div>
        </Sec>
      )}
      {c.insts?.length > 0 && (
        <Sec title="Played on">
          <div class="chips">
            {c.insts.map(([i]) => (
              <a key={i} class="chip" href={`/library/songs?i=${i}`}>
                {INSTRUMENTS[i]}
              </a>
            ))}
          </div>
        </Sec>
      )}
      {c.makers?.length > 8 && (
        <Sec title="The people behind them">
          <div class="chips">
            {c.makers.map(([s, n]) => (
              <a key={s} class="chip" href={'/by/' + encodeURIComponent(s)}>
                {n}
              </a>
            ))}
          </div>
        </Sec>
      )}
      <Sec title="By style">
        <div class="bgrid dec">
          {c.words
            .filter(w => w[1] > 400 && !['world', 'holiday', 'comedy'].includes(w[0]))
            .map(([w], i) => (
              <a key={w} class="bcard sm" href={`/library/songs?s=${w}`} style={{ '--h': HUES[(i + 5) % HUES.length] }}>
                <b>{WORDS[w]}</b>
              </a>
            ))}
        </div>
      </Sec>
      <Sec title="Families of music">
        <div class="bgrid">
          {fams.map((f, i) => (
            <a
              key={f[0]}
              class="bcard sm"
              href={`/library/genres?f=${f[0]}`}
              style={{ '--h': HUES[(i + 1) % HUES.length] }}
            >
              <b>{f[1]}</b>
            </a>
          ))}
        </div>
      </Sec>
    </>
  );
}

/* ---- the library ---- */
/* `groups` folds a long choice: [{id, name, sub, n, rows}], shown until something is typed. */
export function pickFrom(title, rows, on, groups) {
  openSheet(({ close }) => <PickSheet title={title} rows={rows} groups={groups} on={on} close={close} />);
}
function PickSheet({ title, rows, groups, on, close }) {
  const [q, set] = useState(''),
    [open, setOpen] = useState([]),
    f = fold(q),
    L = f ? rows.filter(r => (' ' + fold(r.name) + ' ' + fold(r.alt || '')).includes(' ' + f)) : rows;
  return (
    <Sheet
      title={title}
      onClose={close}
      head={
        <SearchField
          value={q}
          onInput={set}
          placeholder={`Find ${/^[aeiou]/i.test(title) ? 'an' : 'a'} ${title.toLowerCase()}`}
          auto={!groups}
        />
      }
    >
      {shut => {
        const row = r => (
          <button
            key={r.id}
            class="li"
            onClick={() => {
              on(r.id);
              shut();
            }}
          >
            <span class="grow t">{r.name}</span>
            {r.n != null && <span class="v cap">{r.n.toLocaleString('en')}</span>}
          </button>
        );
        return groups && !f ? (
          <Fold groups={groups} open={open} set={setOpen} row={row} />
        ) : L.length ? (
          <div class="group">{L.slice(0, 300).map(row)}</div>
        ) : (
          <Empty icon="search" title="No match" />
        );
      }}
    </Sheet>
  );
}
export const pickCountry = on =>
  pickFrom(
    'Country',
    core.value.countries
      .filter(r => r[5] > 0)
      .map(r => ({ id: r[0], name: flag(r[0]) + ' ' + r[1], alt: r[1], n: r[5] }))
      .sort((a, b) => (a.alt < b.alt ? -1 : 1)),
    on,
  );
const pickStyle = on =>
  pickFrom(
    'Style',
    core.value.words.map(([w, n]) => ({ id: w, name: WORDS[w], n })),
    on,
  );
const asRow = r => ({ id: r[0], name: r[1], alt: r[14], n: r[10] });
const pickGenre = on => {
  const G = core.value.genres.filter(r => r[10] > 0);
  pickFrom(
    'Genre',
    G.map(asRow).sort((a, b) => (a.name < b.name ? -1 : 1)),
    on,
    families(G).map(g => ({ ...g, rows: g.rows.sort((a, b) => b[10] - a[10]).map(asRow) })),
  );
};
/* Genres in the families of the tree, or in the parts of the world where they began. The largest group comes first. */
const byN = (a, b) => b[10] - a[10],
  names = R =>
    [...R]
      .sort(byN)
      .slice(0, 4)
      .map(r => r[1])
      .join(', ');
function families(G, area) {
  const c = core.value,
    of = new Map(),
    n = new Map();
  for (const r of G) {
    const k = area ? country(r[8])?.region || '' : r[2];
    (of.get(k) || of.set(k, []).get(k)).push(r);
    n.set(k, (n.get(k) || 0) + r[10]);
  }
  return (area ? Object.entries(c.regions) : c.families)
    .filter(f => of.has(f[0]))
    .sort((a, b) => n.get(b[0]) - n.get(a[0]))
    .map(f => ({
      id: f[0],
      name: f[1],
      n: of.get(f[0]).length,
      sub: names(of.get(f[0])),
      rows: of.get(f[0]),
    }));
}

const KINDS = [
  ['songs', 'Songs'],
  ['artists', 'Artists'],
  ['genres', 'Genres'],
  ['places', 'Places'],
];
export function LibraryView({ kind = 'songs' }) {
  const q = at.value.q,
    L = lib.value,
    c = core.value;
  useEffect(() => {
    if (kind === 'songs' || kind === 'artists') library();
  }, [kind]);
  const set = o => {
    const u = new URLSearchParams(q);
    for (const k in o) o[k] ? u.set(k, o[k]) : u.delete(k);
    const s = u.toString();
    go('/library/' + kind + (s ? '?' + s : ''), { quiet: true });
  };
  const [t, setT] = useState('');
  const wide = shape.value === 'wide';
  const body = () => {
    if (kind === 'songs') {
      if (!L) return <Skeleton n={10} />;
      return <Songs L={L} q={q} set={set} t={t} wide={wide} />;
    }
    if (kind === 'artists') {
      if (!L) return <Skeleton n={10} />;
      return <Artists L={L} q={q} set={set} t={t} wide={wide} />;
    }
    if (kind === 'genres') return <Genres c={c} q={q} set={set} t={t} />;
    return <Places c={c} q={q} set={set} t={t} />;
  };
  return (
    <main class="page">
      <Top backTo="/search" />
      <h1 class="big" style="margin-bottom:14px">
        Library
      </h1>
      <div class="lhead">
        <Seg
          label="What to list"
          value={kind}
          onChange={k => {
            setT('');
            go('/library/' + k, { replace: true });
          }}
          options={KINDS}
        />
        <SearchField value={t} onInput={setT} placeholder={'Filter ' + kind} />
      </div>
      {body()}
    </main>
  );
}
/* What a song must have: decade, plain style, genre. Null when nothing is asked. */
function sieve(L, q) {
  const d = +q.d || 0,
    si = WORDS[q.s] ? 65 + L.words.indexOf(q.s) : 0,
    gi = q.g ? L.genres.indexOf(q.g) : -1;
  if (!d && !si && !q.g) return null;
  return i =>
    (!d || spanOf(L.year[i]) === d) && (!q.g || L.gen[i].includes(gi)) && (!si || L.word.charCodeAt(i) === si);
}
/* The fifty thousand best known songs are here at once. The others are fetched, a hundred thousand at a time, when a list comes out short,
   when somebody reaches its end, or when it is put in another order. */
const every = L => L.got >= L.parts;
function useMore(L, short) {
  useEffect(() => {
    if (short && !every(L)) further();
  }, [L, short, size.value]);
}
/* How many there are: known beforehand when nothing or one thing is asked, and otherwise once every song is here. */
const count = (L, n, w, all = 0) =>
  every(L) ? plural(n, w) : all ? plural(all, w) : `${n.toLocaleString('en')}+ ${w}s`;
function songsIn(q, t) {
  const c = core.value,
    K = 'cdsgebvktwli'.split('').filter(k => q[k]),
    of = L => L.find(x => x[0] === q[K[0]])?.[1];
  if (t || K.length > 1) return 0;
  if (!K.length) return c.stats.songs;
  return (
    {
      c: () => country(q.c)?.made,
      g: () => genre(q.g)?.n,
      t: () => of(c.themes),
      w: () => of(c.kinds),
      l: () => of(c.tongues),
      i: () => of(c.insts),
    }[K[0]]?.() || 0
  );
}
function Filters({ q, set, sorts, more = {} }) {
  const sort = q.sort || 'pop',
    cc = q.c || '',
    d = +q.d || 0,
    st = WORDS[q.s] ? q.s : '',
    menu = (e, L) => openMenu(e.currentTarget, L),
    all = [...'cdsg', ...Object.keys(more)],
    [first] = useState(() => all.filter(k => (k === 'm' ? q.e || q.b || q.v || q.k : q[k]))); // what the list was opened with stands where it can be seen
  const picks = {
    c: (
      <Pick
        key="c"
        label="Country"
        value={cc && flag(cc) + ' ' + country(cc)?.name}
        onClear={() => set({ c: '' })}
        onClick={() => pickCountry(c => set({ c }))}
      />
    ),
    d: (
      <Pick
        key="d"
        label="Decade"
        value={d ? spanName(d) : ''}
        onClear={() => set({ d: '' })}
        onClick={e =>
          menu(
            e,
            [...Array.from({ length: 13 }, (_, i) => 2020 - 10 * i), OLD].map(x => ({
              label: spanName(x),
              sel: x === d,
              on: () => set({ d: String(x) }),
            })),
          )
        }
      />
    ),
    s: (
      <Pick
        key="s"
        label="Style"
        value={st && WORDS[st]}
        onClear={() => set({ s: '' })}
        onClick={() => pickStyle(s => set({ s }))}
      />
    ),
    g: (
      <Pick
        key="g"
        label="Genre"
        value={q.g && genre(q.g)?.name}
        onClear={() => set({ g: '' })}
        onClick={() => pickGenre(g => set({ g }))}
      />
    ),
  };
  return (
    <div class="chips" style="margin-top:12px">
      <span
        class="chip"
        role="button"
        tabIndex={0}
        onClick={e =>
          menu(
            e,
            Object.entries(sorts).map(([k, l]) => ({
              label: l,
              sel: k === sort,
              on: () => set({ sort: k === 'pop' ? '' : k }),
            })),
          )
        }
      >
        <Icon n="sort" />
        {sorts[sort] || sorts.pop}
      </span>
      {[...new Set([...first, ...all])].map(k => picks[k] || more[k])}
    </div>
  );
}
const SORT = { pop: 'Best known', new: 'Newest', old: 'Oldest', az: 'A to Z' };
/* How many of the songs shown play that way, from the library's columns. */
const reach = (L, ix, w) => {
  let n = 0,
    whole = 0;
  for (const i of ix) {
    const k = P.plays({ sv: parseInt(L.sv[i], 16) }, w);
    n += k !== null;
    whole += !!k;
  }
  return { n, whole };
};
/* The places in the library of the songs that pass every filter. */
function passing(L, q, t) {
  const f = fold(t),
    fits = sieve(L, q),
    like = sounding(q),
    ci = q.c ? L.ccs.indexOf(q.c) : -1,
    out = [];
  for (let i = 0; i < L.n; i++) {
    if (ci >= 0 && L.cc[i] !== ci) continue;
    if (fits && !fits(i)) continue;
    if (like && !like(i)) continue;
    if (f && !L.hayT[i].includes(f) && !L.by[i].some(a => L.hayA[a].includes(f))) continue;
    out.push(i);
  }
  return out;
}
const pickTheme = on =>
  pickFrom(
    'Theme',
    core.value.themes.map(([id, n]) => ({ id, name: THEMES[id], n })),
    on,
  );
const pickKind = on =>
  pickFrom(
    'Kind',
    core.value.kinds.map(([id, n]) => ({ id, name: TYPES[id], n })),
    on,
  );
/* The name of a language, as this device says it in English. */
const said = new Intl.DisplayNames(['en'], { type: 'language' }),
  tongue = l => said.of(l) || l,
  pickTongue = on =>
    pickFrom(
      'Language',
      core.value.tongues.map(([id, n]) => ({ id, name: tongue(id), n })),
      on,
    );
const pickHand = on =>
  pickFrom(
    'Instrument',
    core.value.insts.map(([id, n]) => ({ id, name: INSTRUMENTS[id], n })),
    on,
  );
function Songs({ L, q, set, t, wide }) {
  const sort = q.sort || 'pop',
    waits = moody(q) && !moods.value;
  useEffect(() => {
    if (waits) sounds();
  }, [waits]);
  const ix = useMemo(() => {
    const out = passing(L, q, t),
      P = L.pop,
      Y = L.year;
    out.sort(
      sort === 'pop'
        ? (a, b) => P[b] - P[a]
        : sort === 'new'
          ? (a, b) => (Y[b] || 0) - (Y[a] || 0) || P[b] - P[a]
          : sort === 'old'
            ? (a, b) => (Y[a] || 9999) - (Y[b] || 9999) || P[b] - P[a]
            : (a, b) => (L.hayT[a] < L.hayT[b] ? -1 : 1),
    );
    return out;
  }, [L, size.value, moods.value, t, sort, q.c, q.d, q.g, q.s, q.e, q.b, q.v, q.k, q.kn, q.t, q.w, q.l, q.i]);
  const [far, setFar] = useState(false); // somebody has scrolled to the end of what is here
  useMore(L, !waits && (sort !== 'pop' || ix.length < 60 || far));
  const list = useMemo(() => ix.slice(0, 400).map(L.row), [ix]),
    ctx = { kind: 'library', title: 'Library' };
  return (
    <>
      <Filters
        q={q}
        set={set}
        sorts={SORT}
        more={{
          m: (
            <MoodPick
              key="m"
              q={q}
              set={set}
              count={o => {
                const n = passing(L, { ...q, ...o }, t).length;
                return [n, count(L, n, 'song')];
              }}
            />
          ),
          t: (
            <Pick
              key="t"
              label="Theme"
              value={THEMES[q.t]}
              onClear={() => set({ t: '' })}
              onClick={() => pickTheme(t => set({ t }))}
            />
          ),
          w: core.value.kinds && (
            <Pick
              key="w"
              label="Kind"
              value={TYPES[q.w]}
              onClear={() => set({ w: '' })}
              onClick={() => pickKind(w => set({ w }))}
            />
          ),
          l: (
            <Pick
              key="l"
              label="Language"
              value={q.l && tongue(q.l)}
              onClear={() => set({ l: '' })}
              onClick={() => pickTongue(l => set({ l }))}
            />
          ),
          i: core.value.insts && (
            <Pick
              key="i"
              label="Played on"
              value={INSTRUMENTS[q.i]}
              onClear={() => set({ i: '' })}
              onClick={() => pickHand(i => set({ i }))}
            />
          ),
        }}
      />
      <div class="row" style="margin:14px 0 8px">
        <span class="cap grow num">{waits ? ' ' : count(L, ix.length, 'song', songsIn(q, t))}</span>
        <button class="btn small tint" disabled={!ix.length} onClick={() => P.play(list, 0, ctx, true)}>
          <Icon n="play" />
          Play
        </button>
        <button
          class="btn small"
          disabled={!ix.length}
          onClick={() =>
            P.playShuffled(
              ix.length > 400
                ? Array.from({ length: 200 }, () => L.row(ix[(Math.random() * ix.length) | 0])).filter(
                    (s, i, A) => A.indexOf(s) === i,
                  )
                : list,
              ctx,
            )
          }
        >
          <Icon n="shuffle" />
          Shuffle
        </button>
      </div>
      {ix.length > 0 && (
        <Heard
          songs={list}
          list={{ title: 'From the library', songs: list }}
          of={ix.length}
          part={!every(L)}
          n={w => reach(L, ix, w)}
        />
      )}
      {ix.length ? (
        <Virtual
          n={ix.length}
          h={66}
          cols={wide ? 2 : 1}
          end={setFar}
          render={i => {
            const s = L.row(ix[i]);
            return (
              <div key={s.id} class="vrow">
                <SongRow
                  s={s}
                  sub={[s.artist, s.year || null].filter(Boolean).join(' · ')}
                  onClick={() =>
                    P.now.value?.id === s.id
                      ? P.toggle()
                      : i < 400
                        ? P.play(list, i, ctx)
                        : P.play(ix.slice(i, i + 200).map(L.row), 0, ctx)
                  }
                />
              </div>
            );
          }}
        />
      ) : waits || !every(L) ? (
        <Skeleton n={8} />
      ) : (
        <Empty icon="filter" title="No songs match">
          Take a filter off to see more.
        </Empty>
      )}
    </>
  );
}
const ASORT = { pop: 'Best known', most: 'Most songs', az: 'A to Z' };
function Artists({ L, q, set, t, wide }) {
  const cc = q.c || '',
    sort = q.sort || 'pop',
    A = L.artists;
  /* An artist fits a decade, a style or a genre with any of their songs, and then counts with those songs alone. */
  const M = useMemo(() => {
    const fits = sieve(L, q);
    if (!fits) return A;
    const count = new Int32Array(A.n),
      top = new Uint8Array(A.n),
      song = new Int32Array(A.n).fill(-1);
    for (let i = 0; i < L.n; i++) {
      if (!fits(i)) continue;
      for (const a of L.by[i]) {
        count[a]++;
        if (song[a] < 0 || L.pop[i] > top[a]) {
          top[a] = L.pop[i];
          song[a] = i;
        }
      }
    }
    return { count, top, song };
  }, [L, size.value, q.d, q.g, q.s]);
  const ix = useMemo(() => {
    const f = fold(t),
      ci = cc ? L.ccs.indexOf(cc) : -1,
      fame = i => M.top[i] + 4 * Math.log2(1 + Math.min(60, M.count[i])), // their best known song, and how many we have
      out = [];
    for (let i = 0; i < A.n; i++) {
      if (!M.count[i] || (ci >= 0 && A.cc[i] !== ci) || (f && !L.hayA[i].includes(f))) continue;
      out.push(i);
    }
    out.sort(
      sort === 'pop'
        ? (a, b) => fame(b) - fame(a)
        : sort === 'most'
          ? (a, b) => M.count[b] - M.count[a]
          : (a, b) => (L.hayA[a] < L.hayA[b] ? -1 : 1),
    );
    return out;
  }, [L, size.value, M, t, cc, sort]);
  const [far, setFar] = useState(false);
  useMore(L, sort !== 'pop' || ix.length < 60 || far);
  return (
    <>
      <Filters q={q} set={set} sorts={ASORT} />
      <p class="cap num" style="margin:14px 0 8px">
        {count(L, ix.length, 'artist', t || cc || M !== A ? 0 : core.value.stats.artists)}
      </p>
      <Virtual
        n={ix.length}
        h={66}
        cols={wide ? 2 : 1}
        end={setFar}
        render={i => {
          const a = ix[i],
            c = L.ccs[A.cc[a]];
          return (
            <a key={a} class="song" href={'/artist/' + A.id[a]} style="height:66px;grid-template-columns:auto 1fr auto">
              <Art s={{ id: A.id[a], title: A.name[a], art: L.pic(M.song[a]) }} size={52} r={26} />
              <span style="min-width:0">
                <span class="tt">
                  <span>{A.name[a]}</span>
                </span>
                <span class="ar" style="display:block">
                  {[A.alias[a], c && country(c)?.name].filter(Boolean).join(' · ') || ' '}
                </span>
              </span>
              <span class="end num" style="padding-right:4px">
                {(M === A || every(L)) && M.count[a]}
              </span>
            </a>
          );
        }}
      />
    </>
  );
}
const opened = q => (q.f || '').split(',').filter(Boolean);
function Genres({ c, q, set, t }) {
  const area = q.by === 'area',
    f = fold(t),
    G = f ? c.genres.filter(r => (' ' + fold(r[1]) + ' ' + fold(r[14] || '')).includes(' ' + f)) : c.genres,
    L = families(G, area);
  return (
    <>
      <div style="margin:14px 0;max-width:320px">
        <Seg
          label="Group"
          value={area ? 'area' : 'style'}
          onChange={v => set({ by: v === 'area' ? v : '', f: '' })}
          options={[
            ['style', 'By style'],
            ['area', 'By area'],
          ]}
        />
      </div>
      {L.length ? (
        <Fold
          key={area}
          groups={L.map(g => ({ ...g, rows: g.rows.sort((a, b) => a[3] - b[3]) }))}
          all={!!f}
          open={opened(q)}
          set={o => set({ f: o.join(',') })}
          row={r => (
            <Li
              key={r[0]}
              href={'/genre/' + r[0]}
              title={r[1]}
              sub={[r[7], fmtYear(r[3])].filter(Boolean).join(', ')}
              value={r[10] ? r[10].toLocaleString('en') : ''}
            />
          )}
        />
      ) : (
        <Empty icon="filter" title="No genre by that name" />
      )}
    </>
  );
}
const lum = v => (v ? 0.16 + (v / 9) * 0.84 : 0);
function Places({ c, q, set, t }) {
  const f = fold(t),
    mode = q.view || 'list',
    R = c.countries.filter(r => !f || (' ' + fold(r[1])).includes(' ' + f)),
    open = opened(q),
    L = Object.entries(c.regions)
      .map(([id, name]) => {
        const rows = R.filter(r => r[2] === id).sort((a, b) => b[5] - a[5]);
        return {
          id,
          name,
          rows,
          n: rows.length,
          sub: rows
            .slice(0, 4)
            .map(r => r[1])
            .join(', '),
          songs: rows.reduce((a, r) => a + r[5], 0),
        };
      })
      .filter(g => g.n)
      .sort((a, b) => b.songs - a.songs);
  return (
    <>
      <div style="margin:14px 0;max-width:320px">
        <Seg
          label="View"
          value={mode}
          onChange={v => set({ view: v === 'list' ? '' : v })}
          options={[
            ['list', 'List'],
            ['map', 'By decade'],
          ]}
        />
      </div>
      {!L.length ? (
        <Empty icon="filter" title="No place by that name" />
      ) : mode === 'list' ? (
        <Fold
          groups={L}
          all={!!f}
          open={open}
          set={o => set({ f: o.join(',') })}
          row={r => (
            <Li
              key={r[0]}
              href={`/place/${r[0]}`}
              title={
                <>
                  <Flag iso={r[0]} /> {r[1]}
                </>
              }
              value={r[5] ? r[5].toLocaleString('en') : ''}
            />
          )}
        />
      ) : (
        <Cover L={L} all={!!f} open={open} set={o => set({ f: o.join(',') })} />
      )}
    </>
  );
}
/* How much there is of each decade: a line for every part of the world, and under it, when opened, its countries. */
const DEC = [1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
const much = (iso, d) => {
  let m = 0,
    s = 0;
  for (let y = d; y < d + 10; y++) {
    const h = heat(iso, y);
    m = Math.max(m, h);
    s += h;
  }
  return (m + s / 10) / 2;
};
function Cover({ L, all, open, set }) {
  return (
    <div class="cov">
      <div class="covh">
        <span />
        {DEC.map(d => (
          <span key={d} class="num">
            {String(d).slice(2)}
          </span>
        ))}
      </div>
      {L.map(g => {
        const on = all || open.includes(g.id);
        return (
          <section key={g.id} class={on ? 'on' : ''}>
            <button
              class="covr covg"
              aria-expanded={on}
              onClick={() => set(on ? open.filter(x => x !== g.id) : [...open, g.id])}
            >
              <span class="n">
                {g.name}
                <Icon n="chev" class="chev" />
              </span>
              <span class="cap">{plural(g.n, 'place')}</span>
              {DEC.map(d => {
                /* the ten countries with the most: a small island does not make a continent look empty */
                const A = g.rows.map(r => much(r[0], d)).sort((a, b) => b - a),
                  v = Math.round(A.slice(0, 10).reduce((a, b) => a + b, 0) / Math.min(10, A.length));
                return <i key={d} style={{ '--v': lum(v) }} class={v ? 'has' : ''} />;
              })}
            </button>
            {on &&
              g.rows.map(r => (
                <div key={r[0]} class="covr">
                  <a href={'/place/' + r[0]} class="trunc">
                    <Flag iso={r[0]} /> {r[1]}
                  </a>
                  {DEC.map(d => {
                    const v = Math.round(much(r[0], d));
                    return (
                      <a
                        key={d}
                        href={`/place/${r[0]}/${d + 5}`}
                        aria-label={`${r[1]}, ${d}s`}
                        style={{ '--v': lum(v) }}
                        class={v ? 'has' : ''}
                      />
                    );
                  })}
                </div>
              ))}
          </section>
        );
      })}
    </div>
  );
}
