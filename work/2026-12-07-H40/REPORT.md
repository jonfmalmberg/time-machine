# H40: Year lists by script: Czech Republic, Slovakia, Hungary, Uruguay, the Philippines, Thailand

Date 2026-12-07. Branch `helper/2026-12-07-h40`. The run was configured with the model `claude-opus-5-5` (the serving model can differ, and I cannot see which one served each turn). No sub-agents were started: 20 pages were few enough to read in one run.

## What was asked

As H39, for the sources H29 lists for these six countries: run the chart tool on the pages, record what each chart measures with a sentence copied from a page, hand back rows in H38's shape with both evidence checks, and `unverified.json` for rows that fail. The pages that cover a decade are dated by a copy of `tools/wiki_charts.py`, `wiki_charts_decade.py`, that takes the year from the rows, with a diff against the tool. The Philippine page's top-ten tables are kept apart from its number ones in `kind`.

## What is in this folder

- `chart.rows.json`: 1,264 records, one per line: one record per song per year per chart (per month for the Philippine monthly top tens). H39's fields (`cc`, `year`, `year_basis`, `source`, `kind`, `rank`, `weeks`, `dates`, `title`, `title_on_page`, `artist`, `page`, `url`, `quote`, `quote_form`, `section`, `read`), plus `weeks_basis`, which says where `weeks` comes from.
- `unverified.json`: 12 records, Philippine credits with "feat.", each with its check results and reason (see "What fell short", 1).
- `sources.json`: the 18 sources (charts), each with what it measures, the sentences that say so and their check result, the years and the number of records.
- `evidence-check.json`: `tools/check_evidence.py` on every record's quote (`sources.check.json` holds the records as claims): 1,276 of 1,276 found, the 12 unverified included.
- `chart.check.json`: `tools/check_chart_rows.py` on every record: 1,264 found, 12 "artist not found".
- `sources.measure.json` and `evidence-check.measure.json`: the 20 sentences quoted for what the charts measure and which months the pages cover: 20 of 20 found.
- `wiki_charts_decade.py`: the copy of `tools/wiki_charts.py` that dates rows from the page. `wiki_charts_decade.diff`: `diff -u tools/wiki_charts.py wiki_charts_decade.py`.
- `pages.json`: the 20 page titles. `rows.raw.json`: the output of `tools/wiki_charts.py` as it is (1,853 rows). `rows.tool.json`: the output of `wiki_charts_decade.py` on the same pages (1,853 rows), so the two can be compared.
- `read.py` and `make_sources.py`: the scripts that made the records. To rebuild from the repository root: `python3 tools/wiki_charts.py --list work/2026-12-07-H40/pages.json --out work/2026-12-07-H40/rows.raw.json` (fills `.cache/wiki/`), `python3 work/2026-12-07-H40/read.py` (writes `rows.all.json`, deleted before commit because it is `chart.rows.json` and `unverified.json` together), `python3 work/2026-12-07-H40/make_sources.py claims`, then `python3 tools/check_evidence.py work/2026-12-07-H40/sources.check.json --out work/2026-12-07-H40/evidence-check.json`, the same for `sources.measure.json` into `evidence-check.measure.json`, `python3 tools/check_chart_rows.py work/2026-12-07-H40/rows.all.json --out work/2026-12-07-H40/chart.check.json`, and `python3 work/2026-12-07-H40/make_sources.py final`.

## The change to the tool (`wiki_charts_decade.py`)

Only the year rule changed; the table reader, the column names and everything else are as in `tools/wiki_charts.py`. In order:

1. A year written in the row's own date cell ("December 15, 2009", "16 January 2025") is the row's year.
2. Otherwise the last **year row** above it in the same table. On the decade pages the years are not in the dates ("January 20") but in header rows across the table whose every cell reads one year ("2010"). New function `year_row(cells)`; the loop in `rows_of` remembers the last one, and a year row also ends a run, so a song at number one on both sides of a year row gives two rows.
3. Otherwise the year in the page title, as before, except that a decade no longer counts: the title search is `(1[89]\d\d|20\d\d)(?!s)`, so "the 2000s" gives no year instead of 2000.

