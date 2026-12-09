# Checking listener flags against sources

A synthetic listener (a model with no web) judged playlists of "home-grown" seed songs for one country and year at a time. For some songs it said: `not known` (an ordinary person there and then would not have known it), `foreign` (not from that country), `released after the year`, `later` (only became a hit after that year) or `throwback` (a hit three or more years before that year). Your job is to find out, from sources, whether each flag is right.

## Input
`todo_<ISO>.json`: one entry per song: `artist`, `title`, `song` (our id), `our_data` (where our data has the song: the list, the release year we hold, and for chart rows the source address and quote), and `flags` (each case where it was flagged: the list, the year, what was flagged).

## For each flag
Decide `right`, `wrong` or `undecided`:
- `foreign`: right if the artist is not from the country.
- `released after the year`: right if the song's first release is after the list's year.
- `later`: right if the song only became a hit after the list's year.
- `throwback`: right if the song was released (or was a hit) three or more years before the list's year. Wrong if it was released or a hit in that year or the two before.
- `not known`: right only if a source shows the song was not released there by then or was obscure (e.g. a later reissue of an unreleased recording, a B-side, a regional recording with no wide release). Wrong if a source shows it was a hit, charted, won an award, was a theme song of a widely shown film or TV programme, or was performed on a national broadcast in that country in or before that year. If you can find nothing either way, `undecided`.
Record also, in a short `finding`, what the source says (the release year, the chart, the artist's origin). Where our data looks wrong (wrong year, wrong country, the song not existing as named), say so plainly in `data_problem`.

## Evidence rule (strict; the project's rule is "no made-up data")
1. Use WebSearch or WebFetch only to FIND pages. Never take a quote from them: they reword text.
2. Fetch the page yourself from the shell: `curl -sL -A "time-machine-research/1" "<address>"`. For Wikipedia use the raw wikitext address `https://<lang>.wikipedia.org/wiki/<Title>?action=raw` (any language edition). MusicBrainz: `https://musicbrainz.org/ws/2/...?fmt=json`, one request a second.
3. Copy the supporting string from that raw text character for character: a short exact passage (10 to 200 characters) that on its own shows the fact (e.g. `released = {{Start date|1997}}`, or a sentence). Do not paraphrase, do not join two passages.
4. If a site refuses scripts or shows a bot check, do not get around it; use another page.
5. If nothing can be found, mark `undecided` with url and quote empty. A short honest result is right; never guess.
Spend about two or three fetches per song at most. Do not look for more than one source per flag.

## Output
Write `checked_<ISO>.json`, a JSON list, one object per flag (not per song):
`{"song": id, "artist", "title", "case", "list", "flagged": [...], "verdict": "right|wrong|undecided" (one verdict for the whole flag set; if the flags in one case differ, e.g. throwback right but not known wrong, give `verdicts`: {flag: verdict} too), "finding": "", "data_problem": "" , "url": "", "quote": ""}`
Validate that it loads with python3 and that every flag in the todo file has one entry. Do not write anywhere else. Reply with counts of right, wrong, undecided and the list of data problems.
