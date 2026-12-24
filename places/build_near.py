"""Nearest petrol, pharmacy, hospital, ATM, food and parking, from the places guide that ships with the app, so the
"near me" buttons work with every search server down. One small file per kind and per half-degree square.
Usage: python3 places/build_near.py   (after build_places.py; reads places/idx and places/d)"""
import json,glob,re,os,shutil,collections
H=os.path.dirname(os.path.abspath(__file__));M=json.load(open(H+'/manifest.json'));K=M['chunk'];cats=M['cats']
KIND={'fuel':(r'^(gas_station|fueling_station)$',r'بنزين|محطة وقود|محطه وقود|تموين سيارات|gas station|petrol station'),'pharmacy':(r'^pharmacy_and_drug_store$',r'^صيدلي'),
 'hospital':(r'^(hospital|emergency_.*)$',r'^مستشف'),'atm':(r'^(atm|bank_or_credit_union)$',r'^(atm|بنك مصر|البنك الاهلي)'),
 'food':(r'^(restaurant|cafe|fast_food_restaurant|food_court|food_and_drink)$',None),'parking':(r'^parking$',r'^(جراج|موقف سيارات|parking)')}
det={}
def D(i):
    n=i//K
    if n not in det:det[n]=open(f'{H}/d/{n}.tsv',encoding='utf-8').read().split('\n')
    a=(det[n][i%K] if i%K<len(det[n]) else '').split('\t');return (a+['']*3)[:3]
P={}
for f in glob.glob(H+'/idx/*.tsv'):
    for l in open(f,encoding='utf-8'):
        a=l.rstrip('\n').split('\t')
        if len(a)>5:P[int(a[0])]=a
O=collections.defaultdict(list);seen=set()
for i,a in sorted(P.items(),key=lambda r:-int(r[1][5] or 0)):
    c=cats[int(a[4])] if a[4] else ''
    for k,(rc,rn) in KIND.items():
        if not(re.search(rc,c) or rn and re.search(rn,a[1].lower())):continue
        if k=='pharmacy' and re.search('clinic|hospital|school|universit',c):continue
        if k=='fuel' and re.search('repair|part|school|restaurant',c):continue
        w=a[1].lower()+' '+a[6].lower() if len(a)>6 else a[1].lower()
        # the guide files dentists and doctors under "hospital": in an emergency only a real hospital will do
        if k=='hospital' and(not re.search(r'مستشف|hospital|طوارئ|طوارىء|emergency',w) or re.search(r'بيطري|veterin|\bvet\b|\bpet|animal|عياد|clinic|دكتور|د\.|\bdr\b|صيدلي|pharmac|معمل|مدرسة|جامعة ال|كافتيريا|دمى|doll|للاسنان|للأسنان|dental|موبايل|صيانة',w)):continue
        if k=='pharmacy' and re.search(r'dental|اسنان|أسنان|عطار|بيطري|veterin|clinic|عيادة',w):continue
        if k=='parking' and re.search(r'صيانة|automotive|service|مركز|قطع|معرض',w):continue
        x,y=24+int(a[2])/1e5,21+int(a[3])/1e5;u=(k,a[1].lower(),round(x*500),round(y*500))
        if u in seen:continue
        seen.add(u);d=D(i);O[f'{k}_{int(x*2)}_{int(y*2)}'].append('\t'.join([a[1],a[2],a[3],d[0] or d[1],d[2]]))
shutil.rmtree(H+'/near',ignore_errors=True);os.makedirs(H+'/near')
for k,v in O.items():open(f'{H}/near/{k}.tsv','w',encoding='utf-8').write('\n'.join(v))
json.dump(sorted(O),open(H+'/near/index.json','w'))
print(len(O),{k:sum(len(v) for q,v in O.items() if q.startswith(k+'_')) for k in KIND},max(os.path.getsize(f) for f in glob.glob(H+'/near/*')))
