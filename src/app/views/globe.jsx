/* The globe screen: turn it, tune the year, tap a country, hear it. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { Globe, countryGrid } from '../ui/globe.js';
import { Dial } from '../ui/dial.jsx';
import { Icon } from '../ui/icons.jsx';
import { Art, Flag, Seg, Spin, Eq, openSheet, Sheet, share } from '../ui/kit.jsx';
import { core, country, heat, decade, genre } from '../core/data.js';
import { made, charted, decadeOf, NOW, flag } from '../../shared/model.js';
import { year, toast, shape, plural } from '../core/store.js';
import { at, go } from '../core/router.js';
import * as P from '../core/player.js';
import { track } from '../core/track.js';
import { PlaceBody } from './place.jsx';

/* Where the songs of a place and year come from: made there first, then what was on the charts there. */
export async function listFor(iso, y, want = 40) {
  const d = await decade(iso, decadeOf(y));
  let L = made(d, y, { want });
  if (L.length < 8) {
    const c = charted(d, y),
      have = new Set(L.map(s => s.id));
    L = L.concat(c.filter(s => !have.has(s.id)));
  }
  if (L.length < 6) {
    const e = await Promise.all([decade(iso, decadeOf(y) - 10), decade(iso, decadeOf(y) + 10)]);
    const have = new Set(L.map(s => s.id));
    for (const x of e)
      for (const s of made(x, y, { near: 9, want: 14 }))
        if (!have.has(s.id)) {
          have.add(s.id);
          L.push(s);
        }
  }
  return L;
}
export const placeCtx = (iso, y) => ({
  quick: true, // see `play` in core/player.js
  kind: 'place',
  iso,
  year: y,
  title: `${country(iso)?.name}, ${y}`,
  href: `/place/${iso}/${y}`,
});
export async function playPlace(iso, y) {
  const L = await listFor(iso, y);
  if (!L.length) {
    toast('Nothing here for ' + y + ' yet');
    return [];
  }
  P.play(L, 0, placeCtx(iso, y), true);
  return L;
}

/* A surprise worth hearing: weighted toward places with a full list, and never the same region twice running. */
let lastReg = '';
export function surprise() {
  const c = core.value,
    C = [];
  for (const r of c.countries) {
    const o = c.cty[r[0]];
    if (o.region === lastReg) continue;
    for (let k = 40; k < o.years.length; k += 1) {
      const h = +o.years[k];
      if (h >= 4) C.push([o.id, c.y0 + k, (h - 2) * (o.region === 'eur' || o.region === 'nam' ? 0.55 : 1.25)]);
    }
  }
  const by = new Map();
  for (const x of C) by.set(x[0], (by.get(x[0]) || 0) + x[2]);
  /* each country gets a turn, big archives do not crowd out small ones */ const W = C.map(
    x => x[2] / Math.pow(by.get(x[0]), 0.72),
  );
  let t = W.reduce((a, b) => a + b, 0) * Math.random();
  let i = 0;
  while (i < W.length - 1 && (t -= W[i]) > 0) i++;
  const p = C[i] || ['JM', 1976];
  lastReg = c.cty[p[0]].region;
  return { iso: p[0], year: p[1] };
}
export const heatArray = y => {
  const c = core.value,
    a = new Float32Array(256);
  for (const r of c.countries) a[c.cty[r[0]].i + 1] = Math.pow(heat(r[0], y) / 9, 0.85);
  return a;
};
export const zoomFor = iso => {
  const c = country(iso);
  return c?.zoom || 2.2;
};

