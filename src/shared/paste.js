/* Reading a playlist that was pasted: the opposite of export.js. */
/* A list from somewhere else: a song on each line, or a table saved by a playlist tool. */
const cells = l => {
  const o = [];
  let c = '',
    q = false;
  for (let i = 0; i < l.length; i++) {
    const x = l[i];
    if (q) {
      if (x === '"' && l[i + 1] === '"') {
        c += '"';
        i++;
      } else if (x === '"') q = false;
      else c += x;
    } else if (x === '"' && !c) q = true;
    else if (x === ',' || x === '\t') {
      o.push(c);
      c = '';
    } else c += x;
  }
  return [...o, c].map(x => x.trim());
};
export function readList(text) {
  const L = String(text)
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (!L.length) return [];
  const H = cells(L[0]).map(x => x.toLowerCase()),
    ti = H.findIndex(x => /^(track|song)( name| title)?$|^(name|title)$/.test(x)),
    ai = H.findIndex(x => /^artist/.test(x));
  if (ti >= 0 && ai >= 0)
    return L.slice(1)
      .map(l => {
        const c = cells(l);
        return { title: c[ti] || '', artist: (c[ai] || '').split(/[;,]/)[0].trim() };
      })
      .filter(x => x.title);
  const two = /\s[-–—|]\s|\sby\s|\t/i;
  return L.filter(l => !/^https?:\/\/\S+$/.test(l))
    .map(l => {
      const l0 = l.replace(/\s*[([]?\d{1,2}:\d\d[)\]]?\s*$/, ''),
        cut = l0.replace(/^\s*(?:\d{1,3}\s*[.):\-]\s*|[-*•]\s+)/, ''),
        t = two.test(l0) && !two.test(cut) ? l0 : cut,
        tab = t
          .split('\t')
          .map(x => x.trim())
          .filter(Boolean);
      if (tab.length > 1) return { title: tab[0], artist: tab[1] };
      const by = /^(.+?)\s+by\s+(.+)$/i.exec(t),
        m = t.split(/\s+[-–—|]\s+/);
      return m.length > 1
        ? { artist: m[0], title: m.slice(1).join(' - ') }
        : by
          ? { title: by[1], artist: by[2] }
          : { title: t, artist: '' };
    })
    .filter(x => x.title);
}
