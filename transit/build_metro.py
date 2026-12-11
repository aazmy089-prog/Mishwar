# بيجيب خطوط مترو القاهرة ومحطاتها من OpenStreetMap ويحفظها في transit/metro.json
import json, urllib.request, urllib.parse, os, time
Q = '[out:json][timeout:180];rel["route"~"^(subway|light_rail|monorail)$"](29.8,31.0,30.35,31.85);out body;node(r);out body;'
URLS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
data = None
for t in range(9):
    u = URLS[t % len(URLS)]
    try:
        req = urllib.request.Request(u, data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'mishwar-transit-builder'})
        data = json.load(urllib.request.urlopen(req, timeout=200)); break
    except Exception as e:
        print('retry', u, e); time.sleep(20 + t * 10)
if not data: raise SystemExit('overpass failed')
nodes = {e['id']: e for e in data['elements'] if e['type'] == 'node'}
rels = [e for e in data['elements'] if e['type'] == 'relation']
lines, seen = [], set()
for r in rels:
    t = r.get('tags', {})
    def pick(prefix):
        out = []
        for m in r.get('members', []):
            if m['type'] == 'node' and m['role'].startswith(prefix) and m['ref'] in nodes:
                n = nodes[m['ref']]; nt = n.get('tags', {})
                nm = nt.get('name:ar') or nt.get('name') or ''
                if not nm: continue
                if out and out[-1]['ar'] == nm: continue
                out.append({'ar': nm, 'en': nt.get('name:en', ''), 'll': [round(n['lon'], 6), round(n['lat'], 6)]})
        return out
    st = pick('stop') or pick('platform')
    if len(st) < 3: continue
    key = (t.get('ref', ''), tuple(sorted(s['ar'] for s in st)))
    if key in seen: continue
    seen.add(key)
    lines.append({'ref': t.get('ref', ''), 'kind': t.get('route'), 'name': t.get('name:ar') or t.get('name', ''), 'name_en': t.get('name:en', ''),
                  'colour': t.get('colour', ''), 'stations': st})
lines.sort(key=lambda l: (l['kind'], l['ref']))
os.makedirs(os.path.dirname(os.path.abspath(__file__)), exist_ok=True)
json.dump({'source': 'OpenStreetMap contributors (ODbL)', 'built': time.strftime('%Y-%m-%d'), 'lines': lines},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'metro.json'), 'w', encoding='utf-8'), ensure_ascii=False)
for l in lines: print(l['kind'], l['ref'], l['name'], len(l['stations']), l['stations'][0]['ar'], '->', l['stations'][-1]['ar'])
