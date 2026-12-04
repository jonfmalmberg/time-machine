# H43: Which genre is each chart song: pilot on 300 songs

Date 2026-12-04. Branch `helper/2026-12-04-h43`. The run was configured as `claude-opus-5-5` (Opus). Sub-agents: six Sonnet classifiers for the first opinion (`sonnet`, 50 songs each), three Sonnet classifiers for the second opinion (`sonnet`, 37 or 38 songs each), and three Opus sub-agents (`opus`, 25 songs each) that looked up and settled the open songs. I read every settled answer in full.

## What was asked
Classify 300 songs from `data/links/c/` into our genre set. The songs are chosen by a fixed rule. Sonnet does the first pass. Songs marked low, songs where no genre fits and a random 40 of the rest get a blind second Sonnet opinion. Opus settles the rest, looking songs up where needed. Then judge whether all the year lists can be done this way.

## What is in this folder
- `select.py`: the selection rule, written out and runnable; it writes `songs.json`.
- `songs.json`: the 300 songs (song id, artist, title, year, country, decade, the link's role and scope).
- `brief.md`: the instructions every Sonnet classifier got, word for word.
- `settle_brief.md`: the instructions the Opus settling sub-agents got.
- `genre_list.txt`: the 601 genre ids with names, as given to the settling sub-agents.
- `second_set.json`: which songs got a second opinion and why: every low or none-fits, plus the random 40 drawn with seed 43.
- `settle_list.json`: the 75 songs Opus settled.
- `batches/`: the raw files. `in.N` and `first.N` are the first pass, `in2.N` and `second.N` the second opinion, `settle_in.N` and `settled.N` the Opus settling.
- `assignments.json`: one record per song. It holds `song`, `top`, `next`, `confidence` and `none_fits`. It keeps `first`, plus `second` where there was one. `settled_by` is sonnet, sonnet twice or opus. For opus it adds `opus` with `url`, `quote`, `note` and `missing`.
- `none_fits.json`: the 9 songs no listed genre fits, each with the nearest genre, the genre we lack and the reason.
- `disagreements.json`: 44 songs, each with the first and second Sonnet answers, the final answer, the reason and the source. It holds every song where the two Sonnet opinions differ (23), plus the 21 songs where the two agreed and Opus overruled them.
- `sources.json`, `evidence-check.json`: the 64 quotes Opus recorded and the result of `tools/check_evidence.py` on them: 64 of 64 found.

## The selection rule (in `select.py`)
1. Every song linked in `data/links/c/<CC>/<decade>.json` is a candidate in its country and decade. The decade comes from the file name.
2. The 52 countries share 300 equally: 5 songs each. The remaining 40 go one each to the 40 countries with the smallest `sha1("H43:"+code)`.
3. Within a country with D decades and a quota of k songs, one song comes from each of the k evenly spaced decades, the first and last included. In each decade the songs are ordered by `sha1("H43:"+song id)`, and the first one not already chosen is taken.
4. The year shown is the link's own year. For decade-scoped seed links it is the song's release year if recorded, else the decade.

Result: 159 home, 103 foreign and 38 charted links. By decade: 1940s 36, 1950s 0, 1960s 49, 1970s 30, 1980s 15, 1990s 30, 2000s 39, 2010s 29, 2020s 72. The 2020s are heavy and the 1950s empty because many countries' lists cover only their first and last decades plus a few between. A rule that also spreads songs over decades across countries would even this out.

## What was found
- **Second opinion on the random 40.** The two Sonnet runs gave the same first choice for 38 of 40 songs. For all 40, the first run's choice was in the second run's top three. The two that differed were Ich Troje (Polish pop against Europop) and Petey Pablo, "Freek-a-Leek" (Southern hip hop against crunk). Opus settled both: Polish pop, and crunk, because Lil Jon produced it.
- **Low and none-fits songs.** The first pass marked 71 of 300 songs low and 6 none-fits. 73 songs were one or both, and two from the random 40 were added, so Opus settled 75 in all. Of those 73, the second Sonnet gave the same first choice for 52. **A second Sonnet agreeing does not make a low answer right:** of the 52 agreed answers Opus settled, it changed 21 after looking them up. Examples:
  - Jador is a manele singer, not a rapper.
  - Three Venezuelan songs are merengue, not reggaeton or Latin pop. "Me Vuelves Loco" is "un merengue romántico".
  - Nucci and Devito make trap, not turbo-folk.
  - "Ron y Tabaco" is a cumbia, not a bolero.
  - Lorine Okotie's "Love Medicine" is gospel pop, not dance-pop.
  - "Der Steuersong" parodies The Ketchup Song, so it is rumba flamenca, not schlager.
  - Twenty4tim is an influencer pop singer, not a German rapper.

  Where the two Sonnet opinions differed, Opus sometimes chose neither. N'Klabe is a Puerto Rican salsa group, not Bolivian urban music. Sonia López, "El Ladrón", is porro. The full list is in `disagreements.json`.
- **Who settled what.** In the final file, 187 songs rest on one Sonnet answer (high or medium, no second look). 38 rest on two Sonnet answers that agreed. 75 were settled by Opus. Final confidence: 117 high, 150 medium, 33 low. All 33 low ones are Opus answers where no page described the record itself.
- **Genres used.** 129 genres were used. The largest: soft rock 13, dance-pop 12, reggaeton 12, Latin pop 10, modern trap 9, K-pop 8, Europop 7, British beat 6. Counts for every genre can be read from `assignments.json`.

**Genres that swallowed songs that belong elsewhere:**
- **Soft rock (`softrock`) is the catch-all for any mainstream pop ballad or mid-tempo pop-rock, in any decade.** It holds The Association's "Cherish" (1966, four years before the genre's start date), Clay Aiken (2004), Harry Styles's "Watermelon Sugar" (2020), Mr. Big and The Christians. The set has no genre for mainstream pop or pop-rock outside the dance and teen-pop lines.
- **Modern trap (`moderntrap`, "Atlanta sound") takes all rap from countries with no hip hop genre of their own:** Greece, Croatia and Serbia, Romania, Denmark. Before settling, it also held a manele singer and Brazilian funk.
- **Reggaeton and Latin pop absorb Latin American songs Sonnet does not know.** It guessed reggaeton or Latin pop for Venezuelan merengue, Puerto Rican salsa and Peruvian cumbia-kizomba pop.
- **Dance-pop (`dancepop`) takes uptempo English-language pop of every decade from 1985 on.** Its definition fits that, but it is very wide.

