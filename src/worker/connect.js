/* Signing in an agent. Someone adds this site to their assistant as a connector, and the agent works without an account. The first time
   it wants to reach the person's account, the assistant opens /authorize here; the person says yes, and the assistant gets keys.

   This is OAuth 2.1 as the Model Context Protocol asks for it: where to sign in (two metadata files), who is asking (a program's own
   web address as its name, or a name handed out by /register), a code with a proof key, and keys that are renewed. The accounts database
   checks the keys and keeps only their hashes (db/016_connections.sql). Nothing about them is kept here. */
import { newToken } from './ids.js';
import { rpc } from './room.js';
const OPEN = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Max-Age': '86400',
  },
  say = (x, status = 200, h = {}) =>
    Response.json(x, { status, headers: { 'Cache-Control': 'no-store', Pragma: 'no-cache', ...OPEN, ...h } }),
  no = (error, error_description, status = 400) => say({ error, error_description }, status);
export const SCOPE = 'playlists';

/* The answer that makes an assistant ask its person to sign in. It has to be this status; a polite answer is not understood. */
export const signIn = (origin, why, more = {}) =>
  Response.json(
    { error: 'invalid_token', error_description: why },
    {
      status: 401,
      headers: {
        ...more,
        'Cache-Control': 'no-store',
        'WWW-Authenticate': `Bearer error="invalid_token", error_description="${why}", resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp", scope="${SCOPE}"`,
      },
    },
  );

/* ---- who is asking ---- */
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/,
  NEVER = /^(javascript|data|blob|file|vbscript|about|view-source|filesystem|intent):$/i,
  url = t => {
    try {
      return new URL(t);
    } catch (e) {
      return null;
    }
  };
/* An address a code may be sent to: a secure one, one on the person's own computer, or a program's own kind of address. */
const fine = t => {
  const u = url(t);
  return !!u && !u.hash && !NEVER.test(u.protocol) && (u.protocol !== 'http:' || LOCAL.test(u.hostname));
};
/* The one asked for has to be one the program has named. On the person's own computer the port may differ, because it changes each time. */
const named = (L, t) =>
  L.some(x => {
    if (x === t) return true;
    const a = url(x),
      b = url(t);
    return (
      !!a &&
      !!b &&
      a.protocol === 'http:' &&
      b.protocol === 'http:' &&
      LOCAL.test(a.hostname) &&
      a.hostname === b.hostname &&
      a.pathname === b.pathname
    );
  });
const pack = x =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x))))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, ''),
  unpack = t =>
    JSON.parse(
      new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))),
    );
/* {name, host} of the program with this id, when it may be answered at this address; or null. */
export async function program(id, redirect) {
  if (!fine(redirect) || String(id).length > 2000 || redirect.length > 2000) return null;
  let L = [],
    name = '',
    host = '';
  try {
    if (/^https:\/\//.test(id)) {
      /* its own web address, where it says who it is */
      const u = new URL(id);
      if (u.pathname === '/' || u.hash || u.username) return null;
      const r = await fetch(id, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(7000) }),
        t = r.ok ? await r.text() : '';
      if (!t || t.length > 20000) return null;
      const j = JSON.parse(t);
      if (j.client_id !== id) return null;
      ({ redirect_uris: L, client_name: name } = j);
      host = u.host;
    } else if (id.startsWith('c.')) ({ r: L, n: name } = unpack(id.slice(2)));
    else return null;
  } catch (e) {
    return null;
  }
  if (!Array.isArray(L) || !named(L.map(String), redirect)) return null;
  const to = new URL(redirect);
  return {
    name:
      String(name || '')
        .replace(/[\u0000-\u001f]/g, '')
        .trim()
        .slice(0, 60) || 'An assistant',
    host: host || (to.protocol === 'https:' ? to.host : LOCAL.test(to.hostname) ? '' : to.protocol.slice(0, -1)),
    here: LOCAL.test(to.hostname),
  };
}

/* What the page at /authorize was opened with, checked. */
async function asked(q, origin) {
  if (q.response_type !== 'code') return { why: 'It asked for something this site does not give.' };
  if (q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge || ''))
    return { why: 'It did not bring a proof key.' };
  if (q.resource && q.resource.replace(/\/$/, '') !== origin + '/mcp')
    return { why: 'It wants to reach another address than this one.' };
  const who = await program(q.client_id || '', q.redirect_uri || '');
  return who ? { who } : { why: 'It could not be found out who is asking.' };
}

