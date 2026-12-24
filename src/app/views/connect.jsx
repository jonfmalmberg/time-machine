/* An assistant of one's own: how it is connected, how it is started from here, and the page where it is let into the account. */
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../ui/icons.jsx';
import { Top, Sec, copy, Li, Seg, Spin, Sheet, openSheet, openMenu, useLoad, Switch } from '../ui/kit.jsx';
import { user, profile, signIn, sb, bearer } from '../core/account.js';
import { at } from '../core/router.js';
import { ASSISTANTS, TASK, assistant, helper, inApp, start } from '../core/assistant.js';
import { ago, toast } from '../core/store.js';
const TRY = [
  'Make a playlist for my dad. Born 1973 in Vancouver, worked in Antofagasta in Chile around 2000. Use the World Music Time Machine.',
  'What was playing in Lagos in 1977? Pick ten songs and make them a playlist I can listen to.',
  'Look at the playlist I sent back, read my comments and improve it.',
];
const Step = ({ n, children }) => (
  <div class="li" style="align-items:flex-start">
    <span class="stepn num">{n}</span>
    <span class="grow" style="padding-top:3px">
      {children}
    </span>
  </div>
);
const Out = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener" style="color:var(--accent)">
    {children}
  </a>
);
export function Connect() {
  const url = location.origin + '/mcp';
  return (
    <main class="page narrow">
      <Top backTo="/you" title="Your own assistant" />
      <p class="lead">
        Claude, or any assistant that takes connectors, can look things up in this library, make you a playlist, and
        change it after you have listened.
      </p>
      <div class="addr">
        <span class="grow">
          <small>Address</small>
          <b>{url}</b>
        </span>
        <button class="btn prime small" onClick={() => copy(url, 'Address copied')}>
          <Icon n="copy" />
          Copy
        </button>
      </div>
      <Sec title="Connect Claude">
        <div class="group">
          <Step n="1">
            Open <Out href="https://claude.ai/customize/connectors">Connectors</Out> in Claude, on the web or the
            desktop.
          </Step>
          <Step n="2">Add a custom connector. Name it Time Machine and paste the address.</Step>
          <Step n="3">In a chat, ask for a playlist.</Step>
          <Step n="4">
            The first playlist asks whether you want it in your account here. Sign in once, and every playlist made in a
            chat is in your list by itself.
          </Step>
        </div>
        <p class="gf">Once added it works in the phone app too. Without an account the link in the chat is enough.</p>
      </Sec>
      <Sec title="Start it from here">
        <div class="group">
          <Assistant />
        </div>
        <p class="gf">
          Choose who makes a playlist when you{' '}
          <a href="/new" style="color:var(--accent)">
            ask for one
          </a>
          . The list opens here at once and fills as your assistant works.
        </p>
      </Sec>
      <Sec title="In Claude Code">
        <div class="paste">
          <pre>claude mcp add --transport http time-machine {url}</pre>
          <button class="btn small" onClick={() => copy('claude mcp add --transport http time-machine ' + url)}>
            <Icon n="copy" />
            Copy
          </button>
        </div>
      </Sec>
      <Sec title="Things to ask">
        <div class="stack">
          {TRY.map(t => (
            <button key={t} class="card row" style="text-align:left;padding:15px 17px" onClick={() => copy(t)}>
              <span class="grow">{t}</span>
              <Icon n="copy" style="width:17px;height:17px;color:var(--fg-3);flex:none" />
            </button>
          ))}
        </div>
      </Sec>
      <Sec title="How it goes">
        <div class="group">
          <Li
            icon="search"
            tint="#3f72b5"
            title="It looks"
            sub="Charts and home-grown songs for any country and year"
          />
          <Li icon="playlists" tint="#f59a1b" title="It makes a playlist" sub="Private, until you share it" />
          <Li icon="check" tint="#2d9a55" title="You judge by ear" sub="Here or in the chat. Keep, take out, reorder" />
          <Li
            icon="undo"
            tint="#8d6bff"
            title="It reads your verdicts"
            sub="And replaces what did not fit, while you watch"
          />
        </div>
      </Sec>
    </main>
  );
}