**Genres the songs called for that we do not have** (with the songs, from `none_fits.json` and the settling notes):
- Children's pop: Parchís, 31 Minutos. `doyo` covers Japan only.
- Chinese revolutionary mass song: Liu Bingyi, "我为祖国献石油". Nearest is Soviet mass song.
- Islamic nasheed: Sami Yusuf.
- Cuban carnival conga: Sur Caribe.
- Spoken comedy records: Timm & Gordon. This is probably not music at all (not heard).
- 1960s US orchestral and bubblegum pop: Lou Christie, The Mixtures. Our `bubblegum` id is South African township pop, which makes the name ambiguous.
- Rap metal and rap rock: Dog Eat Dog. H33 already plans "Nu metal and rap rock".
- Folk rock and baroque pop: "Sloop John B" was put under folk revival. H33 plans "Folk rock".
- Mainstream pop and pop-rock ballad, as above.
- National hip hop for Greece, the former Yugoslavia, Romania, Scandinavia and Brazil (Brazilian trap). Each was filed under modern trap.
- South African Afro-pop and Afro-jazz: Bayete, filed under mbaqanga.

**My judgement on doing all the year lists this way:** it can be done, but not with this exact pipeline.
- The year lists hold 25,217 distinct songs. At this pilot's rate, about a quarter (roughly 6,000) would come back low or none-fits.
- The second Sonnet opinion on low songs added little. It agreed with the first 52 times in 73, and Opus still changed 21 of those 52. Two guesses from names agree because they make the same guess.
- **Proposal: drop the second opinion for low songs and send them straight to an Opus web lookup.** Keep a small random second opinion on high and medium answers as a running check. It agreed 38 of 40 times here, but agreement is not accuracy: the lead should score a sample of high and medium answers against known filings before trusting them.
- The Opus lookups took about 7 to 10 minutes per 25 songs, with three sub-agents in parallel. Six thousand would be many runs, so they would need batching by country, where one artist page often settles several songs.
- Fix the soft rock catch-all and the missing national hip hop genres before running at scale. Otherwise thousands of songs land in a genre that is wrong for them.

