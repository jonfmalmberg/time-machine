from w import search
import sys
C=sys.argv[1:]
for c in C:
    r=search('en','%s chart number-one songs list'%c, 8)+search('en','%s record chart'%c, 6)
    print(c,'->',list(dict.fromkeys(r))[:12], flush=True)
