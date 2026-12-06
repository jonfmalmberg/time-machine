import json,sys,collections
lo,hi=int(sys.argv[1]),int(sys.argv[2]); pre=sys.argv[3] if len(sys.argv)>3 else 'first'; inp='in' if pre=='first' else 'in2'
c=collections.Counter();cc=collections.Counter()
for b in range(lo,hi+1):
    I=json.load(open(f'batches/{inp}.{b}.json'))['pairs']; O=json.load(open(f'batches/{pre}.{b}.json'))
    assert [(x['genre'],x['place']) for x in I]==[(x['genre'],x['place']) for x in O],b
    for x in O:
        assert x['made'] in('yes','no','unsure') and x['confidence'] in ('high','medium','low'),(b,x)
        c[x['made']]+=1;cc[(x['made'],x['confidence'])]+=1
print(sum(c.values()),dict(c),dict(cc))
