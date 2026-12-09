# H44: First-pass listener check of "Made there" lists

Date 2026-12-09, branch `helper/2026-12-09-h44`. The run was configured with model `claude-opus-5-5`, which is Opus. Sub-agents:
- six Sonnet (`sonnet`) listeners, one per country with eight cases each, with no web;
- seven Opus (`opus`) researchers who checked the flags on the web (see "What fell short", point 1).

This is a screening, not the registered listener test. None of its scores is a test result.

## What was asked
1. Build the Made there seed lists for 48 country-years the way the page builds them.
2. Have Sonnet listeners judge them with `tests/listener/briefs/place-time.v1.md`, unchanged and with no web.
3. Look up every flagged song on the web and say whether the flag is right, with a page and a quote.
4. Report: how many flags were right, the lists scored 7 or lower, the corrections our data needs, and the songs most often missed.

## What is in this folder
- `survey.py`, `survey.json`: for every year of the six countries, what the built page gives in Made there mode for that one year (it calls `stPrompt()` in `dist/index.html` with Playwright).
- `make_cases.py`: the selection rule (in its docstring). It writes `cases.json`.
- `cases.json`: the 48 cases. Each seed records its song id and whether it comes from the page's own list (`from: "year list"`) or from the page's fill (`from: "fill"`).
- `input/`: exactly what the listeners got. `brief.md` is a byte-for-byte copy of the brief, and there is one `cases_<ISO>.json` per country.
- `results/judge_<ISO>.json`: the six Sonnet result files, unedited.
- `flags_raw.py`, `flags_raw.json`: every flagged seed, with what our data holds for it.
- `lookup/`: the researchers' brief, their inputs (`todo_*.json`) and their outputs (`checked_*.json`).
- `flags.json`: one entry per flagged seed (226). Each entry holds the song id, list, seed position, what was flagged, the verdict (right, wrong or undecided; `verdicts` per flag where they differ), a finding, any data problem, the url, the quote, how it was decided and the evidence-check result.
- `sources.json`, `evidence-check.json`: 186 quotes, all 186 `found` by `tools/check_evidence.py`.
- `missing.json`: the 286 songs the listeners said they missed, as they wrote them. None of them is checked.

## How the cases were chosen
**Countries.** The six most populous by UN WPP 2024 (the 2025 figure in `work/2026-11-23-H6/population.json`), among countries that have year lists from which the page builds a Made there list:
- China, the United States, Indonesia, Nigeria, Brazil and Mexico.
- India is more populous than all of them but is left out. No song in its year lists is marked `home`, so its Made there list is never built from them.

**Years.** A year qualifies when the page's single-year Made there prompt is built from the year list (`era == 'year'`) and the page does not move the request to another year. The eight cases are the qualifying years at positions round(k(n-1)/7):

| Country | Years |
|---|---|
| China | 1988, 1996, 2001, 2006, 2011, 2016, 2021, 2026 |
| United States | 1940, 1952, 1965, 1977, 1989, 2001, 2014, 2026 |
| Indonesia | 2016, 2017, 2019, 2020, 2022, 2023, 2025, 2026 |
| Nigeria | 1970, 1972, 1973, 1975, 1976, 1978, 1979, 2026 |
| Brazil | 1963, 1966, 1971, 1974, 1977, 2011, 2014, 2024 |
| Mexico | 1961, 1964, 1966, 1972, 1975, 1978, 2009, 2012 |

**Seeds.** Each case takes the first 16 of `stPrompt().seeds`, which is what the page puts in the prompt (`PSEEDS`). Where the year's own list is short, the page fills the rest with earlier years' hits, the decade list and genre reference tracks; those are marked `fill`. Case h25 has 13 seeds. All cases are variant A.

## What was found
**Scores (1 to 10):**

| Country | Scores | Mean |
|---|---|---|
| China | 7, 7, 3, 4, 3, 6, 3, 4 | 4.6 |
| United States | 7, 7, 8, 7, 7, 7, 8, 6 | 7.1 |
| Indonesia | 6, 8, 8, 7, 8, 7, 6, 5 | 6.9 |
| Nigeria | 4, 7, 6, 6, 8, 7, 7, 6 | 6.4 |
| Brazil | 4, 8, 7, 6, 7, 5, 3, 5 | 5.6 |
| Mexico | 6, 6, 7, 6, 7, 7, 7, 6 | 6.5 |

