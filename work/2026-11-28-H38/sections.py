"""The text under each heading of a rendered Wikipedia page, read the way tools/check_evidence.py reads a page
(references dropped, inline tags joined, other tags as spaces)."""
import html, re
from wiki import fetch

def text(h):
    h = re.sub(r'(?is)<(script|style)\b.*?</\1>', ' ', h)
    h = re.sub(r'(?is)<figure\b.*?</figure>', ' ', h)
    h = re.sub(r'(?is)<div\b[^>]*class="[^"]*(?:hatnote|thumb)[^"]*".*?</div>', ' ', h)
    h = re.sub(r'(?is)<sup\b.*?</sup>', '', h)
    h = re.sub(r'(?is)<span class="mw-editsection.*?</span>\s*</span>', ' ', h)
    h = re.sub(r'(?is)</?(a|b|i|em|strong|span|u|mark|font|small|bdi|wbr)\b[^>]*>', '', h)
    h = re.sub(r'(?s)<[^>]+>', ' ', h)
    return re.sub(r'\s+', ' ', html.unescape(h)).strip()

def sections(u):
    m, body = fetch(u)
    if not body: return None
    parts = re.split(r'(?is)(<h[2-4]\b[^>]*>.*?</h[2-4]>)', body)
    out, head = [], ''
    for p in parts:
        if re.match(r'(?is)<h[2-4]\b', p): head = text(p)
        else: out.append((head, text(p)))
    return out
