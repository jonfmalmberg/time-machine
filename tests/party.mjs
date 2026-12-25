/* A listening room, from outside: people come in over the live connection, ask, vote and play. Needs the site running (tests/run.py starts
      it).   node tests/party.mjs [address] [model]        default http://localhost:8787
   `model` says that the site was started with the stand-in for the model (tests/stand/model.py). */
const B = (process.argv[2] || 'http://localhost:8787').replace(/\/$/, ''),
  MODEL = !!process.argv[3];
let n = 0,
  bad = 0;
const ok = (what, yes, got = '') => {
    n++;
    if (!yes) {
      bad++;
      console.log('FAIL', what, '|', JSON.stringify(got)?.slice(0, 400));
    }
  },
  wait = ms => new Promise(r => setTimeout(r, ms)),
  until = async (f, ms = 9000) => {
    for (const t = Date.now(); Date.now() - t < ms; await wait(25)) if (f()) return true;
    return false;
  },
  api = async (path, body) => {
    const r = await fetch(B + path, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) });
    return [r.status, await r.json().catch(() => null)];
  },
  /* One address may open twelve rooms or playlists a minute, and the checks before this one have opened some. */
  open = async body => {
    for (let i = 0; ; i++) {
      const [status, r] = await api('/api/party', body);
      if (status !== 429 || i > 12) return r;
      await wait(5000);
    }
  };
const all = [];
class One {
  constructor(room, name, more = {}) {
    this.name = name;
    this.k = (name + 'AAAAAAAAAAAAAAAA').slice(0, 16);
    this.heard = [];
    this.room = room;
    this.more = more;
    this.knock(5);
    all.push(this);
  }
  /* The page tries again when a connection does not come about, and so does this. */
  knock(tries) {
    const w = (this.ws = new WebSocket(B.replace(/^http/, 'ws') + `/api/party/${this.room.id}/live`));
    w.onopen = () => this.send({ t: 'hello', k: this.k, name: this.name, ...this.more });
    w.onerror = () => tries && !this.in && setTimeout(() => this.knock(tries - 1), 200);
    w.onmessage = e => {
      const m = JSON.parse(e.data);
      this.heard.push(e.data);
      if (m.t === 'gone' || m.t === 'out') this.shut = m.t;
      if (m.t === 'time') this.time = m;
      Object.assign(this, { ...m, t: undefined });
      if (m.t === 'all') this.in = true;
    };
  }
  send(m) {
    this.ws.send(JSON.stringify(m));
  }
  /* what became of a line typed to the DJ */
  async ask(text, ref = {}) {
    const had = new Set((this.asks || []).map(a => a.i));
    this.send({ t: 'ask', text, ...ref });
    let a;
    await until(
      () => (a = this.asks?.find(a => !had.has(a.i) && a.who === this.me.i && a.text === text)) && a.note !== '…',
    );
    return a || {};
  }
  of(id) {
    return this.asks.find(a => a.i === id);
  }
}
const come = async (room, name, more) => {
  const p = new One(room, name, more);
  await until(() => p.in || p.shut);
  return p;
};

/* ---- opened ---- */
const R = await open({
  text: "Family evening at my mother's. From 8 to 80 years old. Dinner first, later we dance.",
  minutes: 180,
});
ok('a room is opened', /^\w{12}$/.test(R?.id) && /^\w{16}$/.test(R?.key), R);
const jon = await come(R, 'Jon', { key: R.key });
ok('its host is told so', jon.me?.host === 1 && jon.me.about?.startsWith('Family evening'), jon.me);
ok('the evening gets planned', await until(() => jon.head?.state === 'open', 20000), jon.head);
ok('it is called by its first words', jon.head.title === "Family evening at my mother's", jon.head.title);
ok(
  'dinner comes before the dancing',
  jon.head.arc.length === 2 && jon.head.arc[0].e[1] < jon.head.arc[1].e[0],
  jon.head.arc,
);
ok('eight songs are coming', jon.next?.length === 8, jon.next?.length);
ok(
  'all of them can be played whole',
  jon.next.every(x => x.s[12] & 12),
);
ok('eight different artists', new Set(jon.next.map(x => x.s[2])).size === 8);
ok('nothing is on before a device plays', jon.now === null);
ok(
  'the DJ has said how it understood the evening',
  jon.asks.some(a => a.say?.length > 20),
  jon.asks,
);

