# The history, told aloud

The chapters of the course "How music moved" as they are read on the site: one recording for each paragraph, in the natural voices of the
branch `voice`. `build.py` on the other branches copies one fixed commit of this into the site.

They were made with `tools/voice/tell.mjs` and `tools/voice/tell.py` from the text of the chapters, by Kokoro 82M v1.0 (Apache 2.0) in its
full size, with the pronunciations of eSpeak NG. A file is named after the seal of its text (`seal` in `src/shared/host.js`), so a paragraph
that is changed asks for a new recording.

| Folder | Voice |
| :- | :- |
| `af_heart` | Heart, a woman, American |
| `am_michael` | Michael, a man, American |
| `bf_emma` | Emma, a woman, British |
| `bm_george` | George, a man, British |

A voice that is missing here is replaced by the first.
