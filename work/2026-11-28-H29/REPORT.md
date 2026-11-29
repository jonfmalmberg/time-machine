# H29: Chart sources for the countries that have none

Date 2026-11-28. Branch `helper/2026-11-28-h29`. The run was configured with the model `claude-opus-5-5` (the serving model can differ and I cannot see which one served each turn). No sub-agents were started.

This run was fired to take H38. H38 already had a branch, `helper/2026-11-28-h38`, handed back earlier today by this same session, so by `work/README.md` step 2 this run took the next open assignment without a branch, H29.

## What was asked

A survey, not data collection. For each country in `data/countries.json` with no year list under `data/scopes/c/<code>/`, most populous first, find what a script could read to say what was popular there by year. Look first at list pages on the Wikipedia of the country's own language, then at English Wikipedia pages we have not read, then at national chart sites. For each source, record the address pattern, the years, one example row copied from the raw page, and what it measures. Say whether `tools/wiki_charts.py` reads it, by trying it on one page. Then rank: which countries can be filled by script now, which need a new reader, which have nothing.

## What is in this folder

- `sources.json`: 23 sources for 16 countries plus one regional chart. Each has the country, the address pattern, the years, what it measures (`measure`, with `measure_quote` copied from the page where the page says it), one `example_row` copied from the rendered page, and the result of `tools/wiki_charts.py` on one page (`reads`, with my class in `class`).
- `sources.check.json` and `evidence-check.json`: the 23 example rows and the 17 measure sentences as claims for `tools/check_evidence.py`, and its result: 40 of 40 found, on a fresh fetch.
- `countries.json`: all 185 countries without a year list, most populous first. Each has its result, the sources found, the English title search run for it, and the local-language searches run for it.
- `countries.todo.json`: the list of 185, worked out from `data/scopes/c/*/` (a country counts as having a year list when any of its scope files contains the words `year list`) and ranked by the 2025 populations in `work/2026-11-23-H6/population.json`.
- `en_titles.json`: the English Wikipedia titles found for each country by the search `intitle:number-one intitle:"<country name>"`.
- `wc/`: the output of `tools/wiki_charts.py` on one page per English source. `wiki_charts.trials.log` is its console output.
- `searches.*.log`: every search run, with the titles it returned.
- Scripts: `w.py` (search and page reading through the Wikipedia API, cached in `.cache/h29/`), `s1.py` to `s5.py` (the searches), `test_wc.sh` (the tool trials), `compile.py` (reads `survey.notes.json`, the notes for each source, and writes `sources.json` and the claims).

## What was found

**Can be filled by script now** (`tools/wiki_charts.py` reads the page as it is):
1. **Netherlands**: Dutch Top 40 number ones. One English page per year, `List of Dutch Top 40 number-one singles of <year>`, 1960 to 2026, 67 pages with none missing. The 1965 page gave 12 rows. What the chart measures was not on the page read.
2. **Norway**: VG-lista number ones, `List of number-one songs in Norway` (395 rows, dates 1994 to 2015) and `List of number-one singles of the 2020s (Norway)`. The year must come from the date, because the title has none.
3. **Uruguay**: Monitor Latino airplay number ones, `List of airplay number-one singles of <year> (Uruguay)`, 2017 to 2024.
4. **Philippines**: Billboard Philippines Hot 100 number ones, 2017 to 2026, measured by streaming, downloads and video plays, and Billboard Philippines Songs, 2022 to 2024. The Hot 100 page also holds top-ten tables, which the tool reads too, so it needs a filter.
5. **Thailand**: Official Thailand Chart (IFPI, streaming), 2025 to 2026 only.
6. **India, foreign songs only**: IMI International Top 20 Singles, 2021 to 2026, measured by streaming.

**Can be filled after a small change to `tools/wiki_charts.py`**: pages that cover a decade, which the tool dates by the decade in the title (every row on the 2000s page gets the year 2000).
7. **Czech Republic**: Rádio – Top 100 (airplay), 2000s to 2020s.
8. **Slovakia**: Rádio – Top 100 (airplay), 2000s to 2020s.
9. **Hungary**: MAHASZ Rádiós Top 40 (airplay), 2000s to 2020s.
10. **Malta**: domestic airplay, 2020s.
11. **Trinidad and Tobago**: Carnival Road March winners, the song played most at the parade's judging points. The tool reads 505 rows but not the year column.

