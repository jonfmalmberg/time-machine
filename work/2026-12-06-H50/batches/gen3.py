import json
R=[
("britpop","NO","no","medium","Britpop is a nation-named movement and I know of no Norwegian acts billed as Britpop."),
("britbeat","NL","yes","medium","Dutch beat groups such as the Golden Earrings, Q65 and the Motions played this guitar-group sound in the 1960s (called nederbeat)."),
("baroque","DK","yes","medium","The Danish royal court and Copenhagen churches had composers and musicians playing baroque music, such as Johann Ernst Hartmann."),
("ethiojazz","FR","yes","medium","Arat Kilo, a Paris-based band, plays Ethio-jazz in the Mulatu Astatke manner."),
("coupe","BJ","unsure","low","I do not know enough about Beninese club music to say whether local acts made coupe-decale."),
("guoyue","SG","yes","medium","Singapore has long had Chinese orchestras such as the People's Association Chinese Orchestra and the Singapore Chinese Orchestra playing modern Chinese national music."),
("zamrock","US","unsure","low","I cannot name US acts playing Zamrock itself, though reissues drew attention there."),
("moderntrap","CH","yes","medium","Swiss rappers such as Lugatti & 9Millimeter and Monet192 have made trap in the Atlanta mould."),
("baroque","MX","yes","high","Manuel de Sumaya and Ignacio Jerusalem composed baroque music at Mexico City cathedral."),
("phonk","AR","unsure","low","There may be Argentine drift phonk producers but I cannot name any with confidence."),
("ragtime","BE","unsure","low","I know of no Belgian ragtime composers or recordings, but cannot rule them out."),
("mambo","DE","unsure","low","German dance orchestras probably recorded mambo in the 1950s but I cannot name acts with confidence."),
("guoyue","HK","yes","high","The Hong Kong Chinese Orchestra (founded 1977) and earlier local Chinese music ensembles play modern Chinese national music."),
("melodic","DK","unsure","low","Danish rappers used Auto-Tune in these years but I cannot name any who made this melodic 808s style."),
("emorap","AU","unsure","low","I am not sure of Australian emo rap acts in 2016-2020."),
("chicagoblues","GB","yes","high","John Mayall, Alexis Korner, Cyril Davies and the early Rolling Stones played electric Chicago-style blues in Britain."),
("europop","FI","unsure","low","Finland sent Eurovision entries but I cannot name Finnish acts making English-language Europop in these years."),
("salsa","VE","yes","high","Oscar D'Leon, Dimension Latina and Federico y su Combo Latino made salsa in Venezuela."),
("synthrevival","ID","unsure","low","I do not know of Indonesian acts making this specific 1980s-rebuilding pop."),
("calypso","US","yes","high","Harry Belafonte and New York-based Trinidadian calypsonians such as Lord Invader recorded calypso in the US."),
("reggaeton","RO","unsure","low","Romanian pop acts have used reggaeton rhythms but I cannot name any who made the genre."),
("eurodance","UA","unsure","low","I cannot name Ukrainian Eurodance acts of the 1990s with confidence."),
("salsa","NI","yes","medium","Luis Enrique Mejia (Nicaraguan singer called the Prince of Salsa) made salsa."),
("vaporwave","BR","unsure","low","Brazil has a strong future funk scene but I cannot name Brazilian vaporwave acts in this period with confidence."),
("ndombolo","CI","unsure","low","Congolese musicians worked in Abidjan but I cannot name Ivorian-based ndombolo acts."),
("nuevacancion","FR","yes","high","Quilapayun, exiled Chilean nueva cancion group, was based in Paris from 1973."),
("indiefolk","IS","yes","high","Of Monsters and Men, Asgeir and Mugison made indie folk in Iceland."),
("punk","CH","yes","medium","Swiss punk bands of 1977-80 such as the Nasal Boys and Kleenex made punk in Zurich."),
("amapiano","UG","unsure","low","Ugandan artists have released amapiano-style tracks but I cannot name them with confidence."),
("soca","CA","yes","low","Toronto's Caribbean community around Caribana has a local soca scene, though I cannot name acts with certainty."),
("gfunk","GB","unsure","low","I know of no British G-funk acts with confidence."),
("folkrev","DE","yes","high","Burg Waldeck festival singers Hannes Wader, Reinhard Mey and Franz Josef Degenhardt made German folk revival songs."),
("ukdrill","SE","yes","low","A Swedish drill scene exists in Stockholm and Gothenburg, but I cannot name acts with certainty."),
("arabpop","BH","yes","low","Bahraini pop singers such as Khalid Al Sheikh recorded Arabic pop, though I am unsure of the details."),
("highlife","CM","unsure","low","Anglophone Cameroon had highlife bands but I cannot name any."),
("glamrock","NL","unsure","low","I cannot name Dutch glam rock acts of 1971-75 with confidence."),
("amapiano","SZ","unsure","low","Eswatini is next to South Africa and likely has amapiano producers, but I cannot name any."),
("mahraganat","JO","unsure","low","I do not know whether Jordanian acts made mahraganat itself."),
("dancepop","LB","yes","medium","Lebanese pop stars such as Nancy Ajram and Myriam Fares made dance-floor pop."),
("mariachi","RS","unsure","low","I do not know of Serbian mariachi ensembles with confidence."),
("thrash","IT","yes","high","Bulldozer and Necrodeath made thrash and extreme metal in Italy."),
("kpop","TW","no","medium","K-pop is a nation-named genre and Taiwan's acts are Mandopop; I know of no Taiwan-based acts called K-pop."),
("mariachi","BO","unsure","low","I do not know of Bolivian mariachi ensembles with confidence."),
("latinpop","MX","yes","high","Luis Miguel, Thalia and Paulina Rubio made Latin pop in Mexico."),
("kizomba","ST","unsure","low","Santomean music is linked to Angola's, but I cannot name kizomba acts there."),
("classical","US","yes","medium","Moravian composer Johann Friedrich Peter and others such as Alexander Reinagle and Francis Hopkinson composed in the classical style in the US."),
("ukdrill","CA","yes","low","Toronto has a drill scene with local rappers, though I cannot name acts with certainty."),
("nashvillesound","GB","no","medium","Nashville sound is a place-named style and I know of no British acts called that."),
("rnb","GB","unsure","low","British R&B acts of the 1960s played Chicago blues, not jump bands, and I cannot name UK jump-band acts."),
("tinpan","NL","unsure","low","Dutch songwriters wrote popular songs in this era but I cannot say any made Tin Pan Alley style."),
]
d="/tmp/claude-0/-home-claude-time-machine/61bb12c8-f4dd-5731-afdc-7137dac9be3d/scratchpad/tm/work/2026-12-06-H50/batches/"
inp=json.load(open(d+"in2.3.json"))["pairs"]
assert len(inp)==len(R)
out=[]
for p,r in zip(inp,R):
    assert p["genre"]==r[0] and p["place"]==r[1],(p["genre"],r)
    out.append(dict(genre=r[0],place=r[1],made=r[2],confidence=r[3],reason=r[4]))
json.dump(out,open(d+"second.3.json","w"),indent=1)
print(len(out))
