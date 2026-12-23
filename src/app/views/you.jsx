/* You: the passport (what you have heard, stamped by place), what you loved, and the settings. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import {
  Art,
  Sec,
  Li,
  Seg,
  Switch,
  SongRow,
  SongList,
  Flag,
  Empty,
  Sheet,
  openSheet,
  openMenu,
  SERVICE,
  ServiceMenu,
  Top,
  Spin,
} from '../ui/kit.jsx';
import { Globe, countryGrid } from '../ui/globe.js';
import { Dial } from '../ui/dial.jsx';
import { core, country, place, keep, genre } from '../core/data.js';
import { user, profile, isOwner, signIn, signOut, setHandle, busy, initials, env, dbDown } from '../core/account.js';
import { stats, log, forget, pull, pullLoves, pullTrips, trips } from '../core/passport.js';
import { theme, service, born, loved, isDark, plural, toast, ago } from '../core/store.js';
import { go } from '../core/router.js';
import { zoomFor } from './globe.jsx';

const heardSong = r =>
  keep({
    id: r.s,
    title: r.t,
    artist: r.a,
    aids: [],
    year: 0,
    genres: [],
    art: r.art,
    prev: '',
    dz: 0,
    yt: '',
    pop: 0,
    cc: '',
    thin: true,
  });
export function You() {
  const S = stats.value,
    L = log.value,
    love = Object.entries(loved.value).sort((a, b) => b[1].at - a[1].at),
    u = user.value,
    p = profile.value,
    recent = useMemo(() => {
      const seen = new Set(),
        o = [];
      for (const r of L) {
        if (seen.has(r.s)) continue;
        seen.add(r.s);
        o.push(r);
        if (o.length >= 60) break;
      }
      return o;
    }, [L]);
  useEffect(() => {
    pull();
    pullLoves();
    pullTrips();
  }, [u?.id]);
  return (
    <main class="page">
      <div class="top">
        <div class="grow" />
        <a class="ib fill sm" href="/settings" aria-label="Settings">
          <Icon n="gear" />
        </a>
      </div>
      <div class="row" style="gap:16px;margin-bottom:20px">
        <span class="avatar" style="width:64px;height:64px;border-radius:32px;font-size:26px">
          {p?.handle ? initials() : <Icon n="person" style="width:30px;height:30px" />}
        </span>
        <div class="grow">
          <h1 class="h1">{p?.handle || 'Passport'}</h1>
          <p class="sub">
            {u ? (
              p?.handle ? (
                `Travelling since ${new Date(p.joined || Date.now()).toLocaleDateString('en', { month: 'long', year: 'numeric' })}`
              ) : (
                <button style="color:var(--accent);font-weight:600" onClick={handleSheet}>
                  Choose a name
                </button>
              )
            ) : (
              'Kept on this device'
            )}
          </p>
        </div>
        {!u && (
          <button class="btn small prime" onClick={signIn}>
            {busy.value ? <Spin /> : <Icon n="logo_google" />}Sign in
          </button>
        )}
      </div>
      {S.places.length ? (
        <>
          <World S={S} />
          <Years S={S} />
          <Sec title="Stamps">
            <div class="stamps">
              {S.places.slice(0, 60).map(o => (
                <Stamp key={o.p} o={o} />
              ))}
            </div>
          </Sec>
        </>
      ) : (
        <div class="card" style="text-align:center;padding:34px 22px">
          <svg
            class="pic"
            viewBox="0 0 64 64"
            style="width:62px;height:62px;margin:0 auto 12px;color:var(--accent)"
            fill="none"
            stroke="currentColor"
            stroke-width="2.6"
            aria-hidden="true"
          >
            <rect x="13" y="6" width="38" height="52" rx="6" />
            <circle cx="32" cy="27" r="10.5" />
            <ellipse cx="32" cy="27" rx="4.4" ry="10.5" />
            <path d="M21.500 27h21M22 47h20" />
          </svg>
          <div class="h2">No stamps yet</div>
          <p class="sub" style="max-width:32ch;margin:6px auto 18px">
            Listen to a song from somewhere for a few seconds and that place stamps your passport.
          </p>
          <a class="btn prime" href="/globe">
            <Icon n="globe" />
            Go somewhere
          </a>
        </div>
      )}
      {love.length > 0 && (
        <Sec title="Loved">
          <SongList
            songs={love.map(([id, x]) =>
              keep({
                id,
                title: x.t,
                artist: x.a,
                aids: [],
                year: 0,
                genres: [],
                art: x.art,
                prev: '',
                dz: 0,
                yt: '',
                pop: 0,
                cc: '',
                thin: true,
              }),
            )}
            ctx={{ kind: 'loved', title: 'Loved', href: '/you' }}
            max={8}
            cols
          />
        </Sec>
      )}
      {recent.length > 0 && (
        <Sec title="Lately">
          <SongList
            songs={recent.map(heardSong)}
            ctx={{ kind: 'recent', title: 'Lately', href: '/you' }}
            max={8}
            cols
            sub={s => {
              const r = recent.find(r => r.s === s.id);
              return [s.artist, r?.p && r?.y ? `${place(r.p)}, ${r.y}` : null].filter(Boolean).join(' · ');
            }}
          />
        </Sec>
      )}
      {trips.value.length > 0 && <Trips L={trips.value} />}
      <div class="group" style="margin-top:34px">
        <Li
          icon="bolt"
          tint="#8d6bff"
          title="Connect your own agent"
          sub="Claude, or another assistant"
          href="/connect"
        />
        <Li icon="gear" tint="#8e8e93" title="Settings" href="/settings" />
        {isOwner.value && <Li icon="chart" tint="#2f8a83" title="Admin" href="/admin" />}
      </div>
    </main>
  );
}

/* What was kept from the first version of the site: where someone asked for a playlist, and what they thought of it. */
function Trips({ L }) {
  const [all, set] = useState(false),
    T = L.filter(t => t.p || genre(t.g) || t.l);
  return (
    <Sec title="Trips from the first version">
      <div class="group">
        {(all ? T : T.slice(0, 5)).map((t, i) => {
          const g = genre(t.g),
            when = new Date(t.at).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
          return (
            <Li
              key={i}
              href={g ? '/genre/' + t.g : t.p ? `/place/${t.p}${t.y >= 1900 ? '/' + t.y : ''}` : null}
              title={
                g ? (
                  g.name
                ) : t.p ? (
                  <>
                    <Flag iso={t.p} /> {place(t.p)}
                    {t.y ? `, ${t.y0 && t.y0 !== t.y ? t.y0 + ' to ' : ''}${t.y}` : ''}
                  </>
                ) : (
                  t.l
                )
              }
              sub={[when, t.note].filter(Boolean).join(' · ')}
              value={t.v ? `${t.v} of 10` : ''}
            />
          );
        })}
      </div>
      {!all && T.length > 5 && (
        <button class="btn small wide" style="margin-top:12px" onClick={() => set(true)}>
          Show all {T.length}
        </button>
      )}
    </Sec>
  );
}
/* The globe again, lit only where you have been. */
function World({ S }) {
  const cv = useRef(),
    g = useRef(null),
    top = S.places[0];
  useEffect(() => {
    const o = country(top?.p) || { lat: 20, lon: 0 };
    const G = (g.current = new Globe(cv.current, {
      lon: o.lon - 26,
      lat: Math.max(-30, Math.min(34, o.lat * 0.7)),
      z: 0.92,
      minZ: 0.8,
      maxZ: 5,
      light: !isDark(),
      spin: 3,
      pad: { t: 14, b: 14 },
      onTap: async p => {
        if (!p) return;
        const i = (await countryGrid()).near(p.lat, p.lon),
          r = i && core.value.countries[i - 1];
        if (r) go('/place/' + r[0]);
      },
    }));
    return () => G.destroy();
  }, []);
  useEffect(() => {
    const G = g.current;
    if (!G || G.failed) return;
    const f = new Float32Array(256);
    for (const o of S.places) {
      const c = country(o.p);
      if (c) f[c.i + 1] = Math.min(1, 0.5 + Math.sqrt(o.n) / 9);
    }
    G.setHeat(f);
    G.light = isDark() ? 0 : 1;
  }, [S, isDark()]);
  return (
    <div class="world">
      <canvas ref={cv} aria-label="Globe with the countries you have heard" />
      <dl>
        {[
          [S.places.length, S.places.length === 1 ? 'country' : 'countries'],
          [S.songs, S.songs === 1 ? 'song' : 'songs'],
          [S.years.size, S.years.size === 1 ? 'year' : 'years'],
          [S.days, S.days === 1 ? 'day' : 'days'],
        ].map(([n, l]) => (
          <div key={l}>
            <dt class="num">{n.toLocaleString('en')}</dt>
            <dd>{l}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
/* A bar for every year heard, 1900 to now. */
function Years({ S }) {
  const Y = [...S.years].filter(x => x[0] >= 1900),
    mx = Math.max(1, ...Y.map(x => x[1])),
    m = new Map(Y),
    best = Y.sort((a, b) => b[1] - a[1])[0];
  if (!Y.length) return null;
  return (
    <Sec title="Years you have heard">
      <div class="card" style="padding:18px 18px 12px">
        <div class="yb" role="img" aria-label={`Most often ${best[0]}`}>
          {Array.from({ length: 127 }, (_, i) => 1900 + i).map(y => (
            <i
              key={y}
              title={m.get(y) ? `${y}: ${m.get(y)}` : null}
              style={{ height: m.get(y) ? 12 + 88 * Math.sqrt(m.get(y) / mx) + '%' : '3px' }}
              class={m.get(y) ? 'on' : ''}
            />
          ))}
        </div>
        <div class="yl num">
          {[1900, 1925, 1950, 1975, 2000, 2025].map(y => (
            <span key={y}>{y}</span>
          ))}
        </div>
        <p class="cap" style="margin-top:8px">
          You keep going back to {best[0]}.
        </p>
      </div>
    </Sec>
  );
}

/* ---- a stamp, drawn from the country's own letters so it is always the same one ---- */
const INK = ['#2f6fc4', '#c24a3c', '#2d8a57', '#7a55bd', '#b8761c', '#1f8b93', '#b0447d', '#4f6b8a'];
export function Stamp({ o }) {
  const c = country(o.p);
  if (!c) return null;
  const h = (o.p.charCodeAt(0) * 31 + o.p.charCodeAt(1) * 17) >>> 0,
    ink = INK[h % INK.length],
    kind = h % 5,
    rot = (h % 15) - 7,
    d = new Date(o.first),
    Y = [...o.years.keys()].sort((a, b) => a - b),
    yrs = Y.length ? (Y[0] === Y[Y.length - 1] ? String(Y[0]) : `${Y[0]}–${String(Y[Y.length - 1]).slice(2)}`) : '',
    nm = c.name.toUpperCase(),
    dt = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase(),
    fs = Math.min(15, 150 / Math.max(6, nm.length)),
    id = 'st' + o.p;
  const frame = [
    <>
      <rect x="8" y="20" width="124" height="80" rx="9" />
      <rect x="13" y="25" width="114" height="70" rx="6" stroke-width="1.1" />
    </>,
    <>
      <circle cx="70" cy="60" r="52" />
      <circle cx="70" cy="60" r="46" stroke-width="1.1" />
    </>,
    <>
      <ellipse cx="70" cy="60" rx="65" ry="45" />
      <ellipse cx="70" cy="60" rx="59" ry="39.500" stroke-width="1.1" />
    </>,
    <>
      <path d="M30 12h80l24 24v48l-24 24H30L6 84V36z" />
      <path d="M32.500 18h75L128 38.500v43L107.500 102h-75L12 81.500v-43z" stroke-width="1.1" />
    </>,
    <>
      <path d="M70 8 132 60 70 112 8 60z" stroke-linejoin="round" />
      <path d="M70 16.500 122 60 70 103.500 18 60z" stroke-width="1.1" />
    </>,
  ][kind];
  return (
    <a
      class="stamp"
      href={`/place/${o.p}${Y.length ? '/' + Y[Y.length - 1] : ''}`}
      aria-label={`${c.name}, ${plural(o.n, 'listen')}`}
      style={{ '--rot': rot + 'deg', color: ink }}
    >
      <svg viewBox="0 0 140 120">
        <defs>
          <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed={h % 40} result="n" />
            <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 2.05" result="m" />
            <feComposite in="SourceGraphic" in2="m" operator="in" />
          </filter>
        </defs>
        <g filter={`url(#${id})`} fill="none" stroke="currentColor" stroke-width="2.6">
          {frame}
          <g fill="currentColor" stroke="none" text-anchor="middle" font-family="var(--ui)">
            <text
              x="70"
              y={kind === 4 ? 49 : 45}
              font-size={kind === 4 ? Math.min(11, fs) : fs}
              font-weight="800"
              letter-spacing=".6"
            >
              {nm}
            </text>
            <text
              x="70"
              y={kind === 4 ? 70 : 71}
              font-size={yrs.length > 4 ? 21 : 25}
              font-weight="800"
              font-family="var(--round)"
            >
              {yrs}
            </text>
            <text x="70" y="86" font-size="8.500" font-weight="700" letter-spacing=".8">
              {dt}
            </text>
          </g>
        </g>
      </svg>
    </a>
  );
}

const handleSheet = () => openSheet(({ close }) => <HandleSheet close={close} />);
function HandleSheet({ close }) {
  const [t, set] = useState(profile.value?.handle || ''),
    ok = /^[A-Za-z0-9_]{3,24}$/.test(t),
    [b, setB] = useState(false);
  return (
    <Sheet title="Your name here" onClose={close}>
      {shut => (
        <>
          <label class="field">
            <input
              value={t}
              maxLength={24}
              autocapitalize="off"
              spellcheck={false}
              aria-label="Name"
              placeholder="Letters, digits and _"
              onInput={e => set(e.currentTarget.value.trim())}
            />
          </label>
          <p class="gf">3 to 24 letters, digits or underscores. It is the only name other people see.</p>
          <button
            class="btn prime wide"
            style="margin-top:16px"
            disabled={!ok || b}
            onClick={async () => {
              setB(true);
              try {
                await setHandle(t);
                shut();
                toast('Saved');
              } catch (e) {
                toast(/duplicate|unique/i.test(e.message) ? 'That name is taken' : e.message);
              }
              setB(false);
            }}
          >
            Save
          </button>
        </>
      )}
    </Sheet>
  );
}

export function Settings() {
  const u = user.value,
    b = born.value;
  return (
    <main class="page narrow">
      <Top backTo="/you" title="Settings" />
      <div class="gh" style="margin-top:8px">
        Account
      </div>
      <div class="group">
        {u ? (
          <>
            <Li
              icon="person"
              tint="#f59a1b"
              title={profile.value?.handle || 'No name yet'}
              sub="Signed in with Google"
              onClick={handleSheet}
              chev
            />
            <Li icon="out" tint="#8e8e93" title="Sign out" onClick={signOut} />
          </>
        ) : (
          <Li
            icon="logo_google"
            tint="#4d7de0"
            title="Sign in with Google"
            sub="Keeps your passport and playlists on every device"
            onClick={signIn}
            chev
          />
        )}
      </div>
      {dbDown.value && (
        <p class="gf">
          The accounts service is not answering right now. Everything else works, and nothing you do here is lost.
        </p>
      )}
      <div class="gh">Look</div>
      <Seg
        label="Look"
        value={theme.value}
        onChange={v => {
          theme.value = v;
        }}
        options={[
          ['auto', 'Automatic'],
          ['light', 'Light'],
          ['dark', 'Dark'],
        ]}
      />
      <div class="gh">Listening</div>
      <div class="group">
        <Li
          icon="note"
          tint="#e0524d"
          title="Your music service"
          value={SERVICE[service.value]}
          onClick={ServiceMenu}
        />
        <Li
          icon="calendar"
          tint="#3f72b5"
          title="Year you were born"
          sub="Shows songs from when you were fifteen"
          value={b || 'Not set'}
          onClick={() => openSheet(({ close }) => <BornSheet close={close} />)}
        />
      </div>
      <div class="gh">Agents</div>
      <div class="group">
        <Li icon="bolt" tint="#8d6bff" title="Connect your own agent" href="/connect" />
      </div>
      <div class="gh">Privacy</div>
      <div class="group">
        <Li
          icon="trash"
          tint="#8e8e93"
          title="Clear listening history"
          sub={u ? 'On this device only' : null}
          onClick={() =>
            openSheet(({ close }) => (
              <Sheet title="Clear your history?" onClose={close}>
                {shut => (
                  <>
                    <p class="sub" style="margin-bottom:18px">
                      The stamps and the list of what you have heard are removed from this device.
                    </p>
                    <button
                      class="btn wide danger"
                      onClick={() => {
                        forget();
                        shut();
                        toast('Cleared');
                      }}
                    >
                      Clear
                    </button>
                  </>
                )}
              </Sheet>
            ))
          }
        />
        <Li icon="info" tint="#2f8a83" title="About and sources" href="/about" />
      </div>
      <p class="gf" style="text-align:center;margin-top:22px">
        {env === 'live' ? '' : 'Test copy. '}
        {core.value.stats.songs.toLocaleString('en')} songs
      </p>
    </main>
  );
}
function BornSheet({ close }) {
  const [y, set] = useState(born.value || 1985);
  return (
    <Sheet title="Year you were born" onClose={close}>
      {shut => (
        <>
          <div style="text-align:center;font:700 58px/1 var(--round);letter-spacing:-.03em" class="num">
            {y}
          </div>
          <Dial value={y} onChange={set} from={1920} to={2020} />
          <button
            class="btn prime wide"
            style="margin-top:12px"
            onClick={() => {
              born.value = y;
              shut();
            }}
          >
            Save
          </button>
          {born.value > 0 && (
            <button
              class="btn plain wide"
              style="margin-top:6px"
              onClick={() => {
                born.value = 0;
                shut();
              }}
            >
              Do not use it
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}

export function About() {
  const s = core.value.stats,
    A = ({ h, children }) => (
      <a style="color:var(--accent)" target="_blank" rel="noopener" href={h}>
        {children}
      </a>
    );
  return (
    <main class="page narrow">
      <Top backTo="/" title="About" />
      <p class="lead">
        Spin the globe, pick a year, and hear it. Or have a playlist made for someone from the places and years they
        lived.
      </p>
      <div class="grid" style="--w:140px;margin:22px 0">
        {[
          [s.songs, 'songs'],
          [s.artists, 'artists'],
          [s.places, 'countries and territories'],
          [core.value.genres.length, 'genres'],
        ].map(([n, l]) => (
          <div key={l} class="card" style="padding:16px">
            <div class="num" style="font:700 28px/1 var(--round);letter-spacing:-.02em">
              {n.toLocaleString('en')}
            </div>
            <div class="cap" style="margin-top:4px">
              {l}
            </div>
          </div>
        ))}
      </div>
      <Sec title="Where the songs come from">
        <div class="stack sub" style="font-size:16px">
          <p>
            <b style="color:var(--fg)">On the charts</b> comes from published charts and year lists, mostly as recorded
            on Wikipedia. Each song's page links to its source.
          </p>
          <p>
            <b style="color:var(--fg)">Made there</b> lists songs by artists from a place, by the year they were first
            released, from <A h="https://musicbrainz.org">MusicBrainz</A>. The order follows how much people listen
            today, from <A h="https://listenbrainz.org">ListenBrainz</A> and <A h="https://www.deezer.com">Deezer</A>,
            so older and less streamed music sits lower than it deserves.
          </p>
          <p>Release years are the earliest one on record. For old recordings that is sometimes a later pressing.</p>
          <p>
            Genre tags come from listeners on MusicBrainz, and the family tree is our own reading of music history. Both
            can be argued with.
          </p>
        </div>
      </Sec>
      <Sec title="Sound and pictures">
        <div class="stack sub" style="font-size:16px">
          <p>
            Previews and artwork are streamed from Apple Music, provided courtesy of iTunes, or from Deezer. Whole songs
            play in YouTube's, Apple Music's or Spotify's own player. Nothing is stored here.
          </p>
          <p>The Earth is NASA's Blue Marble and Black Marble. Borders are from Natural Earth.</p>
        </div>
      </Sec>
      <Sec title="What is recorded about you">
        <div class="stack sub" style="font-size:16px">
          <p>
            Which screens are used and which places and songs are played, without a name or an address, to see what
            works. Signed in, your passport and the list of your playlists are kept with your account. A playlist can be
            opened by anyone who has its link.
          </p>
        </div>
      </Sec>
    </main>
  );
}
