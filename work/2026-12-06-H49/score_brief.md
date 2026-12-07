# Brief for the scoring sub-agents (H49, Opus)

You are finding, for each song in your input, the genre a source has filed it under. You are not told what our classifier answered, and you do not guess: you report what a page says.

For each song (`artist`, `title`, `year`, `country` where it charted):
1. Find a page about the song itself: its Wikipedia article (any language; the song's own language often has one when English does not), or failing that a page about the album it is on, or another page about the song (Discogs release page, a label or news page). Use WebSearch or a fetch tool only to FIND pages.
2. Fetch the page yourself from the shell and read the genre it files the song under: the infobox `genre` row of the song (or of the album), or a sentence that names the song's genre. For Wikipedia, the wikitext is easiest: `curl -sL -A "time-machine-research/1" "https://<lang>.wikipedia.org/wiki/<Title>?action=raw"`; the infobox row looks like `| genre = {{hlist|[[Pop rock]]|[[Soft rock]]}}`. Record the address of the rendered page (without `?action=raw`).
3. Copy a quote, character for character from the raw text, that a script can find on the rendered page: plain words with no wiki markup. For an infobox row, quote the genre words as they are displayed, e.g. `Pop rock` alone is too short to prove anything: quote the displayed label with it where you can, or a prose sentence naming the genre (5 to 25 words) if the article has one. If only the infobox names it, give `quote` as the genre words exactly as displayed and set `infobox: true`.
4. Map the filed genre to our list, `work/2026-12-06-H49/genre_list.txt` (`id = name | region | year it began`): `filed_ids` is the id or ids of ours that match each filed genre name, in the order the page gives them (an empty list if we have no such genre). Do not stretch: "pop" does not map to "dance-pop"; say in `note` when the filed name has no exact match and which of ours is nearest.
5. If only a page about the artist exists (no song or album page), record it with `level: "artist"`. If nothing files the song or its artist under a genre, record `filed: null` and say what you searched.

Do not get around any site's bot check; if a site refuses, use another. One request a second to any site. Invent nothing.

Output, a JSON array, one object per song in input order: {"song": id, "filed": "the genre name(s) as the page gives them, comma separated", "filed_ids": [ids], "level": "song|album|artist", "url": "...", "quote": "...", "infobox": true|false, "note": "one sentence"}.
