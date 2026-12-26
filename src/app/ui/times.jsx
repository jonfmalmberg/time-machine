/* An artist in their time and place. Their life as a line, with the songs people know best standing on it in the years they came out; under it
   the bands they were in, or, for a band, who was in it and when. Then their family in the library, and the countries on whose charts they
   were, and whom people put into the same playlists. The facts are MusicBrainz's (tools/library/52_artist_facts.py), those of the charts, and
   what is in the lists people have made public (53_beside.py). */
import { Art, Face, Flag, Sec } from './kit.jsx';
import { Icon } from './icons.jsx';
import * as P from '../core/player.js';
import { station } from '../core/station.js';
import { place } from '../core/data.js';
import { plural } from '../core/store.js';
import { NOW } from '../../shared/model.js';

const HUE = ['#4d8fe0', '#3bb273', '#c65fd6', '#e0605a', '#22a6a1', '#d7a31a', '#8a78e6', '#f59a1b'];
const yr = d => +String(d || '').slice(0, 4) || 0;
/* "9 October 1940", as much of it as is known. */
const day = d => {
  const [y, m, n] = String(d || '')
    .split('-')
    .map(Number);
  return !y
    ? ''
    : !m
      ? String(y)
      : new Date(Date.UTC(y, m - 1, n || 1)).toLocaleDateString('en-GB', {
          ...(n ? { day: 'numeric' } : {}),
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        });
};
/* What somebody is to them: said of a man, of a woman, and where neither is known. */
const KIN = {
  child: ['Son', 'Daughter', 'Child'],
  parent: ['Father', 'Mother', 'Parent'],
  sibling: ['Brother', 'Sister', 'Sibling'],
  spouse: ['Husband', 'Wife', 'Married to'],
  pupil: ['Pupil', 'Pupil', 'Pupil'],
  teacher: ['Teacher', 'Teacher', 'Teacher'],
};
/* What the line of an artist's life is made of. */
function lifeOf(d) {
  const Y = d.songs.map(s => s.year).filter(Boolean),
    born = yr(d.bo?.[0]) || d.b || 0,
    died = yr(d.di?.[0]) || d.e || 0,
    a = born || Math.min(...Y),
    /* songs that came out after a death stand behind the end of the line */
    late = d.songs.slice(0, 12).filter(s => died && s.year > died && s.year < died + 40),
    z = Math.max(died || NOW, ...late.map(s => s.year)),
    pc = y => ((y - a) / (z - a)) * 100,
    on = [];
  /* the six best known, no two of them from one year where there are others, in the order they came out */
  if (Y.length && z - a > 3 && z - a < 125) {
    const L = d.songs.filter(s => s.year >= a && s.year <= z).slice(0, 24);
    for (const s of L) if (on.length < 6 && !on.some(o => o.year === s.year)) on.push(s);
    for (const s of L) if (on.length < Math.min(6, L.length) && !on.includes(s)) on.push(s);
    on.sort((p, q) => p.year - q.year);
  }
  const line = on.length > 1,
    band = !d.person && d.mem?.length > 0,
    all = (band ? d.mem : d.ban) || [],
    /* only those whose beginning is known have a stretch of their own */
    bars = line
      ? all
          .filter(m => yr(m[2]) >= a - 1 && yr(m[2]) < z)
          .map(m => ({ n: m[0], id: m[1], from: Math.max(a, yr(m[2])), to: Math.min(yr(m[3]) || died || NOW, z) }))
          .sort((p, q) => q.to - q.from - (p.to - p.from)) // the eight who were there longest
          .slice(0, 8)
          .sort((p, q) => p.from - q.from || q.to - p.to)
      : [];
  return { born, died, z, pc, on, line, band, bars, rest: all.filter(m => !bars.some(b => b.n === m[0])) };
}
export function Times({ d, ctx }) {
  const { born, died, z, pc, on, line, bars } = lifeOf(d);
  if (!line) return null;
  const ends = [
    [born, d.bo?.[1], d.person ? 'Born' : 'Began', day(d.bo?.[0])],
    [died, d.di?.[1], d.person ? 'Died' : 'Ended', day(d.di?.[0])],
  ];
  return (
    <Sec title="In their time">
      <div class="card times">
        <div class="tm-on">
          {on.map(s => (
            <button
              key={s.id}
              aria-label={`Play ${s.title}, ${s.year}`}
              onClick={() => P.play(d.songs, d.songs.indexOf(s), ctx)}
            >
              <Art s={s} size={48} r={9} px={150} />
              <span class="num">{s.year}</span>
            </button>
          ))}
        </div>
        {/* from each of them a thread to its year on the line */}
        <svg class="tm-fan" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
          {on.map((s, i) => {
            const u = ((i + 0.5) / on.length) * 100,
              x = Math.min(99.6, Math.max(0.4, pc(s.year)));
            return <path key={s.id} d={`M${u} 0C${u} 15 ${x} 9 ${x} 26`} />;
          })}
        </svg>
        <div class="tm-line">
          <i style={{ width: pc(died || z) + '%' }} />
        </div>
        <div class="tm-ends">
          {ends.map(([y, town, word, when], i) =>
            y ? (
              <span key={word}>
                <b class="num">{when || y}</b>
                {word}
                {town ? ` in ${town}` : ''}
                {i && d.person && born ? `, at ${age(d.bo?.[0] || born, d.di?.[0] || died)}` : ''}
              </span>
            ) : (
              <span key={word}>{i ? <b class="num">Now</b> : null}</span>
            ),
          )}
        </div>
        {bars.length > 0 && (
          <div class="tm-bars">
            {bars.map((b, i) => {
              const T = b.id ? 'a' : 'span',
                x = pc(b.from),
                w = Math.max(1.5, pc(b.to) - x);
              return (
                <T
                  key={b.n + b.from}
                  href={b.id ? '/artist/' + b.id : undefined}
                  class={x > 52 ? 'end' : ''}
                  style={{ '--x': x + '%', '--w': w + '%', '--hue': HUE[i % HUE.length] }}
                  aria-label={`${b.n}, ${b.from} to ${b.to >= NOW ? 'now' : b.to}`}
                >
                  <i />
                  <b>{b.n}</b>
                </T>
              );
            })}
          </div>
        )}
      </div>
    </Sec>
  );
}
/* The people around them who are not on the line: members or bands without a year, and their family as far as it makes music too. */
export function Around({ d }) {
  const { band, rest, died } = lifeOf(d),
    K = d.kin || [];
  if (!rest.length && !K.length) return null;
  return (
    <Sec
      title={
        band
          ? 'Who was in it'
          : rest.length
            ? 'With others'
            : K.every(k => k[0] === 'pupil' || k[0] === 'teacher')
              ? 'Teachers and pupils'
              : 'Family'
      }
    >
      <div class="tm-people">
        {K.map(([w, id, n, g]) => (
          <Who key={id + w} n={n} id={id} sub={KIN[w][g === 'm' ? 0 : g === 'f' ? 1 : 2]} />
        ))}
        {rest.slice(0, 12).map(m => (
          <Who
            key={m[0]}
            n={m[0]}
            id={m[1]}
            sub={
              yr(m[2])
                ? yr(m[2]) === yr(m[3])
                  ? String(yr(m[2]))
                  : `${yr(m[2])} to ${yr(m[3]) || died || 'now'}`
                : yr(m[3])
                  ? `until ${yr(m[3])}`
                  : band
                    ? ''
                    : 'In the band'
            }
          />
        ))}
      </div>
    </Sec>
  );
}
/* Whom people put into the same playlists, the nearest first; and their music, played together. */
export const Beside = ({ d, id }) =>
  d.be ? (
    <Sec
      title="Often in the same playlists"
      action={
        <button
          class="btn small tint"
          aria-label={`Play music like ${d.name}`}
          onClick={() => station(d.songs.find(s => s.aids[0] === id) || d.songs[0], `Music like ${d.name}`)}
        >
          <Icon n="play" />
          Play
        </button>
      }
    >
      <div class="rail" style={{ '--w': '104px' }}>
        {d.be.map(([id, n, cc, art]) => (
          <a key={id} class="tm-by" href={'/artist/' + id}>
            <Art s={{ id, title: n, art }} size={104} r={52} px={240} />
            <b>{n}</b>
            {cc && (
              <span class="trunc">
                <Flag iso={cc} /> {place(cc)}
              </span>
            )}
          </a>
        ))}
      </div>
    </Sec>
  ) : null;