Each row also carries a new field `year_basis` ("date on the page", "year row in the table", "page title"). New function `row_year(date, section_year, title_year)` holds rules 1 to 3.

One line is only for running the copy from `work/`: `if os.path.basename(ROOT) == 'work': ROOT = os.path.dirname(ROOT)`, so it finds the repository's `.cache/wiki/`. Drop it when moving the change into `tools/`.

On the pages used before (year pages, year-end charts), rule 3 gives the same year as the tool does today unless a date cell names another year. That case occurs on number-one pages whose first row is a run carried over from the previous year: the tool now gives that row the previous year. I have not rerun the old pages to count how often.

## What was found

Rows (records) and distinct songs per country per decade. A song is counted once per decade by title and artist.

| Country, chart | Decade | Rows | Distinct songs |
| :- | :- | -: | -: |
| Czech Republic, Rádio Top 100 Oficiální (airplay), number ones | 2000s (2002–09) | 99 | 96 |
| | 2010s | 167 | 164 |
| | 2020s (to 2026) | 92 | 87 |
| Slovakia, Rádio Top 100 Oficiálna (airplay), number ones | 2000s (2006–09) | 46 | 42 |
| | 2010s | 81 | 77 |
| | 2020s (to 2026) | 92 | 86 |
| Hungary, Mahasz Rádiós Top 40 (airplay), number ones | 2000s (2002–09) | 96 | 92 |
| | 2010s | 144 | 139 |
| | 2020s (to 2026) | 115 | 104 |
| Uruguay, Monitor Latino (airplay), number ones | 2010s (2017–19) | 34 | 30 |
| | 2020s (2020–24) | 58 | 54 |
| Philippines, five number-one charts | 2010s (2017–18) | 20 | 19 |
| | 2020s | 62 | 49 |
| Philippines, monthly genre top tens | 2025 only | 135 | 89 |
| Thailand, Official Thailand Chart (streaming), number ones | 2025–26 | 23 | 22 |

Country totals: Czech Republic 358 rows, 347 songs; Slovakia 219, 205; Hungary 355, 332; Uruguay 92, 83; the Philippines 217, 149; Thailand 23, 22.

**Years with nothing:**
- **Slovakia 2011, 2014 and 2015.** The page itself has no rows for them: "Below are the songs that reached number one on the chart from 2010, 2012 to April 2013 and October 2016 to December 2019." So 2013 covers January to April only. The 2016 table has two rows from February and March (Adele, "Hello"; Justin Bieber, "Love Yourself") before October, though the sentence says the list resumes in October 2016. Slovakia begins in September 2006 ("from September 2006 through December 2009").
- **Philippines 2019, 2020 and 2021.** The page says: "Philippines Hot 100 was discontinued in 2018. There were no music charts in the Philippines until 2022 when Billboard launched Philippines Songs. Philippines Hot 100 was relaunched on July 6, 2024." 2018 has 2 Hot 100 records (January only).
- **Uruguay 2024 has 3 songs, 12 weeks**: "In 2024, in that country, two songs have so far topped the chart." Nothing for 2025 or 2026: no page exists.
- **Czech Republic and Hungary begin in 2002**; Hungary's "first issue was on 13 May 2002". No year from 2002 to 2026 is empty for either.

**The Philippines, by chart** (`source`):
- `ph-hot100`, Philippines Hot 100: 23 records, 2017–18 and 2024–26. Streaming, downloads and video plays (2017–18); streaming and sales (from 2024).
- `ph-top-philippine-songs`, Top Philippine Songs: 9 records, 2024–26. Filipino songs only: "Top Philippine Songs is the country's all-Filipino music chart which focuses exclusively on Filipino songs."
- `ph-songs`, Billboard Philippines Songs: 35 records, 2022–24. Downloads and streaming.
- `ph-philippine-top-20` (4 records), `ph-catalog-chart` (5), `ph-k-pop-top-5` (6): defunct charts, 2017–18. The Philippine Top 20 is the Hot 100's Filipino artists. For the Catalog Chart and the K-Pop Top 5 the page gives only the tables; what they measure and what qualifies for them is not stated (see "What fell short", 3).
- `ph-monthly-<genre>`, monthly top tens for P-Pop, Rock, Hip-Hop, Ballad, R&B, K-Pop and Pop, 2025 only: 135 records, `kind` "Billboard Philippines monthly <genre> top ten", `rank` from the table, `dates` the month from the label above each table ("May 2025"). One record per song per month: a song in two months' tables gives two records. `weeks` is empty for them.

