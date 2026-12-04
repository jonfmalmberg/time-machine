# H42: Where the artists of the Hong Kong, Taiwan and mainland China rows are from

Date: 2026-12-03. Branch: `helper/2026-12-03-h42`. Run configured with model `claude-opus-5-5` (as given in the session's system prompt; the model serving each turn may differ and I cannot see that). Sub-agents: two Sonnet sub-agents (`sonnet`), used only to check a random 160 of the script's readings (below). The lookups themselves were done by scripts in `scripts/`, not by sub-agents: with 946 artists and one raw article each, a script that copies the quote straight from the raw text was faster and cannot reword a quote, which is the failure the evidence rule guards against.

## What was asked
For the artist credits in `work/2026-11-28-H38/chart.rows.json` (branch `helper/2026-11-28-h38`; 10,203 rows, 1,193 distinct credits), most rows first: split each credit into artists, find where each is from in the raw text of their Chinese Wikipedia article (English as second source), record a birthplace and, separately, the place the lead names them a singer of (`based`), and hand back the H16 files.

## What is in this folder
- `origins.json`: 1,522 records, one per artist per credit (793 distinct articles), all of them claims the evidence check found. Fields as H16: `credit, artist, kind, country, url, quote, read`, plus `article` (the zh article title), `basis` (where `country` was read), `identity` (how the article was tied to the credit), `based` and `based_quote` where the lead's place differs from `country`, and `note` for 23 artists the chart page links whose article does not call them a musician (radio hosts, actors credited on a duet).
- `sources.json`: 866 claims under `"H42"` in the shape `tools/check_evidence.py` reads (`kind` is `origin` or `based`).
- `evidence-check.json`: the check's output for `sources.json`.
- `unverified.json`: 116 records (108 distinct names) with no origin, each with `result` (`no article`, `ambiguous`, `not found`, `not an artist`, `not found by the check`) and the reason.
- `unsure-splits.md`: the 31 credits whose split I am unsure of.
- `credits.json`: every credit with its split, row count and which places it charted in. `read.json`: what the reader took from each article (lead text, both quotes), for checking. `links.json`, `disambiguation.json`: working files.
- `scripts/`: `step1_links.py` to `step5_out.py`, run in order from this folder with the H38 rows file as argument (`places.py` holds the place-name table, `lib.py` the fetch with its cache). The article texts are not committed; `step3_fetch.py` fetches them again.

## How it was done
1. **Split.** I read the raw text of the 49 chart pages H38 used and mapped each linked name to its article. A credit that is itself a linked name is one artist (so "Robynn & Kendy" stays one act). Otherwise it was split on 、 / ， and "feat./ft./featuring" (any case), then on "&" only when every piece is a linked name; "A 与 B" was split; "陳 豪" (a space inside a two-character name) was joined; "6號@RubberBand" was taken as the member. 群星, －休榜－, －待补充－ and 第二週冠軍 are not artists.
2. **Article.** Each artist's zh article was fetched through the API (redirects and the zh script variants followed, so 张学友 and 張學友 reach the same article), 50 titles a request. The evidence address is `https://zh.wikipedia.org/wiki/<title>?action=raw`, which returns the same text. A title that leads to a disambiguation page was followed only where the page has exactly one entry for that name described as a singer or band (10 artists, e.g. 陈琳 → 陳琳 (歌手)); the `identity` field says so.
3. **Identity.** A name the chart page links is taken to be that article. A name looked up by its text (no link) or through a disambiguation page is accepted only if the article's lead describes a musician and either names a place-and-occupation run or names one of the songs the credit charted with. This removed, for example, 王焱 (a footballer), 何影 (an archer), 马良 (a Three Kingdoms official), 农夫 (the article on farmers, where the credit means the Hong Kong duo), 小霞 (a Pokémon character).
4. **Where from.**
   - Person, `country`: the birthplace, from the infobox `出生地點` line, else a "出生於…/生於…/於…出生" phrase in the article that is not about a relative, else a "X人" (native of X) phrase in the lead. Places are mapped to present-day codes: 英屬香港 → HK, 葡屬澳門 → MO, a Republic-of-China-era mainland place → CN, a Taiwan place → TW. If no birthplace is found, `country` is the lead's place and `basis` says "lead sentence (no birthplace found)".
   - Group, `country`: the infobox `出身地`, else "來自X的…樂團" in the lead's first sentence, else the lead's place.
   - `based` (both): the first "<place> … <occupation>" run in the lead's first sentence (or first two if the first is under 40 characters), with no comma between them, e.g. "[[香港]]男歌手", "臺灣獨立樂團", "美籍華裔創作男歌手". Two places joined by 和/及 are both kept ("香港及台灣創作男歌手" → HK, TW). A place that is part of a station's name (香港電台) is skipped. It is recorded only where it differs from `country`.
   - Kind: group if the lead's run ends in a group word (組合, 樂隊, 樂團, 團體…) or the infobox lists members; a group word followed by 成員/主唱/之一 ("組合軟硬天師成員") is a member, so a person.
5. **Quote.** Each quote is a piece of the raw article copied as it stands (asserted by the script): the infobox line up to the first reference or template, or the run of the lead from the place word to the occupation word, which may hold link brackets ("香港]]男[[歌手"); the check normalises punctuation, so these match.
6. **Check.** `python3 tools/check_evidence.py work/2026-12-03-H42/sources.json --out work/2026-12-03-H42/evidence-check.json`: 865 of 866 found. The one not found is 林心如's birthplace line, whose value is wrapped in `<nowiki>` tags that the quote kept; `scripts/step6_filter.py` moved her to `unverified.json`.
7. **Second reading.** Two Sonnet sub-agents each read 80 randomly chosen results (seed 42) with the article's lead and both quotes, no web, and marked any reading they thought wrong. They marked 2 of 160, both low confidence. I settled both: 黃天頤 had been read as "based in Hong Kong" from 香港電台 (the station's name); I changed the rule (step 4) and she is now `not found`. 陶喆's `based` = US comes from "美籍華裔創作男歌手" (American nationality, Chinese heritage); I kept it, since the lead names him an American singer, but four `based` values come from an "X籍" nationality phrase (陶喆, 王若琳 US; 吳亦凡 CA; 蔣卓嘉 AU) and the lead may prefer to treat those as nationality rather than base (question 2).

