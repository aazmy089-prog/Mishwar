"""Shops and places by where they stand, for the 3D road view: places/geo/<x>_<y>.tsv, one file per 0.03 degree square.
Row: name, x, y (as in idx), kind. Left out: weak entries, and heaps of places pinned on one spot (a town centre pin says
nothing about the street). Usage: python3 places/build_geo.py   (after build_places.py; reads places/idx)"""
import json,glob,re,os,shutil,collections
H=os.path.dirname(os.path.abspath(__file__));cats=json.load(open(H+'/manifest.json'))['cats']
K=[('x',r'church|cathedral|convent|monaster'),('m',r'mosque|worship|religio'),('f',r'gas_station|fueling'),('p',r'pharm'),('h',r'hospital|emergency'),('d',r'clinic|doctor|dental|medical|health|lab|physician|diagnos|optic'),('b',r'^(bank_or|atm)'),('c',r'cafe|coffee|tea|juice'),('r',r'restaurant|food|bakery|dessert|pizza|burger|butcher|grocery|supermarket|market|convenience'),('w',r'cloth|fashion|shoe|jewel|apparel|textile'),('e',r'electron|mobile|computer|phone'),('s',r'school|universit|college|education|kindergarten|learning'),('a',r'auto|car_|vehicle|tire|motor')]
def kind(c,n):
    if re.search(r'^(مسجد|جامع |زاوية)|mosque',n.lower()):return 'm'
    if re.search(r'^(صيدلي)',n):return 'p'
    if re.search(r'كنيس|كاتدرائي|مطراني|church|cathedral',n.lower()):return 'x'
    for k,r in K:
        if re.search(r,c):
            if k=='m' or k=='s' and re.search('موزع|توكيل|مكتبة|معرض',n) or k=='c' and re.search(r'بيوتي|beauty|كوافير|salon',n.lower()):return 'o'
            return k
    return 'o'
def clean(n):
    n=re.sub(r'الصفح[ةه] الرسمي[ةه]\s*(ل(?=\S))?','',n);n=re.sub(r'[\u200e\u200f™®©|_*]+',' ',n);n=re.sub(r'[\U0001F000-\U0001FFFF\u2600-\u27BF]','',n)
    P=[p.strip(' .-–،,()') for p in re.split(r'\s+[-–—:]\s*|\s*[-–—:]\s+|[()/،,]',n)];P=[p for p in P if len(p)>2]
    A=[p for p in P if re.search('[\u0621-\u064a]{2}',p)];n=(A or P or [''])[0]
    if re.search('[\u0621-\u064a]{2}',n):n=re.sub(r'\s*[A-Za-z][A-Za-z .&\']*$|^[A-Za-z .&\']+\s+','',n).strip() or n
    w=n.split();o=''
    for q in w:
        if len(o)+len(q)+1>24:break
        o=(o+' '+q).strip()
    return o or n[:24]
P={}
for f in glob.glob(H+'/idx/*.tsv'):
    for l in open(f,encoding='utf-8'):
        a=l.rstrip('\n').split('\t')
        if len(a)>5:P[int(a[0])]=a
S=collections.Counter((round(int(a[2])/10),round(int(a[3])/10)) for a in P.values())
O=collections.defaultdict(list);seen=set();n=0
for a in sorted(P.values(),key=lambda a:-int(a[5] or 0)):
    x,y=int(a[2]),int(a[3]);c=cats[int(a[4])] if a[4] else '';k=kind(c,a[1])
    if int(a[5] or 0)<(4 if k in 'mfphb' else 5) or S[(round(x/10),round(y/10))]>12 or not c and k=='o':continue
    t=clean(a[1]);u=(t,round(x/40),round(y/40))
    if len(t)<3 or u in seen:continue
    seen.add(u);n+=1;O[f'{int((24+x/1e5)/.03)}_{int((21+y/1e5)/.03)}'].append(f'{t}\t{x}\t{y}\t{k}')
shutil.rmtree(H+'/geo',ignore_errors=True);os.makedirs(H+'/geo')
for k,v in O.items():open(f'{H}/geo/{k}.tsv','w',encoding='utf-8').write('\n'.join(v))
print(n,len(O),max(len(v) for v in O.values()),collections.Counter(l[-1] for v in O.values() for l in v))
