"""Writes sources.json: every claim with its address, a string copied from the raw page text, and the date read."""
import json, os
R = '2026-12-09'
W = 'https://en.wikipedia.org/wiki/'
def c(field, url, quote, artist=None, title=None, kind='def', song=None, note=None):
    d = {'kind': kind, 'field': field, 'artist': artist, 'title': title, 'url': url, 'quote': quote, 'read': R}
    if song: d['song'] = song
    if note: d['note'] = note
    return d
JULIE = 'https://ja.wikipedia.org/wiki/%E5%8B%9D%E6%89%8B%E3%81%AB%E3%81%97%E3%82%84%E3%81%8C%E3%82%8C_(%E6%B2%A2%E7%94%B0%E7%A0%94%E4%BA%8C%E3%81%AE%E6%9B%B2)'
S = {
 'filipinofolk': [
  c('genre, scope', W+'Philippine_folk_music', 'Aside from the music of Indigenous peoples, another major Philippine folk music tradition is the "Spanish influenced" tradition associated with the Philippines\' lowland majority peoples.'),
  c('began (Spanish period)', W+'Philippine_folk_music', 'Some of these musical forms, notably the metrical romances, were introduced during the Philippines\' Spanish period of rule, and later adopted and adapted by local artists.'),
  c('repertoire', W+'Philippine_folk_music', 'Yet others are westernized versions of tunes dating to the Philippine precolonial period'),
  c('name', W+'Philippine_folk_music', 'these westernized lowland traditions often monopolizes the label of "Philippine folk music."'),
  c('dance forms', W+'Philippine_folk_music', 'Dance Music falling under this category may also be called Habanera, Jota, Fandango, Polka, Curacha, etc.'),
  c('the candidate name', W+'Waray-Waray_(song)', 'is a 1953 Filipino folk-pop song associated with the ethnolinguistic identity of the', 'Sylvia La Torre', 'Waray-Waray', 'song', 's_tmztg8ebsb', 'from H49'),
  c('folk melody', W+'Waray-Waray_(song)', 'Prior to 1953, the song already existed as a traditional regional folk melody of Samar and Leyte', 'Sylvia La Torre', 'Waray-Waray', 'song', 's_tmztg8ebsb'),
  c('composed setting', W+'Waray-Waray_(song)', 'The Filipino version known today was composed by Juan Lorenzo Silos Jr. with lyrics by National Artist of the Philippines for Music Levi Celerio.', 'Sylvia La Torre', 'Waray-Waray', 'song', 's_tmztg8ebsb'),
  c('novelty', W+'Waray-Waray_(song)', 'It later became one of the most recognizable novelty and regional songs in Philippine popular music', 'Sylvia La Torre', 'Waray-Waray', 'song', 's_tmztg8ebsb'),
 ],
 'rock': [
  c('name, began, parent', W+'Rock_music', 'Rock music is a genre of popular music that originated in the United States as "rock and roll" in the late 1940s and early 1950s, developing into a range of styles from the late 1950s to mid-1960s, primarily in the United States and United Kingdom.'),
  c('umbrella term', W+'Rock_music', 'this would eventually lead to the umbrella term "rock" for the genre as a whole'),
  c('sound', W+'Rock_music', 'Rock is typically centered on the electric guitar, usually as part of a rock group with an electric bass guitar, drums, and one or more singers.'),
  c('subgenres', W+'Rock_music', 'By the late 1960s "classic rock" period, a few distinct rock music subgenres had emerged'),
  c('name, began (French)', 'https://fr.wikipedia.org/wiki/Rock', 'Le rock est un genre musical apparu dans les années 1950 aux États-Unis et qui se développe en différents sous-genres à partir des années 1960'),
  c('umbrella term, parents (German)', 'https://de.wikipedia.org/wiki/Rockmusik', 'Rockmusik, kurz auch Rock, dient als Oberbegriff für Musikrichtungen'),
  c('parents (German)', 'https://de.wikipedia.org/wiki/Rockmusik', 'mit anderen Musikstilen wie z. B. Beatmusik und Blues entwickelt haben'),
  c('song genre', JULIE, 'ロック', '沢田研二', '勝手にしやがれ', 'song', 's_0bcj500067', 'from H49 (infobox genre)'),
  c('song date', JULIE, '1977年5月21日にポリドール・レコードより発売された', '沢田研二', '勝手にしやがれ', 'song', 's_0bcj500067'),
  c('album genre', W+'American_Boy_%26_Girl', 'Rock', 'Garland Jeffreys', 'Matador', 'song', 's_5tfdqw4fyk', 'from H49 (album infobox genre)'),
  c('song on album', W+'American_Boy_%26_Girl', '"Matador" became a hit in Germany, reaching number 2 on the singles chart.', 'Garland Jeffreys', 'Matador', 'song', 's_5tfdqw4fyk'),
 ],
 'softpop': [
  c('soft pop is sunshine pop', W+'Sunshine_pop', 'Sunshine pop (originally called soft pop and soft rock'),
  c('sunshine pop period and place', W+'Sunshine_pop', 'is a loosely defined form of pop music that was first associated with early soft rock producers and songwriters based in Los Angeles, California, during the mid- to late 1960s'),
  c('song filed', W+'Thank_You_(Dido_song)', 'The song is classified as a soft pop song with pop elements.', 'Dido', 'Thank You', 'song', 's_hsk5qfc9w0'),
 ],
 'feestmuziek': [
  c('song filed', 'https://nl.wikipedia.org/wiki/De_bostella', 'Nederpop, feestmuziek, bostella', 'Johnny Kraaykamp & Rijk de Gooyer', 'De Bostella', 'song', 's_wfvv4ke6r7'),
  c('song is a cover of a dance tune', 'https://nl.wikipedia.org/wiki/De_bostella', 'is een cover van "(Viens danser) la bostella", dat werd geschreven door Perez Pilar', 'Johnny Kraaykamp & Rijk de Gooyer', 'De Bostella', 'song', 's_wfvv4ke6r7'),
  c('song is by a comic duo', 'https://nl.wikipedia.org/wiki/De_bostella', 'is een nummer van het Nederlandse komische duo Johnny & Rijk', 'Johnny Kraaykamp & Rijk de Gooyer', 'De Bostella', 'song', 's_wfvv4ke6r7'),
  c('bostella is a dance', 'https://nl.wikipedia.org/wiki/Bostella', 'De bostella is een dans. Het is een muziekgebonden dans die alleen op een bepaald muziekstuk gedanst kan worden.'),
  c('Nederpop', 'https://nl.wikipedia.org/wiki/Nederpop', 'Nederpop is popmuziek gemaakt door Nederlandse bands en artiesten.'),
  c('levenslied is sentimental song', 'https://nl.wikipedia.org/wiki/Levenslied', 'Een levenslied is een lied dat de dingen uit met name de schaduwzijde van het leven bezingt.'),
 ],
 'bembe': [
  c('bembé is a religious fiesta', 'https://es.wikipedia.org/wiki/Bemb%C3%A9', 'El bembé es una fiesta afrocubana para los Orishas en la mitología yoruba.'),
  c('bembé as a bell pattern', W+'Bell_pattern', 'The most commonly used key pattern in sub-Saharan Africa is the seven-stroke figure known in ethnomusicology as the standard pattern'),
  c('song genres', 'https://es.wikipedia.org/wiki/Burundanga_(canci%C3%B3n)', 'Es una canción de carácter lúdico en los géneros de guaracha y son montuno, considerada un clásico de la música afrocubana.', 'Celia Cruz, La Sonora Matancera', 'Burundanga', 'song', 's_fgj42v3eay'),
  c('composer called it bembé', 'https://es.wikipedia.org/wiki/Burundanga_(canci%C3%B3n)', 'Es clasificado por su autor como «bembé»', 'Celia Cruz, La Sonora Matancera', 'Burundanga', 'song', 's_fgj42v3eay'),
  c('recorded 1953 in Havana', 'https://es.wikipedia.org/wiki/Burundanga_(canci%C3%B3n)', 'Burundanga fue originalmente grabada en La Habana el 15 de junio de 1953', 'Celia Cruz, La Sonora Matancera', 'Burundanga', 'song', 's_fgj42v3eay'),
 ],
 'countryirish': [
  c('genre', W+'Country_and_Irish', 'is a musical subgenre in Ireland formed by mixing North American country-style music with Irish influences'),
  c('where', W+'Country_and_Irish', 'It is especially popular in the rural Midlands and North-West of the country.'),
  c('parent: showbands', W+'Country_and_Irish', "Country and Irish music emerged from Ireland's showband scene, where local bands would play American pop standards tailored to Irish sensibilities."),
  c('first songwriter', W+'Country_and_Irish', 'is regarded as the first songwriter to compose songs in an American country music style with lyrics that specifically referenced Irish subject matter'),
  c('McCauley from 1953', W+'Johnny_McCauley', 'As a young adult, he moved to London and in 1953 began singing professionally with his band, the Westernaires, at the Galtymore Club, Cricklewood.'),
  c('Irish songs in country style', W+'Music_of_Ireland', 'This often resulted in traditional Irish songs being sung in a country music style.'),
  c('first major act', W+'Music_of_Ireland', 'Big Tom and The Mainliners were the first major contenders in this genre, having crossed over from the showband era of the 1960s.'),
  c('first major act, date', W+'Big_Tom', 'he started his career in 1966 as the frontman of the Irish showband Big Tom and The Mainliners'),
  c('origin point', W+'Big_Tom', 'Big Tom lived in Oram, just outside Castleblayney.'),
  c('song: her ballads', W+'Bridie_Gallagher', 'Bridie sang mainly ballads or as they later became known as Country and Irish.', 'Bridie Gallagher', "A Mother's Love's a Blessing", 'song', 's_n6hymnv7yp'),
  c('song: date', W+'Bridie_Gallagher', 'Gallagher shot to fame in 1956 with her recording of "A Mother\'s Love\'s A Blessing"', 'Bridie Gallagher', "A Mother's Love's a Blessing", 'song', 's_n6hymnv7yp'),
  c('Irish ballad is folk song', W+'List_of_Irish_ballads', 'The following are often-sung Irish folk ballads and folk songs.'),
 ],
 'noha': [
  c('earliest gatherings with nawha', W+'Mourning_of_Muharram', 'may have continued to annually organize such mourning gatherings, which also featured Karbala elegies (nawha)'),
  c('first anniversary elegies', W+'Mourning_of_Muharram', 'They are said to have gathered at his grave site on the first anniversary of his death, where they mourned his loss and recited elegies.'),
  c('Tawwabun date', W+'Mourning_of_Muharram', 'which they did in what became known as the Tawwabun uprising of 685'),
  c('elegists at Jafar al-Sadiq', W+'Mourning_of_Muharram', 'is said to have regularly hosted poets who composed and recited Karbala elegies'),
  c('first public processions, 963', W+'Mourning_of_Muharram', 'On Ashura 963, during the reign of the first Buyid ruler'),
  c('chest-beating to elegies', W+'Mourning_of_Muharram', 'Another component of mourning gatherings is the self-flagellation of participants to the rhythm of Karbala elegies.'),
  c('Iran from the 12th century', W+'Mourning_of_Muharram', 'Muharram rituals had reached Iran as early as the twelfth century'),
  c('Urdu marsiya 16th century', W+'Marsiya', 'Marsiyas in Urdu first appeared in the sixteenth century in the Deccan kingdoms of India.'),
  c('noha is a sub-part of marsiya', W+'Noha', 'The sub-parts of Marsiya are called Nowheh and Soaz, which means lamentation.'),
  c('Kashmiri nowha 1923', W+'Noha', 'However in 1923, a first of its kind, free elegiac verses were recited from Kamangarpora in downtown city of Srinagar'),
  c('metre follows chest-beating', W+'Noha', 'the metre of nauha should be synchronous with rhythm of flagellation or chest hitting practice'),
 ],
}
json.dump(S, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sources.json'), 'w'), ensure_ascii=False, indent=1)
print(sum(len(v) for v in S.values()), 'claims')