/* The choice of assistant, for Settings and for the page above. */
export function Assistant() {
  const a = ASSISTANTS[assistant.value] || ASSISTANTS.claude;
  return (
    <>
      <Li
        icon="bolt"
        tint="#8d6bff"
        title="Your assistant"
        value={a.name}
        onClick={e =>
          openMenu(
            e.currentTarget,
            Object.entries(ASSISTANTS).map(([k, x]) => ({
              label: x.name,
              sub: x.web ? null : 'The message is copied instead',
              sel: assistant.value === k,
              on: () => {
                assistant.value = k;
              },
            })),
          )
        }
      />
      {a.app && !helper.value && (
        <div class="li" style="--ind:59px">
          <span class="ico" style={{ '--tint': '#3f72b5' }}>
            <Icon n="ext" />
          </span>
          <span class="grow">
            <span class="t" style="display:block">
              Open its app
            </span>
            <span class="cap" style="display:block">
              Off opens it in the browser
            </span>
          </span>
          <Switch
            label="Open its app"
            on={inApp.value}
            onChange={v => {
              inApp.value = v;
            }}
          />
        </div>
      )}
      {assistant.value === 'claude' && (
        <Li
          icon="play"
          tint="#3a9d6e"
          title="Start Claude without a chat"
          sub={
            helper.value ? 'A playlist you ask for or send back starts it' : 'It works by itself while you watch here'
          }
          value={helper.value ? 'On' : 'Off'}
          onClick={() => openSheet(({ close }) => <HelperSheet close={close} />)}
        />
      )}
    </>
  );
}
/* Setting up the task at Claude that is started from here. */
function HelperSheet({ close }) {
  const [u, setU] = useState(helper.value?.url || ''),
    [k, setK] = useState(''),
    [busy, setBusy] = useState(false),
    good = /trig_[A-Za-z0-9]{10,}/.test(u) && /^sk-ant-[\w-]{20,}$/.test(k.trim());
  return (
    <Sheet title="Start Claude without a chat" onClose={close}>
      {shut =>
        helper.value ? (
          <>
            <p class="sub" style="margin-bottom:16px">
              A playlist you ask Claude for, and one you send back, starts a run by itself. It counts towards your plan
              at Claude. The runs are listed under the task there, not among your chats.
            </p>
            <div class="stack">
              <a class="btn wide" href="https://claude.ai/code/routines" target="_blank" rel="noopener">
                <Icon n="ext" />
                See the runs at Claude
              </a>
              <button
                class="btn wide danger"
                onClick={() => {
                  helper.value = null;
                  shut();
                  toast('Turned off');
                }}
              >
                Turn it off on this device
              </button>
            </div>
          </>
        ) : (
          <>
            <p class="sub">
              Claude can keep a task ready that this site starts for you. It takes about two minutes, once, best on a
              computer. You need Claude Pro or higher, with the connector added.
            </p>
            <ol class="steps">
              <li>
                <span>
                  Open <Out href="https://claude.ai/code/routines">scheduled tasks</Out> at Claude and make a new one,
                  set up by hand.
                </span>
              </li>
              <li>
                <span>
                  Name it Time Machine and paste these instructions.
                  <button
                    class="btn small"
                    style="display:flex;margin-top:8px"
                    onClick={() => copy(TASK, 'Instructions copied')}
                  >
                    <Icon n="copy" />
                    Copy the instructions
                  </button>
                </span>
              </li>
              <li>As the trigger choose API. If it wants a repository, any of yours will do; it is not used.</li>
              <li>Among the connectors leave only this site.</li>
              <li>Create it, and copy the address and the token it shows into these two fields.</li>
            </ol>
            <form
              class="stack"
              autocomplete="off"
              onSubmit={async e => {
                e.preventDefault();
                if (!good || busy) return;
                setBusy(true);
                const h = { url: /trig_[A-Za-z0-9]+/.exec(u)[0], token: k.trim() };
                try {
                  await start('This is only a test of the connection. Do nothing and say that it works.', h);
                  helper.value = h;
                  assistant.value = 'claude';
                  shut();
                  toast('It works. Claude starts by itself now');
                } catch (x) {
                  toast(x.message);
                }
                setBusy(false);
              }}
            >
              <label class="field">
                <input
                  placeholder="Address, with trig_ in it"
                  aria-label="Address of the task"
                  value={u}
                  autocapitalize="off"
                  spellcheck={false}
                  onInput={e => setU(e.currentTarget.value)}
                />
              </label>
              <label class="field">
                <input
                  type="password"
                  placeholder="Token, sk-ant-…"
                  aria-label="Token of the task"
                  value={k}
                  autocomplete="off"
                  onInput={e => setK(e.currentTarget.value)}
                />
              </label>
              <button class="btn prime wide" disabled={!good || busy}>
                {busy ? <Spin /> : null}Try it and turn it on
              </button>
            </form>
            <p class="gf">
              Both stay on this device. The token can start this one task and nothing else, and you can delete it at
              Claude at any time.
            </p>
          </>
        )
      }
    </Sheet>
  );
}

