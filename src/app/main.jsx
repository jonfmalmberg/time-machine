/* The page starts here: load the start file, then draw the screen the address names. */
import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import { at, match, oldLink, go } from './core/router.js';
import { start, core, country, genre, onMoved } from './core/data.js';
import { finishSignIn, user, env } from './core/account.js';
import { pullArtists, pullLoves } from './core/passport.js';
import { look } from './core/friends.js';
import { Shell } from './ui/shell.jsx';
import { now, open, playing } from './core/player.js';
import { findShop, hooks, toast } from './core/store.js';
import { Listen, NowView } from './views/listen.jsx';
import { GlobeView } from './views/globe.jsx';
import { PlaceView } from './views/place.jsx';
import { SongView, ArtistView, GenreView, MakerView } from './views/detail.jsx';
import { LovedView } from './views/loved.jsx';
import { Choose, YourArtists } from './views/artists.jsx';
import { SearchView, LibraryView } from './views/search.jsx';
import { Playlists, NewPlaylist, RoomView, RoomListen } from './views/playlists.jsx';
import { NewParty, PartyView } from './views/party.jsx';
import { Guess } from './views/guess.jsx';
import { History, Chapter } from './views/history.jsx';
import { TreeView } from './views/tree.jsx';
import { People } from './views/people.jsx';
import { You, Stamps, Trips, Settings, About } from './views/you.jsx';
import { Past } from './views/years.jsx';
import { Style } from './views/style.jsx';
import { EarOf } from './views/ear.jsx';
import { Both } from './views/both.jsx';
import { SmartView } from './views/smart.jsx';
import { Friends, JoinView, PageEdit, PersonView, TalkView } from './views/friends.jsx';
import { Life } from './views/life.jsx';
import { Allow, Connect } from './views/connect.jsx';
import { Admin } from './views/admin.jsx';
import { track, visit } from './core/track.js';
import { thirdHeart } from './ui/keep.jsx';
import './styles/base.css';
import './styles/kit.css';
import './styles/views.css';
import './styles/more.css';
import './styles/party.css';
import './styles/friends.css';
import './styles/guess.css';
import './styles/times.css';
import './styles/mood.css';
import '../shared/editor.css';
import './styles/flat.css';

const ROUTES = [
  ['/', () => <Listen />, 'Listen'],
  ['/globe', () => <GlobeView />, 'Globe'],
  [
    '/place/:iso/:y?',
    p => <PlaceView key={p.iso} {...p} />,
    p => `${country(p.iso)?.name || 'Place'}${p.y ? ', ' + p.y : ''}`,
  ],
  ['/now/:iso', p => <NowView key={p.iso} {...p} />, p => `${country(p.iso)?.name} today`],
  ['/song/:id', p => <SongView key={p.id} {...p} />, 'Song'],
  ['/artist/:id', p => <ArtistView key={p.id} {...p} />, 'Artist'],
  ['/by/:who', p => <MakerView key={p.who} {...p} />, 'Behind the songs'],
  ['/loved', () => <LovedView />, 'Loved at home'],
  ['/loved/:iso', p => <LovedView key={p.iso} {...p} />, 'Loved at home'],
  ['/genre/:id', p => <GenreView key={p.id} {...p} />, p => genre(p.id)?.name || 'Genre'],
  ['/search', () => <SearchView />, 'Search'],
  ['/library/:kind?', p => <LibraryView key={p.kind} {...p} />, 'Library'],
  ['/playlists', () => <Playlists />, 'Playlists'],
  ['/new', () => <NewPlaylist />, 'New playlist'],
  ['/p/:id', p => <RoomView key={p.id} {...p} />, 'Playlist'],
  ['/listen/:id', p => <RoomListen key={p.id} {...p} />, 'Listen through'],
  ['/room/new', () => <NewParty />, 'Listen together'],
  ['/room/:id', p => <PartyView key={p.id} {...p} />, 'Listening room'],
  ['/guess/:on?', p => <Guess {...p} />, 'Guess the music'],
  ['/life/ear/:id', p => <EarOf {...p} />, 'Which songs were yours'],
  ['/both', () => <Both />, 'Make one together'],
  ['/both/ear', () => <Both step="ear" />, 'Which songs were yours'],
  ['/both/:id/:step?', p => <Both key={p.id} {...p} />, 'Make one together'],
  ['/life/:step?', p => <Life {...p} />, 'A life in songs'],
  ['/history', () => <History />, 'How music moved'],
  ['/history/china', () => <History from="china" />, 'Music history, told from China'],
  ['/history/china/:n', p => <Chapter key={'c' + p.n} from="china" {...p} />, 'Music history, told from China'],
  ['/history/africa', () => <History from="africa" />, 'Music history, told from Africa'],
  ['/history/africa/:n', p => <Chapter key={'a' + p.n} from="africa" {...p} />, 'Music history, told from Africa'],
  ['/history/:n', p => <Chapter key={p.n} {...p} />, 'How music moved'],
  ['/tree', () => <TreeView />, 'Family tree'],
  ['/people', () => <People />, 'The people'],
  ['/smart/:kind', p => <SmartView key={p.kind} {...p} />, 'Your songs'],
  ['/you', () => <You />, 'You'],
  ['/you/stamps', () => <Stamps />, 'Stamps'],
  ['/you/trips', () => <Trips />, 'Trips'],
  ['/you/years', () => <Past />, 'What you played'],
  ['/you/style', () => <Style />, 'Your style'],
  ['/you/artists', () => <YourArtists />, 'Your artists'],
  ['/you/artists/choose', () => <Choose />, 'Choose artists'],
  ['/you/page', () => <PageEdit />, 'Your page'],
  ['/friends', () => <Friends />, 'Friends'],
  ['/friends/:name', p => <TalkView key={p.name} {...p} />, p => p.name],
  ['/friend/:code', p => <JoinView key={p.code} {...p} />, 'Be friends'],
  ['/u/:name', p => <PersonView key={p.name} {...p} />, p => p.name],
  ['/settings', () => <Settings />, 'Settings'],
  ['/connect', () => <Connect />, 'Your own assistant'],
  ['/authorize', () => <Allow />, 'Connect an assistant'],
  ['/about', () => <About />, 'About'],
  ['/admin/:tab?', p => <Admin {...p} />, 'Admin'],
];
export const setTitle = t => {
  document.title = t ? t + ' · World Music Time Machine' : 'World Music Time Machine';
};