## Sources
Each of the 64 settled songs with a source has its address and quote in `sources.json`; all 64 are `found` in `evidence-check.json`. The pages are mostly English, Spanish, Romanian, Norwegian, Persian, Japanese, Vietnamese, Portuguese and Turkish Wikipedia articles on the song or artist. Seven are not Wikipedia:
- the UCLA Frontera archive (frontera.library.ucla.edu)
- notjustok.com
- primerahora.com
- tribunadosertao.com.br
- lapatilla.com, metro.pr and buenamusica.com
- diariocorreo.pe and lahiguera.net
- People's Weekly (paper.people.com.cn)
- archivi.ng
- singapore60smusic.blogspot.com
- lex.dk
- oncubanews.com

## What fell short
- **11 settled songs have no source.** No readable page was found for them: 31 Minutos, "WHISKY A LA ROCA", Twenty4tim, Sicario, Cristian Jacobo, Irina Rimes, Theo Rose, Emaa, Victor Leksell, Nika Zorjan and Rıza Tamer. Their genre is Opus's judgement, marked low, with the reason in `opus.note`.
- **About 20 sourced answers rest on a page about the artist, not the record.** The quote shows who the artist is or their usual style. Examples: Grše, Undergrunn, Jador, Bonny Lovy, Mgarimbe and Rogers Sky. Each note says so.
- **Two quotes are infobox genre rows, not prose:** Kentaro Shimizu, "ジャンル 歌謡曲", and Static & Ben El, "Genre Dance-pop reggaeton". Both are found on the rendered page.
- **Some quotes identify the record but say nothing of its sound:** Emilia "Bendición", Sami Yusuf, Melendi, Ich Troje and Marlon Roudette.
- **Two Cuban sites could not be read:** ecured.cu refused the connection and culturacubana.net returned an empty page. Sur Caribe rests on an OnCuba article about the band's work in general.
- **The Dai Dai quote comes from a review on notjustok.com that reads partly promotional.**
- **The 1950s have no songs in the sample, for the reason given under the selection rule.**

## Questions for the lead
1. **Should the full run drop the second Sonnet opinion on low songs and go straight to Opus lookups?** See the judgement above.
2. **Should a mainstream pop and pop-rock genre, and national hip hop genres, exist before the full run?** Today soft rock and modern trap absorb those songs.
3. **Should `bubblegum` be renamed, for example to "Bubblegum (South African township pop)"?** Its id clashes with the US meaning, and The Mixtures could not be put there.
4. **The settling sub-agents flagged three songs as "wrong country" and three as "wrong year". All six are fine in our data.**
   - Emil is Peruvian but charted in Panama. Sonia López is Mexican but charted in Peru. The Mixtures are Australian but charted in New Zealand. Their links are `charted` or `foreign`, not `home`.
   - Lasso, The Boom and Juan Miguel were released the year before their chart year.
   - No correction is needed. They are recorded in the notes only.
5. **Timm & Gordon, "21 go'nat historier", is linked as a `home` song for Denmark in the 1990s, but it is most likely a spoken comedy record.** Should it stay in a song list?
