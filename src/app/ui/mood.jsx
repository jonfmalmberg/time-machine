/* How songs sound, as a machine heard it in the recordings (shared/flow.js), and what is written about them: filters for the library, with
   the keys on the circle of fifths, and the facts on a song's own page. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { apart, feel, fifth, keyName } from '../../shared/flow.js';
import { THEMES, TYPES } from '../../shared/model.js';
import { moods, slug, sounds } from '../core/data.js';
import { Li, Pick, Seg, Sheet, Spin, Switch, openSheet } from './kit.jsx';

/* [in the address, its name, from, to] */
export const ENERGY = [
    ['1', 'Calm', 0, 3.45],
    ['2', 'Easy', 3.45, 5.45],
    ['3', 'Lively', 5.45, 7.2],
    ['4', 'Wild', 7.2, 10],
  ],
  TEMPO = [
    ['1', 'Slow', 0, 90],
    ['2', 'Medium', 90, 120],
    ['3', 'Fast', 120, 999],
  ],
  VOICE = [
    ['1', 'Sung'],
    ['2', 'Instrumental'],
  ];
const of = (T, v) => T.find(x => x[0] === v),
  within = (T, n) => T.find(x => n >= x[2] && n < x[3]);
const key = q => (/^(?:\d|1\d|2[0-3])$/.test(q.k || '') ? +q.k : -1);
/* What was asked for, in words: "Calm, slow, A minor". */
const words = q =>
  [
    of(ENERGY, q.e)?.[1],
    of(TEMPO, q.b)?.[1],
    of(VOICE, q.v)?.[1],
    key(q) < 0 ? '' : keyName(key(q)) + (q.kn ? ' and near' : ''),
  ]
    .filter(Boolean)
    .map((w, i) => (i && !/ (?:major|minor)/.test(w) ? w.toLowerCase() : w))
    .join(', ');
/* Whether a list of the library is asked for something that stands in mood.json. */
export const moody = q => !!(q.e || q.b || q.v || q.k || q.t || q.w || q.l || q.i);
/* Which songs of the library are like that, from the columns of mood.json. A song that nobody measured, or whose key or subject is not
   written down anywhere, is not among them. Null when nothing is asked. */
export function sounding(q) {
  const M = moods.value,
    e = of(ENERGY, q.e),
    b = of(TEMPO, q.b),
    v = of(VOICE, q.v)?.[0],
    k = key(q);
  if (!moody(q)) return null;
  if (!M) return () => false;
  const about = q.t && M.about(q.t),
    kind = q.w && M.about(q.w),
    tongue = q.l && 49 + M.langs.indexOf(q.l), // "0" and 48 is a song whose language nobody has written down
    hand = q.i && 49 + (M.insts || []).indexOf(q.i);
  if (tongue === 48 || hand === 48) return () => false;
  return i => {
    if ((q.t && !about?.has(i)) || (q.w && !kind?.has(i))) return false;
    if (q.l && M.l.charCodeAt(i) !== tongue) return false;
    if (q.i && M.i.charCodeAt(i) !== hand) return false;
    if (e || b || v) {
      const n = M.e.charCodeAt(i) - 49;
      if (n < 0) return false;
      const x = (n % 39) / 4; // 39 more where hardly a voice was heard
      if (e && (x < e[2] || x >= e[3])) return false;
      if (v && n > 38 !== (v === '2')) return false;
      if (b) {
        const t = 40 + (M.b.charCodeAt(i) - 49) * 2.5;
        if (t < 40 || t < b[2] || t >= b[3]) return false;
      }
    }
    if (k < 0) return true;
    const his = M.k.charCodeAt(i) - 49;
    return his === k || (!!q.kn && his >= 0 && apart(his, k) <= 0.1);
  };
}

