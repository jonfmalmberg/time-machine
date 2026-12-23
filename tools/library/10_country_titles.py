"""Stage C2: every title of the chosen artists, grouped, with its number of releases, earliest year and best recordings."""
import sys, json, collections, array, re, time
sys.path.insert(0,'/home/claude/enrich')
from common import *
import opencc
T2S=opencc.OpenCC('t2s'); t0=time.time()
def key(t):
    k=core(t); return T2S.convert(k) if not latin(k) else k
A=json.load(open('c1_artists.json')); byid={v[0]:(m,)+tuple(v) for m,v in A.items()}
T='/home/claude/mb/t/mbdump/'; cred={}
for l in open(T+'artist_credit_name',encoding='utf-8'):
    r=l.split('\t',4)
    if r[1]=='0':
        a=int(r[2])
        if a in byid: cred[int(r[0])]=a
print('credits',len(cred),round(time.time()-t0),flush=True)
Y=array.array('H'); Y.frombytes(open('rec_year.bin','rb').read()); NR=open('rec_year.bin.n','rb').read()
SKIP=re.compile(r'\b(live|remix|rmx|karaoke|instrumental|medley|intro|outro|interlude|skit|demo|a cappella|acapella|acappella|commentary|interview|megamix|rehearsal|outtake|alternate|take \d+|backing track|audiobook|kapitel|chapter|teil \d+|track \d+|untitled|silence|dub mix|club mix|extended|bonus|dj mix|mixed|session|unplugged|excerpt|reprise|prelude|overture|act [ivx]+|op\.? ?\d+|bwv|k\. ?\d+|no\. ?\d+ in)\b|ライブ|カラオケ|现场|現場|演唱會|伴奏',re.I)
G=collections.defaultdict(dict); n=0
for l in open(T+'recording',encoding='utf-8'):
    r=l.split('\t',7); a=cred.get(int(r[3]))
    if a is None: continue
    i=int(r[0]); 
    if not NR[i] or (r[5] and SKIP.search(r[5])) or r[6]=='t': continue
    t=r[2]
    if SKIP.search(t) or len(t)>90: continue
    ln=int(r[4]) if r[4][:1].isdigit() else 0
    if ln and (ln<55000 or ln>960000): continue
    k=key(t); g=G[a].get(k)
    if g is None: g=G[a][k]=[0,0,[]]
    g[0]+=NR[i]; y=Y[i]
    if y and (not g[1] or y<g[1]): g[1]=y
    g[2].append((NR[i],i,r[1],t)); n+=1
print('recordings',n,round(time.time()-t0),flush=True)
out=open('c2_titles.jsonl','w',encoding='utf-8'); ids=set(); nt=0
for a,d in G.items():
    lib=byid[a][8]=='lib'; lim=40 if byid[a][3] in ('US','GB') else 32
    top=sorted(d.items(),key=lambda x:-x[1][0])[:lim]
    # newest titles have had less time to be re-released: keep a few of them too
    rec=sorted((x for x in d.items() if x[1][1]>=2015 and x not in top),key=lambda x:-x[1][0])[:8]
    for k,(c,y,L) in top+rec:
        L.sort(reverse=True); names=collections.Counter()
        for x in L: names[x[3]]+=x[0]
        out.write(json.dumps([a,k,names.most_common(1)[0][0],c,y,[x[2] for x in L[:3]],[x[1] for x in L[:12]]],ensure_ascii=False)+'\n'); nt+=1
        for x in L[:2]: ids.add(x[2])
open('lb_rec_ids.txt','w').write('\n'.join(ids)); print('titles',nt,'recordings to ask',len(ids),round(time.time()-t0))