/* The assistants that may reach the account, in Settings. */
export function Connections() {
  const [n, set] = useState(0),
    { d } = useLoad(
      () =>
        user.value ? sb.select('connections', 'select=id,name,made_at,used_at&live=eq.true&order=made_at.desc') : [],
      [user.value?.id, n],
    );
  if (!d?.length) return null;
  return d.map(c => (
    <Li
      key={c.id}
      icon="link"
      tint="#3a9d6e"
      title={c.name}
      sub={`Puts playlists into your account. Last used ${ago(+new Date(c.used_at || c.made_at))}`}
      chev
      onClick={() =>
        openSheet(({ close }) => (
          <Sheet title={c.name} onClose={close}>
            {shut => (
              <>
                <p class="sub" style="margin-bottom:18px">
                  It finds your playlists here, opens them, and adds the ones it makes. It does not see what you have
                  heard or loved.
                </p>
                <button
                  class="btn wide danger"
                  onClick={async () => {
                    try {
                      await sb.remove('connections', 'id=eq.' + c.id);
                      shut();
                      set(n + 1);
                      toast('Ended');
                    } catch (e) {
                      toast(e.message);
                    }
                  }}
                >
                  End the connection
                </button>
              </>
            )}
          </Sheet>
        ))
      }
    />
  ));
}

/* ---- /authorize: an assistant asks to be let in ---- */
export function Allow() {
  const q = at.value.q,
    [who, setWho] = useState(null),
    [bad, setBad] = useState(''),
    [busy, setBusy] = useState('');
  useEffect(() => {
    fetch('/api/authorize?' + new URLSearchParams(q))
      .then(async r => {
        const j = await r.json();
        r.ok ? setWho(j) : setBad(j.error);
      })
      .catch(() => setBad('The site does not answer. Try again.'));
  }, []);
  const yes = async () => {
    setBusy('yes');
    try {
      const t = await bearer();
      if (!t) return signIn();
      const r = await fetch('/api/authorize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
          body: JSON.stringify(q),
        }),
        j = await r.json();
      if (!r.ok) throw new Error(j.error);
      location.href = j.to;
      setBusy('done');
    } catch (e) {
      toast(e.message);
      setBusy('');
    }
  };
  const no = () => {
    const u = new URL(q.redirect_uri);
    u.searchParams.set('error', 'access_denied');
    if (q.state) u.searchParams.set('state', q.state);
    u.searchParams.set('iss', location.origin);
    location.href = u.href;
  };
  if (bad)
    return (
      <main class="page narrow allow">
        <Icon n="lock" class="pic" />
        <h1 class="h1">This cannot be opened</h1>
        <p class="lead">{bad} Go back to your assistant and connect again.</p>
      </main>
    );
  if (!who)
    return (
      <main class="page narrow allow">
        <Spin />
      </main>
    );
  return (
    <main class="page narrow allow">
      <span class="pic">
        <Icon n="link" />
      </span>
      <h1 class="h1">Let {who.name} into your account?</h1>
      <p class="sub">
        {who.host ? (
          <>
            It asks from <b>{who.host}</b>
            {who.here ? ', on this computer' : ''}.
          </>
        ) : (
          <>
            It runs <b>on this computer</b>. Go on only if you have just started this yourself.
          </>
        )}
      </p>
      <div class="group" style="margin:22px 0 10px;text-align:left">
        <Li
          icon="playlists"
          tint="#f59a1b"
          title="It adds the playlists it makes"
          sub="They are in your list by themselves"
        />
        <Li
          icon="search"
          tint="#3f72b5"
          title="It finds and opens your playlists"
          sub="By title, and changes them when you ask"
        />
        <Li
          icon="eye"
          tint="#8e8e93"
          title="It sees nothing else"
          sub="Not what you have heard or loved, nor your e-mail"
        />
      </div>
      {user.value ? (
        <>
          <button class="btn prime wide" disabled={!!busy} onClick={yes}>
            {busy ? <Spin /> : null}
            {busy === 'done' ? 'Going back' : 'Allow'}
          </button>
          <p class="gf" style="text-align:center">
            Signed in{profile.value?.handle ? ` as ${profile.value.handle}` : ''}. You can end this in Settings.
          </p>
        </>
      ) : (
        <>
          <button class="btn prime wide" onClick={signIn}>
            <Icon n="logo_google" />
            Sign in to go on
          </button>
          <p class="gf" style="text-align:center">
            You come back here afterwards.
          </p>
        </>
      )}
      <button class="btn plain wide" disabled={!!busy} onClick={no}>
        Not now
      </button>
    </main>
  );
}
