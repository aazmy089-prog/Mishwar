# بيجيب خطوط الأتوبيس والميكروباص في القاهرة الكبرى من OpenStreetMap ويحفظها في transit/bus.json
import json, urllib.request, urllib.parse, os, time
Q = '[out:json][timeout:300];rel["route"~"^(bus|minibus|share_taxi|trolleybus)$"](29.75,30.85,30.4,31.9);out body;node(r);out body;'
URLS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
data = None
for t in range(9):
    u = URLS[t % len(URLS)]
    try:
        req = urllib.request.Request(u, data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'mishwar-transit-builder'})
        data = json.load(urllib.request.urlopen(req, timeout=320)); break
    except Exception as e:
        print('retry', u, e); time.sleep(20 + t * 10)
if not data: raise SystemExit('overpass failed')
nodes = {e['id']: e for e in data['elements'] if e['type'] == 'node'}
rels = [e for e in data['elements'] if e['type'] == 'relation']
lines, seen = [], set()
for r in rels:
    t = r.get('tags', {})
    st = []
    for m in r.get('members', []):
        if m['type'] != 'node' or m['ref'] not in nodes: continue
        if not (m['role'].startswith('stop') or m['role'].startswith('platform') or m['role'] == ''): continue
        n = nodes[m['ref']]; nt = n.get('tags', {})
        if m['role'] == '' and not (nt.get('highway') == 'bus_stop' or nt.get('public_transport')): continue
        nm = nt.get('name:ar') or nt.get('name') or ''
        p = [round(n['lon'], 5), round(n['lat'], 5)]
        if st and (st[-1]['ll'] == p or (nm and st[-1]['ar'] == nm)): continue
        st.append({'ar': nm, 'll': p})
    if len(st) < 2: continue
    key = (t.get('ref', ''), t.get('operator', ''), tuple(sorted(s['ar'] + str(s['ll']) for s in st)))
    if key in seen: continue
    seen.add(key)
    lines.append({'ref': t.get('ref', ''), 'kind': t.get('route'), 'name': t.get('name:ar') or t.get('name', ''), 'from': t.get('from', ''), 'to': t.get('to', ''),
                  'operator': t.get('operator:ar') or t.get('operator', ''), 'network': t.get('network', ''), 'stations': st})
json.dump({'source': 'OpenStreetMap contributors (ODbL)', 'built': time.strftime('%Y-%m-%d'), 'lines': lines},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bus.json'), 'w', encoding='utf-8'), ensure_ascii=False)
from collections import Counter
print('lines', len(lines), Counter(l['kind'] for l in lines), Counter(l['operator'] or l['network'] for l in lines).most_common(12))
print('stops total', sum(len(l['stations']) for l in lines), 'named', sum(1 for l in lines for s in l['stations'] if s['ar']))
