/* The pieces screens are built from. */
import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { Icon } from './icons.jsx';
import { artUrl, flag } from '../../shared/model.js';
import { back, came } from '../core/router.js';
import { complete, place, genre, songInfo, tick } from '../core/data.js';
import { inStore } from '../../shared/apple.js';
import * as P from '../core/player.js';
import { station } from '../core/station.js';
import { askIn, lately } from '../core/party.js';
import { friends, songItem } from '../core/friends.js';
import { toastMsg, toast, love, loved, copy, dots, share, service, shopOf } from '../core/store.js';

/* ---- artwork, with a drawn sleeve where there is none ---- */
const INKS = [
  ['#d9643a', '#2b1410'],
  ['#d99a2b', '#2a1c08'],
  ['#6f8f4e', '#141d0e'],
  ['#2f8a83', '#081e1d'],
  ['#3f72b5', '#0a1626'],
  ['#7b5bb0', '#170e27'],
  ['#b54a78', '#280d19'],
  ['#8a7a66', '#1d1812'],
];
export const ink = id => {
  let h = 7;
  for (const c of String(id)) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return INKS[h % INKS.length];
};
export function Sleeve({ id, title }) {
  const [a, b] = ink(id),
    w = String(title || '')
      .replace(/[("'“‘¿¡]/g, '')
      .trim(),
    l = [...w][0] || '♪',
    cx = 30 + ((String(id).charCodeAt(1) || 0) % 50);
  return (
    <svg class="sleeve" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="100" fill={a} />
      {[62, 52, 43, 35, 28].map(r => (
        <circle key={r} cx={cx} cy="104" r={r} fill="none" stroke={b} stroke-opacity=".34" stroke-width="1.4" />
      ))}
      <circle cx={cx} cy="104" r="17" fill={b} fill-opacity=".55" />
      <text x="11" y="43" font-size="37" font-weight="700" fill="#fff" fill-opacity=".94" font-family="var(--display)">
        {l.toUpperCase()}
      </text>
    </svg>
  );
}
export function Pic({ src, alt = '', eager }) {
  const [ok, set] = useState(false);
  const r = useRef();
  useLayoutEffect(() => {
    set(false);
    if (r.current?.complete && r.current.naturalWidth) set(true);
  }, [src]);
  return (
    <img
      ref={r}
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      class={ok ? 'seen' : ''}
      onLoad={() => set(true)}
      onError={e => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
}
export function Art({ s, size = 52, r, fluid, eager, children, class: c = '', px }) {
  const [a] = ink(s?.id || '');
  const want = px || (size <= 60 ? 120 : size <= 120 ? 240 : size <= 220 ? 440 : 640);
  return (
    <span
      class={`art ${fluid ? 'fluid' : ''} ${c}`}
      style={{ '--s': size + 'px', '--c': a, ...(r != null ? { '--r': r + 'px' } : {}) }}
    >
      {!s?.art && <Sleeve id={s?.id || ''} title={s?.title} />}
      {s?.art && <Pic key={s.art} src={artUrl(s.art, want)} eager={eager} />}
      {children}
    </span>
  );
}
/* Four covers in a square. With `wide`, on a phone, one large and four small across the whole width. */
export function Mosaic({ songs = [], r, eager, wide }) {
  const seen = new Set(),
    L = [];
  for (const s of songs) {
    const k = s.art;
    if (k && !seen.has(k)) {
      seen.add(k);
      L.push(s);
    }
    if (L.length === (wide ? 5 : 4)) break;
  }
  const use = L.length >= 4 ? L : L.length ? L.slice(0, 1) : songs.slice(0, 1);
  return (
    <span
      class={'mosaic' + (use.length < 4 ? ' one' : use.length > 4 ? ' bento' : '')}
      style={r != null ? { '--r': r + 'px' } : null}
    >
      {use.map(s => (
        <Art key={s.id} s={s} fluid px={use.length < 4 || (wide && use[0] === s) ? 440 : 240} eager={eager} />
      ))}
    </span>
  );
}

/* A person: the first letter of the name, on a colour that is always the same one. `c` where a room has given one. */
const tone = n => [...String(n || '').toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 5) % 8;
export const Face = ({ p, n = p.n, c = p?.c || 0, size = 28, children }) => (
  <span class={'face f' + (p ? c : tone(n))} style={{ '--s': size + 'px' }} aria-hidden="true">
    {[...String(n || '?').trim()][0]?.toUpperCase() || '?'}
    {children}
  </span>
);

/* ---- song rows ---- */
export const Eq = ({ still }) => (
  <span class={'eq' + (still ? ' still' : '')} aria-hidden="true">
    <i />
    <i />
    <i />
    <i />
  </span>
);
export function SongRow({ s, list, i, ctx, rank, end, sub, onClick, note, last }) {
  const now = P.now.value?.id === s.id,
    on = now && P.playing.value,
    mute = P.silent.value.has(s.id) || P.plays(s) === null,
    parts = s.title.length > 34 && s.title.includes(': '); // "The Nutcracker, Op. 71: Miniature Overture": the end tells it apart
  return (
    <div
      class={`song${rank ? ' ranked' : ''}${now ? ' now' : ''}${mute ? ' mute' : ''}${parts ? ' parts' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`${s.title}, ${s.artist}. ${on ? 'Pause' : 'Play'}`}
      onClick={onClick || (() => (now ? P.toggle() : P.play(list || [s], list ? i : 0, ctx)))}
      onKeyDown={e => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
    >
      {rank && <span class="rk">{rank}</span>}
      <Art s={s} size={52}>
        {now ? (
          <span class="ov">
            {P.waiting.value ? <span class="spin" style="border-top-color:#fff" /> : <Eq still={!on} />}
          </span>
        ) : (
          <span class="ov hov">
            <Icon n="play" />
          </span>
        )}
      </Art>
      <span style="min-width:0">
        <span class="tt">
          <span>{s.title}</span>
          {note}
          <Marks s={s} />
        </span>
        <span class="ar" style="display:block">
          {sub ?? [s.artist, s.year || null].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span class="end" onClick={e => e.stopPropagation()}>
        {end}
        <SongMenu s={s} last={last} />
      </span>
    </div>
  );
}
export function SongList({ songs, ctx, ranked, cols, max, end, sub }) {
  const [all, set] = useState(false);
  const L = max && !all ? songs.slice(0, max) : songs;
  return (
    <>
      <div class={'songs' + (cols ? ' cols' : '')}>
        {L.map((s, i) => (
          <SongRow
            key={s.id}
            s={s}
            list={songs}
            i={i}
            ctx={ctx}
            rank={ranked ? s.rank || i + 1 : null}
            end={end?.(s)}
            sub={sub?.(s)}
          />
        ))}
      </div>
      {L.length < songs.length && (
        <button class="btn small wide" style="margin-top:12px" onClick={() => set(true)}>
          Show all {songs.length}
        </button>
      )}
    </>
  );
}
export const SERVICE = { apple: 'Apple Music', spotify: 'Spotify', youtube: 'YouTube', deezer: 'Deezer' };
export const ARCHIVE = 'Internet Archive'; // whole records from before 1926, which play here and nowhere have to be opened
/* Beside a title: that only half a minute of it will be heard, and, for those who want to see it, which services have it. Each keeps its
   place in the row of three, so nobody has to tell the colours apart. */
export function Marks({ s }) {
  useEffect(() => complete([s]), [s.id]);
  const half = P.how.value === 'auto' && P.plays(s) === '';
  if (s.sv === undefined || (!half && !dots.value)) return null;
  const on = ['youtube', 'spotify', 'apple'].filter(k => P.has(k, s));
  return (
    <span class="marks">
      {half && <span class="half">Preview</span>}
      {dots.value && (
        <span
          class="svcs"
          role="img"
          aria-label={
            on.length
              ? 'On ' + on.map(k => SERVICE[k]).join(', ')
              : P.has('archive', s)
                ? 'In the ' + ARCHIVE
                : 'On none of the services'
          }
        >
          {['youtube', 'spotify', 'apple'].map(k => (
            <i key={k} class={'svc ' + (on.includes(k) ? k : '')} />
          ))}
        </span>
      )}
    </span>
  );
}
/* Where the song itself can be opened, the listener's own service first: [{k, label, sub, href}]. `x` is what its file says beyond the
   list's record, and `ap` its address in the listener's own store: '' when it is not sold there, nothing while that is not known. On a
   Mac a web address of Apple Music stays in the browser, so there the app has a line of its own. */
export function doors(s, x, ap) {
  const q = encodeURIComponent(`${s.artist.split(',')[0]} ${s.title}`),
    n = ap === '' ? 0 : x?.ap || s.ap,
    sp = x?.sp || s.sp,
    at = ap || `${shopOf()}/${n ? 'song/' + n : 'search?term=' + q}`,
    ia = x?.ia || s.ia,
    mac = /Mac/.test(navigator.userAgent) && !P.HAND,
    L = {
      apple: [
        mac && n && { label: 'Apple Music, the app', href: 'music://music.apple.com/' + at },
        { label: mac && n ? 'Apple Music in the browser' : '', href: 'https://music.apple.com/' + at, sure: n },
      ],
      spotify: [{ href: 'https://open.spotify.com/' + (sp ? 'track/' + sp : 'search/' + q), sure: sp }],
      youtube: [
        {
          href: s.yt ? 'https://www.youtube.com/watch?v=' + s.yt : 'https://www.youtube.com/results?search_query=' + q,
          sure: s.yt,
        },
      ],
      deezer: [{ href: 'https://www.deezer.com/' + (s.dz ? 'track/' + s.dz : 'search/' + q), sure: s.dz }],
      archive: [ia && { href: 'https://archive.org/details/' + ia.split('/')[0], sure: ia, label: ARCHIVE }],
    };
  return [...new Set([service.value, ...Object.keys(SERVICE), 'archive'])].flatMap(k =>
    L[k].filter(Boolean).map(o => ({
      k,
      ...o,
      label: o.label || SERVICE[k],
      sub: o.label || o.sure ? null : 'A search there',
    })),
  );
}
/* Where an artist has a page of their own, the listener's own service first. `d` is what the library's file says; without their number there it
   is a search. */
export function doorsOf(d) {
  const q = encodeURIComponent(d.name),
    shop = 'https://music.apple.com/' + shopOf(),
    L = {
      apple: d.ap ? `${shop}/artist/${d.ap}` : `${shop}/search?term=${q}`,
      spotify: 'https://open.spotify.com/' + (d.sp ? 'artist/' + d.sp : `search/${q}/artists`),
      youtube: 'https://www.youtube.com/' + (d.yt ? 'channel/' + d.yt : 'results?search_query=' + q),
      deezer: 'https://www.deezer.com/' + (d.dz ? 'artist/' + d.dz : `search/${q}/artist`),
    },
    sure = { apple: d.ap, spotify: d.sp, youtube: d.yt, deezer: d.dz };
  return [...new Set([service.value, ...Object.keys(SERVICE)])].map(k => ({
    k,
    href: L[k],
    label: SERVICE[k],
    sub: sure[k] ? null : 'A search there',
  }));
}
/* What that takes beyond the row of a list: the song's numbers with the services, and its place in the listener's own store at Apple. */
export async function whereabouts(s) {
  const x = /^(ap|dz)\d+$/.test(s.id) ? null : await songInfo(s.id).catch(() => null),
    n = x?.ap || s.ap;
  return [x, n ? await inStore({ ...s, ap: n }, async () => 0, shopOf()).catch(() => undefined) : undefined];
}
/* The same menu for a song wherever it stands. `first` and `last` are what a place adds of its own, each a group. */
export function songMenu(el, s, { first = [], last = [] } = {}) {
  const ours = !/^(ap|dz)\d+$/.test(s.id),
    on = !!loved.value[s.id],
    room = ours && lately();
  openMenu(el, [
    room && { icon: 'people', label: 'Ask the DJ for it', sub: room.title, on: () => askIn(room, s) },
    room && null,
    ...first,
    null,
    { icon: on ? 'heart_fill' : 'heart', label: on ? 'Remove from loved' : 'Love', on: () => love(s) },
    { icon: 'next', label: 'Add to queue', on: () => P.enqueue(s) },
    { icon: 'plus', label: 'Add to a playlist', on: () => import('../views/playlists.jsx').then(m => m.addTo(s)) },
    s.aids?.length > 0 && { icon: 'radio', label: 'Play songs like this', on: () => station(s) },
    null,
    ours && { icon: 'info', label: 'About this song', href: '/song/' + s.id },
    s.aids?.[0] && { icon: 'person', label: s.artist.split(',')[0], href: '/artist/' + s.aids[0] },
    s.cc && {
      icon: 'pin',
      label: `${place(s.cc)}${s.year >= 1900 ? ' in ' + s.year : ''}`,
      href: `/place/${s.cc}${s.year >= 1900 ? '/' + s.year : ''}`,
    },
    null,
    {
      icon: 'ext',
      label: 'Open in…',
      on: () => {
        const rows = (x, ap) => doors(s, x, ap).map(o => ({ ...o, svc: o.k, out: true })),
          renew = openMenu(el, rows());
        whereabouts(s).then(([x, ap]) => renew(rows(x, ap)));
      },
    },
    friends.value.length > 0 && {
      icon: 'comment',
      label: 'Send to a friend',
      on: () => import('../views/friends.jsx').then(m => m.sendTo(songItem(s))),
    },
    ours && {
      icon: 'share',
      label: 'Share',
      on: () => share(location.origin + '/song/' + s.id, `${s.title} by ${s.artist}`),
    },
    ours && {
      icon: 'flag',
      label: 'Something is wrong',
      on: () => openSheet(({ close }) => <ReportSheet s={s} close={close} />),
    },
    null,
    ...last,
  ]);
}
export const SongMenu = ({ s, class: c = 'ib sm', last }) => (
  <button class={c} aria-label={'More for ' + s.title} onClick={e => songMenu(e.currentTarget, s, { last })}>
    <Icon n="more" />
  </button>
);
/* A mistake in the library, said in one tap; words are welcome and not needed. It goes to the owner's list in Admin. */
const WRONG = [
  ['year', 'The year'],
  ['place', 'The country'],
  ['credit', 'The title or the artist'],
  ['sound', 'The recording that plays, or there is none'],
  ['genre', 'The genre'],
  ['other', 'Something else'],
];
function ReportSheet({ s, close }) {
  const [k, set] = useState(''),
    [t, setT] = useState(''),
    [b, busy] = useState(false);
  return (
    <Sheet title="What is wrong?" onClose={close}>
      {shut => (
        <>
          <div class="row" style="margin-bottom:16px">
            <Art s={s} size={46} />
            <span class="grow" style="min-width:0">
              <span class="t trunc" style="display:block;font-weight:600">
                {s.title}
              </span>
              <span class="cap trunc" style="display:block">
                {[s.artist, s.year].filter(Boolean).join(', ')}
              </span>
            </span>
          </div>
          <div class="group" role="radiogroup" aria-label="What is wrong">
            {WRONG.map(([v, l]) => (
              <button key={v} class="li" role="radio" aria-checked={k === v} onClick={() => set(v)}>
                <span class="grow t">{l}</span>
                {k === v && <Icon n="check" style="width:18px;height:18px;color:var(--accent)" />}
              </button>
            ))}
          </div>
          <textarea
            class="ta"
            style="margin-top:14px"
            rows={2}
            maxLength={300}
            value={t}
            placeholder="What it should be, if you know"
            aria-label="What it should be"
            onInput={e => setT(e.currentTarget.value)}
          />
          <button
            class="btn prime wide"
            style="margin-top:14px"
            disabled={!k || b}
            onClick={async () => {
              busy(true);
              try {
                const { sb } = await import('../core/account.js');
                const ok = await sb.rpc('report_song', {
                  song: s.id,
                  title: s.title,
                  artist: s.artist,
                  kind: k,
                  note: t.trim() || null,
                });
                shut();
                toast(ok ? 'Thank you. It will be looked at.' : 'Not taken just now. Try again later.');
              } catch (e) {
                toast(e.message);
              }
              busy(false);
            }}
          >
            Send
          </button>
        </>
      )}
    </Sheet>
  );
}
/* Only the rows near the screen are drawn, so a hundred thousand songs scroll as easily as ten. */
export function Virtual({ n, h, render, cols = 1, end }) {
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
      end?.(z > rows - 60); // its last rows are in sight, or nearly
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

/* ---- controls ---- */
export function Seg({ value, options, onChange, label }) {
  const r = useRef(),
    [p, set] = useState(null);
  useLayoutEffect(() => {
    const el = r.current?.querySelector('[aria-selected=true]');
    if (el) set({ x: el.offsetLeft, w: el.offsetWidth });
  }, [value, options.length]);
  useEffect(() => {
    const f = () => {
      const el = r.current?.querySelector('[aria-selected=true]');
      if (el) set({ x: el.offsetLeft, w: el.offsetWidth });
    };
    const o = new ResizeObserver(f);
    o.observe(r.current);
    return () => o.disconnect();
  }, []);
  return (
    <div class="seg" role="tablist" aria-label={label} ref={r}>
      {p && <i style={{ width: p.w + 'px', transform: `translateX(${p.x}px)` }} />}
      {options.map(([v, t]) => (
        <button key={v} role="tab" aria-selected={v === value} onClick={() => onChange(v)}>
          {t}
        </button>
      ))}
    </div>
  );
}
export const Switch = ({ on, onChange, label }) => (
  <button class="switch" role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)} />
);
/* A filter: its name until something is chosen, then what was chosen and a way to take it off. */
export const Pick = ({ label, value, onClear, onClick }) => (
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
export const Flag = ({ iso }) => (
  <span class="flag" aria-hidden="true">
    {flag(iso)}
  </span>
);
export const Spin = () => <span class="spin" role="status" aria-label="Loading" />;
export const Skeleton = ({ n = 6 }) => (
  <div aria-hidden="true">
    {Array.from({ length: n }, (_, i) => (
      <div key={i} class="row" style="padding:7px 0">
        <span class="sk" style="width:52px;height:52px;flex:none" />
        <span class="grow">
          <span class="sk" style={`display:block;height:14px;width:${48 + ((i * 17) % 34)}%`} />
          <span class="sk" style={`display:block;height:12px;margin-top:8px;width:${28 + ((i * 23) % 26)}%`} />
        </span>
      </div>
    ))}
  </div>
);
export const Empty = ({ icon = 'note', title, children }) => (
  <div class="empty">
    <Icon n={icon} class="pic" />
    <div class="h3">{title}</div>
    <p class="sub" style="max-width:34ch">
      {children}
    </p>
  </div>
);
export const Sec = ({ title, href, more, children, action, style }) => (
  <section class="sec" style={style}>
    <header>
      <h2 class="h2">{title}</h2>
      {action}
      {href && <a href={href}>{more || 'See all'}</a>}
    </header>
    {children}
  </section>
);
/* The Wikipedia articles a text was written from. "es:Bolero" is the Spanish one. */
export const Sources = ({ list }) =>
  list?.length > 0 && (
    <p class="gf srcs">
      {list.length > 1 ? 'Sources, all on Wikipedia: ' : 'Source: Wikipedia, '}
      {list.map((x, k) => {
        const [, lang = 'en', t] = /^(?:([a-z]{2,3}):)?(.+)$/.exec(x);
        return (
          <span key={x}>
            {k > 0 && ', '}
            <a
              target="_blank"
              rel="noopener"
              href={`https://${lang}.wikipedia.org/wiki/${encodeURIComponent(t.replaceAll(' ', '_'))}`}
            >
              {t.replace(/ \([^()]*\)$/, '')}
            </a>
            {lang !== 'en' && ` in ${new Intl.DisplayNames(['en'], { type: 'language' }).of(lang)}`}
          </span>
        );
      })}
      .
    </p>
  );
export function Top({ title, eyebrow, onBack, backTo, children, small }) {
  return (
    <>
      <div class="top">
        {(onBack || backTo != null) && (
          <button
            class="ib fill sm"
            style="width:38px;height:38px;border-radius:19px"
            aria-label="Back"
            onClick={onBack || (() => back(backTo))}
          >
            <Icon n="back" />
          </button>
        )}
        <div class="grow">{small && <div class="h3 trunc">{small}</div>}</div>
        {children}
      </div>
      {eyebrow && <div class="eyebrow">{eyebrow}</div>}
      {title && (
        <h1 class="big" style="margin-bottom:14px">
          {title}
        </h1>
      )}
    </>
  );
}
export const GenreChip = ({ id }) => {
  const g = genre(id);
  return g ? (
    <a class="chip" href={'/genre/' + id}>
      {g.name}
    </a>
  ) : null;
};
export const Li = ({ icon, tint, title, sub, value, href, onClick, chev, children, out, ind }) => {
  const T = href ? 'a' : onClick ? 'button' : 'div';
  return (
    <T
      class="li"
      href={href}
      onClick={onClick}
      {...(out ? { target: '_blank', rel: 'noopener' } : {})}
      style={{ '--ind': ind || (icon ? '59px' : '16px') }}
    >
      {icon && (
        <span class="ico" style={{ '--tint': tint }}>
          <Icon n={icon} />
        </span>
      )}
      <span class="grow">
        <span class="t" style="display:block">
          {title}
        </span>
        {sub && (
          <span class="cap" style="display:block">
            {sub}
          </span>
        )}
      </span>
      {value != null && <span class="v">{value}</span>}
      {children}
      {(chev ?? !!href) && <Icon n="chev" class="chev" />}
    </T>
  );
};

/* A long list in closed groups: [{id, name, sub, n, rows}]. A tap opens one in its place, and its head stays in sight while its rows
   go by, so it can be closed from anywhere. `open` holds the ids of the open ones; with `all` every group is open and only named. */
export function Fold({ groups, open, set, row, all }) {
  const box = useRef();
  useEffect(() => {
    if (all || came.back || open.length !== 1) return;
    const n = box.current?.querySelector('section.on');
    if (n && n.getBoundingClientRect().top > innerHeight * 0.6) n.scrollIntoView({ block: 'start' });
  }, []);
  const tap = (g, on, n) => {
    set(on ? open.filter(x => x !== g.id) : [...open, g.id]);
    if (on)
      requestAnimationFrame(() => {
        if (n.getBoundingClientRect().top < n.firstElementChild.offsetHeight) n.scrollIntoView({ block: 'nearest' });
      });
  };
  return (
    <div class="group fold" ref={box}>
      {groups.map(g => {
        const on = all || open.includes(g.id);
        return (
          <section key={g.id} class={on ? 'on' : ''}>
            {all ? (
              <div class="li hd all">
                <span class="grow cap">{g.name}</span>
              </div>
            ) : (
              <button class="li hd" aria-expanded={on} onClick={e => tap(g, on, e.currentTarget.parentElement)}>
                <span class="grow">
                  <span class="t">{g.name}</span>
                  {g.sub && <span class="cap trunc">{g.sub}</span>}
                </span>
                <span class="v">{g.n}</span>
                <Icon n="chev" class="chev" />
              </button>
            )}
            {on && <div class="in">{g.rows.map(row)}</div>}
          </section>
        );
      })}
    </div>
  );
}

/* ---- sheets, menus, messages ---- */
export const sheet = signal(null);
export const openSheet = (render, opts = {}) => {
  sheet.value = { render, opts, k: Math.random() };
};
export const closeSheet = () => {
  sheet.value = null;
};
/* `head` stays in its place above what scrolls: a search field, say. */
export function Sheet({ title, onClose, children, action, head }) {
  const [on, set] = useState(false),
    box = useRef(),
    d = useRef(null);
  const shut = () => {
    set(false);
    setTimeout(onClose, 300);
  };
  useEffect(() => {
    const f = document.activeElement;
    requestAnimationFrame(() => requestAnimationFrame(() => set(true)));
    const k = e => {
      if (e.key === 'Escape') shut();
    };
    addEventListener('keydown', k);
    document.documentElement.style.overflow = 'hidden';
    box.current?.focus({ preventScroll: true });
    /* The keyboard of a phone lies over the page and does not tell the layout, so the sheet stands on it and keeps to what is left. */
    const v = window.visualViewport,
      fit = () => {
        const under = document.documentElement.clientHeight - v.offsetTop - v.height,
          up = under > 80;
        box.current?.classList.toggle('typing', up);
        box.current?.style.setProperty('--kb', (up ? under : 0) + 'px');
        box.current?.style.setProperty('--left', v.height + 'px');
      };
    v?.addEventListener('resize', fit);
    v?.addEventListener('scroll', fit);
    if (v) fit();
    return () => {
      v?.removeEventListener('resize', fit);
      v?.removeEventListener('scroll', fit);
      removeEventListener('keydown', k);
      document.documentElement.style.overflow = '';
      f?.focus?.({ preventScroll: true });
    };
  }, []);
  const drag = {
    onPointerDown: e => {
      d.current = e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
      box.current.style.transition = 'none';
    },
    onPointerMove: e => {
      if (d.current != null) box.current.style.transform = `translateY(${Math.max(0, e.clientY - d.current)}px)`;
    },
    onPointerUp: e => {
      const y = e.clientY - d.current;
      d.current = null;
      box.current.style.transition = '';
      box.current.style.transform = '';
      if (y > 90) shut();
    },
  };
  return createPortal(
    <>
      <div class={'veil' + (on ? ' in' : '')} onClick={shut} />
      <div
        class={'sheet' + (on ? ' in' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={box}
        style="outline:0"
      >
        <div class="grab" {...drag} />
        <div class="sh">
          <div class="h2 grow trunc">{title}</div>
          {action}
          <button class="x" aria-label="Close" onClick={shut}>
            <Icon n="x" />
          </button>
        </div>
        {head && <div class="sf">{head}</div>}
        <div class="sb">{typeof children === 'function' ? children(shut) : children}</div>
      </div>
    </>,
    document.body,
  );
}
export function SheetHost() {
  const s = sheet.value;
  return s ? <s.render key={s.k} close={closeSheet} {...s.opts} /> : null;
}
const menu = signal(null),
  /* `null` is a line between groups; whatever else is empty was left out by a condition */
  tidy = items =>
    items
      .filter(x => x || x === null)
      .filter((x, i, L) => x !== null || (i > 0 && i < L.length - 1 && L[i - 1] !== null));
/* Returns a way to renew the rows while this menu is still the one that is open. */
export function openMenu(el, items) {
  const m = { r: el.getBoundingClientRect(), items: tidy(items) };
  menu.value = m;
  let now = m;
  return next => {
    if (menu.value === now) menu.value = now = { ...m, items: tidy(next) };
  };
}
export function MenuHost() {
  const m = menu.value,
    r = useRef(),
    [p, set] = useState(null);
  useLayoutEffect(() => {
    if (!m) {
      set(null);
      return;
    }
    const b = r.current.getBoundingClientRect(),
      w = r.current.offsetWidth,
      h = r.current.offsetHeight,
      up = m.r.bottom + h + 12 > innerHeight && m.r.top > h,
      x = Math.max(10, Math.min(innerWidth - w - 10, m.r.right - w));
    set({
      left: x,
      top: up ? m.r.top - h - 6 : Math.min(m.r.bottom + 6, innerHeight - h - 10),
      ox: m.r.right - x + 'px',
      oy: up ? '100%' : '0',
    });
  }, [m]);
  useEffect(() => {
    if (!m) return;
    const f = () => {
        menu.value = null;
      },
      k = e => e.key === 'Escape' && f();
    addEventListener('scroll', f, { passive: true });
    addEventListener('keydown', k);
    return () => {
      removeEventListener('scroll', f);
      removeEventListener('keydown', k);
    };
  }, [m]);
  if (!m) return null;
  return (
    <>
      <div
        style="position:fixed;inset:0;z-index:79"
        onClick={() => {
          menu.value = null;
        }}
      />
      <div
        class="menu glass"
        role="menu"
        ref={r}
        style={p ? { left: p.left + 'px', top: p.top + 'px', '--ox': p.ox, '--oy': p.oy } : { visibility: 'hidden' }}
      >
        {m.items.map((x, i) =>
          x === null ? (
            <hr key={i} />
          ) : x.href ? (
            <a
              key={i}
              role="menuitem"
              href={x.href}
              {...(x.out ? { target: '_blank', rel: 'noopener' } : {})}
              onClick={() => {
                menu.value = null;
                P.open.value = false;
              }}
            >
              {x.icon && <Icon n={x.icon} />}
              {x.svc && <i class={'svc ' + x.svc} />}
              <span class="grow">
                <span class="trunc" style="display:block">
                  {x.label}
                </span>
                {x.sub && <small>{x.sub}</small>}
              </span>
            </a>
          ) : (
            <button
              key={i}
              role="menuitem"
              class={x.sel ? 'on' : ''}
              style={x.danger ? 'color:var(--no)' : ''}
              onClick={() => {
                menu.value = null;
                x.on();
              }}
            >
              {x.icon && <Icon n={x.icon} />}
              <span class="grow">
                <span class="trunc" style="display:block">
                  {x.label}
                </span>
                {x.sub && <small>{x.sub}</small>}
              </span>
              {x.sel && <Icon n="check" />}
            </button>
          ),
        )}
      </div>
    </>
  );
}
export function ToastHost() {
  const m = toastMsg.value,
    [l, set] = useState(null);
  useEffect(() => {
    if (m) set(m.t);
  }, [m]);
  return (
    <div class={'toast glass' + (m ? ' in' : '') + (m?.act ? ' act' : '')} role="status">
      {m?.t || l}
      {m?.act && (
        <button
          onClick={() => {
            toastMsg.value = null;
            m.act[1]();
          }}
        >
          {m.act[0]}
        </button>
      )}
    </div>
  );
}
export const ServiceMenu = e =>
  openMenu(
    e.currentTarget,
    Object.entries(SERVICE).map(([k, l]) => ({
      label: l,
      sel: service.value === k,
      on: () => {
        service.value = k;
      },
    })),
  );
export { copy, share };
/* The keyboard of a phone lies over the page and does not tell the layout, so a screen that is full height keeps to
   what is left. */
export function useKeyboard(box) {
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const fit = () => {
      const el = box.current,
        up = document.documentElement.clientHeight - v.height > 80;
      if (!el) return;
      el.classList.toggle('typing', up);
      el.style.top = up ? v.offsetTop + 'px' : '';
      el.style.height = up ? v.height + 'px' : '';
    };
    v.addEventListener('resize', fit);
    v.addEventListener('scroll', fit);
    fit();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      v.removeEventListener('resize', fit);
      v.removeEventListener('scroll', fit);
      document.documentElement.style.overflow = '';
    };
  }, []);
}
/* A section that waits until it is nearly on screen before it asks for its data. */
/* Whether something has come near the screen, or in a row that is moved sideways near the part of it one sees: until then it loads
   nothing. */
export function useNear(margin = '500px') {
  const r = useRef(),
    [on, set] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(
      e => {
        if (e.some(x => x.isIntersecting)) {
          set(true);
          o.disconnect();
        }
      },
      { root: r.current.closest('.rail'), rootMargin: margin },
    );
    o.observe(r.current);
    return () => o.disconnect();
  }, []);
  return [r, on];
}
export function Lazy({ h = 200, children }) {
  const [r, on] = useNear();
  return (
    <div ref={r} style={on ? null : `min-height:${h}px`}>
      {on ? children() : null}
    </div>
  );
}
export function useLoad(f, deps) {
  const [v, set] = useState({ on: true });
  useEffect(() => {
    let live = true;
    set(o => ({ ...o, on: true }));
    Promise.resolve()
      .then(f)
      .then(d => live && set({ d, on: false }))
      .catch(e => live && set({ e, on: false }));
    return () => {
      live = false;
    };
  }, deps);
  return v;
}
