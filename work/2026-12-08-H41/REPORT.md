# H41: India and Israel: a reader for two year lists

Date 2026-12-08. Branch `helper/2026-12-08-h41`. The run was configured with the model `claude-opus-5-5` (the serving model can differ, and I cannot see which one served each turn). No sub-agents were started: the pages were few enough to read in one run.

## What was asked

A reader for each of two year lists: Binaca Geetmala (India; year as a column, artist column "Singer(s)", film recorded too; check the last year, since the two Wikipedia articles disagree) and the Israeli Annual Hebrew Song Chart (the English page for the song of the year, then the Hebrew decade pages for the full parades). Record what each measures with the sentence that says so. Hand back as H39, with `film` for India, and the two readers.

## What is in this folder

- `read_binaca.py`: the India reader. Reads English Wikipedia's "Binaca Geetmala" table, and two lists on hindigeetmala.net that English Wikipedia cites as its sources: the full year-end countdown for each year ("Binaca Geetmala Annual List for Year <y>") and the site's list of each year's top song ("Binaca Geetmala Topper - 1953 to 1993").
- `read_israel.py`: the Israel reader. Reads the English "Winners" table and the seven Hebrew decade pages "מצעד הפזמונים העברי השנתי (…)".
- `wiki.py`: fetches Wikipedia pages in any language through the API with the project's user agent, slowly, retrying when the API says it is busy (it did, twice, at the start of the run). `tools/wiki_charts.py` reads English only.
- `make.py`: turns the readers' output into the files below (steps in its first lines).
- `chart.rows.json`: 5,494 records, one per line: one per song per year per list. H39's fields (`cc`, `year`, `year_basis`, `source`, `kind`, `rank`, `weeks`, `dates`, `title`, `title_on_page`, `artist`, `page`, `url`, `quote`, `quote_form`, `section`, `read`), plus `check` (the results below). India adds `film`, `film_year` (the film's year as the site prints it, empty for the Wikipedia table), `music_director`, `lyricist` and `quote2`. Israel adds `label` (the line on the page that names the parade), `parade` (a number per list), `hebrew_year`, `rank_tie` (the Hebrew letter of a shared place, "12א", "12ב") and, for the English table, `title_hebrew`.
- `unverified.json`: 3 records (see "What fell short", 6).
- `sources.json`: the eight lists (`source` values) with what each measures, the years, the number of records, and the sentences that say what is measured with their check results.
- `labels.israel.json`: every Israeli list the reader found, in page order: year, the line that names it, the `source` it was filed under, and which stations the year's text names before the list. This is where to look to change how a list is filed.
- `sources.check.json` and `evidence-check.json`: `tools/check_evidence.py` on every record's quote (6,482 claims: hindigeetmala.net records have two quotes each): 6,481 found, 1 near.
- `chart.check.json`: `tools/check_chart_rows.py` on every record: 5,495 of 5,495 found.
- `sources.measure.json` and `evidence-check.measure.json`: the 20 sentences quoted for what the lists measure: 20 of 20 found.

To rebuild from the repository root: `python3 work/2026-12-08-H41/read_binaca.py`, `python3 work/2026-12-08-H41/read_israel.py` (they write `rows.binaca.json`, `rows.israel.json`, `labels.israel.json`; pages are cached in `.cache/wiki/` and `.cache/hgm/`), `python3 work/2026-12-08-H41/make.py claims`, the two checks as `make.py` lists them, then `python3 work/2026-12-08-H41/make.py final`. The intermediate files were deleted before commit.

## What was found

### India: Binaca Geetmala

**Three lists, not one.** English Wikipedia's table gives one song a year. Its references point to hindigeetmala.net, which has the whole year-end countdown for 1953 to 1983 (12 to 41 songs a year, ten to a page) and its own top-song list for 1953 to 1993. The site answers scripts, has no bot check and gave no refusal on about 110 pages at one request every 1.2 seconds. Every row passed both checks.

| `source` | What it is | Years | Records | Distinct songs |
| :- | :- | :- | -: | -: |
| `in-binaca-annual` | Year-end countdown, hindigeetmala.net | 1953–1983 | 946 | 1950s 155, 1960s 317, 1970s 325, 1980–83 122 |
| `in-binaca-topper` | Top song, English Wikipedia table | 1953–2000 | 48 | 48 |
| `in-binaca-topper-hgm` | Top song, hindigeetmala.net | 1953–1993 | 41 | 41 |

Songs per year in the countdown: 1953 12, 1954 to 1956 16 each, then 30 to 41 (1977 has 41).

