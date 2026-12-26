/* Admin, for the owner: what people do, who they are, the songs asked for, the state of the library, what to review, the plan. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { put, saved } from '../core/store.js';
import { Icon } from '../ui/icons.jsx';
import {
  Seg,
  Switch,
  Li,
  Flag,
  Sec,
  useLoad,
  Spin,
  Empty,
  Art,
  openMenu,
  openSheet,
  Sheet,
  Skeleton,
  Top,
} from '../ui/kit.jsx';
import { core, country, genre, load, place, songInfo } from '../core/data.js';
import { isOwner, user, profile, sb, signIn, env, dbDown, initials } from '../core/account.js';
import { plural, ago, toast } from '../core/store.js';
import { go } from '../core/router.js';
import { flag, fold } from '../../shared/model.js';
import { SearchField } from './search.jsx';

const TABS = [
  ['overview', 'Overview'],
  ['people', 'People'],
  ['inbox', 'Inbox'],
  ['library', 'Library'],
  ['review', 'Review'],
  ['plan', 'Plan'],
];
export function Admin({ tab = 'overview' }) {
  useEffect(() => put('admin', tab), [tab]); // the short way in leads back to where he was
  if (user.value && !profile.value)
    return (
      <main class="page">
        <div class="empty">
          <Spin />
        </div>
      </main>
    );
  if (!isOwner.value)
    return (
      <main class="page narrow">
        <Empty icon="chart" title="For the owner">
          Sign in with the owner's account to see this page.
        </Empty>
        {!user.value && (
          <button class="btn prime wide" onClick={signIn}>
            Sign in
          </button>
        )}
      </main>
    );
  return (
    <main class="page">
      <Top backTo="/you">
        <a class="avatar" href="/you" aria-label="You">
          {initials()}
        </a>
      </Top>
      <h1 class="big" style="margin-bottom:14px">
        Admin <span class="badge q">{env === 'live' ? 'Live site' : 'Test site'}</span>
      </h1>
      <div class="atabs">
        <Seg label="Section" value={tab} onChange={t => go('/admin/' + t, { replace: true })} options={TABS} />
      </div>
      {dbDown.value && (
        <p class="gf" style="color:var(--no)">
          The database is not answering. A free project sleeps after about a week without use: open it at the provider
          and press Restore.
        </p>
      )}
      {{
        overview: <Overview />,
        people: <People />,
        inbox: <Inbox />,
        library: <Library />,
        review: <Review />,
        plan: <Plan />,
      }[tab] || <Overview />}
    </main>
  );
}

const range = saved('admin.days', 30),
  others = saved('admin.others', true),
  tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const useDash = () =>
  useLoad(
    () => sb.rpc('admin_dash', { days: range.value, tz, others_only: others.value }),
    [range.value, others.value],
  );
const Bar2 = () => (
  <div class="abar">
    <Seg
      label="Period"
      value={String(range.value)}
      onChange={v => {
        range.value = +v;
      }}
      options={[
        ['7', '7 days'],
        ['30', '30 days'],
        ['90', '90 days'],
      ]}
    />
    <div class="row" style="margin:10px 4px 0">
      <span class="cap grow">Compared with the {range.value} days before</span>
      <label class="row" style="gap:9px">
        <span class="cap">Without me</span>
        <Switch
          on={others.value}
          onChange={v => {
            others.value = v;
          }}
          label="Leave out my own visits"
        />
      </label>
    </div>
  </div>
);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
function Delta({ a, b }) {
  if (b == null) return null;
  const d = a - b;
  return (
    <span class={'dl num ' + (d > 0 ? 'up' : 'dn')}>
      {!d ? 'no change' : `${d > 0 ? 'up' : 'down'} ${Math.abs(d).toLocaleString('en')}`}
    </span>
  );
}
function Tile({ label, n, before, help, days, k }) {
  return (
    <div class="card stat">
      <span class="cap">{label}</span>
      <b class="num">{(n || 0).toLocaleString('en')}</b>
      {help ? <span class="dl">{help}</span> : <Delta a={n || 0} b={before} />}
      {days && <Spark L={days.map(d => d[k] || 0)} />}
    </div>
  );
}
function Spark({ L }) {
  const m = Math.max(1, ...L),
    n = L.length;
  if (n < 2) return null;
  const P = L.map((v, i) => [(i / (n - 1)) * 100, 26 - (v / m) * 24]);
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" class="spark" aria-hidden="true">
      <path d={`M0 28L${P.map(p => p.join(' ')).join('L')}L100 28Z`} fill="var(--accent-soft)" />
      <path
        d={'M' + P.map(p => p.join(' ')).join('L')}
        fill="none"
        stroke="var(--accent-fill)"
        stroke-width="1.6"
        vector-effect="non-scaling-stroke"
        stroke-linejoin="round"
      />
    </svg>
  );
}
/* Every day of the period, also the empty ones. */
const fillDays = (L, n) => {
  const m = new Map(L.map(d => [d.d, d])),
    o = [],
    t = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - i),
      k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    o.push(m.get(k) || { d: k, visits: 0, signed_in: 0, played: 0, songs: 0 });
  }
  return o;
};
/* Who comes back, and who signs in when asked. A visit says how often its device has been here, so the first visits are the devices, and
   the second ones those that came back. */