/* ---- the circle of fifths: major keys outside, and inside each the minor one that shares its notes ---- */
const RING = Array.from({ length: 24 }, (_, k) => k),
  at = (r, t) => `${(160 + r * Math.sin(t)).toFixed(1)},${(160 - r * Math.cos(t)).toFixed(1)}`,
  piece = (i, a, b) => {
    const s = ((i - 0.5) * Math.PI) / 6,
      z = ((i + 0.5) * Math.PI) / 6;
    return `M${at(b, s)}A${b},${b} 0 0 1 ${at(b, z)}L${at(a, z)}A${a},${a} 0 0 0 ${at(a, s)}Z`;
  },
  short = k => keyName(k).replace(' major', '').replace(' minor', 'm');
function Fifths({ value, near, onChange }) {
  const box = useRef(),
    turn = (k, d, other) => {
      const i = (fifth(k) + d + 12) % 12,
        low = other ? k < 12 : k > 11,
        to = RING.find(x => fifth(x) === i && x > 11 === low);
      onChange(to);
      box.current?.querySelector(`[data-k="${to}"]`)?.focus();
    };
  return (
    <svg class="fifths" viewBox="0 0 320 320" role="radiogroup" aria-label="Key" ref={box}>
      {RING.map(k => {
        const i = fifth(k),
          low = k > 11,
          on = k === value,
          [x, y] = at(low ? 82 : 131, (i * Math.PI) / 6).split(',');
        return (
          <g
            key={k}
            data-k={k}
            role="radio"
            aria-checked={on}
            aria-label={keyName(k)}
            tabindex={on || (value < 0 && !k) ? 0 : -1}
            class={(on ? 'on' : near && value >= 0 && apart(k, value) <= 0.1 ? 'near' : '') + (low ? ' low' : '')}
            onClick={() => onChange(on ? -1 : k)}
            onKeyDown={e => {
              const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
              if (d) turn(k, d);
              else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') turn(k, 0, true);
              else if (e.key === ' ' || e.key === 'Enter') onChange(on ? -1 : k);
              else return;
              e.preventDefault();
            }}
          >
            <path d={piece(i, low ? 58 : 107, low ? 105 : 156)} />
            <text x={x} y={y} dy="0.36em">
              {short(k)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
/* The keys that share its notes or differ in one. */
const friends = k =>
  RING.filter(x => x !== k && apart(x, k) <= 0.1)
    .sort((a, b) => apart(a, k) - apart(b, k))
    .map(keyName)
    .join(', ')
    .replace(/, ([^,]+)$/, ' and $1');

const Row = ({ label, options, value, onChange }) => (
  <>
    <div class="gh">{label}</div>
    <Seg label={label} value={value} onChange={onChange} options={[['', 'Any'], ...options.map(x => [x[0], x[1]])]} />
  </>
);
/* `count(o)` says how many songs there are, as a number and in words. */
function MoodSheet({ q, count, onDone, close }) {
  const [o, set] = useState({ e: q.e || '', b: q.b || '', v: q.v || '', k: q.k || '', kn: q.kn || '' }),
    M = moods.value,
    [n, says] = M ? count(o) : [],
    k = key(o),
    put = x => set({ ...o, ...x });
  useEffect(() => {
    sounds();
  }, []);
  return (
    <Sheet title="Mood" onClose={close}>
      {shut => (
        <div class="moods">
          <Row label="How lively" options={ENERGY} value={o.e} onChange={e => put({ e })} />
          <Row label="How fast" options={TEMPO} value={o.b} onChange={b => put({ b })} />
          <Row label="Voice" options={VOICE} value={o.v} onChange={v => put({ v })} />
          <p class="gf">
            {M ? `Measured in the recordings of ${M.heard.toLocaleString('en')} songs. ` : ''}A program counts some
            tempos double or half.
          </p>
          <div class="gh">Key</div>
          <Fifths value={k} near={!!o.kn} onChange={k => put(k < 0 ? { k: '', kn: '' } : { k: String(k) })} />
          <div class="group">
            <div class="li">
              <span class="grow">
                <span class="t">Neighbours too</span>
                <span class="cap" style="display:block">
                  {k < 0 ? 'Keys that differ in one note go well together' : friends(k)}
                </span>
              </span>
              <Switch label="Neighbours too" on={!!o.kn} onChange={v => k >= 0 && put({ kn: v ? '1' : '' })} />
            </div>
          </div>
          <p class="gf">{M ? `Written down on Wikipedia for ${M.keyed.toLocaleString('en')} songs.` : ' '}</p>
          <div class="show">
            <button
              class="btn prime wide"
              disabled={!n}
              onClick={() => {
                onDone(o);
                shut();
              }}
            >
              {n == null ? <Spin /> : n ? `Show ${says}` : 'No songs like that'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
export const MoodPick = ({ q, set, count }) => (
  <Pick
    label="Mood"
    value={words(q)}
    onClear={() => set({ e: '', b: '', v: '', k: '', kn: '' })}
    onClick={() => openSheet(({ close }) => <MoodSheet q={q} count={count} onDone={set} close={close} />)}
  />
);

/* ---- on a song's page ---- */
const wiki = p => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(p.replace(/ /g, '_')).replace(/%2C/g, ',');
/* `w` is what Wikipedia says of the song: {p the article, by who wrote it, made who produced it, k its key, t its tempo, ab its themes} */
export function Sound({ s, w = {} }) {
  const f = feel(s.feel),
    e = f?.sure && within(ENERGY, f.e),
    beats = w.t || (f?.sure && f.bpm),
    k = w.k ?? -1,
    to = x => '/library/songs?' + new URLSearchParams(x);
  if (!e && !beats && k < 0) return null;
  return (
    <>
      <div class="gh">How it sounds</div>
      <div class="sounds">
        {e && (
          <a
            href={to({ e: e[0] })}
            aria-label={`Energy ${Math.round(f.e)} of 9, ${e[1].toLowerCase()}. Songs like that`}
          >
            <small>Energy</small>
            <b>{e[1]}</b>
            <i class="bar" style={{ '--v': Math.max(0.06, Math.min(1, f.e / 9)) }} />
          </a>
        )}
        {beats && (
          <a href={to({ b: within(TEMPO, beats)[0] })} aria-label={`${beats} beats a minute. Songs about as fast`}>
            <small>Tempo</small>
            <b class="num">{beats}</b>
            <span>beats a minute</span>
          </a>
        )}
        {k >= 0 && (
          <a href={to({ k })} aria-label={`In ${keyName(k)}. Songs in the same key`}>
            <small>Key</small>
            <b>{keyName(k).split(' ')[0]}</b>
            <span>{keyName(k).split(' ')[1]}</span>
          </a>
        )}
      </div>
    </>
  );
}
/* The people behind a song, each once: [name, what they did, how many songs of theirs there are]. */
const behind = w => {
  const P = new Map();
  for (const [bit, L] of [
    [1, w.by],
    [2, w.made],
  ])
    for (const [n, c] of L || []) P.set(n, [(P.get(n)?.[0] || 0) | bit, c]);
  return [...P].map(([n, [did, c]]) => [n, ['', 'Wrote it', 'Produced it', 'Wrote and produced it'][did], c]);
};
export function Written({ w }) {
  if (!w?.p) return null;
  const P = behind(w);
  return (
    <>
      <div class="gh">Behind it</div>
      <div class="group">
        {P.slice(0, 6).map(([n, did, c]) => (
          <Li
            key={n}
            title={n}
            sub={did}
            {...(c > 1 ? { href: '/by/' + encodeURIComponent(slug(n)), value: `${c} songs` } : {})}
          />
        ))}
        <Li title="The whole story" sub="Wikipedia" href={wiki(w.p)} out />
      </div>
      {(w.ab || w.kd) && (
        <div class="wrap" style="margin-top:12px">
          {w.ab?.map(t => (
            <a key={t} class="chip" href={'/library/songs?t=' + t}>
              {THEMES[t]}
            </a>
          ))}
          {w.kd?.map(t => (
            <a key={t} class="chip" href={'/library/songs?w=' + t}>
              {TYPES[t]}
            </a>
          ))}
        </div>
      )}
    </>
  );
}
