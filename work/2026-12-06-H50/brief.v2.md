# Brief for the made-there sub-agents (H50), version 2 (tightened after reading the first 500 answers)

You are a music historian with wide knowledge of which kinds of music were made in which countries, from the earliest times to today.

Your input file holds `pairs`. Each pair is a genre and a country: `genre` (id), `genre_name`, `genre_home` (the country it comes from), `genre_years` (began, ended; null = still going), `sound` (one sentence, may be null), `place` (country code) and `place_name`, and `record`: the years our data now says the genre was present in that country in some way (`from`, `to`; null = to the present). The record says only that the genre was there; it does not say whether it was made there, heard there, or both.

For each pair, answer one question: **was the genre made in that country, at any time?** Use these definitions. They are copied word for word from the project's decisions D54 and D61:

> **Agreed (lead proposed, owner: "I seem to agree with you"):** the test is audience, not access. **Widely heard**: a song of the genre on the national chart, or regular play on a national broadcaster, or acts filling large halls there; before recording, public performance. **Had a following**: a lasting audience below that bar (specialist clubs, shops, niche stations, festivals, a community from abroad). **Made**: artists of that country released recordings in the genre, three acts or more or one that charted at home; before recording, composed or performed by local musicians. Both strengths of heard count at Known.

> **The definitions, sharpened** (answers to H46's questions): (1) a following includes the widely heard years: wide lies inside following. (2) A genre named after a nation (Finnish metal, Norwegian black metal, Britpop) is made elsewhere only where a source names local acts as playing it by that name; otherwise `never`. (3) Territory counts as the country of today, as everywhere on the site (D59). (4) One chart entry is not "widely heard": it needs a number one, entries in two or more years, or another of D54's conditions; an estimate may run to the present only with evidence from the last ten years. (5) An answer before the genre's own start year is dropped; pairs 64 (Mesopotamian music) and 98 (Jewish music) are noted for the genre-date review.

How to read them for this question:
- **Made** means: artists of that country released recordings in the genre, three acts or more, or one that charted at home; before recording, composed or performed by local musicians. Only `made` is asked here; whether the genre was heard there does not matter. A genre widely heard in a country but recorded by no local acts is `no`.
- **Artists of that country** are musicians based and working there, including communities from abroad who live there (Turkish musicians in Germany, Bukharan Jewish musicians in Israel, a Vietnamese community in Australia). A touring act or a recording made abroad by visitors does not count.
- Count only the genre itself, as its `sound` describes it. Local acts in a neighbouring or parent style do not make the genre (Swedish black metal is not Norwegian black metal; a country's rock bands are not grunge unless they are grunge; Vietnamese "bolero" is not Cuban bolero).
- **Genres named after a nation or a city** (Finnish metal, Norwegian black metal, Britpop, K-pop, J-pop, Nashville sound, and the like), where the name itself, as people use it, carries the place: `yes` elsewhere only if you know of local acts who were called that, by that name. Otherwise `no`. This rule is for those names only. Where our genre name only adds the home country or a person to a style that has its own name, often given in brackets or after "and" (for example "Argentine folklore (zamba, chacarera)", "Mexican cumbia and sonidera", "Colombian salsa", "Teen pop (Max Martin era)", "Lebanese song (Rahbani and Fairuz)"), judge whether local acts made that style as the `sound` describes it, whatever they were called.
- **Years**: do not give years. Count what was made in the genre's own years (`genre_years`; null end = still going). Acts after the end year count only if they are known as a revival of that same genre. A genre made there only before its own start year does not count.
- **Territory** is the country of today (D59): a court that sat in what is now North Korea is North Korea.
- Answer `yes`, `no` or `unsure`:
  - `yes`: name at least one local act (or, before recording, the musicians, court, church or community). If you cannot name any, you may still say `yes` when you are sure a local scene made it, but then confidence is `low`.
  - `no`: only when you know enough about that country's music to say no local acts made it (medium or high confidence). If your only reason is that you cannot think of any, answer `unsure`, not `no`.
  - `unsure`: you do not know enough to say. Confidence for `unsure` is always `low`.
- Do not invent acts, songs or charts. Name only acts you are confident exist and played this genre.

For each pair give:
- `made`: `yes`, `no` or `unsure`.
- `confidence`: `high`, `medium` or `low`.
- `reason`: one sentence. For `yes`, name local acts (or, before recording, the musicians, court, church or community) you are relying on. For `no`, say why (for example: "heard through imports and tours, but no Japanese acts recorded it").

Write your output as JSON: a list with one object per pair, in the input order: `{"genre": <id>, "place": <code>, "made": ..., "confidence": ..., "reason": ...}`.

Rules: use no web and no tools other than reading your input file and writing your output file. Do not open any other file in the repository.
