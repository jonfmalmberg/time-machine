/* How a song feels, as it was measured in the recording (tools/library/44_feel.py and 47_key.py), and the order of a list that comes from it.
   One number in a song's record holds all of it. 22067118 is an energy of 6.7, on a scale from 1, a lullaby, to 9, a full dance floor, and
   118 beats a minute; 100,000 more means that hardly a voice was heard. The millions are the key: 1 to 12 for C major to B major, 13 to 24
   for C minor to B minor, so 22 is A minor, and 0 where the machine was not sure. It hears well which notes there are and often takes the
   wrong one of them for the key note, so this key helps to lay songs side by side and is shown to nobody. Without beats nobody measured
   this recording: the energy is then what is usual for the artist and the style. */
export const feel = n =>
  n
    ? {
        e: Math.floor((n % 1e5) / 1000) / 10,
        bpm: n % 1000,
        plays: Math.floor(n / 1e5) % 10 === 1,
        sure: n % 1000 > 0,
        key: Math.floor(n / 1e6) - 1,
      }
    : null;
const MAJOR = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'],
  MINOR = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
export const keyName = k => (k < 0 ? '' : k < 12 ? MAJOR[k] + ' major' : MINOR[k - 12] + ' minor');
/* Where a key stands on the circle of fifths, a minor key at the place of the major one that shares its notes. */
export const fifth = k => ((k < 12 ? k : k + 3) * 7) % 12;
/* How far apart two keys are: 0 for the same notes, little for a neighbour on the circle, which differs in one note, and up to 1. */
export const apart = (a, b) => {
  if (a < 0 || b < 0) return 0.35;
  const d = Math.abs(fifth(a) - fifth(b));
  return [0, 0.1, 0.35, 0.6, 0.8, 0.9, 1][Math.min(d, 12 - d)];
};
/* The same as words for whoever chooses: "e7 118", or "e~7" where it is an estimate. */
export const said = n => {
  const f = feel(n);
  return f ? `e${f.sure ? '' : '~'}${Math.max(1, Math.min(9, Math.round(f.e)))}${f.bpm ? ' ' + f.bpm : ''}` : '';
};

/* "3 to 8" of a section: where it begins and where it ends. */
export const line = v => {
  const L = (Array.isArray(v) ? v : [v]).map(Number).filter(x => x > 0);
  return L.length ? [L[0], L[1] ?? L[0]].map(x => Math.max(1, Math.min(9, x))) : null;
};

/* What a song is worth for a section, more or less: nothing off while its energy lies near the section's, and more the further away it
   is. A tempo that was asked for counts the same whether it was counted double or half, as a machine often does. */
export function fit(n, { energy, pace, plays } = {}) {
  const f = feel(n);
  let v = 0;
  if (energy && f) {
    const lo = Math.min(...energy) - 0.7,
      hi = Math.max(...energy) + 0.7,
      d = Math.max(0, lo - f.e, f.e - hi);
    v += (d ? -10 * d : 5) * (f.sure ? 1 : 0.6);
  }
  if (pace) v += f?.bpm ? ([0.5, 1, 2].some(k => f.bpm * k >= pace[0] - 3 && f.bpm * k <= pace[1] + 3) ? 14 : -22) : -8;
  if (plays) v += f?.plays ? 16 : f?.sure ? -34 : -6;
  return v;
}

/* Whether a song has no business in a section: its energy was measured and lies far from everything the section asks for. */
export const astray = (n, energy) => {
  const f = feel(n);
  return !!energy && !!f?.sure && (f.e < Math.min(...energy) - 2.3 || f.e > Math.max(...energy) + 2.3);
};

/* How far apart two tempos sound: 0 for the same, or for double and half, up to 1. */
const step = (a, b) => {
  if (!a || !b) return 0.25;
  const r = Math.log2(a / b);
  return 2 * Math.abs(r - Math.round(r));
};

/* The songs of one section in an order that carries: the energy follows a line from the first to the last, tempos move in small steps, one
   key leads to the next, and nobody sings twice in a row. `L` holds { n, who } and comes in the order somebody thought of, which counts for a little; `way` is the
   section's line, or null for a gentle hill. A song that was chosen to open the list or to close it stays there, unless it does not fit
   at all. Returns the places in `L`, in their new order. */
export function carry(L, way, { opens, closes } = {}) {
  const N = L.length,
    F = L.map(x => feel(x.n)),
    known = F.filter(Boolean).map(f => f.e);
  if (N < 3 || known.length < N * 0.5) return L.map((_, i) => i);
  const mid = known.reduce((a, b) => a + b, 0) / known.length,
    E = F.map(f => f?.e ?? mid),
    S = [...E].sort((a, b) => a - b),
    rises = way && Math.abs(way[1] - way[0]) >= 1,
    /* where in the span of these songs each place lies: along the line, or up to two thirds of the way and down again */
    at = i => {
      const t = i / (N - 1);
      return rises ? (way[1] > way[0] ? t : 1 - t) : t < 0.66 ? 0.3 + (0.7 * t) / 0.66 : 1 - (0.75 * (t - 0.66)) / 0.34;
    },
    order = L.map((_, i) => i).sort((a, b) => at(a) - at(b) || a - b),
    want = [];
  order.forEach((place, k) => (want[place] = S[k]));
  const cost = (i, place, left, right) =>
      0.7 * (E[i] - want[place]) ** 2 +
      (0.8 * Math.abs(i - place)) / N +
      (opens && !place && i ? 3 : 0) +
      (closes && place === N - 1 && i !== N - 1 ? 3 : 0) +
      [left, right].reduce(
        (a, j) =>
          a +
          (j === undefined
            ? 0
            : 0.3 * (E[i] - E[j]) ** 2 +
              step(F[i]?.bpm, F[j]?.bpm) +
              0.5 * apart(F[i]?.key ?? -1, F[j]?.key ?? -1) +
              (L[i].who === L[j].who ? 60 : 0)),
        0,
      ),
    /* start from the songs laid along the line, then swap two as long as it helps */
    out = [];
  E.map((e, i) => i)
    .sort((a, b) => E[a] - E[b] || a - b)
    .forEach((i, k) => (out[order[k]] = i));
  const around = (a, b) => {
    let v = 0;
    for (const p of new Set([a - 1, a, a + 1, b - 1, b, b + 1]))
      if (p >= 0 && p < N) v += cost(out[p], p, out[p - 1], out[p + 1]);
    return v;
  };
  for (let turn = 0, better = true; better && turn < 40; turn++) {
    better = false;
    for (let a = 0; a < N; a++)
      for (let b = a + 1; b < N; b++) {
        const was = around(a, b);
        [out[a], out[b]] = [out[b], out[a]];
        if (around(a, b) < was - 1e-9) better = true;
        else [out[a], out[b]] = [out[b], out[a]];
      }
  }
  return out;
}
/* The same for candidates of the engine or songs of a playlist: `of` says what a thing's number and artist are. */
export const carried = (L, way, of, ends) => carry(L.map(of), way, ends).map(i => L[i]);
/* How unlike two songs sound, by energy, tempo, key and whether anybody sings: 0 for the same, about 1 for quite another. Null where one of
   them was not measured. */
export const unlike = (a, b) => {
  const x = feel(a),
    y = feel(b);
  return x?.sure && y?.sure
    ? 0.12 * (x.e - y.e) ** 2 + 0.8 * step(x.bpm, y.bpm) + 0.4 * apart(x.key, y.key) + (x.plays === y.plays ? 0 : 0.7)
    : null;
};
