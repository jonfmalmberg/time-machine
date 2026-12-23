/* How to connect an agent of your own. */
import { Icon } from '../ui/icons.jsx';
import { Top, Sec, copy, Li } from '../ui/kit.jsx';
const TRY = [
  'Make a playlist for my dad. Born 1973 in Vancouver, worked in Antofagasta in Chile around 2000. Use the World Music Time Machine.',
  'What was playing in Lagos in 1977? Pick ten songs and make them a playlist I can listen to.',
  'Look at the playlist I sent back, read my comments and improve it.',
];
export function Connect() {
  const url = location.origin + '/mcp',
    Step = ({ n, children }) => (
      <div class="li" style="align-items:flex-start">
        <span class="stepn num">{n}</span>
        <span class="grow" style="padding-top:3px">
          {children}
        </span>
      </div>
    );
  return (
    <main class="page narrow">
      <Top backTo="/you" title="Connect your own agent" />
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
      <Sec title="In Claude">
        <div class="group">
          <Step n="1">Open Settings, then Connectors.</Step>
          <Step n="2">
            Choose to add a custom connector. Name it Time Machine and paste the address. There is nothing to sign in
            to.
          </Step>
          <Step n="3">In a chat, turn the connector on and ask for a playlist.</Step>
        </div>
        <p class="gf">Once added on the web or desktop it works in the phone app too.</p>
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
          <Li icon="playlists" tint="#f59a1b" title="It makes a playlist" sub="You get a link that opens here" />
          <Li icon="check" tint="#2d9a55" title="You judge by ear" sub="Keep or take out each song, and say why" />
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
