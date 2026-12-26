/* Music that goes on by itself: a station for a song or an artist, and what follows when a list has ended. The songs come from the pages of the singer
   and of those whom people put beside them most often (src/shared/onward.js); after a list, of three of its singers. */
import { effect, untracked } from '@preact/signals';
import { basis, onwards, weave } from '../../shared/onward.js';
import { artistInfo, genreInfo, load, unpack } from './data.js';
import { log } from './passport.js';
import * as P from './player.js';
import { loved, onward, toast } from './store.js';

/* A song that is heard whole comes before one of which there are only thirty seconds. */
const can = s => {
  const w = P.plays(s, P.how.peek());
  return w === null ? null : w ? 0 : -14;
};
/* Not what has been heard in the last three hours. */
const lately = () =>
  log
    .peek()
    .slice(0, 100)
    .filter(r => Date.now() - r.at < 108e5)
    .map(r => r.s);
async function like(s, n, not, near) {
  const id = s.aids?.[0],
    a = id && (await artistInfo(id).catch(() => null)),
    N = (a?.be || []).slice(0, near).map(b => b[0]),
    B = await Promise.all(N.map(b => artistInfo(b).catch(() => null))),
    /* of each the songs that are their own, and not those where they are somebody's guest */
    C = [a, ...B].map((x, i) => (x?.songs || []).filter(y => y.aids[0] === (i ? N[i - 1] : id))),
    rest = s.tags.includes('~holiday')
      ? unpack((await load('t/holiday.json').catch(() => null))?.s)
      : C.length < 5 && s.genres[0]
        ? (await genreInfo(s.genres[0]).catch(() => null))?.all
        : [];
  return onwards(s, C, rest || [], { n, not: [...not, ...lately()], can });
}
/* Starts at once with the song, and the others follow when they are found; without it where it cannot be heard. */
export async function station(s, title = `Songs like ${s.title}`) {
  const ctx = { kind: 'station', title, seed: s };
  if (can(s) !== null) return P.lead(s, ctx);
  const S = await like(s, 25, [], 10);
  if (S.length) P.play(S, 0, ctx, true);
  else toast('Nothing like it found');
}

/* When two songs are left, what follows is looked for: with a station always, after a list as long as the listener wants it. Not after songs that are
   judged one by one, a chapter's short examples, or in a room, where somebody else says what comes next. */
export const goesOn = () =>
  !P.led.value && !P.hold.value && !P.context.value?.quick && (onward.value || !!P.context.value?.seed);
let looked = null, // the queue as it was when something was looked for the last time
  turn = 0;
async function look(L, c) {
  const not = L.map(s => s.id),
    own = L.filter(s => !P.grown.peek().has(s.id)),
    B = c?.seed ? [c.seed] : basis(own.length ? own : L, s => !!loved.peek()[s.id]),
    R = await Promise.all(B.map(s => like(s, c?.seed ? 25 : 10, not, B.length > 1 ? 5 : 10).catch(() => [])));
  return weave(R, c?.seed ? 25 : 15, L);
}
effect(() => {
  const L = P.queue.value,
    c = P.context.value;
  if (!goesOn() || P.at.value < 0 || L.length - P.at.value > 3 || looked === L) return;
  looked = L;
  const my = ++turn;
  untracked(() =>
    look(L, c).then(S => {
      if (my !== turn || P.context.peek() !== c || !goesOn()) return; // something else is looked for or plays by now
      if (S.length) P.grow(S);
      else if (c?.seed && L.length < 2) toast('Nothing like it found');
    }),
  );
});
/* Turned off, what has not been heard of it yet goes from the queue. */
export function setOnward(on) {
  onward.value = on;
  if (!on && !P.context.value?.seed) P.prune();
}
