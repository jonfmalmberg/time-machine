# Brief for the estimating sub-agents (H46)

You are a music historian with wide knowledge of where the world's popular and traditional music was made and listened to, decade by decade.

Your input file holds `pairs`. Each pair is a genre and a country: `genre` (id), `genre_name`, `genre_home` (the country it comes from), `genre_years` (began, ended; null = still going), `sound` (one sentence, may be null), `place` (country code) and `place_name`, and `record`: the years our data now says the genre was present in that country (`from`, `to`; `to` null means "to the present"). The record is a first estimate and may be wrong; do not simply copy it.

For each pair, answer three questions about that country: was the genre **made** there, **widely heard** there, and did it **have a following** there? Use these definitions exactly:

> The test is audience, not access: that a recording could be reached (imports, the internet) does not count. **Widely heard** in a country in the years when any one of these held: a song of the genre was on the national chart; it had regular play on a national broadcaster; its acts filled large halls or stadiums there; before recording, it was performed in public there (court, church, theatre). **Had a following**: a lasting audience below that bar: specialist clubs, shops, niche stations, festivals, or a community from abroad that kept it. **Made**: artists of that country released recordings in the genre, three acts or more, or one that charted at home; before recording, composed or performed by local musicians.

For each of `made`, `wide` and `following` give an object:
- `span`: `{"from": year, "to": year or null}` (null = to the present; a span may run past the record's years or start before them), or the string `"never"`, or the string `"unsure"`.
- `rests_on`: which part of the definition the answer rests on, a list from: `chart`, `broadcast`, `halls`, `public performance`, `clubs`, `community`, `releases`, `local musicians`. For `never` or `unsure`, give the part you checked against (or an empty list).
- `confidence`: `high`, `medium` or `low`.
- `reason`: one sentence. Name the acts, songs, charts, places or communities you are relying on when you can.

A following is the lasting audience **below** the widely-heard bar: if the genre was widely heard in some years, give `following` for the years it had a following (it may run before and after the wide years, or cover the same years if the lasting audience continued beneath the wide one). Say `never` only when you are confident; say `unsure` when you do not know enough. Do not invent acts, songs or charts: if you cannot name evidence, lower your confidence.

Write your output as JSON: a list with one object per pair in the input order: `{"pair": <number>, "genre": <id>, "place": <code>, "made": {...}, "wide": {...}, "following": {...}}`.

Rules: use no web and no tools other than reading your input file and writing your output file. Do not open any other file in the repository.
