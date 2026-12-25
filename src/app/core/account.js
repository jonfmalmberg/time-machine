/* Sign-in with Google and the database, spoken to directly over HTTPS (no library).
   The keys here are publishable ones: what they can reach is decided by the access rules in db/*.sql.
   The live address uses the live project; every other address uses the dev project. */
import { signal, computed } from '@preact/signals';
import { hooks, toast } from './store.js';
const LIVE = 'time-machine.jon-f-malmberg.workers.dev';
const P = {
  live: { url: 'https://gbexturopkketdzeopdf.supabase.co', key: 'sb_publishable_rHZ5oxuln5GwfI1GktnHsw_ttp0e1-r' },
  dev: { url: 'https://wpuowfaqrkgjqavhavcj.supabase.co', key: 'sb_publishable_SnXygi9HXus_5GjIel4eWw_SxMS6aiI' },
};
export const env = location.hostname === LIVE ? 'live' : 'dev';
const { url, key } = P[env],
  REF = new URL(url).hostname.split('.')[0],
  SLOT = `sb-${REF}-auth-token`;

const read = () => {
  try {
    const s = JSON.parse(localStorage.getItem(SLOT));
    return s && s.access_token ? s : null;
  } catch (e) {
    return null;
  }
};
const session = signal(read());
export const user = computed(() => session.value?.user || null);
export const profile = signal(null); // {handle, role, status}
export const isOwner = computed(() => profile.value?.role === 'owner' && profile.value?.status === 'active');
export const busy = signal(false);
export const dbDown = signal(false);
function store(s) {
  if (s) {
    s.expires_at = s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600);
    try {
      localStorage.setItem(SLOT, JSON.stringify(s));
    } catch (e) {}
  } else
    try {
      localStorage.removeItem(SLOT);
    } catch (e) {}
  session.value = s;
}
const auth = (path, body, token) =>
  fetch(`${url}/auth/v1/${path}`, {
    method: 'POST',
    headers: {
      apikey: key,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  });

let refreshing = null;
async function token() {
  const s = session.value;
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
  refreshing ||= (async () => {
    try {
      const r = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token });
      if (r.ok) {
        store(await r.json());
      } else if (r.status === 400 || r.status === 401 || r.status === 403) store(null);
    } catch (e) {
      dbDown.value = true;
    } finally {
      refreshing = null;
    }
  })();
  await refreshing;
  return session.value?.access_token || null;
}
async function call(path, { method = 'GET', body, headers = {}, keepalive } = {}) {
  const t = await token();
  const r = await fetch(`${url}/rest/v1/${path}`, {
    method,
    keepalive,
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + (t || key),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    let m = '';
    try {
      m = (await r.json()).message || '';
    } catch (e) {}
    const e = new Error(m || 'The database did not answer (' + r.status + ').');
    e.status = r.status;
    if (r.status >= 500 || r.status === 402) dbDown.value = true;
    throw e;
  }
  dbDown.value = false;
  const tx = await r.text();
  return tx ? JSON.parse(tx) : null;
}
export const sb = {
  select: (table, q = 'select=*') => call(`${table}?${q}`),
  insert: (table, rows, { back = false } = {}) =>
    call(table, {
      method: 'POST',
      body: rows,
      keepalive: true,
      headers: { Prefer: back ? 'return=representation' : 'return=minimal' },
    }),
  upsert: (table, rows, on) =>
    call(`${table}?on_conflict=${on}`, {
      method: 'POST',
      body: rows,
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    }),
  update: (table, q, row) =>
    call(`${table}?${q}`, { method: 'PATCH', body: row, headers: { Prefer: 'return=minimal' } }),
  remove: (table, q) => call(`${table}?${q}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }),
  rpc: (fn, args = {}) => call('rpc/' + fn, { method: 'POST', body: args }),
};
export const bearer = token;

/* ---- signing in: Google, by way of the project's own sign-in address, with a proof key ---- */
const b64 = b =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
/* `at`: where on the site the question was that led here. */
export async function signIn(at) {
  busy.value = true;
  at = typeof at === 'string' ? at : 'page';
  const v = b64(crypto.getRandomValues(new Uint8Array(48))),
    ch = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  try {
    sessionStorage.setItem('wmtm.pkce', v);
    sessionStorage.setItem('wmtm.after', location.pathname + location.search);
    sessionStorage.setItem('wmtm.asked', at);
    localStorage.setItem('wmtm.pkce', v);
  } catch (e) {}
  const { track, flush } = await import('./track.js');
  track('signin', { at });
  await Promise.race([flush(), new Promise(ok => setTimeout(ok, 700))]);
  location.href = `${url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(location.origin + '/')}&code_challenge=${ch}&code_challenge_method=s256`;
}
/* The way back from Google. Returns where the person was, so the page can go there. */
export async function finishSignIn() {
  const q = new URLSearchParams(location.search),
    code = q.get('code'),
    bad = q.get('error_description');
  if (!code && !bad) return null;
  let after = '/',
    from = 'page',
    v = '';
  try {
    v = sessionStorage.getItem('wmtm.pkce') || localStorage.getItem('wmtm.pkce') || '';
    after = sessionStorage.getItem('wmtm.after') || '/';
    from = sessionStorage.getItem('wmtm.asked') || 'page';
    sessionStorage.removeItem('wmtm.pkce');
    localStorage.removeItem('wmtm.pkce');
  } catch (e) {}
  history.replaceState(history.state, '', '/');
  if (bad || !v) {
    toast(bad || 'Sign-in did not finish. Try again.');
    return after;
  }
  try {
    const r = await auth('token?grant_type=pkce', { auth_code: code, code_verifier: v });
    if (!r.ok) throw 0;
    store(await r.json());
    await loadProfile();
    toast('Signed in');
    (await import('./track.js')).track('signed', { at: from });
  } catch (e) {
    toast('Sign-in did not finish. Try again.');
  }
  return after;
}
export async function signOut() {
  await Promise.race([hooks.leaving?.(), new Promise(ok => setTimeout(ok, 1500))]);
  const t = session.value?.access_token;
  store(null);
  profile.value = null;
  if (t) auth('logout?scope=local', {}, t).catch(() => {});
  toast('Signed out');
}
export async function loadProfile() {
  if (!user.value) return;
  try {
    const r = await sb.select('profiles', `select=handle,role,status,joined&id=eq.${user.value.id}`);
    profile.value = r?.[0] || null;
    if (profile.value?.role === 'owner')
      try {
        localStorage.setItem('wmft-own', '1');
      } catch (e) {}
  } catch (e) {}
}
export async function setHandle(h) {
  await sb.update('profiles', `id=eq.${user.value.id}`, { handle: h });
  profile.value = { ...profile.value, handle: h };
}
export const initials = () => {
  const n = profile.value?.handle || '';
  return n ? n.slice(0, 1).toUpperCase() : '';
};
if (session.value) loadProfile();
