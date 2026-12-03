# H39: Year lists by script: Netherlands and Norway

Date 2026-12-03. Branch `helper/2026-12-03-h39`. The run was configured with the model `claude-opus-5-5` (the serving model can differ, and I cannot see which one served each turn). No sub-agents were started.

## What was asked

Run `tools/wiki_charts.py` on every Dutch Top 40 number-one page from 1960 to 2026 and on the two Norwegian number-one pages, taking a Norwegian row's year from its date. Record what each chart measures, with a sentence copied from a page that says so. Hand back `chart.rows.json` in H38's shape, `sources.json`, the results of `tools/check_evidence.py` and `tools/check_chart_rows.py` on every row, and `unverified.json` for rows that fail.

## What is in this folder

- `chart.rows.json`: 1,367 rows, one per line: one record per song per year per chart. The fields are those of H38's rows (`cc`, `year`, `year_basis`, `source`, `kind`, `rank`, `weeks`, `title`, `title_on_page`, `artist`, `page`, `url`, `quote`, `read`), plus `dates`, `quote_form` and `section`. Two differences from H38: `weeks` is the number of weeks the song led in that year, a number, where H38 gave a list of week numbers; the list is in `dates` (issue dates for the Dutch rows and the 1994–2008 Norwegian rows, week numbers for the Norwegian rows from 2009). `quote_form` says which cells of the page's row make up the quote. `section` is the heading the Norwegian table sits under.
- `unverified.json`: 49 rows, each with the reason it was left out: 47 from the Dutch pages for 1960 to 1964, and 2 Norwegian rows whose artist credit is not one string on the page. Both cases are explained under "What fell short".
- `sources.json`: the two sources, each with what it measures, the sentences that say so (`measure_quotes`, each with its check result), the years and the number of rows.
- `evidence-check.json`: `tools/check_evidence.py` on every row's quote (`sources.check.json` holds the rows as claims): 1,416 of 1,416 found, the 49 unverified rows included.
- `chart.check.json`: `tools/check_chart_rows.py` on every row (is the title on the page, is the artist on the page): 1,414 found and 2 "artist not found".
- `sources.measure.json` and `evidence-check.measure.json`: the 15 sentences quoted for what the charts measure and for the 1960–1964 question: 15 of 15 found.
- `pages.json`: the 69 page titles given to the tool. `rows.raw.json`: the tool's own output (1,506 rows), kept so its misreadings can be seen.
- `read.py` and `make_sources.py`: the scripts that made the rows. To rebuild from the repository root: `python3 tools/wiki_charts.py --list work/2026-12-03-H39/pages.json --out work/2026-12-03-H39/rows.raw.json`, then `python3 work/2026-12-03-H39/read.py` (writes `rows.all.json`, which I deleted before committing because it is `chart.rows.json` and `unverified.json` together), then `python3 work/2026-12-03-H39/make_sources.py claims`, the two check scripts, and `python3 work/2026-12-03-H39/make_sources.py final`. `read.py` uses the tool's own table reader on the pages the tool cached, and adds the year handling, the week counts and the quotes, which the tool does not provide (see "Pages the tool misread").

## What was found

**Netherlands: the Dutch Top 40, 1965 to 2026, every year, 907 rows.** Every week's number one, collapsed to one record per song per year.

| Decade | Rows | Distinct songs |
| :- | -: | -: |
| 1960s (1965–69) | 81 | 78 |
| 1970s | 168 | 161 |
| 1980s | 179 | 175 |
| 1990s | 145 | 138 |
| 2000s | 160 | 152 |
| 2010s | 111 | 105 |
| 2020s (to 2026) | 63 | 58 |

From 8 to 21 songs a year. No year from 1965 to 2026 is empty.

What it measures (all quoted in `sources.json`, from the English and Dutch Wikipedia articles on the chart): it began on 2 January 1965 on Radio Veronica, "a reliable weekly chart based on Dutch record sales"; until 1999 it was compiled from sales alone ("Tot 1999 werd de Top 40 wekelijks samengesteld alleen op basis van de verkoopcijfers."); airplay has counted since the chart of 10 July 1999; downloads were added from 2006 to 2014; from February 2014 it is "a combination of airplay, streaming, and social media trends".

**Norway: VG-lista, 1994 to 2026, every year, 460 rows.**

| Decade | Rows | Distinct songs |
| :- | -: | -: |
| 1990s (1994–99) | 60 | 59 |
| 2000s | 152 | 149 |
| 2010s | 140 | 130 |
| 2020s (to 2026) | 108 | 100 |

1994 has one row: the list starts on 10 October 1994 with Rednex, "Cotton Eye Joe". Other years have 8 to 22 songs. No year from 1994 to 2026 is empty.

What it measures: the English VG-lista article says "The data is collected by Nielsen Soundscan International and based on the sales in approximately 100 shops in Norway." (the sentence is not dated). The Norwegian article says it is now the 100 most sold and streamed singles of the week, that at first only physical record sales counted, and that downloads and streaming were added in the 2000s and 2010s. It also says that from April 2025 the official IFPI list was published through Nettavisen and Topplista; the 2020s page still cites VG-lista for every week of 2025 and 2026.

**Years.** Dutch rows take their year from the page title (`year_basis: page title`). Norwegian rows take it from the row's own date where the date has a year (318 rows); on the 2016 and 2017 tables, part of the 2018 table and the 2020s page the dates have no year, and the year comes from the year heading the table sits under (144 rows). In both cases the year is the year of the issue date. One consequence: a week 53 issued on 1 January counts in the new year. The 2016 table marks its first row "53 (of 2015)"; I counted it in 2016, as its date says, so "Faded" by Alan Walker has 12 weeks in 2016 and 3 in 2015. The 2021 table begins the same way (week 53, 1 January, "Without You") without the mark, and is treated the same.

