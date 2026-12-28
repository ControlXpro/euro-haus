import sys,json
for f,pairs in json.load(sys.stdin).items():
    s=open(f,encoding='utf8').read()
    for a,b in pairs:
        if s.count(a)<1: print('MISSING',f,a[:90]); continue
        s=s.replace(a,b)
    open(f,'w',encoding='utf8',newline='\n').write(s)
