/* The sign on a phone when a friend has written: a push message, sent through the service its browser has chosen (Apple, Google, Mozilla
   or Microsoft). One object keeps the addresses of the devices that want it, each under a number of its own, and the site's key, which it
   makes for itself the first time and which never leaves it. Whose device it is only the accounts database knows (db/019_bells.sql), and
   it says so only when somebody has written to a friend.

   What is sent is sealed for the device (push.js), so the service that passes it on cannot read it. */
import { DurableObject } from 'cloudflare:workers';
import { newId } from './ids.js';
import { b64, KNOWN, pass, seal, un64 } from './push.js';

const S = crypto.subtle;

/* What stands on the phone: who has written, and what. */
const WHAT = {
  song: x => [x.title, x.artist].filter(Boolean).join(', '),
  playlist: x => 'A playlist: ' + (x.title || 'untitled'),
  room: () => 'Come and listen together',
};
export const tell = ({ from, words, item }) => ({
  t: from,
  b: [item && WHAT[item.k]?.(item), words].filter(Boolean).join('\n').slice(0, 300),
  u: '/friends/' + from,
  g: 'friend-' + from,
});

export class Bells extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      'create table if not exists bells (id text primary key, endpoint text unique, p256dh text, auth text, at int, rang int default 0)',
    );
  }
  async keys() {
    let k = await this.ctx.storage.get('key');
    if (!k) {
      const pair = await S.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      k = { priv: await S.exportKey('jwk', pair.privateKey), pub: b64(await S.exportKey('raw', pair.publicKey)) };
      await this.ctx.storage.put('key', k);
    }
    return k;
  }
  async keysTry() {
    return this.keys();
  }
  async key() {
    return (await this.keys()).pub;
  }
  /* A device that wants to be told: its number, or null for one that no service stands behind. The same device keeps its number. */
  add({ endpoint = '', keys = {} } = {}) {
    const known = KNOWN.test(endpoint) || (this.env.PUSH && endpoint.startsWith(this.env.PUSH));
    try {
      if (!known || endpoint.length > 1000 || un64(keys.p256dh).length !== 65 || un64(keys.auth).length !== 16)
        return null;
    } catch (e) {
      return null;
    }
    const old = this.sql.exec('select id from bells where endpoint = ?', endpoint).toArray()[0];
    if (old) return old.id;
    const id = newId() + newId();
    this.sql.exec(
      'insert into bells (id, endpoint, p256dh, auth, at) values (?, ?, ?, ?, ?)',
      id,
      endpoint,
      keys.p256dh,
      keys.auth,
      Date.now(),
    );
    return id;
  }
  drop(id) {
    this.sql.exec('delete from bells where id = ?', id);
  }
  /* Tells these devices. One that is gone, as its service says, is forgotten. */
  async ring(ids, message, site) {
    const text = JSON.stringify(message),
      k = await this.keys();
    let n = 0;
    await Promise.all(
      ids.slice(0, 12).map(async id => {
        const b = this.sql.exec('select * from bells where id = ?', id).toArray()[0];
        if (!b) return;
        const r = await fetch(b.endpoint, {
          method: 'POST',
          headers: {
            Authorization: await pass(b.endpoint, k, site),
            'Content-Encoding': 'aes128gcm',
            'Content-Type': 'application/octet-stream',
            TTL: '172800',
            Urgency: 'high',
          },
          body: await seal(text, b),
        }).catch(() => null);
        if (r?.ok) n++;
        else if (r?.status === 404 || r?.status === 410) this.drop(id);
        else console.warn('bell', r?.status, r && (await r.text()).slice(0, 200));
      }),
    );
    return n;
  }
}
