/* How a list is heard, said before the first note: who plays it here, how many of its songs whole, and where else it can go. */
import { useEffect } from 'preact/hooks';
import * as P from '../core/player.js';
import * as Apple from '../core/apple.js';
import { setOnward } from '../core/station.js';
import { dots, onward } from '../core/store.js';
import { Icon } from './icons.jsx';
import { Li, openSheet, Seg, SERVICE, Sheet, Switch } from './kit.jsx';
import { take, TAKERS } from './take.jsx';

const NAME = { auto: 'Auto', preview: 'Preview', ...SERVICE };
export const wayName = () => NAME[P.how.value];
/* The choice itself. Under each way stands how many songs of the list it plays. */
export function Ways({ songs, short, value = P.how.value }) {
  const name = w => (short && w === 'apple' ? 'Apple' : NAME[w]);
  return (
    <Seg
      label="How to listen"
      value={value}
      onChange={P.setWay}
      options={P.WAYS.value.map(w => [
        w,
        songs?.length ? (
          <>
            {name(w)}
            <small class="num">{P.count(songs, w).n}</small>
          </>
        ) : (
          name(w)
        ),
      ])}
    />
  );
}
/* What the choice means for this list, or in general where there is none. */
function meaning(w, songs) {
  const of = songs?.length || 0,
    { n, whole } = P.count(songs || [], w),
    left = of - n,
    rest = !of ? 'The ones it does not have are passed over.' : !left ? '' : `The other ${left} are passed over.`;
  if (w === 'preview') return 'Thirty seconds of every song.';
  if (w === 'auto')
    return !of
      ? 'The whole song where this device can play it, thirty seconds of the others.'
      : whole === of
        ? 'Every song of this list plays whole.'
        : whole
          ? `${whole} of ${of} songs play whole, the other ${of - whole} for thirty seconds.`
          : 'None of these can be played whole here, so you hear thirty seconds of each.';
  if (of && !n) return `${SERVICE[w]} has none of these.`;
  return {
    youtube: `One whole song after another, with the video in sight. YouTube may put an advertisement in between. ${rest}`,
    spotify: `Whole songs, if you are signed in to Spotify in this browser, and thirty seconds if you are not. ${rest}`,
    apple: Apple.linked.value
      ? `One whole song after another, out of your own Apple Music. ${rest}`
      : `Whole songs, if you subscribe and sign in inside Apple's player. It obeys nobody else: start each song with the button in it. ${rest}`,
  }[w];
}
/* What goes along. Apple Music and Spotify get the names of all the songs and find them; YouTube gets the videos we know. */
const value = (k, songs) =>
  k === 'more'
    ? null
    : k === 'youtube'
      ? `${songs.filter(s => P.has(k, s)).length} of ${songs.length}`
      : 'All, by name';