/* Names and sleeves that float over the globe. They are ordinary elements moved each frame, so they are sharp and can be tapped. */
const OVER = '.gy b, .gy span, .gtop button, .gpanel, .gspin, .whole.small';
function Pins({ g, items, onPick, sel }) {
  const box = useRef(),
    els = useRef(new Map());
  useEffect(() => {
    if (!g.current) return;
    let over = [],
      asked = 0;
    const place = G => {
      /* what lies over the globe, and so must not have a name under it; looked at a few times a second, because looking is slow */
      const now = performance.now();
      if (now - asked > 200) {
        asked = now;
        over = [...document.querySelectorAll(OVER)].map(e => e.getBoundingClientRect());
      }
      const at = box.current.getBoundingClientRect(),
        taken = [];
      for (const it of items) {
        const el = els.current.get(it.k);
        if (!el) continue;
        const p = G.project(it.lat, it.lon),
          half = Math.max(24, Math.min(48, it.name.length * 3.4)), // how far the name reaches to each side
          x = p.x + at.left,
          y = p.y + at.top;
        let on = p.front && G.z >= (it.min || 0) && p.y > G.pad.t - 20 && p.y < G.h + 20;
        if (on)
          for (const r of over)
            if (x + half > r.left && x - half < r.right && y + 38 > r.top && y - 26 < r.bottom) {
              on = false;
              break;
            }
        if (on && it.k !== sel)
          for (const t of taken)
            if (Math.abs(t[0] - p.x) < Math.max(64, half + t[2] + 6) && Math.abs(t[1] - p.y) < 56) {
              on = false;
              break;
            }
        if (on) taken.push([p.x, p.y, half]);
        el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`;
        /* it fades towards the rim of the globe, and at the side of the screen before its name would be cut */
        const side = (Math.min(p.x, G.w - p.x) - half * 0.6) / (half * 0.4 + 4),
          o = on ? Math.max(0, Math.min(1, (p.z - 0.28) * 5, side)) : 0;
        el.style.opacity = o;
        el.style.pointerEvents = o > 0.4 ? 'auto' : 'none';
      }
    };
    g.current.opt.onFrame = place;
    place(g.current);
  }, [items, sel]);
  return (
    <div class="pins" ref={box}>
      {items.map(it => (
        <button
          key={it.k}
          ref={e => {
            e ? els.current.set(it.k, e) : els.current.delete(it.k);
          }}
          class={'pin' + (it.k === sel ? ' sel' : '')}
          onClick={() => onPick(it)}
        >
          {it.song ? <Art s={it.song} size={44} r={12} /> : <i style={it.color ? { background: it.color } : null} />}
          <b>{it.name}</b>
        </button>
      ))}
    </div>
  );
}

const layer = signal('songs');
/* Where the globe sits: clear of the panel, which lies below it, or beside it on a phone held sideways. */
const PAD = { wide: { t: 40, b: 210 }, flat: { t: 6, b: 62, x: -190 }, tall: { t: 96, b: 300 } };
export function GlobeView() {
  const c = core.value,
    cv = useRef(),
    g = useRef(null),
    q = at.value.q,
    y = year.value,
    [sel, setSel] = useState(q.p && country(q.p) ? q.p : ''),
    [songs, setSongs] = useState(null),
    [tops, setTops] = useState([]),
    [full, setFull] = useState(false),
    sy = useRef(y);
  const form = shape.value,
    wide = form === 'wide';
  useEffect(() => {
    const Y = parseInt(q.y, 10);
    if (Y >= 1900 && Y <= NOW) year.value = Y;
    const s0 = sel && country(sel);
    const G = (g.current = new Globe(cv.current, {
      lon: s0 ? s0.lon : -20,
      lat: s0 ? s0.lat : 16,
      z: s0 ? zoomFor(sel) * 0.9 : wide ? 0.84 : 0.98,
      minZ: wide ? 0.7 : 0.8,
      maxZ: 12,
      light: false,
      spin: s0 ? 0 : 2.2,
      pad: PAD[form],
      onTap: async p => {
        if (!p) return;
        const gr = await countryGrid(),
          i = gr.near(p.lat, p.lon),
          r = i && c.countries[i - 1];
        if (r) pick(r[0]);
        else setSel('');
      },
    }));
    if (G.failed) return;
    G.hover = async p => {
      if (shape.value !== 'wide') return;
      const w = G.pick(...p),
        gr = w && (await countryGrid()),
        i = w ? gr.at(w.lat, w.lon) : 0;
      if (i !== G.hov) {
        G.hov = i;
        cv.current && (cv.current.style.cursor = i ? 'pointer' : 'grab');
        G.wake();
      }
    };
    G.setHeat(heatArray(year.value));
    return () => G.destroy();
  }, []);
  useEffect(() => {
    const G = g.current;
    if (!G || G.failed) return;
    G.pad = PAD[form];
    G.size();
  }, [form]);
  useEffect(() => {
    const G = g.current;
    if (!G || G.failed) return;
    G.setHeat(layer.value === 'genres' ? new Float32Array(256) : heatArray(y));
    G.setPoints(layer.value === 'songs' ? cityDots(y) : []);
  }, [y, layer.value]);
  useEffect(() => {
    const G = g.current;
    if (!G || G.failed) return;
    G.sel = sel ? c.cty[sel].i + 1 : 0;
    G.wake();
    const u = new URLSearchParams();
    if (sel) u.set('p', sel);
    u.set('y', y);
    go('/globe?' + u, { quiet: true });
  }, [sel, y]);
  /* the chosen country's songs, a moment after the dial stops */
  useEffect(() => {
    if (!sel) {
      setSongs(null);
      return;
    }
    let live = true;
    const t = setTimeout(() => listFor(sel, y).then(L => live && setSongs(L)), 90);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [sel, y]);
  /* sleeves for the places with most to hear this year */
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const R = c.countries
          .map(r => [r[0], heat(r[0], y)])
          .filter(x => x[1] > 2)
          .sort((a, b) => b[1] - a[1]),
        reg = {},
        use = [];
      for (const [i] of R) {
        const k = c.cty[i].region;
        if ((reg[k] = (reg[k] || 0) + 1) <= 4) use.push(i);
        if (use.length >= 26) break;
      }
      const L = await Promise.all(
        use.map(async i => {
          try {
            const d = await decade(i, decadeOf(y)),
              m = made(d, y, { want: 6 });
            return { k: i, song: m.find(s => s.art) || m[0] };
          } catch (e) {
            return null;
          }
        }),
      );
      if (live) setTops(L.filter(x => x?.song));
    }, 420);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [y]);
  const pins = useMemo(() => {
    if (layer.value === 'genres')
      return c.genres
        .filter(r => r[3] <= y && (r[4] == null || r[4] >= y - 3) && r[5] != null)
        .sort((a, b) => a[11] - b[11] || b[12] - a[12])
        .slice(0, 150)
        .map(r => ({
          k: 'g:' + r[0],
          name: r[1],
          lat: r[5],
          lon: r[6],
          color: c.fam[r[2]]?.color,
          min: r[11] > 1 ? 1.5 : 0,
          genre: r[0],
        }));
    const L = tops.map(t => ({
      k: t.k,
      name: c.cty[t.k].name,
      lat: c.cty[t.k].lat,
      lon: c.cty[t.k].lon,
      song: t.song,
    }));
    if (sel && !L.some(x => x.k === sel))
      L.unshift({
        k: sel,
        name: c.cty[sel].name,
        lat: c.cty[sel].lat,
        lon: c.cty[sel].lon,
        song: songs?.find(s => s.art) || songs?.[0],
      });
    return L.sort((a, b) => (b.k === sel) - (a.k === sel));
  }, [tops, sel, songs, y, layer.value]);
  function pick(iso, z) {
    setSel(iso);
    const o = country(iso);
    g.current?.fly?.({ lat: o.lat, lon: o.lon, z: z || Math.max(zoomFor(iso), Math.min(g.current.z, 6)) }, 1100);
    track('place', { p: iso, y: year.value });
  }
  async function spin() {
    const s = surprise();
    layer.value = 'songs';
    year.value = s.year;
    setSel(s.iso);
    const o = country(s.iso);
    g.current?.fly?.({ lat: o.lat, lon: o.lon, z: Math.min(zoomFor(s.iso), 3) }, 2100);
    playPlace(s.iso, s.year);
    track('random', { p: s.iso, y: s.year });
  }
  const o = sel && country(sel),
    ctx = P.context.value,
    mine = ctx?.kind === 'place' && ctx.iso === sel && ctx.year === y && P.now.value;
  return (
    <div class="gv dark">
      <canvas ref={cv} class="gcv" aria-label="Globe. Drag to turn it, tap a country to choose it." />
      {g.current?.failed ? (
        <div class="empty" style="position:absolute;inset:20% 0 auto">
          <div class="h3">This browser cannot draw the globe</div>
          <a class="btn small" href="/library/places">
            Choose a place from the list
          </a>
        </div>
      ) : (
        <Pins g={g} items={pins} sel={sel} onPick={it => (it.genre ? go('/genre/' + it.genre) : pick(it.k))} />
      )}
      <div class="gtop">
        <div class="gy">
          <b class="num">{y}</b>
          <span>
            {o ? (
              <>
                <Flag iso={sel} /> {o.name}
              </>
            ) : layer.value === 'genres' ? (
              'Where each genre began'
            ) : (
              'Tap a country, or spin'
            )}
          </span>
        </div>
        <div class="grow" />
        <button
          class="ib glass"
          aria-label="What the globe shows"
          onClick={() => {
            layer.value = layer.value === 'songs' ? 'genres' : 'songs';
            toast(layer.value === 'songs' ? 'Songs, by country' : 'Genres, where they began');
          }}
        >
          <Icon n={layer.value === 'songs' ? 'layers' : 'guitar'} />
        </button>
        <button
          class="ib glass"
          aria-label="Whole Earth"
          onClick={() => {
            setSel('');
            g.current?.fly?.({ lat: 16, lon: g.current.lon, z: wide ? 0.84 : 0.98 }, 900);
          }}
        >
          <Icon n="globe" />
        </button>
      </div>
      <div class="gbot">
        <div class="gpanel glass">
          {o ? (
            <div class="gcard">
              {songs?.length ? (
                <>
                  <button
                    class="gplay"
                    aria-label={mine && P.playing.value ? 'Pause' : 'Play'}
                    onClick={() => (mine ? P.toggle() : playPlace(sel, y))}
                  >
                    <Art s={mine ? P.now.value : songs.find(s => s.art) || songs[0]} size={58} r={14} px={160}>
                      <span
                        class="ov"
                        style="position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.34);color:#fff;border-radius:inherit"
                      >
                        {mine && P.playing.value ? <Eq /> : <Icon n="play" style="width:22px;height:22px" />}
                      </span>
                    </Art>
                  </button>
                  <button class="grow" onClick={() => setFull(true)} style="min-width:0">
                    <div class="h3 trunc">
                      {o.name}, {y}
                    </div>
                    <div class="cap trunc">
                      {mine
                        ? `${P.now.value.title} · ${P.now.value.artist}`
                        : songs
                            .slice(0, 3)
                            .map(s => s.artist.split(',')[0])
                            .filter((x, i, L) => L.indexOf(x) === i)
                            .join(', ')}
                    </div>
                  </button>
                  <button class="btn small" onClick={() => setFull(true)}>
                    Songs
                  </button>
                </>
              ) : songs ? (
                <div class="grow">
                  <div class="h3">
                    {o.name}, {y}
                  </div>
                  <div class="cap">Nothing collected here for this year. Turn the dial.</div>
                </div>
              ) : (
                <div class="row grow" style="height:58px">
                  <Spin />
                  <span class="cap">Tuning in to {o.name}…</span>
                </div>
              )}
            </div>
          ) : (
            <div class="gcard">
              <div class="grow">
                <div class="h3">{layer.value === 'genres' ? `${plural(begun(y), 'genre')} by ${y}` : plays(y)}</div>
                <div class="cap">
                  {layer.value === 'genres'
                    ? 'Each stands where it began'
                    : 'The brighter a country, the more there is to hear'}
                </div>
              </div>
              <button class="btn prime small" onClick={spin} style="min-height:42px;border-radius:21px;padding:0 18px">
                <Icon n="dice" />
                Spin
              </button>
            </div>
          )}
          <Dial
            value={y}
            onChange={v => {
              year.value = v;
            }}
            onSettle={v => {
              if (sel && ctx?.kind === 'place' && ctx.iso === sel && P.playing.value && ctx.year !== v)
                playPlace(sel, v);
            }}
            heat={sel ? k => heat(sel, k) : null}
            height={86}
          />
        </div>
        {o && (
          <button class="btn small gspin glass" onClick={spin}>
            <Icon n="dice" />
            Spin again
          </button>
        )}
      </div>
      {full && o && (
        <Sheet
          title={
            <span>
              <Flag iso={sel} /> {o.name}
            </span>
          }
          onClose={() => setFull(false)}
          action={
            <button
              class="ib sm"
              aria-label="Share"
              onClick={() => share(`${location.origin}/place/${sel}/${y}`, `${o.name}, ${y}`)}
            >
              <Icon n="share" />
            </button>
          }
        >
          <PlaceBody
            iso={sel}
            y={y}
            setY={v => {
              year.value = v;
            }}
            sheet
          />
        </Sheet>
      )}
    </div>
  );
}
const begun = y => core.value.genres.filter(r => r[3] <= y && r[5] != null).length;
const plays = y => {
  const c = core.value;
  let n = 0;
  for (const r of c.countries) if (heat(r[0], y)) n++;
  return `${n} countries in ${y}`;
};
/* Cities where the artists of the time come from. */
export function cityDots(y) {
  const c = core.value,
    k = Math.floor((y - 1900) / 10),
    out = [];
  for (const r of c.cities || []) {
    const n = r[4][k] || 0;
    if (n) out.push([r[2], r[3], Math.min(1, 0.1 + Math.sqrt(n) / 11)]);
  }
  return out;
}
