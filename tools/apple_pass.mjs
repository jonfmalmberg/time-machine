/* The pass that MusicKit asks of a site: a token signed with the owner's key, good for 150 days and for our own addresses only. Whoever
   builds the site is told the key in the environment, and it is written nowhere. build.py puts what this prints into dist/apple.json.
     APPLE_KEY      the text of the .p8 file      APPLE_KEY_ID   its ten signs      APPLE_TEAM   the ten signs of the membership */
import { createPrivateKey, sign } from 'node:crypto';

export function pass({ APPLE_KEY, APPLE_KEY_ID, APPLE_TEAM }, now = Math.floor(Date.now() / 1000)) {
  const b = x => Buffer.from(JSON.stringify(x)).toString('base64url'),
    till = now + 150 * 86400,
    /* a settings page may have made one line of the file, or kept the line breaks as signs */
    raw = APPLE_KEY.replaceAll('\\n', '\n').replace(/-----[^-]+-----|\s/g, ''),
    key = createPrivateKey({ key: Buffer.from(raw, 'base64'), format: 'der', type: 'pkcs8' }),
    site = ['time-machine', 'dev-time-machine'].map(n => `https://${n}.jon-f-malmberg.workers.dev`),
    body = `${b({ alg: 'ES256', kid: APPLE_KEY_ID, typ: 'JWT' })}.${b({ iss: APPLE_TEAM, iat: now, exp: till, origin: site })}`;
  return {
    token: `${body}.${sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`,
    till,
  };
}
if (process.argv[1] === new URL(import.meta.url).pathname) console.log(JSON.stringify(pass(process.env)));
