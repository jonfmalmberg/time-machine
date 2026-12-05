# H47: Norway before October 1994

Date 2026-12-05. Branch `helper/2026-12-05-h47`. The run was configured with the model `claude-opus-5-5` (the serving model can differ, and I cannot see which one served each turn). No sub-agents were started.

## What was asked

Read the English pages "VG-lista 1958" to "VG-lista 1963" and "VG-lista 1964 to 1994", and the Norwegian article's own lists if they are fuller. Say first what each list is, with the sentence from the page that says so. Then make rows as H39 did, `weeks` as a number. Hand back `chart.rows.json` in H39's shape, `sources.json`, the results of `tools/check_evidence.py` and `tools/check_chart_rows.py` on every row, and `unverified.json`.

## What each list is

| Page | What it holds | The sentence that says so |
| :- | :- | :- |
| English "VG-lista 1958" to "VG-lista 1962" | Two tables. (1) "Detailed listing of number-one hits in <year>": the number one of every week, by week number. (2) "Top singles of <year>": every single that entered the chart that year, ranked by points, with its highest position. | "This is a complete list of all the singles that entered the VG-lista - the official Norwegian hit-chart - in 1958, which was the first year of the list. 19 singles entered the VG-lista in 1958 altogether and these are all listed below according to how well they have charted over time." (1959, 1961 and 1962 use the same words; 1960 words it slightly differently.) |
| English "VG-lista 1963" | The year's number ones as a list with weeks, then "Top singles of 1963" as above. | "A total of 65 singles appeared on the VG-lista that year and these are all listed below according to how well they have charted over time." |
| English "VG-lista 1964 to 1994" | The number ones of each year, in order, with the weeks at number one. No ranking of all singles. | "This is a summary list of all the top singles in the VG-lista, the official Norwegian hit-chart, from 1964 to 1994." and "For detailed listings week by week for number-one positions from 1995 onwards, see List of number-one songs in Norway." |
| Norwegian "Liste over førsteplasser på den norske singellisten", table "Førsteplasser gjennom tidene" | Every number one since the chart began, one row per run at number one, with the first and last week as year–week ("1958–45", "1959–01") and the weeks at number one. A song that returned to number one has a row for each run, marked "(re)". Each row cites the song's page on vglista.no. | "Tabellen under omfatter samtlige sanger som har toppet VG-lista siden starten i 1958." and "Dersom en sang har toppet listen i flere omganger, er sangen oppført for hver gang den toppet listen." |

What the chart measured: "Hitlisten startet opp i avisen VG i oktober 1958 med en oversikt over de mest solgte singlene i Norge uken i forveien." (Norwegian list page); "The singles chart started as a top 10 chart in week 42 of 1958 and was expanded to a top 20 chart in week 5 of 1995" (English VG-lista article); "Opprinnelig var bare fysisk platesalg inkludert" (Norwegian VG-lista article). So for all of 1958 to 1994 this is a weekly top 10 of record sales.

The "Top singles of <year>" tables are **not year-end charts**. A single is listed under the year it entered, and its points count its whole run, also in later years. Example: "Carolina Moon" by Connie Francis is first in "Top singles of 1958" with 350 points, and its week at number one was week 2 of 1959 (Norwegian list, "1959–02"). No page says how the points are counted; the points link to norwegiancharts.com, which answers scripts with a bot check, so I could not read its method.

The Norwegian list is the fuller source for number ones: it has week numbers for every run from 1958 to today, where the English 1963 and 1964–1994 pages give only a total of weeks under one year. So the number-one rows come from the Norwegian list. The English number ones were read only to compare (below). The English "Top singles" tables, which exist only for 1958 to 1963, are handed back as a second, separate file.

## What is in this folder

