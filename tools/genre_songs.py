"""The songs that define genres no list or course had songs for: named here, looked up in the library, tied to the genre in data/links/g/.

  python3 tools/genre_songs.py            says which of them the library has
  python3 tools/genre_songs.py missing    prints the others as a list for tools/library/add_songs.py
  python3 tools/genre_songs.py write      writes the links

A name that no catalogue has is dropped. Which songs stand for a genre is a judgement, like the choice of songs in the courses."""

import collections, json, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'library'))
from common import *
from rapidfuzz import fuzz
from styles import WORLD_LANES

LISTS = {
    # the genres placed earlier that had hardly a song of their own
    'agreek': (
        'GR',
        'Michael Levy - Epitaph of Seikilos; Atrium Musicae de Madrid - Orestes Stasimo; Atrium Musicae de Madrid - Epitaph of Seikilos; Christodoulos Halaris - Hymn to Apollo',
    ),
    'mesop': (
        'GB',
        'Michael Levy - Hurrian Hymn No. 6; Peter Pringle - The Epic of Gilgamesh in Sumerian; Stef Conner - The Flood',
    ),
    'uyghur': ('CN', 'Abdurehim Heyit - Qarshilashqanda; Sanubar Tursun - Arzu; London Uyghur Ensemble - Dolan Muqam'),
    'vedic': (
        'IN',
        'Challakere Brothers - Sri Rudram; Challakere Brothers - Purusha Suktam; Challakere Brothers - Chamakam',
    ),
    'baul': (
        'BD',
        'Farida Parveen - Khachar Bhitor Ochin Pakhi; Farida Parveen - Milon Hobe Koto Dine; Farida Parveen - Barir Kachhe Arshinagar; Paban Das Baul - Dil Ki Doya; Purna Das Baul - Golemale Golemale Pirit Koro Na; Lalon - Pagol Chara Duniya Chole Na',
    ),
    'pansori': (
        'KR',
        '이날치 - 범 내려온다; 이날치 - 별주부가 울며 여짜오되; 임방울 - 쑥대머리; 안숙선 - 사랑가; 김소희 - 춘향가; 박동진 - 흥보가',
    ),
    'peking': (
        'CN',
        '梅兰芳 - 贵妃醉酒; 梅兰芳 - 霸王别姬; 程砚秋 - 锁麟囊; 于魁智 - 空城计; 马连良 - 借东风; 裘盛戎 - 铡美案',
    ),
    'kunqu': ('CN', '张继青 - 皂罗袍; 单雯 - 皂罗袍; 华文漪 - 游园惊梦; 沈丰英 - 牡丹亭'),
    'longsong': (
        'MN',
        'Khusugtun - Uyakhan Zambuu Tiviin Naran; Namjiliin Norovbanzad - Uyakhan Zambuu Tiviin Naran; Namjiliin Norovbanzad - Jaakhan Sharga',
    ),
    'kuy': (
        'KZ',
        'Kurmangazy - Saryarka; Kurmangazy - Adai; Kurmangazy - Balbyrauyn; Asylbek Ensepov - Adai; Turan Ensemble - Adai',
    ),
    'lundu': ('BR', 'Bahiano - Isto é bom; Eduardo das Neves - Isto é bom; Anna Maria Kieffer - Lundu'),
    'cheo': ('VN', 'Thu Huyền - Thị Mầu lên chùa; Thanh Ngoan - Xúy Vân giả dại; Xuân Hinh - Thầy bói đi chợ'),
    'malhun': ('MA', 'Haj Houcine Toulali - Chemaa; Haj Houcine Toulali - Lghazal Fatma; Abdelkrim Guennoun - Chamaa'),
    'guangdongmusic': (
        'CN',
        '吕文成 - 步步高; 吕文成 - 平湖秋月; 余其伟 - 平湖秋月; 余其伟 - 雨打芭蕉; 刘天一 - 鸟投林',
    ),
    'iraqipastasong': (
        'IQ',
        'Nazem Al Ghazali - Fog El Nakhal; Nazem Al Ghazali - Talaa Min Beit Abooha; ناظم الغزالي - فوق النخل; ناظم الغزالي - طالعة من بيت أبوها; ناظم الغزالي - عيرتني بالشيب; سليمة مراد - قلبك صخر جلمود; سليمة مراد - خدري الجاي خدري',
    ),
    'afrikaanspop': (
        'ZA',
        'Laurika Rauch - Kinders van die wind; Johannes Kerkorrel - Hillbrow; Johannes Kerkorrel - Halala Afrika; Koos Kombuis - Lisa se klavier; Bok van Blerk - De la Rey; Kurt Darren - Kaptein; Kurt Darren - Meisie Meisie; Steve Hofmeyr - Pampoen; Theuns Jordaan - Beautiful in Beaufort-Wes; Karen Zoid - Afrikaners Is Plesierig; Francois van Coke - Toe Vind Ek Jou; Robbie Wessels - Leeuloop; Jim Reeves - Ver in die wêreld, Kittie; Gé Korsten - Liefling; Spoegwolf - Boetman; Riana Nel - Die Regte Tyd',
    ),
    'gaana': (
        'IN',
        'Gana Bala - Nadukadalula Kappala; Gana Bala - Aadi Pona Aavani; Gana Ulaganathan - Vaazha Meenukkum; The Casteless Collective - Magizhchi; The Casteless Collective - Vada Chennai; Deva - Kavalai Padathe Sagodhara; Deva - Kavalaipadathe Sagodhara',
    ),
    'dikirbarat': ('MY', 'Halim Yazid - Budi Setahun Segunung Intan; Cikgu Naim - Wau Bulan; Megat Nordin - Mek Cun'),
    'sinhalafilmsong': (
        'LK',
        'Rukmani Devi - Siri Buddhagaya Vihare; Rukmani Devi - Malbara Himidiriye; H. R. Jothipala - Durakathanaya; H. R. Jothipala - Maha Re Yame; Mohideen Baig - Buddham Saranam Gachchami; C. T. Fernando - Pinsiduwanne; Milton Perera - Aruyama Mahima; Latha Walpola - Namo Mariyani',
    ),
    'musicagaucha': (
        'BR',
        'Teixeirinha - Querência Amada; Teixeirinha - Coração de Luto; Gaúcho da Fronteira - Vanerão Sambado; Renato Borghetti - Milonga para as Missões; Os Serranos - Criado em Galpão; Leonardo - Céu, Sol, Sul, Terra e Cor; Leopoldo Rassier - Não Podemo Se Entregá Pros Home; Os Monarcas - O Sistema Antigo; César Oliveira & Rogério Melo - Apaysanado; Baitaca - Do Fundo da Grota; Mano Lima - Cadela Baia; Conjunto Farroupilha - Negrinho do Pastoreio; João Chagas Leite - Desassossegos; José Cláudio Machado - Pedro Guará',
    ),
    'kumidaiko': (
        'JP',
        'Kodo - O-Daiko; Kodo - Miyake; Kodo - Zoku; Kodo - Yatai-bayashi; Kodo - Monochrome; Ondekoza - Yatai Bayashi; Joji Hirota - Hiten',
    ),
    'waka': (
        'NG',
        'Salawa Abeni - Gentle Lady; Salawa Abeni - Waka Queen; Batile Alake - Asiko Lo Laye; Salawa Abeni - Omi Yale',
    ),
    'dalmatianpop': (
        'HR',
        'Oliver Dragojević - Vjeruj u ljubav; Oliver Dragojević - Cesarica; Oliver Dragojević - Oprosti mi, pape; Oliver Dragojević - Skalinada; Oliver Dragojević - Galeb i ja; Oliver Dragojević - Nadalina; Oliver Dragojević - Ča je život vengo fantažija; Mišo Kovač - Dalmacija u mom oku; Mišo Kovač - Ostala si uvijek ista; Mišo Kovač - Proplakat će zora; Tereza Kesovija - Nima Splita do Splita; Vice Vukov - Tvoja zemlja; Meri Cetinić - Konoba; Tedi Spalato - Dalmatino povišću pritrujena; Magazin - Tri sam ti zime šaptala ime; Tomislav Ivčić - Večeras je naša fešta; Toma Bebić - Oya Noya',
    ),
    'popsundaandpopdaer': (
        'ID',
        'Nining Meida - Kalangkang; Detty Kurnia - Sorban Palid; Doel Sumbang - Bulan Batu Hiu; Doel Sumbang - Somse; Darso - Kabogoh Jauh; Darso - Maripi; Elly Kasim - Bareh Solok; Elly Kasim - Kampuang Nan Jauh Di Mato; Orkes Gumarang - Ayam Den Lapeh; Zalmon - Kasiak Tujuah Muaro; Hetty Koes Endang - Cinta; Victor Hutabarat - Anakkonhi Do Hamoraon Di Ahu; Yayan Jatnika - Peuyeum Bandung',
    ),
    'tongguitarandnorae': (
        'KR',
        '양희은 - 아침 이슬; 양희은 - 상록수; 양희은 - 이루어질 수 없는 사랑; 김민기 - 아침 이슬; 김민기 - 친구; 송창식 - 고래사냥; 송창식 - 왜 불러; 송창식 - 피리 부는 사나이; 한대수 - 행복의 나라로; 한대수 - 물 좀 주소; 이장희 - 그건 너; 트윈폴리오 - 하얀 손수건; 어니언스 - 편지; 김정호 - 이름 모를 소녀; 노래를 찾는 사람들 - 솔아 솔아 푸르른 솔아; 노래를 찾는 사람들 - 광야에서; 노래를 찾는 사람들 - 사계; 안치환 - 사람이 꽃보다 아름다워; 안치환 - 내가 만일; 김광석 - 서른 즈음에; 김광석 - 이등병의 편지; 해바라기 - 사랑으로; 둘다섯 - 긴 머리 소녀; 정태춘 - 촛불; 박인희 - 모닥불',
    ),
    'kenyanswahiliandco': (
        'KE',
        "Les Wanyika - Sina Makosa; Les Wanyika - Paulina; Les Wanyika - Pamela; Les Wanyika - Afro; Simba Wanyika - Shillingi Yaua Tena Maua; Simba Wanyika - Mwongele; Simba Wanyika - Pole Pole; Orchestra Super Mazembe - Shauri Yako; Orchestra Super Mazembe - Kasongo; Issa Juma - Sigalame; Nguashi N'timbo - Shauri Yako; Fadhili William - Malaika; Daudi Kabaka - Helule Helule; Maroon Commandos - Charonyi Ni Wasi; Them Mushrooms - Jambo Bwana; Samba Mapangala - Malako; Fundi Konde - Tausi; Orchestra Makassy - Mambo Bado",
    ),
    'venezuelansalsa': (
        'VE',
        "Dimensión Latina - Llorarás; Oscar D'León - Llorarás; Oscar D'León - Mata Siguaraya; Oscar D'León - Detalles; Oscar D'León - Yo quisiera; Oscar D'León - Me voy pa' Cali; Dimensión Latina - Taboga; Dimensión Latina - Parampampam; Dimensión Latina - Sin tu cariño; Federico y su Combo Latino - Llegó la salsa; Los Dementes - Rómpelo; Grupo Madera - Compañeros; Los Adolescentes - Virgen; Los Adolescentes - Anhelo; Los Adolescentes - Persona ideal; Salserín - De sol a sol; Erick Franchesky - Estoy enamorado; Canelita Medina - Canto a La Guaira",
    ),
    'tanchaz': (
        'HU',
        'Muzsikás - Hidegen fújnak a szelek; Muzsikás - Szerelem, szerelem; Márta Sebestyén - Szerelem, szerelem; Muzsikás - Azt gondoltam eső esik; Muzsikás - Eddig vendég; Csík Zenekar - Csillag vagy fecske; Csík Zenekar - Most múlik pontosan; Sebő Együttes - Rejtelmek; Téka - Vándor; Vujicsics - Szerb kóló',
    ),
    'romanianfolk': (
        'RO',
        'Mircea Vintilă - Miruna; Mircea Vintilă - Lordul John; Valeriu Sterian - Amintire cu haiduci; Valeriu Sterian - Nopți; Nicu Alifantis - Ce bine că ești; Nicu Alifantis - Umbra; Ștefan Hrușcă - Rugă pentru părinți; Ducu Bertzi - M-am îndrăgostit numai de ea; Florian Pittiș - Nu contează cât de lung am părul; Pasărea Colibri - Vinovații fără vină; Pasărea Colibri - Andrii Popa; Vasile Șeicaru - Iubirea ca o ninsoare; Doru Stănculescu - Ai, hai; Mircea Baniciu - Vara la țară; Anda Călugăreanu - N-ai să știi niciodată',
    ),
    'kalindula': (
        'ZM',
        'Amayenge - Mangoma Kulila; Amayenge - Chibuyubuyu; Shalawambe - Samora Machel; Shalawambe - Icupo Cacitika; Serenje Kalindula - Ichitekete; PK Chishala - Common Man; PK Chishala - Church Elder; Junior Mulemena Boys - Mpelako Akatambala; Glorias Band - Nshakamulabe',
    ),
    'staifi': (
        'DZ',
        'Samir Staifi - Ya Loumima; Noureddine Staifi - Hizia; Bekakchi El Kheir - Ya Saleh; Cheb Khalass - Ya Yemma',
    ),
    'burgerhighlife': (
        'DE',
        'George Darko - Ako Te Brofo; George Darko - Akoo Te Brofo; Charles Amoah - Eye Odo Asem; Lee Duodu - Medo Wo; Lumba Brothers - Yee Ye Aka Akwantuo Mu; Daddy Lumba - Theresa; Daddy Lumba - Aben Wo Ha; Nana Acheampong - Naanka Ebeye Den; Rex Gyamfi - Obiara; Pat Thomas - Gyae Su; McGod - Medo Wo',
    ),
    'kantrum': ('TH', 'Darkie Kantrum Rock - Buk Jol; เฉลิมพล มาลาคำ - ตามใจแม่เถิดน้อง; น้ำผึ้ง เมืองสุรินทร์ - สาวกันตรึม'),
    'northwestwind': (
        'CN',
        '崔健 - 一无所有; 范琳琳 - 黄土高坡; 范琳琳 - 我热恋的故乡; 杭天琪 - 黄土高坡; 田震 - 黄土高坡; 程琳 - 信天游; 李娜 - 信天游; 那英 - 山沟沟; 胡月 - 黄土高坡; 刘欢 - 心中的太阳; 姜文 - 妹妹你大胆地往前走; 徐小凤 - 黄土高坡; 韦唯 - 恋寻',
    ),
    'iramamalaysia': (
        'MY',
        'Siti Nurhaliza - Cindai; Siti Nurhaliza - Nirmala; Siti Nurhaliza - Ya Maulai; Siti Nurhaliza - Joget Pahang; Siti Nurhaliza - Balqis; Siti Nurhaliza - Hati Kama; Noraniza Idris - Dikir Puteri; Noraniza Idris - Hati Kama; Noraniza Idris - Ala Dondang; Noraniza Idris - Tinting; Zainal Abidin - Hijau; Zainal Abidin - Ikhlas Tapi Jauh; M. Nasir - Kias Fansuri; M. Nasir - Canggung Mendonan; M. Nasir - Tanya Sama Itu Hud Hud; S. M. Salim - Pandang Pandang Jeling Jeling; Tan Sri S.M. Salim - Apa Dah Jadi; Noryn Aziz - Cinta Dunia; Kembara - Ekspres Rakyat',
    ),
    'israelipsytrance': (
        'IL',
        'Infected Mushroom - Becoming Insane; Infected Mushroom - Bust a Move; Infected Mushroom - I Wish; Infected Mushroom - Heavyweight; Astrix - Deep Jungle Walk; Astrix - Eye to Eye; Astral Projection - Mahadeva; Astral Projection - People Can Fly; Astral Projection - Let There Be Light; Vini Vici - Great Spirit; Vini Vici - The Tribe; Vini Vici - Free Tibet; Skazi - Hit N Run; Yahel - Voyage; Alien Project - Aztechno Dream; Ace Ventura - Rebirth; Captain Hook - Bungee Jump; Oforia - Delirious',
    ),
    'kapuka': (
        'KE',
        'E-Sir - Boomba Train; E-Sir - Leo Ni Leo; E-Sir - Bamba; Nameless - Ninanoki; Nameless - Megarider; Nameless - Coming Home; Nameless - Sinzia; Longombas - Dondosa; Longombas - Vuta Pumz; Kleptomaniax - Tuendelee; Deux Vultures - Mona Lisa; Deux Vultures - Kinyaunyau; Redsan - Bad Boys; Amani - Tahidi; Wahu - Sitishiki; Mr. Googz & Vinnie Banton - Githurai; K-Rupt - Tukawake',
    ),
    'tecnobrega': (
        'BR',
        'Gaby Amarantos - Ex Mai Love; Gaby Amarantos - Xirley; Gaby Amarantos - Hoje eu tô solteira; Gang do Eletro - Galera da laje; Gang do Eletro - Velocidade do eletro; Banda Uó - Shake de amor; Banda Uó - Faz uó; Viviane Batidão - Vem meu amor; Banda Djavú - Me libera; Banda Djavú - Soca, soca; Joelma - Voando pro Pará; Zaynara - Quem manda em mim; Banda Tecno Show - Hoje eu tô solteira; Banda Ravelly - Agora Chora',
    ),
    'popmelayu': (
        'ID',
        "ST12 - P.U.S.P.A; ST12 - Cari Pacar Lagi; ST12 - Saat Terakhir; ST12 - Rasa yang Tertinggal; Kangen Band - Pujaan Hati; Kangen Band - Yolanda; Kangen Band - Tentang Aku Kau dan Dia; Wali - Baik Baik Sayang; Wali - Cari Jodoh; Hijau Daun - Suara; Armada - Buka Hatimu; Armada - Asal Kau Bahagia; Radja - Jujur; Matta - Ketahuan; Merpati - Tak Rela; D'Bagindas - C.I.N.T.A; Repvblik - Selimut Tetangga; Repvblik - Hanya Ingin Kau Tahu; Setia Band - Istana Bintang; Ilir7 - Salah Apa Aku; Zivilia - Aishiteru",
    ),
    'rkt': (
        'AR',
        "L-Gante - L-Gante RKT; L-Gante - Pistola; L-Gante - Tinty Nasty; El Noba - Tamo Chelo; Callejero Fino - Tu Turrito; La Joaqui - Butakera; La Joaqui - Dos Besitos; Salastkbron - Un Besito Más; Omar Varela - Una Noche en Medellín; Alejo Isakk - Q' Vuelvas; Perro Primo - Yo Quiero Bailar; DT.Bilardo - Tú Me Dejaste Caer; Papichamp - Suavecito; Kaleb Di Masi - Tiembla el Suelo",
    ),
    'budots': (
        'PH',
        'DJ Love - Budots Dance; Sherwin Tuna - Budots Bistek; DJ Rowel - Arabiana; DJ Rowel - Kiat Jud Dai',
    ),
    'rways': (
        'MA',
        'Lhaj Belaid - Taliouine; Lhaj Belaid - Amoudou n Bariz; Omar Wahrouch - Tamazight; Fatima Tabaamrant - Izd Imma; Mohamed Demsiri - Agram; Ahmed Amentag - Ajddig',
    ),
    'koreanminyo': (
        'KR',
        '김영임 - 정선 아리랑; 김영임 - 한오백년; 송소희 - 태평가; 송소희 - 아리랑; 김세레나 - 새타령; 김세레나 - 갑돌이와 갑순이; 조용필 - 한오백년; 이춘희 - 이별가; 김옥심 - 정선 아리랑; 씽씽 - 민요 메들리; 나윤선 - 아리랑',
    ),
    'conga': (
        'CU',
        'Lecuona Cuban Boys - Para Vigo me voy; Lecuona Cuban Boys - Panamá; Desi Arnaz - Babalú; Orquesta Casino de la Playa - Uno, dos y tres; Sur Caribe - Añoranza por la conga; Conga de Los Hoyos - Conga de Los Hoyos; Xavier Cugat - One, Two, Three, Kick',
    ),
    'xinminge': (
        'CN',
        '郭兰英 - 我的祖国; 郭兰英 - 南泥湾; 郭兰英 - 北风吹; 王昆 - 北风吹; 宋祖英 - 辣妹子; 宋祖英 - 好日子; 宋祖英 - 小背篓; 宋祖英 - 龙船调; 彭丽媛 - 在希望的田野上; 彭丽媛 - 父老乡亲; 彭丽媛 - 沂蒙山小调; 李谷一 - 边疆的泉水清又纯; 李谷一 - 浏阳河; 李谷一 - 难忘今宵; 才旦卓玛 - 唱支山歌给党听; 才旦卓玛 - 北京的金山上; 胡松华 - 赞歌; 阎维文 - 小白杨; 阎维文 - 母亲; 董文华 - 春天的故事; 董文华 - 十五的月亮; 董文华 - 血染的风采; 蒋大为 - 在那桃花盛开的地方; 蒋大为 - 牡丹之歌; 蒋大为 - 敢问路在何方; 祖海 - 好运来; 张也 - 走进新时代; 马玉涛 - 马儿啊，你慢些走; 吴雁泽 - 草原上升起不落的太阳',
    ),
    'tienchien': (
        'VN',
        'Ánh Tuyết - Thiên Thai; Ánh Tuyết - Suối Mơ; Ánh Tuyết - Bến Xuân; Ánh Tuyết - Trương Chi; Khánh Ly - Con Thuyền Không Bến; Thái Thanh - Giọt Mưa Thu; Thái Thanh - Suối Mơ; Bạch Yến - Đêm Đông; Lê Dung - Đêm Đông; Sĩ Phú - Cô Láng Giềng; Tuấn Ngọc - Gửi Gió Cho Mây Ngàn Bay; Khánh Hà - Gửi Gió Cho Mây Ngàn Bay; Lệ Thu - Thu Quyến Rũ; Lệ Thu - Nửa Hồn Thương Đau; Cao Minh - Thiên Thai; Hà Thanh - Đêm Tàn Bến Ngự; Duy Trác - Hương Xưa; Mai Hương - Dạ Khúc; Kim Tước - Thuyền Viễn Xứ',
    ),
    'bhojpuri': (
        'IN',
        'Pawan Singh - Lollipop Lagelu; Pawan Singh - Raate Diya Butake; Pawan Singh - Chhalakata Hamro Jawaniya; Khesari Lal Yadav - Thik Hai; Khesari Lal Yadav - Saj Ke Sawar Ke; Khesari Lal Yadav - Nathuniya; Khesari Lal Yadav - Le Le Aayi Coca Cola; Manoj Tiwari - Rinkiya Ke Papa; Manoj Tiwari - Baglwali; Ritesh Pandey - Hello Kaun; Kalpana Patowary - Humka Hau Chahi; Sharda Sinha - Pahile Pahil Chhathi Maiya; Sharda Sinha - Paniya Ke Jahaj Se; Dinesh Lal Yadav - Nirahua Satal Rahe; Shilpi Raj - Bullet Raja; Mohammed Rafi - He Ganga Maiya Tohe Piyari Chadhaibo; Talat Mahmood - Lale Lale Othwa Se; Pramod Premi Yadav - Bhatar Aiihen Holi Ke Baad',
    ),
    'noh': ('JP', '竹本住大夫 - 曽根崎心中; 観世寿夫 - 羽衣; 豊竹山城少掾 - 熊谷陣屋'),
    'orthodoxchant': (
        'RU',
        'Valaam Monastery Choir - Agni Parthene; Хор Валаамского монастыря - Агни Парфене; Хор Сретенского монастыря - Херувимская песнь; Moscow Sretensky Monastery Choir - Cherubic Hymn; Optina Pustyn Male Choir - Theotokos, Ever-Vigilant; Drevnerusskij Raspev - Blessed is the Man; Sirin - Да исправится молитва моя',
    ),
    # placed on 23 December 2026
    'minstrelsy': (
        'US',
        'Paul Robeson - Old Folks at Home; Al Jolson - Swanee; Al Jolson - My Mammy; Marian Anderson - Carry Me Back to Old Virginny',
    ),
    'parlour': (
        'GB',
        'Nellie Melba - Home, Sweet Home; Adelina Patti - The Last Rose of Summer; John McCormack - I Hear You Calling Me; John McCormack - Jeanie with the Light Brown Hair; Harry Macdonough - Silver Threads Among the Gold; Webster Booth - Come into the Garden, Maud',
    ),
    'barbershop': (
        'US',
        'Haydn Quartet - Sweet Adeline; Haydn Quartet - Put On Your Old Grey Bonnet; Peerless Quartet - Let Me Call You Sweetheart; American Quartet - Casey Jones; Heidelberg Quintet - By the Beautiful Sea; The Buffalo Bills - Lida Rose; The Chordettes - Mr. Sandman',
    ),
    'jugband': (
        'US',
        "Memphis Jug Band - Stealin', Stealin'; Memphis Jug Band - K.C. Moan; Cannon's Jug Stompers - Walk Right In; Cannon's Jug Stompers - Minglewood Blues; Cannon's Jug Stompers - Viola Lee Blues; Dixieland Jug Blowers - Banjoreno; Jim Kweskin & The Jug Band - Jug Band Music; Mungo Jerry - In the Summertime",
    ),
    'danceband': (
        'GB',
        "Ray Noble - The Very Thought of You; Al Bowlly - Midnight, the Stars and You; Henry Hall - The Teddy Bears' Picnic; Jack Hylton - Happy Days Are Here Again; Ambrose - Body and Soul; Lew Stone - Isle of Capri; Roy Fox - Whispering; Nat Gonella - Georgia on My Mind",
    ),
    'mazurka': (
        'PL',
        'Mazowsze - Kukułeczka; Mazowsze - Dwa serduszka; Śląsk - Karolinka; Janusz Prusinowski Trio - Mazurek; Kapela ze Wsi Warszawa - U mojej matecki',
    ),
    'liscio': (
        'IT',
        'Secondo Casadei - Romagna mia; Raoul Casadei - Simpatia; Raoul Casadei - Ciao mare; Raoul Casadei - La mazurka di periferia; Castellina-Pasi - Romagna e Sangiovese',
    ),
    'sardana': (
        'ES',
        'Cobla La Principal de la Bisbal - La santa espina; Cobla Barcelona - La santa espina; Cobla Sant Jordi - Per tu ploro; La Principal de la Bisbal - Llevantina',
    ),
    'cuple': (
        'ES',
        'Raquel Meller - El relicario; Raquel Meller - La violetera; Sara Montiel - Fumando espero; Sara Montiel - El último cuplé; Lilián de Celis - La chica del 17; Olga Ramos - Las tardes del Ritz',
    ),
    'novacanco': (
        'ES',
        "Lluís Llach - L'estaca; Raimon - Al vent; Raimon - Diguem no; Joan Manuel Serrat - Paraules d'amor; Maria del Mar Bonet - Què volen aquesta gent?; Pau Riba - Noia de porcellana; Sisa - Qualsevol nit pot sortir el sol; Ovidi Montllor - Homenatge a Teresa",
    ),
    'intervencao': (
        'PT',
        'José Afonso - Grândola, Vila Morena; José Afonso - Os Vampiros; José Afonso - Venham Mais Cinco; Adriano Correia de Oliveira - Trova do vento que passa; Sérgio Godinho - Com um brilhozinho nos olhos; Sérgio Godinho - O primeiro dia; José Mário Branco - Inquietação; Fausto - O barco vai de saída; Luís Cília - Avante camarada',
    ),
    'kleinkunst': (
        'NL',
        'Wim Sonneveld - Het dorp; Ramses Shaffy - Sammy; Ramses Shaffy - Laat me; Boudewijn de Groot - Welterusten, mijnheer de president; Boudewijn de Groot - Avond; Zjef Vanuytsel - De zotte morgen; Jaap Fischer - Het ei; Kris De Bruyne - Amsterdam; Herman van Veen - Suzanne',
    ),
    'muineira': (
        'ES',
        'Carlos Núñez - Muiñeira de Chantada; Milladoiro - Muiñeira de Chantada; Luar na Lubre - O son do ar; Mercedes Peón - Isué; Leilía - Moura; Susana Seivane - Dous mares; Tanxugueiras - Terra',
    ),
    'paghjella': (
        'FR',
        'A Filetta - Paghjella; I Muvrini - A voce rivolta; Canta u Populu Corsu - Eri, oghje, dumane; Les Nouvelles Polyphonies Corses - Giramondu; I Muvrini - Diu vi salve Regina; Barbara Furtuna - Anghjulina',
    ),
    'nigun': (
        'UA',
        "Naftule Brandwein - Der Heyser Bulgar; Shlomo Carlebach - Am Yisrael Chai; Andy Statman - Shpoler Zeide's Nigun; Joey Weisenberg - Nishmat Kol Chai; Shlomo Carlebach - Krakow Niggun; Avraham Fried - Niggun Neshama",
    ),
    'pipeband': (
        'GB',
        'The Royal Scots Dragoon Guards - Amazing Grace; The Royal Scots Dragoon Guards - Scotland the Brave; Red Hot Chilli Pipers - Clocks; Simon Fraser University Pipe Band - Scotland the Brave; The Royal Scots Dragoon Guards - Highland Cathedral; Allan MacDonald - The Battle of the Pass of Crieff',
    ),
    'oberkrainer': (
        'SI',
        'Slavko Avsenik - Trompeten-Echo; Slavko Avsenik und seine Original Oberkrainer - Trompeten-Echo; Ansambel bratov Avsenik - Na Golici; Lojze Slak - Čebelar; Ansambel Lojzeta Slaka - V dolini tihi; Ansambel bratov Avsenik - Slovenija, od kod lepote tvoje; Modrijani - Ti moja rožica',
    ),
    'guaracha': (
        'CU',
        'Celia Cruz - Burundanga; Sonora Matancera - Caramelos; Ñico Saquito - Cuidadito, compay gallo; Ñico Saquito - María Cristina; Trío Matamoros - El paralítico; Daniel Santos - El tibiritábara; Luis Rafael Sánchez - La guaracha del macho Camacho; Los Guaracheros de Oriente - Cuidadito Compay Gallo',
    ),
    'changui': (
        'CU',
        'Grupo Changüí de Guantánamo - Fiesta en Cecilia; Elio Revé y su Charangón - Changüí clave; Grupo Changüí de Guantánamo - Nengón; Cambalache - Estoy cantando changüí; Orquesta Revé - Rumberos latinoamericanos',
    ),
    'pachanga': (
        'CU',
        'Eduardo Davidson - La pachanga; Orquesta Sublime - La pachanga; José Fajardo - La pachanga; Joe Quijano - La pachanga se baila así; Charlie Palmieri - Pachanga at the Caravana Club; Ray Barretto - El Watusi; Johnny Pacheco - Oyeme mulata; Rolando La Serie - La pachanga',
    ),
    'reparto': (
        'CU',
        'Chocolate MC - El palón divino; Chocolate MC - Guachineo; Chocolate MC - Bajanda; Elvis Manuel - La tuba; Elvis Manuel - La mulata; Bebeshito - Marca mandarina; Wampi - La Habana; Bebeshito - Cuando una mujer; El Taiger - La historia; Harryson - Se va full',
    ),
    'bele': (
        'MQ',
        'Ti Emile - Bèlè; Ti Raoul Grivalliers - Bélya manmay la; Eugène Mona - Bwa brilé; Edmond Mondésir - Emosion bèlè; Ti Raoul Grivalliers - Ti Kanno',
    ),
    'bouyon': (
        'DM',
        'WCK - Balance Batty; WCK - Culture Shock; Triple Kay International - Party Snaps; Asa Bantan - Wet Fete; Reo - Ride It; Suppa - Allo Allo; Mr. Ridge - Bend Dong for di Shella; Signal Band - Bouyon Soca; Theodora - KONGOLESE SOUS BBL',
    ),
    'kaseko': (
        'SR',
        'Lieve Hugo - Blaka rosoe; Lieve Hugo - Mofina wroko; Trafassi - Wasmasjien; Max Woiski Sr. - B.B. met R.; Max Woiski Jr. - Je bent nog niet gelukkig met een mooie vrouw; Yakki Famirie - A mama; Sukru Sani - Dyonko; Naks Kaseko Loco - Kaseko',
    ),
    'parang': (
        'TT',
        "Daisy Voisin - Alegría, alegría; Scrunter - Piece ah Pork; Scrunter - Madam Jeffrey; Singing Francine - Ah Want ah Piece ah Pork; Marcia Miranda - Bring Out de Ham; Kitchener - Drink a Rum; Baron - It's Christmas",
    ),
    'rapso': (
        'TT',
        "Lancelot Layne - Blow 'Way; Brother Resistance - Ring de Bell; Brother Resistance - Mother Earth; 3canal - Blue; 3canal - Talk Yuh Talk; Kindred - This Trini Could Flow; Ataklan - Naked Walk",
    ),
    'junkanoo': (
        'BS',
        'Baha Men - Back to the Island; Baha Men - Who Let the Dogs Out; Ronnie Butler - Burma Road; Exuma - Junkanoo; KB - All She Want Is Mo; Blind Blake - Run Come See Jerusalem; Blind Blake - Love, Love Alone; T-Connection - Funky Goombay; Geno D - Ting-A-Ling',
    ),
    'palodemayo': (
        'NI',
        'Dimensión Costeña - Tululu; Dimensión Costeña - Banana; Dimensión Costeña - Fiesta en la bahía; Los Barbaros del Ritmo - Mayaya; Grupo Gamma - Simón Dice; Zinica - Mayo Ya',
    ),
    'trovayuc': (
        'MX',
        'Guty Cárdenas - Nunca; Guty Cárdenas - Rayito de sol; Guty Cárdenas - Peregrino de amor; Los Montejo - Peregrina; Trío Los Condes - Peregrina; Pastor Cervera - Fuente; Armando Manzanero - Adoro; Los Juglares - Caminante del Mayab',
    ),
    'modinha': (
        'BR',
        'Silvio Caldas - Chão de estrelas; Eduardo das Neves - Luar do sertão; Vicente Celestino - Luar do sertão; Orlando Silva - Rosa; Paraguassu - Triste caboclo; Francisco Petrônio - Baile da saudade; Mário Pinheiro - Casinha pequenina; Elizeth Cardoso - Modinha',
    ),
    'maxixe': (
        'BR',
        'Banda da Casa Edison - Corta-jaca; Chiquinha Gonzaga - Corta-jaca; Chiquinha Gonzaga - Gaúcho; Os Pepes - Maxixe aristocrático; Pixinguinha - Os oito batutas; Donga - Pelo telefone; Francisco Alves - Ora vejam só; Patrício Teixeira - Dorinha, meu amor',
    ),
    'sambajazz': (
        'BR',
        'Tamba Trio - Mas que nada; Sérgio Mendes - Nôa... nôa; Zimbo Trio - Garota de Ipanema; Edison Machado - Nanã; Jongo Trio - Feitinha pro poeta; Bossa Três - Zelão; Moacir Santos - Coisa nº 5; Milton Banana Trio - Cidade vazia; J.T. Meirelles - Quintessência; Stan Getz - Desafinado',
    ),
    'arrocha': (
        'BR',
        'Pablo - Porque homem não chora; Pablo - Fui fiel; Silvanno Salles - Saudade; Tayrone - Um milhão de vezes; Nara Costa - Você é minha vida; Tierry - Rita; Unha Pintada - Homem de verdade; Devinho Novaes - Alô dono do bar',
    ),
    'bregafunk': (
        'BR',
        'MC Loma e As Gêmeas Lacração - Envolvimento; Dadá Boladão - Surtada; Thiaguinho MT - Tudo OK; Felipe Original - Sentadão; MC Troia - Oh Juliana; Shevchenko e Elloco - Gera Bactéria; MC Losk - Hit contagiante; Pedro Sampaio - Sentadão; MC Sheldon - Dança do créu',
    ),
    'piseiro': (
        'BR',
        'Os Barões da Pisadinha - Basta você me ligar; Os Barões da Pisadinha - Recairei; Os Barões da Pisadinha - Tá rocheda; João Gomes - Meu pedaço de pecado; João Gomes - Dengo; Zé Vaqueiro - Letícia; Zé Vaqueiro - Volta comigo BB; Vitor Fernandes - Morena; Tarcísio do Acordeon - Meia noite',
    ),
    'murga': (
        'UY',
        'Agarrate Catalina - La violencia; Falta y Resto - Brindis por Pierrot; Jaime Roos - Los futuros murguistas; Jaime Roos - Brindis por Pierrot; Jaime Roos - Adiós juventud; Araca la Cana - Retirada; Los Olimareños - A mi gente; Contrafarsa - Retirada',
    ),
    'neotango': (
        'AR',
        "Gotan Project - Santa María (Del Buen Ayre); Gotan Project - Época; Gotan Project - Última curda; Bajofondo - Pa' bailar; Bajofondo Tango Club - Montserrat; Tanghetto - Inmigrante; Otros Aires - Sin rumbo; Narcotango - Vi luz y subí; Carlos Libedinsky - Otra luna",
    ),
    'gumbe': (
        'SL',
        "Ebenezer Calender - Double Decker Bus; Dr. Oloh - Gumbe; Super Mama Djombo - Dissan na m'bera; Super Mama Djombo - Pamparida; Manecas Costa - Antonia; Eneida Marta - Na bu mon; Tabanka Djaz - Foi assim",
    ),
    'famo': (
        'LS',
        'Tau Ea Matsekha - Ha Peete Kea Falla; Forere Motloheloa - The Boy in the Bubble; Puseletso Seema - Mofata Seliba; Apollo Ntabanyane - Ha Ke Na Molekane; Famole - Monyako; Mosotho Chakela - Phoka; Tau Ea Linare - Tau Ea Linare',
    ),
    'jit': (
        'ZW',
        'The Bhundu Boys - Shabini; The Bhundu Boys - Hupenyu Hwangu; The Bhundu Boys - Jit Jive; The Four Brothers - Makorokoto; The Four Brothers - Rudo Imoto; Robson Banda & The New Black Eagles - Greatest; The Runn Family - Hatichina Wekutamba Naye; John Chibadura - Diana',
    ),
    'afrorock': (
        'NG',
        'Osibisa - Music for Gong Gong; Osibisa - Sunshine Day; Osibisa - The Dawn; BLO - Chant to Mother Earth; The Funkees - Akula Owu Onyeara; Ofege - Try and Love; MonoMono - Tire Loma Da Nigbehin; Ofo the Black Company - Allah Wakbarr; Assagai - Telephone Girl; Demon Fuzz - Past, Present and Future',
    ),
    'alte': (
        'NG',
        'Odunsi (The Engine) - Star Signs; Cruel Santino - Freaky; Cruel Santino - Rapid Fire; Tems - Try Me; Lady Donli - Cash; Amaarae - SAD GIRLZ LUV MONEY; BOJ - Awolowo; DRB LasGidi - Toyin; Obongjayar - Point and Kill',
    ),
    'hipco': (
        'LR',
        'Takun J - A Song for Hawa; Takun J - They Lie to Us; Santos - Bone to Be; JD Donzo - Party Time; F.A. - Pot Not Boiling; Takun J - Police Man; Kanvee Adams - Kelewa',
    ),
    'qaraami': (
        'SO',
        'Maryam Mursal - Lei Lei; Magool - Nabad iyo Caano; Hasan Adan Samatar - Beledweyne; Abdullahi Qarshe - Ka Kacay; Sahra Halgan - Somalida; Mohamed Mooge - Dhulkeenna; Khadija Qalanjo - Diriye; Iftin Band - Ii Ooy Aniga',
    ),
    'seggae': (
        'MU',
        'Kaya - Sime Lalimier; Kaya - Ras Kouyon; Ras Natty Baby - Nouvel Vizyon; Racinetatane - Karay So; Blakkayo - Move Ton Lekor; Kaya - Seggae Experience; Cassiya - Reve Nou Zanset; Linzy Bacbotte - Seggae Nu La Mizik',
    ),
    'timbila': (
        'MZ',
        'Venancio Mbande - Timbila; Eduardo Durão - Timbila; Orquestra de Timbila de Zavala - Mtsitso; Timbila Muzimba - Karingana; Cheny Wa Gune Quarteto - Nyumbani; Katini - Timbila ta Venancio',
    ),
    'guayla': (
        'ER',
        "Yemane Barya - Zemen; Abraham Afewerki - Semay; Bereket Mengisteab - Milenu; Helen Meles - Res'ani; Tekle Tesfazghi - Fikri Hamime; Faytinga - Goda Anaa; Osman Abdulrahim - Ab Mesgedika; Yemane Ghebremichael - Delay Ember",
    ),
    'falak': (
        'TJ',
        'Davlatmand Kholov - Falak; Gulchehra Baqoeva - Falak; Daler Nazarov - Chor Javon; Odina Hoshim - Falak; Shams - Yasuman; Oleg Fesov - Lalaiki Pamir',
    ),
    'ozgun': (
        'TR',
        'Ahmet Kaya - Kum Gibi; Ahmet Kaya - Şafak Türküsü; Ahmet Kaya - Hani Benim Gençliğim; Ahmet Kaya - Söyle; Zülfü Livaneli - Leylim Ley; Zülfü Livaneli - Yiğidim Aslanım; Grup Yorum - Cemo; Selda Bağcan - Uğurlar Olsun; Ferhat Tunç - Vurgun; Edip Akbayram - Aldırma Gönül',
    ),
    'bandari': (
        'IR',
        'Sandy - Dokhtar Ahvazi; Nasser Abdollahi - Bandar Abbas; Aghasi - Labe Karoon; Mahmoud Jahan - Bandari; Saeed Shanbehzadeh - Ney Anban; Jalal Hemmati - Bandari; Nematollah Aghasi - Labe Karoon; Shanbehzadeh Ensemble - Shaki',
    ),
    'baladi': (
        'EG',
        'Hassan Aboul Seoud - Tahtil Shibbak; Mohamed Abdel Wahab - Zeina; Fatme Serhan - Ala War Shai; Metqal Qenawi - El Bint El Baida; Hossam Ramzy - Baladi Plus; Setrak Sarkissian - Drum Solo; Ahmed Adaweya - Zahma Ya Donia Zahma; Hossam Ramzy - Aziza',
    ),
    'natyasangeet': (
        'IN',
        'Bal Gandharva - Nath Ha Majha; Dinanath Mangeshkar - Parvashta Pash Daive; Vasantrao Deshpande - Ghei Chhand Makarand; Jitendra Abhisheki - Kata Rute Kunala; Asha Khadilkar - Kashi Ya Tyaju Padala; Kumar Gandharva - Prem Kelyas; Suresh Haldankar - Shrimant Patichi Rani; Rahul Deshpande - Dil Ki Tapish',
    ),
    'shomyo': (
        'JP',
        'Kashoken - Shichi no bongo no san; Shomyo Yonin no Kai - A-Un no Koe; Buddhist Monks of Koyasan - Shomyo; Tendai Shomyo - Shichi bai',
    ),
    'rokyoku': (
        'JP',
        '広沢虎造 - 清水次郎長伝; 三波春夫 - 俵星玄蕃; 三波春夫 - 元禄名槍譜 俵星玄蕃; 村田英雄 - 無法松の一生; 春日井梅鶯 - 赤城の子守唄; 二葉百合子 - 岸壁の母; 玉川勝太郎 - 天保水滸伝; 国本武春 - 忠臣蔵',
    ),
    'sanjo': (
        'KR',
        'Hwang Byungki - Sanjo; Kim Juk-pa - Gayageum Sanjo; 황병기 - 침향무; 이생강 - 대금산조; Lee Saeng-kang - Daegeum Sanjo; Jeong Dae-seok - Suryongeum; 김죽파 - 가야금 산조; 성금연 - 가야금 산조',
    ),
    'kecak': (
        'ID',
        'Gong Kebyar de Sebatu - Kecak; Cak Tari Bona - Ketjak; The Ramayana Monkey Chant - Ketjak; Sekaa Kecak Peliatan - Kecak; David Attenborough - Ketjak; Kecak Ganda Sari - Kecak; I Gusti Lanang - Kecak',
    ),
    'pinpeat': (
        'KH',
        'Sam-Ang Sam Ensemble - Sathukar; Sam-Ang Sam Ensemble - Lea; Royal University of Fine Arts - Sathukar; Musicians of the National Dance Company of Cambodia - Apsara; The Royal Ballet of Cambodia - Tep Monorom',
    ),
    'kaneka': (
        'NC',
        'Gurejele - Wathebo; Edou - Drui; Mexem - Weti; Gulaan - Waan; Bwanjep - Vie; Ok! Ryos - Co Cengeni; Celenod - Hnaejë Co; Dick & Hnatr - Watchinë; Tim Sameke - Kanak',
    ),
    'neomelodica': (
        'IT',
        "Nino D'Angelo - 'Nu jeans e 'na maglietta; Nino D'Angelo - Senza giacca e cravatta; Gigi D'Alessio - Annarè; Gigi D'Alessio - Fotomodelle un po' povere; Gianni Celeste - Tu comm'a mme; Tommy Riccio - Nu latitante; Maria Nazionale - Ragione e sentimento; Rosario Miraggio - Prima di amare te",
    ),
    'nederbeat': (
        'NL',
        'Shocking Blue - Venus; Golden Earring - Radar Love; Golden Earring - Dong Dong Diki Digi Dong; The Outsiders - Touch; The Motions - Wasted Words; Q65 - The Life I Live; Tee-Set - Ma Belle Amie; George Baker Selection - Little Green Bag; Doe Maar - Sinds 1 dag of 2 (32 jaar); The Cats - One Way Wind; BZN - Mon Amour; Het Goede Doel - België (Is er leven op Pluto...?)',
    ),
    'dansktop': (
        'DK',
        'Birthe Kjær - Vi maler byen rød; Bjørn Tidmand - Lille sommerfugl; John Mogensen - Så længe jeg lever; John Mogensen - Der er noget galt i Danmark; Kandis - En lille ting; Peter Belli - Roll Over Beethoven; Richard Ragnvald - 1. 2. 3. 4. Nu er det lige før; Keld & Hilda - Sensommerbrisen; Teddy Edelmann - Himmelhunden',
    ),
    'rautalanka': (
        'FI',
        "The Sounds - Emma; The Sounds - Mandschurian Beat; The Sounds - Troika Chase; Agents - Emma; The Feenades - Ajomies; The Strangers - Rautalanka; Laika & The Cosmonauts - NY '79; Topi Sorsakoski & Agents - Kaksi kitaraa",
    ),
    'countryirish': (
        'IE',
        "Larry Cunningham - Lovely Leitrim; Big Tom - Gentle Mother; Big Tom - Four Roads to Glenamaddy; Philomena Begley - Blanket on the Ground; Philomena Begley - Queen of the Silver Dollar; Margo - I'll Forgive and I'll Try to Forget; Foster & Allen - A Bunch of Thyme; Daniel O'Donnell - I Just Want to Dance with You; Nathan Carter - Wagon Wheel; Declan Nerney - Stop the World and Let Me Off",
    ),
    'celticpunk': (
        'GB',
        "The Pogues - Streams of Whiskey; The Pogues - Dirty Old Town; The Pogues - If I Should Fall from Grace with God; Dropkick Murphys - I'm Shipping Up to Boston; Dropkick Murphys - The State of Massachusetts; Flogging Molly - Drunken Lullabies; Flogging Molly - Devil's Dance Floor; The Men They Couldn't Hang - The Green Fields of France; The Real McKenzies - Loch Lomond; Nyah Fearties - A Tasty Heidfu'",
    ),
    'pubrock': (
        'GB',
        "Dr. Feelgood - Roxette; Dr. Feelgood - Milk and Alcohol; Ian Dury - Sex & Drugs & Rock & Roll; Kilburn and the High Roads - Rough Kids; Brinsley Schwarz - (What's So Funny 'Bout) Peace, Love, and Understanding; Ducks Deluxe - Coast to Coast; Eddie and the Hot Rods - Do Anything You Wanna Do; Nick Lowe - So It Goes; Ace - How Long; Graham Parker & The Rumour - Hold Back the Night; The 101ers - Keys to Your Heart",
    ),
    'madchester': (
        'GB',
        'Happy Mondays - Step On; Happy Mondays - Kinky Afro; Happy Mondays - Hallelujah; The Stone Roses - Fools Gold; The Stone Roses - I Am the Resurrection; The Charlatans - The Only One I Know; Inspiral Carpets - This Is How It Feels; James - Sit Down; Primal Scream - Loaded; Flowered Up - Weekender; Northside - Shall We Take a Trip; 808 State - Pacific State',
    ),
    'psychobilly': (
        'US',
        "The Cramps - Human Fly; The Cramps - Goo Goo Muck; The Cramps - Garbageman; The Meteors - Wreckin' Crew; The Reverend Horton Heat - Psychobilly Freakout; Demented Are Go - Pervy in the Park; Nekromantix - Gargoyles over Copenhagen; Tiger Army - Nocturnal; Batmobile - Transsylvanian Express; Mad Sin - Nine Lives; The Guana Batz - King Rat; HorrorPops - Walk Like a Zombie",
    ),
    'experimentalrock': (
        'US',
        'The Velvet Underground - Venus in Furs; The Velvet Underground - Heroin; The Velvet Underground - Sister Ray; Captain Beefheart & His Magic Band - Moonlight on Vermont; Frank Zappa - Peaches en Regalia; The Mothers of Invention - Who Are the Brain Police?; The United States of America - The American Metaphysical Circus; Silver Apples - Oscillations; The Red Krayola - Hurricane Fighter Plane; Pere Ubu - Non-Alignment Pact; This Heat - 24 Track Loop; The Residents - Constantinople; Swans - Screen Shot; Radiohead - Everything in Its Right Place; Scott Walker - Farmer in the City',
    ),
    'jamband': (
        'US',
        "Grateful Dead - Dark Star; Grateful Dead - Truckin'; Grateful Dead - Ripple; Grateful Dead - Friend of the Devil; The Allman Brothers Band - Whipping Post; Phish - You Enjoy Myself; Phish - Bouncing Around the Room; Phish - Free; Dave Matthews Band - Ants Marching; Widespread Panic - Ain't Life Grand; Blues Traveler - Run-Around; Umphrey's McGee - In the Kitchen; Goose - Hungersite; The String Cheese Incident - Black Clouds",
    ),
    'reggaerock': (
        'GB',
        'The Police - Roxanne; The Police - Walking on the Moon; The Police - So Lonely; The Clash - (White Man) In Hammersmith Palais; The Clash - Police and Thieves; Sublime - Santeria; Sublime - What I Got; Men at Work - Down Under; 311 - Amber; Bad Brains - I Luv I Jah; Slightly Stoopid - 2am; Rebelution - Safe and Sound; Dirty Heads - Lay Me Down',
    ),
    'artpop': (
        'GB',
        "The Beatles - A Day in the Life; The Beach Boys - Good Vibrations; David Bowie - Life on Mars?; Roxy Music - Virginia Plain; 10cc - I'm Not in Love; Kate Bush - Wuthering Heights; Kate Bush - Running Up That Hill (A Deal with God); Laurie Anderson - O Superman; Peter Gabriel - Sledgehammer; Talking Heads - Once in a Lifetime; Björk - Hyperballad; Björk - Bachelorette; St. Vincent - Digital Witness; Grimes - Oblivion; Lana Del Rey - Venice Bitch; Sparks - This Town Ain't Big Enough for Both of Us",
    ),
    'sophistipop': (
        'GB',
        "Sade - Smooth Operator; Sade - Your Love Is King; The Style Council - My Ever Changing Moods; Prefab Sprout - When Love Breaks Down; Everything but the Girl - Each and Every One; Swing Out Sister - Breakout; The Blue Nile - Tinseltown in the Rain; Scritti Politti - Wood Beez (Pray Like Aretha Franklin); Aztec Camera - Somewhere in My Heart; Matt Bianco - Get Out of Your Lazy Bed; Deacon Blue - Dignity; Danny Wilson - Mary's Prayer; Johnny Hates Jazz - Shattered Dreams; Basia - Time and Tide; Bryan Ferry - Slave to Love",
    ),
    'brillbuilding': (
        'US',
        "The Shirelles - Will You Love Me Tomorrow; The Chiffons - One Fine Day; The Chiffons - He's So Fine; The Crystals - Da Doo Ron Ron; The Crystals - Then He Kissed Me; The Ronettes - Be My Baby; The Dixie Cups - Chapel of Love; The Shangri-Las - Leader of the Pack; The Shangri-Las - Remember (Walking in the Sand); Little Eva - The Loco-Motion; The Cookies - Chains; Lesley Gore - It's My Party; Neil Sedaka - Breaking Up Is Hard to Do; Carole King - It Might as Well Rain Until September; The Righteous Brothers - You've Lost That Lovin' Feelin'; The Drifters - Up on the Roof; The Exciters - Tell Him",
    ),
    'classicalcrossover': (
        'IT',
        "Andrea Bocelli - Con te partirò; Sarah Brightman - Time to Say Goodbye; Luciano Pavarotti - Nessun dorma; Il Divo - Regresa a mí; Josh Groban - You Raise Me Up; Charlotte Church - Pie Jesu; Lindsey Stirling - Crystallize; Il Volo - Grande amore; Secret Garden - You Raise Me Up; Vanessa-Mae - Toccata and Fugue; Hayley Westenra - Pokarekare Ana; Katherine Jenkins - Hallelujah; Dimash Qudaibergen - S.O.S. d'un terrien en détresse; Emma Shapplin - Spente le stelle",
    ),
    'bedroompop': (
        'US',
        "Clairo - Pretty Girl; Clairo - Bags; Cuco - Lo Que Siento; beabadoobee - Coffee; girl in red - i wanna be your girlfriend; Boy Pablo - Everytime; mxmtoon - prom dress; Alex G - Treehouse; Car Seat Headrest - Beach Life-in-Death; Rex Orange County - Best Friend; Cavetown - This Is Home; The Marías - I Don't Know You; Conan Gray - Heather; PinkPantheress - Pain; Men I Trust - Show Me How",
    ),
    'instrhiphop': (
        'US',
        "DJ Shadow - Midnight in a Perfect World; DJ Shadow - Building Steam with a Grain of Salt; DJ Shadow - Organ Donor; J Dilla - Time: The Donut of the Heart; J Dilla - Don't Cry; J Dilla - Last Donut of the Night; Nujabes - Aruarian Dance; Nujabes - Reflection Eternal; Madlib - Slim's Return; RJD2 - Ghostwriter; DJ Krush - Kemuri; Kid Koala - Drunk Trumpet; Grandmaster Flash - The Adventures of Grandmaster Flash on the Wheels of Steel; Herbie Hancock - Rockit; Blockhead - The Music Scene; Flying Lotus - Do the Astral Plane; Cut Chemist - The Garden",
    ),
    'abstracthiphop': (
        'US',
        "cLOUDDEAD - Dead Dogs Two; Dr. Octagon - Blue Flowers; Company Flow - 8 Steps to Perfection; Cannibal Ox - Iron Galaxy; Madvillain - Accordion; Madvillain - All Caps; MF DOOM - Doomsday; Aesop Rock - None Shall Pass; Aesop Rock - Daylight; Death Grips - Guillotine; Earl Sweatshirt - Chum; billy woods - Spongebob; JPEGMAFIA - Baby I'm Bleeding; Danny Brown - Ain't It Funny; clipping. - Work Work; Shabazz Palaces - Swerve... the Reeping of All That Is Worthwhile (Noir Not Withstanding); Deltron 3030 - 3030",
    ),
    'horrorcore': (
        'US',
        "Geto Boys - Mind of a Lunatic; Geto Boys - Mind Playing Tricks on Me; Gravediggaz - Diary of a Madman; Gravediggaz - 1-800 Suicide; Flatlinerz - Live Evil; Insane Clown Posse - Halls of Illusions; Brotha Lynch Hung - Return of da Baby Killa; Three 6 Mafia - Late Nite Tip; Esham - The Wicketshit Will Never Die; Necro - Creepy Crawl; Twiztid - We Don't Die; Tech N9ne - Riot Maker; Eminem - 3 a.m.",
    ),
    'hyphy': (
        'US',
        "E-40 - Tell Me When to Go; Keak da Sneak - Super Hyphy; Mac Dre - Feelin' Myself; Mac Dre - Thizzle Dance; Too $hort - Blow the Whistle; The Federation - Hyphy; Mistah F.A.B. - Ghost Ride It; The Pack - Vans; The Team - It's Getting Hot; E-40 - U and Dat; Traxamillion - The Sideshow; Dem Hoodstarz - Grown Man",
    ),
    'chicanorap': (
        'US',
        'Kid Frost - La Raza; Lighter Shade of Brown - On a Sunday Afternoon; Cypress Hill - How I Could Just Kill a Man; Cypress Hill - Latin Lingo; Mellow Man Ace - Mentirosa; Delinquent Habits - Tres Delinquentes; Baby Bash - Suga Suga; Lil Rob - Summer Nights; Down AKA Kilo - Lean Like a Cholo; Mr. Capone-E - I Like It; South Park Mexican - You Know My Name; Proper Dos - Mexican Power; Frankie J - Obsession (No Es Amor)',
    ),
    'christianhiphop': (
        'US',
        "Lecrae - I'll Find You; Lecrae - Blessings; Lecrae - Jesus Muzik; dc Talk - Jesus Freak; dc Talk - Luv Is a Verb; NF - Let You Down; NF - The Search; Andy Mineo - You Can't Stop Me; KB - Church Clap; Trip Lee - Sweet Victory; TobyMac - Gone; The Cross Movement - House of Representatives; Social Club Misfits - Dive; Hulvey - Altar; Forrest Frank - GOODBYE YESTERDAY",
    ),
    'quietstorm': (
        'US',
        "Smokey Robinson - Quiet Storm; Anita Baker - Sweet Love; Anita Baker - Caught Up in the Rapture; Luther Vandross - A House Is Not a Home; Freddie Jackson - Rock Me Tonight (For Old Times Sake); Sade - By Your Side; The Isley Brothers - Between the Sheets; Teddy Pendergrass - Turn Off the Lights; Marvin Gaye - I Want You; Roberta Flack - Feel Like Makin' Love; Regina Belle - Baby Come to Me; Atlantic Starr - Secret Lovers; Keith Sweat - Make It Last Forever; Surface - The First Time; Babyface - Whip Appeal; Peabo Bryson - Feel the Fire",
    ),
    'spiritualjazz': (
        'US',
        'John Coltrane - A Love Supreme, Pt. I - Acknowledgement; Pharoah Sanders - The Creator Has a Master Plan; Pharoah Sanders - Astral Traveling; Alice Coltrane - Journey in Satchidananda; Alice Coltrane - Turiya and Ramakrishna; Lonnie Liston Smith - Expansions; Gary Bartz - Celestial Blues; Doug Carn - Infant Eyes; Don Cherry - Brown Rice; Kamasi Washington - Truth; Kamasi Washington - The Rhythm Changes; Matthew Halsall - Oneness; Shabaka and the Ancestors - Joyous; Yusef Lateef - Love Theme from Spartacus; Sun Ra - Space Is the Place',
    ),
    'thirdstream': (
        'US',
        "The Modern Jazz Quartet - Concorde; The Modern Jazz Quartet - Vendome; Miles Davis - Concierto de Aranjuez (Adagio); Bill Evans - Granadas; Gunther Schuller - Transformation; Charles Mingus - Half-Mast Inhibition; Gunther Schuller - Conversation; Jacques Loussier Trio - Air on the G String; Eddie Sauter - I'm Late, I'm Late; Dave Brubeck - Blue Rondo à la Turk",
    ),
    'freeimprov': (
        'GB',
        'Derek Bailey - Improvisation 5; Spontaneous Music Ensemble - Oliv I; AMM - Later During a Flaming Riviera Sunset; Evan Parker - Monoceros 1; Peter Brötzmann - Machine Gun; Fred Frith - No Birds; Han Bennink - Bumble Rumble; Musica Elettronica Viva - Spacecraft; Derek Bailey - Laura; Company - Epiphany',
    ),
    'drone': (
        'US',
        'La Monte Young - The Well-Tuned Piano; Tony Conrad - From the Side of Man and Womankind; Terry Riley - Poppy Nogood and the Phantom Band; Pauline Oliveros - Lear; Éliane Radigue - Kyema; Sunn O))) - It Took the Night to Believe; Earth - Teeth of Lions Rule the Divine; Stars of the Lid - Requiem for Dying Mothers; Tim Hecker - The Piano Drop; Phill Niblock - Hurdy Hurry; Coil - Time Machines; William Basinski - dlp 1.1; Kali Malone - Spectacle of Ritual',
    ),
    'noise': (
        'US',
        'Lou Reed - Metal Machine Music; Merzbow - Woodpecker No. 1; Whitehouse - Wriggle Like a Fucking Eel; Wolf Eyes - Stabbed in the Face; Prurient - Many Jewels Surround the Crown; Black Dice - Cone Toaster; Yellow Swans - Going Places; Pharmakon - Bestial Burden; Hair Police - Strict; Lightning Bolt - Dracula Mountain',
    ),
    'berlinschool': (
        'DE',
        'Tangerine Dream - Phaedra; Tangerine Dream - Rubycon, Part One; Tangerine Dream - Stratosfear; Tangerine Dream - Love on a Real Train; Klaus Schulze - Bayreuth Return; Klaus Schulze - Floating; Klaus Schulze - Dune; Manuel Göttsching - E2-E4; Ashra - Sunrain; Jean-Michel Jarre - Oxygène, Pt. 4; Jean-Michel Jarre - Équinoxe, Pt. 5; Edgar Froese - Epsilon in Malaysian Pale; Vangelis - Pulstar; Michael Hoenig - Departure from the Northern Wasteland',
    ),
    'folktronica': (
        'GB',
        'Four Tet - She Moves She; Four Tet - My Angel Rocks Back and Forth; Tunng - Bullets; The Books - Smells Like Content; Bibio - Lovers\' Carvings; Caribou - Melody Day; Beth Orton - She Cries Your Name; Múm - Green Grass of Tunnel; Bon Iver - 33 "GOD"; Adem - These Are Your Friends; Patrick Wolf - The Magic Position; Psapp - Cosy in the Rocket; Goldfrapp - A&E; Beth Orton - Stolen Car',
    ),
    'nudisco': (
        'GB',
        "Daft Punk - Get Lucky; Lindstrøm - I Feel Space; Todd Terje - Inspector Norse; Metro Area - Miura; Breakbot - Baby I'm Yours; Purple Disco Machine - Hypnotized; Dua Lipa - Don't Start Now; Jessie Ware - Spotlight; Roosevelt - Moving On; Idjut Boys - One for Kenny; L'Impératrice - Agitations tropicales; Parcels - Tieduprightnow; Jungle - Busy Earnin'; Jungle - Back on 74; Escort - Starlight; Kylie Minogue - Magic",
    ),
    'boogie': (
        'US',
        "D Train - You're the One for Me; Peech Boys - Don't Make Me Wait; Evelyn \"Champagne\" King - Love Come Down; Indeep - Last Night a D.J. Saved My Life; Unlimited Touch - I Hear Music in the Streets; Sharon Redd - Beat the Street; Patrice Rushen - Forget Me Nots; Komiko - Feel Alright; Kano - I'm Ready; Imagination - Just an Illusion; Mtume - Juicy Fruit; The S.O.S. Band - Just Be Good to Me; Central Line - Walking into Sunshine; Dayton - The Sound of Music; Vaughan Mason & Crew - Bounce, Rock, Skate, Roll; Toney Lee - Reach Up; Goldie Alexander - Show You My Love",
    ),
    'newbeat': (
        'BE',
        "Confetti's - The Sound of C; A Split-Second - Flesh; Technotronic - Pump Up the Jam; Lords of Acid - I Sit on Acid; Erotic Dissidents - Move Your Ass and Feel the Beat; Jade 4U - Rockin' to the Rhythm; Amnesia - Ibiza; Taste of Sugar - Hmm Hmm; Bizz Nizz - Don't Miss the Partyline; Front 242 - Headhunter; Fax Yourself - Sunshine 89; Edwin James - Heiße Liebe",
    ),
    'hardhouse': (
        'GB',
        "Tony De Vit - The Dawn; Lisa Lashes - Unbelievable; Lisa Pin-Up - Turntable; BK - Revolution; Andy Farley - Relentless; Klubbheads - Kickin' Hard; Mauro Picotto - Komodo (Save a Soul); Baby Doc & The Dentist - Mantra to the Buddha; Rachel Auburn - Forever; Trauma - Trauma; Knuckleheadz - House Rocka; Warp Brothers - Phatt Bass",
    ),
    'brokenbeat': (
        'GB',
        "Bugz in the Attic - Booty La La; 4hero - Hold It Down; 4hero - Les Fleur; Domu - Save It; Kaidi Tatham - Your Dreams Don't Mean a Thing; Seiji - Loose Lips; Dego - Black Is Key; Agent K - Feed the Cat; IG Culture - Girl U Need a Change of Mind; Nathan Haines - Earth Is the Place; Jazzanova - No Use; Mark de Clive-Lowe - Traveling",
    ),
    'ukfunky': (
        'GB',
        "Crazy Cousinz - Do You Mind; Crazy Cousinz - Bongo Jam; Funky Dee - Are You Gonna Bang Doe?; Donae'o - Party Hard; Fuzzy Logik - In the Morning; Gracious K - Migraine Skank; K.I.G. - Head, Shoulders, Kneez & Toez; Kode9 - Black Sun; Roska - Squark; Apple - Mr Bean; Hard House Banton - Sirens; Princess Nyah - Frontline; Funkystepz - Fuller",
    ),
    'futurehouse': (
        'GB',
        'Tchami - Promesses; Oliver Heldens - Gecko; Oliver Heldens - Koala; Don Diablo - On My Mind; Don Diablo - Cutting Shapes; Curbi - Discharge; Mike Williams - Sweet & Sour; JAUZ - Feel the Volume; Joyryde - Hot Drum; Malaa - Notorious; Habstrakt - Chicken Soup; Martin Garrix - Forbidden Voices; Duke Dumont - Need U (100%); Chocolate Puma - I Could Be Wrong; Mesto - Rendezvous',
    ),
    'handsup': (
        'DE',
        "Cascada - Everytime We Touch; Cascada - Miracle; Special D. - Come with Me; Groove Coverage - Poison; Rocco - Everybody; ItaloBrothers - Stamp on the Ground; ItaloBrothers - My Life Is a Party; Basshunter - Now You're Gone; Brooklyn Bounce - Bass, Beats & Melody; Master Blaster - Hypnotic Tango; Novaspace - Time After Time; Manian - Ravers in the UK; DJ Manian - Welcome to the Club; Scooter - The Logical Song; Dune - Hardcore Vibes",
    ),
    'hardbass': (
        'RU',
        'DJ Blyatman - Cheeki Breeki Hardbass Anthem; Hard Bass School - Наш гимн; Hard Bass School - Narkotik Kal; Uamee - Bass Slav; XS Project - Bochka, Bass, Kolbaser; Russian Village Boys - Adidas; DJ Blyatman - Slav King; Russian Village Boys - Lost in Kiev; Sonic Death - Hardbass',
    ),
    'moombahton': (
        'US',
        "Dave Nada - Moombahton; Major Lazer - Lean On; Major Lazer - Watch Out for This (Bumaye); DJ Snake - Taki Taki; Yellow Claw - Shotgun; Dillon Francis - Masta Blasta; Munchi - Sandungueo; J Balvin - Mi Gente; DJ Snake - Lean On; Diplo - Express Yourself; Nadastrom - Pussy Drop; Dillon Francis - Que Que; Skrillex - Reptile's Theme",
    ),
    'witchhouse': (
        'US',
        "Salem - King Night; Salem - Trapdoor; oOoOO - Burnout Eyess; White Ring - IxC999; Balam Acab - See Birds (Moon); Crim3s - Lost; Sidewalks and Skeletons - Goth; Crystal Castles - Kerosene; Purity Ring - Ungirthed; Holy Other - Touch; Modern Witch - Can't Live in a Living Room; Mater Suspiria Vision - The Ritual",
    ),
    'dungeonsynth': (
        'NO',
        'Mortiis - Født til å herske; Burzum - Tomhet; Burzum - Rundtgåing av den transcendentale egenhetens støtte; Wongraven - Det var en gang et menneske; Secret Stairways - Enchantment of the Ring; Depressive Silence - Depression; Summoning - Lugburz; Old Tower - The Rise of the Specter; Thangorodrim - Taur-nu-Fuin',
    ),
}


