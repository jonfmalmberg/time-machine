/* The playlist inside a chat (MCP Apps). The same room as on the site: play each song, keep it or take it out, change the list by hand,
   and send it back, which also tells the agent in the conversation to look. Bundled into one page by build.py. */
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { artUrl, prevUrl, song } from '../shared/model.js';
import { findSound, askServer } from '../shared/apple.js';
import { Editor } from '../shared/editor.jsx';
import { Icon } from './signs.jsx';
const ORIGIN = '__ORIGIN__',
  $ = document.getElementById('app'),
  P = window.parent,
  /* the first picture takes the place of the words that are in the page from the start */
  show = x => {
    if (!$.dataset.on) $.textContent = '';
    $.dataset.on = '1';
    render(x, $);
  };

/* ---- talking to the chat ---- */
let seq = 0,
  host = {}; // theme, displayMode, availableDisplayModes, safeAreaInsets
const asked = new Map();
const post = m => P.postMessage({ jsonrpc: '2.0', ...m }, '*'),
  ask = (method, params, wait = 20000) =>
    new Promise((ok, no) => {
      const id = ++seq;
      asked.set(id, [ok, no]);
      post({ id, method, params });
      setTimeout(() => {
        if (asked.delete(id)) no(new Error('no answer'));
      }, wait);
    });
const look = c => {
  host = { ...host, ...c };
  if (c?.theme) document.documentElement.dataset.theme = c.theme;
  if (D) draw();
};
const full = () => host.displayMode === 'fullscreen',
  canGrow = () => !!host.availableDisplayModes?.includes('fullscreen') && !full(),
  /* only from a click: the chat refuses it otherwise */
  mode = async m => {
    try {
      const r = await ask('ui/request-display-mode', { mode: m });
      look({ displayMode: r?.mode || host.displayMode });
    } catch (e) {}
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
    if (m.method !== 'ping') A.pause();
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
  key = '', // what its maker holds; without it the site shows no more than the maker shares
  all = false,
  editing = false,
  adding = null, // the section a song is looked for
  sent = '',
  note = '',
  hand = false, // changed by hand since the agent last looked
  live = null;
const room = (act = '', body) =>
  fetch(`${ORIGIN}/api/rooms/${D?.id || live?.id}${act && '/' + act}`, {
    method: body ? 'POST' : 'GET',
    headers: key ? { 'X-Key': key } : {},
    body: body && JSON.stringify(body),
  }).then(async r => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'That did not work. Try again.');
    return j;
  });
const page = () => `${ORIGIN}/p/${D.id}${key ? '#' + key : ''}`;
function result(r) {
  const c = r?.structuredContent || {},
    m = /\/p\/([A-Za-z0-9]{12})(?:#([A-Za-z0-9]{16}))?/.exec((r?.content || []).map(x => x.text || '').join(' ')),
    id = c.playlist?.id || m?.[1];
  key = c.key || m?.[2] || '';
  if (!id) return show(<p class="wait">No playlist to show.</p>);
  live = { id };
  if (c.playlist) take(c.playlist);
  room().then(take, () => {});
  follow(id);
}
const take = d => {
  if (D && D.id === d.id && d.v < D.v) return;
  D = d;
  draw();
};
/* What is marked or changed on the site shows here at once, and the other way round. */
function follow(id) {
  try {
    const w = new WebSocket(ORIGIN.replace(/^http/, 'ws') + `/api/rooms/${id}/live?hello`);
    live = { id, w };
    w.onopen = () => w.send(JSON.stringify({ t: 'hello', k: key }));
    w.onmessage = e => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch (x) {
        return;
      }
      if (m.t === 'doc') take(m.doc);
      else if (m.t === 'mark' && D) {
        const M = { ...D.marks };
        m.m ? (M[m.id] = m.m) : delete M[m.id];
        D = { ...D, marks: M };
        draw();
      }
    };
    w.onclose = () => {
      if (live?.w !== w) return;
      setTimeout(() => {
        if (live?.w !== w) return;
        room().then(take, () => {});
        follow(id);
      }, 4000);
    };
  } catch (e) {}
}
function mark(id, v) {
  const o = D.marks[id] || {},
    n = o.v === v ? 0 : v;
  D = { ...D, marks: { ...D.marks, [id]: { ...o, v: n } } };
  draw();
  tell();
  room('mark', { id, v: n }).catch(e => say(e.message));
}
const change = e => {
  hand = true;
  tell();
  return room('edit', e).then(
    r => {
      if (live?.w?.readyState !== 1) room().then(take, () => {});
      return r;
    },
    x => {
      say(x.message);
      room().then(take, () => {});
    },
  );
};
/* The agent sees the verdicts with the next message, without being asked to act. */
let tm;
const count = v => D.songs.filter(s => D.marks[s.id]?.v === v),
  names = L => L.map(s => `${s.s[1]} – ${s.s[2]}`).join('; ');