/* ---- who comes in ---- */
const shy = await come(R, '');
ok('without a name one sees what is on, and is nobody yet', shy.head?.title && !shy.me && jon.people.length === 1, [
  shy.me,
  jon.people,
]);
shy.send({ t: 'ask', text: 'Dancing Queen' });
await wait(200);
ok('and cannot ask', !jon.asks.some(a => a.text));
const mia = await come(R, 'Mia'),
  opa = await come(R, 'Opa'),
  lena = await come(R, 'Lena');
ok('guests are no hosts', !mia.me.host && !mia.me.about, mia.me);
ok(
  'everybody sees who is here',
  (await until(() => jon.people.length === 4)) && jon.people.find(p => p.host)?.n === 'Jon',
  jon.people,
);
const strange = await come(R, 'Eve', { key: 'x'.repeat(16) });
ok('a wrong key makes nobody a host', !strange.me.host);
strange.ws.close();

/* ---- asking ---- */
const queen = await mia.ask('something by Frank Sinatra');
ok('an artist: a song of his gets a place', /Sinatra/.test(queen.s?.[2]) && /Next|Comes/.test(queen.note), queen);
ok('the wish counts as a vote for it', queen.up === 1 && mia.me.v[queen.i] === 1, queen);
const it = jon.next.find(x => x.by === queen.i);
ok('the list says who asked', it?.who === 'Mia' && it.n?.yes === 1, it);
const dance = await mia.ask('Dancing Queen');
ok('a song for dancing waits for the dancing', /Kept for/.test(dance.note), dance);
const hotel = await opa.ask('hotel california eagles');
ok('a song by its name and its band', hotel.s?.[1] === 'Hotel California', hotel);
const again = await lena.ask('Hotel California by the Eagles');
ok(
  'asked for twice, it is one song with two voices',
  jon.next.filter(x => x.s[1] === 'Hotel California').length === 1 &&
    jon.next.find(x => x.s[1] === 'Hotel California').n.yes === 2,
  again,
);
const talk = await opa.ask('what a lovely evening');
ok('talk is talk', talk.chat === 1, talk);
const none = await opa.ask('Zzyzx Qwerty by Nobody');
ok('what the library lacks is said to be missing', /Not in the library/.test(none.note) || none.s, none);
const [hit] = (await api('/api/find?q=' + encodeURIComponent('stand by me ben e king')))[1].songs;
const picked = await lena.ask('Stand by Me by Ben E. King', { song: hit[0] });
ok('a song chosen while typing is that very song', picked.s?.[0] === hit[0] || /Kept|Waits/.test(picked.note), picked);
const before = jon.next.map(x => x.s[0]).join();
const calm = await opa.ask('less loud please');
ok('calmer is no style', /Calmer/.test(calm.note), calm);
const less = await opa.ask('no more chanson');
ok('they have heard enough of something', /Less of that/.test(less.note), less);
ok('and the DJ takes his own ones of it back', !jon.next.slice(1).some(x => !x.by && x.s[5]?.[0] === 'chanson'), [
  before,
  jon.next.map(x => x.s[5]?.[0]),
]);

/* ---- voting ---- */
const first = jon.next[0].q,
  low = jon.next.at(-1),
  was = jon.next.length - 1;
for (const p of [mia, opa, lena]) p.send({ t: 'vote', q: low.q, v: 2 });
await until(() => jon.next.find(x => x.q === low.q)?.n?.love === 3);
ok('love moves a song up', jon.next.findIndex(x => x.q === low.q) < was, [was, jon.next.findIndex(x => x.q === low.q)]);
ok('the very next song stands', jon.next[0].q === first);
const poor = jon.next.findLast(x => !x.by && x.q !== low.q);
mia.send({ t: 'vote', q: poor.q, v: -1 });
await until(() => jon.next.find(x => x.q === poor.q)?.n?.no === 1);
ok(
  'one no is not enough',
  jon.next.some(x => x.q === poor.q),
);
opa.send({ t: 'vote', q: poor.q, v: -2 });
ok('half the room is', await until(() => !jon.next.some(x => x.q === poor.q)));
ok('and it is said', await until(() => jon.asks.some(a => a.quiet && a.say.includes(poor.s[1]))));
ok('the list is full again', jon.next.length === 8);
ok(
  'nobody is told how another voted',
  !('v' in (lena.next[0] || {})) && lena.me.v[low.q] === 2 && !(low.q in jon.me.v),
  jon.me.v,
);
opa.send({ t: 'up', id: queen.i, v: 1 });
ok('a request is voted on as well', await until(() => jon.of(queen.i)?.up === 2));
opa.send({ t: 'up', id: queen.i, v: 0 });
ok('and the vote taken back', await until(() => jon.of(queen.i)?.up === 1));