def main(args):
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    pop = {r['song']: r.get('pop', 0) for r in rows('data/media/*.json')}
    who = collections.defaultdict(set)
    for a, r in arts.items():
        for x in (r['name'], r.get('alias', '')):
            for y in halves(x) if x else ():
                who[norm(y)].add(a)
    by = collections.defaultdict(list)
    for k, s in songs.items():
        for c in s['credits']:
            by[c['artist']].append(k)
    G = {g['id']: g for g in json.load(open(os.path.join(REPO, 'data/genres.json'), encoding='utf-8'))}
    out, missing, seen = {}, [], set()
    for g, (cc, text) in LISTS.items():
        assert g in G, g
        L = []
        for x in text.split('; '):
            a, t = x.split(' - ', 1)
            A = {
                i
                for n in {a, re.sub(r'^the ', '', a, flags=re.I), 'The ' + a, re.split(r' (?:&|and|y|e|und) ', a)[0]}
                for i in who.get(norm(n), ())
            }
            K = {k for i in A for k in by[i]}
            want = key(t)
            best = max(
                (
                    (
                        100 if want in keys(songs[k]['title']) else fuzz.ratio(want, key(songs[k]['title'])),
                        pop.get(k, 0),
                        k,
                    )
                    for k in K
                ),
                default=(0, 0, None),
            )
            if best[0] >= 88:
                if best[2] not in L:
                    L.append(best[2])
            else:
                missing.append(
                    {
                        'artist': a,
                        'title': t,
                        'place': cc,
                        'genre': g,
                        **({} if G[g]['tradition'] in WORLD_LANES else {'home': 1}),
                    }
                )
        out[g] = L
    if 'missing' in args:
        print(json.dumps(missing, ensure_ascii=False, indent=0))
        return
    # the genres of the concert hall: the works most people know (tools/library/32_classics.py), two of a composer
    for g in ('renaiss', 'baroque', 'classical', 'romantic', 'impression', 'modernism', 'opera'):
        L, n, W = [], collections.Counter(), set()
        for k in sorted(
            (k for k, x in songs.items() if x.get('work') and x.get('genre') == g), key=lambda k: -pop.get(k, 0)
        ):
            a = songs[k]['credits'][0]['artist']
            if n[a] < 2 and songs[k]['work'] not in W and len(L) < 18:
                L.append(k)
                W.add(songs[k]['work'])
                n[a] += 1
        out[g] = L
    print({g: len(L) for g, L in out.items()})
    print(
        sum(map(len, out.values())),
        'found',
        len(missing),
        'missing',
        [f'{m["genre"]}: {m["artist"]} - {m["title"]}' for m in missing],
    )
    if 'write' in args:
        for g, L in out.items():
            p = os.path.join(REPO, 'data/links/g', g + '.json')
            old = (
                json.load(open(p, encoding='utf-8')) if os.path.exists(p) else []
            )  # what a source or an earlier run tied to it stays
            have = {r.get('song') for r in old}
            R = [r for r in old if 'song' not in r or r['song'] in songs] + [
                {'song': k, 'scope': 'g:' + g, 'role': 'peak'} for k in L if k not in have
            ]
            if R:
                with open(p, 'w', encoding='utf-8') as f:
                    f.write(
                        '[\n'
                        + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in R)
                        + '\n]\n'
                    )


if __name__ == '__main__':
    main(sys.argv[1:])
