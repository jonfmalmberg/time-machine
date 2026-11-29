from w import search
Q=[('nl','Lijst van nummer 1-hits in de Nederlandse Top 40'),('nl','Single Top 100 nummer 1 jaaroverzicht'),
('vi','Làn Sóng Xanh giải thưởng'),('vi','bảng xếp hạng bài hát số một'),('en','List of number-one songs Vietnam'),
('en','Philippines Hot 100 number-one songs list'),('en','List of Philippines Top 20 number-one'),('tl','talaan ng mga numero unong awit'),
('th','รายชื่อเพลงอันดับหนึ่ง'),('en','Thailand Top 100 number one list'),
('uk','Список синглів номер один Україна'),('uk','TopHit Україна річний чарт'),('ru','TopHit Украина годовой чарт'),
('ar','قائمة الأغاني الأولى مصر'),('ar','أفضل أغنية عربية لعام'),('fa','فهرست آهنگ‌های برتر سال'),('ur','سال کا بہترین گانا'),('bn','বছরের সেরা গান তালিকা'),
('en','Lux Style Award for Best Song'),('en','Coke Studio Pakistan'),('en','Filmfare Award for Best Male Playback Singer'),('en','Pakistani film songs list by year'),
('en','Kenya music awards song of the year'),('en','Tanzania Music Awards song of the year'),('en','Uganda music awards song of the year'),('en','Ghana Music Awards Song of the Year'),
('kk','Қазақстан чарт'),('uz','Oʻzbekiston musiqa chart'),('en','Ethiopian music top songs by year'),('am','የአመቱ ምርጥ ዘፈን')]
for l,q in Q: print(l,q,'->',search(l,q,8), flush=True)
