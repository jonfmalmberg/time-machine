/* Search, and the library behind it: every song, artist, genre and place, sorted and filtered as you like. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Missing } from './playlists.jsx';
import { core, country, genre, library, lib, size, tick, searchLib, dig, heat } from '../core/data.js';
import { fold, flag, NOW, WORDS } from '../../shared/model.js';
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
} from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { Avatar } from '../ui/shell.jsx';
import { go, at } from '../core/router.js';
import { get, put, fmtYear, plural, year } from '../core/store.js';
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
    L = lib.value,
    [t, set] = useState(q),
    tm = useRef(0);
  useEffect(() => {
    set(q);
  }, [q]);
  const input = v => {
    set(v);
    clearTimeout(tm.current);
    tm.current = setTimeout(
      () => go('/search' + (v.trim() ? '?q=' + encodeURIComponent(v.trim()) : ''), { quiet: true }),
      160,
    );
  };
  const F = useSearch(q),
    R = q ? { ...F, places: findPlaces(q), genres: findGenres(q) } : null,
    none = R && L && R.done && !R.songs.length && !R.artists.length && !R.places.length && !R.genres.length;
  useEffect(() => {
    if (!q) return;
    const x = setTimeout(() => {
      track('search', { q: q.slice(0, 60), n: R ? R.songs.length + R.artists.length : -1 });
      const rec = [q, ...get('recent', []).filter(r => !q.startsWith(r) && r !== q)].slice(0, 8);
      put('recent', rec);
    }, 1600);
    return () => clearTimeout(x);
  }, [q, !!L]);
  const ctx = { kind: 'search', title: 'Search: ' + q },
    c = core.value;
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
      {!q ? (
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
  const rec = get('recent', []),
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
          {[1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map((d, i) => (
            <a key={d} class="bcard sm" href={`/library/songs?d=${d}`} style={{ '--h': HUES[(i + 3) % HUES.length] }}>
              <b class="num">{d}s</b>
            </a>
          ))}
        </div>
      </Sec>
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
const Pick = ({ label, value, onClear, onClick }) => (
  <span
    class={'chip' + (value ? ' on' : '')}
    role="button"
    tabIndex={0}
    onClick={onClick}
    onKeyDown={e => e.key === 'Enter' && onClick(e)}
  >
    {value || label}
    {value ? (
      <button
        aria-label={'Clear ' + label}
        onClick={e => {
          e.stopPropagation();
          onClear();
        }}
        style="display:grid;place-items:center;width:20px;height:20px;margin-right:-6px"
      >
        <Icon n="x" style="width:9px;height:9px" />
      </button>
    ) : (
      <Icon n="down" />
    )}
  </span>
);
export function pickFrom(title, rows, on) {
  openSheet(({ close }) => <PickSheet title={title} rows={rows} on={on} close={close} />);
}
function PickSheet({ title, rows, on, close }) {
  const [q, set] = useState(''),
    f = fold(q),
    L = f ? rows.filter(r => (' ' + fold(r.name) + ' ' + fold(r.alt || '')).includes(' ' + f)) : rows;
  return (
    <Sheet title={title} onClose={close}>
      {shut => (
        <>
          <div style="position:sticky;top:0;z-index:2;padding-bottom:10px;background:var(--bg)">
            <SearchField value={q} onInput={set} placeholder={'Find a ' + title.toLowerCase()} auto />
          </div>
          <div class="group">
            {L.slice(0, 260).map(r => (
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
            ))}
          </div>
          {!L.length && <Empty icon="search" title="No match" />}
        </>
      )}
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
const pickGenre = on =>
  pickFrom(
    'Genre',
    core.value.genres
      .filter(r => r[10] > 0)
      .map(r => ({ id: r[0], name: r[1], alt: r[14], n: r[10] }))
      .sort((a, b) => (a.name < b.name ? -1 : 1)),
    on,
  );

/* Only the rows near the screen are drawn, so a hundred thousand songs scroll as easily as ten. */
function Virtual({ n, h, render, cols = 1 }) {
  tick.value;
  const r = useRef(),
    [w, set] = useState([0, 30]);
  const rows = Math.ceil(n / cols);
  useEffect(() => {
    let k = 0;
    const f = () => {
      k = 0;
      const b = r.current?.getBoundingClientRect();
      if (!b) return;
      const a = Math.max(0, Math.floor(-b.top / h) - 6),
        z = Math.min(rows, Math.ceil((innerHeight - b.top) / h) + 8);
      set(o => (o[0] === a && o[1] === z ? o : [a, z]));
    };
    const g = () => {
      k ||= requestAnimationFrame(f);
    };
    f();
    addEventListener('scroll', g, { passive: true });
    addEventListener('resize', g);
    return () => {
      removeEventListener('scroll', g);
      removeEventListener('resize', g);
    };
  }, [n, cols]);
  const out = [];
  for (let i = w[0] * cols; i < Math.min(n, w[1] * cols); i++) out.push(render(i));
  return (
    <div ref={r} style={`position:relative;height:${rows * h}px`}>
      <div
        style={`position:absolute;left:0;right:0;top:${w[0] * h}px;display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));column-gap:36px`}
      >
        {out}
      </div>
    </div>
  );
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
    if (kind === 'songs' || kind === 'artists') library(true);
  }, [kind]);
  const set = o => {
    const u = new URLSearchParams(q);
    for (const k in o) o[k] ? u.set(k, o[k]) : u.delete(k);
    const s = u.toString();
    go('/library/' + kind + (s ? '?' + s : ''), { quiet: true });
  };
  const [t, setT] = useState('');
  const wide = innerWidth >= 900;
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
const SORT = { pop: 'Best known', new: 'Newest', old: 'Oldest', az: 'A to Z' };
function Songs({ L, q, set, t, wide }) {
  const sort = q.sort || 'pop',
    cc = q.c || '',
    d = q.d ? +q.d : 0,
    g = q.g || '',
    st = WORDS[q.s] ? q.s : '';
  const ix = useMemo(() => {
    const f = fold(t),
      si = st ? 65 + L.words.indexOf(st) : 0,
      gi = g ? L.genres.indexOf(g) : -1,
      ci = cc ? L.ccs.indexOf(cc) : -1,
      out = [];
    for (let i = 0; i < L.n; i++) {
      if (ci >= 0 && L.cc[i] !== ci) continue;
      if (d && !(L.year[i] >= d && L.year[i] < d + 10)) continue;
      if (gi >= 0 && !L.gen[i].includes(gi)) continue;
      if (si && L.word.charCodeAt(i) !== si) continue;
      if (f && !L.hayT[i].includes(f) && !L.by[i].some(a => L.hayA[a].includes(f))) continue;
      out.push(i);
    }
    const P = L.pop,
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
  }, [L, size.value, t, sort, cc, d, g, st]);
  const list = useMemo(() => ix.slice(0, 400).map(L.row), [ix]),
    ctx = { kind: 'library', title: 'Library' };
  return (
    <>
      <div class="chips" style="margin-top:12px">
        <span
          class="chip"
          role="button"
          tabIndex={0}
          onClick={e =>
            openMenu(
              e.currentTarget,
              Object.entries(SORT).map(([k, l]) => ({
                label: l,
                sel: k === sort,
                on: () => set({ sort: k === 'pop' ? '' : k }),
              })),
            )
          }
        >
          <Icon n="sort" />
          {SORT[sort]}
        </span>
        <Pick
          label="Country"
          value={cc && flag(cc) + ' ' + country(cc)?.name}
          onClear={() => set({ c: '' })}
          onClick={() => pickCountry(c => set({ c }))}
        />
        <Pick
          label="Decade"
          value={d ? d + 's' : ''}
          onClear={() => set({ d: '' })}
          onClick={e =>
            openMenu(
              e.currentTarget,
              [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 1940, 1930, 1920].map(x => ({
                label: x + 's',
                sel: x === d,
                on: () => set({ d: String(x) }),
              })),
            )
          }
        />
        <Pick
          label="Style"
          value={st && WORDS[st]}
          onClear={() => set({ s: '' })}
          onClick={() => pickStyle(s => set({ s }))}
        />
        <Pick
          label="Genre"
          value={g && genre(g)?.name}
          onClear={() => set({ g: '' })}
          onClick={() => pickGenre(g => set({ g }))}
        />
      </div>
      <div class="row" style="margin:14px 0 8px">
        <span class="cap grow num">{plural(ix.length, 'song')}</span>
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
      {ix.length ? (
        <Virtual
          n={ix.length}
          h={66}
          cols={wide ? 2 : 1}
          render={i => {
            const s = L.row(ix[i]);
            return (
              <div key={s.id} style="height:66px;overflow:hidden">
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
      ) : (
        <Empty icon="filter" title="No songs match">
          Take a filter off to see more.
        </Empty>
      )}
    </>
  );
}
function Artists({ L, q, set, t, wide }) {
  const cc = q.c || '',
    sort = q.sort || 'pop',
    A = L.artists;
  const ix = useMemo(() => {
      const f = fold(t),
        ci = cc ? L.ccs.indexOf(cc) : -1,
        fame = i => A.top[i] + 4 * Math.log2(1 + Math.min(60, A.count[i])), // their best known song, and how many we have
        out = [];
      for (let i = 0; i < A.n; i++) {
        if (!A.count[i] || (ci >= 0 && A.cc[i] !== ci) || (f && !L.hayA[i].includes(f))) continue;
        out.push(i);
      }
      out.sort(
        sort === 'pop'
          ? (a, b) => fame(b) - fame(a)
          : sort === 'most'
            ? (a, b) => A.count[b] - A.count[a]
            : (a, b) => (L.hayA[a] < L.hayA[b] ? -1 : 1),
      );
      return out;
    }, [L, t, cc, sort]),
    S = { pop: 'Best known', most: 'Most songs', az: 'A to Z' };
  return (
    <>
      <div class="chips" style="margin-top:12px">
        <span
          class="chip"
          role="button"
          tabIndex={0}
          onClick={e =>
            openMenu(
              e.currentTarget,
              Object.entries(S).map(([k, l]) => ({
                label: l,
                sel: k === sort,
                on: () => set({ sort: k === 'pop' ? '' : k }),
              })),
            )
          }
        >
          <Icon n="sort" />
          {S[sort]}
        </span>
        <Pick
          label="Country"
          value={cc && flag(cc) + ' ' + country(cc)?.name}
          onClear={() => set({ c: '' })}
          onClick={() => pickCountry(c => set({ c }))}
        />
      </div>
      <p class="cap num" style="margin:14px 0 8px">
        {plural(ix.length, 'artist')}
      </p>
      <Virtual
        n={ix.length}
        h={66}
        cols={wide ? 2 : 1}
        render={i => {
          const a = ix[i],
            c = L.ccs[A.cc[a]];
          return (
            <a key={a} class="song" href={'/artist/' + A.id[a]} style="height:66px;grid-template-columns:auto 1fr auto">
              <Art s={{ id: A.id[a], title: A.name[a], art: L.pic(A.song[a]) }} size={52} r={26} />
              <span style="min-width:0">
                <span class="tt">
                  <span>{A.name[a]}</span>
                </span>
                <span class="ar" style="display:block">
                  {[A.alias[a], c && country(c)?.name].filter(Boolean).join(' · ') || ' '}
                </span>
              </span>
              <span class="end num" style="padding-right:4px">
                {A.count[a]}
              </span>
            </a>
          );
        }}
      />
    </>
  );
}
function Genres({ c, q, set, t }) {
  const fam = q.f || '',
    f = fold(t),
    rows = c.genres.filter(
      r => (!fam || r[2] === fam) && (!f || (' ' + fold(r[1]) + ' ' + fold(r[14] || '')).includes(' ' + f)),
    ),
    by = new Map();
  for (const r of rows) (by.get(r[2]) || by.set(r[2], []).get(r[2])).push(r);
  const w = new Map();
  for (const r of c.genres) w.set(r[2], (w.get(r[2]) || 0) + r[10]);
  const fams = [...c.families].sort((a, b) => (w.get(b[0]) || 0) - (w.get(a[0]) || 0)),
    F = fams.filter(x => by.has(x[0]));
  return (
    <>
      <div class="chips" style="margin-top:12px">
        {[['', 'All'], ...fams.map(x => [x[0], x[1]])].map(([k, l]) => (
          <button key={k} class={'chip' + (fam === k ? ' on' : '')} onClick={() => set({ f: k })}>
            {l}
          </button>
        ))}
      </div>
      {F.map(x => (
        <section key={x[0]}>
          <div class="gh" style="margin-left:4px">
            {x[1]}
          </div>
          <div class="group">
            {by
              .get(x[0])
              .sort((a, b) => a[3] - b[3])
              .map(r => (
                <Li
                  key={r[0]}
                  href={'/genre/' + r[0]}
                  title={r[1]}
                  sub={[r[7], fmtYear(r[3])].filter(Boolean).join(', ')}
                  value={r[10] ? r[10].toLocaleString('en') : ''}
                />
              ))}
          </div>
        </section>
      ))}
      {!F.length && <Empty icon="filter" title="No genre by that name" />}
    </>
  );
}
const lum = v => (v ? 0.16 + (v / 9) * 0.84 : 0);
function Places({ c, q, set, t }) {
  const f = fold(t),
    mode = q.view || 'list',
    R = c.countries.filter(r => !f || (' ' + fold(r[1])).includes(' ' + f)),
    dec = [1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020],
    cell = (r, d) => {
      let m = 0,
        s = 0;
      for (let y = d; y < d + 10; y++) {
        const h = heat(r[0], y);
        m = Math.max(m, h);
        s += h;
      }
      return Math.round((m + s / 10) / 2);
    };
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
      {Object.entries(c.regions).map(([k, n]) => {
        const L = R.filter(r => r[2] === k).sort((a, b) => b[5] - a[5]);
        if (!L.length) return null;
        return (
          <section key={k}>
            <div class="gh" style="margin-left:4px">
              {n}
            </div>
            {mode === 'list' ? (
              <div class="group">
                {L.map(r => (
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
                ))}
              </div>
            ) : (
              <div class="cov">
                <div class="covh">
                  <span />
                  {dec.map(d => (
                    <span key={d} class="num">
                      {String(d).slice(2)}
                    </span>
                  ))}
                </div>
                {L.map(r => (
                  <div key={r[0]} class="covr">
                    <a href={'/place/' + r[0]} class="trunc">
                      <Flag iso={r[0]} /> {r[1]}
                    </a>
                    {dec.map(d => {
                      const v = cell(r, d);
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
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
