/* A message to a device through the push service of its browser: sealed for that device (RFC 8291), so that the service cannot read it, and
   with a line that shows which site sends it (RFC 8292). */
const te = new TextEncoder(),
  S = crypto.subtle,
  P256 = { name: 'ECDH', namedCurve: 'P-256' };
export const b64 = b =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
export const un64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...L) => {
  const out = new Uint8Array(L.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of L) {
    out.set(x, i);
    i += x.length;
  }
  return out;
};
const derive = async (secret, salt, info, bytes) =>
  new Uint8Array(
    await S.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt, info },
      await S.importKey('raw', secret, 'HKDF', false, ['deriveBits']),
      bytes * 8,
    ),
  );
/* The message for one device: `p256dh` and `auth` are what its browser has given. */
export async function seal(text, { p256dh, auth }) {
  const theirs = un64(p256dh),
    pair = await S.generateKey(P256, true, ['deriveBits']),
    ours = new Uint8Array(await S.exportKey('raw', pair.publicKey)),
    shared = new Uint8Array(
      await S.deriveBits(
        { name: 'ECDH', public: await S.importKey('raw', theirs, P256, false, []) },
        pair.privateKey,
        256,
      ),
    ),
    first = await derive(shared, un64(auth), join(te.encode('WebPush: info\0'), theirs, ours), 32),
    salt = crypto.getRandomValues(new Uint8Array(16)),
    key = await derive(first, salt, te.encode('Content-Encoding: aes128gcm\0'), 16),
    iv = await derive(first, salt, te.encode('Content-Encoding: nonce\0'), 12),
    body = await S.encrypt(
      { name: 'AES-GCM', iv },
      await S.importKey('raw', key, 'AES-GCM', false, ['encrypt']),
      join(te.encode(text), new Uint8Array([2])),
    );
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, new Uint8Array(body));
}
/* The line with which the site shows who it is: signed with its key, for this service, for twelve hours. */
export async function pass(endpoint, { priv, pub }, site, now = Date.now()) {
  const part = x => b64(te.encode(JSON.stringify(x))),
    head = part({ typ: 'JWT', alg: 'ES256' }),
    body = part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: site }),
    key = await S.importKey('jwk', priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']),
    sig = await S.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64(sig)}, k=${pub}`;
}
/* The services browsers use. Nothing is ever sent anywhere else. */
export const KNOWN =
  /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
