# H52: The last genre gaps before the classifier runs
Date 2026-12-09. Branch `helper/2026-12-09-h52`. The run was configured as `claude-opus-5-5` (Opus); the serving model may differ. No sub-agents were used, as the assignment asks.

## What was asked
As H51, for six gaps H49 showed: (1) Filipino folk-pop; (2) a general rock record, or why the existing rock records already hold it; (3) soft pop; (4) Dutch feestmuziek; (5) bembé; (6) the Irish ballad. For each, say first whether the literature treats it as a genre of its own and propose only those it does. (7) Noha: a source that dates the form. H48's and H51's records are treated as present.

## What is in this folder
- `genres.proposed.json`: 3 new records in H51's shape (`filipinofolk`, `rock`, `countryirish`) and a revision of H51's `noha` (only `began`, `began_basis` and `definition.window`).
- `parentage.proposed.json`: 6 lines, each with `evidence` and a `note` saying whether a source states the link or it is my judgement.
- `moves.json`: the 7 H49 songs, where each would go and why (3 stay where they are).
- `sources.json`: 57 claims, each with address, a string copied from the raw page text, and `read` 2026-12-09. Three song-level claims reuse H49's quotes (marked "from H49") and were rechecked.
- `evidence-check.json`: `tools/check_evidence.py` on `sources.json`: **57 of 57 found**.
- `build_sources.py`, `build_genres.py`: the scripts that write the files above.

## What was found

| Candidate | Genre of its own in the sources? | Proposed as | Began | Principal parent | Song |
| :- | :- | :- | :- | :- | :- |
| 1 Filipino folk-pop | no; Philippine (lowland) folk music is | `filipinofolk` | 1600 (estimate) | `iberianpop` (judgement) | moves |
| 2 General rock | yes | `rock` | 1965 (estimate) | `rocknroll` | 2 move, 1 arguable |
| 3 Soft pop | only as 1960s sunshine pop | not proposed | – | – | Dido stays `poprock` |
| 4 Dutch feestmuziek | no | not proposed | – | – | no fit; question 2 |
| 5 Bembé | no (a Santería fiesta and a bell pattern) | not proposed | – | – | Celia Cruz stays `son` |
| 6 Irish ballad | no as a popular genre; Country and Irish is | `countryirish` | 1955 (estimate) | `irishshow` | moves, arguable |
| 7 Noha's date | – | `noha` revised | 681 ("said to") | as H51 | – |

### 1. Filipino folk-pop: not a genre. Philippine lowland folk song (`filipinofolk`) is proposed
The only place "folk-pop" appears is the song's own English article, which carries a July 2026 warning that it seems to contain text from a language model. The literature treats Philippine folk music as a field, and names within it a "Spanish influenced" tradition of the lowland majority peoples, which "often monopolizes the label of 'Philippine folk music'": metrical romances and dance forms (habanera, jota, fandango, polka, curacha) introduced in the Spanish period, and westernised versions of older tunes (planting songs, lullabies, love songs, serenades). The tree has its serenade (`harana`) and art song (`kundiman`) but no record for the folk song itself. The start, 1600, is my estimate from "the Spanish period of rule"; no source gives a year. Song: Sylvia La Torre, "Waray-Waray" (1954): a 1953 setting by Juan Silos Jr. and Levi Celerio of a traditional melody of Samar and Leyte. Its page also calls it a novelty song.

