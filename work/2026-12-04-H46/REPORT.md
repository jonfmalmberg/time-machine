# H46: Made, widely heard, had a following: pilot on 300 genre-and-country pairs

Date 2026-12-04. Branch `helper/2026-12-04-h46`. Run configured as `claude-opus-5-5`. Sub-agents: 11 Sonnet (`claude-sonnet-5-5`, as each reported): 6 first-pass estimators of 50 pairs and 5 second-opinion estimators of 48 or 49 pairs. 13 Opus (`claude-opus-5-5`, as each reported) settled the disagreements with web lookups: one pilot of 10 pairs, then 12 groups of 15 or 16 pairs, four at a time.

## What was asked

Take 300 genre-and-country pairs from `data/presence.json` by a fixed rule, leaving out each genre's home country. Have Sonnet estimate for each pair whether the genre was made there, widely heard there and had a following there, using the D54 definitions word for word. Give every unsure answer, every low-confidence answer and a random 40 of the rest to a second Sonnet. Where the two differ in kind or by more than five years, decide with a web lookup and a quote that `tools/check_evidence.py` finds.

## What is in this folder

- `select.py`: the selection rule, which writes `pairs.json`.
- `pairs.json`: the 300 pairs, each with the genre's name, home, years, sound sentence, place, the presence record and why it was chosen.
- `brief.md`: the estimators' brief. It quotes the D54 definitions word for word.
- `settle_brief.md`: the Opus settlers' brief, with two lines added after the pilot.
- `batches/in.N.json`, `batches/first.N.json`: the first pass (6 × 50).
- `second_set.json`: which pairs went to the second opinion, and the rule and seed used.
- `batches/in2.N.json`, `batches/second.N.json`: the second opinions (241 pairs, made without sight of the first answers).
- `compare.py`: compares the two opinions and writes `disagreements.json`.
- `disagreements.json`: 330 disputed answers in 191 pairs, with both opinions.
- `batches/settle_in.N.json`, `batches/settle_out.N.json`: the Opus settlements.
- `assemble.py`: writes `spans.json` and `sources.json`.
- `spans.json`: the hand-back. For each pair, `made`, `wide` and `following` each hold either `from`/`to` (`to` null means to the present) or `value` (`never` or `unsure`), plus `rests_on`, `confidence`, `reason`, `second` where there was one, `first` where Opus settled it, `url` and `quote` where looked up, and `settled_by` (`sonnet`, `sonnet twice` or `opus`).
- `sources.json`, `evidence-check.json`: the 183 quotes and the check result. I reran the check myself with an empty page cache: 183 of 183 `found`.

## Selection rule (in `select.py`)

1. Pairs are taken only at country level: the ten region records (`eur` and the like) are left out, and so is the genre's home country (`origin.country`). That leaves 3,593 pairs, one record each.
2. The forced pairs are every CA, JP and SE pair for kpop, citypop, reggae, hiphop and bossa, plus every genre in the family `rock`. There is no genre id `rock`, so I read the queue's "rock" as the `rock` family. That gives 50 pairs. citypop's only one of these countries is JP, which is its home, so it drops out under rule 1. Our data has no CA or SE record for reggae and no SE record for kpop, so those pairs do not exist to be taken.
3. The other 250 are shared over seven start-year buckets: before 1800, 1800s, 1900–44, 1945–69, 1970–89, 1990–2009 and 2010 on. Within a bucket pairs are taken in sha1 order, with each genre taken once and no country taken more than three times. Two buckets ran short (the 1800s by 7, 2010 on by 3), and a second pass refilled them from the earliest buckets.
4. The result covers 122 countries and 261 genres.

The sub-agents also got each genre's home, years and sound sentence, beyond the name, country and years the queue asked for. I added these so that obscure genre names could not be misread.

## What was found

**Agreement between the two Sonnet opinions on the random 40 (120 answers):**
- 66 of 120 agree: same kind of answer, and both ends within five years.
  - Made: 25 of 40.
  - Widely heard: 20 of 40.
  - Following: 21 of 40.
- In 5 of 120 the kind differs (a span against `never` or `unsure`).
- Where both gave a span (112 answers), the larger gap between start and end years has a median of 5:
  - 63 are within 5 years.
  - 20 are 6 to 20 years apart.
  - 29 are more than 20 years apart.
- Start years differ more often than end years: 34 against 19 differ by more than five.
- In 14 answers one opinion gave an open end ("to now") and the other a closed one.

**Unsure and low answers.** 201 of the 300 pairs had at least one unsure or low answer in the first pass. In the first pass, 312 of 900 answers were low confidence. Where the second opinion covered these pairs, it agreed on only 327 of 603 answers.