- `chart.rows.json`: 384 rows, VG-lista weekly number ones from week 42 of 1958 to week 40 of 1994, one record per song per year, in H39's shape (`cc`, `year`, `year_basis`, `source`, `kind`, `rank`, `weeks`, `dates`, `title`, `title_on_page`, `artist`, `page`, `url`, `quote`, `quote_form`, `section`, `read`). `source` is `no-vglista`, the same id as H39's Norwegian rows, which start at week 41 of 1994 (10 October 1994, Rednex, "Cotton Eye Joe"); the two sets meet without overlap. `dates` holds each run as "1958–45 to 1959–01". Three extra fields: `weeks_on_page` (the page's cell as written), `weeks_span_all_runs` (the calendar weeks all of the song's runs cover) and `weeks_agree` (whether the two match; see "What fell short", item 1).
- `chart.rows.points.json`: 285 rows, the "Top singles of <year>" tables for 1958 to 1963, with `source` `no-vglista-entries`, `rank` (position in the table), `peak` (highest position), `points`, and `weeks` empty. The row counts match the totals the pages state (19, 48, 46, 50, 57, 65).
- `unverified.json`: empty. Every row passed both checks.
- `sources.json`: the two sources, each with what the list is, what it measures, the sentences that say so with their check result, years and row counts; and the sentences that describe the other pages read.
- `evidence-check.json`: `tools/check_evidence.py` on every row's quote (both files; `sources.check.json` holds the rows as claims): 669 of 669 found.
- `chart.check.json`: `tools/check_chart_rows.py` on every row (title and artist on the page): 669 of 669 found.
- `sources.measure.json` and `evidence-check.measure.json`: the 14 sentences quoted in this report: 14 of 14 found.
- `comparison.json`: per year, the number ones on the Norwegian list and not the English pages and the other way round, and where the weeks differ.
- `pages.json`, `fetch.py`, `read.py`, `make_sources.py`: the scripts. To rebuild from the repository root: `python3 work/2026-12-05-H47/fetch.py`, `python3 work/2026-12-05-H47/read.py`, then the steps in `make_sources.py`'s heading (`claims`, the two check scripts, `final`). `read.py` and the `claims` step write `rows.no1.json`, `rows.points.json` and `rows.check.json`, which I deleted before committing because they are the two row files again.

## What was found

**Number ones (`chart.rows.json`): every year from 1958 to 1994 has rows.**

| Decade | Rows | Distinct songs |
| :- | -: | -: |
| 1950s (from week 42 of 1958) | 12 | 11 |
| 1960s | 114 | 105 |
| 1970s | 79 | 70 |
| 1980s | 127 | 118 |
| 1990s (to week 40 of 1994) | 50 | 47 |

From 6 songs a year (1976) to 16 (1965); 1958 has 2 (weeks 42 to 52) and 1994 has 9 (weeks 1 to 40). A song whose run crosses New Year has a record in each year (35 such runs), as H39 counts by issue date. Two double A-sides written «A»/«B» on the page are split into one record per side ("Yellow Submarine"/"Eleanor Rigby", 1966; "Penny Lane"/"Strawberry Fields Forever", 1967); "Baby, I Love Your Way/Freebird Medley" (1989) is one recording and stays one title.

**Singles ranked by points (`chart.rows.points.json`), 1958 to 1963 only:** 1958: 19, 1959: 48, 1960: 46, 1961: 50, 1962: 57, 1963: 65. Every single that entered the chart (then a top 10) in those years, not only number ones. Nothing like it exists on these pages after 1963.

**Years with nothing:** none for number ones from 1958 to 1994; the points tables stop after 1963.