**Lists scored 7 or lower: 41 of 48.** Only h11, h15, h18, h19, h21, h29 and h34 scored 8. The lowest:
- 3: h3 China 2001, h5 China 2011, h7 China 2021, h39 Brazil 2014.
- 4: h4 China 2006, h8 China 2026, h25 Nigeria 1970, h33 Brazil 1963.
- 5: h24 Indonesia 2026, h38 Brazil 2011, h40 Brazil 2024.

**Flags.** 226 seeds were flagged, carrying 263 flags (one seed can carry several):

| Flag | Right | Wrong | Undecided |
|---|---|---|---|
| throwback | 83 | 92 | 2 |
| not known | 2 | 49 | 9 |
| later | 0 | 12 | 0 |
| released after the year | 0 | 11 | 0 |
| foreign | 0 | 2 | 0 |
| **All** | **85** | **166** | **11** |

- **Throwback.** 75 of the 83 right throwback flags fall on the page's fill songs, where an older song is expected by design. On songs from the year's own list, 8 throwback flags were right and 42 wrong.
- **The other flags.** Apart from throwback, the listeners were almost never right. Only 2 "not known" flags held: two nanguan pieces by 蔡小月 & 南聲社 in China 1988, whose only release is a 1983 French art-music record. Every "later", "released after" and "foreign" flag was wrong.
- **Most often,** the listener did not know a documented chart hit (East Wind top tens in China, the 1970s Nigerian albums), or counted a song from one or two years before as a throwback.

**What the listeners agree on (their judgement, not checked):**
- **China:** the lists are East Wind and gala names, and miss what young people played: Hong Kong and Taiwan pop, internet songs, short-video hits.
- **All six countries:**
  - The lists lack regional, religious and street scenes: koplo and sholawat in Indonesia, apala, fuji and Igbo highlife in Nigeria, brega and sertanejo in Brazil, norteño in Mexico.
  - The fill songs read as throwbacks.

## Corrections for our data (each with a source in `flags.json`, all quotes found)
**Wrong year:**
- **China:** 我的中国心 (s_9x0tenva4d) is held as 1984; it was first released in 1983, and 1984 is the year of the Spring Festival Gala performance.
- **Indonesia:**
  - Seventeen "Kemarin" (s_ygtc3h2wap): held 2019, released 2016.
  - Fourtwnty "Mangu" (s_ewaqvhcb5k): held 2025, dated 2022.
  - NDX A.K.A. "Tresno Tekan Mati" (s_yje0ep5mpk): held 2025; MusicBrainz gives 2023-12-19 for this recording.
  - .Feast "Nina" (s_f1j0e9wq79): held 2025, released July 2024.
  - Barasuara "Terbuang Dalam Waktu" (s_5vx46m5wsm): held 2025, released 8 August 2023.
  - Pamungkas "Monolog" (s_3evz518yj1): held 2025, released 2018.
  - "Garam & Madu" (s_zm9znnm2dp): held 2025, released 20 December 2024.
- **Brazil:**
  - Celly Campello "Banho de Lua" (s_hjjwf7hj9z): held 1960; the 78 rpm is from July 1959.
  - "Barulho do Foguete" (s_wrg1k6eg99): held 2024; it was in the Brasil Hot 100 top 10 by October 2023.
  - Marília Mendonça "Leão" (s_7g45h9ar2f): held 2023; her version came out on 9 December 2022.
  - Xamã "Malvadão 3" (s_edz0k88mvz): held 2022; it was number one on Spotify Brazil on 31 December 2021.
- **Mexico:** "Sombras" by Javier Solís (s_hxeqtmarj6) is held as 1965 but appears as a seed in the 1964 list.

**No release year held:**
- United States: "Die with a Smile", "Luther", "Birds of a Feather" and "I Had Some Help" (all 2024), and "Lose Control" (2023).
- Nigeria: Shoday and Fola, "Paparazzi" (s_zdepzfmwz0).
- Mexico: Lola Beltrán, "Cucurrucucú Paloma" (s_mwv4mbd2my).