### 2. General rock (`rock`): proposed
English, French and German Wikipedia all treat rock as one genre: it "originated ... as 'rock and roll'", developed into a range of styles by the mid-1960s, and this "would eventually lead to the umbrella term 'rock' for the genre as a whole". German calls it an Oberbegriff (umbrella term) for styles grown from rock and roll mixed with beat and blues. The tree has rock and roll (1954 to 1960), eras and styles (psych, prog, soft rock, punk, grunge) and national scenes, but no record for the genre itself, so a song filed plain "rock" with no narrower home has nowhere to go. The existing records do not hold these two songs: `poprock` is band pop made for radio, and a Japanese record of 1977 has no Japanese rock record after group sounds (1965 to 1970). This is the same case as hip hop in D69; the difference is that `rocknroll` is a period the sources also treat as a genre of its own, so I propose a new record rather than widening it. The `line` limits it to songs filed plain "rock" when no narrower record (including H33's hard rock, blues rock, folk rock and heartland rock) fits. Start 1965 is an estimate: English says mid-1960s, French "from the 1960s", German "since the end of the 1960s".
Songs: Julie (沢田研二), "勝手にしやがれ" (1977), filed ロック. This move is arguable: H49's Sonnet chose kayōkyoku with high confidence, and the song won the year's Japan Record Award. A Japanese rock record would be the better home; that is a new candidate, not proposed here. Garland Jeffreys, "Matador" (1979 album, filed Rock; no song page).

### 3. Soft pop: not proposed
"Soft pop" redirects on English Wikipedia to sunshine pop, which was "originally called soft pop and soft rock": Los Angeles, mid to late 1960s. That is a genre of its own, but not the one Dido's "Thank You" (2001) is filed under; on her page "soft pop" is a description ("classified as a soft pop song with pop elements"). Dido stays in `poprock`. Sunshine pop is a gap in the tree, but no H49 song needs it.

### 4. Dutch feestmuziek: not proposed
Dutch Wikipedia has no article on feestmuziek (the link on the song's page is red), and a search found only event listings using the word as a label. The song's page files "De bostella" as Nederpop, feestmuziek and bostella. Bostella is a dance made up in Paris in 1965, and the song is a comic duo's Dutch cover of the French dance tune "(Viens danser) la bostella". No record fits it: `levenslied`, where H49's Sonnet put it, is the sentimental song of life's dark side. The nearest genre the sources name is Nederpop, "pop music made by Dutch bands and artists", a national scene like the national hip hop ones. See question 2.

### 5. Bembé: not proposed
Spanish Wikipedia: "El bembé es una fiesta afrocubana para los Orishas". In English it is also the name of a bell pattern (the "standard pattern"). Neither is a genre of popular song. "Burundanga" (recorded in Havana on 15 June 1953) is filed by its Spanish page as guaracha and son montuno, "clasificado por su autor como «bembé»". It stays in `son`, which holds son montuno and runs to 1960.

### 6. Irish ballad: not a popular genre. Country and Irish (`countryirish`) is proposed
"Irish ballad" on English Wikipedia redirects to a list of Irish folk ballads and folk songs, which `celticfolk` already holds. Bridie Gallagher's page says: "Bridie sang mainly ballads or as they later became known as Country and Irish." Country and Irish has its own article: "a musical subgenre in Ireland formed by mixing North American country-style music with Irish influences", which "emerged from Ireland's showband scene". Its first songwriter, Johnny McCauley, sang professionally from 1953 in London; Big Tom and The Mainliners, "the first major contenders in this genre", began in 1966. The tree has no record for it (`country` is early hillbilly; `irishshow` is the dance bands' chart covers). Start 1955 is my estimate. Song: "A Mother's Love's a Blessing" (1956). **The move is arguable**: the song is ten years before the first major act, and the page applies the name only in hindsight.

### 7. Noha's date: still no date for the form itself, but a better-founded start
No source I could reach dates noha as a sung form. What the sources date (all `found`):
- 681: the Tawwabun "are said to have gathered at his grave site on the first anniversary of his death, where they mourned his loss and recited elegies" (Mourning of Muharram).
- Before 735: annual gatherings under Zayn al-Abidin and Sakina (d. 735) "may have" continued, "which also featured Karbala elegies (nawha)". This is the only sentence that names nawha in the early period.
- 963: the first public Karbala processions, in Baghdad on Ashura, with mourners striking their chests.
- Sixteenth century: Urdu marsiya, of which nowheh is a sub-part, in the Deccan.
- 1923: the first Kashmiri nowha, recited at Srinagar.
So I propose 681, marked "said to", in place of 680: it rests on a recitation of elegies, not on the battle. If the lead wants a start that names nawha explicitly, the only one is the period ending 735, which is hedged ("may have"). If it wants the form as recorded and broadcast today, the sources give nothing earlier than the twentieth century for any one tradition (Kashmir, 1923).

## Sources
All 57 quotes are `found` in `evidence-check.json`. The pages:
- English Wikipedia: Philippine folk music, Waray-Waray (song), Rock music, American Boy & Girl, Sunshine pop (reached as Soft pop), Thank You (Dido song), Bell pattern, Country and Irish, Johnny McCauley, Music of Ireland, Big Tom, Bridie Gallagher, List of Irish ballads, Mourning of Muharram, Marsiya, Noha.
- Other Wikipedias: fr Rock; de Rockmusik; ja 勝手にしやがれ (沢田研二の曲); nl De bostella, Bostella, Nederpop, Levenslied; es Bembé, Burundanga (canción).

## What fell short
- **Pages refused to scripts, not worked around**: Encyclopaedia Iranica (403 on its marsia and nowha articles, which would be the best source for noha's history), Britannica's rock article (403), and the Inquirer's two articles on "Waray-Waray" (403). The UP Diliman journal article on "Waray-Waray" returned 404.
- **The Waray-Waray article is flagged** on Wikipedia as possibly containing language-model text. Its three quotes are found, but the lead may want a second source for the song's folk origin before moving it.
- **Judgements**: `filipinofolk`'s start (1600) and its parent id; `rock`'s start (1965), origin point (London) and the `britbeat` line's id; `countryirish`'s start (1955), origin point (Castleblayney) and the `nashvillesound` line's id. Each note or `began_basis` says so.
- **Searches were few**: one web search each for feestmuziek, noha's history and Waray-Waray. Wikipedia's search was not used; titles were guessed or taken from links.
- **`filipinofolk` has one genre-level source** (the English Philippine folk music article, itself flagged for weak inline citations). The Tagalog article reached (Tugtuging pambayan) is about folk music in general and was not used.

## Questions for the lead
1. **Rock as a new record or a wider `rocknroll`?** I propose a new `rock` because the sources treat rock and roll as a genre of its own as well as rock's beginning. If the lead prefers D69's hip hop solution, `rocknroll` would be renamed "Rock", lose its end year, and keep rock and roll as a subgenre.
2. **De Bostella has no home.** Options: a Nederpop record (Dutch pop by Dutch artists, from the late 1950s per its article, as the national scenes in H48 and H51), or leave it in `levenslied`, which is wrong for a comic dance novelty.
3. **Julie's "勝手にしやがれ"**: `rock` as filed, or stay in `kayokyoku`? A Japanese rock record (ja Wikipedia has 日本のロック) would settle it; it is not queued.
4. **Noha**: 681 ("said to", elegies at the first anniversary), or the hedged nawha period ending 735, or keep holding it back?
5. **Sunshine pop** is a gap (the original "soft pop"), but no H49 song needs it. Queue it with H37's power pop, or leave it?