/* ---- playing ---- */
jon.send({ t: 'plays', on: true });
ok('the first device that plays starts the music', (await until(() => jon.now?.at)) && jon.now.q === first, jon.now);
ok('and everybody sees which one it is', mia.people.find(p => p.plays)?.n === 'Jon', mia.people);
ok(
  'it starts in a moment, by the clock of the room',
  jon.now.at - jon.clock > 500 && jon.now.at - jon.clock < 4000,
  jon.now.at - jon.clock,
);
jon.send({ t: 'time', a: 7 });
ok(
  'the room tells its time',
  (await until(() => jon.time)) && jon.time.a === 7 && Math.abs(jon.time.b - Date.now()) < 5000,
  jon.time,
);
jon.send({ t: 'len', q: jon.now.q, sec: 200 });
ok('the device says how long the song is', await until(() => mia.now?.dur === 200), mia.now);
mia.send({ t: 'len', q: mia.now.q, sec: 30 });
mia.send({ t: 'skip' });
mia.send({ t: 'pause', on: true });
await wait(300);
ok('a guest who only votes changes none of it', jon.now.q === first && jon.now.dur === 200 && jon.now.at > 0, jon.now);
jon.send({ t: 'pause', on: true });
ok('the host pauses for everybody', (await until(() => mia.now?.held)) && mia.now.at === 0, mia.now);
jon.send({ t: 'pause', on: false });
ok('and goes on', await until(() => mia.now?.at > 0 && !mia.now.held));
const second = jon.next[0].q;
jon.send({ t: 'skip' });
ok('the next song comes', (await until(() => jon.now?.q === second)) && jon.next.length === 8, jon.now);
const third = jon.next[0].q;
jon.send({ t: 'none', q: second });
ok('one that no device can play is passed over', await until(() => jon.now?.q === third));
const drop = jon.next[3];
mia.send({ t: 'drop', q: drop.q });
await wait(200);
ok(
  'a guest takes nothing off the list',
  jon.next.some(x => x.q === drop.q),
);
jon.send({ t: 'drop', q: drop.q });
ok('the host does', await until(() => !jon.next.some(x => x.q === drop.q)));
jon.send({ t: 'longer', by: 60 });
ok('an hour longer', (await until(() => mia.head?.minutes === 240)) && mia.head.arc.at(-1).to === 240, mia.head);
jon.send({ t: 'title', title: 'At grandmother’s' });
ok('another name', await until(() => mia.head.title === 'At grandmother’s'));
jon.send({ t: 'plays', on: false });
ok('when nobody plays the clock stops', await until(() => mia.now?.at === 0), mia.now);
jon.send({ t: 'plays', on: true });
await until(() => mia.now?.at > 0);

/* ---- what stays ---- */
mia.send({ t: 'past' });
ok('what was played', (await until(() => mia.past)) && mia.past.length >= 2, mia.past?.length);
const [s, k] = await api(`/api/party/${R.id}/keep`, {});
ok(
  'the evening is kept as a playlist of one’s own',
  s === 200 && /^\w{16}$/.test(k.key) && k.doc.songs.length >= 2 && k.doc.title === 'At grandmother’s',
  k,
);
ok('without the one that would not play', !k.doc.songs.some(x => x.id === jon.past?.find(p => p.q === second)?.s[0]));
const page = await (await fetch(B + '/room/' + R.id)).text();
ok('a shared link says what it leads to', /At grandmother’s/.test(page) && /ask the DJ/i.test(page));

