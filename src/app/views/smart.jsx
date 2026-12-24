/* Loved songs, Heard lately, Played most, and the lists made from them. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Art, Empty, Mosaic, Pick, Sheet, SongRow, Top, Virtual, openMenu, openSheet } from '../ui/kit.jsx';
import { KeepLoved } from '../ui/keep.jsx';
import { PlayPair } from '../ui/ways.jsx';
import { Icon } from '../ui/icons.jsx';
import { SearchField, pickFrom } from './search.jsx';
import { complete, core, country } from '../core/data.js';
import { at, go } from '../core/router.js';
import { plural, shape, toast } from '../core/store.js';
import { user } from '../core/account.js';
import { create } from '../core/rooms.js';
import { pull, pullLoves } from '../core/passport.js';
import { KINDS, SORT, dropList, facts, keepList, kept, narrow, pullLists, rowsOf } from '../core/smart.js';
import { flag, spanName, spanOf } from '../../shared/model.js';

const NONE = {
  loved: ['No loved songs yet', 'Tap the heart on any song and it is kept here.'],
  lately: ['Nothing heard yet', 'Songs you listen to for a few seconds are kept here.'],
  most: ['Nothing twice yet', 'Songs you come back to are kept here.'],
};
/* The picture of such a list: its newest sleeves, with the sign of what keeps it in the corner. */
const Cover = ({ L, kind, r = 18 }) => (
  <span class="scov" style={{ '--tint': KINDS[kind].tint }}>
    {L.some(x => x.s.art) ? <Mosaic songs={L.slice(0, 24).map(x => x.s)} r={r} /> : <span class="blank" />}
    <i>
      <Icon n={KINDS[kind].icon} />
    </i>
  </span>
);
export function SmartTile({ kind, x }) {
  const k = x?.kind || kind,
    L = x ? narrow(rowsOf(k), x.rule) : rowsOf(k);
  return (
    <a class="tile" href={'/smart/' + (x?.id || kind)}>
      <Cover L={L} kind={k} />
      <div class="t trunc">{x?.name || KINDS[k].title}</div>
      <div class="c trunc num">{L.length ? plural(L.length, 'song') : 'Empty'}</div>
    </a>
  );
}
/* What someone with a passport sees among the playlists; `few` leaves out what is still empty. */
export function SmartTiles({ few }) {
  useEffect(() => {
    pullLists();
  }, [user.value?.id]);
  return (
    <>
      {Object.keys(KINDS)
        .filter(k => !few || rowsOf(k).length)
        .map(k => (
          <SmartTile key={k} kind={k} />
        ))}
      {kept.value.map(x => (
        <SmartTile key={x.id} x={x} />
      ))}
    </>
  );
}

