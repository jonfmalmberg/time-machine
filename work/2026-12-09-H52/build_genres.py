"""Writes genres.proposed.json, parentage.proposed.json and moves.json. Evidence entries point at sources.json as '<key>:<index>'.
Left out on purpose, as in H48 and H51: tier, row and judgements (the lead's layout and ranking), markers (not asked)."""
import json, os
D = os.path.dirname(os.path.abspath(__file__))
def ev(k, *n): return ['%s:%d' % (k, i) for i in n]
G = [
 {"id":"filipinofolk","name":"Philippine lowland folk song","region":"seasia","family":"sea","tradition":"filipinosong","began":1600,
  "began_basis":"estimate: the source says these forms were introduced during the Spanish period of rule and adopted by local artists; it gives no year",
  "ended":None,
  "origin":{"text":"Lowland Luzon and the Visayas (judgement: the source names the lowland majority peoples, no place; the point is Manila)","lat":14.6,"lon":120.98,"country":"PH"},
  "definition":{"window":"Spanish period onward; recorded in popular arrangements from the 1950s",
   "sound":"Folk songs and dance tunes of the Christian lowland Philippines (Tagalog, Visayan and other languages) in Spanish-era forms such as the habanera, jota and polka, sung to guitar or string band; from the 1950s also new popular settings of folk melodies, as Sylvia La Torre's 'Waray-Waray'."},
  "subgenres":[],"aliases":["Philippine folk music","Awiting-bayan","Filipino folk-pop"],
  "line":"A song goes here when it is a lowland Philippine folk song, traditional or a popular setting of a folk melody. It goes to harana when it is a serenade, to kundiman when it is the slow art song of longing, to opm for the Manila sound and later original Filipino pop.",
  "evidence":{"genre":ev('filipinofolk',0,3),"began":ev('filipinofolk',1),"repertoire":ev('filipinofolk',2,4),"song":ev('filipinofolk',5,6,7,8)}},
 {"id":"rock","name":"Rock","region":"nam","family":"rock","tradition":"rockt","began":1965,
  "began_basis":"estimate: 'developing into a range of styles from the late 1950s to mid-1960s', which 'would eventually lead to the umbrella term \"rock\" for the genre as a whole' (English); French says sub-genres from the 1960s; German says the umbrella covers styles since the end of the 1960s",
  "ended":None,
  "origin":{"text":"United States and United Kingdom (the sources give no city; London is a judgement)","lat":51.51,"lon":-0.13,"country":"GB"},
  "definition":{"window":"mid-1960s onward",
   "sound":"Songs built on electric guitars, bass guitar and drums with one or more singers, over a 4/4 backbeat, grown out of rock and roll, beat and blues. This record is the genre as a whole, for songs whose sources file them plain 'rock'."},
  "subgenres":["Classic rock"],"aliases":["Rock music","Rockmusik","ロック"],
  "line":"A song goes here only when its sources file it plain 'rock' and no narrower record fits its sound, time and place: hard rock, blues rock, folk rock and heartland rock (H33), pop rock, soft rock, punk, glam, prog, grunge, Britpop, or a national rock record (Polish, Russian, Korean, Chinese and the others). It is the parent of those records in name only; the tree's lines are the lead's choice.",
  "evidence":{"name":ev('rock',0,4,5),"began":ev('rock',0,1,4),"definition":ev('rock',2),"subgenres":ev('rock',3),"parents":ev('rock',0,6)}},
 {"id":"countryirish","name":"Country and Irish","region":"eur","family":"folk","tradition":"countryt","began":1955,
  "began_basis":"estimate: it 'emerged from Ireland's showband scene' (our irishshow begins 1955); its first songwriter, Johnny McCauley, sang professionally from 1953 in London; Bridie Gallagher's 1956 ballads 'later became known as Country and Irish'; the first major act began in 1966",
  "ended":None,
  "origin":{"text":"Rural Irish Midlands and North-West (the source's words); the point at Castleblayney, home of Big Tom, the first major act, is a judgement","lat":54.12,"lon":-6.74,"country":"IE"},
  "definition":{"window":"mid-1950s onward; at its height from the late 1960s",
   "sound":"American country music sung with Irish subjects and accents, and traditional and sentimental Irish songs (Donegal, mother, emigration) sung in country style, to steel guitar, accordion and a dance-hall beat."},
  "subgenres":[],"aliases":["Culchie and Western","Irish country"],
  "line":"A song goes here when it is an Irish singer's sentimental ballad or country song of the dance-hall and radio audience. It goes to celticfolk when it is a traditional ballad sung in a folk style, to irishshow when it is a showband's cover of a chart hit.",
  "evidence":{"genre":ev('countryirish',0,5),"origin":ev('countryirish',1,8),"began":ev('countryirish',2,3,4,6,7,9,10)}},
 {"id":"noha","revision_of":"H51's noha record (held back in D69); only began, began_basis and definition.window change",
  "began":681,
  "began_basis":"attested as 'said to': the Tawwabun gathered at Husayn's grave on the first anniversary of his death and recited elegies (Mourning of Muharram); gatherings 'which also featured Karbala elegies (nawha)' may have followed annually under Zayn al-Abidin and Sakina (d. 735). No source dates the sung form as such: the dated landmarks after it are public chest-beating processions in Baghdad on Ashura 963, Urdu marsiya (of which noha is a part) from the sixteenth century, and Kashmiri nowha from 1923",
  "definition":{"window":"from the first anniversary of Karbala (681, 'said to'); public processions from 963; Urdu nohas inside the marsiya tradition from the sixteenth century; Kashmiri nowha from 1923"},
  "evidence":{"began":ev('noha',0,1,2,3),"landmarks":ev('noha',4,5,6,7,8,9,10)}},
]
P = [
 {"from":"iberianpop","to":"filipinofolk","kind":"principal","evidence":ev('filipinofolk',1),"note":"The source states Spanish-period forms, naming metrical romances; choosing iberianpop (which holds the romance) is my judgement."},
 {"from":"rocknroll","to":"rock","kind":"principal","evidence":ev('rock',0),"note":"Stated: rock 'originated ... as \"rock and roll\"'."},
 {"from":"britbeat","to":"rock","kind":"other","evidence":ev('rock',6),"note":"Stated in German (Beatmusik); the id is my choice."},
 {"from":"irishshow","to":"countryirish","kind":"principal","evidence":ev('countryirish',2),"note":"Stated: 'emerged from Ireland's showband scene'."},
 {"from":"nashvillesound","to":"countryirish","kind":"other","evidence":ev('countryirish',0),"note":"The source says 'North American country-style music'; nashvillesound (the country of the late 1950s and 1960s) is my choice of id."},
 {"from":"celticfolk","to":"countryirish","kind":"other","evidence":ev('countryirish',5),"note":"Stated: traditional Irish songs sung in a country style."},
]
M = [
 {"to":"filipinofolk","song":"s_tmztg8ebsb","artist":"Sylvia La Torre","title":"Waray-Waray","year":1954,"country":"PH","now":"kundiman (none fits)","why":"a popular setting of an Eastern Visayan folk melody; its page calls it folk-pop"},
 {"to":"rock","song":"s_0bcj500067","artist":"沢田研二","title":"勝手にしやがれ","year":1977,"country":"JP","now":"kayokyoku","why":"its page files it ロック; Japan has no rock record after groupsounds (1965-1970). Arguable: it won the year's Japan Record Award and kayōkyoku is what H49's Sonnet chose with high confidence"},
 {"to":"rock","song":"s_5tfdqw4fyk","artist":"Garland Jeffreys","title":"Matador","year":1980,"country":"BE","now":"poprock","why":"the album is filed Rock; no song page"},
 {"to":"countryirish","song":"s_n6hymnv7yp","artist":"Bridie Gallagher","title":"A Mother's Love's a Blessing","year":1956,"country":"IE","now":"celticfolk","why":"her page says her ballads later became known as Country and Irish. Arguable: 1956 is before the first major act, and a sentimental mother song is not a country arrangement in itself"},
 {"to":"son","song":"s_fgj42v3eay","artist":"Celia Cruz, La Sonora Matancera","title":"Burundanga","year":1953,"country":"CU","now":"son","why":"no move: its page files it guaracha and son montuno; bembé is the composer's label, a Santería fiesta and a bell pattern, not a song genre"},
 {"to":"poprock","song":"s_hsk5qfc9w0","artist":"Dido","title":"Thank You","year":2001,"country":"PT","now":"poprock","why":"no move: 'soft pop' as a genre is 1960s sunshine pop; for this 2001 song it is a loose descriptor"},
 {"to":None,"song":"s_wfvv4ke6r7","artist":"Johnny Kraaykamp & Rijk de Gooyer","title":"De Bostella","year":1967,"country":"NL","now":"levenslied","why":"no record fits: feestmuziek has no article; the song is a comic duo's Dutch cover of a French dance tune, filed Nederpop. levenslied (sentimental song) is wrong for it. Question 2 for the lead"},
]
for n, x in (('genres.proposed.json', G), ('parentage.proposed.json', P), ('moves.json', M)):
    json.dump(x, open(os.path.join(D, n), 'w'), ensure_ascii=False, indent=1)
print(len(G), len(P), len(M))
