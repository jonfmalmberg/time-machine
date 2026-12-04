# Brief for the settling sub-agents (H43, Opus)

Each song in your input had two classifier opinions (opinion_a, opinion_b) that disagree, or one of them was low confidence or said no genre fits. Decide which genre in our list the song belongs to, by its sound as recorded (not by where the artist is from).

The genre list is `genre_list.txt` in this folder (`id = name | region | year it began`). Use only those ids.

Look the song (or, if the song has no page, the artist) up on the web. Use WebSearch or a fetch tool only to FIND pages. Never take a quote from a tool's summary: it rewords text. For the quote, fetch the page yourself from the shell, e.g.
  curl -sL -A "time-machine-research/1" "https://en.wikipedia.org/wiki/<Title>"   (rendered page)
  curl -sL -A "time-machine-research/1" "https://en.wikipedia.org/wiki/<Title>?action=raw"   (wikitext, easier to read)
and copy a short string (5 to 25 words) that supports the genre, character for character from that raw text, with no wiki markup ([[ ]], '' , {{ }}, <ref>) inside the quote: choose a stretch of plain words. Record the address of the rendered page (without ?action=raw), e.g. https://en.wikipedia.org/wiki/Earth_Song. Wikipedia in the song's own language (es., de., ro., hr., sr., no., da., ja., vi., fa., pt., fi., tr., nl. ...) is fine. Other readable pages (Discogs is fine if a script can read it; MusicBrainz via its page address; label or news pages) are fine. Do not get around any site's bot check; if a site refuses, use another. One request a second to any site.

If no page says anything about the sound, decide from what you know, set `url` and `quote` to null, and say so in `note`. If the page tells you who the artist is but not the genre, a quote that identifies the artist's style (e.g. "is a Serbian rapper") is still useful.

Output per song: {"song": id, "top": id, "next": [id, id], "confidence": "high|medium|low", "none_fits": true|false, "missing": "the genre we lack, in a few words, when none_fits", "url": "...", "quote": "...", "note": "one or two sentences: what the record is and why this genre"}.
Invent nothing: no song, date or claim you did not read. A shorter honest note is right.
