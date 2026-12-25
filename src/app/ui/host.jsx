/* The host on the screen: the words while they are being said, the same words on a playlist's page before the song they belong to, the sheet
   to write them, and the sheet that says who writes them. */
import { useEffect, useRef, useState } from 'preact/hooks';
import * as H from '../core/host.js';
import * as V from '../core/voice.js';
import * as P from '../core/player.js';
import { chatUrl, hostWords, nameOf, opens } from '../core/assistant.js';
import { Icon } from './icons.jsx';
import { Li, Sheet, Spin, Switch, openSheet } from './kit.jsx';

/* On the now-playing screen, in front of the picture, which has stepped back. More than fits rolls by as it is said. */
export function Saying() {
  const t = H.talk.value?.text,
    r = useRef();
  useEffect(() => {
    if (!t) return;
    const from = Date.now(),
      i = setInterval(() => {
        const e = r.current,
          more = e ? e.scrollHeight - e.clientHeight : 0,
          far =
            H.V.duration > 1 && !H.V.paused ? H.V.currentTime / H.V.duration : (Date.now() - from) / (t.length * 66);
        if (more > 4) e.scrollTo({ top: more * Math.max(0, Math.min(1, far * 1.3 - 0.2)), behavior: 'smooth' });
      }, 900);
    return () => clearInterval(i);
  }, [t]);
  if (!t) return null;
  return (
    <div ref={r} class={'saying' + (t.length > 420 ? ' long' : t.length > 200 ? ' mid' : '')}>
      <small>
        <Icon n="host" />
        {P.teller.value}
      </small>
      <p>{t}</p>
    </div>
  );
}

/* What is said before a song or a section. Who may work on the playlist changes it with a tap, everybody else sees all of it. */
export function Said({ o, L, name }) {
  const [all, set] = useState(false);
  if (!o?.talk || !H.hosting.value) return null;
  return (
    <button
      class={'said' + (all ? ' all' : '')}
      aria-label={L ? `Change what the host says: ${o.talk}` : `The host: ${o.talk}`}
      onClick={() => (L ? sayBefore(L, o, name) : set(!all))}
    >
      <Icon n="host" />
      <span>{o.talk}</span>
    </button>
  );
}
export const spoken = d => d.songs.some(s => s.talk) || d.chapters.some(c => c.talk);
/* Whether the listener wants to hear the host that a playlist has. */
export const HostSwitch = ({ d }) =>
  spoken(d) && (
    <label class="hosted">
      <Icon n="host" />
      <span>A host speaks between the songs</span>
      <Switch
        label="A host speaks between the songs"
        on={H.hosting.value}
        onChange={v => {
          H.hosting.value = v;
          if (!v) H.hush();
        }}
      />
    </label>
  );