**Weeks.** For the Czech, Slovak, Hungarian, Philippine and Thai pages, each row is a run at number one with the page's weeks for that run. `weeks` is those figures summed over the song's runs that began in that year; a run that crosses New Year counts wholly in the year it began, which is why some years total more than 52 weeks (Czech Republic 2004: 65). The Uruguay pages list every week, so there `weeks` is the number of weekly rows, as in H39. Three week cells are not numbers and give `weeks: null`, with the cell copied in `weeks_basis`: "4+" (Chinaski, "Můj svět", Czech Republic 2002) and "2*" (Shean, "Ako Ang Bagyo", Philippines 2026, current number one on two charts).

**Runs printed on two decade pages.** The first row of the Czech and Slovak 2010s and 2020s pages is the run that was at number one at New Year, dated with its year ("December 22, 2009"). By rule 1 it belongs to the earlier year, and where the earlier page lists the same run (same song, same day) the two are one record. Where the two pages give different weeks for that run, the earlier page's figure is kept: Lady Gaga, "Bad Romance", Slovakia 2009, is 6 weeks on the 2000s page and 10 on the 2010s page. "Sexy Bitch" (Czech Republic, "December 15, 2009") is on the 2010s page only, so it is a 2009 record from that page.

## Pages the tool misread

`tools/wiki_charts.py` read every table on all 20 pages. What it gets wrong for this use:

1. **All nine decade pages** (Czech, Slovak, Hungarian): every row gets the decade's first year (2000, 2010, 2020) from the title. Fixed by the copy, as above.
2. **Philippines Hot 100, Philippines Songs, Official Thailand Chart**: no year in the title, so every row has `year: null` in `rows.raw.json`. The copy takes it from the dates, which on these pages carry the year.
3. **Philippines Hot 100** holds 23 tables. The tool reads 19 of them as songs, among them two statistics tables ("Songs by total number of weeks at number one", "Most total weeks on Philippines Hot 100") whose rows are not weekly results, and a note spanning the first table ("Philippines Hot 100 was discontinued in 2018. …") which it reads as a song whose title and artist are that sentence. `read.py` keeps only the chart tables, by the heading each sits under, and drops the note.
4. **Philippines Songs**: the tool reads the "Most weeks at number one" milestone table as songs. `read.py` drops it.
5. **Hot 100 number-one table**: the first column "#" counts number ones (1st, 2nd …); it is not a chart position. The tool does not read it as one, which is right. On the monthly tables "#" is the rank, and `read.py` reads it there.
6. **All pages**: the tool keeps only the first row of consecutive rows for the same song, and it does not read the weeks column. `read.py` sums the weeks.
7. **Unclosed quote marks in title cells** leave a stray mark: `"Danza Kuduro`, `"Try`, `"Whatever It Takes` (Slovakia), `"Gone, Gone, Gone` (Hungary), `Folded"` (Philippines, R&B monthly). `read.py` drops a lone quote mark. The same fault splits one song into two records in Uruguay 2022: `"Mon Amour" (remix)` one week and `"Mon Amour (remix)` another, by Aitana featuring Zzoilo, give "Mon Amour" and "Mon Amour (remix)". `Hawái (remix)` (Uruguay 2020) has no quote marks, so "(remix)" stays in the title. I kept the page's text in both cases.
8. **Double A-sides**: `"Vadonatúj érzés" / "Daydream"` (Gigi Radics, Hungary 2012) is split into two records, as H39 did. `"One Day / Reckoning Song"` (Asaf Avidan) is one song and stays one title.

## Sources