const listen = o => openSheet(({ close }) => <WaysSheet {...o} close={close} />);
export { listen as waysSheet };
function WaysSheet({ songs, list, close }) {
  return (
    <Sheet title="How to listen" onClose={close}>
      {shut => (
        <>
          <Ways songs={songs} short={P.HAND} />
          <p class="sub" style="margin:12px 4px 0;min-height:2.7em">
            {meaning(P.how.value, songs)}
          </p>
          {list && (
            <>
              <div class="gh">Or open the list in</div>
              <div class="group">
                {TAKERS.map(k => (
                  <Li
                    key={k}
                    title={k === 'more' ? 'Another service, or a file' : SERVICE[k]}
                    value={value(k, songs)}
                    chev
                    onClick={() => {
                      shut();
                      setTimeout(() => take(list, k), 320);
                    }}
                  />
                ))}
              </div>
            </>
          )}
          {Apple.offered && (
            <div class="group" style="margin-top:22px">
              <AppleRow />
            </div>
          )}
          {P.HAND
            ? !Apple.linked.value && (
                <p class="gf">
                  {!Apple.offered && 'On a phone, Apple Music plays whole songs only in its own app. '}A video stops
                  when the phone is locked, and previews go on.
                </p>
              )
            : P.SAFARI &&
              P.SWITCH.spotify && (
                <p class="gf">
                  In Safari, Spotify gives this page only thirty seconds of a song. In Chrome, Edge and Firefox it plays
                  whole.
                </p>
              )}
          {songs && (
            <div class="group" style="margin-top:22px">
              <DotsSwitch />
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
/* Whoever pays for Apple Music can let it play here. */
export function AppleRow({ icon, tint }) {
  useEffect(() => {
    if (!Apple.linked.value) Apple.kit().catch(() => {}); // its window opens only right after a tap
  }, []);
  return Apple.linked.value ? (
    <Li
      icon={icon}
      tint={tint}
      title="Apple Music plays here"
      sub="Whole songs, one after another, without a video"
      value="Disconnect"
      onClick={Apple.unlink}
    />
  ) : (
    <Li
      icon={icon}
      tint={tint}
      title="Connect Apple Music"
      sub="If you subscribe, its songs play here whole, without a video"
      chev
      onClick={Apple.link}
    />
  );
}
export const DotsSwitch = ({ icon, tint }) => (
  <Li
    icon={icon}
    tint={tint}
    title="Show who has each song"
    sub={
      <span class="key">
        {['youtube', 'spotify', 'apple'].map(k => (
          <span key={k}>
            <i class={'svc ' + k} />
            {SERVICE[k]}
          </span>
        ))}
      </span>
    }
  >
    <Switch on={dots.value} label="Show who has each song" onChange={v => (dots.value = v)} />
  </Li>
);
export const OnwardSwitch = ({ icon, tint }) => (
  <Li icon={icon} tint={tint} title="Keep playing" sub="When a list has ended, songs like it go on">
    <Switch on={onward.value} label="Keep playing" onChange={setOnward} />
  </Li>
);

/* Under the buttons of every list. `list` is what goes elsewhere: {title, songs}, or a playlist as it is. `part`: there are more than the `of`
   songs that are counted here, less known ones. */
export function Heard({ songs, list, n, of, part }) {
  const w = P.how.value,
    all = of ?? songs.length,
    c = n ? n(w) : P.count(songs, w);
  if (!all) return null;
  return (
    <div class="heard">
      <button onClick={() => listen({ songs, list })}>
        <Icon n="listen" />
        <span class="trunc">
          {w === 'preview' ? (
            'Previews, 30 seconds each'
          ) : w === 'auto' ? (
            c.whole === all ? (
              'All songs whole'
            ) : (
              <>
                <b class="num">{c.whole.toLocaleString('en')}</b> of {part && 'the first '}
                <span class="num">{all.toLocaleString('en')}</span> whole
              </>
            )
          ) : (
            <>
              <b class="num">{c.n.toLocaleString('en')}</b> of {part && 'the first '}
              <span class="num">{all.toLocaleString('en')}</span> on {SERVICE[w]}
            </>
          )}
        </span>
        <Icon n="down" class="dn" />
      </button>
      <button onClick={() => take(list)}>
        <span>Open in…</span>
      </button>
    </div>
  );
}
/* `then`: what goes on playing when the list is over, such as a genre's best known songs after the ones that define it. */
export function PlayPair({ songs, ctx, list, then = [] }) {
  const all = then.length ? [...songs, ...then] : songs,
    on = P.listOn(all) && P.playing.value;
  return (
    <>
      <div class="pair">
        <button
          class="btn prime"
          disabled={!songs?.length || !P.count(songs).n}
          onClick={() => (P.listOn(all) ? P.toggle() : P.play(all, 0, ctx, true))}
        >
          <Icon n={on ? 'pause' : 'play'} />
          {on ? 'Pause' : 'Play'}
        </button>
        <button
          class="btn tint"
          disabled={!songs?.length || !P.count(songs).n}
          onClick={() => P.playShuffled(songs, ctx, then)}
        >
          <Icon n="shuffle" />
          Shuffle
        </button>
      </div>
      {songs?.length > 0 && <Heard songs={songs} list={list || { title: ctx.title, songs }} />}
    </>
  );
}
