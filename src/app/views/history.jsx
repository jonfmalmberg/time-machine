/* How music moved, told three times: for the whole world, from China and from Africa. Each chapter is a page to read with its songs
   playing. */
import { load, core, genre, songInfo } from '../core/data.js';
import { artUrl } from '../../shared/model.js';
import { Top, Sec, SongRow, useLoad, Skeleton, Pic, Seg, Sources } from '../ui/kit.jsx';
import { Heard } from '../ui/ways.jsx';
import { Icon } from '../ui/icons.jsx';
import { Avatar } from '../ui/shell.jsx';
import { PeopleRail } from './people.jsx';
import * as P from '../core/player.js';
import * as H from '../core/host.js';
import { told as recorded } from '../core/voice.js';
import { bare, told, under } from '../../shared/tell.js';
import { get, put } from '../core/store.js';
import { go } from '../core/router.js';
import { useEffect } from 'preact/hooks';

const COURSES = {
  world: {
    name: 'The world',
    file: 'course.json',
    at: '/history/',
    key: i => i,
    lead: 'Eleven chapters, a few minutes each. Read them with the songs playing, or listen: each is told aloud, with every song in its place.',
  },
  china: {
    name: 'China',
    file: 'course-china.json',
    at: '/history/china/',
    key: i => 'c' + i,
    lead: 'The same story from another place, in nine chapters. The jazz age is Shanghai’s, and for thirty years the songs live in Hong Kong and Taiwan.',
  },
  africa: {
    name: 'Africa',
    file: 'course-africa.json',
    at: '/history/africa/',
    key: i => 'a' + i,
    lead: 'The same story from another place, in nine chapters. Records from Cuba come home as rumba, a lion hunt is sold for ten shillings, and new countries found orchestras.',
  },
};
const era = e => (e[0] < -400 ? `Before ${e[1]}` : e[1] > 5e8 ? `${e[0]} to now` : `${e[0]} to ${e[1]}`);
/* The songs of a chapter: the stops chosen for it. */
const stops = async c => {
  const L = await Promise.all(
    (c.stops || []).map(async s => {
      const r = await songInfo(s.id);
      return r && { ...r.song, note: s.note, p: s.p };
    }),
  );
  return L.filter(Boolean).sort((a, b) => (a.p || 0) - (b.p || 0)); // as they stand on the page
};
export function History({ from = 'world' }) {
  const K = COURSES[from],
    { d } = useLoad(() => load(K.file), [from]),
    read = get('read', {});
  return (
    <main class="page">
      <div class="top">
        <div class="grow" />
        <Avatar />
      </div>
      <h1 class="big">How music moved</h1>
      <div style="margin:14px 0 0;max-width:400px">
        <div class="cap" style="margin:0 0 6px">
          Told from
        </div>
        <Seg
          label="Told from"
          value={from}
          onChange={v => go(COURSES[v].at.replace(/\/$/, ''), { replace: true })}
          options={Object.entries(COURSES).map(([k, c]) => [k, c.name])}
        />
      </div>
      <p class="lead" style="margin:16px 0 22px">
        {K.lead}
      </p>
      {!d ? (
        <Skeleton />
      ) : (
        <div class="chs">
          {d.chapters.map((c, i) => (
            <ChapterCard key={from + i} c={c} href={K.at + (i + 1)} read={read[K.key(i)]} />
          ))}
        </div>
      )}
      <PeopleRail />
      <a class="treecard" href="/tree">
        <TreeArt />
        <div>
          <div class="h2">The family tree</div>
          <p class="sub">
            {core.value.genres.length} genres on one map of time: what each came from, and what it led to.
          </p>
        </div>
      </a>
      <Sec title="Start from a sound" href="/library/genres">
        <div class="wrap">
          {[
            'blues',
            'son',
            'tango',
            'highlife',
            'bossa',
            'ska',
            'soul',
            'fado',
            'gamelan',
            'raga',
            'disco',
            'hiphop',
            'house',
            'afrobeat',
            'cumbia',
            'kpop',
          ]
            .filter(genre)
            .map(g => (
              <a key={g} class="chip" href={'/genre/' + g}>
                {genre(g).name}
              </a>
            ))}
        </div>
      </Sec>
    </main>
  );
}
function ChapterCard({ c, href, read }) {
  const { d } = useLoad(() => stops({ stops: (c.stops || []).slice(0, 5) }), [href]);
  const p = d?.find(s => s.art);
  return (
    <a class="chc" href={href}>
      <span class="cpic">{p ? <Pic src={artUrl(p.art, 400)} /> : null}</span>
      <span class="grow">
        <small>{era(c.era)}</small>
        <b>{c.title}</b>
        <span>{c.q}</span>
      </span>
      {read ? <Icon n="check" class="done" /> : <Icon n="chev" class="chev" />}
    </a>
  );
}
/* A small drawing of branching lines, in the colours of the regions. */
const TreeArt = () => {
  const cols = Object.values(core.value.regcol);
  return (
    <svg viewBox="0 0 120 90" class="tart" aria-hidden="true">
      {cols.slice(0, 9).map((c, i) => {
        const y = 9 + i * 9,
          x = 16 + ((i * 37) % 46);
        return (
          <g key={i} stroke={c} fill="none" stroke-width="3" stroke-linecap="round">
            <path d={`M${x} ${y}H112`} />
            {i > 0 && (
              <path
                d={`M${x - 14} ${y - 9}C${x - 6} ${y - 9} ${x - 8} ${y} ${x} ${y}`}
                stroke-width="1.8"
                opacity=".75"
              />
            )}
            <circle cx={x} cy={y} r="2.6" fill={c} stroke="none" />
          </g>
        );
      })}
    </svg>
  );
};