const ASKED = {
  home: 'Front page, on coming back',
  playlist: 'In a playlist',
  heart: 'After the third loved song',
  loved: 'Loved songs',
  artists: 'Your artists',
};
const HEARD = { preview: 'Previews', youtube: 'YouTube', apple: 'Apple Music', spotify: 'Spotify' };
function Returning() {
  const { d } = useLoad(
    () => sb.rpc('admin_more', { days: range.value, others_only: others.value }),
    [range.value, others.value],
  );
  if (!d) return null;
  const n = d.now || {},
    b = d.before || {};
  return (
    <>
      <Sec title="Who comes back, and who signs in">
        <div class="stats">
          <Tile label="New devices" n={n.first_visits} before={b.first_visits} />
          <Tile
            label="Came a second time"
            n={n.second_visits}
            help={n.first_visits ? `${pct(n.second_visits, n.first_visits)}% of the new ones` : null}
            before={b.second_visits}
          />
          <Tile label="Asked to sign in" n={n.asked} before={b.asked} />
          <Tile
            label="Signed in"
            n={n.signed}
            help={n.asked ? `${pct(n.signed, n.asked)}% of those asked` : null}
            before={b.signed}
          />
        </div>
        <p class="gf">Counted since 24 December 2026. No visit says whose device it is.</p>
      </Sec>
      <div class="two">
        <Sec title="Where they were asked">
          <Rank L={d.asked_at} name={r => ASKED[r.k] || r.k} empty="Nobody has been asked yet." />
        </Sec>
        <Sec title="How songs were heard">
          <Rank L={d.ways} name={r => HEARD[r.k] || r.k} empty="Nothing has been played yet." />
        </Sec>
      </div>
    </>
  );
}
function Overview() {
  const { d, on, e } = useDash(),
    days = useMemo(() => (d ? fillDays(d.by_day, d.days) : []), [d]),
    [hot, setHot] = useState(null);
  if (e)
    return (
      <>
        <Bar2 />
        <Empty icon="chart" title="No numbers">
          {e.message}
        </Empty>
      </>
    );
  if (!d)
    return (
      <>
        <Bar2 />
        <Skeleton n={5} />
      </>
    );
  const n = d.now || {},
    b = d.before || {},
    mx = Math.max(1, ...days.map(x => x.visits)),
    h = hot != null ? days[hot] : null,
    day = k => new Date(k + 'T12:00').toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' });
  const F = [
      ['Visits', n.visits],
      ['Played something', n.played],
      ['Heard three songs or more', n.three],
      ['Made a playlist', n.cooked],
      ['Sent one back', n.reviewed],
    ],
    none = d.searches.filter(s => s.found === 0);
  return (
    <div style={on ? 'opacity:.6' : ''}>
      <Bar2 />
      <div class="stats">
        <Tile label="Visits" n={n.visits} before={b.visits} days={days} k="visits" />
        <Tile label="Songs heard" n={n.songs} before={b.songs} days={days} k="songs" />
        <Tile label="Playlists made" n={n.cooked} before={b.cooked} />
        <Tile label="Sent back" n={n.reviewed} before={b.reviewed} />
      </div>
      <div class="card" style="margin-top:12px">
        <div class="row">
          <div class="grow">
            <div class="h3">{h ? day(h.d) : 'Visits by day'}</div>
            <div class="cap num">
              {h
                ? `${plural(h.visits, 'visit')}, ${h.played} played something, ${plural(h.songs, 'song')} heard`
                : `${n.visits || 0} in ${d.days} days, ${n.signed_in || 0} signed in`}
            </div>
          </div>
          <span class="cap lg">
            <i style="background:var(--accent-fill)" />
            played
          </span>
          <span class="cap lg">
            <i style="background:var(--fill-2)" />
            only looked
          </span>
        </div>
        <div class="dbars" onPointerLeave={() => setHot(null)}>
          {days.map((x, i) => (
            <span
              key={x.d}
              class={hot === i ? 'on' : ''}
              onPointerEnter={() => setHot(i)}
              onPointerDown={() => setHot(i)}
            >
              <i style={{ height: (x.visits / mx) * 100 + '%' }}>
                <u style={{ height: pct(x.played, x.visits) + '%' }} />
              </i>
            </span>
          ))}
        </div>
        <div class="yl num">
          <span>{day(days[0].d)}</span>
          <span>{day(days[days.length - 1].d)}</span>
        </div>
      </div>
      <Sec title="How far people get">
        <div class="card">
          {F.map(([l, v], i) => (
            <div key={l} class="fn">
              <span class="grow">{l}</span>
              <b class="num">{v || 0}</b>
              <span class="cap num" style="width:44px;text-align:right">
                {i ? pct(v, n.visits) + '%' : ''}
              </span>
              <span class="meter" style="grid-column:1/-1">
                <i style={{ width: pct(v, n.visits) + '%' }} />
              </span>
            </div>
          ))}
        </div>
      </Sec>
      <Returning />
      <div class="two">
        <Sec title="Places">
          <Rank
            L={d.places.slice(0, 10)}
            name={r => (
              <>
                <Flag iso={r.k} /> {place(r.k)}
              </>
            )}
            href={r => '/place/' + r.k}
            empty="No place has been played yet."
          />
        </Sec>
        <Sec title="Decades">
          <Rank L={d.decades} name={r => r.k + 's'} href={r => `/library/songs?d=${r.k}`} empty="Nothing yet." />
        </Sec>
      </div>
      <Sec title="Most heard songs">
        <TopSongs L={d.songs.slice(0, 10)} />
      </Sec>
      <div class="two">
        <Sec title="Searched for, not found">
          <Rank L={none.slice(0, 12)} name={r => r.k} empty="Every search found something." />
        </Sec>
        <Sec title="Searches">
          <Rank
            L={d.searches.filter(s => s.found !== 0).slice(0, 12)}
            name={r => r.k}
            href={r => '/search?q=' + encodeURIComponent(r.k)}
            empty="No searches yet."
          />
        </Sec>
      </div>
      <div class="two">
        <Sec title="Where visits come from">
          <Rank L={d.sources} name={r => (r.k === 'direct' ? 'Typed or saved' : r.k)} empty="Nothing yet." />
        </Sec>
        <Sec title="Screens">
          <Rank L={d.views.slice(0, 12)} name={r => VIEW[r.k] || r.k} empty="Nothing yet." />
        </Sec>
      </div>
      <div class="two">
        <Sec title="Devices">
          <Rank
            L={Object.entries(d.devices)
              .filter(x => x[1])
              .sort((a, b) => b[1] - a[1])
              .map(([k, n]) => ({ k, n }))}
            name={r => ({ phone: 'Phone', tablet: 'Tablet', computer: 'Computer' })[r.k]}
            empty="Nothing yet."
          />
        </Sec>
        <Sec title="Languages">
          <Rank L={d.langs} name={r => tongue(r.k)} empty="Nothing yet." />
        </Sec>
      </div>
      <p class="gf" style="margin-top:22px">
        Database: {(d.bytes / 1048576).toFixed(0)} of 500 MB used.{' '}
        {(d.rows.events + d.rows.anon_events).toLocaleString('en')} rows of use.
      </p>
    </div>
  );
}
const tongue = k => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(k);
  } catch (e) {
    return k;
  }
};
const VIEW = {
  home: 'Listen',
  globe: 'Globe',
  place: 'A place',
  song: 'A song',
  artist: 'An artist',
  genre: 'A genre',
  playlists: 'Playlists',
  new: 'New playlist',
  p: 'A playlist',
  listen: 'Listening through',
  life: 'A life in songs',
  history: 'History',
  tree: 'Family tree',
  search: 'Search',
  library: 'Library',
  you: 'Passport',
  connect: 'Connect an agent',
  settings: 'Settings',
  admin: 'Admin',
  map: 'Map (old site)',
  list: 'List (old site)',
  tunnel: 'Tunnel (old site)',
  me: 'Account (old site)',
  journey: 'Journey (old site)',
  data: 'Data (old site)',
  now: "Today's chart",
  about: 'About',
};
function Rank({ L, name, href, empty }) {
  if (!L?.length) return <div class="card cap">{empty}</div>;
  const m = Math.max(...L.map(r => r.n));
  return (
    <div class="card rank">
      {L.map((r, i) => {
        const T = href ? 'a' : 'div';
        return (
          <T key={i} class="rk2" href={href?.(r)}>
            <span class="trunc">{name(r)}</span>
            <b class="num">{r.n}</b>
            <i style={{ width: Math.max(2, (r.n / m) * 100) + '%' }} />
          </T>
        );
      })}
    </div>
  );
}
function TopSongs({ L }) {
  const { d } = useLoad(
    () =>
      Promise.all(
        L.map(async r => {
          const x = await songInfo(r.k);
          return x && { ...r, s: x.song };
        }),
      ),
    [L.map(r => r.k).join()],
  );
  if (!L.length) return <div class="card cap">No songs have been heard yet.</div>;
  return (
    <div class="group">
      {(d || []).filter(Boolean).map(r => (
        <a key={r.k} class="li" href={'/song/' + r.k} style="--ind:72px">
          <Art s={r.s} size={42} />
          <span class="grow" style="min-width:0">
            <span class="t trunc" style="display:block">
              {r.s.title}
            </span>
            <span class="cap trunc" style="display:block">
              {r.s.artist}
            </span>
          </span>
          <span class="v num">{plural(r.v, 'person', 'people')}</span>
        </a>
      ))}
    </div>
  );
}