function App() {
  const path = at.value.path,
    c = core.value;
  let hit = null;
  for (const [pat, view, title] of ROUTES) {
    const p = match(pat, path);
    if (p) {
      hit = { p, view, title, pat };
      break;
    }
  }
  useEffect(() => {
    if (!hit) return;
    setTitle(hit.pat === '/' ? '' : typeof hit.title === 'function' ? hit.title(hit.p) : hit.title);
    track('view', { v: hit.pat.split('/')[1] || 'home' });
  }, [hit?.pat]);
  document.documentElement.classList.toggle('has-player', !!now.value);
  document.documentElement.classList.toggle('player-open', open.value);
  if (!c)
    return (
      <Shell>
        <main class="page" />
      </Shell>
    );
  return (
    <Shell>
      {hit ? (
        hit.view(hit.p)
      ) : (
        <main class="page narrow">
          <h1 class="big" style="margin-top:20vh">
            Nothing at this address
          </h1>
          <p class="lead" style="margin:10px 0 24px">
            The link may be old, or cut short.
          </p>
          <a class="btn prime" href="/">
            Go to the start
          </a>
        </main>
      )}
    </Shell>
  );
}

hooks.loved = thirdHeart;
onMoved.fn = () => {
  if (playing.value) toast('There is a newer version. Reload to see it.');
  else location.reload();
};
(async () => {
  const after = await finishSignIn();
  oldLink();
  if (after) go(after, { replace: true });
  try {
    await start();
  } catch (e) {
    document.getElementById('app').innerHTML =
      '<div class="page narrow" style="padding-top:26vh"><h1 class="h1">The music did not load</h1><p class="lead" style="margin:8px 0 22px">Check the connection and try again.</p><button class="btn prime" onclick="location.reload()">Try again</button></div>';
    return;
  }
  document.getElementById('boot')?.remove();
  render(<App />, document.getElementById('app'));
  if (user.value) {
    look();
    setTimeout(() => pullLoves().then(pullArtists), 2500);
  }
  setTimeout(findShop, 6000);
  /* Cloudflare Web Analytics, without cookies, on the live address only. The token is a public one. */
  if (env === 'live') {
    const s = document.createElement('script');
    s.defer = true;
    s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.dataset.cfBeacon = '{"token": "1a68b2352ce34986a6aed9ef144f8f73"}';
    document.head.append(s);
  }
  track('session', {
    ...(visit.begins ? { n: String(visit.n), d: visit.days } : {}),
    ...(localStorage.getItem('wmft-own') === '1' ? { own: '1' } : {}),
    w: innerWidth,
    h: innerHeight,
    dark: matchMedia('(prefers-color-scheme: dark)').matches,
    lang: navigator.language,
    ref: (document.referrer ? new URL(document.referrer).hostname : '') || null,
    v: at.value.path.split('/')[1] || 'home',
  });
})();
