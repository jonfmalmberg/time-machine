/* The model's budget. All visitors share one allowance of model time a day, and an account that goes over it is locked out for about 24 hours,
   not until midnight as the provider's pages say (D129). So the units of the last 24 hours are counted by the hour, and no list
   starts with the model that might not fit. `L` holds [hour, units]; the answer is the same list, brought up to date, and its sum. */
export function tally(L, hour, n = 0) {
  const out = (L || []).filter(x => x[0] > hour - 25).map(x => [...x]),
    last = out[out.length - 1];
  if (n)
    if (last?.[0] === hour) last[1] += n;
    else out.push([hour, n]);
  return { L: out, sum: out.reduce((a, x) => a + x[1], 0) };
}
/* Whether n more units fit into what this copy of the site may use in a day. */
export const fits = (sum, n, day) => sum + n <= (+day || 0);