**The English pages agree with the Norwegian list** apart from spelling and these cases (`comparison.json`):
- Different spellings or longer titles on one side: e.g. "Sadness Part 1" (Norwegian) and "Sadeness (Part I)" (English), 1991; "Rose Garden" and "(I Never Promised You a) Rose Garden", 1971; "Forelska i lærer'n" and "Hun er forelska i lærer'n", 1980. I kept the Norwegian page's spellings.
- A run that crosses New Year is listed by the English page sometimes under the first year, sometimes under the second (for example "Buona sera", 1958–1959; "First Time", 1988–1989).
- 1981: the Norwegian list has "Against the Wind" (weeks 29 to 31) and "Six Ribbons" (weeks 32 to 34) by Jon English as two runs; the English page has one entry "Against the Wind"/"Six Ribbons".
- Weeks differ for four songs: "Return to Innocence" (1994) 3 weeks on the Norwegian list, 6 on the English page; "Cat People (Putting Out Fire)" (1982) 8 and 9; "En enkel sang om frihet" (1970–71) "6 (8*)" and 8; "Soley Soley" (1971–72) "6 (7*)" and 7.

**Spelling of credits.** The Norwegian page writes "og" for "&" and "med" for "featuring" ("Engelske skrivemåter som &, remix og feat. er oversatt til norsk med og, remiks og med."), so credits read "Cliff Richard og The Shadows". The rows keep the page's credit; the lead's artist matching needs to treat " og " like " & ".

## Pages the tool misread

`tools/wiki_charts.py` was not run on these pages as a whole: its year handling would date every row by the page title, which has no year (Norwegian list) or a range ("1964 to 1994"). I used only its table reader (the `Tables` class) on the pages' HTML, fetched from the Norwegian and English parse API by `fetch.py`. Its reader does not see the italics the Norwegian page uses for a re-entry's weeks, but each re-entry's title also carries "(re)", which `read.py` uses. The 1963 and 1964–1994 number ones are numbered lists, not tables, so the tool cannot read them at all; `read.py` reads them with a pattern, only for the comparison.

## Sources

- Norwegian list of number ones: https://no.wikipedia.org/wiki/Liste_over_f%C3%B8rsteplasser_p%C3%A5_den_norske_singellisten, read 2026-12-05.
- English annual pages: https://en.wikipedia.org/wiki/VG-lista_1958 to https://en.wikipedia.org/wiki/VG-lista_1963, and https://en.wikipedia.org/wiki/VG-lista_1964_to_1994, read 2026-12-05.
- What the chart measured: https://en.wikipedia.org/wiki/VG-lista, https://no.wikipedia.org/wiki/VG-lista.

## What fell short

1. **Weeks for 14 songs whose run crosses New Year (28 records) are uncertain by one or two weeks.** `read.py` splits a run between years by counting calendar weeks with ISO week numbering. For 21 of the 35 runs that cross New Year, and for every run inside one year, that count equals the page's weeks. For 14 it does not: for 9 the ISO count is one week fewer than the page's, for 5 it is one or two weeks more (for example "Sailing", Rod Stewart, weeks 1975–47 to 1976–11: the page says 18, ISO weeks give 17). Either the chart's own week numbers did not follow ISO in those years, or some weeks had no chart (the page says some weeks at Easter and Christmas had none, and two rows mark this with an asterisk: "6 (8*)", "6 (7*)"). The page does not say which, so I could not place the difference in a year. These records carry `weeks_agree: false`; their year totals are right within two weeks.
2. **The page's own references cannot be checked by script.** Each Norwegian row cites a vglista.no song page; those addresses now show VG-lista's front page, not the song. The other reference, norwegiancharts.com, answers scripts with a bot check, and I did not try to get around it. So the evidence for these rows is the Wikipedia page itself, as for H39.
3. **How the "Top singles" points are counted is not known** (no page says; norwegiancharts.com is behind a bot check).
4. **Nothing before week 42 of 1958.** The chart began then; no list for Norway before it was looked for, since the assignment was VG-lista.

## Questions for the lead

1. The "Top singles of <year>" tables (1958 to 1963): use them as year lists? They give 19 to 65 songs a year where number ones give 2 to 13, but a song's year is the year it entered, and its points include later years.
2. For the 14 runs that cross New Year with uncertain weeks: keep the ISO split, or put the page's total in the first year only?
3. Credits use "og" and "med" for "&" and "featuring". Should the master-table step normalise these, or should a helper rewrite the credits in English form from the English pages where both give the song?
