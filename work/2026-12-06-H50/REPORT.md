# H50: Made there or not: every genre-and-country pair, no years

Date 2026-12-06. Branch `helper/2026-12-06-h50`. Run configured as `claude-opus-5-5` (fallbacks `claude-opus-5[1m]`, `claude-opus-4-8[1m]`; the serving model can differ, and I cannot see which one served each turn). Sub-agents:
- Sonnet (`claude-sonnet-5-5`, as each reported): 10 first-pass readers on brief version 1 (kept for comparison only), 66 first-pass readers on brief version 2 (50 pairs each; the last 43), and 7 second-opinion readers (50 pairs each; the last 30).
- Opus (`claude-opus-5-5`, as each reported): 15 settlers, no web, about 100 items each (one pilot, then 7, then 7).

## What was asked

For every country-level record in `data/presence.json` outside the genre's home country (3,593 pairs), a Sonnet answer to "was the genre made there at all": `yes`, `no` or `unsure`, by D54's definition of made as sharpened in D61, with confidence and one sentence of reason, no web. A random tenth to a second Sonnet that has not seen the first answer. Staged: 500 first, read in full, brief tightened, then groups of about 600, checked between groups. H46's 300 pairs are not asked again; their answers are copied.

## What is in this folder

- `select.py`: the pair rule (H46's rule 1), the batch order, the second-opinion sample. Writes `pairs.json`, `h46_copied.json`, `batches/in.N.json`, `batches/in2.N.json`.
- `pairs.json`: the 3,293 pairs asked here, with genre name, home, years, sound sentence, place and presence record.
- `h46_copied.json`: the 300 H46 pairs, with H46's `made` turned into yes, no or unsure, and H46's span kept.
- `brief.v1.md`: the brief for the first 500, as first used. It copies D54's agreed definitions and D61's sharpened definitions word for word.
- `brief.v2.md`: the brief as used for all 3,293 answers that count (the same two quotations, with the reading rules tightened; see below).
- `batches/v1/first.1-10.json`: the first 500 on version 1. Superseded; kept to show what the change did.
- `batches/first.N.json` (66 files): the first pass on version 2.
- `batches/second.N.json` (7 files): the second opinions.
- `compare.py`, `agreement.json`: agreement on the random tenth.
- `settle_select.py`, `settle_select.json`: which answers I had settled, and why.
- `settle_brief.md`: the settlers' brief.
- `batches/settle_in.N.json`, `batches/settle_out.N.json` (15 each): what the settlers got and answered.
- `check.py`, `settle_check.py`: format and order checks I ran on every output file.
- `assemble.py`: writes `made.json`.
- `made.json`: **the hand-back.** 3,593 rows: `genre`, `place`, `made`, `confidence`, `reason`, `settled_by` (`sonnet`, `sonnet twice`, `opus`, or `H46 (...)`), `second` where there was one, and for settled rows `why_settled` and `first` (the Sonnet answer it replaced). H46 rows carry `h46_pair` and `h46_span`.

## The brief, and what changed after the first 500

I read all 500 first answers. Version 1 had five faults, fixed in version 2:
1. **The naming rule spread too far.** D61 (2) covers genres whose name carries a nation (Britpop, Finnish metal). Sonnet also applied it to our descriptive names, such as "Argentine folklore (zamba, chacarera)" and "Teen pop (Max Martin era)". Version 2 limits the rule to names that carry the place as people use them. For descriptive names, it asks whether local acts made the style that the sound sentence describes.
2. **`no` resting on ignorance.** "I know of no X acts" came back as `no` at low confidence 43 times. Version 2: `no` only when the reader knows the country's music well enough; otherwise `unsure`.
3. **Diaspora was handled both ways.** Turkish musicians in Germany counted, Nigerian jùjú musicians in London did not. Version 2 counts musicians based and working in the country, including communities from abroad; touring acts do not count. (This is my reading. See question 1.)
4. **Years were not stated.** Readers were inconsistent about acts after the genre's end year. Version 2: count the genre's own years; later acts count only as a named revival of that genre. Before the start year does not count (D61 (5)).
5. **Neighbouring styles.** The answer for Cuban bolero in Vietnam rested on Vietnamese "bolero". Version 2 gives that as an example of what does not count.

I reran the first 500 on version 2. `no` fell from 107 to 41 and `unsure` rose from 109 to 168. 262 answers stayed `yes` either way. Only version 2's answers are used.

## Settling

`work/README.md` says no Sonnet guess is passed on as a result: low-confidence answers and disagreements are settled by Opus. The queue says "no Opus lookups", which I read as no web lookups. So 15 Opus sub-agents settled from their own knowledge, without web, under `settle_brief.md`. They settled 1,464 answers:
- 1,420 Sonnet answers at low confidence, which includes every Sonnet `unsure`.
- 18 pairs where the second opinion differed or was low.
- 26 `yes` answers in 17 genres where Sonnet had used the naming rule for some countries and not for others. Items went to the settlers sorted by genre, so that one rule was applied per genre.

The settlers changed 287 answers and confirmed the rest:

| first (Sonnet) | settled (Opus) | count |
| :- | :- | -: |
| unsure | unsure | 954 |
| yes | yes | 219 |
| unsure | yes | 109 |
| yes | unsure | 92 |
| unsure | no | 62 |
| yes | no | 21 |
| no | unsure | 3 |
| no | no | 4 |

One settler left out one item, zouk in Gabon. I settled it myself as `unsure`, and the row says so.

These settlements are Opus's own judgement without sources. They are not sourced findings.

## What was found

**Share of answers (all 3,593 rows):** yes 2,087 (58.1%), no 404 (11.2%), unsure 1,102 (30.7%). For the 3,293 asked here: yes 1,863 (56.6%), no 381 (11.6%), unsure 1,049 (31.9%). Confidence across all rows: high 959, medium 1,272, low 1,362. Every `unsure` is low.

**Agreement on the random tenth (330 pairs, second reader blind to the first):**
- 278 of 330 gave the same answer (84%).
- Where both answered with medium or high confidence (156 pairs), 154 agreed.
- Almost all the disagreement is between `unsure` and an answer: unsure against yes 33, unsure against no 16. A plain yes against no happened 3 times.
- Agreement measures consistency, not truth (D61 "Not known").

**Genres that gave most trouble** (unsure share of the genre's pairs): G-funk (14 of 14), Synth-pop revival (33 of 39), Minimal alt-pop (15 of 17), Melodic rap (14 of 15), Emo rap (14 of 16), Big beat (17 of 19), SoundCloud rap (16 of 19), EDM-pop (25 of 39), Soul and Motown (16 of 25). These are mostly narrow, short-lived styles of the last thirty years, defined by a sound rather than a scene. A local act may have used the sound without being filed under it, so no reader without web could say. The genres whose answers the settlers changed most are Italo disco (14), Egyptian tarab song (10), Tin Pan Alley (9), British beat (7) and Teen pop (Max Martin era) (7). All five turn on the naming rule. Places with most `unsure`: the Netherlands (36), Germany (32), Switzerland (32), France (29), Belgium (28).

## Twenty answers I think most likely wrong

1. **British beat in Canada, Japan and Sweden: `yes` (copied from H46).** This run answers `no` everywhere else under D61 (2), because the sound sentence defines the genre as "British guitar groups". The two readings disagree.
2. **Norwegian black metal in Sweden: `yes` (H46).** This contradicts D61 (2) as now written.
3. **Britpop in Finland: `yes` (H46, The Crash).** Same rule. This run answers `no` for Britpop everywhere.
4. **K-pop in Japan and Kazakhstan: `yes` (H46).** This run answers `no` for K-pop in every other country. It also answers `no` in Vietnam and Indonesia, where local idol groups copy the form but go by other names.
5. **Egyptian tarab song in Lebanon: `no` (Opus).** The settler read "Cairo's art song" in the sound sentence as a naming rule. Lebanese singers did perform Egyptian repertoire, so `unsure` or `yes` is likely nearer.
6. **Egyptian tarab song in Syria: `no` (Opus).** Same reading. Eight more tarab rows changed to `no` the same way.
7. **Teen pop (Max Martin era) in South Korea: `yes` (Opus, S.E.S. and Fin.K.L).** That is early K-pop, a neighbouring style.
8. **Synth-pop revival in South Korea: `yes` (Opus).** It rests on one TWICE single.
9. **Kazakh hip hop in Russia: `yes` (Opus).** It rests on Kazakh rappers who moved to Moscow. The resident rule and the naming rule pull opposite ways here.
10. **Lovers rock in Jamaica: `yes` (Opus).** Lovers rock is the London form. Jamaican romantic reggae is a neighbour of it.
11. **City pop in the United States: `no` (Sonnet), against Indonesia and South Korea `yes` (Opus).** The naming rule was applied to one and not the others.
12. **Rebetiko in Turkey: `yes` (Sonnet).** It rests on Smyrna café-aman before 1922. The genre starts in 1920, and the café-aman songs are its forerunner, not rebetiko.
13. **Indian pop (Indi-pop) in Pakistan: `yes` (Sonnet).** Nazia and Zoheb, Vital Signs and Strings are Pakistani pop, which has its own genre in our data.
14. **Thrash and extreme metal in Russia: `yes`, high (Sonnet).** The answer is likely right, but the reason names the same band twice ("Korrozia Metalla and Metal Corrosion"), so its evidence is thinner than it looks.
15. **Electro in New Zealand: `yes`, medium (Sonnet).** It rests on "Poi E" alone, which the version 1 reader itself called "not clearly electro".
16. **Highlife in Sierra Leone: `yes` (Sonnet).** It names S.E. Rogie, who is known for palm-wine guitar music rather than highlife.
17. **Hindustani classical in the United States: `yes`.** This rests on Ali Akbar Khan and others living there. It is right only under my reading of "artists of that country" (question 1).
18. **Dancehall in Antigua, Barbados, Belize and Guyana: `unsure` (Opus).** These are probably too cautious. The settlers turned 92 Sonnet `yes` answers into `unsure` because they could not name acts. Some of those are surely true.
19. **Filmi (Bollywood song) in Pakistan: `yes`.** It rests on Lahore's film industry before and after 1947. Whether Lollywood's Urdu film song is "filmi" is a naming question.
20. **Trance in Denmark: `unsure` (Opus).** The version 1 reader's "Safri Duo" was wrong (they are a percussion and dance act), and the settler found no other name. Danish trance acts probably existed, but nobody here could name one.

## Sources

None. The assignment asks for answers without web, so no claim here is sourced. Every row is a model's judgement, and `made.json` says whose.

## What fell short

- **A third of the answers are `unsure`.** The settlers, told not to guess, kept 954 of the 1,125 Sonnet `unsure` answers as they were and turned 92 `yes` answers into `unsure`. For the filter this means about 1,100 pairs where Made there has no answer.
- **The settlements have no sources.** 287 answers were changed on Opus's knowledge alone.
- **The first 500 were asked twice.** Version 1's answers were replaced, not merged. This cost 10 Sonnet sub-agents.
- **H46's answers were copied unchanged, as asked.** They were made before D61, so the rows in items 1 to 4 above follow H46's reading of the naming rule, not this run's.
- **I did not read every answer from batch 11 on.** I read the first 500 in full. For each later group I read every `no`, a sample of the `yes` answers, and every answer the settlers changed. About 600 of the later unchanged `yes` answers were not read by me.

## Questions for the lead

1. **Artists of that country.** I counted musicians based and working in a country, including communities from abroad (Turkish musicians in Germany, Bukharan Jewish musicians in Israel). Touring acts do not count. Is that the intended reading of D54? It changes many diaspora rows, such as Hindustani classical in the United States and chutney in Canada.
2. **The naming rule and the sound sentence.** The settlers also treated a genre as named after a nation when its sound sentence defines it that way ("British guitar groups", "Cairo's art song"). That turned British beat and Egyptian tarab to `no` in most countries. Should D61 (2) reach that far, or only to names like Britpop?
3. **H46's copied rows.** Should items 1 to 4 above be brought into line with this run's reading, or left as H46 settled them with sources?
4. **What the filter does with `unsure`.** 1,102 pairs have no answer. Show them under Made there, hide them, or send them to a web lookup like H46's settling? The narrow recent genres listed under "Genres that gave most trouble" hold many of them.
