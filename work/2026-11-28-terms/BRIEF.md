# Brief: place outside genre terms against the app's genre list

The app has 595 genres ("movements"). `genres.txt` here lists them: id, name, family, year it began (tab separated).
For the sound of a genre read its record in `/home/claude/time-machine/data/genres.json` (`definition.sound`, `definition.markers`, `origin`).
You get a batch of genre terms from MusicBrainz that did not match any of our names. For every term decide ONE of:

- `same`: another name or spelling for exactly one of our genres. genres: [that id].
- `part`: a narrower style, scene, regional or era variant that a listener would find inside exactly one of our genres
  (yacht rock is part of `softrock`; cumbia sonidera is part of a Mexican cumbia genre if we have one, else of `cumbia`). genres: [that id].
  Choose the most specific genre of ours that truly contains it. Read that genre's definition before deciding.
- `group`: a broader term that covers two or more of our genres (C-pop covers Mandopop and Cantopop). genres: every id it covers, at most 12; if more would apply, give the 12 most central.
- `missing`: a real musical style that none of our genres contains. genres: the nearest one or two ids, nearest first (empty only when nothing of ours is near). The search will show the term as "not in the tree yet, nearest: ...", so the nearest genres must be ones a listener of this style would accept as neighbours. note: one line saying what it is and where and when.
- `skip`: not a musical movement: a form or format (concerto, cantata, ballad), a non-music term (ASMR, audio drama, birdsong), or a term too vague to place.

Rules:
- Do not force a fit. If the nearest genre of ours would not really contain the term, it is `missing`, not `part`.
- A fusion of two of our genres (country rap) is `part` of the one whose listeners it belongs to if clear, else `missing`.
- If you do not know a term, look it up with a web search (MusicBrainz or Wikipedia). If the only source is another site, set "sure": false and name the site in the note. If still unsure, give your best answer and set "sure": false. Never invent.
- "show": the term as it should be displayed, with normal capitalisation and diacritics (e.g. "Yacht rock", "Cumbia sonidera", "UK garage").
- Do not edit any file except your output file.

Output: a JSON list, one object per term, in the input order, written to the output path you are given:
{"term": "<as given>", "show": "...", "kind": "same|part|group|missing|skip", "genres": ["id", ...], "note": "<only for missing, or a short reason when sure is false>", "sure": true}
Every id must exist in genres.txt. When done, reply with only the counts per kind and the terms you marked unsure.
