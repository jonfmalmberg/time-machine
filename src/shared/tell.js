/* A chapter of the history told aloud: its paragraphs, each before the songs that belong to it. The page plays it so, and
   tools/voice/tell.mjs has the same pieces recorded. */

/* A paragraph as it is read: links to genres are written [[Name|shown]]. */
export const bare = p => p.replace(/\[\[([^|\]]+)(?:\|(.+?))?\]\]/g, (m, a, b) => b || a);
/* The songs under each paragraph: those that name it, or all of them spread evenly where none does. `S`: [{id, p}], in their order. */
export function under(c, S) {
  const per = Math.ceil(S.length / c.p.length),
    named = S.some(s => s.p != null);
  return c.p.map((_, k) => (named ? S.filter(s => s.p === k) : S.slice(k * per, (k + 1) * per)));
}
/* What is said before each song: {song: [pieces]}. A paragraph without songs is read with the next one, and what comes after the last songs
   before the last of them, so that the chapter ends with music. */
export function told(c, n, S) {
  const out = {},
    U = under(c, S);
  let wait = [`Chapter ${n}. ${c.title}. ${c.q}`];
  c.p.forEach((p, k) => {
    wait.push(bare(p));
    if (!U[k].length) return;
    out[U[k][0].id] = wait;
    wait = [];
  });
  if (wait.length) {
    const last = U.findLast(L => L.length)?.at(-1);
    if (last) out[last.id] = [...(out[last.id] || []), ...wait];
  }
  return out;
}