const tell = () => {
  clearTimeout(tm);
  tm = setTimeout(() => ask('ui/update-model-context', context()).catch(() => {}), 700);
};
const context = () => ({
  content: [
    {
      type: 'text',
      text: `Playlist ${D.id}${key ? '#' + key : ''} (“${D.title}”): the listener has kept ${count(1).length} and taken out ${count(-1).length} of ${D.songs.length} songs so far.${count(-1).length ? ` Taken out: ${names(count(-1))}.` : ''}${hand ? ' They have changed the list by hand. Read it again with read_playlist before you edit, and leave what they arranged as it is.' : ''}`,
    },
  ],
});
async function send() {
  const text = note.trim();
  sent = 'busy';
  draw();
  try {
    await room('review', { text });
    clearTimeout(tm);
    await ask('ui/update-model-context', context()).catch(() => {});
    const c = {
      type: 'text',
      text: `I have listened to “${D.title}” and sent it back: ${count(1).length} kept, ${count(-1).length} out.${text ? ' ' + text : ''} Read it again and change it.`,
    };
    if (full()) mode('inline');
    await ask('ui/message', { role: 'user', content: [c] }, 60000).catch(() =>
      ask('ui/message', { role: 'user', content: c }, 60000),
    );
    sent = 'ok';
    note = '';
    hand = false;
  } catch (e) {
    sent = 'told';
  }
  draw();
}

/* ---- sound ---- */
const A = new Audio();
let cur = null, // the song that plays, as the model writes it
  queue = [];
const mute = new Set();
A.preload = 'auto';
A.addEventListener('timeupdate', () => {
  const b = $.querySelector('.r.on .bar');
  if (b && A.duration) b.style.transform = `scaleX(${A.currentTime / A.duration})`;
});
A.addEventListener('ended', () => next());
for (const e of ['play', 'pause']) A.addEventListener(e, () => draw());
const next = () => {
  const i = queue.findIndex(s => s.id === cur?.id);
  if (queue[i + 1]) play(queue[i + 1], queue);
  else {
    cur = null;
    draw();
  }
};
async function play(s, L) {
  if (s.id === cur?.id && A.src) return A.paused ? A.play().catch(() => {}) : A.pause();
  queue = L;
  cur = s;
  draw();
  let u = prevUrl(s.prev);
  if (!u) {
    /* an old record that the Internet Archive has is known to our server, and it plays whole */
    const f = (s.sv & 8 ? null : await findSound(s)) || (await askServer(s, ORIGIN));
    u = f?.url || '';
  }
  if (cur !== s) return;
  if (!u) {
    mute.add(s.id);
    return next();
  }
  A.src = u;
  try {
    await A.play();
  } catch (e) {}
  draw();
}

/* ---- pieces ---- */
const TINT = ['#b54a78', '#3f73b8', '#d9643a', '#8c7a62', '#6d5bb5', '#2f8f80', '#d59a2c', '#7a8c3c'],
  tint = id => {
    let h = 0;
    for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0;
    return TINT[Math.abs(h) % TINT.length];
  };
