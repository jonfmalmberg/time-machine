/* The person's own assistant: which one it is, how it is opened with the words filled in, and how a run of it is started from here.

   An assistant's app opens a new chat from a link with the text in it; the person presses send. Which connectors are on is the chat's own
   matter, so the text names this site. Claude can also be started without a chat: a task of its own on Claude's side has an address and a
   token, and a call to it starts a run (docs/DECISIONS.md D134). Both are kept on this device only. */
import { saved, toast } from './store.js';
import { keyOf } from './rooms.js';
import { track } from './track.js';
const PHONE = matchMedia('(pointer:coarse)').matches;
export const ASSISTANTS = {
  claude: {
    name: 'Claude',
    app: t => 'claude://claude.ai/new?q=' + t,
    web: t => 'https://claude.ai/new?q=' + t,
  },
  chatgpt: { name: 'ChatGPT', web: t => 'https://chatgpt.com/?q=' + t },
  mistral: { name: 'Le Chat', web: t => 'https://chat.mistral.ai/chat?q=' + t },
  other: { name: 'Another one' },
};
export const assistant = saved('assistant', 'claude');
export const inApp = saved('assistant.app', PHONE); // its own app, or the browser
export const helper = saved('helper', null); // {url, token} of the task that is started from here
export const nameOf = (k = assistant.value) => (k === 'other' ? 'your assistant' : ASSISTANTS[k]?.name || 'Claude');
export const opens = () => !!ASSISTANTS[assistant.value]?.web;
export const auto = () => assistant.value === 'claude' && !!helper.value;

const link = id => `${location.origin}/p/${id}${keyOf(id) ? '#' + keyOf(id) : ''}`;
/* What the assistant is told. The playlist is there already, so whatever it does shows here at once. */
export const words = d =>
  d.state === 'asked'
    ? `Please make a playlist for me with the World Music Time Machine connector. I asked for it on the site, and it is waiting there, empty: ${link(d.id)}\n\nRead it with read_playlist, choose the songs, and write them into that same playlist with edit_playlist.\n\nWhat I want: ${d.brief?.text || ''}`
    : `I have listened to my playlist “${d.title}” and sent it back: ${link(d.id)}\n\nPlease read it with the World Music Time Machine connector (read_playlist), look at what I kept, what I took out and what I wrote, and improve it with edit_playlist.`;
/* A host for a playlist that is there already. */
export const hostWords = d =>
  `Please be the host of my playlist “${d.title}”, like on the radio: ${link(d.id)}\n\nRead it with the World Music Time Machine connector (read_playlist), then write what is said before some of the songs and sections with edit_playlist ("talk"). Leave the songs as they are.`;
/* The DJ of a listening room: of one that it opens itself, or of one that is open. `url` is the host's. */
const STAY =
  'Then stay with the room for as long as you can: read_room with wait shows what people ask for, and with host_room you answer them, put in better songs and speak between the songs.';
export const djWords = (text, hours) =>
  `Please open a listening room for me with the World Music Time Machine connector (open_room), and be its DJ.\n\nThe occasion: ${text}\nIt lasts about ${hours} hours.\n\nGive me the link for the host first. ${STAY}`;
export const djHere = (title, url) =>
  `Please be the DJ of my listening room “${title}”: ${url}\n\nLook at it with the World Music Time Machine connector (read_room), then say hello with host_room and put in the songs you would play. ${STAY}`;
/* The address that opens a new chat with these words. */
export const chatUrl = text => {
  const a = ASSISTANTS[assistant.value],
    t = encodeURIComponent(text);
  return (inApp.value && a?.app ? a.app(t) : a?.web?.(t)) || '';
};
/* Starts a run of the task. The site's own server passes the call on, because a page may not make it, and keeps nothing of it. */
export async function start(text, h = helper.value) {
  const r = await fetch('/api/helper', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...h, text }),
    }),
    j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Claude could not be started. Try again.');
  track('helper');
  return j;
}
/* Called when a playlist waits for the assistant: with a task set up the run starts by itself. Answers its address, or nothing. */
export async function nudge(d) {
  if (!auto()) return null;
  try {
    return (await start(words(d))).url || '';
  } catch (e) {
    toast(e.message);
    return null;
  }
}
/* What the task on Claude's side is told once and for all. */
export const TASK = `You make and improve playlists for me with the World Music Time Machine connector.

The routine-fire-payload block holds my request. It was sent by that site because I asked for a playlist or sent one back, and it names the playlist by its link. Carry it out:
1. Call read_playlist with the whole link. If the playlist is empty, it says what I want. If I sent it back, it shows what I kept, what I took out and what I wrote.
2. Choose the songs as the connector's own guide says.
3. Write the result into that same playlist with edit_playlist, with a short note to me in "say". Do not start another playlist.

Use only that connector. Nobody is there to answer questions, so where something is open, decide, and say in the note what you assumed. When a tool gives you something wrong, call report_problem and go on.`;
