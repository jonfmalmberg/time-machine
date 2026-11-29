import json,sys,re,os,glob
sys.path.insert(0,'/home/claude/time-machine/tools')
from check_evidence import fetch,text_of,norm
C='/tmp/claude-0/-home-claude/2b1b499d-9665-57df-ae26-758738e40040/scratchpad/qcheck/'
ev={}
for h in ('H26','H27','H28'):
    for x in json.load(open(f'/home/claude/time-machine/work/2026-11-24-{h}/stories.json')):
        for i,s in enumerate(x['sentences']):
            e=s['evidence'] if 'evidence' in s else [{'url':s['url'],'quote':s['quote']}]
            ev[(x['genre'],i)]=(s['text'],[(z['url'],z['quote']) for z in e if z.get('quote')])
pages={}
def page(u):
    if u not in pages:
        m,b=fetch(u); pages[u]=norm(text_of(b)) if b else ''
    return pages[u]
STOP=set('the a an in on at of and by from with for to its his her their it he she they this that these those after before when while as than then also not no was were is are had has have been be which who whom whose one two three first new early late later most many some other more'.split())
out=[]
for f in sorted(glob.glob(C+'result*.json')):
    for r in json.load(open(f)):
        if r['class']=='ok': continue
        text,qs=ev[(r['genre'],r['i'])]
        qn=' '.join(norm(q) for _,q in qs)
        # tokens of the sentence that are names or numbers and are absent from the quotes
        toks=[t for t in re.findall(r"[A-Za-zÀ-ÿ0-9'’.\-]+",text) if (t[0].isupper() or t[0].isdigit())]
        miss=[t for t in toks if norm(t) and norm(t) not in qn and norm(t) not in STOP]
        near=[]
        for t in miss:
            ok=False
            for u,q in qs:
                p=page(u); k=p.find(norm(q)[:60])
                if k>=0 and norm(t) in p[max(0,k-2500):k+2500+len(norm(q))]: ok=True
            if not ok: near.append(t)
        out.append({'genre':r['genre'],'i':r['i'],'text':text,'what':r['what'],'absent_near_quote':near})
json.dump(out,open(C+'flags.json','w'),ensure_ascii=False,indent=0)
print(len(out),'flags;',sum(1 for o in out if o['absent_near_quote']),'with a name or number not found near the quote; pages',len(pages))
