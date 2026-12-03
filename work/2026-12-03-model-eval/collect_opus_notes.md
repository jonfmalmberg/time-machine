# Collection notes

## Netherlands 1977 (c:NL:1977), 5 rows
Source: https://www.top40.nl/bijzondere-lijsten/top-100-jaaroverzichten/1977, the official Nederlandse Top 40 site's "Top 100-Jaaroverzicht van 1977". This is the chart's own year-end list, so it is the primary source.
Quotes are the titles exactly as the page shows them after HTML entities are decoded (the raw HTML writes the apostrophes as `&#039;`, e.g. `&#039;t Smurfenlied`). All five were checked against the fetched page text.
Not confirmed: nothing open. The page is server-rendered and has no bot check.

## Norway 1986 (c:NO:1986), 8 rows (fallback, not a year-end list)
I found no year-end VG-lista list for 1986 that I could fetch. That does not show that none exists on the web:
- norwegiancharts.com (`year.asp`, `yearcharts.asp`) returns a Cloudflare "Just a moment..." bot check (HTTP 403). I did not try to get around it. If a year-end list is online, it is probably there.
- topplista.no (IFPI Norway) is a JavaScript app with no readable archive in its HTML. lista.vg.no now redirects to vg.no/vglista, which has no year-end lists or archive.
- Searches in English and Norwegian turned up no other year-end list.

Because of this I used the fallback: the 1986 number ones, ranked by weeks at number one, from https://en.wikipedia.org/wiki/VG-lista_1964_to_1994 (section "1986"). Wikipedia is secondary, and this section has no citation of its own. Each quote is the full list line as it appears in the page text (for example `Billy Ocean - "When the Going Gets Tough" (8 weeks)`).
Caveats:
- Five songs tie at 4 weeks (Falco, Samantha Fox, Madonna, a-ha, Cutting Crew). I gave all of them rank 4 rather than pick one, so the list has 8 rows.
- The week counts are whole runs at number one, and some runs cross the year boundary. Bob Geldof's "This is the World Calling" is the last number one listed under 1986, so part of its 7 weeks may fall in 1987. Lionel Richie's "Say You, Say Me" (9 weeks, listed under 1985) may have spent some weeks at number one in January 1986, and it is not included. I could not get week-by-week dates to split runs by calendar year, because norwegiancharts.com blocked access.
- The page writes the title as "When the Going Gets Tough". The full single title is "When the Going Gets Tough, the Tough Get Going".

## India 1995 (c:IN:1995), 0 rows
I did not find a trustworthy Geetmala annual list for 1995, and English Wikipedia says no 1995 list was broadcast. https://en.wikipedia.org/wiki/Binaca_Geetmala says the Binaca/Cibaca shows "ran from 1954 to 1994 on Radio Ceylon and then on Vividh Bharati. They also broadcast annual year-end lists from 1954 to 1993."
- The same article has a "Lists of top songs per year" table with one song for 1995 ("Tujhe Dekha Toh", Lata Mangeshkar, Kumar Sanu). That table runs past the show's end date (to 1999 and later), has no source for those years and gives only one song. I did not use it as a 1995 Geetmala list.
- https://en.wikipedia.org/wiki/Binaca_Geetmala_annual_list_1995 does not exist (404). hindigeetmala.net has annual-list pages up to 1983 only. Its binaca_geetmala_1992 to 1995 and cibaca_geetmala_1995 addresses return 404.
- A broader search found only general 1995 song lists, nothing from Geetmala.

## Effort
8 web searches and 22 page fetches (21 by curl, counting probes that returned 403 or 404, plus 1 WebFetch).
