# Sonnet against Opus on three kinds of helper work (3 Dec 2026)

The owner asked whether Sonnet is good enough as a classifier and as a synthetic judge, and for a small web-collection test, before the helpers are switched back on. One run of each model per job, same instructions, no web for the first two. `score.py` prints the comparison; the answer keys are `classify_gold.json` and `judge_truth.json`.

| Job | Set | Sonnet | Opus |
|---|---|---|---|
| Classify a song into one of 601 genres | 40 songs, each filed in our data as a reference track of one genre | first choice 35/40, top three 38/40, same tradition 38/40 | first choice 34/40, top three 40/40, same tradition 38/40 |
| Judge a Made there list with the listener brief | 8 lists; 4 untouched, 4 with 3 to 5 planted songs (17 in all: 10 from 20 years later, 7 from another country) | caught 17/17; mean score 8.0 untouched, 3.5 planted; flagged 5 of 87 real songs | caught 17/17; mean score 8.0 untouched, 2.5 planted; flagged 1 of 87 real songs |
| Collect a year-end top 5 from the web with a checkable quote | Netherlands 1977, Norway 1986, India 1995 | 10 rows, 10/10 quotes found by `tools/check_evidence.py`; India left empty with the reason | 13 rows, 13/13 found; India left empty with the same reason |

What the table does not show: on Norway, where no year-end list could be fetched, Sonnet ranked a song second whose run at number one began in 1985 (it said so in its notes, not in the data) and picked one of four tied songs for fifth place; Opus left that song out and kept the ties as ties. Tokens used were about the same for both models on each job (75 to 99 thousand).

Limits: small sets, one run each, the planted foreign songs were easy to spot (Japanese titles in a Mexican list), and the classifier's answer key is our own filing, which the two models' agreed misses (House for a track filed under Deep house) suggest is not always the only right answer.
