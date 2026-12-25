/* The pieces of every chapter of the history as signs for sounds, for tools/voice/tell.py to record.
     node tools/voice/tell.mjs VOICE OUT.json      VOICE: the folder with the natural voice's files (.cache/voice-…); the site has to be built
   A piece is known by the seal of its text, so a paragraph that is changed asks for a new recording and all others stay. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { told } from '../../src/shared/tell.js';
import { names, seal } from '../../src/shared/host.js';
import { breaths, read } from '../../src/app/voice/words.js';

const [at, out] = process.argv.slice(2).map(p => resolve(p)),
  D = `dist/d/${readdirSync('dist/d')[0]}/`,
  json = p => JSON.parse(readFileSync(p, 'utf8')),
  E = await (await import(pathToFileURL(at + '/espeak-ng.js'))).default({ locateFile: f => at + '/' + f }),
  talker = new E.eSpeakNGWorker(),
  { english: words, vocab } = json(at + '/list.json'),
  english = new Set(words);
/* Names in the text that no song of the chapter brings along: [country, names], or their sounds. */
const MORE = [
  [
    'CN',
    'guqin, Guan Pinghu, pipa, Liu Bang, Xiang Yu, Kunqu, Suzhou, Anhui, Beijing, Qianlong, Hubei, Mei Lanfang, Abing, erhu, Wuxi',
  ],
  [
    'CN',
    'Li Jinhui, Minghui, Hunan, Zhou Xuan, Zhou, Li Xianglan, Xian Xinghai, Mao Zedong, He Zhanhao, Chen Gang, Li Guyi, Hou Dejian',
  ],
  ['CN', 'Guangzhou, Cui Jian, Cui, suona, Chengdu, Dao Lang, zhongguo feng, Tian Mi Mi'],
  ['JP', 'Gagaku, koto, shamisen, shakuhachi, Yoshiko Yamaguchi'],
  ['IT', 'Enrico Caruso, Caruso'],
  ['BR', 'Maracatu'],
  ['FR', 'Balla Fasséké, Indépendance, Léopoldville, Étoile de Dakar, Pathé'],
  [
    'NG',
    'Maninka, Sundiata, ngoni, balafon, Kumasi, Siti binti Saad, taarab, Tunde King, jùjú, marabi, Mbube, Skokiaan, Musarurwa, Kolosoy, Wendo',
  ],
  [
    'NG',
    'Kabasele, Beyla, Bembeya, Bamako, Mulatu Astatke, Mapfumo, mbira, chimurenga, Fela Kuti, Fela, Adé, Sikiru Ayinde, fuji, sabar, mbalax',
  ],
  [
    'NG',
    'mbaqanga, Soweto, kwaito, Abrantee, amapiano, Wodumo, Masekela, tilawa, Filmi, jeli, Yaa Amponsah, Salif Keita, kora',
  ],
  ['CV', 'Cesária Évora, morna'],
];
const SOUNDS = {
  shidaiqu: 'ʃəɹdIʧˈu',
  Tiananmen: 'tjˌɛnɑnmˈən',
  "Yan'an": 'jɛnˈɑn',
  Yue: 'jwˈɛ',
  griot: 'ɡɹiˈO',
  griots: 'ɡɹiˈOz',
  Kouyaté: 'kujatˈA',
  Kouyatés: 'kujatˈAz',
  'Rail Band': 'ɹˈAl bˈænd',
  gqom: 'ɡˈɔm',
  Gnawa: 'ɡnˈɑwɑ',
  raï: 'ɹˈI',
  soukous: 'sukˈus',
  "N'Dour": 'ndˈuɹ',
  Youssou: 'jˈusu',
  Wizkid: 'wˈɪzkɪd',
  Khaled: 'hˈɑlɛd',
  'Jay Chou': 'ʤˈA ʤˈO',
  Yoruba: 'jˈɔɹubə',
};
const hand = [
    ...MORE.flatMap(([cc, L]) => L.split(', ').map(t => ({ t, cc }))),
    ...Object.entries(SOUNDS).map(([t, s]) => ({ t, s })),
  ],
  done = new Set(hand.map(n => n.t)),
  song = {},
  P = {};
for (const f of readdirSync(D + 's')) for (const [k, r] of Object.entries(json(D + 's/' + f))) if (r.t) song[k] = r.t;
for (const f of ['course', 'course_china', 'course_africa'])
  json(`data/${f}.json`).chapters.forEach((c, i) => {
    const S = [...c.stops].filter(s => song[s.id]).sort((a, b) => (a.p || 0) - (b.p || 0)),
      own = S.flatMap(s => names([s.id, ...song[s.id].slice(1)])).filter(n => !done.has(n.t));
    const say = (text, l) => breaths(read(talker, text, [...hand, ...own], l, english), vocab);
    for (const text of Object.values(told(c, i + 1, S)).flat())
      P[seal(text)] = { text, us: say(text, 'en-us'), gb: say(text, 'en') };
  });
writeFileSync(out, JSON.stringify(P, null, 1));
console.log(
  Object.keys(P).length,
  'pieces,',
  Math.round(Object.values(P).reduce((n, p) => n + p.text.length, 0) / 15 / 60),
  'minutes or so',
);
