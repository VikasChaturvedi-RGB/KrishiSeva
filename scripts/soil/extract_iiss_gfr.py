# Extracts Annexure 1 of the ICAR-IISS 2026 district GFR PDF from its text dump (one PDF line per line).
# python3 -I scripts/soil/extract_iiss_gfr.py gfr.txt out.json  — then wrap as scripts/soil/iiss-gfr-2026.json. Checked: 739 districts, every N+P+K = total.
import re, json, sys
L0=[l.strip() for l in open(sys.argv[1],encoding='utf-8').read().split('\n')]
L=[]
for l in L0:
    if re.fullmatch(r'[\d.]+(\s+[\d.]+)+',l): L+=l.split()
    else: L.append(l)
start=next(i for i,l in enumerate(L) if l.startswith('Annexure 1: District'))
end=next(i for i,l in enumerate(L) if l.startswith('Annexure 2: Comparison'))
L=[l for l in L[start:end] if l and not l.startswith('=== PAGE')]
CROPS={'Rice':'rice','Kharif Rice':'rice','Rice-Rabi':'rice_rabi','Wheat':'wheat','Sugarcane':'sugarcane','Kharif Maize':'maize_kharif','Rabi Maize':'maize_rabi'}
num=re.compile(r'^(\d+(\.\d+)?|-|NA|–)$')
out={}; earlier={}; state=None; crops=[]; expect=1; i=0; issues=[]
while i<len(L):
    l=L[i]
    m=re.match(r'^State:\s*(.+)$',l)
    if m: state=m.group(1).strip(); crops=[]; expect=1; i+=1; continue
    if l in CROPS and i+1<len(L) and L[i+1].startswith('(Earlier'):
        c=CROPS[l]
        ear=L[i+1]; k=i+2
        while ')' not in ear and k<len(L): ear+=' '+L[k]; k+=1
        if c not in crops: crops.append(c); earlier.setdefault(state,{})[c]=[float(x) for x in re.findall(r'\d+(?:\.\d+)?',ear)][:3]
        i=k; continue
    if l==str(expect) and state and crops:
        j=i+1; name=[]
        while j<len(L) and not num.match(L[j]) and len(name)<4: name.append(L[j]); j+=1
        need=3*len(crops)+4; vals=L[j:j+need]
        nxt=L[j+need] if j+need<len(L) else ''
        if not name or len(vals)<need or not all(num.match(v) for v in vals) or (num.match(nxt) and nxt!=str(expect+1)):
            issues.append((state,expect,' '.join(name),vals)); i+=1; continue
        f=lambda v: None if v in ('-','NA','–') else float(v)
        d={'district':re.sub(r'\*+','',' '.join(name)).strip(),'gfr':{c:[f(v) for v in vals[3*k:3*k+3]] for k,c in enumerate(crops)}}
        u=[f(v) for v in vals[3*len(crops):]]
        d['use']=None if None in u else {'total':u[0],'n':u[1],'p':u[2],'k':u[3]}
        if d['use'] and abs(u[0]-(u[1]+u[2]+u[3]))>0.6: issues.append(('SUM',state,d['district'],u))
        out.setdefault(state,[]).append(d)
        expect+=1; i=j+need; continue
    i+=1
print('states',len(out),'districts',sum(map(len,out.values())),'issues',len(issues))
for s in issues[:10]: print('ISSUE',s)
json.dump({'states':out,'earlier':earlier},open(sys.argv[2],'w'),ensure_ascii=False)