All read 2026-12-07, as rendered HTML through the Wikipedia API (the tool) and as page text (the checks).
- Czech Republic: https://en.wikipedia.org/wiki/List_of_number-one_songs_of_the_2000s_(Czech_Republic), and the same for the 2010s and 2020s.
- Slovakia: https://en.wikipedia.org/wiki/List_of_number-one_songs_of_the_2000s_(Slovakia), and the same for the 2010s and 2020s.
- Hungary: https://en.wikipedia.org/wiki/List_of_number-one_singles_of_the_2000s_(Hungary), and the same for the 2010s and 2020s.
- Uruguay: https://en.wikipedia.org/wiki/List_of_airplay_number-one_singles_of_2017_(Uruguay), one page a year, 2017 to 2024.
- Philippines: https://en.wikipedia.org/wiki/Philippines_Hot_100 and https://en.wikipedia.org/wiki/Philippines_Songs.
- Thailand: https://en.wikipedia.org/wiki/Official_Thailand_Chart.
What each chart measures is quoted from the opening paragraph (or, for the Philippines, the "Methodology" and section text) of these same pages; the sentences are in `sources.json`.

## What fell short

1. **12 Philippine records are in `unverified.json`.** Every credit with "feat." on the Philippines Hot 100 page ("Dionela feat. Jay R", "Luis Fonsi and Daddy Yankee feat. Justin Bieber", and 10 more) fails the artist check: the page writes "feat." with a template whose hidden data `tools/check_evidence.py` keeps in its page text, between the names. Their quotes (the title cell) are found, and each name in each credit is on the page separately (I checked all 12). They fail only because the whole credit is not one string. They are the Hot 100 number ones "Despacito" (2017), "Havana" (2018), "Sining" (2024), "Since Day One" (2026), the Top Philippine Songs number ones "Sining" (2024), "Palagi" (2024, credited "TJ Monterde solo or feat. KZ Tandingan") and "Since Day One" (2026), and five monthly top-ten entries ("Palagi" and "Sining", each in two months, and "Killin' It Girl"). The same template is why their quotes are the title cell only.
2. **Weak quotes for 11 kept records.** For 1,253 records the quote is the whole table row as the page shows it. For 4 Czech records it is the date, title and artist without the weeks; for 3 (Czech, Hungarian, Philippines Songs) the title and artist; for 4 the title only: "Malotraktorem" (Czech Republic 2003, the artist cell has a link to Czech Wikipedia, "[cs]"), "Back to December (Taylor's Version)" and "Salamin, Salamin" (Philippines Songs) and "Titibo-Tibo" (Philippine Top 20). `quote_form` marks them. All 11 pass the title-and-artist check.
3. **What three kinds of Philippine chart measure is not established.** The page gives no text for the Catalog Chart, the K-Pop Top 5 or the monthly genre charts. Their `measure` in `sources.json` is "not stated on the page". I did not look beyond the page.
4. **Uruguay: the sentence is about Latin America.** "Singles chart Monitor Latino ranks the songs which received the most airplay per week on radio station in Latin America, including Uruguay." The pages are titled for Uruguay and their tables are Uruguay's, but no sentence on them says the chart counts Uruguayan stations only.
5. **The year of a run is the year it began.** A song that reached number one in December counts only in that year, though it led into January. The decade pages give runs, not weeks, so splitting the weeks between the years cannot be done from them.
6. **Spellings differ between rows** and are kept as the page has them; title and artist matching ignores case only. Example: "Love the Way You Lie" and "Love The Way You Lie" (Slovakia 2010) became one record because only case differs.

## Questions for the lead

1. Which Philippine charts count as "heard there"? Top Philippine Songs and the Philippine Top 20 admit Filipino songs or artists only, and the K-Pop Top 5 presumably Korean songs only; the Catalog Chart's rules are not on the page. The monthly genre top tens are a different kind of list (monthly, ten deep, one genre each).
2. Should `tools/check_chart_rows.py` and `tools/check_evidence.py` drop the hidden template data around "feat." from page text? That would let the 12 unverified records pass, and probably others on pages that use the same template.
3. Should a run that crosses New Year also count in the second year? Under H39's rule (the year of the issue date) it does not; for these decade pages that means a song at number one from December to February counts only in December's year.