/* ---- shown out ---- */
jon.send({ t: 'out', p: lena.me.i });
ok('the host shows somebody out', await until(() => lena.shut === 'out'));
ok('and their wishes go with them', await until(() => !jon.asks.some(a => a.name === 'Lena')));
const back = await come(R, 'Lena');
ok('who does not come back in', back.shut === 'out');
/* ---- the end ---- */
const secrets = [R.key, ...all.filter(p => p !== mia).map(p => p.k)];
ok('nobody was ever told the key or the secret of another', !mia.heard.some(t => secrets.some(x => t.includes(x))));
mia.send({ t: 'end' });
await wait(200);
ok('a guest cannot end it', jon.head.state === 'open');
jon.send({ t: 'end' });
ok(
  'the host can',
  (await until(() => mia.head?.state === 'over')) && mia.now === null && mia.next.length === 0,
  mia.head,
);
ok('after that nobody asks for more', !(await Promise.race([mia.ask('jazz'), wait(500)]))?.note);

/* ---- one that begins with a playlist ---- */
const L = k.doc.songs.map(x => x.id),
  Q = await open({ from: { title: 'Begin here', songs: L } }),
  one = await come(Q, 'Jon', { key: Q.key });
await until(() => one.head?.state === 'open', 20000);
ok(
  'a room begins with a playlist, in its order',
  one.head.title === 'Begin here' &&
    one.next
      .slice(0, L.length)
      .map(x => x.s[0])
      .join() === L.join(),
  one.next?.map(x => x.s[1]),
);
ok('and goes on with more like it', one.next.length === 8);
/* ---- a DJ who speaks ---- */
ok('without being asked the DJ keeps quiet', !one.head.voice && !one.next[0].say);
const T = await open({ text: 'Dinner with friends, then dancing', minutes: 90, voice: true }),
  dj = await come(T, 'Jon', { key: T.key }),
  ida = await come(T, 'Ida');
ok('the opening words are ready before anything plays', await until(() => dj.next?.[0]?.say, 25000), dj.next?.[0]);
dj.send({ t: 'said', q: dj.next[0].q, sec: 4.5 });
await wait(200);
dj.send({ t: 'plays', on: true });
await until(() => dj.now?.at);
ok('it opens the evening', /^Welcome\. This is Dinner with friends/.test(dj.now.say), dj.now);
const lead = () => (dj.now.at - dj.clock) / 1000;
ok('the song waits as long as the device says that this takes', lead() > 4.5 && lead() < 7.3, lead());
ok('who only votes can read it', await until(() => ida.asks.some(a => a.say === dj.now.say)), ida.asks);
await ida.ask('Dancing Queen by ABBA');
await ida.ask('something by Bob Marley');
let turn = 0,
  quiet = 0;
for (; turn < 7 && dj.next[0].who !== 'Ida'; turn++) {
  const q = dj.next[0].q;
  dj.send({ t: 'skip' });
  await until(() => dj.now?.q === q);
  if (!dj.now.say) quiet++;
}
ok('a skipped song leaves no time to say something', quiet === turn && turn > 0, [turn, quiet]);
dj.send({ t: 'len', q: dj.now.q, sec: 21 });
ok('before a song that was asked for', await until(() => dj.next[0].say, 9000), dj.next[0]);
dj.send({ t: 'skip' });
ok('it says for whom it is', await until(() => /\bIda\b/.test(dj.now?.say)), dj.now);
const about = dj.now.say.length / 12.5;
ok('and otherwise as long as it is thought to take', lead() > about && lead() < about + 2.8, [lead(), about]);
ida.send({ t: 'voice', on: false });
await wait(200);
ok('a guest does not silence the DJ', dj.head.voice === 1);
dj.send({ t: 'voice', on: false });
ok('the host does', await until(() => !dj.head.voice));
/* ---- somebody's own assistant as the DJ, through the connector ---- */
const tool = async (name, a) => {
    const r = await fetch(B + '/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: a } }),
    });
    return (await r.json()).result;
  },
  says = async (name, a) => (await tool(name, a)).content[0].text;