## What was found
- **How far:** the whole list, all 1,193 credits, down to the last one.
- **Credits:** 1,080 fully resolved (every artist in them has a checked origin), 31 partly, 82 not at all. By chart rows: 10,033 of 10,203 rows have every artist resolved: Hong Kong 9,297 of 9,377, Taiwan 211 of 221, mainland China 525 of 605.
- **Artists (distinct articles):** 793 found (702 persons, 91 groups); 108 names not found (67 with no zh article, 21 ambiguous, 15 not found in an article that exists, 4 not an artist, 1 not found by the check).
- **Basis of `country`:** infobox birthplace 463, "born in" phrase in the article 87, "native of" in the lead 23, lead place with no birthplace found 129 (persons), group lead place 76, group infobox 出身地 13, group "來自" 2.
- **Countries (distinct artists):** HK 413, CN 179, TW 139, US 15, MY 11, MO 11, CA 8, SG 8, KR 5, JP 2, PH 1, GB 1, AU 1.
- **Born elsewhere than the place the lead names them a singer of: 72 artists.** Born in mainland China, a Hong Kong singer: 33 (黎明, 王菲, 張敬軒, 鄧紫棋, 許冠傑, 羅文, 林峯, 呂方, 汪明荃…). Born in Canada, Hong Kong: 8 (林奕匡, 鄭欣宜, 蔡卓妍, 陳冠希…); USA, Hong Kong: 6 (側田, 方大同, 何雁詩, 鄭嘉穎…); Taiwan, Hong Kong: 3 (葉蒨文, 楊采妮, 有耳非文); Macau, Hong Kong: 3; Malaysia, Hong Kong: 2 (李幸倪, 彭羚); USA, Taiwan: 3 (許慧欣, 袁詠琳, 劉艾立); mainland China, Taiwan: 2 (劉家昌, 柯受良); South Korea, Taiwan: 2; and 10 others one each. Under the H16 rule (nationality in the lead first) these 72 would get the lead's place; under a birthplace rule they get the birthplace. This is the decision the assignment asked to put to the lead.
- **Persons with no birthplace (129)** have the lead's place as `country`; for them `country` and `based` are the same reading, so `basis` must be read before counting them as birthplaces.

