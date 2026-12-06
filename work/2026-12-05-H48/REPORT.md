# H48: Genres the classifier pilot found missing: proposals with evidence

Date 2026-12-05. Branch `helper/2026-12-05-h48`. The run was configured as `claude-opus-5-5` (Opus); the serving model may differ. No sub-agents were used, as the assignment asks.

## What was asked
Write one record in the shape of `data/genres.json` for each genre the H43 pilot found missing: (1) mainstream pop and pop rock, with a rule for where it stops and soft rock and dance-pop begin; (2) national hip hop scenes: Greek, former Yugoslav, Romanian, Scandinavian and Brazilian trap, proposing only those the literature treats as scenes of their own; (3) children's pop; (4) nasheed; (5) Cuban conga; (6) 1960s US orchestral and bubblegum pop; (7) South African Afro-pop. Each record needs a parent, start and end years, a one-sentence sound and two sources with quotes that `tools/check_evidence.py` finds. For each candidate, the report says whether it is proposed, why, and three songs from `work/2026-12-04-H43/assignments.json` that would move to it.

## What is in this folder
- `genres.proposed.json`: 13 records. Each has `id`, `name`, `region`, `family`, `tradition`, `began`, `began_basis`, `ended`, `origin`, `definition` (`window`, `sound`), `subgenres`, `aliases` and an `evidence` map pointing into `sources.json` as `<id>:<index>`. `poprock` also has `line`, the rule against soft rock and dance-pop. Left out on purpose: `tier`, `row` and `judgements`, which are the lead's layout and ranking, and `markers`, which were not asked for.
- `parentage.proposed.json`: 24 lines in the shape of `data/parentage.json`, each with `evidence` and a `note` that says whether a source states the link or it is my judgement.
- `sources.json`: 69 claims. Each has the address, a string copied from the raw page text, and `read` 2026-12-05.
- `evidence-check.json`: the result of `tools/check_evidence.py` on `sources.json`: **69 of 69 found**.
- `moves.json`: the H43 songs that would move to each new record, with their present genre and the reason.
- `build_sources.py`, `build_genres.py`: the scripts that write the three JSON files above.

## What was found

| Candidate | Proposed as | Began–ended | Principal parent | Songs from H43 that move |
| :- | :- | :- | :- | :- |
| 1 Mainstream pop and pop rock | `poprock` Pop rock and mainstream pop | 1958 (estimate) – | `rocknroll` | 3 |
| 2 Greek hip hop | `greekhiphop` | 1987 – | `hiphop` | 1 |
| 2 Former Yugoslav hip hop | `exyuhiphop` (Serbian, Croatian, Bosnian) | 1990 (estimate) – | `boombap` | 3 (of 5) |
| 2 Romanian hip hop | `romanianhiphop` | 1991 (estimate) – | `boombap` | 1 |
| 2 Scandinavian hip hop | three records: `swedishhiphop`, `norwegianhiphop`, `danishhiphop` | 1984, 1984, 1988 – | `hiphop` | 0, 1, 1 |
| 2 Brazilian trap | inside `brazilianhiphop` (rap nacional), as a subgenre | 1988 – | `boombap` | 1, possibly |
| 3 Children's pop | `childrenspop` | 1930 – | `tinpan` | 2 |
| 4 Nasheed | `nasheed` (stand-in until H34) | 1996 (estimate) – | `tilawa` (judgement) | 1 |
| 5 Cuban conga | `conga` | 1847 – | `wadrum` (judgement) | 1 |
| 6 1960s US orchestral and bubblegum pop | `bubblegumpop` | 1967–1972 | `garage` | 2 |
| 7 South African Afro-pop | `safropop` | 1998 – | `kwaito` (judgement) | 1, with a caveat |

Every candidate is proposed, but three are not proposed in the form the assignment named them: Scandinavia, Brazilian trap and the orchestral half of (6). The reasons are below.

### 1. Pop rock and mainstream pop (`poprock`): proposed
Wikipedia defines pop rock as rock music with "greater emphasis on professional songwriting and recording craft". It dates it to the late 1950s, as an alternative to rock and roll. The German article gives the sound: electric guitar, bass and drums, and verses like ballads that rise into a louder chorus. Wikipedia lists soft rock as a derivative of pop rock, so the record sits above `softrock`.

**The line** (`line` in the record): a song goes here when it is mainstream pop or band pop with no stronger home. It goes to `dancepop` when its beat is programmed for the dance floor. It goes to `softrock` when it is mellow, soft music aimed at adult radio. It goes to `teenpop`, `britbeat`, `britpop` or a national pop record when one of those fits its time and place.