export async function connect(request, env, u) {
  const p = u.pathname,
    origin = u.origin,
    post = request.method === 'POST';
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: OPEN });
  if (/^\/\.well-known\/oauth-protected-resource(\/mcp)?$/.test(p))
    return say({
      resource: origin + '/mcp',
      resource_name: 'World Music Time Machine',
      authorization_servers: [origin],
      bearer_methods_supported: ['header'],
      scopes_supported: [SCOPE],
    });
  if (/^\/\.well-known\/oauth-authorization-server(\/mcp)?$/.test(p))
    return say({
      issuer: origin,
      authorization_endpoint: origin + '/authorize',
      token_endpoint: origin + '/token',
      registration_endpoint: origin + '/register',
      revocation_endpoint: origin + '/revoke',
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none'],
      revocation_endpoint_auth_methods_supported: ['none'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: [SCOPE],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
      service_documentation: origin + '/connect',
    });
  if (p.startsWith('/.well-known/')) return say({ error: 'Not found' }, 404);
  const t = post ? await request.text() : '';
  if (t.length > 20000) return no('invalid_request', 'That is too long.', 413);
  const json = () => {
      try {
        return JSON.parse(t) || {};
      } catch (e) {
        return {};
      }
    },
    form = () =>
      /json/.test(request.headers.get('Content-Type') || '') ? json() : Object.fromEntries(new URLSearchParams(t));

  /* A program without a web address of its own is given a name that holds what it said about itself, so there is no list to keep. */
  if (p === '/register' && post) {
    const { redirect_uris: r, client_name: n } = json();
    if (!Array.isArray(r) || !r.length || r.length > 8 || !r.every(x => typeof x === 'string' && fine(x)))
      return no('invalid_redirect_uri', 'Give one or more addresses to return to.');
    const client_id = 'c.' + pack({ r, n: String(n || '').slice(0, 60) });
    return client_id.length > 2000
      ? no('invalid_client_metadata', 'That is too long.')
      : say(
          {
            client_id,
            client_id_issued_at: Math.floor(Date.now() / 1000),
            client_name: n,
            redirect_uris: r,
            grant_types: ['authorization_code', 'refresh_token'],
            response_types: ['code'],
            token_endpoint_auth_method: 'none',
          },
          201,
        );
  }
  /* The page asks who it is that wants in, and then brings the person's yes. */
  if (p === '/api/authorize') {
    const q = post ? json() : Object.fromEntries(u.searchParams),
      { who, why } = await asked(q, origin);
    if (!who) return say({ error: why }, 400);
    if (!post) return say(who);
    const code = newToken(),
      r = await rpc(
        env,
        'connect_allow',
        {
          client: q.client_id,
          name: who.host && who.host !== who.name ? `${who.name} (${who.host})`.slice(0, 80) : who.name,
          redirect: q.redirect_uri,
          challenge: q.code_challenge,
          code,
        },
        (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''),
      ).catch(() => null);
    if (!r?.ok || (await r.text()) !== 'true')
      return say(
        {
          error:
            r?.status === 401
              ? 'Your sign-in has run out. Sign in again.'
              : 'The accounts service did not answer. Try again.',
        },
        502,
      );
    const to = new URL(q.redirect_uri);
    to.searchParams.set('code', code);
    if (q.state) to.searchParams.set('state', q.state);
    to.searchParams.set('iss', origin);
    return say({ to: to.href });
  }
  if (p === '/token' && post) {
    const q = form(),
      access = newToken(),
      refresh = newToken(),
      r = await (
        q.grant_type === 'authorization_code'
          ? rpc(env, 'connect_exchange', {
              code: q.code || '',
              client: q.client_id || '',
              redirect: q.redirect_uri || null,
              verifier: q.code_verifier || '',
              access,
              refresh,
            })
          : q.grant_type === 'refresh_token'
            ? rpc(env, 'connect_refresh', {
                refresh: q.refresh_token || '',
                client: q.client_id || null,
                access,
                fresh: refresh,
              })
            : Promise.resolve(null)
      ).catch(() => undefined);
    if (r === null) return no('unsupported_grant_type', 'Bring a code or a refresh token.');
    if (!r?.ok) return no('temporarily_unavailable', 'The accounts service did not answer. Try again.', 503);
    if ((await r.text()) !== 'true') return no('invalid_grant', 'This sign-in has ended. Connect again.');
    return say({
      access_token: access,
      token_type: 'Bearer',
      expires_in: 86400,
      refresh_token: refresh,
      scope: SCOPE,
    });
  }
  if (p === '/revoke' && post) {
    await rpc(env, 'connect_end', { token: form().token || '' }).catch(() => {});
    return say({});
  }
  return say({ error: 'Not found' }, 404);
}
export const CONNECT = /^\/(\.well-known\/.*|register|token|revoke|api\/authorize)$/;
