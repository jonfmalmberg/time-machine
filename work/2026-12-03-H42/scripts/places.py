"""Place names as they appear in zh Wikipedia articles, mapped to two-letter codes in data/countries.json.
Present-day places: a birthplace in British Hong Kong is HK; Republic of China Shanghai is CN; ROC Taiwan is TW."""
import re

P = {
    'HK': '香港 英屬香港 英属香港 九龍 九龙 新界 港島 港岛 灣仔 湾仔 銅鑼灣 深水埗 觀塘 旺角 油麻地 荃灣 元朗 屯門 屯门 西環 筲箕灣 柴灣 黃大仙 葵涌 長洲 赤柱 跑馬地 土瓜灣 何文田 紅磡 將軍澳 粉嶺 天水圍 堅尼地城',
    'MO': '澳門 澳门 葡屬澳門 葡属澳门',
    'TW': '臺灣 台灣 台湾 臺湾 臺北 台北 台北市 新北 高雄 臺中 台中 臺南 台南 桃園 桃园 新竹 基隆 嘉義 嘉义 彰化 屏東 屏东 宜蘭 宜兰 花蓮 花莲 臺東 台東 台东 苗栗 雲林 云林 南投 澎湖 金門 金门 馬祖 板橋 三重 永和 中和',
    'CN': ('中國 中国 中國大陸 中国大陆 中华人民共和国 中華人民共和國 內地 内地 大陸 大陆 北京 上海 天津 重慶 重庆 廣東 广东 廣州 广州 深圳 汕頭 汕头 潮州 佛山 東莞 东莞 '
           '福建 福州 廈門 厦门 浙江 杭州 寧波 宁波 江蘇 江苏 南京 蘇州 苏州 無錫 无锡 山東 山东 青島 青岛 濟南 济南 河北 石家莊 河南 鄭州 郑州 湖北 武漢 武汉 湖南 長沙 长沙 '
           '江西 南昌 安徽 合肥 四川 成都 貴州 贵州 雲南 云南 昆明 陝西 陕西 西安 山西 太原 甘肅 甘肃 蘭州 兰州 青海 寧夏 宁夏 新疆 烏魯木齊 乌鲁木齐 西藏 拉薩 拉萨 '
           '內蒙古 内蒙古 呼和浩特 遼寧 辽宁 瀋陽 沈阳 大連 大连 吉林 長春 长春 黑龍江 黑龙江 哈爾濱 哈尔滨 廣西 广西 南寧 南宁 桂林 海南 海口 三亞 昌都 天水 鞍山 本溪 撫順 抚顺 '
           '丹東 丹东 錦州 锦州 營口 营口 唐山 保定 秦皇島 邯鄲 徐州 揚州 扬州 常州 溫州 温州 紹興 绍兴 泉州 漳州 莆田 湛江 茂名 梅州 江門 江门 中山 珠海 惠州 開平 台山 '
           '洛陽 洛阳 開封 宜昌 襄陽 株洲 岳陽 衡陽 贛州 九江 綿陽 绵阳 自貢 宜賓 遵義 大理 麗江 咸陽 寶雞 延安 包頭 包头 赤峰 齊齊哈爾 牡丹江 大慶 吉林市 延吉 延邊 延边'),
    'MY': '馬來西亞 马来西亚 馬來亞 马来亚 吉隆坡 檳城 槟城 柔佛 新山 怡保 霹靂 雪蘭莪 雪兰莪 沙巴 砂拉越 砂勞越 馬六甲 森美蘭 吉打 彭亨 登嘉樓 吉蘭丹 古晉 亞庇 麻坡 巴生 芙蓉',
    'SG': '新加坡',
    'US': '美籍 美國 美国 紐約 纽约 洛杉磯 洛杉矶 舊金山 旧金山 三藩市 夏威夷 加利福尼亞 加州 芝加哥 波士頓 西雅圖 休士頓 新澤西',
    'CA': '加籍 加拿大 多倫多 多伦多 溫哥華 温哥华 滿地可 蒙特利爾 卡加利 列治文 本拿比',
    'GB': '英籍 英國 英国 倫敦 伦敦 英格蘭 英格兰 蘇格蘭 曼徹斯特',
    'AU': '澳籍 澳洲 澳大利亞 澳大利亚 悉尼 雪梨 墨爾本 墨尔本 布里斯班 珀斯 柏斯',
    'NZ': '紐西蘭 新西蘭 新西兰 奧克蘭',
    'JP': '日本 東京 东京 大阪 京都 名古屋 橫濱 横滨 北海道 福岡 神戶 兵庫 沖繩',
    'KR': '韓國 韩国 南韓 南韩 大韓民國 大韩民国 首爾 首尔 漢城 釜山 仁川 大邱 光州 京畿道',
    'PH': '菲律賓 菲律宾 馬尼拉 马尼拉',
    'ID': '印尼 印度尼西亞 印度尼西亚 雅加達 雅加达 泗水 棉蘭',
    'TH': '泰國 泰国 曼谷',
    'VN': '越南 西貢 西贡 胡志明市 河內 堤岸',
    'MM': '緬甸 缅甸 仰光',
    'KH': '柬埔寨 金邊',
    'IN': '印度 孟買',
    'FR': '法國 法国 巴黎', 'DE': '德國 德国', 'IT': '意大利 義大利', 'NL': '荷蘭 荷兰', 'BR': '巴西', 'PE': '秘魯 秘鲁', 'ZA': '南非',
    'IE': '愛爾蘭 爱尔兰', 'SE': '瑞典', 'CH': '瑞士', 'AT': '奧地利 奥地利', 'MX': '墨西哥', 'AR': '阿根廷',
}
TOK = sorted(((w, cc) for cc, ws in P.items() for w in ws.split()), key=lambda x: -len(x[0]))
RX = re.compile('|'.join(re.escape(w) for w, _ in TOK))
CC = {w: cc for w, cc in TOK}
SPECIAL = ('HK', 'MO', 'TW')


def countries(s):
    """Every country named in a place string, in order of first mention, without duplicates."""
    out = []
    for m in RX.finditer(s):
        cc = CC[m.group(0)]
        if cc not in out: out.append(cc)
    return out


def place_country(s):
    """One country for a place string: a Hong Kong, Macau or Taiwan place wins over 'China' named just before it
    ("中國香港" is Hong Kong); otherwise the first country named. Returns (cc, all) or (None, all)."""
    cs = countries(s)
    if not cs: return None, cs
    if cs[0] == 'CN':
        sp = [c for c in cs if c in SPECIAL]
        if sp: return sp[0], cs
    return cs[0], cs
