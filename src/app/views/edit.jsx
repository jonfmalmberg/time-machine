/* A playlist changed by hand: the order of the songs, the sections and their names, what is in it. Every change is kept at once, so
   "Done" only goes back to the list. The whole order is sent each time (`layout` in worker/room.js), which leaves nothing to get out of
   step when an agent changes the list at the same moment. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Art, openMenu } from '../ui/kit.jsx';
import * as P from '../core/player.js';
import { songsOf } from '../core/rooms.js';
import { toast } from '../core/store.js';

const parts = d =>
  d.chapters.map(c => ({ id: c.id, title: c.title, songs: d.songs.filter(s => s.ch === c.id).map(s => s.id) }));
/* What is on the screen, with what the playlist has gained or lost elsewhere since. */
function merge(W, d, gone) {
  const left = new Map(d.songs.filter(s => !gone.has(s.id)).map(s => [s.id, s])),
    N = W.map(c => ({ ...c, songs: c.songs.filter(i => left.delete(i)) }));
  for (const c of d.chapters) if (!N.some(x => x.id === c.id)) N.push({ id: c.id, title: c.title, songs: [] });
  for (const s of left.values()) {
    const c = N.find(x => x.id === s.ch),
      before = d.songs[d.songs.indexOf(s) - 1],
      at = before && before.ch === s.ch ? c.songs.indexOf(before.id) : -1;
    c.songs.splice(before && before.ch === s.ch && at < 0 ? c.songs.length : at + 1, 0, s.id);
  }
  return N;
}
const mixed = L => {
  const o = [...L];
  for (let i = o.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
};

/* `add(section)` opens the sheet that finds a song, `flow()` asks the agent for an order. */
export function EditRoom({ d, L, done, add, flow }) {
  const by = Object.fromEntries(songsOf(d).map(s => [s.id, s])),
    [W, setW] = useState(() => parts(d)),
    [name, setName] = useState(d.title),
    box = useRef(),
    gone = useRef(new Set()),
    due = useRef(null), // changes not sent yet
    last = useRef(W),
    held = useRef(null); // the row that was let go, and where on the screen
  last.current = W;
  const send = () => {
    clearTimeout(due.current?.t);
    const e = due.current?.e;
    due.current = null;
    if (e) L.edit(e);
  };
  const later = e => {
    clearTimeout(due.current?.t);
    due.current = { e: { ...due.current?.e, ...e }, t: setTimeout(send, 500) };
  };
  const keep = N => {
    setW(N);
    later({ layout: N });
  };
  useEffect(() => send, []);
  useEffect(() => setW(w => merge(w, d, gone.current)), [d.v]);

  /* ---- dragging: the row follows the finger, the others make room, and the page moves along near its edges ---- */
  const grab = (e, id) => {
    e.preventDefault();
    const at = e.currentTarget,
      R = [...box.current.querySelectorAll('[data-k]')].map(n => {
        const r = n.getBoundingClientRect();
        return { n, k: n.dataset.k, top: r.top + scrollY, h: r.height };
      }),
      i0 = R.findIndex(r => r.k === 's:' + id),
      me = R[i0],
      y0 = e.clientY + scrollY;
    let y = e.clientY,
      to = i0,
      frame = 0;
    at.setPointerCapture(e.pointerId);
    box.current.classList.add('moving');
    me.n.classList.add('held');
    const place = () => {
      const dy = y + scrollY - y0,
        mid = me.top + me.h / 2 + dy;
      me.n.style.transform = `translateY(${dy}px)`;
      to = i0;
      R.forEach((r, i) => {
        if (i === i0 || !i) return; // nothing goes above the first section
        const past = i < i0 ? mid < r.top + r.h / 2 : mid > r.top + r.h / 2;
        if (past) to += i < i0 ? -1 : 1;
        r.n.style.transform = past ? `translateY(${i < i0 ? me.h : -me.h}px)` : '';
      });
    };
    const tick = () => {
      const foot = innerHeight - 190,
        v = y < 130 ? (y - 130) / 7 : y > foot ? (y - foot) / 7 : 0;
      if (v) {
        scrollBy(0, v);
        place();
      }
      frame = requestAnimationFrame(tick);
    };
    const move = m => {
      y = m.clientY;
      place();
    };
    const drop = () => {
      cancelAnimationFrame(frame);
      at.removeEventListener('pointermove', move);
      at.removeEventListener('pointerup', drop);
      at.removeEventListener('pointercancel', drop);
      held.current = { n: me.n, top: me.n.getBoundingClientRect().top, rows: R.map(r => r.n) };
      const K = R.map(r => r.k).filter(k => k !== me.k),
        N = [];
      K.splice(to, 0, me.k);
      for (const k of K) {
        if (k[0] === 'c') N.push({ ...W.find(c => c.id === k.slice(2)), songs: [] });
        else if (k[0] === 's') N[N.length - 1].songs.push(k.slice(2));
      }
      keep(N);
    };
    at.addEventListener('pointermove', move);
    at.addEventListener('pointerup', drop);
    at.addEventListener('pointercancel', drop);
    frame = requestAnimationFrame(tick);
  };
  useLayoutEffect(() => {
    const h = held.current;
    if (!h) return;
    held.current = null;
    box.current.classList.remove('moving');
    for (const n of h.rows) n.style.transform = '';
    const from = h.top - h.n.getBoundingClientRect().top;
    h.n
      .animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' })
      .finished.then(
        () => h.n.classList.remove('held'),
        () => {},
      );
  }, [W]);
  const step = (id, by_) => {
    /* the same with the arrow keys: past the end of a section it goes into the next */
    const N = W.map(c => ({ ...c, songs: [...c.songs] })),
      c = N.findIndex(x => x.songs.includes(id)),
      i = N[c].songs.indexOf(id),
      j = i + by_;
    N[c].songs.splice(i, 1);
    if (j < 0 && c > 0) N[c - 1].songs.push(id);
    else if (j > N[c].songs.length && c < N.length - 1) N[c + 1].songs.unshift(id);
    else N[c].songs.splice(Math.max(0, j), 0, id);
    keep(N);
  };

  const out = (c, id) => {
    const after = c.songs[c.songs.indexOf(id) - 1];
    gone.current.add(id);
    setW(W.map(x => ({ ...x, songs: x.songs.filter(i => i !== id) })));
    send();
    L.edit({ remove: [id] });
    toast(`“${by[id].title}” is out`, [
      'Undo',
      () => {
        const N = last.current.map(x => {
          if (x.id !== c.id) return x;
          const S = [...x.songs];
          S.splice(S.indexOf(after) + 1, 0, id);
          return { ...x, songs: S };
        });
        gone.current.delete(id);
        L.edit({ add: [{ id, chapter: c.id }], layout: N });
      },
    ]);
  };
  const shift = (i, k) => {
    const N = [...W];
    [N[i], N[i + k]] = [N[i + k], N[i]];
    keep(N);
  };
  const section = () => {
    const id = 'c' + (Math.max(0, ...W.map(c => +c.id.slice(1) || 0), ...d.chapters.map(c => +c.id.slice(1) || 0)) + 1);
    keep([...W, { id, title: 'New section', songs: [] }]);
    setTimeout(() => {
      const f = box.current?.querySelector(`[data-k="c:${id}"] input`);
      f?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      f?.focus({ preventScroll: true });
      f?.select();
    }, 60);
  };
  const sorted = f => keep(W.map(c => ({ ...c, songs: f(c.songs) }))),
    year = i => by[i]?.year || 9999;
  const list = () =>
    W.flatMap(c => c.songs)
      .map(i => by[i])
      .filter(Boolean);
  return (
    <main class="page narrow editing">
      <div class="top">
        <button
          class="chip"
          onClick={e =>
            openMenu(e.currentTarget, [
              { icon: 'clock', label: 'Oldest first', on: () => sorted(S => [...S].sort((a, b) => year(a) - year(b))) },
              { icon: 'clock', label: 'Newest first', on: () => sorted(S => [...S].sort((a, b) => year(b) - year(a))) },
              { icon: 'shuffle', label: 'Shuffle', sub: 'Within each section', on: () => sorted(mixed) },
              null,
              {
                icon: 'sparkles',
                label: 'The best flow',
                sub: 'The agent puts them in an order that builds and settles',
                on: () => {
                  send();
                  flow();
                },
              },
            ])
          }
        >
          <Icon n="sort" />
          Order
        </button>
        <div class="grow" />
        <button
          class="btn small prime"
          onClick={() => {
            send();
            done();
          }}
        >
          Done
        </button>
      </div>
      <input
        class="big edname"
        value={name}
        maxLength={80}
        aria-label="Title of the playlist"
        onInput={e => {
          setName(e.currentTarget.value);
          if (e.currentTarget.value.trim()) later({ title: e.currentTarget.value.trim() });
        }}
      />
      <p class="cap" style="margin:2px 0 8px">
        Drag a song by its handle. Everything is kept as you go.
      </p>
      <div class="ed" ref={box}>
        {W.map((c, i) => (
          <section key={c.id}>
            <header class="edh" data-k={'c:' + c.id}>
              <input
                value={c.title}
                maxLength={60}
                aria-label={'Name of section ' + (i + 1)}
                onInput={e => keep(W.map(x => (x === c ? { ...x, title: e.currentTarget.value } : x)))}
              />
              <button
                class="ib sm"
                aria-label={'More for ' + c.title}
                onClick={e =>
                  openMenu(e.currentTarget, [
                    i > 0 && { icon: 'send', label: 'Move the section up', on: () => shift(i, -1) },
                    i < W.length - 1 && { icon: 'downward', label: 'Move the section down', on: () => shift(i, 1) },
                    null,
                    W.length > 1 && {
                      icon: 'x',
                      label: 'Remove the heading',
                      sub: `Its songs join “${W[i ? i - 1 : 1].title}”`,
                      on: () => {
                        const N = W.map(x => ({ ...x }));
                        if (i) N[i - 1].songs = [...N[i - 1].songs, ...c.songs];
                        else N[1].songs = [...c.songs, ...N[1].songs];
                        N.splice(i, 1);
                        keep(N);
                      },
                    },
                  ])
                }
              >
                <Icon n="more" />
              </button>
            </header>
            {c.songs.map(id => {
              const s = by[id];
              if (!s) return null;
              const now = P.now.value?.id === id;
              return (
                <div key={id} class="edr" data-k={'s:' + id}>
                  <button class="edx" aria-label={'Take out ' + s.title} onClick={() => out(c, id)}>
                    <Icon n="minus" />
                  </button>
                  <button
                    class="eda"
                    aria-label={(now && P.playing.value ? 'Pause ' : 'Play ') + s.title}
                    onClick={() => {
                      const S = list();
                      now
                        ? P.toggle()
                        : P.play(S, S.indexOf(s), { kind: 'room', room: d.id, title: d.title, href: '/p/' + d.id });
                    }}
                  >
                    <Art s={s} size={44} r={9} />
                  </button>
                  <span class="grow">
                    <span class={'tt trunc' + (now ? ' on' : '')}>{s.title}</span>
                    <span class="ar trunc">
                      {s.artist}
                      {s.year ? ` · ${s.year}` : ''}
                    </span>
                  </span>
                  <button
                    class="grip"
                    aria-label={`Move ${s.title}. Use the arrow keys, or drag.`}
                    onPointerDown={e => grab(e, id)}
                    onKeyDown={e => {
                      const k = { ArrowUp: -1, ArrowDown: 1 }[e.key];
                      if (k) {
                        e.preventDefault();
                        step(id, k);
                      }
                    }}
                  >
                    <Icon n="grip" />
                  </button>
                </div>
              );
            })}
            <button
              class="edadd"
              data-k={'a:' + c.id}
              onClick={() => {
                send();
                add(c.id);
              }}
            >
              <Icon n="plus" />
              Add a song
            </button>
          </section>
        ))}
      </div>
      <button class="btn wide" style="margin-top:22px" onClick={section}>
        <Icon n="plus" />
        Add a section
      </button>
    </main>
  );
}
