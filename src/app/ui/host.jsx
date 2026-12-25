/* The host on the screen: the words while they are being said, the same words on a playlist's page before the song they belong to, the sheet
   to write them, and the sheet that says who writes them. */
import { useEffect, useRef, useState } from 'preact/hooks';
import * as H from '../core/host.js';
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
    </Sheet>
  );
}
