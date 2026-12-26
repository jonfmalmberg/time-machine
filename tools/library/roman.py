"""Titles written in Latin letters, well enough to recognise that "Qing Hua Ci" is 青花瓷 and "Gruppa krovi" is Группа крови, and to find
青花瓷 for whoever types it so. Not for display."""

import re
import unicodedata

from common import latin, norm

CYR = dict(
    zip(
        'абвгдеёжзийклмнопрстуфхцчшщъыьэюяіїєґўқңғүұһәө',
        'a b v g d e e zh z i y k l m n o p r s t u f kh ts ch sh shch|y|e yu ya i i e g u k n g u u h a o'.replace(
            '|', ' ~ '
        ).split(),
    )
)
CYR.update(
    {
        'ъ': '',
        'ы': 'y',
        'ь': '',
        'э': 'e',
        'ю': 'yu',
        'я': 'ya',
        'і': 'i',
        'ї': 'yi',
        'є': 'ye',
        'ґ': 'g',
        'ў': 'u',
        'қ': 'k',
        'ң': 'n',
        'ғ': 'g',
        'ү': 'u',
        'ұ': 'u',
        'һ': 'h',
        'ә': 'a',
        'ө': 'o',
    }
)
GRK = dict(zip('αβγδεζηθικλμνξοπρστυφχψως', 'a v g d e z i th i k l m n x o p r s t i f ch ps o s'.split()))
CHO = 'g kk n d tt r m b pp s ss  j jj ch k t p h'.split(' ')
JUNG = 'a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split()
JONG = [
    '',
    'k',
    'k',
    'k',
    'n',
    'n',
    'n',
    't',
    'l',
    'k',
    'm',
    'l',
    'l',
    'l',
    'p',
    'l',
    'm',
    'p',
    'p',
    't',
    't',
    'ng',
    't',
    't',
    'k',
    't',
    'p',
    't',
]
_kks = None


def plain(t):
    """Letters only, no accents, lower case."""
    t = unicodedata.normalize('NFKD', t or '').lower()
    return re.sub(r'[^a-z0-9]', '', t.replace('ı', 'i').replace('ø', 'o').replace('đ', 'd').replace('ł', 'l'))


def script(t):
    for c in t:
        o = ord(c)
        if 0x3040 <= o < 0x3100:
            return 'ja'
    for c in t:
        o = ord(c)
        if 0xAC00 <= o < 0xD7B0:
            return 'ko'
        if 0x3400 <= o < 0xA000:
            return 'zh'
        if 0x400 <= o < 0x530:
            return 'cy'
        if 0x370 <= o < 0x400:
            return 'gr'
        if 0x590 <= o < 0x600:
            return 'he'
        if 0x600 <= o < 0x780:
            return 'ar'
    return ''


