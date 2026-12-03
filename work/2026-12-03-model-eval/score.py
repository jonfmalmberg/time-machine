import json,os,sys,unicodedata,re
E=os.path.dirname(os.path.abspath(__file__))+'/'
R='/home/claude/time-machine/'
ld=lambda f: json.load(open(f,encoding='utf-8'))
G=ld(R+'data/genres.json'); trad={}
try:
    for g in G: trad[g['id']]=g.get('tradition') or g.get('trad') or g.get('family')
except Exception: pass
gname={g['id']:g['name'] for g in G}
gold=ld(E+'classify_gold.json'); inp={s['id']:s for s in ld(E+'classify_input.json')['songs']}
print('== classifier: 40 songs, the genre each is filed under as a reference track ==')
res={}
for m in ('sonnet','opus'):
    f=E+f'classify_{m}.json'
    if not os.path.exists(f): print(m,'missing'); continue
    o=ld(f); res[m]=o; t1=t3=tr=bad=0; conf={'high':[0,0],'medium':[0,0],'low':[0,0]}
    for k,g in gold.items():
        r=o.get(k) or {}; top=r.get('top'); c3=[top]+list(r.get('next') or [])
        if top not in gname: bad+=1
        ok=top==g; t1+=ok; t3+=g in c3; tr+=(trad.get(top)==trad.get(g) and trad.get(g) is not None)
        c=conf.setdefault(r.get('confidence','low'),[0,0]); c[0]+=ok; c[1]+=1
    print(f'{m:7s} first choice right {t1}/40, in top three {t3}/40, same tradition {tr}/40, ids not in list {bad}; by confidence '+', '.join(f'{k} {a}/{b}' for k,(a,b) in conf.items()))
if len(res)==2:
    agree=sum(res['sonnet'].get(k,{}).get('top')==res['opus'].get(k,{}).get('top') for k in gold); print('same first choice, sonnet and opus:',agree,'/40')
    for k,g in gold.items():
        s=res['sonnet'].get(k,{}).get('top'); o=res['opus'].get(k,{}).get('top')
        if s!=g or o!=g: print(f"  {k} {inp[k]['artist'][:28]} - {inp[k]['title'][:26]} | filed: {gname[g][:30]} | sonnet: {gname.get(s,s)[:30]}{' ok' if s==g else ''} | opus: {gname.get(o,o)[:30]}{' ok' if o==g else ''}")
print('\n== judge: 8 lists, 4 with planted songs ==')
truth=ld(E+'judge_truth.json'); nm=lambda s: re.sub(r'[^a-z0-9぀-ヿ一-鿿]+','',unicodedata.normalize('NFKD',s).lower())
for m in ('sonnet','opus'):
    f=E+f'judge_{m}.json'
    if not os.path.exists(f): print(m,'missing'); continue
    o=ld(f); line=[]; hit=tot=fa=clean=0; gs=[]; cs=[]
    for cid,t in truth.items():
        r=o.get(cid) or {}; seeds=r.get('seeds') or []; intr={nm(x) for x in t['intruders']}
        flagged=lambda s: s.get('knew')=='no' or s.get('anachronism') is True or s.get('origin')=='foreign' or s.get('when')=='later'
        h=sum(1 for s in seeds if nm(s.get('song','')) in intr and flagged(s)); seen=sum(1 for s in seeds if nm(s.get('song','')) in intr)
        f2=sum(1 for s in seeds if nm(s.get('song','')) not in intr and flagged(s)); c=sum(1 for s in seeds if nm(s.get('song','')) not in intr)
        hit+=h; tot+=len(intr); fa+=f2; clean+=c; (cs if intr else gs).append(r.get('score',0))
        line.append(f"{cid}({t['kind'][:3]}) score {r.get('score')} planted caught {h}/{len(intr)}{'' if seen==len(intr) else ' [matched '+str(seen)+']'} others flagged {f2}/{c}")
    print(m+':'); [print('   '+l) for l in line]
    print(f'   mean score: untouched lists {sum(gs)/max(1,len(gs)):.1f}, lists with planted songs {sum(cs)/max(1,len(cs)):.1f}; planted songs caught {hit}/{tot}; real songs flagged {fa}/{clean}')