const opened = await says('open_room', {
    title: 'New Year at home',
    occasion: 'New Year with the family, from 8 to 80. Dinner first, then we dance.',
    hours: 4,
    parts: [
      { title: 'Dinner', energy_from: 3, energy_to: 4, minutes: 80 },
      { title: 'Everybody dances', energy_from: 6, energy_to: 8, minutes: 160 },
    ],
    songs: [
      { song: 'ABBA - Waterloo', talk: 'Good evening. We begin in Brighton.' },
      { song: 'Toto - Africa' },
      { song: 'Nobody - Does Not Exist At All' },
      { song: 'Bob Marley - Could You Be Loved', talk: 'From here on it is allowed to move.' },
    ],
    welcome: 'I am Robot. Ask me for anything.',
    agent: 'Robot',
  }),
  [, rid, rkey] = /\/room\/(\w{12})#(\w{16})/.exec(opened) || [],
  link = `${B}/room/${rid}#${rkey}`;
ok('an assistant opens a room and gets both links', !!rkey && opened.includes(`/room/${rid}\n`), opened);
ok('and is told what is not there', /Does Not Exist At All: not in the library/.test(opened), opened);
const boss = await come({ id: rid }, 'Jon', { key: rkey }),
  eva2 = await come({ id: rid }, 'Eva');
await until(() => boss.head?.state === 'open', 20000);
ok(
  'its songs come first, in its order',
  boss.next
    .slice(0, 3)
    .map(x => x.s[1])
    .join() === 'Waterloo,Africa,Could You Be Loved',
  boss.next.map(x => x.s[1]),
);
ok('and the room’s own after them', boss.next.length === 8);
ok(
  'the parts are the ones it planned',
  boss.head.arc.map(x => x.title).join() === 'Dinner,Everybody dances',
  boss.head.arc,
);
ok(
  'people see who the DJ is',
  eva2.head.dj === 'Robot' && eva2.asks.some(a => a.say === 'I am Robot. Ask me for anything.' && a.by === 'Robot'),
);
ok(
  'what it says is said',
  await until(() => boss.next[0].say === 'Good evening. We begin in Brighton.', 9000),
  boss.next[0],
);
const no = await tool('read_room', { room: `${B}/room/${rid}` });
ok('the link of a guest does not make a DJ', no.isError && /Only the host/.test(no.content[0].text), no);
const see = await says('read_room', { room: link });
ok('it sees who is there', /Here: Jon \(host\), Eva/.test(see) && /No device plays/.test(see), see);
const t0 = Date.now(),
  news = says('read_room', { room: link, wait: true });
