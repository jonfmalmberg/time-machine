/* You: the passport (what you have heard, stamped by place), what you loved, whom you follow, and the settings. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Sec, Li, Seg, Flag, Empty, Sheet, openSheet, openMenu, SERVICE, ServiceMenu, Top, Spin } from '../ui/kit.jsx';
import { Globe, countryGrid } from '../ui/globe.js';
import { Dial } from '../ui/dial.jsx';
import * as V from '../core/voice.js';
import { voiceSheet } from '../ui/host.jsx';
import { core, country, place, genre } from '../core/data.js';
import { user, profile, isOwner, signIn, signOut, busy, initials, env, dbDown } from '../core/account.js';
import * as P from '../core/player.js';
import { AppleRow, DotsSwitch, OnwardSwitch, wayName, waysSheet } from '../ui/ways.jsx';
import { offered as appleOffered } from '../core/apple.js';
import { stats, forget, pull, pullArtists, pullLoves, pullTrips, trips } from '../core/passport.js';
import { KINDS, rowsOf } from '../core/smart.js';
import { spanOf, years } from '../core/past.js';
import { get, theme, service, born, isDark, plural, toast } from '../core/store.js';
import { go } from '../core/router.js';
import { zoomFor } from './globe.jsx';
import { Assistant, Connections } from './connect.jsx';
import { FriendsRail, nameSheet } from './friends.jsx';
import { ArtistsRail } from './artists.jsx';
import { page } from '../core/friends.js';
import { NOW } from '../../shared/model.js';

export function You() {
  const S = stats.value,
    u = user.value,
    p = profile.value,
    trip = tripsOf(trips.value).length;
  useEffect(() => {
    pull();
    pullLoves();
    pullArtists();
    pullTrips();
  }, [u?.id]);
  return (
    <main class="page">
      <div class="top">
        <div class="grow" />
        {isOwner.value && (
          <a class="ib fill sm" href={'/admin/' + get('admin', 'overview')} aria-label="Admin">
            <Icon n="chart" />
          </a>
        )}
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
                <button style="color:var(--accent);font-weight:600" onClick={() => nameSheet()}>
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
      <div class="ways">
        {['loved', 'lately', 'most'].map(k => (
          <Way key={k} href={'/smart/' + k} {...KINDS[k]} n={rowsOf(k).length} />
        ))}
        <Way href="/you/stamps" title="Stamps" icon="ticket" tint="#b8761c" n={S.places.length} />
      </div>
      <ArtistsRail />
      <FriendsRail />
      {S.places.length ? (
        <>
          <World S={S} />
          <Sec title="Newest stamps" href="/you/stamps" more={`All ${S.places.length}`}>
            <div class="stamps rail" style={{ '--w': '138px' }}>
              {S.places.slice(0, 12).map(o => (
                <Stamp key={o.p} o={o} />
              ))}
            </div>
          </Sec>
          <Years S={S} />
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
      <div class="group" style="margin-top:34px">
        {trip > 0 && (
          <Li icon="journey" tint="#4f6b8a" title="Trips from the first version" value={trip} href="/you/trips" />
        )}
        <Li
          icon="sparkles"
          tint="#b0447d"
          title="Your style"
          sub="Where and when your music lives, as a picture to share"
          href="/you/style"
        />
        <Li
          icon="clock"
          tint="#c2702a"
          title="What you played"
          sub={years.value.length ? spanOf() : 'Your years, from the file your music service keeps'}
          href="/you/years"
        />
        <Li
          icon="bolt"
          tint="#8d6bff"
          title="Your own assistant"
          sub="Let Claude or another one make your playlists"
          href="/connect"
        />
      </div>
    </main>
  );
}
/* One of the four ways in at the top: a sign, a number, a name. */
const Way = ({ href, title, icon, tint, n }) => (
  <a class="way" href={href} style={{ '--tint': tint }}>
    <i>
      <Icon n={icon} />
    </i>
    <b class="num">{n.toLocaleString('en')}</b>
    <span class="trunc">{title}</span>
  </a>
);
export function Stamps() {
  const L = stats.value.places;
  return (
    <main class="page">
      <Top backTo="/you" title="Stamps" />
      {L.length ? (
        <>
          <p class="sub" style="margin:-6px 0 16px">
            {plural(L.length, 'place')}, the newest first. Tap one to go back there.
          </p>
          <div class="stamps">
            {L.map(o => (
              <Stamp key={o.p} o={o} />
            ))}
          </div>
        </>
      ) : (
        <Empty icon="ticket" title="No stamps yet">
          Listen to a song from somewhere for a few seconds and that place stamps your passport.
        </Empty>
      )}
    </main>
  );
}