**The last year.** The sources disagree, and English Wikipedia disagrees with itself:
- English Wikipedia, first paragraph: "They also broadcast annual year-end lists from 1954 to 1993." and "It was broadcast on Radio Ceylon from 1952 to 1988 and then shifted to the Vividh Bharati Service of All India Radio network in 1989 where it ran until 1994." Its table nevertheless runs to 2000.
- Hindi Wikipedia ("बिनाका गीत माला") ends its table at 1995 and says the programme was closed in its 42nd year: "और कार्यक्रम के 42वें वर्ष में इस कार्यक्रम को बंद कर दिया गया" (from 1952, that is 1993 or 1994).
- hindigeetmala.net's top-song list is titled "1953 to 1993"; its full countdowns stop at 1983 (1984 and 1993 return "not found").
So 1953 to 1993 is what three statements support. The English table's rows for 1994 to 2000 have no source on the page that says the show still ran; they may come from its later incarnations or from elsewhere. They are in `chart.rows.json` like every row that passed the check; the lead decides whether they count.

**The first year.** Hindi Wikipedia: "सन् 1954 से बिनाका गीतमाला काउंट डाउन (count down) कार्यक्रम बन गया और गानों को रेटिंग दिया जाने लगा" (from 1954 it became a countdown and songs were ranked); before that "only 7 songs were played … and songs were not ranked". English: "At its onset in 1952, the programme did not rank songs". Yet all three lists have a 1953 top song and the site has a 12-song 1953 list. The 1953 list is probably compiled later; I could not find who compiled it.

**Where the top-song lists disagree.** Wikipedia and hindigeetmala.net name the same song for every year from 1953 to 1993 except **1979**: Wikipedia "O Saathi Re" (Muqaddar Ka Sikandar), the site "Bhang Kaa Rang, Khai Ke Paan Banaaras Valaa" (Don). In the site's own 1979 countdown "Khai Ke Paan" is 1 and "O Sathi Re" 2. Every other difference is spelling ("Jayen To Jayen Kahan" / "Jaye To Jaye Kahan"), a longer first line ("Mera Joota Hai Japani, Ye Patloon Englishtani"), or the singers listed in another order. The site's top song is the site's number 1 in the countdown in every year 1953 to 1983.

**What it measures** (sentences in `sources.json`, all found): record sales and listener votes, then points. "The songs were initially ranked by a combination of the number of records sold in India and listener votes." "The year-end lists were compiled based on points earned by songs through the year." Hindi Wikipedia adds that voting was later dropped because listeners sent many ballots under false names: "परंतु बाद में यह पता चलने पर कि कई गानों के लिये श्रोतागण फर्जी नामों के अनेक मतपत्र भेज देते हैं, व्होटिंग की पद्धति को समाप्त कर दिया गया". hindigeetmala.net says nothing about how its lists were made or where they come from.

**Film.** Every Indian record has `film`. On the site's lists `film_year` is the film's year in brackets; in the countdowns it is often the year before the list (a 1975 film in the 1976 list), which gives a release year where we have none.

### Israel: the annual Hebrew song parade