**Settling.** 330 answers in 191 pairs went to Opus:
- 243 became spans, 66 `unsure` and 21 `never`.
- 183 carry a quote the check finds.
- 147 rest on no readable page. The note says so each time, and often says that a year came from the record or from one of the opinions.

**Share of final answers (900):**

| | span | never | unsure |
| :- | -: | -: | -: |
| made | 224 | 23 | 53 |
| widely heard | 234 | 18 | 48 |
| following | 287 | 0 | 13 |

Confidence across all 900: high 183, medium 379, low 338.

**The owner's examples (forced pairs):**
- K-pop in Canada: made `never`, widely heard 2012 on, following 2005 on.
- K-pop in Japan: made 2020 on (see below), widely heard 2002 on.
- Bossa nova:
  - Japan: made 1963–72, widely heard 1962–72.
  - Canada: widely heard 1962–66, made `unsure`.
- Old-school hip hop:
  - Made in Canada 1982–86 and Japan 1985–89, both settled by Opus with quotes.
  - Widely heard in Japan `never`.
- Reggae in Japan: widely heard 1976–85, made 1978 on.
- Every rock-family pair in CA, JP and SE has a made span, except glam rock in Sweden and Britpop in Japan and Sweden (`unsure`, Opus) and Britpop in Canada (`never`).

## Ten answers most likely wrong

1. **Punta rock in Honduras, following 1797 on** (pair 200, Sonnet twice, high). This describes the Garifuna punta tradition, not punta rock, which began in 1978.
2. **Soft rock in Sweden, made 1985 on and widely heard 1972 on** (pair 46, Opus, low). It rests on Treat and Alien, which are mainly hard rock. The open end ("still widely heard") is not believable.
3. **Finnish metal in Japan, widely heard 1992 on** (pair 9, Opus). It rests on one Stratovarius album reaching 43 on Oricon. That is "a song on the national chart" taken literally, and the open end extends one entry into thirty years.
4. **Norwegian black metal in Sweden, made 1992 on** (pair 27, Sonnet twice). Swedish black metal bands are not Norwegian black metal. A genre defined by a nation cannot be "made" anywhere else; see below.
5. **Mesopotamian music in Iraq, made and widely heard from 2300 BCE** (pair 64, Opus). This is earlier than the genre's own start (1400 BCE in `genres.json`). The answer questions our genre date, not the place.
6. **Jewish music in Iraq, made and following from 586 BCE** (pair 98, Opus). The start is the traditional exile date, taken from an opinion with no page. The genre begins in 500 BCE in our data.
7. **Afro-Cuban jazz in Cuba, widely heard only from 1973 (Irakere)** (pair 171, Sonnet twice). Havana big bands played the style on radio and in clubs in the 1940s and 1950s, so the start is likely too late. As written, the following ends before the wide span begins.
8. **Dance-pop in Korea, following 1984–85** (pair 196, Opus, low). The years were made by placing the following before the wide span, not from any finding.
9. **K-pop in Japan, made 2020 on** (pair 23, Sonnet twice). This probably counts NiziU and JO1, Japanese groups made by Korean companies. Whether that is "made in Japan" is a judgement the definitions do not settle.
10. **Krautrock in Italy, widely heard 1977 only** (pair 195, Opus, low). It rests on Kraftwerk's *Trans-Europe Express* in the Italian album chart. That record is closer to electronic pop than to krautrock.

## Where the definitions were hard to apply

- **Does a following overlap the widely-heard years, or lie outside them?** The definition says "below that bar". The settlers split on this, and their answers are not consistent with each other:
  - The batch 5 settler read it as the years after the wide span (pairs 122, 123, 124, 127, 129, 130, 131, 135).
  - Pair 196 placed the following before the wide span.
  - Most others let it overlap (Mongolian throat singing, akyn, Impressionism and spirituals in batch 4; gulffolk/QA and polynesian/CK in batch 2).
  - Britbeat shows the result: in Sweden the following is 1963–70, overlapping the wide years, while in Canada it is 1968 on, after them.
- **Genres named after a nation.** finnishmetal in JP and SE, norwegianblackmeta in SE, and britpop in CA, JP and SE. "Made" in another country either cannot happen or means "local acts in that style". Pairs 9, 10, 6–8 and 252 (Britpop in Finland, The Crash) show both readings.
- **Places before the modern state.**
  - tilawa in Pakistan from 712 (pair 54) counts the territory of Sindh.
  - mesop in Iraq goes back to 2300 BCE.
  - griot in Côte d'Ivoire starts in 1500 by inference from a Malinke migration date (pair 79, low).
  - Korean court music starts in 1394 because the Goryeo court sat at Kaesong, now in North Korea (pair 86).
