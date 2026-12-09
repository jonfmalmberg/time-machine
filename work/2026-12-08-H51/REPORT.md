# H51: Genres still missing after the second classifier pilot: proposals with evidence

Date 2026-12-08. Branch `helper/2026-12-08-h51`. The run was configured as `claude-opus-5-5` (Opus); the serving model may differ. No sub-agents were used, as the assignment asks.

## What was asked
As H48, for the gaps H49 named: (1) Finnish, Polish and Dutch hip hop; (2) a general hip hop record for the years after old school; (3) Greek pop of the 1980s and 1990s; (4) PRC new folk song and PRC film song; (5) Shia noha; (6) Vietnamese pre-war song and Vietnamese diaspora pop; (7) sierreño; (8) easy-listening instrumental; (9) tropipop; (10) dance-rock. For each, say first whether the literature treats it as a genre of its own, and propose only those it does. H48's 13 records are treated as present.

## What is in this folder
- `genres.proposed.json`: 13 records in H48's shape (`id`, `name`, `region`, `family`, `tradition`, `began`, `began_basis`, `ended`, `origin`, `definition`, `subgenres`, `aliases`, `evidence`; `line` and `note` where needed). Left out on purpose, as in H48: `tier`, `row`, `judgements`, `markers`.
- `parentage.proposed.json`: 30 lines in the shape of `data/parentage.json`, each with `evidence` and a `note` saying whether a source states the link or it is my judgement.
- `sources.json`: 104 claims, each with the address, a string copied from the raw page text, and `read` 2026-12-08. Eleven song-level claims reuse quotes H49 recorded (marked "from H49"); they were rechecked like the rest.
- `evidence-check.json`: `tools/check_evidence.py` on `sources.json`: **104 of 104 found**.
- `moves.json`: the H49 songs that would move, with their present genre and the reason (16 rows).
- `build_sources.py`, `build_genres.py`: the scripts that write the files above.

## What was found

| Candidate | Genre of its own in the sources? | Proposed as | Began–ended | Principal parent | Songs that move |
| :- | :- | :- | :- | :- | -: |
| 1 Finnish hip hop | yes | `finnishhiphop` | 1983 – | `hiphop` | 1 |
| 1 Polish hip hop | yes | `polishhiphop` | 1990 – | `boombap` | 1 |
| 1 Dutch hip hop | yes | `dutchhiphop` (Nederhop) | 1986 – | `boombap` | 1 |
| 2 General hip hop after old school | as the genre itself, with named eras | `hiphopmain` | 1983 – | `hiphop` | 1, arguable |
| 3 Greek pop 1980s–90s | yes, as contemporary laïko | `modernlaiko` | 1981 (estimate) – | `laiko` | 1, and 1 possible |
| 4a PRC new folk song | yes | `xinminge` | 1942 (estimate) – | `guoyue` (judgement) | 1 |
| 4b PRC film song | no | not proposed: H35's revolutionary song record | – | – | 1 goes to H35 |
| 5 Shia noha | yes | `noha` (with maddahi) | 680 (estimate) – | `tilawa` (judgement) | 1 |
| 6a Vietnamese pre-war song | yes | `tienchien` (stand-in for H37) | 1938 – 1954 (estimates) | `chanson` (judgement) | 1 |
| 6b Vietnamese diaspora pop | no; nhạc trẻ is | `nhactre` | 1963 (estimate) – | `yeye` (judgement) | 1 |
| 7 Sierreño | yes | `sierreno` | 1990 (estimate) – | `norteno` | 1 |
| 8 Easy-listening instrumental | no; easy listening is | `easylistening` (stand-in for H34) | 1946 (estimate) – | `tinpan` (judgement) | 2, one a judgement |
| 9 Tropipop | yes | `tropipop` | 1993 – | `vallenato` | 1 |
| 10 Dance-rock | yes | `dancerock` | 1981 – 1999 (estimates) | `synthpop` | 1 |

