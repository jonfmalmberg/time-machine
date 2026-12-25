/* A row carried to another place in its list: it follows the finger, the others make room, and what scrolls moves along near its edges.
     rows   all rows, in their order
     i      the one that was taken hold of
     first  the first place a row may take, 1 where a heading has to stay on top
     pane   the element that scrolls, or none for the page
     drop   told the new place, and where on the screen the row was let go */
export function carry(e, { rows, i: i0, first = 0, pane = null, drop }) {
  e.preventDefault();
  const at = e.currentTarget,
    down = () => (pane ? pane.scrollTop : scrollY),
    R = rows.map(n => {
      const r = n.getBoundingClientRect();
      return { n, top: r.top + down(), h: r.height };
    }),
    me = R[i0],
    y0 = e.clientY + down();
  let y = e.clientY,
    to = i0,
    frame = 0;
  at.setPointerCapture(e.pointerId);
  me.n.classList.add('held');
  const place = () => {
    const dy = y + down() - y0,
      mid = me.top + me.h / 2 + dy;
    me.n.style.transform = `translateY(${dy}px)`;
    to = i0;
    R.forEach((r, i) => {
      if (i === i0 || i < first) return;
      const past = i < i0 ? mid < r.top + r.h / 2 : mid > r.top + r.h / 2;
      if (past) to += i < i0 ? -1 : 1;
      r.n.style.transform = past ? `translateY(${i < i0 ? me.h : -me.h}px)` : '';
    });
  };
  const tick = () => {
    const b = pane?.getBoundingClientRect(),
      head = b ? b.top + 40 : 130,
      foot = b ? b.bottom - 40 : innerHeight - 190,
      v = y < head ? (y - head) / 7 : y > foot ? (y - foot) / 7 : 0;
    if (v) {
      if (pane) pane.scrollTop += v;
      else scrollBy(0, v);
      place();
    }
    frame = requestAnimationFrame(tick);
  };
  const move = m => {
    y = m.clientY;
    place();
  };
  const end = () => {
    cancelAnimationFrame(frame);
    at.removeEventListener('pointermove', move);
    at.removeEventListener('pointerup', end);
    at.removeEventListener('pointercancel', end);
    drop(to, me.n.getBoundingClientRect().top);
  };
  at.addEventListener('pointermove', move);
  at.addEventListener('pointerup', end);
  at.addEventListener('pointercancel', end);
  frame = requestAnimationFrame(tick);
}
/* The list has been drawn in its new order: the row glides from where it was let go to where it belongs. */
export function land(n, top, rows) {
  for (const r of rows) r.style.transform = '';
  const from = top - n.getBoundingClientRect().top;
  n.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], {
    duration: 220,
    easing: 'ease-out',
  }).finished.then(
    () => n.classList.remove('held'),
    () => {},
  );
}
