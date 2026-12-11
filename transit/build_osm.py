# بيقرا خريطة مصر من OpenStreetMap (ملف Geofabrik) ويطلع منها خطوط المترو والأتوبيس والميكروباص بمحطاتها
import json, os, sys, time, xml.etree.ElementTree as ET
from collections import Counter
src = sys.argv[1]
BB = (29.75, 30.85, 30.4, 31.9)  # القاهرة الكبرى: lat1, lon1, lat2, lon2
nodes, rels = {}, []
for ev, el in ET.iterparse(src, events=('end',)):
    if el.tag == 'node':
        tg = {t.get('k'): t.get('v') for t in el.findall('tag')}
        nodes[int(el.get('id'))] = (float(el.get('lon')), float(el.get('lat')), tg); el.clear()
    elif el.tag == 'relation':
        tg = {t.get('k'): t.get('v') for t in el.findall('tag')}
        mem = [(m.get('type'), int(m.get('ref')), m.get('role') or '') for m in el.findall('member')]
        rels.append((tg, mem)); el.clear()
    elif el.tag == 'way': el.clear()
def inbb(p): return BB[0] <= p[1] <= BB[2] and BB[1] <= p[0] <= BB[3]
def stops(mem, metro):
    st = []
    for typ, ref, role in mem:
        if typ != 'node' or ref not in nodes: continue
        lon, lat, nt = nodes[ref]
        ok = role.startswith('stop') or role.startswith('platform') or (role == '' and (nt.get('highway') == 'bus_stop' or 'public_transport' in nt))
        if not ok: continue
        if metro and not role.startswith('stop') and any(r.startswith('stop') for _, _, r in mem): continue
        nm = nt.get('name:ar') or nt.get('name') or ''
        p = [round(lon, 5), round(lat, 5)]
        if st and (st[-1]['ll'] == p or (nm and st[-1]['ar'] == nm)): continue
        st.append({'ar': nm, 'en': nt.get('name:en', ''), 'll': p})
    return st
dbg = Counter()
for tg, mem in rels:
    k = tg.get('route'); dbg[k] += 1
    if k in ('bus','minibus','share_taxi'):
        roles = Counter((t, r) for t, _, r in mem); dbg['roles:' + str(roles.most_common(4))] += 1
print('relations', dbg.most_common(25))
metro, bus, seen = [], [], set()
for tg, mem in rels:
    kind = tg.get('route')
    if kind not in ('subway', 'light_rail', 'monorail', 'bus', 'minibus', 'share_taxi', 'trolleybus'): continue
    is_m = kind in ('subway', 'light_rail', 'monorail')
    st = stops(mem, is_m)
    if len(st) < (3 if is_m else 2) or not any(inbb(s['ll']) for s in st): continue
    key = (kind, tg.get('ref', ''), tuple(sorted(s['ar'] + str(s['ll']) for s in st)))
    if key in seen: continue
    seen.add(key)
    row = {'ref': tg.get('ref', ''), 'kind': kind, 'name': tg.get('name:ar') or tg.get('name', ''), 'name_en': tg.get('name:en', ''),
           'from': tg.get('from', ''), 'to': tg.get('to', ''), 'colour': tg.get('colour', ''),
           'operator': tg.get('operator:ar') or tg.get('operator', ''), 'network': tg.get('network', ''), 'stations': st}
    (metro if is_m else bus).append(row)
D = os.path.dirname(os.path.abspath(__file__)); built = time.strftime('%Y-%m-%d')
for name, rows in (('metro.json', metro), ('bus.json', bus)):
    if not rows: print('no rows for', name); continue
    json.dump({'source': 'OpenStreetMap contributors (ODbL)', 'built': built, 'lines': rows}, open(os.path.join(D, name), 'w', encoding='utf-8'), ensure_ascii=False)
print('metro lines', len(metro)); print('bus lines', len(bus), Counter(l['kind'] for l in bus))
print('operators', Counter(l['operator'] or l['network'] or '-' for l in bus).most_common(15))
print('bus stops', sum(len(l['stations']) for l in bus), 'named', sum(1 for l in bus for s in l['stations'] if s['ar']), 'with ref', sum(1 for l in bus if l['ref']))