### 1. Finnish, Polish and Dutch hip hop: proposed, three records
Each has an English Wikipedia article on its own scene, a section in the European hip-hop article, and an article in its own language (Finnish and Dutch; no Polish-language article could be reached, see below).
- **Finnish (`finnishhiphop`)**: first recorded Finnish rap song 1983 (General Njassa, in English); first Finnish-language chart breakthrough 1990 (Raptori, Pääkköset, Nikke T); mainstream from the late 1990s, when, says Finnish Wikipedia, Fintelligens was the first mainstream group to bring Finnish-language rap to the surface. Origin Helsinki: Finnish Wikipedia places the first hip hop parties at Lepakko from the mid-1980s. Song: Fintelligens featuring Petter & Peewee, "Stockholm–Helsinki" (H49 put it under Swedish hip hop because of the guests).
- **Polish (`polishhiphop`)**: "began in 1990" (European hip-hop), "early 1990s" (Polish hip-hop); Warsaw "emerged as a center". Hardcore psychorap, which the article calls a subgenre created by Kaliber 44, goes in `subgenres`. Song: Paktofonika, "Jestem Bogiem".
- **Dutch (`dutchhiphop`)**: hip hop by Dutch-speaking musicians in the Netherlands and Flanders. I set the start at 1986, the year of the first Dutch rap hit (MC Miker G & DJ Sven, "Holiday Rap", in English). Rap in Dutch began in the late 1980s with Osdorp Posse of Amsterdam. If the lead wants the record to mean Dutch-language rap only, the start moves to 1989 (Osdorp Posse's single "Moordenaar"; that date is on the English page but I did not record it as a quote). Song: Brainpower, "Dansplaat".

### 2. A general hip hop record after old school (`hiphopmain`): proposed, with a caveat
The literature does not describe a genre "hip hop after old school". It describes hip hop as one genre with named eras: old school (1973 to 1983), new school (from about 1983), golden age (mid-1980s to mid-1990s), the bling era (late 1990s to mid-2000s), the blog era (late 2000s). Our `hiphop` record is the old-school era only, so there is no record for the genre itself after 1983. `hiphopmain` is that record: hip hop from the new school onward, with the eras named in `subgenres`. Its `line` says when a song goes here: only when its sources file it as plain hip hop and no narrower record (boom bap, gangsta, Southern, pop-rap, trap, a national scene) fits.
**The alternative**: rename `hiphop` to "Hip hop", drop its end year, and make old school a subgenre. That gives the same result without a new id, but changes a record already on the site, so it is the lead's choice.
Song: Nelly featuring Jaheim, "Flap Your Wings" (filed "Hip-hop"). It fits `poprap` just as well by year and club sound, so this move is arguable. No other H49 song needs it.

### 3. Greek pop of the 1980s and 1990s (`modernlaiko`): proposed as contemporary laïko
No source I read describes a "Greek pop" genre. The English Laïko article says contemporary laïko, also called modern laïko or laïko-pop, "emerged as a style in the early 1980s". It is "mainstream Greek laïko music mixed in with modern Western influences, from such international mainstream genres as pop and dance music", and is "Greece's mainstream music". Music of Greece lists Polina as "disco, contemporary laïkó". So the gap is a modern-laïko record: our `laiko` describes only the bouzouki-led tavern song, and lists "Modern laiko" as a subgenre name. If this record is accepted, that subgenre name moves to it.
Songs: Polina, "Ανησυχώ" (1992). Possibly Pantelis Pantelidis, "Άλλη μια ευκαιρία" (2016): his page files him as laïko, so at least he leaves `entekhno`, where H49 put him.

### 4. PRC new folk song: proposed (`xinminge`). PRC film song: not proposed
- **New folk song.** The Chinese Wikipedia article on Chinese folk song (reached at 中国新民歌) has a section 新民歌: from the 1940s in Yan'an, troupes used the national singing style (民族唱法) in newly composed works. After 1949, music education built a "professional national singing style". In the 1990s, with music television, a new type called 新民歌 or 晚会民歌 (gala folk song) appeared. It also quotes a critic, 田青, who says these are not folk songs but "composed songs in folk style". That is what the record is: composed songs on folk tunes, sung in the national style. The 乌苏里船歌 page calls Guo Song's 1962 song "a genuine new Hezhe folk song" and says he first sang it in Beijing at a joint concert of national-style singers. Start 1942 is my estimate: the source says "the 1940s in Yan'an", and the 1942 Yan'an Forum is the dated event after which, says Music of China, folk music was adapted into new songs. The `line` separates it from H35's revolutionary song record: Party, army and revolution songs (marches, mass songs, quotation songs, model opera) go to H35.
- **Film song: not proposed.** No source I read treats PRC film song as a genre. English Wikipedia's Political music in China treats the songs of those years as patriotic and revolutionary music, "the main form of music broadcast on radio and television" until the 1980s. Li Guyi's "边疆泉水清又纯" is a 1978 film song praising the border army, and its page lists it among the 100 patriotic songs of 2009. So it belongs to the patriotic and revolutionary song record H35 is to write. Li Guyi's own page calls her "the first pop singer after the Cultural Revolution", so her songs from 1979 on (乡恋) belong to `shidaiqu`.
- Also noted: 刘慧芳, "让我们荡起双桨" (1955), now `childrenspop`, is a film song on the same list of 100 patriotic songs. It can stay where it is; it is a children's song.

### 5. Shia noha (`noha`): proposed, with maddahi inside it
English Wikipedia: "Noha is a specific genre that commemorates the martyrdom of Husayn ibn Ali". Persian Wikipedia: a literary piece performed with melody, sorrowful and sometimes epic, sung by maddahs at the religious ceremonies of the Prophet's family. Maddahi, the singing of the maddah, has its own article. Its scope is broader (praise as well as mourning), but it is the performance practice of noha in Iran, so I put it in `subgenres` rather than make a second record. **The start, 680, is my estimate**: the Mourning of Muharram article says the bereaved women held the earliest mourning gathering after Karbala, and that the gatherings of the following decades featured Karbala elegies (nawha). No source dates the form itself. Song: Gholamali Kouitipour, "ممد نبودی" (1982), which its page calls a noha on a Bushehri mourning melody.

### 6. Vietnamese pre-war song (`tienchien`): proposed as a stand-in. Diaspora pop: not proposed; nhạc trẻ (`nhactre`) is
- **Pre-war song.** Vietnamese Wikipedia: "the first line of Vietnamese new music with a lyrical, romantic sound, appearing in the late 1930s", in waltz, tango, slow waltz and boston time. It also says the later southern lyrical song and many red-music songs took from it; both links are in `parentage.proposed.json`. The end, 1954, is my estimate from the article's definition (songs before the war of 1945 to 1954, later stretched to some written during it). **H37 has Nhạc tiền chiến in its batch**; this record is the minimum the classifier needs, and H37 should replace it, as H34 replaces `nasheed`. Song: Thái Thanh, "Đêm đông" (its page files it as nhạc tiền chiến).
- **Diaspora pop.** Vietnamese Wikipedia defines nhạc hải ngoại as the music Vietnamese artists make abroad, spanning pre-war song, nhạc vàng, the 1954–1975 love song, nhạc trẻ and more. That is a market, not a genre, so I did not propose it. The songs that need a home are nhạc trẻ: youth pop "appearing in the South in the early 1960s", on electric instruments, influenced by European, American and Japanese music. Overseas, it went on as foreign hits with new Vietnamese lyrics. `nhactre`'s `line` separates it from `nhacvang` (bolero-based sentimental song) and `vpop` (from Vietnam, 1995 onward). Song: Ngọc Lan, "Dòng sông tuổi nhỏ" (1985), a Vietnamese version of "La Maritza". The diaspora article names her among the new singers and among the young singers of foreign songs with Vietnamese lyrics.

### 7. Sierreño (`sierreno`): proposed
English Wikipedia calls it "a subgenre of regional Mexican music ... derived from Norteño", played mainly on guitars (twelve-string and acoustic) and electric bass. It began in the highlands of Sinaloa, Sonora, Chihuahua and Durango, and the infobox dates it to the "Late 20th Century". Diario de Yucatán (28 September 2026) treats it as one of three regional Mexican genres. It is played without the accordion, brass and drums. The start, 1990, is my estimate from "late 20th century"; no source dates a first record. The article lists "Tumbado/Urban sierreño" as a subgenre, so there is a line `sierreno` to `tumbados`. Song: Virlán García, "¿En dónde está tu amor?" (2018). The artist is named among sierreño performers and was nominated for Sierreño Artist of the Year. The song's own sound is not described anywhere I found.
**Note on the candidate's name:** the sources describe sierreño as guitars and bass, not guitar and tuba. The tuba (sousaphone) is among the "less common instruments".

### 8. Easy-listening instrumental: not a genre apart. Easy listening (`easylistening`) is proposed as a stand-in
English Wikipedia's Easy listening says the genre "encompasses instrumental recordings of standards, hit songs, non-rock vocals and instrumental covers". Its instrumental side was the "beautiful music" radio format, which overlaps with mood music. So instrumental easy listening is the larger part of easy listening, not a genre beside it. **H34 has "Easy listening and lounge" in its batch**; this record is the minimum for the classifier, and H34 should replace it. Songs:
- Sandie Shaw (and others), "Puppet on a String" (1967): filed Europop and easy listening on its page. H49 scored Sonnet's pop rock wrong. The Argentine 1967 entry joins several versions, two of them instrumental (Al Hirt, Caravelli).
- Santo & Johnny, "Il padrino" (1972): a steel-guitar instrumental of the Godfather theme. **This is my judgement**: the duo's page files them as rock and roll and instrumental rock, and no page describes this record.

### 9. Tropipop (`tropipop`): proposed
English Wikipedia: a genre "that developed in Colombia in the late 1990s and early 2000s", blending mainly vallenato with salsa, merengue, pop and pop rock. Its roots go back to Carlos Vives's *Clásicos de la Provincia* (1993), and it grew among young musicians in Bogotá. Spanish Wikipedia calls it a subgenre of Latin pop. Song: Carlos Vives, "Volví a nacer" (filed tropipop).

### 10. Dance-rock (`dancerock`): proposed
English Wikipedia: "a dance-infused genre of rock music ... a post-disco genre connected with pop rock and new wave", which "originated in the early 1980s". French Wikipedia, after AllMusic, calls it a genre of the 1980s and 1990s, and that gives the end of 1999, an estimate. Song: Madonna, "Like a Virgin" (filed dance-rock). No other H49 song is filed dance-rock: Michael Jackson's "Black or White" is filed pop rock and new jack swing, and Wham!'s "Wake Me Up Before You Go-Go" is filed dance-pop and bubblegum.

## Sources
All 104 quotes are `found` in `evidence-check.json`. The pages:
- English Wikipedia: Finnish hip-hop, Polish hip-hop, European hip-hop, Dutch hip-hop, Paktofonika, Hip-hop (Hip hop music), Flap Your Wings (song), Laïko, Music of Greece, Pantelis Pantelidis, Music of China, Political music in China, Noha, Maddahi, Mourning of Muharram, Sierreño, Premio Lo Nuestro 2019, Easy listening, Beautiful music, Puppet on a String (Sandie Shaw song), Tropipop, Volví a Nacer, Dance-rock, Like a Virgin (song).
- Other Wikipedias: fi Suomalainen rap (at /wiki/Suomirap) and Stockholm–Helsinki; nl Nederhop and Dansplaat; zh 中国新民歌 (the 新民歌 section of the folk song article), 乌苏里船歌, 郭颂, 边疆泉水清又纯, 李谷一; fa نوحه and ممد نبودی ببینی; vi Nhạc tiền chiến, Đêm đông, Nhạc trẻ, Nhạc hải ngoại, Ngọc Lan (ca sĩ); es Tropipop; fr Dance-rock.
- Other: Diario de Yucatán, "Banda, Norteño y Sierreño: Un Viaje Profundo por las Raíces y Diferencias de la Música Regional Mexicana", 28 September 2026 (yucatan.com.mx).

## What fell short
- **Many parent lines are my judgement.** A source states these: hiphop to hiphopmain, laiko to modernlaiko, tango to tienchien, tienchien to nhacvang and to nhaco, rocknroll to nhactre, norteno to sierreno, sierreno to tumbados, vallenato, latinpop and poprock to tropipop, disco and poprock to dancerock. Where the source names a style in general and I chose the id (dancepop for "pop and dance music", synthpop for "new wave", chanson for "French romantic culture"), the note says so. Every other line is marked as judgement.
- **Several origins are judgements**: modern laïko (Athens), noha (Karbala, the place of the event), pre-war song (Hanoi), nhạc trẻ (Saigon), sierreño (point at Culiacán), easy listening (New York), dance-rock (New York). Each record's `origin.text` says so.
- **Several start years are estimates** from phrases: `modernlaiko`, `xinminge`, `noha`, `tienchien` (and its end), `nhactre`, `sierreno`, `easylistening`, `dancerock` (and its end). `began_basis` says which.
- **The Chinese new folk song record has one genre-level source**: the folk song article's section, plus pages about one song and one singer. It also quotes a critic who says these songs are not folk songs, and I kept that in `sources.json`.
- **Two records are stand-ins for queued work**: `tienchien` for H37, `easylistening` for H34.
- **Few songs move.** Each candidate had one to three songs in H49's sample, and `moves.json` has every one (16 rows, two of them arguable).
- **Pages I could not reach**: Wikipedia's search interface refused my scripted requests (HTTP 429), so I found pages through web search and guessed titles. No Polish-language article on Polish hip hop, no Spanish-language article on sierreño, and no Greek article on Greek pop were found under the titles I tried (404). Chinese Wikipedia has no separate articles under 民族唱法, 民族声乐 or 电影歌曲.
- **The Chinese folk song page was reached at /wiki/中国新民歌**, which shows the 新民歌 section of a longer folk song article. If that address stops resolving, the same text is in that article.

## Questions for the lead
1. **`hiphopmain` or a wider `hiphop`?** The literature treats hip hop as one genre with eras. One option is a new record for the genre after 1983. The other is to rename `hiphop` to the genre as a whole and make old school a subgenre. The classifier gets the same result either way.
2. **Should `dutchhiphop` mean Dutch-language rap only?** Then it starts in 1989, not 1986, and English-language Dutch rap of the 1980s goes to `hiphop` or `boombap`.
3. **Should `noha` carry a start of 680?** No source dates the form; 680 is the event it mourns. It matters only for the place-and-time views.
4. **Two stand-ins**: should `tienchien` and `easylistening` go in now, as `nasheed` did, or wait for H37 and H34?
5. **Other gaps H49 showed that H51 did not list**: Filipino folk song in popular arrangement (Sylvia La Torre, "Waray-Waray", which its page calls Filipino folk-pop); general rock (Julie's "勝手にしやがれ", Garland Jeffreys); soft pop (Dido); Dutch feestmuziek (De Bostella); bembé (Celia Cruz); Irish ballad (Bridie Gallagher, filed "Irish").