Not found, by kind:
- **No article** (67): mostly mainland singers in the 1990s Dongfang and China Pop Chart rows, credited by name and with no zh article (甘苹, 孙美娜, 谢东, 陈少华, 程闯, 甄凌…), Hong Kong guests and newcomers (邱穎欣, 陳嘉露, 何國禧, 王雅文, VnP, INK, The Masters), and label billings (寶麗金群星, 英皇群星, TVB 群星, 聲夢傳奇2學員). 满江, 高林生, 金学峰, Irene A and 王啟文 are linked on the chart page but the link leads to no article.
- **Ambiguous** (21): disambiguation pages with no single music entry (陳豪, 李建, 小娟, 蒙, 群星) or one I could not fetch (刘海波 (歌手): Wikipedia answered "too many requests" twice); names looked up by text that landed on someone else (see step 3; also 乔任梁, 韩晓, 宋豪輝 and 易烊千玺 by name, whose articles describe actors, and 十个勤天, a reality-show group).
- **Not found** (15): the article gives no birthplace and its lead names no place, e.g. TFBOYS and 时代少年团 ("时代峰峻旗下的…组合"), 水木年华, Dry, R.O.O.T ("一隊以香港為家…的樂隊", which the rules do not read), 李春波 (only 籍贯), 威利 (linked from the credit 威鎮樂隊), the radio hosts 黃天頤 and 苦榮/小苦妹 (卓韻芝), 劉天蘭.
- **Not an artist** (4): the linked article is a programme or film: 新香蕉俱樂部 (and BBR, linked to it), 聲夢傳奇, Huntr/x (linked to the film 《Kpop 獵魔女團》).

## Sources
- Chinese Wikipedia, raw article text: `https://zh.wikipedia.org/wiki/<title>?action=raw`, read 2026-12-03, for every record; the address of each is in `origins.json`.
- The chart pages listed in H38's `chart.rows.json` (raw text, read 2026-12-03), used only to find which article each credit links to, not as evidence.
- English Wikipedia was not used: every name with a Chinese article was answered from it, and for the 67 with no Chinese article an English title cannot be found from the Chinese name without guessing.

## What fell short
- **108 names have no origin**, each in `unverified.json` with its reason. For the 67 with no article, Baidu Baike or the singer's label would be the next source, but neither is a source this assignment names.
- **Reading is pattern-based.** I read about 150 results by eye while writing the rules and the Sonnet check found 2 errors in 160; a remaining risk is a place word inside another phrase (as 香港電台 was). The place table is `scripts/places.py`; short ambiguous names (沙田, 大埔, 太子, 北角, 上水, 德州) were removed from it after they misread a mainland birthplace.
- **"X人" (native of X)** is used for 23 persons as a birthplace. In Chinese it usually names the home town, which can be the ancestral home rather than the birthplace; `basis` marks them.
- **The disambiguation step fetched a second page** for 10 artists, beyond "one fetch per source". It follows only an entry the disambiguation page itself describes as a singer or band, and `identity` records it.
- **Wikipedia rate-limited** the run once (HTTP 429); one disambiguation entry (刘海波 (歌手)) stayed unfetched.

## Questions for the lead
1. **Birthplace or base for "Made there".** 72 artists were born somewhere other than the place the lead names them a singer of; 33 of them are Hong Kong singers born in mainland China. `country` holds the birthplace and `based` the lead's place. Which should the site use for these rows? (A Hong Kong chart row by 王菲 would be "made in Hong Kong" by `based`, not by `country`.)
2. **Nationality phrases.** Four `based` values come from "美籍…/加拿大籍…/澳大利亞籍…歌手" (陶喆, 王若琳, 吳亦凡, 蔣卓嘉). Read as base, or as nationality and dropped?
3. **Republic-of-China-era mainland birthplaces** (許冠傑, 羅文, 徐小鳳, 汪明荃, 泰迪羅賓, 柯受良) are mapped to CN, the place today. Is that the right reading for the site?
4. **Kinmen.** 流氓阿德 was born in 金門縣 (Fujian Province, ROC): mapped to TW. Agree?