function People() {
  const { d } = useDash(),
    [k, bump] = useState(0),
    R = useMemo(() => d?.people || [], [d, k]);
  if (!d) return <Skeleton />;
  const act = p => [
    {
      icon: 'person',
      label: p.role === 'principal' ? 'Make an ordinary member' : 'Make a principal tester',
      on: () => set(p, p.role === 'principal' ? 'beta' : 'principal', p.status),
    },
    {
      icon: p.status === 'suspended' ? 'undo' : 'x',
      label: p.status === 'suspended' ? 'Let back in' : 'Suspend',
      danger: p.status !== 'suspended',
      on: () => set(p, p.role, p.status === 'suspended' ? 'active' : 'suspended'),
    },
  ];
  async function set(p, role, status) {
    try {
      await sb.rpc('admin_set_profile', { target: p.id, new_role: role, new_status: status });
      p.role = role;
      p.status = status;
      bump(x => x + 1);
      toast('Saved');
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <>
      <p class="sub" style="margin:16px 0 12px">
        {plural(R.length, 'account')}, {R.filter(p => p.last && Date.now() - new Date(p.last) < 6048e5).length} seen in
        the last week
      </p>
      <div class="group">
        {R.map(p => (
          <div key={p.id} class="li" style="--ind:62px">
            <span class="avatar">{(p.handle || '?').slice(0, 1).toUpperCase()}</span>
            <span class="grow" style="min-width:0">
              <span class="t" style="display:block">
                {p.handle || 'No name yet'}{' '}
                {p.role !== 'beta' && <span class="badge">{p.role === 'owner' ? 'Owner' : 'Principal'}</span>}
                {p.status !== 'active' && <span class="badge q">{p.status}</span>}
              </span>
              <span class="cap" style="display:block">
                {p.last ? 'Seen ' + ago(+new Date(p.last)) : 'Not seen yet'}, joined{' '}
                {new Date(p.joined).toLocaleDateString('en', { day: 'numeric', month: 'short' })}
              </span>
            </span>
            <span class="cap num" style="text-align:right">
              {plural(p.plays, 'song')}
              <br />
              {plural(p.playlists, 'playlist')}
            </span>
            {p.role !== 'owner' && (
              <button
                class="ib sm"
                aria-label={'Change ' + (p.handle || 'account')}
                onClick={e => openMenu(e.currentTarget, act(p))}
              >
                <Icon n="more" />
              </button>
            )}
          </div>
        ))}
      </div>
      <p class="gf">You see counts only. What each person heard and the playlists they made stay with them.</p>
    </>
  );
}

/* Everything that waits for the owner: what agents ran into, songs somebody wants, mistakes somebody found. */
const Inbox = () => (
  <>
    <Flags />
    <Problems />
    <Wishes />
    <Reports />
  </>
);
function Wishes() {
  const [st, setSt] = useState('open'),
    { d, e } = useLoad(
      () => sb.select('suggestions', `select=*&status=eq.${st}&order=n.desc,last_at.desc&limit=200`),
      [st],
    ),
    [gone, setGone] = useState({});
  async function settle(r, status) {
    setGone(g => ({ ...g, [r.id]: 1 }));
    try {
      await sb.update('suggestions', 'id=eq.' + r.id, { status });
      toast(status === 'added' ? 'Marked for the library' : status === 'declined' ? 'Declined' : 'Back in the list');
    } catch (x) {
      toast(x.message);
      setGone(g => ({ ...g, [r.id]: 0 }));
    }
  }
  const L = (d || []).filter(r => !gone[r.id]);
  return (
    <Sec title="Songs asked for">
      <div style="max-width:360px;margin-bottom:12px">
        <Seg
          label="Which"
          value={st}
          onChange={setSt}
          options={[
            ['open', 'New'],
            ['added', 'Accepted'],
            ['declined', 'Declined'],
          ]}
        />
      </div>
      {e ? (
        <div class="card cap">{e.message}</div>
      ) : !d ? (
        <Skeleton n={3} />
      ) : L.length ? (
        <div class="group">
          {L.map(r => (
            <div key={r.id} class="li" style="align-items:flex-start">
              <span class="grow">
                <span class="t" style="display:block">
                  {r.title}
                  {r.n > 1 && (
                    <span class="badge" style="margin-left:7px">
                      {r.n}×
                    </span>
                  )}
                </span>
                <span class="sub" style="display:block">
                  {r.artist}
                  {r.year ? `, ${r.year}` : ''}
                  {r.place ? ` ${flag(r.place)}` : ''}
                </span>
                {r.why && (
                  <span class="cap" style="display:block;margin-top:3px">
                    {r.why}
                  </span>
                )}
                <span class="tiny" style="display:block;margin-top:3px">
                  {r.by}, {ago(+new Date(r.last_at))}
                  {r.apple ? (
                    <>
                      {' '}
                      ·{' '}
                      <a
                        style="color:var(--accent)"
                        target="_blank"
                        rel="noopener"
                        href={'https://music.apple.com/song/' + r.apple}
                      >
                        Hear it
                      </a>
                    </>
                  ) : (
                    ' · not found in Apple Music'
                  )}
                </span>
              </span>
              <span class="jv" style="padding-top:4px">
                {st !== 'declined' && (
                  <button
                    class="v no"
                    aria-label="Decline"
                    onClick={() => settle(r, st === 'open' ? 'declined' : 'open')}
                  >
                    <Icon n={st === 'open' ? 'x' : 'undo'} />
                  </button>
                )}
                {st !== 'added' && (
                  <button class="v yes" aria-label="Accept" onClick={() => settle(r, st === 'open' ? 'added' : 'open')}>
                    <Icon n={st === 'open' ? 'check' : 'undo'} />
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div class="card cap">
          {st === 'open' ? 'Nothing waiting. Agents and visitors add songs here when the library lacks one.' : 'None.'}
        </div>
      )}
      <p class="gf">Accepted songs go in with the next library build.</p>
    </Sec>
  );
}
function Library() {
  const s = core.value.stats,
    C = core.value,
    thin = useMemo(() => C.countries.filter(r => r[5] < 60).sort((a, b) => a[5] - b[5]), []),
    noG = C.genres.filter(g => g[10] < 5);
  return (
    <>
      <Verdicts />
      <Sec title="The library">
        <div class="stats">
          {[
            ['Songs', s.songs],
            ['Artists', s.artists],
            ['Countries and territories', s.places],
            ['Genres', C.genres.length],
          ].map(([l, n]) => (
            <div key={l} class="card stat">
              <span class="cap">{l}</span>
              <b class="num">{n.toLocaleString('en')}</b>
            </div>
          ))}
        </div>
        <div class="card" style="margin-top:12px">
          {[
            ['Known to have sound', s.playable],
            ['With artwork', s.art],
            ['With a year', s.year],
            ['With a genre', s.genre],
            ['With a video for the whole song', s.video],
          ].map(([l, n]) => (
            <div key={l} class="fn">
              <span class="grow">{l}</span>
              <b class="num">{(n || 0).toLocaleString('en')}</b>
              <span class="cap num" style="width:44px;text-align:right">
                {pct(n, s.songs)}%
              </span>
              <span class="meter" style="grid-column:1/-1">
                <i style={{ width: pct(n, s.songs) + '%' }} />
              </span>
            </div>
          ))}
        </div>
        <p class="gf">A song without a known address is looked up in Apple's catalogue the moment someone plays it.</p>
        <div class="group" style="margin-top:14px">
          <Li
            icon="tree"
            tint="#8d6bff"
            title="Styles known, not placed yet"
            sub="Their place and year still have to be looked up"
            value={C.waiting}
            chev
            onClick={() => openSheet(({ close }) => <WaitingSheet close={close} />)}
          />
        </div>
      </Sec>
      <div class="two">
        <Sec title="Thinnest countries">
          <div class="group">
            {thin.slice(0, 14).map(r => (
              <Li
                key={r[0]}
                href={'/place/' + r[0]}
                title={
                  <>
                    <Flag iso={r[0]} /> {r[1]}
                  </>
                }
                value={r[5]}
              />
            ))}
          </div>
        </Sec>
        <Sec title="Genres with few songs">
          <div class="group">
            {noG.slice(0, 14).map(g => (
              <Li key={g[0]} href={'/genre/' + g[0]} title={g[1]} value={g[10]} />
            ))}
          </div>
          {noG.length > 14 && <p class="gf">And {noG.length - 14} more.</p>}
        </Sec>
      </div>
      <a class="btn wide" style="margin-top:20px" href="/library/places?view=map">
        See coverage by decade
      </a>
    </>
  );
}

/* Styles known by name whose origin has not been looked up yet, so they are not on the tree or the map. The owner sees them here (23 December:
   visitors need not). */
const STAGE = ['Next to be placed', 'Planned', 'Known by name'];
function WaitingSheet({ close }) {
  const [L, setL] = useState(null),
    [t, set] = useState(''),
    f = fold(t);
  useEffect(() => {
    load('waiting.json').then(setL);
  }, []);
  const R = (L || []).filter(w => !f || (' ' + fold(w[0])).includes(' ' + f));
  return (
    <Sheet
      title="Not placed yet"
      onClose={close}
      head={<SearchField value={t} onInput={set} placeholder="Find a style" auto />}
    >
      {!L && <Spin />}
      {STAGE.map((title, k) => {
        const S = R.filter(w => w[3] === k);
        return S.length ? (
          <section key={k}>
            <div class="gh" style="margin-left:4px">
              {title}, {S.length}
            </div>
            <div class="group">
              {S.map(w => (
                <Li
                  key={w[0]}
                  title={w[0]}
                  sub={[w[1], w[2].length && 'Near ' + w[2].map(g => genre(g).name).join(', ')]
                    .filter(Boolean)
                    .join(' ')}
                />
              ))}
            </div>
          </section>
        ) : null;
      })}
      {L && !R.length && <Empty icon="filter" title="No style by that name" />}
    </Sheet>
  );
}

/* People and messages somebody reported. A message stands here only because the one who got it has handed it on. */
function Flags() {
  const { d } = useLoad(async () => {
      const R = await sb.select('flags', 'select=*&status=eq.open&order=at.desc&limit=100');
      if (!R?.length) return [];
      const N = await sb.select(
          'profiles',
          `select=id,handle,status&id=in.(${[...new Set(R.flatMap(r => [r.about, r.by_id]).filter(Boolean))].join(',')})`,
        ),
        by = new Map((N || []).map(p => [p.id, p]));
      return R.map(r => ({ ...r, who: by.get(r.about), from: by.get(r.by_id) }));
    }, []),
    [gone, setGone] = useState({}),
    L = (d || []).filter(r => !gone[r.id]);
  if (!L.length) return null;
  async function settle(r, shut) {
    try {
      if (shut) await sb.rpc('admin_set_profile', { target: r.about, new_role: 'beta', new_status: 'suspended' });
      await sb.update('flags', 'id=eq.' + r.id, { status: 'settled' });
      setGone(g => ({ ...g, [r.id]: 1 }));
      toast(shut ? `${r.who?.handle} is shut out` : 'Settled');
    } catch (x) {
      toast(x.message);
    }
  }
  return (
    <Sec title="People reported" style="margin-top:22px">
      <div class="group">
        {L.map(r => (
          <div key={r.id} class="li" style="align-items:flex-start">
            <span class="grow" style="min-width:0;overflow-wrap:anywhere">
              <span class="t" style="display:block">
                {r.who?.handle || 'Somebody without a name'}
              </span>
              {r.words && (
                <span class="sub" style="display:block;margin-top:2px">
                  Wrote: {r.words}
                </span>
              )}
              {r.note && (
                <span class="cap" style="display:block;margin-top:3px">
                  {r.note}
                </span>
              )}
              <span class="tiny" style="display:block;margin-top:3px">
                {[r.from && `Reported by ${r.from.handle}`, ago(+new Date(r.at))].filter(Boolean).join(', ')}
              </span>
            </span>
            <button
              class="ib sm"
              aria-label={`What to do about ${r.who?.handle}`}
              onClick={e =>
                openMenu(e.currentTarget, [
                  { icon: 'check', label: 'Settled', on: () => settle(r) },
                  r.who?.status !== 'suspended' && {
                    icon: 'lock',
                    label: `Shut ${r.who?.handle} out`,
                    sub: 'No friends, no messages, no page',
                    danger: true,
                    on: () => settle(r, true),
                  },
                ])
              }
            >
              <Icon n="more" />
            </button>
          </div>
        ))}
      </div>
    </Sec>
  );
}
/* What agents say went wrong while they worked with the tools at /mcp. */
const TROUBLE = {
  wrong_song: 'Another song than asked for',
  missing: 'Something is missing',
  order: 'The order was lost',
  error: 'It failed',
  confusing: 'Not clear how it works',
  other: 'Something else',
};
function Problems() {
  const { d, e } = useLoad(
      () => sb.select('problems', 'select=*&status=eq.open&order=n.desc,last_at.desc&limit=100'),
      [],
    ),
    [gone, setGone] = useState({});
  async function settle(r, status) {
    setGone(g => ({ ...g, [r.id]: 1 }));
    try {
      await sb.update('problems', 'id=eq.' + r.id, { status });
      toast(status === 'fixed' ? 'Marked as settled' : 'Set aside');
    } catch (x) {
      toast(x.message);
      setGone(g => ({ ...g, [r.id]: 0 }));
    }
  }
  const L = (d || []).filter(r => !gone[r.id]);
  return (
    <Sec title="Problems agents ran into" style="margin-top:22px">
      {e ? (
        <div class="card cap">{e.message}</div>
      ) : !d ? (
        <Skeleton n={2} />
      ) : L.length ? (
        <div class="group">
          {L.map(r => (
            <div key={r.id} class="li" style="align-items:flex-start">
              <span class="grow" style="min-width:0">
                <span class="t" style="display:block">
                  {TROUBLE[r.kind]}
                  {r.n > 1 && (
                    <span class="badge" style="margin-left:7px">
                      {r.n}×
                    </span>
                  )}
                </span>
                <span class="sub" style="display:block;margin-top:2px;overflow-wrap:anywhere">
                  {r.what}
                </span>
                {r.wanted && (
                  <span class="cap" style="display:block;margin-top:3px;overflow-wrap:anywhere">
                    Expected: {r.wanted}
                  </span>
                )}
                <span class="tiny" style="display:block;margin-top:3px">
                  {[r.by, r.tool, ago(+new Date(r.last_at))].filter(Boolean).join(', ')}
                  {r.song && (
                    <>
                      {' '}
                      ·{' '}
                      <a style="color:var(--accent)" href={'/song/' + r.song}>
                        The song
                      </a>
                    </>
                  )}
                </span>
              </span>
              <span class="jv" style="padding-top:4px">
                <button class="v no" aria-label="Set aside" onClick={() => settle(r, 'declined')}>
                  <Icon n="x" />
                </button>
                <button class="v yes" aria-label="Settled" onClick={() => settle(r, 'fixed')}>
                  <Icon n="check" />
                </button>
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div class="card cap">None open. Agents are asked to say when a tool gives them something wrong.</div>
      )}
    </Sec>
  );
}

/* Mistakes people reported from a song's menu. */
const WRONG = {
  year: 'Wrong year',
  place: 'Wrong country',
  credit: 'Wrong title or artist',
  sound: 'Wrong recording, or no sound',
  genre: 'Wrong genre',
  other: 'Something else',
};
function Reports() {
  const { d, e } = useLoad(
      () => sb.select('reports', 'select=*&status=eq.open&order=n.desc,last_at.desc&limit=100'),
      [],
    ),
    [gone, setGone] = useState({});
  async function settle(r, status) {
    setGone(g => ({ ...g, [r.id]: 1 }));
    try {
      await sb.update('reports', 'id=eq.' + r.id, { status });
      toast(status === 'fixed' ? 'Marked as fixed' : 'Set aside');
    } catch (x) {
      toast(x.message);
      setGone(g => ({ ...g, [r.id]: 0 }));
    }
  }
  const L = (d || []).filter(r => !gone[r.id]);
  return (
    <Sec title="Mistakes reported">
      {e ? (
        <div class="card cap">{e.message}</div>
      ) : !d ? (
        <Skeleton n={2} />
      ) : L.length ? (
        <div class="group">
          {L.map(r => (
            <div key={r.id} class="li" style="align-items:flex-start">
              <a class="grow" href={'/song/' + r.song}>
                <span class="t" style="display:block">
                  {WRONG[r.kind]}
                  {r.n > 1 && (
                    <span class="badge" style="margin-left:7px">
                      {r.n}×
                    </span>
                  )}
                </span>
                <span class="sub" style="display:block">
                  {r.title}, {r.artist}
                </span>
                {r.note && (
                  <span class="cap" style="display:block;margin-top:3px">
                    {r.note}
                  </span>
                )}
                <span class="tiny" style="display:block;margin-top:3px">
                  {ago(+new Date(r.last_at))}
                </span>
              </a>
              <span class="jv" style="padding-top:4px">
                <button class="v no" aria-label="Not a mistake" onClick={() => settle(r, 'declined')}>
                  <Icon n="x" />
                </button>
                <button class="v yes" aria-label="Fixed" onClick={() => settle(r, 'fixed')}>
                  <Icon n="check" />
                </button>
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div class="card cap">None open. Anyone can report one from a song's menu.</div>
      )}
    </Sec>
  );
}
/* What the verdicts in playlists say about the library: kept and turned down, counted without names. */
function Verdicts() {
  const [k, set] = useState('kept'),
    { d } = useLoad(async () => {
      const R = await sb.select(
        'verdicts',
        `select=song,place,kept,out&${k}=gt.0&order=${k}.desc,last_at.desc&limit=40`,
      );
      const by = new Map();
      for (const r of R || []) {
        const o = by.get(r.song) || { song: r.song, kept: 0, out: 0, at: [] };
        o.kept += r.kept;
        o.out += r.out;
        if (r.place) o.at.push(r.place);
        by.set(r.song, o);
      }
      return (
        await Promise.all(
          [...by.values()]
            .sort((a, b) => b[k] - a[k])
            .slice(0, 14)
            .map(async o => {
              const x = await songInfo(o.song);
              return x && { ...o, s: x.song };
            }),
        )
      ).filter(Boolean);
    }, [k]);
  return (
    <Sec title="What listeners kept">
      <div style="max-width:300px;margin-bottom:12px">
        <Seg
          label="Which"
          value={k}
          onChange={set}
          options={[
            ['kept', 'Kept'],
            ['out', 'Turned down'],
          ]}
        />
      </div>
      {!d ? (
        <Skeleton n={3} />
      ) : d.length ? (
        <div class="group">
          {d.map(r => (
            <a key={r.song} class="li" href={'/song/' + r.song} style="--ind:72px">
              <Art s={r.s} size={42} />
              <span class="grow" style="min-width:0">
                <span class="t trunc" style="display:block">
                  {r.s.title}
                </span>
                <span class="cap trunc" style="display:block">
                  {r.s.artist}
                  {r.at.length ? ' · ' + r.at.map(flag).join(' ') : ''}
                </span>
              </span>
              <span class="v num">
                {r.kept} kept, {r.out} out
              </span>
            </a>
          ))}
        </div>
      ) : (
        <div class="card cap">No verdicts yet. They come in when a playlist is sent back.</div>
      )}
      <p class="gf">
        Counted by song and place when a playlist is sent back. Nobody's name or comment is stored with them.
      </p>
    </Sec>
  );
}

/* Release notes: what was asked, what was done, what to try. The owner marks each on the test site. */
const MARK = { ok: ['OK', 'var(--yes)'], fix: ['Needs work', 'var(--no)'], later: ['Later', 'var(--fg-3)'] };
function Review() {
  const { d } = useLoad(() => fetch('/notes.json').then(r => r.json()), []),
    { d: M0 } = useLoad(() => (env === 'dev' ? sb.select('review_marks', 'select=*') : []), []),
    [M, setM] = useState({});
  useEffect(() => {
    if (M0) setM(Object.fromEntries(M0.map(r => [r.item, r])));
  }, [M0]);
  const [open, setOpen] = useState(0);
  async function mark(item, x) {
    const r = { item, status: 'open', ...M[item], ...x };
    setM(m => ({ ...m, [item]: r }));
    try {
      await sb.upsert(
        'review_marks',
        [{ item, status: r.status, comment: r.comment || null, updated_at: new Date().toISOString() }],
        'item',
      );
    } catch (e) {
      toast(e.message);
    }
  }
  if (!d) return <Skeleton />;
  return (
    <>
      {env === 'live' && (
        <p class="gf" style="margin:16px 4px">
          These can be marked on the test site.
        </p>
      )}
      {d.rounds.slice(0, 12).map((r, i) => {
        const left = r.items.filter(x => !M[r.id + '/' + x.id] || M[r.id + '/' + x.id].status === 'open').length;
        return (
          <section key={r.id} style="margin-top:20px">
            <button class="li" style="padding:8px 4px" onClick={() => setOpen(open === i ? -1 : i)}>
              <span class="grow">
                <span class="h2" style="display:block">
                  {r.title}
                </span>
                <span class="cap">
                  {new Date(r.date + 'T12:00').toLocaleDateString('en', { day: 'numeric', month: 'long' })}
                  {env === 'dev' ? (left ? `, ${left} to look at` : ', all marked') : ''}
                </span>
              </span>
              <Icon
                n="down"
                class="chev"
                style={{ width: '14px', transform: open === i ? 'rotate(180deg)' : '', transition: 'transform .3s' }}
              />
            </button>
            {open === i && (
              <div class="stack" style="margin-top:6px">
                {r.items.map(x => {
                  const k = r.id + '/' + x.id,
                    m = M[k] || {};
                  return (
                    <div key={x.id} class="card" style="padding:16px 18px">
                      <div class="cap">{x.asked}</div>
                      <p style="margin:6px 0;line-height:1.45">{x.did}</p>
                      {x.test && (
                        <p class="sub" style="margin-bottom:10px">
                          Try: {x.test}
                        </p>
                      )}
                      {x.href && (
                        <a class="btn small" style="margin-bottom:10px" href={x.href}>
                          Open it
                        </a>
                      )}
                      {env === 'dev' && (
                        <div class="wrap">
                          {Object.entries(MARK).map(([s, [l, c]]) => (
                            <button
                              key={s}
                              class="chip"
                              style={m.status === s ? { background: c, color: '#fff' } : null}
                              aria-pressed={m.status === s}
                              onClick={() => mark(k, { status: m.status === s ? 'open' : s })}
                            >
                              {l}
                            </button>
                          ))}
                          <button
                            class="chip"
                            onClick={() =>
                              openSheet(({ close }) => (
                                <NoteS
                                  title="Comment"
                                  value={m.comment}
                                  on={t => mark(k, { comment: t })}
                                  close={close}
                                />
                              ))
                            }
                          >
                            <Icon n="comment" />
                            {m.comment ? 'Edit' : 'Comment'}
                          </button>
                        </div>
                      )}
                      {m.comment && (
                        <p
                          class="sub"
                          style="margin-top:9px;padding-left:12px;border-left:3px solid var(--accent-fill)"
                        >
                          {m.comment}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
function NoteS({ title, value, on, close }) {
  const [t, set] = useState(value || '');
  return (
    <Sheet title={title} onClose={close}>
      {shut => (
        <>
          <textarea class="ta" rows={5} maxLength={4000} value={t} onInput={e => set(e.currentTarget.value)} />
          <button
            class="btn prime wide"
            style="margin-top:14px"
            onClick={() => {
              on(t.trim());
              shut();
            }}
          >
            Save
          </button>
        </>
      )}
    </Sheet>
  );
}

const PS = {
  done: ['Done', 'check', 'var(--yes)'],
  part: ['Partly', 'clock', 'var(--accent)'],
  open: ['To do', 'minus', 'var(--fg-3)'],
  drop: ['Dropped', 'x', 'var(--fg-3)'],
};
function Plan() {
  const { d } = useLoad(() => fetch('/plan.json').then(r => r.json()), []),
    [f, set] = useState('open');
  if (!d) return <Skeleton />;
  const all = d.sections.flatMap(s => s.items),
    n = k => all.filter(i => i.s === k).length,
    show = i => f === 'all' || (f === 'open' ? i.s === 'open' || i.s === 'part' : i.s === f);
  return (
    <>
      <div class="card" style="margin-top:16px">
        <div class="row">
          <div class="grow h3">
            {n('done')} of {all.length - n('drop')} done
          </div>
          <span class="cap num">{pct(n('done') + n('part') / 2, all.length - n('drop'))}%</span>
        </div>
        <div class="meter" style="margin-top:10px">
          <i style={{ width: pct(n('done') + n('part') / 2, all.length - n('drop')) + '%' }} />
        </div>
      </div>
      <div style="max-width:380px;margin:16px 0">
        <Seg
          label="Which"
          value={f}
          onChange={set}
          options={[
            ['open', 'Still to do'],
            ['done', 'Done'],
            ['all', 'All'],
          ]}
        />
      </div>
      {d.sections.map(s => {
        const I = s.items.filter(show);
        return I.length ? (
          <section key={s.t}>
            <div class="gh" style="margin-left:4px">
              {s.t}
            </div>
            <div class="group">
              {I.map(i => (
                <details key={i.id} class="pl">
                  <summary class="li" style="--ind:46px">
                    <Icon n={PS[i.s][1]} style={{ width: '15px', height: '15px', color: PS[i.s][2], flex: 'none' }} />
                    <span class="grow t">{i.t}</span>
                    <span class="tiny num">{i.id}</span>
                  </summary>
                  {i.b && (
                    <p class="sub" style="padding:0 16px 14px 46px">
                      {i.b}
                    </p>
                  )}
                </details>
              ))}
            </div>
          </section>
        ) : null;
      })}
    </>
  );
}
