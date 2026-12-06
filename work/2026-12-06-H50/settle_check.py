import json,sys,collections
c=collections.Counter()
for n in range(int(sys.argv[1]),int(sys.argv[2])+1):
  I=json.load(open(f'batches/settle_in.{n}.json'))['items'];O=json.load(open(f'batches/settle_out.{n}.json'))
  assert [(i['genre'],i['place']) for i in I]==[(o['genre'],o['place']) for o in O],n
  for i,o in zip(I,O):
    assert o['made'] in ('yes','no','unsure') and o['confidence'] in ('high','medium','low'),(n,o)
    c[(i['first']['made'],o['made'])]+=1
    if len(sys.argv)>3 and i['first']['made']!=o['made']: print(f"{i['genre_name'][:22]}|{i['place_name'][:12]}|{i['first']['made'][0]}->{o['made']}/{o['confidence'][0]}|{o['reason'][:100]}")
print(dict(c))
