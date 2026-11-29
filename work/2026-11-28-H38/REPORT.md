# H38: Chinese-language charts: Hong Kong, Taiwan, mainland China

Date 2026-11-28. Branch `helper/2026-11-28-h38`. The run was configured with the model `claude-opus-5-5` (the serving model can differ and I cannot see which one served each turn). No sub-agents were started.

## What was asked

Year-by-year song lists for Hong Kong, Taiwan and mainland China, from pages a script can read, Chinese Wikipedia first. For each source, record what it measures. Hand back `sources.json` and `chart.rows.json`, with every row passing `tools/check_evidence.py`, and report per country on years covered, songs per year, what is missing and which decades have nothing.

## What is in this folder

- `chart.rows.json`: 10,203 rows, one per line. Each row has `cc`, `year`, `year_basis`, `source`, `kind`, `rank` (null where the source has no rank), `weeks` (weekly charts), `title`, `title_on_page`, `artist`, `page`, `url`, `quote` (copied from the rendered page) and `read`.
- `sources.json`: the 14 sources. Each has the country, what it measures, a `measure_kind` label, the sentence that says how it is measured (`measure_quote`, copied from `measure_url`), the years, the number of rows, and whether our tools read it.
- `sources.check.json` and `evidence-check.json`: the rows as claims for `tools/check_evidence.py`, and its result: 10,203 of 10,203 found.
- `chart.check.json`: `tools/check_chart_rows.py` run on the same rows (is the title on the page, is the artist on the page): 10,203 of 10,203 found.
- `sources.measure.json` and `evidence-check.measure.json`: the 17 sentences quoted for what each source measures, and their check: 17 of 17 found.
- `unverified.json`: empty. No row failed either check.
- `extract.py`, `tables.py`, `sections.py`, `wiki.py`, `make_sources.py`, `survey.py`: the scripts that made the rows. Run `python3 extract.py` and then `python3 make_sources.py` from this folder. `extract.py` writes `chart.rows.all.json`, which `make_sources.py` reads; I deleted it before committing because, with nothing dropped, it is the same as `chart.rows.json`. The scripts get pages through the fetch function of `tools/check_evidence.py`, so a quote comes from the same text the check reads. Pages are cached in `.cache/evidence/`.

## What was found

**Hong Kong is well covered from 1977 to 2026, and most of it is weekly chart data, not awards.** Chinese Wikipedia has one page per chart listing every weekly number one, year by year:

| Source | Years | Rows | What it measures (from the page) |
| :- | :- | -: | :- |
| RTHK Chinese Songs Chart (中文歌曲龍虎榜) weekly number ones | 1977 to 2026 | 2,432 | the ten most popular songs each week (from June 1977); the page does not say how popularity is counted |
| 903 Professional Chart (903專業推介) weekly number ones | 1988 to 2026 | 1,811 | airplay: the 20 Chinese songs played most on Commercial Radio 2 that week |
| Metro Radio Hit Chart (新城勁爆流行榜) weekly number ones | 1991 to 2026 | 1,727 | not stated |
| TVB Jade Solid Gold Chart (勁歌金榜) weekly number ones | 1986 to 2026 | 1,924 | at first: market survey 40%, studio audience vote 30%, committee vote 30% |
| RTHK Top Ten Chinese Gold Songs (十大中文金曲) | 1978 to 2025 | 494 | year-end award: candidates are the songs that reached the RTHK chart's top three (number one before 1993), then market survey, public vote and critics |
| TVB Jade Solid Gold Best Ten (勁歌金曲獎) | 1982 to 2020 | 471 | year-end award drawn from the weekly TVB chart; from 2013, half online vote, half University of Hong Kong poll |
| Commercial Radio Ultimate Song Chart Awards (叱咤樂壇): top song and professional top ten | 1988 to 2025 | 297 | airplay |
| Commercial Radio Ultimate Song Chart Awards: my favourite song, winner and finalists | 1988 to 2025 | 141 | listener vote |
| Metro Radio Metro Hit Awards (新城勁爆頒獎禮) song awards | 1994 to 2025 | 80 | a year-end summary of the weekly Metro chart; one column is an airplay index award |