**A finding that changes the diagnosis.** Several songs H43 put under soft rock are filed as soft rock by their own pages: Bryan Adams's "(Everything I Do)" (1991), Neil Diamond's "Cracklin' Rosie" and The Association's "Cherish" (pop, soft rock). The Soft rock article names Mr. Big's "To Be with You" (1992) as a soft rock hit. So the classifier was partly right, and our `softrock` record ending in 1985 is part of the problem. The article says soft rock "persisted in the 1990s". These songs should stay in soft rock, and the lead may want to move `softrock`'s end date.

**Songs that move:** Harry Styles, "Watermelon Sugar" (its page says pop rock); Wilson Phillips, "Hold On" (its page says pop); Clay Aiken, "Solitaire" (its page calls it a ballad, genre pop). The Last Goodnight, "Pictures of You", would probably move too, but it has no page.

### 2. National hip hop scenes
I took "the literature treats it as a scene of its own" to mean that an encyclopedia article or section is about that country's hip hop.
- **Greek (`greekhiphop`): proposed.** The English and Greek Wikipedia articles both treat it as a genre: the earliest record is from 1987, and the first Greek hip hop album came out in 1990. Song: Sicario, "FWTIA". It is the only Greek rap song in the sample.
- **Former Yugoslav (`exyuhiphop`): proposed as one regional record.** The literature has separate Serbian and Croatian articles, and no "Yugoslav hip hop" article. Both articles describe one audience across the borders. The Serbian article calls the early groups "the first hip-hop scene in Serbia and the former Yugoslavia" and says the Bosnian rappers Jala Brat and Buba Corelli popularised a sound in Serbia. The Croatian article says The Beat Fleet were "a household name not only in Croatia but also in Serbia and Bosnia and Herzegovina". The tree already does the same with `yugopop` and `yugoslavrock`. Songs: Nucci, "Crno oko"; Devito, "Tu tu tu"; Grše, "Mamma mia". Senidah, "Behute", and Grše and Miach, "Sante", could follow.
- **Romanian (`romanianhiphop`): proposed.** The English article treats it as a genre: developed in the early 1990s, trap since 2015. It names Ian among the trap rappers who made trap "the main musical current of the new generation". Song: Bogdan DLP and Ian, "Roma". Jador does not move: H43 found he sings manele.
- **Scandinavian: proposed as three national records, not one.** No source treats Scandinavian hip hop as one scene. Each country has its own encyclopedia entry with its own history:
  - Swedish: en and sv Wikipedia, from Stockholm and Malmö in the early 1980s, first Swedish-language rap in 1984.
  - Norwegian: Store norske leksikon and the Hip hop section of Music of Norway, from 1984.
  - Danish: lex.dk "dansk rap", first Danish rap albums in 1988 and 1989.

  Songs: Undergrunn, "Tenke sjæl" (snl.no names Undergrunn among the important Norwegian acts), to `norwegianhiphop`; Lolo featuring Gilli, "Kiki", to `danishhiphop`. The sample has no Swedish rap song. If the lead wants fewer records, one Nordic record with the three as subgenres is the alternative. That would be the lead's grouping; no source makes it.
- **Brazilian trap: not proposed as its own record; proposed inside `brazilianhiphop` (rap nacional), as the subgenre "Trap brasileiro".** Portuguese Wikipedia treats trap as one of the fastest-growing styles "within the Brazilian rap scene". Neither Wikipedia has an article on Brazilian trap. Brazilian hip hop itself has articles in English and Portuguese and dates from 1988 in São Paulo. Song: Xamã, "Malvadão 3", possibly. The page H43 read calls it rap mixed with funk, so `funkcarioca`, which already lists "Trapfunk" as a subgenre, may stay right.

