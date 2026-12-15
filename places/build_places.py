"""Builds the Egypt places search index from Overture Maps Places (CDLA-Permissive-2.0).
Output (served by GitHub Pages, gzip on the wire):
  places/idx/<key>.tsv   name-token shards: id \t name \t (lng-24)*1e5 \t (lat-21)*1e5 \t cat \t conf(0-9) \t alt name in the other script \t locality
  places/d/<n>.tsv       details by id (line id%CH of file id//CH): address \t locality \t phone \t website \t social
  places/manifest.json   release, counts, cats, shard keys with sizes
Usage: python3 build_places.py [release]   (needs pyarrow; reads s3://overturemaps-us-west-2 anonymously)"""
import sys, os, re, json, shutil, unicodedata
import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)))
CH=400; SPLIT=120_000; TOP=1200; GENERIC=1500  # tokens in more places than this are filters only, not shard keys
s3=fs.S3FileSystem(anonymous=True, region='us-west-2')
def latest():
    rel=[i.path.split('/')[-1] for i in s3.get_file_info(fs.FileSelector('overturemaps-us-west-2/release/')) if i.type==fs.FileType.Directory]
    return sorted(rel)[-1]
REL=sys.argv[1] if len(sys.argv)>1 else latest()
src=sys.argv[2] if len(sys.argv)>2 else None
cols=['id','names','basic_category','confidence','bbox','addresses','phones','websites','socials','operating_status']
if src: d=ds.dataset(src, format='parquet')
else: d=ds.dataset(f'overturemaps-us-west-2/release/{REL}/theme=places/type=place/', filesystem=s3, format='parquet')
f=(pc.field('bbox','xmin')>=24.6)&(pc.field('bbox','xmin')<=37.1)&(pc.field('bbox','ymin')>=21.9)&(pc.field('bbox','ymin')<=31.8)
rows=d.to_table(filter=f, columns=cols).to_pylist()

# must match normQ()/normTok() in index.html
AR_DIG=str.maketrans('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789')
def norm(t):
    t=(t or '').translate(AR_DIG).lower()
    t=re.sub('[ً-ْٰـ]','',t)
    t=re.sub('[أإآٱ]','ا',t).replace('ى','ي').replace('ة','ه').replace('ؤ','و').replace('ئ','ي')
    t=''.join(ch if (ch.isalnum()) else ' ' for ch in t)
    return re.sub(r'\s+',' ',t).strip()
STOP=set('ال و في من على مع the of and for el al de la co ltd company llc inc'.split())
def toks(n):
    out=[]
    for w in norm(n).split():
        if w.startswith('ال') and len(w)>=4: w=w[2:]
        elif (w.startswith('بال') or w.startswith('وال') or w.startswith('لل')) and len(w)>=5: w=w[3:] if not w.startswith('لل') else w[2:]
        if len(w)>=2 and w not in STOP: out.append(w)
    return out
def clean(s): return re.sub(r'[\t\r\n]+',' ',s or '').strip()

P=[]
for r in rows:
    a=(r['addresses'] or [None])[0] or {}
    if a.get('country')!='EG': continue
    if r.get('operating_status') in ('permanently_closed',): continue
    nm=(r['names'] or {}).get('primary'); conf=r['confidence'] or 0
    if not nm or conf<0.1: continue
    alts=[nm]+[v for v in ((r['names'] or {}).get('common') or {}).values()] if isinstance((r['names'] or {}).get('common'),dict) else [nm]
    if not isinstance((r['names'] or {}).get('common'),dict):
        alts=[nm]+[v for k,v in ((r['names'] or {}).get('common') or [])]
    b=r['bbox']; P.append(dict(name=clean(nm), alts=list(dict.fromkeys(clean(x) for x in alts if x)), lng=b['xmin'], lat=b['ymin'], cat=r['basic_category'] or '',
        conf=conf, addr=clean(a.get('freeform')), loc=clean(a.get('locality')), ph=(r['phones'] or [''])[0], web=(r['websites'] or [''])[0], soc=(r['socials'] or [''])[0]))
# geographic order so nearby places share detail chunks
P.sort(key=lambda p:(round(p['lat']*20), round(p['lng']*20), -p['conf']))
cats=sorted({p['cat'] for p in P}); ci={c:i for i,c in enumerate(cats)}
for sub in ('idx','d'): shutil.rmtree(os.path.join(OUT,sub), ignore_errors=True); os.makedirs(os.path.join(OUT,sub))
for k in range(0,len(P),CH):
    with open(os.path.join(OUT,'d',f'{k//CH}.tsv'),'w',encoding='utf-8') as fo:
        for p in P[k:k+CH]: fo.write('\t'.join([p['addr'],p['loc'],p['ph'],p['web'],p['soc']])+'\n')
key=lambda w,n: '-'.join(format(ord(c),'x') for c in w[:n])
isar=lambda t: bool(re.search('[؀-ۿ]',t))
from collections import Counter
TK=[]
for p in P:
    alt=next((x for x in p['alts'][1:] if isar(x)!=isar(p['name'])), '')
    p['alt']=alt; TK.append(list(dict.fromkeys(toks(p['name'])+toks(alt))))
df=Counter(w for tk in TK for w in tk)
generic=sorted([w for w,c in df.items() if c>GENERIC], key=lambda w:-df[w])
gen=set(generic)
lines={}
for i,p in enumerate(P):
    tk=TK[i]
    line='\t'.join([str(i),p['name'],str(round((p['lng']-24)*1e5)),str(round((p['lat']-21)*1e5)),str(ci[p['cat']]),str(min(9,int(p['conf']*10))),p['alt'],p['loc']])+'\n'
    keys=[w for w in tk if w not in gen] or tk[:1]
    for k2 in {key(w,2) for w in keys}: lines.setdefault(k2,[]).append((p['conf'],line,keys))
shards={}
def write(k,ls):
    s=''.join(l for _,l,_ in ls); open(os.path.join(OUT,'idx',k+'.tsv'),'w',encoding='utf-8').write(s); shards[k]=len(s.encode())
for k2,ls in lines.items():
    size=sum(len(l.encode()) for _,l,_ in ls)
    if size<=SPLIT: write(k2,ls); continue
    sub={}
    for c,l,tk in ls:
        for k3 in {key(w,3) for w in tk if key(w,2)==k2 and len(w)>=3}: sub.setdefault(k3,[]).append((c,l,tk))
    for k3,l3 in sub.items(): write(k3,l3)
    write(k2+'_top', sorted(ls,key=lambda x:-x[0])[:TOP])
json.dump({'release':REL,'generic':generic,'count':len(P),'chunk':CH,'cats':cats,'shards':shards,'license':'Overture Maps Places, CDLA-Permissive-2.0'},open(os.path.join(OUT,'manifest.json'),'w'),ensure_ascii=False,separators=(',',':'))
print(REL,len(P),'places',len(shards),'shards',sum(shards.values())//1024,'KB idx')
