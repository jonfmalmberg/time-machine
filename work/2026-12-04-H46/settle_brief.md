# Brief for the settling sub-agents (H46, Opus)

Each item in your input is a genre and a country (`genre_name`, `genre_home`, `genre_years`, `sound`, `place_name`, and `record`, our data's first estimate of the years the genre was present there). Two estimators answered, for that country, whether the genre was **made** there, **widely heard** there, and **had a following** there. For the questions listed in `disputed`, their answers (`opinion_a`, `opinion_b`) disagree in kind (span / never / unsure) or by more than five years. Decide each disputed question. The undisputed answers are in `agreed` for context only.

Definitions, word for word:

> The test is audience, not access: that a recording could be reached (imports, the internet) does not count. **Widely heard** in a country in the years when any one of these held: a song of the genre was on the national chart; it had regular play on a national broadcaster; its acts filled large halls or stadiums there; before recording, it was performed in public there (court, church, theatre). **Had a following**: a lasting audience below that bar: specialist clubs, shops, niche stations, festivals, or a community from abroad that kept it. **Made**: artists of that country released recordings in the genre, three acts or more, or one that charted at home; before recording, composed or performed by local musicians.

How to look things up:
- Use WebSearch or a fetch tool only to FIND pages. Never take a quote from a tool's summary: it rewords text.
- For the quote, fetch the page yourself from the shell, e.g. `curl -sL -A "time-machine-research/1" "https://en.wikipedia.org/wiki/<Title>?action=raw"` (wikitext) and copy a short string (5 to 30 words) character for character from that raw text, with no wiki markup ([[ ]], '' , {{ }}, <ref>) inside it: choose a stretch of plain words. Record the address of the rendered page (without ?action=raw). Wikipedia in any language is fine (the country's own language is often the best source for "made there"); so are other pages a script can read. Do not get around any site's bot check; if a site refuses, use another. At most one request a second to any site.
- Before handing back, check each quote yourself: `python3 /home/claude/tm-fresh/tools/check_evidence.py <a json file {"H46": [{"url":..., "quote":...}, ...]}> --out <somewhere in /tmp>` and keep only quotes it reports `found`; fix or drop the others.
- The quote must support the decision (for example, it names a local act releasing records in the genre and a year, a chart placing, a festival, a club scene). One quote per decided question is enough; it may serve two questions of the same pair if it supports both.
- If nothing readable supports or refutes the question, decide from what you know, set `url` and `quote` to null, and say so in `note`. A `never` usually has no quote: say what you looked for.
- Invent nothing: no act, song, date or claim you did not read or do not know. An honest `unsure` is a valid answer.

Output: a JSON list, one object per disputed question: `{"pair": n, "genre": id, "place": code, "question": "made|wide|following", "span": {"from": y, "to": y or null} | "never" | "unsure", "rests_on": [...], "confidence": "high|medium|low", "url": "..." or null, "quote": "..." or null, "note": "one or two sentences: what you found and why this answer"}`.

Added after the pilot (lead of this run, 4 Dec):
- Judge the genre named, not a neighbour: acts in a related style (alternative rock for grunge, power pop for Britpop) do not count as made in the genre; if you use them, lower the confidence and say so.
- A year taken from `record` or from an opinion rather than from what you read must be said to be so in `note`.