/* What was kept from the first version of the site: where someone asked for a playlist, and what they thought of it. */
const tripsOf = L => L.filter(t => t.p || genre(t.g) || t.l);
export function Trips() {
  const T = tripsOf(trips.value);
  useEffect(() => {
    pullTrips();
  }, [user.value?.id]);
  return (
    <main class="page narrow">
      <Top backTo="/you" title="Trips" />
      <p class="sub" style="margin:-6px 0 16px">
        From the first version of this site.
      </p>
      <div class="group">
        {T.map((t, i) => {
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
    </main>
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
          {Array.from({ length: NOW - 1899 }, (_, i) => 1900 + i).map(y => (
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
/* Each shape, and the room its inner line leaves for the name, the years and the date. */
const SHAPES = [
  {
    room: [100, 98, 90],
    draw: (
      <>
        <rect x="8" y="16" width="124" height="88" rx="9" />
        <rect x="13" y="21" width="114" height="78" rx="6" stroke-width="1.1" />
      </>
    ),
  },
  {
    room: [68, 82, 64],
    draw: (
      <>
        <circle cx="70" cy="60" r="53" />
        <circle cx="70" cy="60" r="47.500" stroke-width="1.1" />
      </>
    ),
  },
  {
    room: [84, 102, 78],
    draw: (
      <>
        <ellipse cx="70" cy="60" rx="66" ry="48" />
        <ellipse cx="70" cy="60" rx="60" ry="42.500" stroke-width="1.1" />
      </>
    ),
  },
  {
    room: [98, 102, 88],
    draw: (
      <>
        <path d="M30 12h80l24 24v48l-24 24H30L6 84V36z" />
        <path d="M32.500 18h75L128 38.500v43L107.500 102h-75L12 81.500v-43z" stroke-width="1.1" />
      </>
    ),
  },
  {
    room: [78, 96, 74],
    draw: (
      <>
        <path d="M38 14h64l32 46-32 46H38L6 60z" stroke-linejoin="round" />
        <path d="M41 19.500h58L127 60l-28 40.500H41L13 60z" stroke-width="1.1" stroke-linejoin="round" />
      </>
    ),
  },
];
const fit = (text, room, most, wide = 0.69) => Math.min(most, room / (Math.max(1, text.length) * wide));
export function Stamp({ o }) {
  const c = country(o.p);
  if (!c) return null;
  const h = (o.p.charCodeAt(0) * 31 + o.p.charCodeAt(1) * 17) >>> 0,
    nm = c.name.toUpperCase(),
    ink = INK[h % INK.length],
    { room, draw } = SHAPES[nm.length > 10 ? [0, 2, 3][h % 3] : h % 5], // a long name needs a broad stamp
    rot = (h % 13) - 6,
    Y = [...o.years.keys()].sort((a, b) => a - b),
    a = Y[0],
    z = Y[Y.length - 1],
    yrs = !Y.length
      ? ''
      : a === z
        ? String(a)
        : `${a}–${Math.floor(a / 100) === Math.floor(z / 100) ? String(z).slice(2) : z}`,
    dt = new Date(o.first)
      .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      .toUpperCase(),
    id = 'st' + o.p;
  return (
    <a
      class="stamp"
      href={`/place/${o.p}${Y.length ? '/' + z : ''}`}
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
          {draw}
          <g fill="currentColor" stroke="none" text-anchor="middle" font-family="var(--ui)" font-weight="800">
            <text x="70" y="44" font-size={fit(nm, room[0], 14.5, 0.76)} letter-spacing=".4">
              {nm}
            </text>
            <text
              x="70"
              y="69"
              font-size={fit(yrs, room[1], 25, 0.63)}
              dominant-baseline="auto"
              font-family="var(--round)"
            >
              {yrs}
            </text>
            <text x="70" y="85" font-size={fit(dt, room[2], 8.5, 0.74)} font-weight="700" letter-spacing=".5">
              {dt}
            </text>
          </g>
        </g>
      </svg>
    </a>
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
              onClick={() => nameSheet()}
              chev
            />
            <Li
              icon="people"
              tint="#3a9d6e"
              title="Your page"
              sub="Playlists and songs you show to others"
              value={{ nobody: 'Closed', friends: 'Friends', anyone: 'Anyone' }[page.value.seen]}
              href="/you/page"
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
        <Li icon="play" tint="#3a9d6e" title="How songs play" value={wayName()} onClick={() => waysSheet({})} />
        {V.VOICES.length > 0 && (
          <Li
            icon="host"
            tint="#7a5cc0"
            title="The host’s voice"
            value={V.VOICES.find(v => v[0] === V.mine())?.[1] || 'This device'}
            onClick={voiceSheet}
          />
        )}
        <OnwardSwitch icon="radio" tint="#c26a2e" />
        <DotsSwitch icon="list" tint="#7b5cd6" />
        {appleOffered && <AppleRow icon="note" tint="#e0435c" />}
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
      <div class="gh">Your own assistant</div>
      <div class="group">
        <Assistant />
        <Connections />
        <Li icon="info" tint="#8e8e93" title="How to connect it" href="/connect" />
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
            <b style="color:var(--fg)">Who wrote and produced a song</b>, its key and what it is about are taken from
            its article on <A h="https://en.wikipedia.org">Wikipedia</A> (CC BY-SA 4.0), which every song's page links
            to. The language of the words is from MusicBrainz.
          </p>
          <p>
            <b style="color:var(--fg)">How a song sounds</b> was measured in the recording by a program, for{' '}
            <A h="https://acousticbrainz.org">AcousticBrainz</A>. It is sometimes wrong: a slow song can be counted
            twice as fast.
          </p>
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
            play in YouTube's or Apple Music's own player, and records from before 1926 come from the{' '}
            <A h="https://archive.org">Internet Archive</A>. None of them is stored here.
          </p>
          {V.VOICES.length > 0 && (
            <p>
              The natural voices of the host are made on your own device with{' '}
              <A h="https://huggingface.co/hexgrad/Kokoro-82M">Kokoro</A> (Apache 2.0),{' '}
              <A h="https://github.com/espeak-ng/espeak-ng">eSpeak NG</A> (GPL 3) and{' '}
              <A h="https://onnxruntime.ai">ONNX Runtime</A> (MIT).
            </p>
          )}
          <p>The Earth is NASA's Blue Marble and Black Marble. Borders are from Natural Earth.</p>
        </div>
      </Sec>
      <Sec title="What is recorded about you">
        <div class="stack sub" style="font-size:16px">
          <p>
            Which screens are used and which places and songs are played, without a name or an address, to see what
            works. Signed in, your passport and the list of your playlists are kept with your account. A playlist opens
            for nobody else until you share it.
          </p>
          <p>
            A listening room keeps the names people typed, what they asked for and what was played, for a month after
            the last visit. How somebody voted is told to nobody.
          </p>
          <p>
            Your page, and the song you heard last, are seen by those you open them to and nobody else. Messages between
            friends are kept until whoever wrote them takes them back. The site shows them to the two of you, and one
            that is reported to whoever runs it. A notification passes through the service of your browser’s maker,
            sealed so that only your device can read it.
          </p>
        </div>
      </Sec>
    </main>
  );
}
