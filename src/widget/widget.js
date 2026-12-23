/* The playlist inside a chat (MCP Apps). The same room as on the site: play each song, keep it or take it out, and send it
   back, which also tells the agent in the conversation to look. Plain script, bundled into one page by build.py. */
import { artUrl, prevUrl, song } from '../shared/model.js';
import { findSound, askServer } from '../shared/apple.js';
const ORIGIN = '__ORIGIN__',
  $ = document.getElementById('app'),
  P = window.parent;
const I = {
  play: '<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14" stroke-width="4.2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  ok: '<path d="M5 12.8l4.6 4.7L19.5 7"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`,
  esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TINT = ['#b54a78', '#3f73b8', '#d9643a', '#8c7a62', '#6d5bb5', '#2f8f80', '#d59a2c', '#7a8c3c'],
  tint = id => {
    let h = 0;
    for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0;
    return TINT[Math.abs(h) % TINT.length];
  };

/* ---- talking to the chat ---- */
let seq = 0;
const asked = new Map();
const post = m => P.postMessage({ jsonrpc: '2.0', ...m }, '*'),
  ask = (method, params) =>
    new Promise((ok, no) => {
      const id = ++seq;
      asked.set(id, [ok, no]);
      post({ id, method, params });
      setTimeout(() => {
        if (asked.delete(id)) no(new Error('no answer'));
      }, 20000);
    });
const look = c => {
  if (c?.theme) document.documentElement.dataset.theme = c.theme;
};
addEventListener('message', e => {
  if (e.source !== P) return;
  const m = e.data;
  if (!m || m.jsonrpc !== '2.0') return;
  if (m.id != null && !m.method) {
    const a = asked.get(m.id);
    if (a) {
      asked.delete(m.id);
      m.error ? a[1](m.error) : a[0](m.result);
    }
    return;
  }
  if (m.method === 'ui/notifications/tool-result') result(m.params);
  else if (m.method === 'ui/notifications/host-context-changed') look(m.params);
  else if (m.method === 'ping' || m.method === 'ui/resource-teardown') {
    if (m.method !== 'ping') stop();
    post({ id: m.id, result: {} });
  }
});
let tall = 0;
new ResizeObserver(() => {
  const h = Math.ceil($.getBoundingClientRect().height);
  if (h && h !== tall) {
    tall = h;
    post({
      method: 'ui/notifications/size-changed',
      params: { width: Math.ceil(document.documentElement.clientWidth), height: h },
    });
  }
}).observe($);

/* ---- the playlist ---- */
let D = null,
  url = '',
  all = false,
  sent = '',
  note = '',
  live = null;
function result(r) {
  const c = r?.structuredContent || {};
  let id = c.playlist?.id;
  url = c.url || '';
  if (!id) {
    const m = /\/p\/([A-Za-z0-9]{12})/.exec((r?.content || []).map(x => x.text || '').join(' '));
    if (m) {
      id = m[1];
      url = ORIGIN + '/p/' + id;
    }
  }
  if (!id) {
    $.innerHTML = '<p class="wait">No playlist to show.</p>';
    return;
  }
  if (c.playlist) take(c.playlist);
  fresh(id);
  follow(id);
}
const take = p => {
  D = p;
  draw();
};
async function fresh(id) {
  try {
    const r = await fetch(`${ORIGIN}/api/rooms/${id}`);
    if (r.ok) take(await r.json());
  } catch (e) {}
}
/* What is marked on the site shows here at once, and the other way round. */
function follow(id) {
  if (live?.id === id) return;
  try {
    live?.w.close();
    const w = new WebSocket(ORIGIN.replace(/^http/, 'ws') + `/api/rooms/${id}/live`);
    live = { id, w };
    w.onmessage = e => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch (x) {
        return;
      }
      if (m.t === 'doc') take(m.doc);
      else if (m.t === 'mark' && D) {
        if (m.m) D.marks[m.id] = m.m;
        else delete D.marks[m.id];
        draw();
      }
    };
    w.onclose = () => {
      if (live?.w === w) live = null;
    };
  } catch (e) {}
}
async function mark(id, v) {
  const o = D.marks[id] || {},
    n = o.v === v ? 0 : v;
  D.marks[id] = { ...o, v: n };
  draw();
  tell();
  try {
    await fetch(`${ORIGIN}/api/rooms/${D.id}/mark`, { method: 'POST', body: JSON.stringify({ id, v: n }) });
  } catch (e) {}
}
/* The agent sees the verdicts with the next message, without being asked to act. */
let tm;
const count = v => D.songs.filter(s => D.marks[s.id]?.v === v),
  names = L => L.map(s => `${s.s[1]} – ${s.s[2]}`).join('; ');
function tell() {
  clearTimeout(tm);
  tm = setTimeout(
    () =>
      ask('ui/update-model-context', {
        content: [
          {
            type: 'text',
            text: `Playlist ${D.id}: the listener has kept ${count(1).length} and taken out ${count(-1).length} of ${D.songs.length} songs so far.${count(-1).length ? ' Taken out: ' + names(count(-1)) + '.' : ''}`,
          },
        ],
      }).catch(() => {}),
    700,
  );
}
async function send() {
  const text = note.trim();
  sent = 'busy';
  draw();
  try {
    await fetch(`${ORIGIN}/api/rooms/${D.id}/review`, { method: 'POST', body: JSON.stringify({ text }) });
    const c = {
      type: 'text',
      text: `I have listened to playlist ${D.id}. I kept ${count(1).length} and took out ${count(-1).length}.${text ? ' ' + text : ''} Read it and change it.`,
    };
    await ask('ui/message', { role: 'user', content: [c] }).catch(() =>
      ask('ui/message', { role: 'user', content: c }),
    );
    sent = 'ok';
    note = '';
  } catch (e) {
    sent = 'told';
  }
  draw();
}

/* ---- sound ---- */
const A = new Audio();
let cur = -1,
  busy = false;
A.preload = 'auto';
A.addEventListener('timeupdate', () => {
  const b = $.querySelector('.r.on .bar');
  if (b && A.duration) b.style.transform = `scaleX(${A.currentTime / A.duration})`;
});
A.addEventListener('ended', () => play(cur + 1));
for (const e of ['play', 'pause']) A.addEventListener(e, () => draw());
const stop = () => {
  A.pause();
};
async function play(i) {
  const s = D.songs[i];
  if (!s) {
    cur = -1;
    draw();
    return;
  }
  if (i === cur && A.src) {
    A.paused ? A.play().catch(() => {}) : A.pause();
    return;
  }
  cur = i;
  busy = true;
  if (i >= 7 && !all && i >= shown()) all = true;
  draw();
  const x = song(s.s);
  let u = prevUrl(x.prev);
  if (!u) {
    const f = (await findSound(x)) || (await askServer(x, ORIGIN));
    u = f?.url || '';
    if (f?.art && !s.s[6]) s.s[6] = f.art;
  }
  if (cur !== i) return;
  busy = false;
  if (!u) {
    s.mute = true;
    draw();
    play(i + 1);
    return;
  }
  A.src = u;
  try {
    await A.play();
  } catch (e) {}
  draw();
}

const shown = () => (all || D.songs.length <= 9 ? D.songs.length : 7);
function draw() {
  if (!D) return;
  const f = document.activeElement?.id === 'say';
  const art = D.songs.filter(s => s.s[6]).slice(0, 4),
    n = shown();
  let ch = '',
    H = '';
  D.songs.slice(0, n).forEach((s, i) => {
    const x = song(s.s),
      m = D.marks[s.id] || {},
      on = i === cur;
    if (s.ch !== ch) {
      ch = s.ch;
      const c = D.chapters.find(c => c.id === ch);
      if (c && D.chapters.length > 1) H += `<div class="ch">${esc(c.title)}</div>`;
    }
    H += `<div class="r${on ? ' on' : ''}${m.v < 0 ? ' out' : ''}"><button class="ar" data-play="${i}" style="--c:${tint(s.id)}" aria-label="${on && !A.paused ? 'Pause' : 'Play'} ${esc(x.title)}">${x.art ? `<img alt="" src="${esc(artUrl(x.art, 100))}">` : `<u>${esc([...(x.title.replace(/^\W+/u, '') || x.title)][0].toUpperCase())}</u>`}<i>${svg(on && !A.paused ? 'pause' : 'play')}</i></button><button class="tx" data-play="${i}"><b>${esc(x.title)}${s.fresh ? '<span class="new" style="display:inline-block">New</span>' : ''}</b><span>${esc(x.artist)}${x.year ? ' · ' + x.year : ''}${s.mute ? ' · no sound' : ''}</span>${s.note ? `<em>${esc(s.note)}</em>` : ''}</button><span class="jv"><button class="no${m.v < 0 ? ' on' : ''}" data-no="${esc(s.id)}" aria-label="Take out" aria-pressed="${m.v < 0}"><i>${svg('x')}</i></button><button class="yes${m.v > 0 ? ' on' : ''}" data-yes="${esc(s.id)}" aria-label="Keep" aria-pressed="${m.v > 0}"><i>${svg('ok')}</i></button></span>${on ? '<span class="bar"></span>' : ''}</div>`;
  });
  $.innerHTML = `<div class="hd"><div class="mos"${art.length < 4 ? ' style="grid-template-columns:1fr"' : ''}>${(art.length < 4 ? art.slice(0, 1) : art).map(s => `<img alt="" src="${esc(artUrl(s.s[6], 100))}">`).join('')}</div><div class="tt"><b>${esc(D.title)}</b><span>${D.songs.length} songs${D.for && !D.title.toLowerCase().includes(D.for.toLowerCase()) ? ', for ' + esc(D.for) : ''}</span></div><button class="pl" data-play="${cur < 0 ? 0 : cur}" aria-label="${A.paused ? 'Play' : 'Pause'}">${svg(cur >= 0 && !A.paused ? 'pause' : 'play')}</button></div>${H}${n < D.songs.length ? `<button class="more" data-more>Show all ${D.songs.length}</button>` : ''}
    <div class="ft">${sent === 'ok' ? '<p class="nt">Sent. The answer follows in the chat.</p>' : sent === 'told' ? '<p class="nt">Saved. Say in the chat that you are done, and the agent will read it.</p>' : `<textarea id="say" rows="1" maxlength="1200" placeholder="What should change?">${esc(note)}</textarea>`}<div>${sent === 'ok' || sent === 'told' ? '' : `<button class="b p" data-send${sent === 'busy' ? ' disabled' : ''}>Send back</button>`}<button class="b" data-open>Open the full player</button></div></div>`;
  if (f) {
    const t = document.getElementById('say');
    if (t) {
      t.focus();
      t.setSelectionRange(t.value.length, t.value.length);
    }
  }
}
$.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.play !== undefined) play(+d.play);
  else if (d.no) mark(d.no, -1);
  else if (d.yes) mark(d.yes, 1);
  else if ('more' in d) {
    all = true;
    draw();
  } else if ('send' in d) send();
  else if ('open' in d) {
    stop();
    ask('ui/open-link', { url: url || ORIGIN + '/p/' + D.id }).catch(() => window.open(url, '_blank'));
  }
});
$.addEventListener('input', e => {
  if (e.target.id === 'say') note = e.target.value;
});

ask('ui/initialize', {
  protocolVersion: '2026-01-26',
  clientInfo: { name: 'world-music-time-machine', version: '2.0.0' },
  appInfo: { name: 'world-music-time-machine', version: '2.0.0' },
  appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] },
})
  .then(r => {
    look(r?.hostContext);
    post({ method: 'ui/notifications/initialized', params: {} });
  })
  .catch(() => {
    $.innerHTML = '<p class="wait">Open the link in the chat to listen.</p>';
  });
if (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme:dark)').matches)
  document.documentElement.dataset.theme = 'dark';