const count = (L, of) => {
  const M = new Map();
  for (const r of L) for (const k of [of(r)].flat()) if (k) M.set(k, (M.get(k) || 0) + 1);
  return [...M];
};
export function SmartView({ kind: id }) {
  const x = kept.value.find(k => k.id === id),
    kind = x?.kind || (KINDS[id] ? id : 'loved'),
    K = KINDS[kind],
    q = at.value.q,
    rule = { sort: K.sort, ...(x?.rule || {}), ...q },
    all = rowsOf(kind),
    L = useMemo(() => narrow(all, rule), [all, JSON.stringify(rule)]),
    songs = useMemo(() => L.map(r => r.s), [L]),
    c = core.value,
    title = x?.name || K.title,
    ctx = { kind, title, href: '/smart/' + id },
    cols = shape.value === 'wide' ? 2 : 1,
    /* what differs from how the list was kept, and so could be kept anew */
    base = { sort: K.sort, ...(x?.rule || {}) },
    changed = ['q', 'c', 'd', 'f', 'sort'].some(k => String(rule[k] || '') !== String(base[k] || ''));
  useEffect(() => {
    pull();
    pullLoves().then(facts, facts);
  }, [user.value?.id]);
  useEffect(() => {
    if (kind === 'loved') facts();
    complete(all.map(r => r.s));
  }, [all.length]);
  const set = o => {
    const n = { ...rule, ...o },
      u = new URLSearchParams();
    for (const k of ['q', 'c', 'd', 'f', 'sort'])
      if (String(n[k] || '') !== String(base[k] || '')) u.set(k, n[k] || (k === 'sort' ? K.sort : ''));
    const s = u.toString();
    go('/smart/' + id + (s ? '?' + s : ''), { quiet: true });
  };
  const plain = Object.fromEntries(['q', 'c', 'd', 'f', 'sort'].filter(k => rule[k]).map(k => [k, String(rule[k])])),
    name = [rule.c && country(rule.c)?.name, rule.d && spanName(rule.d), rule.f && c.fam[rule.f]?.name, rule.q]
      .filter(Boolean)
      .join(', ');
  async function playlist() {
    try {
      const r = await create({ title, songs: songs.slice(0, 100).map(s => ({ id: s.id })), kind: 'smart' });
      go('/p/' + r.id);
    } catch (e) {
      toast(e.message);
    }
  }
  if (!all.length)
    return (
      <main class="page">
        <Top backTo="/playlists" title={title} />
        <Empty icon={K.icon} title={NONE[kind][0]}>
          {NONE[kind][1]}
        </Empty>
      </main>
    );
  return (
    <main class="page">
      <Top backTo="/playlists">
        <button
          class="ib fill sm"
          aria-label="More"
          onClick={e =>
            openMenu(e.currentTarget, [
              { icon: 'plus', label: 'Make a playlist from these', on: playlist },
              changed &&
                x && {
                  icon: 'check',
                  label: 'Keep it this way',
                  on: () => (keepList({ ...x, rule: plain }), go('/smart/' + x.id, { replace: true })),
                },
              !(x && !changed) && {
                icon: 'heart',
                label: 'Keep as a list of its own',
                on: () => nameSheet({ kind, rule: plain, name }),
              },
              x && { icon: 'pencil', label: 'Rename', on: () => nameSheet(x) },
              x && {
                icon: 'trash',
                label: 'Remove this list',
                danger: true,
                on: () => {
                  dropList(x.id);
                  go('/playlists', { replace: true });
                },
              },
            ])
          }
        >
          <Icon n="more" />
        </button>
      </Top>
      <div class="shead">
        <Cover L={L.length ? L : all} kind={kind} r={20} />
        <div class="grow">
          <h1 class="big">{title}</h1>
          <p class="sub num">
            {L.length === all.length ? plural(all.length, 'song') : `${L.length} of ${plural(all.length, 'song')}`}
          </p>
          <PlayPair songs={songs} ctx={ctx} />
        </div>
      </div>
      {kind === 'loved' && <KeepLoved />}
      <SearchField value={rule.q || ''} onInput={v => set({ q: v })} placeholder={'Search ' + title.toLowerCase()} />
      <div class="chips" style="margin-top:12px;margin-bottom:10px">
        <span
          class="chip"
          role="button"
          tabIndex={0}
          onClick={e =>
            openMenu(
              e.currentTarget,
              Object.entries(SORT).map(([k, l]) => ({ label: l, sel: k === rule.sort, on: () => set({ sort: k }) })),
            )
          }
        >
          <Icon n="sort" />
          {SORT[rule.sort] || SORT.new}
        </span>
        <Pick
          label="Country"
          value={rule.c && flag(rule.c) + ' ' + country(rule.c)?.name}
          onClear={() => set({ c: '' })}
          onClick={() =>
            pickFrom(
              'Country',
              count(all, r => r.c)
                .filter(([i]) => country(i))
                .sort((a, b) => b[1] - a[1])
                .map(([i, n]) => ({ id: i, name: flag(i) + ' ' + country(i).name, alt: country(i).name, n })),
              v => set({ c: v }),
            )
          }
        />
        <Pick
          label="Decade"
          value={rule.d ? spanName(rule.d) : ''}
          onClear={() => set({ d: '' })}
          onClick={e =>
            openMenu(
              e.currentTarget,
              count(all, r => spanOf(r.y))
                .sort((a, b) => b[0] - a[0])
                .map(([d, n]) => ({
                  label: `${spanName(d)} · ${n}`,
                  sel: d === +rule.d,
                  on: () => set({ d: String(d) }),
                })),
            )
          }
        />
        <Pick
          label="Style"
          value={rule.f && c.fam[rule.f]?.name}
          onClear={() => set({ f: '' })}
          onClick={e =>
            openMenu(
              e.currentTarget,
              count(all, r => r.fam)
                .sort((a, b) => b[1] - a[1])
                .map(([f, n]) => ({ label: `${c.fam[f]?.name} · ${n}`, sel: f === rule.f, on: () => set({ f }) })),
            )
          }
        />
      </div>
      {L.length ? (
        <Virtual
          n={L.length}
          h={66}
          cols={cols}
          render={i => {
            const r = L[i];
            return (
              <div key={r.s.id} class="vrow">
                <SongRow
                  s={r.s}
                  list={songs}
                  i={i}
                  ctx={ctx}
                  sub={[
                    r.s.artist,
                    kind === 'most' || rule.sort === 'most'
                      ? r.n > 0 && plural(r.n, 'time')
                      : r.c && r.y && kind === 'lately'
                        ? `${country(r.c)?.name}, ${r.y}`
                        : r.y || null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                />
              </div>
            );
          }}
        />
      ) : (
        <Empty icon="filter" title="No songs match">
          Take a filter off to see more.
        </Empty>
      )}
    </main>
  );
}

const nameSheet = x => openSheet(({ close }) => <NameSheet x={x} close={close} />);
function NameSheet({ x, close }) {
  const [t, set] = useState(x.name || '');
  return (
    <Sheet title={x.id ? 'Rename' : 'Keep this list'} onClose={close}>
      {shut => (
        <>
          <label class="field">
            <input
              value={t}
              maxLength={60}
              aria-label="Name"
              placeholder="Name"
              onInput={e => set(e.currentTarget.value)}
            />
          </label>
          {!x.id && <p class="gf">It fills itself: every song that fits is in it, now and later.</p>}
          <button
            class="btn prime wide"
            style="margin-top:16px"
            disabled={!t.trim()}
            onClick={() => {
              const o = keepList({ ...x, name: t.trim() });
              shut();
              go('/smart/' + o.id, { replace: true });
            }}
          >
            Save
          </button>
        </>
      )}
    </Sheet>
  );
}
