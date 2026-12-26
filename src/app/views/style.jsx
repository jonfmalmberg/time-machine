/* Your style: what somebody loves as one picture, to look at and to send. It is drawn here, on the device (core/style.js). */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Empty, Flag, GenreChip, Sec, Skeleton, Spin, Top, useLoad } from '../ui/kit.jsx';
import { palette } from '../ui/player.jsx';
import { fill, genre, place, tick } from '../core/data.js';
import { styleOf } from '../core/style.js';
import { profile } from '../core/account.js';
import { plural, toast } from '../core/store.js';
import { track } from '../core/track.js';
import { artUrl, flag } from '../../shared/model.js';

const W = 1080,
  H = 1350,
  M = 72; // the picture's size and margin: four to five, as phones like it
const UI = "'Inter var', -apple-system, system-ui, sans-serif";
const load = src =>
  new Promise(ok => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });
const box = (g, x, y, w, h, r) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};
/* Text that gives way in size before it runs over the edge. */
function fit(g, t, x, y, size, max, weight = 700) {
  do g.font = `${weight} ${size}px ${UI}`;
  while (g.measureText(t).width > max && (size -= 2) > 20);
  g.fillText(t, x, y);
  return size;
}
/* The five covers of the songs that weigh most, no two by one artist. */
async function covers(S) {
  const by = new Set(),
    out = [];
  for (const s of S.songs) {
    if (out.length > 4) break;
    if (by.has(s.artist)) continue;
    await fill(s).catch(() => {});
    const i = s.art && (await load(artUrl(s.art, 300)));
    if (i) (by.add(s.artist), out.push(i));
  }
  return out;
}
async function paint(c, S, name) {
  await Promise.all([700, 600, 500].map(w => document.fonts.load(`${w} 40px 'Inter var'`))).catch(() => {});
  const [I, wash] = await Promise.all([covers(S), fill(S.songs[0]).then(palette, () => null)]),
    g = c.getContext('2d'),
    [a, b] = wash || ['rgb(150,84,20)', 'rgb(70,60,140)'],
    glow = (x, y, r, col) => {
      const G = g.createRadialGradient(x, y, 0, x, y, r);
      G.addColorStop(0, col.replace('rgb', 'rgba').replace(')', ',.62)'));
      G.addColorStop(1, col.replace('rgb', 'rgba').replace(')', ',0)'));
      g.fillStyle = G;
      g.fillRect(0, 0, W, H);
    };
  c.width = W;
  c.height = H;
  g.fillStyle = '#0c0b0d';
  g.fillRect(0, 0, W, H);
  glow(120, 60, 980, a);
  glow(1000, 330, 820, b);
  g.textBaseline = 'alphabetic';
  /* whose, and where it lives */
  g.fillStyle = 'rgba(255,255,255,.72)';
  fit(g, name ? `${name}'s music lives in` : 'My music lives in', M, 150, 42, W - 2 * M, 500);
  g.fillStyle = '#fff';
  const P = place(S.home.cc);
  g.font = `400 104px ${UI}`;
  g.fillText(flag(S.home.cc), M - 6, 282);
  fit(g, P, M + 146, 280, 124, W - 2 * M - 146);
  if (S.home.d) {
    const G = g.createLinearGradient(M, 0, 760, 0);
    G.addColorStop(0, '#ffc661');
    G.addColorStop(1, '#f07a14');
    g.fillStyle = G;
    fit(g, `the ${S.home.d}s`, M, 416, 124, W - 2 * M);
  }
  /* the songs */
  const n = Math.max(1, I.length),
    gap = 18,
    s = Math.min(190, (W - 2 * M - gap * (n - 1)) / n);
  I.forEach((i, k) => {
    const x = M + k * (s + gap);
    g.save();
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = 34;
    g.shadowOffsetY = 14;
    box(g, x, 480, s, s, 26);
    g.fillStyle = '#222';
    g.fill();
    g.restore();
    g.save();
    box(g, x, 480, s, s, 26);
    g.clip();
    g.drawImage(i, x, 480, s, s);
    g.restore();
  });
  /* a bar for every decade */
  const D = new Map(S.dec),
    from = Math.min(...D.keys(), 1960),
    all = Array.from({ length: (Math.max(...D.keys(), 2020) - from) / 10 + 1 }, (_, i) => from + i * 10),
    top = Math.max(...D.values()),
    bw = (W - 2 * M - 12 * (all.length - 1)) / all.length,
    base = 976;
  all.forEach((d, i) => {
    const v = D.get(d) || 0,
      h = v ? 14 + 222 * (v / top) : 6,
      x = M + i * (bw + 12);
    g.fillStyle = v === top ? '#ffab2e' : v ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.12)';
    box(g, x, base - h, bw, h, Math.min(14, h / 2));
    g.fill();
    g.fillStyle = v === top ? '#fff' : 'rgba(255,255,255,.55)';
    g.font = `${v === top ? 700 : 500} ${bw > 60 ? 27 : 22}px ${UI}`;
    g.textAlign = 'center';
    g.fillText(`${String(d).slice(2)}s`, x + bw / 2, base + 40);
  });
  g.textAlign = 'left';
  /* the sounds, and the countries */
  g.fillStyle = '#fff';
  fit(
    g,
    S.gen
      .slice(0, 3)
      .map(([k]) => soundOf(k))
      .join('  ·  '),
    M,
    1104,
    42,
    W - 2 * M,
    600,
  );
  g.font = `400 56px ${UI}`;
  S.cc.slice(0, 10).forEach(([k], i) => g.fillText(flag(k), M - 4 + i * 82, 1186));
  g.fillStyle = 'rgba(255,255,255,.72)';
  fit(
    g,
    `${plural(S.n, 'song')} from ${plural(S.cc.length, 'country', 'countries')}, ${S.from === S.to ? S.to : `${S.from} to ${S.to}`}`,
    M,
    1246,
    34,
    W - 2 * M,
    500,
  );
  g.fillStyle = 'rgba(255,255,255,.5)';
  g.font = `600 27px ${UI}`;
  g.fillText('World Music Time Machine', M, 1302);
}
/* "Europop (ABBA-era Eurovision pop)" is Europop on a picture. */
const soundOf = k => (genre(k)?.name || '').replace(/\s*\(.*\)$/, '').split(/,| and /)[0];
export function Style() {
  const c = useRef(),
    { d: S, on } = useLoad(styleOf, []),
    [ready, setReady] = useState(false),
    name = profile.value?.handle || '';
  void tick.value; // pictures of songs arrive a little later
  useEffect(() => {
    if (!S) return;
    let live = true;
    paint(c.current, S, name).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [S, name]);
  async function send(save) {
    const b = await new Promise(ok => c.current.toBlob(ok, 'image/png')).catch(() => null);
    if (!b) return toast('The picture could not be made on this device');
    const f = new File([b], 'my-music.png', { type: 'image/png' });
    track('style', { k: save ? 'save' : 'share' });
    if (!save && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 9000);
  }
  if (on)
    return (
      <main class="page narrow">
        <Top backTo="/you" title="Your style" />
        <Skeleton n={7} />
      </main>
    );
  if (!S)
    return (
      <main class="page narrow">
        <Top backTo="/you" title="Your style" />
        <Empty icon="heart" title="Not enough yet">
          Follow a few artists, give a heart to a dozen songs, or open your listening history under What you played.
          Then your music shows here as one picture.
        </Empty>
      </main>
    );
  return (
    <main class="page narrow">
      <Top backTo="/you" title="Your style" />
      <div class="style-pic">
        <canvas
          ref={c}
          width={W}
          height={H}
          class={ready ? 'on' : ''}
          role="img"
          aria-label={`Your music lives in ${place(S.home.cc)}${S.home.d ? `, the ${S.home.d}s` : ''}`}
        />
        {!ready && <Spin />}
      </div>
      <div class="pair" style="margin:18px auto 0;max-width:520px">
        <button class="btn prime" disabled={!ready} onClick={() => send()}>
          <Icon n="share" />
          Share
        </button>
        <button class="btn" disabled={!ready} onClick={() => send(true)}>
          <Icon n="downward" />
          Save
        </button>
      </div>
      <p class="gf" style="text-align:center">
        Made on this device from your hearts, the artists you follow and what you played. Nobody sees it unless you
        share it.
      </p>
      <Sec title="Where it comes from">
        <div class="group">
          {S.cc.slice(0, 6).map(([k, v]) => (
            <a key={k} class="li style-cc" href={'/place/' + k}>
              <span class="t">
                <Flag iso={k} /> {place(k)}
              </span>
              <span class="grow">
                <i style={{ width: Math.max(2, (v / S.cc[0][1]) * 100) + '%' }} />
              </span>
              <span class="v num">{v < 0.01 ? '<1' : Math.round(v * 100)}%</span>
            </a>
          ))}
        </div>
      </Sec>
      <Sec title="What it sounds like">
        <div class="wrap">
          {S.gen.slice(0, 8).map(([k]) => (
            <GenreChip key={k} id={k} />
          ))}
        </div>
      </Sec>
      <Sec title="Who you come back to">
        <div class="wrap">
          {S.by.slice(0, 10).map(([id, n]) => (
            <a key={id} class="chip" href={'/artist/' + id}>
              {n}
            </a>
          ))}
        </div>
      </Sec>
    </main>
  );
}