**What the pages hold.** The English page has the Song of the Year (and singer, female singer, band and breakthrough of the year) for 1969 to 2018 in one table. The seven Hebrew pages have the full parades from 1969, the first year the Hebrew parade was separate from the foreign one: "בשנה זו גם ב"קול ישראל" הוחלט להפריד בין השירים העבריים ללועזיים ולקיים שני מצעדי פזמונים." For 1963 to 1968 the first Hebrew page has prose only (the top songs named in sentences, in parades that mixed Hebrew and foreign songs), and nothing was collected from it. Until about 2009 there are two parades a year, the public radio's (Kol Yisrael, later Reshet Gimel, then Kan Gimel) and the army radio's (Galei Tzahal, later Galgalatz). From 2017 the pages add many more year-end lists (Media Forest and ACUM airplay, mako and Hitlist, ynet with Radio Tel Aviv, regional radio, Kan Moreshet's Jewish parade, a karaoke site and others).

**How the reader files a list.** Each list is filed under the station named by the last short line before it ("הדירוג של גלי צה"ל לשנה זו:", "המצעד השנתי של גלגלצ ו-ynet:"). A list that starts at a number other than 1 continues the list before it. Lines that only qualify the list ("דירוג מאזיני התחנה לשנה זו", the station's listeners' ranking) are added to the label and do not start a new parade.

| `source` | What it is | Years with a list | Records |
| :- | :- | :- | -: |
| `il-reshet-gimel` | Public radio's parade (Kol Yisrael, Reshet Gimel, Kan Gimel) | 36 years, 1969–2026 | 1,298 |
| `il-galatz` | Army radio's parade (Galei Tzahal, Galgalatz) | 37 years, 1969–2026 | 1,314 |
| `il-unlabelled` | A parade that no line names a station for | 24 lists, 1972–2026 | 852 |
| `il-other` | Other year-end lists, `label` names each | 2017–2026 | 945 |
| `il-songofyear-en` | Song of the Year, English table | 1969–2018 | 50 |

Songs per parade: 20 to 27 in 1969 to 1976; 25 to 31 in 1977 to 1982; from 1983 mostly 40 (the public radio's 1987 has 46 and 1988 50; Galei Tzahal's 1983 to 1985 have 29 or 30, its 1982 list 15; Kan Gimel has 30 in 2017, 2020 and 2022 to 2024 and 20 in 2019). The count per list is in `chart.rows.json` by `parade`.

**The unlabelled parades.** For 1974 to 1981, 1986, 1988 to 1999, and one of the two lists of 1972 and of 2002, the page gives one or two lists and no line saying whose they are. The pages say enough to settle part of this:
- 1987: "גלי צה"ל שידרה בפעם האחרונה את המצעד העברי, ששב רק בשלהי שנות התשעים." (Galei Tzahal broadcast the Hebrew parade for the last time; it returned only at the end of the nineties.) So the single lists of 1988 to 1997 can only be the public radio's.
- 1998: "רשת ג' המשיכה לשדר את המשדר במקביל לזה המחודש של גל"צ." (Reshet Gimel went on alongside the renewed Galatz parade.) The page gives one list for 1998 and one for 1999 and does not say whose.
- 1974 to 1981 and 1986: the page does not say. The year's text names the public radio in every one of these years, and Galei Tzahal as well in 1977, 1979 and 1980; `labels.israel.json` has this per list. Galei Tzahal's own list is given in 1978 and 1979, so the unlabelled list of those years is presumably the public radio's, but no line says so.
- 1972: the Galei Tzahal list is labelled; the other is not.
- 2002: one list is labelled Reshet Gimel, the other is not; the year's text names only Galei Tzahal.
- 2026: the unlabelled list is Hitlist (mako). Its introduction is a sentence, not a short line: "היטליסט - מאקו במצעד השנתי של היטליסט בית מאקו המבוסס על נתוני השמעה …". It belongs in `il-other`.
I did not file any of these by inference.

**The English Song of the Year against the Hebrew parades.** In 46 of 50 years it is the number 1 of a Hebrew parade by the same Hebrew title. The other four are the same song written differently (1976 "רוצי שמוליק" / "רוצי שמוליק קורא לך"; 2002 "דרכנו" / "דרכנו (קאבר)") or English titles with no Hebrew in the cell: 2015 "Golden Boy" and 2018 "Toy", which are Reshet Gimel's number 1 while Galgalatz's is another song. So where the two parades differ, the English table follows the public radio. The English page does not say this.

**What it measures** (all found): the English page, "The annual charts summarize the weekly rankings broadcast during the previous year." and "The results are determined primarily through listeners’ votes, sometimes combined with consideration of weekly chart performance." The method changed: Reshet Gimel from 2013, "לראשונה נערך המצעד ללא השתתפות הצבעות הקהל ברשת ג', אלא על סמך מצעדי הפזמונים השבועיים של התחנה, מצעדי ההשמעות הפנימיים שלה ומצעדי ההשמעות הרשמיים של אקו"ם." (for the first time without listener votes, from the station's weekly parades, its own airplay and ACUM's airplay counts); Kan Gimel 2024, streaming data with Media Forest airplay: "שיטת חישוב תוצאות 30 השירים הגדולים נעשתה לפי נתוני רשתות הסטרימינג המובילות בשילוב נתוני השמעות באדיבות מדיה פורסט." The Media Forest lists are airplay: "המצעד סיכם את נתוני ההשמעות בתחנות הרדיו בשנה החולפת לפי נתוני מדיה פורסט". For Galgalatz I found no sentence of its own.

**The year.** A parade is broadcast on the eve of Rosh Hashanah ("It has been broadcast on radio each year on the eve of Rosh Hashanah since 1969.") and closes the Hebrew year that ends then, from September to September. `year` is the Gregorian year in the section heading ("ה'תש"ל-1970" gives 1970), the year the parade was broadcast; `hebrew_year` keeps the Hebrew year. A song from October 1969 is in the 1970 parade.

## Sources

All read 2026-12-08. Wikipedia pages as rendered HTML through the Wikipedia API (the readers) and as page text (the checks).
- English Wikipedia, "Binaca Geetmala": https://en.wikipedia.org/wiki/Binaca_Geetmala
- Hindi Wikipedia, "बिनाका गीत माला": https://hi.wikipedia.org/wiki/बिनाका_गीत_माला
- hindigeetmala.net, "Binaca Geetmala Annual List for Year <y>", 1953 to 1983: https://www.hindigeetmala.net/geetmala/binaca_geetmala_1953.php and so on, with `?page=2` to `?page=5`
- hindigeetmala.net, "Binaca Geetmala Topper - 1953 to 1993": https://www.hindigeetmala.net/geetmala/binaca_geetmala_topper.php, five pages
- English Wikipedia, "Israeli Annual Hebrew Song Chart": https://en.wikipedia.org/wiki/Israeli_Annual_Hebrew_Song_Chart
- Hebrew Wikipedia, "מצעד הפזמונים העברי השנתי" and its seven decade pages: (ה'תשכ"ג–ה'תשכ"ט), (ה'תש"ל–ה'תשל"ט), (ה'תש"ם–ה'תשמ"ט), (ה'תש"ן–ה'תשנ"ט), (ה'תש"ס–ה'תשס"ט), (ה'תש"ע–ה'תשע"ט), (ה'תש"ף ואילך), at https://he.wikipedia.org/wiki/מצעד_הפזמונים_העברי_השנתי_(…)

## What fell short

1. **India 1984 to 1993 has one song a year.** hindigeetmala.net's full countdowns stop at 1983. I did not look for the later countdowns elsewhere (the English page also cites an archived list for 1964 on lyrics.redkok.in, which suggests other fan pages exist).
2. **Gaps in the Indian countdowns.** In 16 of the 31 years the site's ranks skip a number (1972 lacks 6, 19, 29 and 33; most years lack one), and in three years two songs share a number (1965: the male and the female version of "Jis Dil Me Basa Tha Pyar Tera" are both 1, and two versions of "Ajnabi Tum Jane Pehchane Se Lagte Ho" are both 18; 1967 17; 1969 17, Rafi's and Kishore Kumar's "Tum Bin Jaaun Kahan"). The records are as the site gives them. The site does not say why a number is missing; it may be a song it has no page for.
3. **Who compiled hindigeetmala.net's lists is not stated on the site.** It is a fan site of film songs; English Wikipedia cites it for these lists. Its pages also carry visitors' star ratings and vote counts, which change; the quotes leave them out.
4. **Unlabelled Israeli parades** (above): 852 records whose station the page does not name.
5. **The Israeli pages after 2016 carry many lists of different kinds** (airplay, web votes, a karaoke site, a Hasidic parade). All are in `il-other` with their label; I did not judge which count as "heard there". Some entries there are two songs in one line ("38" ו"חוץ מכדורגל"; four Kan Moreshet entries joined by "+"), kept as one record with the page's text in `title` and `artist`.
6. **Three entries not kept** (`unverified.json`): Galgalatz 1984, number 22, which the page gives as "22. ?"; Galgalatz 2003, number 5, «"התקווה- סאבלימינל ו הצל (סאבלימינל והצל)», where the closing quote mark and the dash are missing so the reader cannot tell title from singer (the song is "התקווה" by Subliminal and HaTzel); and Galgalatz 2021, number 25, "קטן עלינו" by "אמני ישראל", whose quote the check finds only as "near" (the title and singer are found).
7. **Hebrew acronyms.** Titles and names with a gershayim typed as a straight quote mark (נח"ל, חו"ל, ד"ר, י"א) are read correctly after a fix to the reader. Galgalatz 2017 writes one title «יא" 2» and Reshet Gimel the same song «י"א 2»; both are kept as the pages have them.
8. **Israel's English names.** The Hebrew records are in Hebrew only: `title` and `artist` as the Hebrew page writes them. Only the 50 English-table records have a Latin title.

## Questions for the lead

1. Should the English Binaca table's rows for 1994 to 2000 count, given that three statements on the same and related pages end the show's year-end lists in 1993 or 1994?
2. For 1979, which source wins: Wikipedia's top song ("O Saathi Re") or hindigeetmala.net's countdown, which puts it second?
3. May the unlabelled Israeli lists of 1988 to 1997 be filed as the public radio's on the strength of the 1987 sentence that the army radio's Hebrew parade stopped until the late nineties? For 1974 to 1981, 1986, 1998, 1999 and one list each of 1972 and 2002 I found no sentence that says.
4. Which of the `il-other` lists count as "heard there" (D7)? The Media Forest and ACUM lists are airplay by their own description; the others are web votes, station votes or not described.
5. Israel's year runs from September to September and the parade is broadcast at its end. Is `year` the broadcast year (as now), or should the records carry the span?