const Art = ({ s, size = 48, children }) => (
  <span class="ar" style={{ width: size + 'px', height: size + 'px', '--c': tint(s.id) }}>
    {s.art ? (
      <img alt="" src={artUrl(s.art, 100)} />
    ) : (
      <u>{[...(s.title.replace(/^\W+/u, '') || s.title)][0]?.toUpperCase()}</u>
    )}
    {children}
  </span>
);
let msg = null,
  menu = null;
const say = (text, act) => {
  const m = (msg = { text, act });
  draw();
  setTimeout(
    () => {
      if (msg === m) {
        msg = null;
        draw();
      }
    },
    act ? 5000 : 2800,
  );
};
const Said = () => (
  <div class="over" role="status">
    {msg && (
      <div class="said">
        <span class="grow">{msg.text}</span>
        {msg.act && (
          <button
            onClick={() => {
              const f = msg.act[1];
              msg = null;
              f();
              draw();
            }}
          >
            {msg.act[0]}
          </button>
        )}
      </div>
    )}
  </div>
);
const openMenu = (el, items) => {
  menu = { r: el.getBoundingClientRect(), L: items.filter(Boolean) };
  draw();
};
function Menu() {
  if (!menu) return null;
  const h = menu.L.length * 46 + 12,
    y = menu.r.bottom + scrollY + 6,
    shut = () => {
      menu = null;
      draw();
    };
  return (
    <>
      <div class="veil" onClick={shut} />
      <div
        class="menu"
        role="menu"
        style={{
          top: Math.max(6, y + h > document.documentElement.scrollHeight ? menu.r.top + scrollY - h - 6 : y) + 'px',
          [menu.r.left < innerWidth / 2 ? 'left' : 'right']:
            (menu.r.left < innerWidth / 2 ? menu.r.left : innerWidth - menu.r.right) + 'px',
        }}
      >
        {menu.L.map(x => (
          <button
            key={x.label}
            role="menuitem"
            onClick={() => {
              shut();
              x.on();
            }}
          >
            <Icon n={x.icon} />
            <span>
              {x.label}
              {x.sub && <small>{x.sub}</small>}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

/* ---- finding a song for a section ---- */
function Add({ to, close }) {
  const [q, set] = useState(''),
    [R, setR] = useState(null),
    [busy, setBusy] = useState(false),
    box = useRef(),
    c = D.chapters.find(c => c.id === to),
    have = new Set(D.songs.map(s => s.id));
  useEffect(() => box.current?.focus(), []);
  useEffect(() => {
    if (q.trim().length < 2) return setR(null);
    let on = true;
    const t = setTimeout(async () => {
      try {
        const r = await (await fetch(`${ORIGIN}/api/find?q=${encodeURIComponent(q.trim())}`)).json();
        if (on) setR((r.songs || []).map(song));
      } catch (e) {
        if (on) setR([]);
      }
    }, 280);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [q]);
  const put = async x => {
    setBusy(true);
    const r = await change({ add: [{ ...x, chapter: to }] });
    setBusy(false);
    if (r)
      say(
        r.added?.length ? (r.other ? 'Only another recording was found. It is in' : 'Added') : 'No such song was found',
      );
  };
  return (
    <main class="page">
      <div class="top">
        <b class="grow trunc">{c ? `Add to “${c.title}”` : 'Add a song'}</b>
        <button class="btn small prime" onClick={close}>
          Done
        </button>
      </div>
      <Said />
      <label class="find">
        <Icon n="search" />
        <input
          ref={box}
          value={q}
          placeholder="Title or artist"
          aria-label="Title or artist"
          enterkeyhint="search"
          onInput={e => set(e.currentTarget.value)}
        />
      </label>
      {R?.slice(0, 20).map(s => (
        <div key={s.id} class={'r add' + (cur?.id === s.id ? ' on' : '')}>
          <button
            aria-label={`${cur?.id === s.id && !A.paused ? 'Pause' : 'Play'} ${s.title}`}
            onClick={() => play(s, [s])}
          >
            <Art s={s}>
              <i>
                <Icon n={cur?.id === s.id && !A.paused ? 'pause' : 'play'} />
              </i>
            </Art>
          </button>
          <span class="tx">
            <b>{s.title}</b>
            <span>
              {s.artist}
              {s.year ? ` · ${s.year}` : ''}
            </span>
          </span>
          <button class="btn small" disabled={have.has(s.id) || busy} onClick={() => put({ id: s.id })}>
            {have.has(s.id) ? 'In it' : 'Add'}
          </button>
        </div>
      ))}
      {R && !R.length && (
        <div class="none">
          <p>The library has nothing by that name.</p>
          {/ [-–—] /.test(q) ? (
            <button class="btn wide" disabled={busy} onClick={() => put({ song: q.trim() })}>
              Look for “{q.trim()}” elsewhere
            </button>
          ) : (
            <p class="cap">Write it as artist, dash, title, and it is looked for elsewhere.</p>
          )}
        </div>
      )}
    </main>
  );
}

/* ---- the whole ---- */
const FEW = 7;
function Listen({ S }) {
  const by = Object.fromEntries(S.map(s => [s.id, s])),
    few = !all && !full() && D.songs.length > FEW + 2,
    L = few ? D.songs.slice(0, FEW) : D.songs,
    art = S.filter(s => s.art).slice(0, 4),
    on = cur && !A.paused,
    may = (D.may || 3) >= 2,
    left = S.filter(s => !(D.marks[s.id]?.v < 0));
  return (
    <>
      <div class="hd">
        <div class="mos" style={art.length < 4 ? 'grid-template-columns:1fr' : null}>
          {(art.length < 4 ? art.slice(0, 1) : art).map(s => (
            <img key={s.id} alt="" src={artUrl(s.art, 100)} />
          ))}
        </div>
        <div class="tt">
          <b>{D.title}</b>
          <span>
            {D.songs.length} songs
            {D.for && !D.title.toLowerCase().includes(D.for.toLowerCase()) ? `, for ${D.for}` : ''}
          </span>
        </div>
        <button
          class="pl"
          aria-label={on ? 'Pause' : 'Play'}
          onClick={() => (cur ? play(cur, queue) : left[0] && play(left[0], left))}
        >
          <Icon n={on ? 'pause' : 'play'} />
        </button>
      </div>
      <Said />
      {L.map((x, i) => {
        const s = by[x.id],
          v = D.marks[x.id]?.v || 0,
          c = x.ch !== L[i - 1]?.ch && D.chapters.length > 1 && D.chapters.find(c => c.id === x.ch),
          now = cur?.id === x.id;
        return [
          c && (
            <div key={c.id} class="ch">
              {c.title}
            </div>
          ),
          <div key={x.id} class={`r${now ? ' on' : ''}${v < 0 ? ' out' : ''}`}>
            <button
              aria-label={`${now && on ? 'Pause' : 'Play'} ${s.title}`}
              onClick={() => play(s, left.includes(s) ? left : S)}
            >
              <Art s={s}>
                <i>
                  <Icon n={now && on ? 'pause' : 'play'} />
                </i>
              </Art>
            </button>
            <button class="tx" onClick={() => play(s, left.includes(s) ? left : S)}>
              <b>
                {s.title}
                {x.fresh && <span class="new">New</span>}
              </b>
              <span>
                {s.artist}
                {s.year ? ` · ${s.year}` : ''}
                {mute.has(s.id) ? ' · no sound' : ''}
              </span>
              {x.note && <em>{x.note}</em>}
            </button>
            {may && (
              <span class="jv">
                <button
                  class={'no' + (v < 0 ? ' on' : '')}
                  aria-label={'Take out ' + s.title}
                  aria-pressed={v < 0}
                  onClick={() => mark(x.id, -1)}
                >
                  <i>
                    <Icon n="x" />
                  </i>
                </button>
                <button
                  class={'yes' + (v > 0 ? ' on' : '')}
                  aria-label={'Keep ' + s.title}
                  aria-pressed={v > 0}
                  onClick={() => mark(x.id, 1)}
                >
                  <i>
                    <Icon n="check" />
                  </i>
                </button>
              </span>
            )}
            {now && <span class="bar" />}
          </div>,
        ];
      })}
      {few && (
        <button
          class="more"
          onClick={() => {
            if (canGrow()) mode('fullscreen');
            else {
              all = true;
              draw();
            }
          }}
        >
          Show all {D.songs.length}
        </button>
      )}
      <div class="ft">
        {sent === 'ok' ? (
          <p class="nt">Sent. The answer follows in the chat.</p>
        ) : sent === 'told' ? (
          <p class="nt">Saved. Say in the chat that you are done, and the agent will read it.</p>
        ) : (
          may && (
            <textarea
              rows={1}
              maxLength={1200}
              value={note}
              placeholder="What should change?"
              aria-label="What should change?"
              onInput={e => {
                note = e.currentTarget.value;
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = Math.min(160, e.currentTarget.scrollHeight) + 'px';
              }}
            />
          )
        )}
        <div>
          {may && sent !== 'ok' && sent !== 'told' && (
            <button class="btn prime" disabled={sent === 'busy'} onClick={send}>
              Send back
            </button>
          )}
          {may && (
            <button
              class="btn"
              onClick={() => {
                editing = true;
                sent = '';
                draw();
                if (canGrow()) mode('fullscreen');
              }}
            >
              <Icon n="pencil" />
              Edit
            </button>
          )}
          <button
            class="btn"
            onClick={() => {
              A.pause();
              ask('ui/open-link', { url: page() }).catch(() => window.open(page(), '_blank'));
            }}
          >
            Open the site
          </button>
        </div>
      </div>
    </>
  );
}
function View() {
  const S = D.songs.map(x => song(x.s)),
    i = full() ? host.safeAreaInsets || {} : {},
    pad = full()
      ? {
          '--it': (i.top || 0) + 'px',
          paddingTop: (i.top || 0) + 'px',
          paddingRight: (i.right || 0) + 'px',
          paddingBottom: (i.bottom || 0) + 24 + 'px',
          paddingLeft: (i.left || 0) + 'px',
        }
      : null;
  return (
    <div class={'card' + (full() ? ' full' : '')} style={pad}>
      {adding ? (
        <Add
          to={adding}
          close={() => {
            adding = null;
            draw();
          }}
        />
      ) : editing ? (
        <>
          <Said />
          <Editor
            d={D}
            songs={S}
            edit={change}
            add={id => {
              adding = id;
              draw();
              scrollTo(0, 0);
            }}
            flow={() =>
              room('flow', {}).then(
                () => live?.w?.readyState === 1 || setTimeout(() => room().then(take, () => {}), 1500),
                x => say(x.message),
              )
            }
            done={() => {
              editing = false;
              draw();
              if (full()) mode('inline');
            }}
            K={{
              Icon,
              Art,
              menu: openMenu,
              toast: say,
              now: cur?.id,
              playing: !!cur && !A.paused,
              play,
            }}
          />
        </>
      ) : (
        <Listen S={S} />
      )}
      <Menu />
    </div>
  );
}
function draw() {
  if (D) show(<View />);
}

ask('ui/initialize', {
  protocolVersion: '2026-01-26',
  clientInfo: { name: 'world-music-time-machine', version: '2.1.0' },
  appInfo: { name: 'world-music-time-machine', version: '2.1.0' },
  appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] },
})
  .then(r => {
    look(r?.hostContext);
    post({ method: 'ui/notifications/initialized', params: {} });
  })
  .catch(() => {
    if (!D) show(<p class="wait">Open the link in the chat to listen.</p>);
  });
if (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme:dark)').matches)
  document.documentElement.dataset.theme = 'dark';