A weekly-chart row is one song in one year. Its `weeks` lists the week numbers it was at number one, as the page's week column gives them.

Hong Kong songs per year (distinct title and artist across all sources): 1977–79, 19 to 32; 1980s, 42 to 73; 1990s, 80 to 119; 2000s, 103 to 140; 2010s, 126 to 151; 2020s, 123 to 155. No year from 1977 to 2026 is empty. 2026 is a year still in progress.

**Mainland China is thin: one radio station's ten songs a year from 1994, plus seven years of weekly number ones.**

| Source | Years | Rows | What it measures |
| :- | :- | -: | :- |
| Dongfang Billboard (东方风云榜, Shanghai East Radio), ten gold songs per ceremony | 1994 to 2026 (ceremony years) | 330 | a Shanghai radio chart; the page does not say how the ten songs are chosen |
| China Pop Chart (中国歌曲排行榜, Beijing Music Radio), weekly number ones | 2008 to 2014, without 2013 | 255 | from July 2006: 40% votes of radio DJs across China, 30% text-message votes, 30% internet votes |
| Global Chinese Music Chart (全球華語歌曲排行榜), twenty songs | 2001 only | 20 | a chart of stations in Beijing, Guangdong, Shanghai, Hong Kong, Malaysia and Singapore; method not stated |

Songs per year: 10 in most years (Dongfang only); 2008 to 2014 also have one row per chart week (a song at number one for several weeks has several rows), up to 52 a year; 2001 has 30.

**Taiwan is thinnest: a jury award and one song a year.**

