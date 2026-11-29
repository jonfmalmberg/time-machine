# Story check, 25 November 2026

The record behind `docs/DECISIONS.md` D36: every sentence of the 55 genre stories compared with the quote it rests on.

| File | What it is |
| :- | :- |
| `batch1.json` to `batch4.json` | The 553 story sentences with their quotes and source addresses, as given to four checkers. |
| `result1.json` to `result4.json` | Each checker's verdict per sentence: whether it says only what its quote says, and if not, what it adds. |
| `flags.json` | The 256 sentences a checker flagged (a flag is one sentence marked as saying more than its quote), with the reason. |
| `ctx.py` | Script that looked for the missing name or number in the page text around the quote. It cleared 97 flags where the page states it next to the quote. |
| `toread.json` | The 159 flags left for the lead to read and decide. |

What was then done to the stories (158 sentences cut, about 70 reworded, 33 hooks rewritten) is in D36. The edited stories are in `paused/stories/stories.json`; the helpers' originals are in `work/2026-11-24-H26`, `H27` and `H28`.
