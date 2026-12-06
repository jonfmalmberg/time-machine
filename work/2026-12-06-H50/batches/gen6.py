import json
R=[
("brass","PL","yes","high","Polish military and civic wind bands played marches throughout the 1800s, including regimental bands in all three partitions."),
("disco","PK","yes","medium","Nazia and Zoheb Hassan of Karachi recorded the disco album Disco Deewane in 1981 and charted widely at home."),
("yayue","KR","yes","medium","Korean court musicians at the Jongmyo and Munmyo shrines performed Chinese-derived ritual music (aak) from the 12th century."),
("calypso","BB","yes","high","Barbadian calypsonians such as Mighty Gabby and Grynner recorded and performed calypso for Crop Over."),
("rai","AE","unsure","low","I do not know of local Emirati acts playing raï, though Maghrebi migrants may have performed it."),
("electro","AT","unsure","low","I cannot say whether Austrian acts recorded 1980s electro of this kind."),
("anatolianpsych","DE","unsure","low","Turkish musicians lived in Germany in these years but I cannot name a band playing Anatolian psych there before 1980."),
("filmi","AE","no","medium","Hindi film songs were made in Indian studios and heard in the UAE through imports, with no Emirati film-song industry."),
("altrnb","KR","yes","high","Korean acts such as Dean, Crush, Zion.T and Heize released alternative R&B recordings in the 2010s."),
("cumbia","CR","unsure","low","Cumbia was popular in Costa Rica but I cannot name Costa Rican acts recording it."),
("calypso","SL","unsure","low","Calypso was known in Freetown but I cannot name local acts."),
("rocknroll","GB","yes","high","British acts such as Tommy Steele, Cliff Richard and Billy Fury recorded rock and roll in the late 1950s."),
("marabi","BW","unsure","low","I do not know enough about Botswana's township-style pennywhistle scene to say."),
("blues","SE","no","medium","Swedish blues bands emerged from the 1960s, after this early-blues genre had ended, and were not early-blues revivals as such."),
("neuedeutscheharte","AT","unsure","low","I cannot name Austrian acts known as Neue Deutsche Härte."),
("ukdrill","DE","unsure","low","German drill scenes emerged in the late 2010s but I cannot name acts playing the UK style with confidence."),
("gfunk","AT","unsure","low","I do not know of Austrian acts making G-funk."),
("tinpan","FI","unsure","low","Finnish songwriters wrote iskelmä in parallel, but I cannot say they wrote songs in the Tin Pan Alley style as such."),
("poprap","IN","unsure","low","Indian pop-rap acts such as Baba Sehgal existed but I am unsure of this exact style in 2000-2010."),
("grunge","GB","yes","medium","Bush, from London, were a British grunge-influenced band that charted in the 1990s."),
("nuevacancion","SE","yes","low","Chilean exiles in Sweden and Swedish singers such as Arja Saijonmaa performed nueva canción in the 1970s."),
("soulpop","BR","unsure","low","I do not know of Brazilian acts making British-style retro soul-pop."),
("filmscore","FR","yes","high","French composers such as Maurice Jaubert, Georges Delerue and Maurice Jarre wrote orchestral film scores."),
("countrypop","DK","unsure","low","Danish country acts existed but I cannot name any making country pop crossover."),
("synthpop","IE","yes","low","Irish new wave acts such as The Atrix played in the early 1980s synth and new wave scene."),
("hiphopsoul","NL","unsure","low","Dutch R&B acts existed in the 1990s but I cannot name any with confidence."),
("samba","US","yes","medium","Brazilian musicians living in the US, such as Carmen Miranda, recorded samba there from the 1940s."),
("soul","FI","unsure","low","I cannot name Finnish soul acts from the 1960s and 1970s."),
("dembow","US","unsure","low","Dominican communities in New York made dembow-related music but I cannot name acts with confidence."),
("soul","KE","unsure","low","I do not know of Kenyan acts playing soul in this period."),
("cloudrap","SE","yes","high","Yung Lean and the Sad Boys from Stockholm made cloud rap in the early 2010s."),
("mexbolero","CU","unsure","low","Cuba is the home of the parent bolero, and I cannot say whether Cuban trios played the Mexican style as defined."),
("porro","MX","unsure","low","Porro was popular in Mexico but I cannot name Mexican acts playing it."),
("brostep","BE","unsure","low","Belgian dubstep acts existed but I cannot name brostep ones."),
("tejano","GT","no","medium","Tejano is named for Texas and I know of no Guatemalan acts called Tejano."),
("celticfolk","NZ","yes","medium","British and Irish settlers in New Zealand from the 1840s performed their ballads and dance tunes."),
("ragtime","AU","yes","low","Australian pianists and bands played and published ragtime in the 1900s and 1910s."),
("jpop","SG","no","medium","J-pop is named for Japan, and Singapore's pop acts sang Mandopop or English-language pop, not J-pop."),
("funk","NG","yes","high","Nigerian acts such as William Onyeabor and Ofege recorded funk in the 1970s."),
("psych","VN","yes","medium","Saigon rock bands such as CBC Band played psychedelic-tinged rock in the late 1960s."),
("teenpop","TW","no","medium","The Max Martin sound was built in Sweden and Taiwanese pop acts of the era made Mandopop, not this style."),
("zouk","DM","unsure","low","Zouk was popular in Dominica, but I cannot name local acts recording it."),
("norwegianblackmeta","FI","no","medium","Finnish black metal acts such as Beherit and Impaled Nazarene played their own scene, not called Norwegian black metal."),
("britbeat","PH","no","medium","Filipino groups imitated British beat bands but were not called British beat."),
("poprap","PT","yes","medium","Portuguese rap acts such as Da Weasel made hook-driven radio rap in the 2000s."),
("crnb","SE","unsure","low","I cannot name Swedish acts playing new jack swing."),
("opera","TR","yes","high","Turkish composer Ahmed Adnan Saygun wrote the opera Özsoy in 1934 and Istanbul had local opera performances."),
("filmscore","DE","yes","high","German composers such as Werner Richard Heymann and Giuseppe Becce wrote film scores."),
("tinpan","NO","unsure","low","I cannot say whether Norwegian songwriters wrote in this style."),
("kidandali","TZ","no","medium","Kidandali is a Ugandan style, and Tanzanian acts played their own dansi and bongo styles."),
]
ids=[2546,2572,2595,2597,2598,2619,2622,2626,2627,2638,2639,2640,2648,2663,2678,2713,2715,2719,2759,2767,2793,2820,2826,2835,2840,2846,2859,2883,2896,2899,2903,2909,2916,2922,2927,2933,2941,2969,2971,2981,2985,2998,3012,3019,3038,3042,3054,3094,3098,3100]
d=json.load(open('/tmp/claude-0/-home-claude-time-machine/61bb12c8-f4dd-5731-afdc-7137dac9be3d/scratchpad/tm/work/2026-12-06-H50/batches/in2.6.json'))['pairs']
assert len(d)==len(R)==50
out=[]
for p,r in zip(d,R):
    assert p['genre']==r[0] and p['place']==r[1],(p['pair'],r)
    out.append(dict(genre=r[0],place=r[1],made=r[2],confidence=r[3],reason=r[4]))
json.dump(out,open('/tmp/claude-0/-home-claude-time-machine/61bb12c8-f4dd-5731-afdc-7137dac9be3d/scratchpad/tm/work/2026-12-06-H50/batches/second.6.json','w'),indent=1)
print(len(out))