| Source | Years | Rows | What it measures |
| :- | :- | -: | :- |
| Golden Melody Awards (金曲獎), song of the year, winner and nominees | 1990 to 1996 and 2006 to 2026 (ceremony years) | 197 | jury. By decision D7 a jury list does not count as heard there |
| Hit FM year-end hundred singles, number one only (from the Hito Music Awards page) | 2003 to 2026 (the page's 年份 column) | 24 | the awards are scored on record-shop sales, downloads and airplay |

Taiwan has nothing a script read for 1997 to 2002 and nothing before 1990. The Golden Melody song award was not given from 1997 to 2005. The page marks the winner with a gold cell (its key says 獲獎者), and the script reads that colour: 26 ceremonies have a winner, and 1991 (the 3rd ceremony) has no gold cell. The 2006 ceremony has four nominees read; the page may list a fifth that did not parse.

**Decades with nothing a script read:** mainland China before 1994; Taiwan before 1990; Hong Kong before 1977 (the RTHK chart page has headings for 1975 and 1976, but the script found no weekly table under them).

## Sources

All on Chinese Wikipedia, read on 2026-11-28 as rendered pages:
- 歷年中文歌曲龍虎榜冠軍歌曲: https://zh.wikipedia.org/wiki/歷年中文歌曲龍虎榜冠軍歌曲
- 歷年903專業推介冠軍歌曲: https://zh.wikipedia.org/wiki/歷年903專業推介冠軍歌曲
- 新城勁爆流行榜: https://zh.wikipedia.org/wiki/新城勁爆流行榜
- 勁歌金榜: https://zh.wikipedia.org/wiki/勁歌金榜
- 十大中文金曲頒獎音樂會十大中文金曲獎: https://zh.wikipedia.org/wiki/十大中文金曲頒獎音樂會十大中文金曲獎
- 勁歌金曲頒獎典禮勁歌金曲獎: https://zh.wikipedia.org/wiki/勁歌金曲頒獎典禮勁歌金曲獎
- 1988年度 to 2025年度叱咤樂壇流行榜頒獎典禮得獎名單 (38 pages, some redirecting to a title without 得獎名單): https://zh.wikipedia.org/wiki/2010年度叱咤樂壇流行榜頒獎典禮得獎名單 and the same for each year
- 新城勁爆頒獎禮: https://zh.wikipedia.org/wiki/新城勁爆頒獎禮
- 中國歌曲排行榜: https://zh.wikipedia.org/wiki/中國歌曲排行榜
- 東方風雲榜: https://zh.wikipedia.org/wiki/東方風雲榜
- 第一屆全球華語歌曲排行榜: https://zh.wikipedia.org/wiki/第一屆全球華語歌曲排行榜
- 年度歌曲獎 (金曲獎): https://zh.wikipedia.org/wiki/年度歌曲獎_(金曲獎)
- Hito流行音樂獎: https://zh.wikipedia.org/wiki/Hito流行音樂獎
- For what each source measures: 中文歌曲龍虎榜, 903專業推介, 十大中文金曲頒獎音樂會, 勁歌金曲頒獎典禮, 叱咤樂壇流行榜頒獎典禮, 全球華語歌曲排行榜 (addresses in `sources.json`)

## What fell short

1. **Quotes are copied from the rendered page, not from the raw wikitext.** The rows are tables, and `tools/check_evidence.py` reads the rendered page, so the quote is a row's cell text joined by spaces. Every quote was found. But `evidence-check.json` was run against pages the extraction had just put in `.cache/evidence/`, so it does not show a fresh fetch. Run the check again with that cache emptied.
2. **The rows were not compared with anything outside Wikipedia.** Wikipedia is the only source. The 903 chart page cites 881903.com and the RTHK pages cite rthk9.rthk.hk (both archived), but I did not fetch them.
3. **Year meaning differs by source** (`year_basis` in each row). Weekly charts: the year of the chart week. RTHK, TVB and Commercial Radio awards: the award year, with the ceremony held early the next year (the RTHK navbox says so). Dongfang and Golden Melody: the ceremony year, which covers songs of the year before. Hito / Hit FM: the page's 年份 column, which may be the ceremony year rather than the chart year; I did not establish which.
4. **Names are not normalised.** Artist and title are kept exactly as the page writes them. So the same singer appears in traditional and simplified characters (張學友 and 张学友), two-character names often carry a space (王 菲, 側 田: 60 rows), and credits are joined with 、, / or ft. No pinyin or English names were added: the pages give none for these rows, and adding them would not be copying.
5. **Three rows take the artist from a merged cell above** (`artist_from_rowspan: true`). Their quote holds the rank, title and composers but not the artist's name. The artist is on the page, and `chart.check.json` confirms it.
6. **Not read: the 903 chart songs of 1988 to 1994.** The yearly Commercial Radio pages for those years list every song each award-winning singer had on the chart (上榜歌曲). That is more chart data, but it is in list form and needs its own reader. The Commercial Radio my-favourite-song award has no rows for 1991 and 1994, and the professional top ten has table rows only from 1995 (with gaps in 1996 and 1997). For 1988 to 1994 there is only the top song, and for 1991 and 1993 not even that.
7. **Not read for the mainland:** the yearly award pages of the Global Chinese Music Chart after 2001 (no per-year pages exist), Music Radio's 中国Top排行榜 (its page lists artist awards only), Tencent Music Entertainment Awards (artist awards only), CCTV-15's 全球中文音樂榜上榜 (its page holds hosts and voting rules, not songs), and QQ Music and Baidu Baike (not tried). The Chinese Wikipedia API answered 429 (too many requests) to this workspace, so pages were found through the wiki's own search page and navigation boxes instead.
8. **Not read for Taiwan:** the full Hit FM year-end hundred (no Wikipedia page found), KKBOX year-end lists (the page has only artists), and 金韵奖 (the campus-folk contest of 1977 to 1984; its page was found but not read).

## Questions for the lead

1. The Global Chinese Music Chart is run by stations in five places. I put its 20 songs under `CN` because the Beijing station leads it. Should it be CN, or a list of its own?
2. Do the Golden Melody nominees belong anywhere? Under D7 a jury list does not count as heard there; the winners alone, 26 songs, might serve as a "notable" list.
3. The weekly number ones are the strongest "heard there" evidence here. Should a song's place in the Hong Kong year list rank by its weeks at number one, summed across the four charts?
4. I found a page `加拿大至HIT中文歌曲排行榜年度總選`: a Canadian Chinese-language chart's year-end lists. It may matter for the owner's Vancouver audience. Should it be an assignment of its own?