### 3. Children's pop (`childrenspop`): proposed
The English article on children's music covers recorded songs for children as an industry from Tin Pan Alley and Disney onward. The first popular Disney song is dated 1930. The Spanish article on children's song describes the artists who specialise in it today. The record's start at 1930 is my judgement: the sources date the first popular Disney song, not the start of a genre. `doyo` stays separate as Japan's literary children's song. Songs: Parchís, "El baile de los pajaritos" (a Spanish children's group); 31 Minutos, "Mi muñeca me habló" (a Chilean children's puppet show). The sample holds no third.

### 4. Nasheed (`nasheed`): proposed as a stand-in
The English article defines nasheed and describes the newer form, which uses instruments and many languages. Its start, 1996, is my estimate: Raihan's *Puji-Pujian* (October 1996) is the earliest dated mass-market nasheed album I found. Older unaccompanied nasheed is not dated in what I read. **H34 (Nasheed) is in the queue and should replace this record with full research.** I made it only so that the classifier has a home for Sami Yusuf. Song: Sami Yusuf, "Al-Muallim".

### 5. Cuban conga (`conga`): proposed
The English and German articles both treat conga as a genre: the carnival music of the comparsas of Santiago de Cuba and Havana. Its percussion ensemble is mentioned in Santiago in 1847. Its music entered Cuban popular music in the early 20th century, and it influenced salsa and songo. Song: Sur Caribe, "Añoranza por la conga".

### 6. 1960s US orchestral and bubblegum pop (`bubblegumpop`): proposed as bubblegum pop only
Bubblegum pop is a well-documented genre: 1967 to 1972, New York producers Kasenetz and Katz, built from garage rock, novelty songs and the Brill Building sound. Both H43 songs are filed as bubblegum pop on their own pages: Lou Christie, "I'm Gonna Make You Mine", and The Mixtures, "The Pushbike Song". So the orchestral, Wall of Sound side of the candidate is not needed for them, and I did not research it. Its id is `bubblegumpop`, because `bubblegum` is already the South African township pop record.

### 7. South African Afro-pop (`safropop`): proposed
Music In Africa's history of South African popular music dates Afro-pop to Brenda Fassie's *Memeza* (1998). It describes the genre as distinct from kwaito and house and names Mafikizolo, Malaika and Freshlyground. The South African Music Awards still have a "Best Afro Pop Album" category (2026 winners page). **Caveat for the one song:** Jabu Khanyile is filed as Afro pop on his Wikipedia page, but "Mmalo-We" is from 1993 or 1994, before the 1998 start. It moves only if the lead accepts an earlier start or holds that the artist's label decides.

## Sources
All 69 quotes are `found` in `evidence-check.json`. The pages:
- English Wikipedia: Pop rock, Soft rock, Watermelon Sugar, (Everything I Do) I Do It for You, Cracklin' Rosie, Solitaire (Neil Sedaka song), Greek hip hop, Serbian hip hop, Croatian hip hop, Romanian hip hop, Swedish hip hop, Music of Norway, European hip-hop, Brazilian hip-hop, Children's music, Nasheed, Raihan, Sami Yusuf, Conga (music), Bubblegum music, I'm Gonna Make You Mine (Lou Christie song), The Pushbike Song, Jabu Khanyile.
- Wikipedia in other languages: de Pop-Rock, de Bubblegum, de Conga (Karnevalsrhythmus), el Ελληνικό χιπ χοπ, sv Svensk hiphop, pt Rap no Brasil, es Música infantil (it redirects to "Canción infantil"), es Parchís (grupo musical).
- Other: Store norske leksikon, "norsk hiphop" (snl.no/norsk_hiphop); Lex, "dansk rap" (lex.dk/dansk_rap); Music In Africa, "Popular music in South Africa" (musicinafrica.net/node/12958); Music In Africa, "South African Music Awards 2026: all the winners".

## What fell short
- **Many parent lines are my judgement.** Only these are stated by a source: rocknroll to poprock, poprock to softrock, moderntrap to the ex-Yu, Romanian and Brazilian records, tinpan to childrenspop, conga to songo, and garage to bubblegumpop. Each note in `parentage.proposed.json` says which kind it is.
- **Several origins are judgements**, because the sources name no city: pop rock (New York), Danish hip hop (Copenhagen), children's pop (Los Angeles), nasheed (Kuala Lumpur), bubblegum pop (New York) and Afro-pop (Johannesburg). The record's `origin.text` says so each time.
- **Some start years are estimates** from phrases such as "late 1950s" or "early 1990s": `poprock`, `exyuhiphop`, `romanianhiphop` and `nasheed`. `began_basis` says which.
- **Few songs move.** The assignment asked for three per candidate. The H43 sample holds three only for pop rock and ex-Yu hip hop; `moves.json` has every one that exists (18).
- **The Afro-pop start rests on one survey article** (Music In Africa), not a reference work; I did not check its author or date. The SAMA page proves only that the category exists.
- **IOL (iol.co.za) answered with a Cloudflare bot check**, so I did not use it. I did not try to get around it.
- **Wikipedia's search interface refused my scripted requests** (HTTP 429, rate limit). I found pages through web search and fetched each article page directly, once.

## Questions for the lead
1. **Should `softrock` run past 1985?** Its own sources file 1990s ballads (Bryan Adams 1991, Mr. Big 1992) as soft rock. With `poprock` added, those songs still belong in soft rock. If soft rock stays closed at 1985, the classifier will push them into pop rock.
2. **One ex-Yu hip hop record or two national ones?** The sources are national, but both describe one market. I proposed one, as the tree does for `yugopop`.
3. **Three Nordic hip hop records or one?** The sources support three. One would be a grouping of our own.
4. **Should `nasheed` wait for H34, or go in now as a stand-in?** H34 has the full Nasheed record in its batch.
5. **Should Afro-pop start before 1998?** Only if the lead wants Bayete-era Afro-jazz pop in it. No source read supports an earlier date.
6. **Other gaps H43 showed that H48 did not list.** Egyptian rap (Wegz) is filed under modern trap. The Chinese revolutionary mass song is in H35. Spoken comedy is decided in D60.