def roman(t, home=''):
    """The title in Latin letters, or '' when there is no telling. home: the artist's country, which decides how Chinese characters are read."""
    global _kks
    s = script(t)
    if s == 'zh' and home != 'JP':
        from pypinyin import lazy_pinyin

        return plain(''.join(lazy_pinyin(t, errors=lambda x: x)))
    if s in ('ja', 'zh'):
        if _kks is None:
            import pykakasi

            _kks = pykakasi.kakasi()
        return plain(''.join(x['hepburn'] for x in _kks.convert(t)))
    if s == 'ko':
        o = ''
        for c in t:
            n = ord(c) - 0xAC00
            o += CHO[n // 588] + JUNG[n % 588 // 28] + JONG[n % 28] if 0 <= n < 11172 else c
        return plain(o)
    if s == 'cy':
        return plain(''.join(CYR.get(c, c) for c in t.lower()))
    if s == 'gr':
        return plain(
            ''.join(GRK.get(c, c) for c in unicodedata.normalize('NFKD', t.lower()) if not unicodedata.combining(c))
        )
    return ''


def spelled(t, home=''):
    """A title in another script as somebody would type it, for the search: Japanese by its sound, Chinese in pinyin with the syllables apart and
    together, everything else letter by letter. '' for a title in Latin letters."""
    global _kks
    if latin(t):
        return ''
    han = re.search(r'[\u4e00-\u9fff]', t)
    if re.search(r'[\u3040-\u30ff]', t) or (home == 'JP' and han):
        if _kks is None:
            import pykakasi

            _kks = pykakasi.kakasi()
        return norm(' '.join(x['hepburn'] for x in _kks.convert(t)))[:80]
    if han:
        from pypinyin import lazy_pinyin

        L = lazy_pinyin(t)
        return norm(' '.join(L) + ' ' + ''.join(L))[:80]
    from unidecode import unidecode

    return norm(unidecode(t))[:80]


def loose(r, s):
    """The differences between one romanisation and another do not count."""
    if s in ('ja', 'zh'):
        r = re.sub(r'ou|oo', 'o', r).replace('uu', 'u').replace('wo', 'o').replace('ha', 'wa')
    if s == 'ko':
        r = (
            r.replace('r', 'l')
            .replace('ll', 'l')
            .replace('oo', 'u')
            .replace('ee', 'i')
            .replace('g', 'k')
            .replace('d', 't')
            .replace('b', 'p')
            .replace('sh', 's')
        )
    if s == 'cy':
        r = (
            r.replace('iy', 'i')
            .replace('y', 'i')
            .replace('j', 'i')
            .replace('ts', 'c')
            .replace('kh', 'h')
            .replace('ii', 'i')
            .replace('x', 'h')
        )
    if s == 'gr':
        r = (
            r.replace('ou', 'u')
            .replace('ei', 'i')
            .replace('oi', 'i')
            .replace('y', 'i')
            .replace('b', 'v')
            .replace('h', '')
            .replace('ai', 'e')
            .replace('gg', 'g')
        )
    return r


def bones(t):
    """An Arabic, Persian or Hebrew title in Latin letters without its vowels, which everyone writes differently: Enta Omri, Inta Omry."""
    w = [
        x
        for x in re.sub(r'[^a-z ]', '', unicodedata.normalize('NFKD', (t or '').lower().replace('-', ' '))).split()
        if x not in ('el', 'al', 'il', 'ha', 'wa', 'we', 'w', 'ya', 'l')
    ]
    k = ''.join(re.sub(r'[aeiouyw]', '', re.sub(r'^(al|el)(?=[^aeiou]{2})', '', x)) for x in w)
    return re.sub(
        r'(.)\1+',
        r'\1',
        k.replace('gh', 'g')
        .replace('kh', 'h')
        .replace('ch', 'h')
        .replace('sh', 's')
        .replace('q', 'k')
        .replace('dh', 'd')
        .replace('th', 't')
        .replace('tz', 'z')
        .replace('ts', 'z')
        .replace('c', 'k')
        .replace('v', 'b')
        .replace('h', ''),
    )


ARA = {
    **dict.fromkeys('ثتط', 't'),
    **dict.fromkeys('دذض', 'd'),
    **dict.fromkeys('سصش', 's'),
    **dict.fromkeys('قكک', 'k'),
    **dict.fromkeys('زظژ', 'z'),
    'ب': 'b',
    'پ': 'p',
    'ج': 'g',
    'چ': '',
    'ر': 'r',
    'غ': 'g',
    'گ': 'g',
    'ف': 'f',
    'ل': 'l',
    'م': 'm',
    'ن': 'n',
}
HEB = {
    **dict.fromkeys('טת', 't'),
    **dict.fromkeys('סש', 's'),
    **dict.fromkeys('כךק', 'k'),
    'ב': 'b',
    'ג': 'g',
    'ד': 'd',
    'ז': 'z',
    'ל': 'l',
    'מ': 'm',
    'ם': 'm',
    'נ': 'n',
    'ן': 'n',
    'פ': 'p',
    'ף': 'p',
    'צ': 'z',
    'ץ': 'z',
    'ר': 'r',
}


def bones_of(t):
    """The same from the title in its own script. Compare with bones() of the other, j read as g; for Hebrew f read as p."""
    s = script(t)
    if s not in ('ar', 'he'):
        return ''
    M = ARA if s == 'ar' else HEB
    w = [
        re.sub(r'^و?ال(?=.{2})', '', x) if s == 'ar' else re.sub(r'^ה(?=.{2})', '', x)
        for x in unicodedata.normalize('NFKD', t).split()
    ]
    return re.sub(r'(.)\1+', r'\1', ''.join(''.join(M.get(c, '') for c in x) for x in w))


if __name__ == '__main__':
    for a, b in (
        ('الأطلال', 'El Atlal'),
        ('انت عمري', 'Enta Omri'),
        ('ألف ليلة وليلة', 'Alf Leila We Leila'),
        ('نور العين', 'Nour El Ein'),
        ('עפר ואבק', 'Efer VeAvak'),
    ):
        print(a, b, bones_of(a), bones(b).replace('j', 'g'))
    for a, b, h in (
        ('青花瓷', 'Qing Hua Ci', 'TW'),
        ('夏を抱きしめて', 'Natsu o dakishimete', 'JP'),
        ('돌아와요 부산항에', 'Dorawayo Busanhang-e', 'KR'),
        ('어머나', 'Eomeona', 'KR'),
        ('Группа крови', 'Gruppa krovi', 'RU'),
        ('Третье сентября', 'Tretye sentyabrya', 'RU'),
        ('Τα παιδιά του Πειραιά', 'Ta Pedia tou Pirea', 'GR'),
        ('上を向いて歩こう', 'Ue o muite arukō', 'JP'),
    ):
        s = script(a)
        print(a, b, loose(roman(a, h), s), loose(plain(b), s))
    print(
        bones('Enta Omri'),
        bones('Inta Omri'),
        bones('Al Atlal'),
        bones('El Atlal'),
        bones('Alf Leila wa Leila'),
        bones('Alf Leila We Leila'),
        bones('Nour El Ein'),
        bones('Nour El Ain'),
    )
    assert latin('abc')