const text = p =>
  p.split(/(\[\[.+?\]\])/).map((x, i) => {
    const m = /^\[\[([^|\]]+)(?:\|(.+?))?\]\]$/.exec(x);
    if (!m) return x;
    const g = Object.values(core.value.gen).find(g => g.name === m[1]);
    return g ? (
      <a key={i} class="gl" href={'/genre/' + g.id}>
        {m[2] || g.name}
      </a>
    ) : (
      m[2] || m[1]
    );
  });
export function Chapter({ n, from = 'world' }) {
  const i = +n - 1,
    K = COURSES[from],
    home = K.at.replace(/\/$/, ''),
    { d } = useLoad(() => load(K.file), [from]),
    c = d?.chapters[i],
    { d: S } = useLoad(() => (c ? stops(c) : []), [!!c, i]);
  useEffect(() => {
    if (!c) return;
    const t = setTimeout(() => put('read', { ...get('read', {}), [K.key(i)]: Date.now() }), 25000);
    return () => clearTimeout(t);
  }, [!!c, i]);
  if (d && !c)
    return (
      <main class="page narrow">
        <Top backTo={home} title="No such chapter" />
      </main>
    );
  if (!c)
    return (
      <main class="page narrow">
        <Top backTo={home} />
        <Skeleton />
      </main>
    );
  const ctx = { kind: 'course', title: c.title, href: K.at + n },
    hero = S?.find(s => s.art),
    nx = d.chapters[i + 1],
    pv = d.chapters[i - 1],
    U = S ? under(c, S) : [],
    T = S ? told(c, n, S) : {},
    aloud = {
      ...ctx,
      tells: c.title,
      words: s => (T[s.id] || []).map(text => ({ text, sound: recorded && (() => recorded(text)) })),
    },
    mine = S && P.listOn(S),
    tells = mine && !!P.context.value?.tells,
    says = tells && H.talk.value?.text,
    play = (on, x) => (on ? P.toggle() : P.play(S, 0, x, true));
  return (
    <main class="page narrow read">
      <div class="ahead">{hero && <img src={artUrl(hero.art, 600)} alt="" />}</div>
      <Top backTo={home} />
      <div class="eyebrow">
        Chapter {n}, {era(c.era)}
      </div>
      <h1 class="ctitle serif">{c.title}</h1>
      <p class="cq serif">{c.q}</p>
      {S && (
        <div style="max-width:380px;margin:20px 0 8px">
          <div class="pair">
            <button class="btn prime" disabled={!P.count(S).n} onClick={() => play(tells, aloud)}>
              <Icon n={tells && P.playing.value ? 'pause' : 'listen'} />
              {tells && P.playing.value ? 'Pause' : 'Listen'}
            </button>
            <button class="btn tint" disabled={!P.count(S).n} onClick={() => play(mine && !tells, ctx)}>
              <Icon n={mine && !tells && P.playing.value ? 'pause' : 'note'} />
              Only the songs
            </button>
          </div>
          <Heard songs={S} list={{ title: c.title, songs: S }} />
        </div>
      )}
      {c.p.map((p, k) => (
        <div key={k}>
          <p class={'cp serif' + (says === bare(p) ? ' says' : '')}>{text(p)}</p>
          {U[k]?.length > 0 && (
            <div class="cs">
              {U[k].map(s => (
                <SongRow
                  key={s.id}
                  s={s}
                  list={S}
                  i={S.indexOf(s)}
                  ctx={ctx}
                  sub={
                    <>
                      <span>
                        {s.artist}
                        {s.year ? `, ${s.year}` : ''}
                      </span>
                      {s.note && <span class="sn">{s.note}</span>}
                    </>
                  }
                />
              ))}
            </div>
          )}
        </div>
      ))}
      {c.src && <Sources list={c.src} />}
      <div class="group" style="margin-top:34px">
        {nx && (
          <a class="li" href={K.at + (i + 2)}>
            <span class="grow">
              <span class="cap" style="display:block">
                Next
              </span>
              <span class="t">{nx.title}</span>
            </span>
            <Icon n="chev" class="chev" />
          </a>
        )}
        {pv && (
          <a class="li" href={K.at + i}>
            <span class="grow">
              <span class="cap" style="display:block">
                Before
              </span>
              <span class="t">{pv.title}</span>
            </span>
            <Icon n="chev" class="chev" />
          </a>
        )}
      </div>
    </main>
  );
}
