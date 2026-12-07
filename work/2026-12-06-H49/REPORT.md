# H49: Classifier pilot 2: the changed method, and an accuracy score

Date 2026-12-06 (the clock read 7 Dec UTC during the run). Branch `helper/2026-12-06-h49`. The run was configured as `claude-opus-5-5` (Opus). Sub-agents: six Sonnet classifiers (`sonnet`, 50 songs each) for the first pass; two Opus lookup sub-agents (`opus`, 25 songs each) for every low or none-fits song; four Opus scoring sub-agents (`opus`, 25 songs each) that found the genre each scored song is filed under. I read every lookup and every scoring row in full and settled each verdict that was not mechanical (listed in `score.py`, `JUDGED`).

## What was asked
300 new songs by H43's rule with a new seed, spread across decades as well as countries. A Sonnet first pass as in H43, giving genre names with ids. Every low or none-fits song goes straight to an Opus web lookup (no second Sonnet). Then score 100 random high and medium answers against the genre a source files the song under: right, near (parent or child on our tree) or wrong.

## What is in this folder
- `select.py`: the selection rule, runnable; writes `songs.json`. Seed "H49"; H43's 300 songs left out; 300 shared equally between the 9 decades, and within a decade each song goes to the country given fewest so far.
- `songs.json`: the 300 songs (34 or 33 per decade, 1940s to 2020s; 2 to 6 per country; 159 home, 112 foreign, 29 charted).
- `genres.used.json`, `genre_list.txt`: the 614 genres used: the 601 in `data/genres.json` plus the 13 records H48 proposed and the lead accepted in D64 (marked `from: H48`), read from branch `helper/2026-12-05-h48`.
- `brief.md`: the classifier brief, word for word (H43's, with names returned beside ids).
- `settle_brief.md`: the Opus lookup brief. `score_brief.md`: the Opus scoring brief (the scorers were not shown the classifier's answer).
- `batches/`: raw files. `in.N`/`first.N` the first pass; `settle_in.N`/`settled.N` the lookups; `score_in.N`/`filed.N` the scoring; `t_*.txt` start and finish times.
- `settle_list.json`: the 50 songs sent to lookup. `score_list.json`: the 100 scored songs, drawn by `sha1("H49:score:"+song id)` from the 250 high and medium answers.
- `assignments.json`: one record per song: `top`, `top_name`, `next`, `confidence`, `none_fits`, `first` (the Sonnet answer), `settled_by` (sonnet or opus), and `opus` (url, quote, about, note) where looked up.
- `none_fits.json`: the 12 songs no listed genre fits after lookup, with the nearest genre and the genre we lack.
- `score.json`: per scored song: Sonnet's answer, the filed genre(s) as the page gives them, our matching ids, level (song, album or artist page), url, quote, verdict, and the basis of the verdict.
- `score.py`: builds `score.json`, `assignments.json` and `none_fits.json` from the batch files, with the verdict rule and every judged verdict and its reason.
- `sources.json`, `evidence-check.json`: 139 quotes (40 from lookups, 99 from scoring); 138 found, 1 no page (below).

## What was found

**The score, 100 high and medium Sonnet answers:**

| Verdict | Count |
| :- | -: |
| right | 64 |
| near (parent or child of the filed genre on our tree) | 15 |
| wrong | 10 |
| no counterpart: the filed genre is not in our list | 10 |
| nothing filed | 1 |

Of the 89 that could be scored: 72% right, 17% near, 11% wrong. By confidence: high 40 right, 6 near, 3 wrong (of 49 scorable); medium 24 right, 9 near, 7 wrong (of 40). Of the 10 with no counterpart, Sonnet picked our nearest genre in 8.

78 of the 100 are filed on a page about the song (65) or its album (13); 22 only on the artist's page. On song and album pages alone, of the 68 scorable: 47 right (69%), 11 near, 10 wrong. Every wrong answer was filed at song or album level; the artist-level filings agree more easily because an artist page gives broad genres (17 right, 4 near, 1 no counterpart).

**The ten wrong answers** (Sonnet's genre, then what the source files):
- dance-pop twice: Mel & Kim "Showing Out" (house); Justin Timberlake "Mirrors" (pop, progressive pop, R&B).
- Russian rock: Uma2rman "Проститься" (album: alternative rock, pop rock).
- Latin pop: Vicentico "Los caminos de la vida" (album: pop rock, ska).
- Punjabi pop: Karan Aujla "Tauba Tauba" (only the film's soundtrack album files a genre: feature film soundtrack, our filmi). Arguable.
- New wave and synth-pop: Grace Jones "I've Seen That Face Before (Libertango)" (tango, reggae, chanson).
- British retro soul-pop: John Newman "Love Me Again" (northern soul, dance-pop, breakbeat).
- Pop rock: Sandie Shaw "Puppet on a String" (Europop, easy listening).
- EDM-pop: Marshmello and Bastille "Happier" (dance-pop, EDM trap). EDM-pop is a grandchild of dance-pop on our tree, so the strict rule says wrong. Arguable.
- Ottoman and Turkish classical: Celal İnce "Mehtaba Sitem", 1941 (a Turkish biography page calls it a tango).

No single genre is wrong more than twice. The pattern: **mainstream pop and dance songs get a neighbouring pop label**, and a song whose style differs from the artist's usual one (Grace Jones's tango, Celal İnce's tango) gets the artist's usual one.

**Soft rock is still used where sources say pop or pop rock.** It was near three times (Gary Puckett "Young Girl" filed pop; George Michael "Careless Whisper" filed pop, soul and others; Elton John "Believe" filed pop rock). With H48's pop rock record in the list, soft rock fell from H43's catch-all to 9 songs in 300, and pop rock and mainstream pop took 21.

**The changed method.** 46 of 300 first answers were low and 13 none-fits; 50 songs in all went to lookup (17%, against 24% in H43). The 2020s sent the most (13), mostly charted songs from Bolivia, Panama, Guatemala, Romania and Croatia with no page about them. Opus changed the genre of 22 of the 50. Examples: Otto Brandenburg's "Søren Banjomus" is a Danish Christmas children's song, not music hall; "Mamad Nabudi" is a Shia noha on a Bushehri mourning melody, not Persian pop; Sonora Palacios's "El caminante" is Chilean cumbia; Carlos Mendes's "Verão" is called a chanson-style song by its page; Bogdan DLP is filed under Romani folk (manele), not Romanian hip hop. Of the 50, 23 rest on a page about the record, 17 on a page about the artist only, and 10 have no source (no readable page found). After lookup: 3 high, 27 medium, 20 low.

**Final file:** 133 high, 147 medium, 20 low; 133 genres used. The largest: pop rock and mainstream pop 21, dance-pop 12, reggaeton 12, soft rock 9, Latin pop 9.

**Genres the songs called for that we lack** (after lookup, `none_fits.json`, and the scoring's no-counterpart rows):
- National hip hop still missing for Finland, Poland and the Netherlands (Fintelligens, Paktofonika, Brainpower), and a general hip hop record after the old-school era (Nelly, filed "hip hop").
- Greek mainstream pop of the 1980s and 1990s (Πωλίνα).
- Chinese socialist-era new folk song and PRC film song (郭颂, 李谷一).
- Shia noha and maddahi (Kouitipour).
- Vietnamese pre-war song (tiền chiến) and diaspora pop (Thái Thanh, Ngọc Lan).
- Filipino folk song in popular arrangement (Sylvia La Torre).
- Sierreño (Virlan García).
- Easy-listening instrumental (Santo & Johnny; also "easy listening" in the Sandie Shaw filing).
- From the scoring: folk rock (planned in H33), general rock (Julie's "勝手にしやがれ", Garland Jeffreys), tropipop (Carlos Vives), dance-rock (Madonna), soft pop (Dido), Dutch feestmuziek (De Bostella), bembé (Celia Cruz).

**Time.** The six Sonnet first-pass agents took 36 to 41 seconds each for 50 songs, all in parallel. The Opus lookups took 8 min 31 s and 8 min 56 s per 25 songs (two in parallel, running beside the four scorers). The Opus scorers took 5 to 7 min per 25 songs. The whole run from first pass to last lookup took about 10.5 minutes of wall time.

## Sources
Every quote is in `sources.json` with its address; 138 of 139 are `found` in `evidence-check.json`. Of the 139, 132 are Wikipedia articles in 21 languages (English 79). The others:
- UCLA Strachwitz Frontera Collection, frontera.library.ucla.edu (Burundanga; no page at the check)
- Cinema Sangeet, cinemasangeet.com (Jab Dil Hi Toot Gaya)
- El Observador, observador.cr (Ednita Nazario, No Pienso Volver)
- South African History Online, sahistory.org.za (Vicky Sampson)
- Biyografiler, biyografiler.com (Celal İnce)
- Diario Las Américas, diariolasamericas.com (Kent & Tony)
- Viberate, viberate.com (Bogdan DLP)

## What fell short
- **The score measures agreement with Wikipedia's infoboxes as much as accuracy.** 94 of the 99 scoring quotes are Wikipedia; infobox genres are broad ("Pop", "Rock") and often list three to six genres, so "right" means Sonnet's answer is one of them. Where a filed name has no exact match, I applied fixed rules in `score.py` (plain "pop" for a country with its own pop record counts as that record; Tin Pan Alley for traditional pop before 1955; Finnish tango inside iskelmä). 28 verdicts are mine, not mechanical; each is listed with its reason. Three are arguable either way: "Tauba Tauba", "Happier", and Vicky Sampson (near, though the only source is an album's award category).
- **22 of the 100 are filed only on the artist's page**, which says what the artist usually plays, not this song.
- **One source could not be checked:** the UCLA Frontera record for "Burundanga" returned HTTP 502 at the evidence check. It is the one scored item with no counterpart for its filed genre (bembé), so it changes no count. Not retried.
- **10 of the 50 lookups have no source:** Ismail Marzuki, 徐小明, 满江 (Chinese Wikipedia rate-limited the sub-agent), Alex Ruiz, Greice Santo, "Viral Pisadinha", Petre Ștefan, Gyzuz, Ache, Amna and Biba. Each is Opus's judgement, low or medium, with the reason in `opus.note`.
- **Some lookup quotes support the decision only partly:** Behm "Frida" rests on the artist's Iskelmä Gaala awards (iskelmä, medium); Golfklubb "Haien kommer" rests on a festmusikk award nomination (EDM, low); "Bloke" is put under pop rock because it parodies a pop rock song; Nikolija and Biba "MDMA" (former Yugoslav hip hop, low) has a page that names the single but not its sound.
- **The 13 H48 genres were taken from the H48 branch, not `data/`**, because D64 accepted them but they are not on `dev` yet. H48's proposed parent links were used for "near".
- **Not compared to H43 on the same songs:** the samples differ, so the drop in lookups from 24% to 17% may be the new genres, the decade spread, or chance.

## Questions for the lead
1. **Is 72% right and 11% wrong good enough for high and medium answers to go in unchecked?** Every wrong answer was medium or high with no flag. Should a random tenth of high and medium answers get an Opus lookup as the running check, instead of the second Sonnet opinion D60 keeps? This sample suggests a Sonnet-to-Sonnet check would not catch these: 8 of the 10 wrong answers were on songs Sonnet said it knew.
2. **Should "near" count as right for the site?** If a song filed pop rock sits under soft rock (its child on our tree), the genre filter still finds it under the parent. The 15 near answers are mostly of that kind.
3. **Should the full run use only song or album pages for scoring**, and treat artist-page filings as unscored? Here they would remove 22 items: 17 right, 4 near and 1 with no counterpart.
4. **The missing genres above:** Finnish, Polish and Dutch hip hop follow D64's pattern for national hip hop. Do they go to a genre proposal assignment like H48 before the full run?
5. **A general hip hop record after the old-school years:** today a 2004 US single filed "hip hop" can go only to pop-rap, Southern hip hop or gangsta rap. Is that intended?
