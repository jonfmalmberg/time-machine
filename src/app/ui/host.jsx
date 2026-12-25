/* The host on the screen: the words while they are being said, the same words on a playlist's page before the song they belong to, the sheet
   to write them, and the sheet that says who writes them and whose voice it is. */
import { useEffect, useRef, useState } from 'preact/hooks';
import * as H from '../core/host.js';
import * as P from '../core/player.js';
import { wordsIn } from '../core/rooms.js';
import { chatUrl, hostWords, nameOf, opens } from '../core/assistant.js';
import { toast } from '../core/store.js';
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
        The host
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
/* Whether the listener wants to hear the host that a playlist has. What is said first is fetched right away, so that it can begin at once. */
export function HostSwitch({ d }) {
  const s = d.songs.find(s => !(d.marks[s.id]?.v < 0)),
    has = spoken(d);
  useEffect(() => {
    if (has && s && H.voice.value === 'site') for (const w of wordsIn(() => d)(s)) w.sound().catch(() => {});
  }, [has, s?.talk]);
  if (!has) return null;
  return (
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
}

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

const SAMPLE = 'This is how I sound. I say a few words before a song, and then the music goes on.';
/* Who writes what is said, and the voice. */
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
  /* One sentence in that voice: from this playlist where it has some, so that the names in it can be heard too. */
  const hear = async v => {
    P.pause();
    H.voice.value = v;
    const s = d.songs.find(s => s.talk),
      [w] = (s && v === 'site' && wordsIn(() => L.doc.value)({ id: s.id })) || [];
    if (v === 'site' && !w) return;
    setBusy(v);
    await H.say([w || { text: s?.talk || SAMPLE }]);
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
      {on && (
        <>
          <div class="gh">Voice</div>
          <div class="group">
            {[
              ['site', 'This site’s voice', 'The same for everyone who listens'],
              ['device', 'This device’s voice', 'Works without waiting'],
            ].map(([k, t, s]) => (
              <Li
                key={k}
                icon={k === 'site' ? 'sound' : 'phone'}
                tint={k === 'site' ? '#7a5cc0' : '#4d8a63'}
                title={t}
                sub={s}
                onClick={() => (busy === k ? H.hush() : hear(k))}
                chev={false}
              >
                {busy === k ? <Icon n="stop" class="chosen" /> : H.voice.value === k && tick(k)}
              </Li>
            ))}
          </div>
          <p class="gf">
            Tap one to hear it. When this site’s voice has nothing left for the day, this device’s voice takes over.
          </p>
        </>
      )}
    </Sheet>
  );
}