**Needs a new reader:**
12. **India**: Binaca Geetmala, the top Hindi film song of each year, 1953 to 2000, ranked by record sales and listener votes. The tool does not recognise the artist column ("Singer(s)"), and the year is a column, not in the title. This is the only year-by-year Indian source found before 2021.
13. **Israel**: Israeli Annual Hebrew Song Chart, the song of the year, 1969 to 2018 on English Wikipedia, decided mainly by listener votes. The full year-end parades are on eight Hebrew pages, one per decade, in list form.
14. **Vietnam**: Làn Sóng Xanh awards, 1997 to 2025, 27 pages on Vietnamese Wikipedia, with the songs inside prose cells. Billboard Vietnam Hot 100 (2022 on, streaming and downloads) has a two-row header that the tool reads only in part.
15. **Hungary, Hungarian page**: MAHASZ Rádiós Top 40 number ones, a table per year, about 20 years. It is probably the same chart as item 9.
16. **Lebanon**: Official Lebanese Top 20 (radio airplay), 2018 only, with a two-row header.
17. **Philippines**: Awit Awards song of the year, 1969 on. It is a jury award (decision D7), and song and artist share one cell.
18. **Ghana**: Ghana Music Awards, one page per year (seen for 2016, 2019, 2021, 2023, 2024 and 2026), with the nominees inside one cell per category.
19. **Tanzania**: Tanzania Music Awards, five ceremonies, with Category / Artist / Track columns.

**Regional, needs a decision:** The Official MENA Chart (IFPI, streaming), 2022 to 2025, 44 rows that the tool reads, with the decade problem. It covers the Middle East and North Africa as one region. It is the only source found for Egypt, Saudi Arabia, the Emirates, Morocco, Algeria, Iraq and the other 10 MENA countries in the list.

**Nothing found**, after the English title search and the local searches listed in `countries.json`: Pakistan, Bangladesh, Ethiopia, DR Congo, Iran, Kenya, Myanmar, Sudan, Uganda, Afghanistan, Angola, Ukraine, Uzbekistan, Mozambique, Madagascar, Côte d'Ivoire, Cameroon, Nepal, Niger, North Korea, Mali, Burkina Faso, Sri Lanka, Malawi, Zambia, Chad, Kazakhstan, Somalia, Senegal and Ecuador. These are 30 of the 46 most populous. Greece has only album lists. Bulgaria's chart page has no tables. Ukraine's TopHit pages have no tables in Ukrainian, Russian or English. China, Taiwan and Hong Kong were collected in H38 (`work/2026-11-28-H38/`).

## Sources

Every address is in `sources.json` (`address`, `example_url`, `measure_url`). They are English Wikipedia pages, plus one page each on Hungarian and Vietnamese Wikipedia, all read on 2026-11-28.

## What fell short

1. **The local-language search was thin.** Every country got the English title search. Only 117 targeted searches were run, in local languages and in English, chosen by hand for the larger countries (listed per country in `countries.json`). For most of the 150 countries marked "nothing found", the only search was `intitle:number-one intitle:"<English name>"`. That misses titles that use an adjective or another name: it missed the Czech pages, which say "Czech Republic", and would miss anything titled "Dutch", "Turkish" or "Argentine". "Nothing found" means these searches found nothing. It does not mean nothing exists.
2. **Wikipedia's search interface throttled this workspace.** Many searches answered "too many requests" and were retried once. One country (Bahamas) never got an answer, and 8 of the targeted searches in `searches.local.*.log` show `ERROR` and were not retried.
3. **National chart sites (step 3 of the ask) were not tried.** The run stopped at Wikipedia.
4. **The year range is uncertain for some sources.** Carnival Road March years were not counted. The Norway range comes from dates the tool read on one page. The Hungarian page's "about 20 years" is from its table count.
5. **What a chart measures is not established for the Dutch Top 40, VG-lista, Làn Sóng Xanh, Tanzania and Ghana.** The pages read do not say, and I did not look further.
6. **Pages exist that I did not open:** the Hebrew decade pages beyond one, the Lux Style Awards (Pakistan) ceremony pages, Filmfare Best Playback Singer (India, a jury award with the song in the table), and the 金韵奖 page mentioned in H38.

## Questions for the lead

1. Should the MENA chart count for the countries it covers, and which ones? It is one regional streaming chart.
2. Binaca Geetmala gives one song a year for India, 1953 to 2000. It is the only pre-2021 Indian year list found. Is one song a year worth a reader?
3. Should `tools/wiki_charts.py` learn to take the year from a date or year column when the title names a decade or no year? That one change would open the Czech, Slovak, Hungarian, Maltese, MENA, Norwegian and Philippine pages.
