from w import search
Q=[('EC','es','intitle:Anexo intitle:"número uno" Ecuador'),('DO','es','intitle:Anexo intitle:"número uno" "República Dominicana"'),('CU','es','intitle:Anexo Cuba éxitos canciones'),
('UY','es','intitle:Anexo intitle:"número uno" Uruguay'),('PY','es','intitle:Anexo intitle:"número uno" Paraguay'),('CR','es','intitle:Anexo intitle:"número uno" "Costa Rica"'),
('HN','es','intitle:Anexo intitle:"número uno" Honduras'),('SV','es','intitle:Anexo intitle:"número uno" "El Salvador"'),('NI','es','intitle:Anexo intitle:"número uno" Nicaragua'),
('GR','en','intitle:"number-one" Greece singles'),('GR','el','Ελληνικό chart IFPI νούμερο ένα'),('CZ','cs','Seznam singlů na prvním místě v Česku'),('CZ','en','intitle:"number-one" Czech'),
('SK','sk','singly na prvom mieste Slovensko'),('BG','bg','класация номер едно България'),('RS','sr','лист синглова број један Србија'),('IS','en','intitle:"number-one" Iceland'),
('LT','en','intitle:"number-one" Lithuania singles'),('LV','en','intitle:"number-one" Latvia'),('EE','en','intitle:"number-one" Estonia'),('LU','en','intitle:"number-one" Luxembourg'),
('JM','en','Jamaica singles chart number one list'),('TT','en','Road March winners Trinidad'),('UA','en','intitle:"number-one" Ukraine'),('KZ','en','intitle:"number-one" Kazakhstan'),
('BY','en','intitle:"number-one" Belarus'),('IL','he','מצעד הפזמונים'),('GR','en','IFPI Greece chart history'),('CY','en','intitle:"number-one" Cyprus'),('MT','en','intitle:"number-one" Malta'),
('AE','en','intitle:"number-one" "United Arab Emirates"'),('SA','en','intitle:"number-one" "Saudi Arabia"'),('EG','en','intitle:"number-one" Egypt songs'),('MA','en','intitle:"number-one" Morocco songs'),
('HT','en','Haitian kompa hits list'),('IN','en','intitle:"India Songs"'),('PK','en','Pakistan Songs Billboard'),('BD','en','Bangladesh Songs Billboard'),('NG','en','x')]
for cc,l,q in Q:
    if q=='x': continue
    print(cc,l,q,'->',search(l,q,10), flush=True)