await wait(1200);
const wish = await eva2.ask('something for my grandmother, she is from Manila');
const heard = await news;
ok(
  'it waits, and hears what somebody types at once',
  heard.includes('she is from Manila') && Date.now() - t0 < 12000,
  heard,
);
const did = await says('host_room', {
  room: link,
  add: [{ song: 'Freddie Aguilar - Anak', talk: 'For Eva’s grandmother.', wish: wish.i, place: 2 }],
  answer: [{ wish: wish.i, text: 'She will know this one' }],
  tell: 'Manila it is.',
  remove: [9999],
});
ok(
  'it answers with a song of its own',
  await until(() => boss.next[1]?.s[1] === 'Anak' && boss.next[1].who === 'Eva'),
  boss.next,
);
ok(
  'and with words',
  eva2.of(wish.i).note === 'She will know this one' && eva2.asks.some(a => a.say === 'Manila it is.'),
  eva2.of(wish.i),
);
ok('it is told what could not be done', /no #9999/.test(did), did);
const smalltalk = await eva2.ask('what a lovely evening'),
  promise = await says('host_room', {
    room: link,
    add: [{ song: 'Nobody - Does Not Exist At All', wish: wish.i }],
    answer: [
      { wish: smalltalk.i, text: 'Yours too' },
      { wish: wish.i, text: 'Another one is coming' },
    ],
  });
ok('it answers what was only talk', await until(() => eva2.of(smalltalk.i).note === 'Yours too'), eva2.of(smalltalk.i));
ok(
  'and does not promise a song that is not coming',
  /its song is not coming/.test(promise) && eva2.of(wish.i).note === 'She will know this one',
  promise,
);
ok('and keeps its name', eva2.head.dj === 'Robot', eva2.head.dj);
const af = boss.next.find(x => x.s[1] === 'Africa').q;
await says('host_room', {
  room: link,
  move: [{ number: af, place: 1 }],
  talk: [{ number: af, text: 'Rain, for once.' }],
});
ok(
  'it moves a song',
  await until(() => boss.next[0].q === af),
  boss.next.map(x => x.s[1]),
);
boss.send({ t: 'plays', on: true });
await until(() => boss.now?.at);
ok(
  'and speaks before it',
  await until(() => boss.now?.say === 'Rain, for once.' || boss.next[0]?.say === 'Rain, for once.'),
  boss.now,
);
await says('host_room', { room: link, skip: true, hours: 5 });
ok(
  'it goes on and makes the evening longer',
  await until(() => boss.head.minutes === 300 && boss.now.q !== af),
  boss.head,
);
boss.send({ t: 'voice', on: false });
await until(() => !boss.head.voice);
const seen = await says('host_room', {
  room: link,
  talk: [{ number: boss.next[0].q, text: 'This one is for reading.' }],
});
await says('host_room', { room: link, skip: true });
ok(
  'where nobody speaks, its words are there to read',
  /switched off/.test(seen) && (await until(() => boss.asks.some(a => a.say === 'This one is for reading.'))),
  seen,
);
ok(
  'the room goes on without it',
  boss.next.length === 8 && new Set(boss.next.map(x => x.s[0])).size === 8,
  boss.next.map(x => x.s[1]),
);
const meal = await open({ text: 'Jazz for a dinner', minutes: 120 }),
  ann = await come(meal, 'Ann', { key: meal.key });
await until(() => ann.head?.state === 'open', 20000);
const glance = await says('read_room', { room: `${B}/room/${meal.id}#${meal.key}` });
ok(
  'an assistant that only looks is not the DJ',
  /The occasion: Jazz for a dinner/.test(glance) && !ann.head.dj,
  glance,
);
await says('host_room', { room: `${B}/room/${meal.id}#${meal.key}`, tell: 'Good evening.', agent: 'Robot' });
ok('one that says something is', await until(() => ann.head.dj === 'Robot'), ann.head);
const es = await ann.ask('something in Spanish'),
  king = await ann.ask('songs written by Carole King');
ok('it knows what is sung in Spanish', es.s && !/not/i.test(es.note), es);
ok('and what somebody wrote for others', king.s && !/not/i.test(king.note), king);
/* ---- "Guess the music" ---- */
{
  const R = await open({ title: 'Guess the music', minutes: 120, voice: false, game: { of: 'ours', n: 5 } }),
    jon = await come(R, 'Jon', { key: R.key }),
    rosa = await come(R, 'Rosa'),
    mia = await come(R, 'Mia'),
    play = (p, x, m) => p.send({ t: 'game', do: x, ...m });
  ok('a room opened for the game waits for people', jon.game?.phase === 'lobby' && jon.game.n === 5, jon.game);
  ok('and plays nothing yet', jon.now === null);
  jon.send({ t: 'plays', on: true });
  await wait(300);
  ok('a device that is ready to play starts no evening', jon.now === null && jon.game.phase === 'lobby', jon.now);
  rosa.send({ t: 'young', born: 1943, home: 'CL' });
  jon.send({ t: 'young', born: 1997, home: 'CA' });
  mia.send({ t: 'young', born: 1980, home: 'SE' });
  ok('people say when and where they were young', await until(() => jon.game.ready?.length === 3), jon.game);
  ok('the others are not told the year', !rosa.heard.some(x => /"born":(?:1997|1980)/.test(x)));
  rosa.send({ t: 'young', born: 3, home: 'Chile' });
  play(rosa, 'start');
  await wait(300);
  ok(
    'a guest cannot start it, and nonsense changes nothing',
    jon.game.phase === 'lobby' && jon.game.ready.length === 3,
  );
  play(jon, 'start');
  ok('the host can', await until(() => jon.game.phase === 'ask', 20000), jon.game);
  const seen = [],
    kinds = new Set();
  for (let i = 1; i <= 5; i++) {
    await until(() => rosa.game.phase === 'ask' && rosa.game.i === i && jon.now?.s, 20000);
    const g = rosa.game,
      s = jon.now.s;
    kinds.add(g.kind);
    seen.push(s[0]);
    if (i === 1) {
      ok('the device that plays knows the song', /^\w{6,}$/.test(s[0]) && (s[12] & 12) > 0, s);
      ok('and plays it from somewhere in the middle', Date.now() - jon.now.at > 25000, jon.now);
      ok('nobody else is told what it is', !rosa.now.s && !rosa.heard.some(x => x.includes(s[0])), rosa.now);
    }
    ok(`${i}: only what a video does not say is asked`, ['when', 'where', 'whose'].includes(g.kind), g.kind);
    if (g.kind !== 'when')
      ok(`${i}: up to four different answers`, new Set(g.opts).size === g.opts.length && g.opts.length > 1, g.opts);
    const right =
      g.kind === 'when'
        ? s[4]
        : g.kind === 'where'
          ? g.opts.indexOf(s[11])
          : null; /* whose youth it is: the room knows */
    rosa.send({ t: 'guess', v: right ?? 0 });
    await until(() => rosa.me.guess !== undefined);
    ok(`${i}: one sees who has answered, not what`, await until(() => jon.game.in?.length === 1 && !jon.game.all));
    mia.send({ t: 'guess', v: g.kind === 'when' ? s[4] - 3 : ((right ?? 0) + 1) % g.opts.length });
    if (i === 2) play(jon, 'next');
    else jon.send({ t: 'guess', v: g.kind === 'when' ? 1920 : 0 });
    ok(`${i}: when all have answered it comes out`, await until(() => rosa.game.phase === 'show', 6000), rosa.game);
    const e = rosa.game;
    ok(`${i}: the song, and who said what`, e.s?.[0] === s[0] && e.all[rosa.me.i] === (right ?? 0), e);
    if (right !== null) {
      ok(`${i}: a hundred for the right answer`, e.right === right && e.gain[rosa.me.i] === 100, e);
      ok(`${i}: less beside it`, e.gain[mia.me.i] === (g.kind === 'when' ? 76 : 0), e.gain);
    }
    ok(
      `${i}: there is something to tell`,
      Array.isArray(e.told) && e.told.every(t => t.length > 12 && !/undefined|NaN/.test(t)),
      e.told,
    );
    if (i === 1) {
      play(jon, 'hold', { on: true });
      ok('the host can let the answer stand', await until(() => rosa.game.held === 1));
      play(jon, 'hold', { on: false });
    }
    if (i === 3) {
      const old = rosa.game.s[0];
      play(jon, 'next');
      await until(() => jon.game.phase === 'ask' && jon.now?.s && jon.now.s[0] !== old, 9000);
      const x = jon.now;
      jon.send({ t: 'none', q: x.q });
      ok(
        'a song that does not play is replaced, and does not count',
        (await until(() => jon.now?.s && jon.now.q !== x.q, 9000)) && jon.game.i === 4,
        jon.game,
      );
    } else if (i < 5) play(jon, 'next');
  }
  ok('no song comes twice', new Set(seen).size === 5, seen);
  ok('more than one question is asked', kinds.size > 1, [...kinds]);
  play(jon, 'next');
  ok('then it is over', await until(() => rosa.game.phase === 'over'), rosa.game);
  ok(
    'the best stands first',
    /* whose youth a song is she can only guess, so that Mia may come first after one of those */
    (kinds.has('whose') || rosa.game.table[0][2] === 'Rosa') &&
      rosa.game.table.every((r, i, L) => !i || L[i - 1][1] >= r[1]),
    rosa.game.table,
  );
  ok(
    'all its songs stand there, and whose they were',
    rosa.game.songs.length === 5 && rosa.game.songs.some(x => x.for),
    rosa.game.songs,
  );
  let kept = null;
  for (let i = 0; i < 12 && !kept?.doc; i++) {
    if (i) await wait(5000); // twelve new things a minute, and the checks before have made some
    [, kept] = await api(`/api/party/${R.id}/keep`, {});
  }
  ok('they can be kept as a playlist', kept?.doc?.songs.length === 5, kept?.doc?.songs?.length);
  play(jon, 'lobby');
  await until(() => jon.game.phase === 'lobby');
  play(jon, 'set', { of: 'world', runs: true, n: 5 });
  ok('the host may only run it', await until(() => jon.game.runs === jon.me.i && jon.game.of === 'world'));
  play(jon, 'start');
  await until(() => rosa.game.phase === 'ask', 20000);
  const asked = new Set();
  for (let i = 0; i < 5 && rosa.game.phase !== 'over'; i++) {
    asked.add(rosa.game.kind);
    ok('who runs it is not in the table', !rosa.game.table.some(r => r[0] === jon.me.i), rosa.game.table);
    if (rosa.game.opts) ok('the answers differ', new Set(rosa.game.opts).size === 4, rosa.game.opts);
    ok('no song of before comes again', !seen.includes(jon.now.s[0]));
    const k = rosa.game.i;
    play(jon, 'next');
    await until(() => rosa.game.phase === 'show');
    play(jon, 'next');
    await until(() => rosa.game.phase === 'over' || (rosa.game.phase === 'ask' && rosa.game.i > k), 9000);
  }
  ok('then it also asks who sings and what it is called', asked.has('who') && asked.has('what'), [...asked]);
  jon.send({ t: 'plays', on: false });
  play(jon, 'lobby');
  await until(() => jon.game.phase === 'lobby');
  play(jon, 'start');
  ok('without a device that plays it waits for one', await until(() => jon.game.phase === 'wait', 25000), jon.game);
  jon.send({ t: 'plays', on: true });
  ok('and goes on when there is one', await until(() => jon.game.phase === 'ask', 9000), jon.game);
  await until(() => jon.head.state === 'open', 9000);
  play(jon, 'stop');
  ok('afterwards the DJ plays', await until(() => !jon.game && jon.now?.s && rosa.now?.s, 9000), jon.now);
  ok('from the beginning of a song', jon.now.at > Date.now() - 2000 && jon.next.length > 5, jon.now?.at);
  jon.send({ t: 'past' });
  ok(
    'the songs of the game stand among those that were played',
    (await until(() => jon.past?.length >= 5)) && jon.past.some(x => x.part === 'Guess the music'),
    jon.past?.length,
  );
  /* in the middle of an evening */
  const on = jon.now.s[0];
  play(jon, 'lobby');
  ok(
    'while people get ready the music goes on',
    (await until(() => jon.game?.phase === 'lobby')) && jon.now?.s[0] === on,
  );
  play(jon, 'start');
  await until(() => jon.game.phase === 'ask', 9000);
  play(jon, 'stop');
  ok('and the song that was on comes again', await until(() => !jon.game && jon.now?.s?.[0] === on, 9000), [
    on,
    jon.now?.s?.[0],
  ]);
}
/* ---- with a model that reads the evening ---- */
if (MODEL) {
  const M = await open({ text: 'Christmas Eve at my mother’s (robot)', minutes: 120 }),
    a = await come(M, 'Jon', { key: M.key });
  await until(() => a.head?.state === 'open', 20000);
  ok(
    'the parts are the model’s',
    a.head.arc.map(x => x.title).join() === 'Dinner,Everybody dances' && a.head.arc[0].to === 80,
    a.head.arc,
  );
  ok('the name is the host’s own words', a.head.title.startsWith('Christmas Eve at my mother'), a.head.title);
  const xmas = a.next.filter(
    x => /christmas|navidad|santa|noel|jingle|snow|holy|night/i.test(x.s[1]) || x.s[5].includes('~holiday'),
  ).length;
  ok(
    'about half of the songs are of the day, and not all of them',
    xmas > 2 && xmas < 7,
    a.next.map(x => x.s[1]),
  );
  ok(
    'some are from where the people come from',
    a.next.some(x => x.s[11] === 'SE'),
    a.next.map(x => x.s[11]),
  );
  ok(
    'what it says is said without cheering',
    a.asks.some(x => x.say?.startsWith('Quiet over dinner')),
    a.asks,
  );
  const t = await a.ask('that song from Titanic');
  ok('a line that no rule can read', /Titanic|My Heart Will Go On/.test(t.s?.[1]) || /Waits|Kept/.test(t.note), t);
  const h = await a.ask('how was your day, grandma');
  ok('talk the model takes for talk', h.chat === 1, h);
}
/* ---- where nothing is ---- */
const [c404] = await api('/api/party/' + 'A'.repeat(12));
ok('a room that does not exist', c404 === 404);
const nowhere = await come({ id: 'A'.repeat(12) }, 'Jon');
ok('and its door', nowhere.shut === 'gone');
ok('too much text is turned away', (await api('/api/party', { text: 'x'.repeat(5000) }))[0] === 400);

for (const p of all) p.ws.close();
console.log(bad ? `${bad} of ${n} room checks failed` : `${n} room checks passed`);
process.exit(bad ? 1 : 0);