## Pages the tool misread

`tools/wiki_charts.py` read every table on all 69 pages. What it gets wrong for this use:

1. **List of number-one songs in Norway**: all 395 rows have no year. The title has no year, the 1994–2008 table's date has one but the tool does not use it, and in the weekly tables from 2009 it takes the "Week" column as the date, so no row carries a year. On the 2016 and 2017 tables, and part of 2018, the page's dates have no year at all; only the section heading gives it.
2. **List of number-one singles of the 2020s (Norway)**: all 127 rows get the year 2020, from the decade in the title, and the date field holds the week number.
3. **Dutch pages for 1974, 1978 to 1980, 1982 to 1986, 1988, 1989, 2012 and 2014**: 16 rows "No Top 40 released" (weeks with no chart) are read as songs. `read.py` drops them.
4. **All pages**: the tool keeps only the first week of a run at number one, so the number of weeks is lost. `read.py` counts the weeks from the page.
5. **Two artist cells** carry a link to another language's Wikipedia between the names ("Capow x 2G [no] and Beathoven", "Golfklubb, Dizzy [sv] and Philippe", 2020s Norwegian page, 2022 and 2024). The tool drops the bracket and leaves a double space, so the credit as the tool gives it is not on the page.
6. **A line break in a cell becomes " / "**. On the 1965 page "Letkiss" is credited to "Gudrun Jankis / Stig Rauno" for some weeks and "Gudrun Jankis / Stig Rauno / Dutch Swing College Band" for others, which gives two records for one song. Titles that hold " / " without quote marks around each part stay as one title: "We Love You / Dandelion" (1967), "Candle in the Wind 1997 / Something About the Way You Look Tonight" (1997), "One Day / Reckoning Song" (2012, which is one song). Double A-sides written with quote marks around each part ("We Can Work It Out" / "Day Tripper") are split into two records, as `tools/chart_rows.py` does: 20 records come from such splits.

## Sources

- Dutch Top 40 number ones, one page a year: `https://en.wikipedia.org/wiki/List_of_Dutch_Top_40_number-one_singles_of_<year>`, 1960 to 2026, read 2026-12-03.
- VG-lista number ones: https://en.wikipedia.org/wiki/List_of_number-one_songs_in_Norway and https://en.wikipedia.org/wiki/List_of_number-one_singles_of_the_2020s_(Norway), read 2026-12-03.
- What the charts measure: https://en.wikipedia.org/wiki/Dutch_Top_40, https://nl.wikipedia.org/wiki/Nederlandse_Top_40, https://en.wikipedia.org/wiki/VG-lista, https://no.wikipedia.org/wiki/VG-lista.
- The 1960–1964 question: https://web.archive.org/web/2008/http://www.worldcharts.co.uk/chartfeatures/hol/hol60.htm (the archived copy, captured 20 May 2011, of the only reference on the Dutch 1960–1964 pages).

## What fell short

1. **The Dutch pages for 1960 to 1964 are left out (47 rows, in `unverified.json`).** Each page says "These hits topped the Dutch Top 40 in 1960" (or that year), but the Dutch Top 40 article says the chart "was first published and broadcast on 2 January 1965 by Radio Veronica". The pages' only reference is worldcharts.co.uk's "Holland Number One Hit Singles 1960s"; the live page now returns no text, and its archived copy from 2011 begins at 1965 ("Holland No. 1s - 1960s No. DATE TITLE ARTIST WKS 1965 001 02.01 I Feel Fine Beatles 5"). So which chart these rows come from is not known. The Dutch article says other bodies made charts before 1965, among them the magazine Elsevier and the radio programme Tijd voor Teenagers ("Al lang voor 1965 stelden diverse instanties hitlijsten samen, waaronder het blad Elsevier en het radioprogramma Tijd voor Teenagers."), but nothing ties these pages to either. The rows passed both checks; they are left out only because their chart is unknown.
2. **Two Norwegian rows fail the artist check**, for the reason in "Pages the tool misread", item 5: "Sør-Afrika" (2022) and "Sees igjen" (2024). The songs and weeks are on the page; only the full credit is not one string there.
3. **Weak quotes for 13 rows.** For 1,403 rows the quote is the whole table row as the page shows it (date, title, artist). For 6 rows it is the title and artist only, and for 7 the title only, because the date or artist cell spans several rows on the page, or because of a stray quote mark in the cell (1964, 1974, 2011, 2016, 2022, 2024). `quote_form` marks them. All 13 still pass the title-and-artist check except the two above.
4. **One spelling difference makes two records**: "Jeg glemmer deg aldri" (Norway, 2021) is credited to "Emma Steinbakken" one week and "Emma Steinbacken" another. I kept the page's spellings.
5. **The Norwegian measure sentence in English is undated**, so which years were sales-only is not established from these pages beyond "originally physical sales only, widened in the 2000s and 2010s".

## Questions for the lead

1. The Dutch 1960–1964 rows: leave them out, or keep them marked as an unnamed earlier chart?
2. Norway before October 1994 has no number-one list on English Wikipedia. The VG-lista article links year-end pages that could fill it: "VG-lista 1958" to "VG-lista 1963", and "VG-lista 1964 to 1994". I did not read them. Should they become an assignment?
3. A week 53 issued on 1 January is counted in the new year, following the date. If the site prefers the page's "(of 2015)" mark where there is one, two records change (2015/2016 and 2020/2021).