- **One span cannot express gaps.** Garage rock in Sweden is made 1965 on, which covers the empty 1970s between the 1960s bands and the 2000s revival. Heavy metal and progressive rock in CA, JP and SE have the same problem. Every open end ("to now") is suspect for this reason.
- **Neighbouring styles.** grunge against alternative rock (SE, pair 18), Britpop against power pop, future bass against "future bass leanings" (BTS, pair 277), marabi against kwela (Malawi), ballroom against street rumba (pair 297), Pashto folk song in Afghanistan, where a wider audience was taken to include a following (pair 179). After the pilot I added a rule not to count neighbours, so answers before and after it are not exactly comparable: the pilot's grunge/SE answer counts Kent as alternative rock, at low confidence.
- **"A song on the national chart" sets a low bar.** One chart entry makes a genre widely heard for a year (pair 195, and Finnish metal in Japan and Sweden), and the estimators then extended spans from it.
- **Liturgy and diaspora.** For hymns in Jamaica, Jewish chant in Iraq and recitation in Pakistan, it is unclear whether public worship counts as public performance for "widely heard". A community from abroad counts as a following, but the agents disagreed on whether a diaspora outside the country counts (polynesian/CK: rejected).

## Can all the pairs be done this way?

Not as it stands. With two Sonnet opinions, two thirds of the pairs needed a second opinion. Even on the random 40, only 55% of answers agreed, and 29 of 112 span pairs were more than 20 years apart. Settling took 13 Opus sub-agents, about four to six minutes each for 15 pairs, for 191 pairs. At full scale, 3,593 pairs would mean about 2,300 to settle, or about 150 Opus sub-agents, and 45% of settled answers would still rest on no readable page.

A split would work better:
1. Modern popular genres in countries with year lists. Here "widely heard" can be computed from our own charts once chart songs carry a genre (D54 says so), so no estimate is needed.
2. Pre-recording and liturgical genres. The answers there are inferences about territory and religion. They should stay estimates marked as such, and need a rule on territory before the modern state.

The four questions below need answers before any second batch.

## Sources

The 183 quotes and their addresses are in `sources.json`. They come mostly from English Wikipedia, with others from Wikipedia in Spanish, French, Japanese, Serbian, Danish, Finnish and Italian, plus RNZ and todotango.com. `evidence-check.json` has the result: 183 of 183 found, from a fresh fetch.

## What fell short

- **147 settled answers have no quote.** In 66 of them the answer is `unsure`, in 21 `never`, and the rest are spans decided from knowledge or from an opinion's years. The note says which in each case. These are estimates, not sourced findings.
- **Sites that refused scripts.** I did not get around any bot check:
  - swedishcharts.com (Cloudflare challenge, twice).
  - jewishnews.co.uk, core.ac.uk and doaj.org (Cloudflare).
  - armenpress.am (Cloudflare block).
- **Pages that could not be read:** adp.library.ucsb.edu (an almost empty page) and digitalcommons.oberlin.edu (shows only the citation).
- **Rabiz in Turkey (pair 286).** Wikipedia cites an Armenpress report that "Mi Gna" was a top hit in Turkey in 2017. That would contradict widely heard `never`, but Armenpress blocked the script, so I could not check it.
- **One quote runs across link text.** The quote for sega in the Comoros `following` (pair 164) ("Sega music from nearby Mauritius and Réunion is also popular") crosses link text in the wikitext. The check finds it, but it is not a run of plain words as the brief asks. Two others, on Billo's Caracas Boys (porro in Venezuela) and Fapy Lafertin (gypsy jazz in Belgium), are thin because the genre name sits inside a link.
- **Rule added mid-run.** The neighbouring-style rule was added after the pilot of 10 pairs, so those 14 answers were made without it.

## Questions for the lead

1. **Following and wide.** Should a following span overlap the widely-heard years (the audience continues beneath the wide one), or cover only the years outside them? The answers here are mixed.
2. **Genres defined by a nation** (Finnish metal, Norwegian black metal, Britpop). Is "made" elsewhere always `never`, or "local acts in that style"?
3. **Territory before the modern state.** Count it (Sindh in 712, Sumer in Iraq) or not?
4. **One chart entry.** Is it enough for "widely heard", and should an estimate be allowed to give an open end ("to now") without evidence for recent years?
5. **Genre start dates.** Pairs 64 and 98 put a genre in a place before the genre's own start in `genres.json`. Is that a correction to the genre's years, or an answer to throw out?