const MOST = 600;
export const sayBefore = (L, o, name) => openSheet(({ close }) => <SaySheet L={L} o={o} name={name} close={close} />);
function SaySheet({ L, o, name, close }) {
  const [t, set] = useState(o.talk || '');
  const save = async (text, shut) => {
    await L.edit({ talk: [{ id: o.id, text }] });
    if (text) H.hosting.value = true;
    shut();
  };
  return (
    <Sheet title={`Before “${name}”`} onClose={close}>
      {shut => (
        <>
          <textarea
            class="ta"
            rows={6}
            value={t}
            maxLength={MOST}
            placeholder="We danced to this one in the kitchen the night you were born."
            onInput={e => set(e.currentTarget.value)}
            aria-label="What the host says"
            autofocus
          />
          <p class="cap" style="margin:8px 2px 16px">
            {t.length > MOST - 100
              ? `${MOST - t.length} letters left.`
              : 'Said aloud before the song begins. Two or three sentences are a good length.'}
          </p>
          <button class="btn prime wide" disabled={!t.trim()} onClick={() => save(t.trim(), shut)}>
            Save
          </button>
          {o.talk && (
            <button class="btn wide" style="margin-top:10px" onClick={() => save('', shut)}>
              Say nothing here
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}

/* Who writes what is said. */
export const hostSheet = (d, L) => openSheet(({ close }) => <HostSheet id={d.id} L={L} close={close} />);
function HostSheet({ L, close }) {
  const d = L.doc.value,
    on = spoken(d),
    [busy, setBusy] = useState(''),
    who = nameOf();
  const set = async off => {
    setBusy(off ? 'off' : 'house');
    const r = await L.host(off);
    if (r && !off) H.hosting.value = true;
    setBusy('');
  };
  const tick = k => (busy === k ? <Spin /> : <Icon n="check" class="chosen" />);
  return (
    <Sheet title="A host between the songs" onClose={close}>
      <p class="sub" style="margin:-4px 0 14px">
        Says a few words before some of the songs, like on the radio.
      </p>
      <div class="group">
        <Li
          icon="host"
          tint="#c8502f"
          title="This site’s host"
          sub="The song, the year and where the music comes from, out of the library"
          onClick={() => set(false)}
          chev={false}
        >
          {(busy === 'house' || (on && d.host === 'house')) && tick('house')}
        </Li>
        {d.may > 2 && opens() && (
          <Li
            icon="bolt"
            tint="#3f72b5"
            title={`Ask ${who} to write it`}
            sub="A story of its own, as free as you like"
            href={chatUrl(hostWords(d))}
            out={/^https/.test(chatUrl(hostWords(d)))}
          />
        )}
        {on && (
          <Li icon="x" tint="#8a8178" title="Nobody" sub="Only the songs" onClick={() => set(true)} chev={false}>
            {busy === 'off' && tick('off')}
          </Li>
        )}
      </div>
      <p class="gf">Write or change the words before any song yourself, in its menu.</p>
      {on && <VoicePick d={d} />}
    </Sheet>
  );
}

export const voiceSheet = () =>
  openSheet(({ close }) => (
    <Sheet title="The host’s voice" onClose={close}>
      <p class="sub" style="margin:-4px 0 0">
        Whoever speaks between the songs, in a playlist or in a room.
      </p>
      <VoicePick />
    </Sheet>
  ));
/* Whose voice it is. The natural ones are made on this device, which needs their files once. `d`: the playlist whose words are recorded in it. */
const SAMPLE =
  'Good evening. This is how I sound between the songs. From Stockholm, 1977: Thank You for the Music, by ABBA.';
export function VoicePick({ d }) {
  const v = V.mine(),
    st = V.state.value,
    here = st === 'ready' || V.kept(),
    [plays, set] = useState(null),
    W = d ? [...d.chapters, ...d.songs].filter(o => o.talk) : [],
    done = W.filter(o => o.rec === v).length;
  useEffect(() => H.hush, []);
  const hear = k => {
    if (plays === k) return H.hush();
    P.pause();
    V.who.value = k;
    set(k);
    H.say([
      { text: SAMPLE, sound: k ? () => fetch(V.sample(k)).then(r => (r.ok ? r.blob() : Promise.reject())) : null },
    ]).then(() => set(p => (p === k ? null : p)));
  };
  if (!V.VOICES.length) return null;
  return (
    <>
      <div class="gh">Voice</div>
      <div class="group">
        {[['', 'This device', 'Its own voice, there at once'], ...V.VOICES].map(([k, t, s]) => (
          <Li
            key={k}
            icon={k ? 'host' : 'phone'}
            tint={k ? '#7a5cc0' : '#4d8a63'}
            title={t}
            sub={s}
            onClick={() => hear(k)}
            chev={false}
          >
            {plays === k ? <Icon n="stop" class="chosen" /> : v === k && <Icon n="check" class="chosen" />}
          </Li>
        ))}
      </div>
      {v && !here && (
        <button class="btn prime wide load" disabled={st === 'coming'} onClick={V.open}>
          {st === 'coming' && <i style={{ '--p': V.got.value }} />}
          <span>
            {st === 'coming'
              ? `Getting it: ${Math.round(V.got.value * 100)}%`
              : st === 'failed'
                ? 'Try again'
                : `Get this voice, ${V.SIZE} MB once`}
          </span>
        </button>
      )}
      <p class="gf">
        {st === 'failed'
          ? 'It did not work on this device. Until it does, its own voice speaks.'
          : !v
            ? 'Tap a voice to hear it. The last four sound natural.'
            : !here
              ? 'A natural voice is made on your own device, without any cost. Until its files are here, the device’s own voice speaks.'
              : W.length > done
                ? `The words are being recorded: ${done} of ${W.length}. You can go on listening.`
                : W.length
                  ? 'All words are recorded. Whoever you share the playlist with hears this voice too.'
                  : 'It is here and ready.'}
      </p>
    </>
  );
}
