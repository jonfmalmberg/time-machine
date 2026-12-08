# H45: Taiwan and mainland China: more sources

Date 2026-12-07. Branch `helper/2026-12-07-h45`. The run was configured with the model `claude-opus-5-5` (the serving model can differ, and I cannot see which one served each turn). No sub-agents were started.

## What was asked

A survey of year-by-year song lists for Taiwan and mainland China that a script can read (Chinese Wikipedia pages H38 did not read, then the chart bodies' own sites), with the address pattern, years, what each measures with the sentence that says so, and one example row. Then rows from the best source for each place. Before 1990 (Taiwan) and 1994 (mainland), say what exists even if nothing is readable.

## What is in this folder

- `sources.json`: the survey, 18 sources in H29's shape (`id`, `country`, `source`, `pattern`, `years`, `measure`, `measure_kind`, `measure_quote`, `measure_url`, `example_url`, `example_row`, `reads`, `class`; the two collected sources also have `rows` and `years_with_rows`).
- `chart.rows.json`: 3,967 rows in H38's shape (`cc`, `year`, `year_basis`, `source`, `kind`, `rank`, `title`, `title_on_page`, `artist`, `page`, `url`, `quote`, `read`). Hit FM rows add `album`; gala rows add `performers_on_page`, `programme_type`, `several_titles` and `artist_from_rowspan`.
- `sources.check.json`, `evidence-check.json`: the rows as claims and the result of `tools/check_evidence.py`: 3,982 of 3,982 found. Run on a fresh fetch: I deleted these pages from `.cache/evidence/` before the check.
- `chart.check.json`: `tools/check_chart_rows.py` on the same 3,982 rows: 3,967 found, 15 "artist not found". Those 15 were then taken out of `chart.rows.json` and are in `unverified.json`. The two check files therefore cover 3,982 rows, the rows file 3,967.
- `sources.measure.json`, `evidence-check.measure.json`: the 13 measure sentences and 13 example rows from `sources.json` as claims: 26 of 26 found.
- `unverified.json`: the 15 gala rows held back, each with the check result and why.
- `gala.left_out.json`: gala programme items the reader did not turn into rows (opera and other theatre items whose type also names singing, items naming no singer, the 2015 page with no programme table), so the lead can see the rule's edges.
- Scripts: `extract.py` (both readers; run from this folder), `make_sources.py` (writes `sources.json` and the measure claims), `measures.py` (prints a page's sentences about method, for choosing a quote), `survey.py` and `gala_survey.py` (the survey), `zs.py` (Chinese Wikipedia search through its search page). They reuse H38's `tables.py` and `wiki.py` and the fetch of `tools/check_evidence.py`.

## What was found

**Taiwan: Hit FM's year-end hundred, 1998 to 2025, is the best source, and it is complete.** Hit FM's own site keeps every year's list since 1998 as a plain HTML table, two pages of fifty a year. The site says the list is a listener vote: "由聽眾上網票選出該年度最Hito的前一百首歌曲" (the listeners vote online for the year's hundred most "Hito" songs). It is not airplay. It includes Western, Japanese and Korean songs (736 of 2,800 rows have no Chinese characters in title or artist; only 3 in 2000 and 11 in 2003, against 20 to 38 in other years).

**Mainland China: the CCTV Spring Festival Gala, 1983 to 2026, is the best source for breadth of years**, chosen because it is the only source that reaches before 1994 and runs every year since. It is not a chart: it records what was sung on the year's most watched broadcast. The measure sentence on Chinese Wikipedia: "央视春晚至创办以来一直是中国年度关注度最高、收看人数最多的晚会节目。" Each year's page has a programme table with a type column; the reader keeps items whose type names singing (歌曲, 歌舞, 联唱, 独唱, 合唱, 结束曲 and the like) and drops opera, comedy, dance-only and instrumental items.

**Rows collected:**

| Place | Source | Years | Rows | Songs per year |
| :- | :- | :- | -: | :- |
| Taiwan | Hit FM year-end hundred | 1998 to 2025 | 2,800 | 100 every year, ranked |
| Mainland | Spring Festival Gala songs | 1983 to 2026, without 2015 | 1,167 | 14 to 50, median about 26, unranked |

**Coverage now, with H38:** Taiwan has a year list of a hundred from 1998 to 2025, against one song a year before; 1990 to 1997 still has only the Golden Melody jury list, and before 1990 nothing. The mainland has gala songs for every year from 1983 except 2015, plus H38's Dongfang ten from 1994 and the China Pop Chart weekly number ones of 2008 to 2014.

**Other sources found (details in `sources.json`):**

- Ready to read with the same table reader, small: Tencent Music 由你榜 weekly number ones, September 2018 to 2020 only (122 weeks; streaming and user actions on QQ Music, Kugou, Kuwo, WeSing); Billboard Radio China, Mandarin and Cantonese weekly number ones December 2015 to 2018 and year-end top ten 2016 to 2018 (airplay plus streaming and downloads).
- Readable, method not stated: 全球华语榜中榜 (Channel V China Music Awards) twenty songs of the year, 1994 to 2006, mixing mainland, Hong Kong and Taiwan songs, unranked before 2000.
- Juries, so not "heard there" under D7: Tencent 浪潮榜 (monthly, from November 2020; a committee of about a hundred professionals); 中華音樂人交流協會 ten singles of the year, Taiwan, 1997 to 2021; 音乐风云榜.
- Nothing usable by year: CCTV-15 全球中文音乐榜上榜 (the page lists songs performed in 2014 broadcasts and the voting rules, not the chart); its TVBS Taiwan edition (no songs); KKBOX Music Awards and Music Radio 中国Top排行榜 (artists and albums); g-music 風雲榜 (weekly album sales, no year list); 中国歌曲排行榜 (no years beyond those H38 read).
- KKBOX's year-end hundred for Taiwan (streaming) exists on kma.kkbox.com, but only for the current year, and its songs sit in a JSON array inside a script tag, which `tools/check_evidence.py` strips. No address for past years was found.
- QQ Music's own chart pages (y.qq.com) return an 8-byte page to a script; their content is drawn by script.

**Before 1990 (Taiwan):** found readable only the 金韵奖 campus-folk contest albums of 1977 to 1984 (track lists, one cell per album, on Chinese Wikipedia) and the 金曲龍虎榜 TV chart's year-end tables from 1989, which rank albums, not songs. No list of the Teresa Teng era or of film songs was found on a readable page. **Before 1994 (mainland):** the gala from 1983 is what exists; 中国歌曲排行榜 began in May 1993 but its 1993 lists are not on its page. Nothing before 1983 was found.

## Sources

Read on 2026-12-07.
- Hit FM 年度百首單曲: https://www.hitoradio.com/newweb/chart_2.php?ch_year=1998&pageNum_rsList=0 and the same for each year and page
- 春节联欢晚会 by year: https://zh.wikipedia.org/wiki/1983年中国中央电视台春节联欢晚会 to 2018; https://zh.wikipedia.org/wiki/2019年中央广播电视总台春节联欢晚会 to 2026
- 中央广播电视总台春节联欢晚会 (measure): https://zh.wikipedia.org/wiki/中央广播电视总台春节联欢晚会
- 腾讯音乐由你榜冠军单曲列表: https://zh.wikipedia.org/wiki/腾讯音乐由你榜冠军单曲列表; 腾讯音乐榜: https://zh.wikipedia.org/wiki/腾讯音乐榜
- 公告牌廣播中國歌曲排行榜: https://zh.wikipedia.org/wiki/公告牌廣播中國歌曲排行榜
- 全球华语榜中榜: https://zh.wikipedia.org/wiki/全球华语榜中榜
- 全球中文音乐榜上榜: https://zh.wikipedia.org/wiki/全球中文音乐榜上榜 and (臺灣版)
- 音乐风云榜, 第三届音乐风云榜颁奖盛典, Music_Radio中國Top排行榜, 中国歌曲Top排行榜, 中国歌曲排行榜, 中華音樂人交流協會, 金曲龍虎榜, KKBOX風雲榜, 金韵奖 (all https://zh.wikipedia.org/wiki/<title>)
- KKBOX year-end: https://kma.kkbox.com/charts/yearly?terr=tw&lang=tc&cate=297
- g-music: https://www.g-music.com.tw/pages/gmusic-chart

## What fell short

1. **The gala list is a list of performances, and its artist field is the performer at the gala.** A song sung at the gala by someone other than its original artist carries the gala performer (2009: 《东方之珠》 under a group of eight CCTV singers). Use these rows as "heard in that year", not as credits.
2. **394 gala rows come from medleys** (`several_titles: true`): one programme item with several titles and one performer cell. Each title becomes a row with the whole performer cell as its artist, because the page does not say who sang which. The lead should decide whether to keep these with the artist blank, keep them as they are, or drop them.
3. **The song rule takes a few non-songs.** It goes by the programme type, and some types are loose: 2009 《大河之舞》 (Riverdance, a dance troupe) is typed 歌舞 and was kept. A reading of every gala row by a person or a model would catch these; I did not do it.
4. **Three gala years are thinner or missing.** 2015's page has no programme table (no rows). 2020 and 2022 have no type column; the type is read from the text before the title in the programme cell (歌曲《…》), which worked (23 and 14 rows) but is a different rule.
5. **15 gala rows are held back** (`unverified.json`): where a performer cell names several roles, the reader joins the singers' names, and the joined string is not on the page as one piece, so `check_chart_rows.py` did not find it.
6. **Role labels.** From about 2019 the performer cell names roles (演唱：… 表演：…); the reader keeps the singing roles and falls back to 表演 (performers) when no singing role is named. An item whose cell names only dancers is left out (`gala.left_out.json`).
7. **Archived copies could not be used.** web.archive.org is refused by this workspace's network ("Blocked by egress policy"), so no archived chart page was read or checked; archive.org's availability lookup answered once and then 429.
8. **The Chinese Wikipedia API answered 429** again; pages were found through the wiki's search page instead (`zs.py`), and read as rendered pages.
9. **Not read:** Tencent's own yearly lists (y.qq.com is drawn by script); KKBOX past years; Hit FM before 1998 (the list starts in 1998).

## Questions for the lead

1. The gala is not a chart. Is "sung on the Spring Festival Gala" acceptable as the mainland's "heard there" list for 1983 to 1993, and alongside Dongfang after 1994, or only as a "notable" list?
2. Medley rows (394): keep with the whole performer cell, keep with no artist, or drop?
3. Hit FM's list is a listener vote with foreign songs in it. Should the foreign songs go in as "heard in Taiwan" (as for other countries' charts), or be dropped?
4. Tencent 由你榜 (2018 to 2020) and Billboard Radio China (2015 to 2018) can be read in minutes with the same reader. Should a helper collect them, and should Billboard Radio China's Mandarin list count for the mainland, Taiwan or neither, since it spans both?
5. KKBOX's year-end hundred would give Taiwan a streaming list, but the check script strips script tags where its data sits. Is a change to `tools/check_evidence.py` (read JSON inside a script tag) worth it for one current year?