/* The countries on whose charts they were. */
export function Charted({ d }) {
  const n = d.on?.length;
  if (!n) return null;
  return (
    <Sec title={n > 1 ? `On the charts in ${n} countries` : 'On the charts'}>
      <div class="rail" style={{ '--w': '136px' }}>
        {d.on.map(([iso, n, best, y0, y1]) => (
          <a key={iso} class="tm-at" href={`/place/${iso}/${y0}`}>
            <Flag iso={iso} />
            <b class="trunc">{place(iso)}</b>
            <span>{plural(n, 'song')}</span>
            <span class="num">{y0 === y1 ? y0 : `${y0} to ${y1}`}</span>
            <span class={best === 1 ? 'one' : ''}>{best === 1 ? 'Number one' : `Best place ${best}`}</span>
          </a>
        ))}
      </div>
    </Sec>
  );
}
/* Full years between two dates; with only the years known, the difference. */
const age = (b, d) => {
  const [y, m = 0, n = 0] = String(b).split('-').map(Number),
    [Y, M = 0, N = 0] = String(d).split('-').map(Number);
  return Y - y - (m && M && (M < m || (M === m && n && N && N < n)) ? 1 : 0);
};
const Who = ({ n, id, sub }) => {
  const T = id ? 'a' : 'span';
  return (
    <T class="tm-who" href={id ? '/artist/' + id : undefined}>
      <Face n={n} size={36} />
      <span>
        <b class="trunc">{n}</b>
        {sub && <small class="trunc">{sub}</small>}
      </span>
    </T>
  );
};
