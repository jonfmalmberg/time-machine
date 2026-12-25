/* Those everybody has heard of: who they were and how it came about, a few sentences each (data/artist_stories.json). All of them on one page by
   where they are from or by when they were born, some of them every day on the History tab, and those of a country on its page. */
import { useState } from 'preact/hooks';
import { core, country, inPlace, people, place } from '../core/data.js';
import { Art, Flag, Sec, Seg, Skeleton, Top, useLoad } from '../ui/kit.jsx';

const years = p => (!p.b ? '' : p.e ? `${p.b} to ${p.e}` : `${p.one ? 'born' : 'since'} ${p.b}`);
const LANG = { CN: 'zh-Hans', TW: 'zh-Hant', HK: 'zh-Hant', JP: 'ja', KR: 'ko', EG: 'ar', IL: 'he', RU: 'ru' };
function Card({ p, home }) {
  return (
    <a class="card person" href={'/artist/' + p.id}>
      <span class="row">
        <Art s={{ id: p.id, title: p.name, art: p.art }} size={52} r={26} />
        <span class="grow">
          <b class="trunc">
            {p.name}
            {p.own && <small lang={LANG[p.cc]}> {p.own}</small>}
          </b>
          <span class="cap trunc">
            {!home && p.cc && (
              <>
                <Flag iso={p.cc} /> {place(p.cc)}
                {p.b ? ' · ' : ''}
              </>
            )}
            {years(p)}
          </span>
        </span>
      </span>
      <span class="say">{p.say}</span>
    </a>
  );
}
const day = new Date().getDate();
/* Every day others. */
export function PeopleRail() {
  const { d } = useLoad(people, []),
    at = d ? (day * 13) % d.length : 0;
  return d?.length ? (
    <Sec title="The people" href="/people" more={`All ${d.length}`}>
      <div class="rail" style={{ '--w': 'min(300px,78vw)' }}>
        {[...d.slice(at), ...d.slice(0, at)]
          .filter((_, i) => i % 7 === 0)
          .slice(0, 14)
          .map(p => (
            <Card key={p.id} p={p} />
          ))}
      </div>
    </Sec>
  ) : null;
}
export function PeopleOf({ iso }) {
  const { d } = useLoad(people, []),
    L = d?.filter(p => p.cc === iso) || [];
  return L.length ? (
    <Sec title={`Who comes from ${inPlace(iso)}`}>
      <div class="people">
        {L.map(p => (
          <Card key={p.id} p={p} home />
        ))}
      </div>
    </Sec>
  ) : null;
}
const ERAS = [
  [1850, 'Before 1850'],
  [1900, '1850 to 1899'],
  [1920, '1900 to 1919'],
  [1940, '1920 to 1939'],
  [1950, 'The 1940s'],
  [1960, 'The 1950s'],
  [1970, 'The 1960s'],
  [1980, 'The 1970s'],
  [1990, 'The 1980s'],
  [9999, 'From 1990 on'],
];
export function People() {
  const { d } = useLoad(people, []),
    [by, set] = useState('where'),
    from = p => country(p.cc)?.region || '',
    parts = !d
      ? []
      : by === 'where'
        ? Object.entries(core.value.regions).map(([id, name]) => [name, d.filter(p => from(p) === id)])
        : ERAS.map(([z, name], i) => [name, d.filter(p => p.b < z && p.b >= (ERAS[i - 1]?.[0] || 0))]);
  return (
    <main class="page">
      <Top backTo="/history" />
      <h1 class="big">The people</h1>
      <p class="lead" style="margin:10px 0 18px">
        Who they were and how it came about, a few sentences each.
      </p>
      <div style="max-width:320px">
        <Seg
          label="Order"
          value={by}
          onChange={set}
          options={[
            ['where', 'By place'],
            ['when', 'By time'],
          ]}
        />
      </div>
      {!d && <Skeleton n={8} />}
      {parts
        .filter(x => x[1].length)
        .map(([name, L]) => (
          <Sec key={name} title={name}>
            <div class="people">
              {L.map(p => (
                <Card key={p.id} p={p} />
              ))}
            </div>
          </Sec>
        ))}
    </main>
  );
}