**Names:**
- Mexico: "Muchacha bonita" (s_ykaatax5fa) has a stray " / / " in its artist field.
- Mexico: "Mi corazón es un gitano" (s_wy8ycfnz3t) joins Lupita D'Alessio, who is Mexican, with Nada, the Italian original singer. "Home" fits only the D'Alessio version.
- Brazil: "No Chão Novinha" (s_gqg7gp0gzg) is by Anitta and Pedro Sampaio; we name Pedro Sampaio only.
- Indonesia: "Tabola Bale" (s_wvr71pxr7f) credits "Jacson Zeran"; Wikipedia's 2025 list spells it "Jacson Seran".
- Indonesia: NDX A.K.A. (s_yje0ep5mpk) is stored under a streaming track name; the song is "Tresno Tekan Mati".

**Sources that no longer work:**
- The Wings' "You'll Want Me Back", "Someone Else Will" and "Single Boy", and Original Wings' "Tribute to Spud Nathan", all cite `freeformportland.org/?p=6282`, which now returns 404. A replacement page was found for two of them ("You'll Want Me Back" and "Single Boy"); see `flags.json`.
- thecable.ng ("Ori Mi Ewo Ni Nse") and guardian.ng ("Ota Mi Dehin Lehin Mi") show bot checks to scripts.
- forcedexposure.com ("She's My Choice") returns 403 to scripts.
- The Wikipedia address cited for "Nwanne Awu Enyi" now redirects to the Dr Sir Warrior article.

**One record for two recordings:** King Sunny Adé, "Synchro System" (s_yjgxvxfm8d), covers both the 1974 Nigerian hit and the 1983 Island re-recording.

## What fell short
1. **Who did the web checks.** The assignment says the run checks every flag itself. There were 226 flagged seeds across 176 songs, so the run gave the web checks to seven Opus sub-agents, under the evidence rule in `lookup/brief.md`. The run then:
   - read their reports;
   - merged their results;
   - ran `tools/check_evidence.py` on every quote: 186 of 186 found.

   The run did not re-judge each verdict.
2. **Throwbacks settled from our own data.** 36 throwback flags on fill songs were settled from our own data, not from the web. In 23 of them the page took the song from one of our year lists dated three or more years earlier, and the quote is that list's own evidence. The other 13 have no quote: their only basis is a decade-list release year (`decided_by: "our data, no source quote"`).
3. **Throwbacks for songs that came back.** A throwback is ambiguous for a song released long ago that was a hit again in the list's year or the two before. Examples: "Kemarin" in 2019, Mariah Carey in 2026, "Balada" and "Ai Se Eu Te Pego" in 2014. The researchers marked these flags `wrong` under the brief's rule. The release dates are in each finding, so they can be re-judged.
4. **Unsettled flags.** 11 flags are undecided, among them the five Babatunde Olatunji tracks offered for Nigeria 1970 (not known) and "Sawale".
5. **What `from: "year list"` means.** It marks a seed before the page's `own` boundary. For a thin year, that part also holds the previous year's top three and decade-list songs.

## Questions for the lead
1. **Fill songs from outside the country.** In Made there mode the page fills short lists with genre reference tracks that are not made in the country. China 1988 (h1), seeds 8 to 16, are an example:
   - Teresa Teng and Lo Ta-yu (Taiwan);
   - Li Xianglan (a Japanese national);
   - Zhou Xuan (1930s and 1940s Shanghai);
   - 蔡小月 & 南聲社 (Tainan nanguan).

   Is that intended for "Made there"?
2. **East Wind years (inferred, not quoted).** The China researcher inferred that the East Wind (东方风云榜) rows may be dated by ceremony year. Up to 2019 the ceremonies were held from February to May, and they appear to honour the previous year's songs. For example, 涛声依旧 and 轻轻地告诉你 are 1993 songs honoured at the February 1994 ceremony. If so, every East Wind row is one year late.
3. **US 2026.** Eight of the 16 seeds for US 2026 have sourced dates that make them older than 2026: six 2024 releases, "Lose Control" (2023) and Mariah Carey's 1994 Christmas song. Does the 2026 United States list hold 2026's hits, or an earlier year's? The run did not check the list itself.
