/* Names nobody can guess: for a playlist's address, for the key its maker holds, and for the keys of a connected agent. */
const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; // no 0 and O, no 1, I and l
const name = n => {
  let s = '';
  while (s.length < n)
    for (const x of crypto.getRandomValues(new Uint8Array(n))) if (x < 224 && s.length < n) s += A[x % 56];
  return s;
};
export const newId = () => name(12),
  newKey = () => name(16),
  newToken = () => name(44);
/* "https://…/p/AAAAbbbb1234#kkkkKKKKkkkkKKKK", or only the end of it: the playlist and, when it was sent along, the maker's key. */
export const addressed = v => {
  const [, id = '', key = ''] =
    /([A-Za-z0-9]{12})(?:[/?][^#]*)?(?:#([A-Za-z0-9]{16}))?\s*$/.exec(String(v || '').trim()) || [];
  return { id, key };
};
