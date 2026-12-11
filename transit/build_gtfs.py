# بيحوّل بيانات مواصلات القاهرة (GTFS من Transport for Cairo) لملف صغير يشتغل جوه التطبيق: transit/pt.json
# الترخيص: CC-BY-NC-SA (استخدام غير تجاري، مع ذكر المصدر)
import csv, io, json, os, sys, zipfile, time, math
from collections import defaultdict, Counter
z = zipfile.ZipFile(sys.argv[1])
def rd(n):
    if n not in z.namelist(): return []
    return list(csv.DictReader(io.TextIOWrapper(z.open(n), encoding='utf-8-sig')))
print('files', z.namelist())
TR = defaultdict(dict); trc = Counter()
for t in rd('translations.txt'):
    trc[(t.get('table_name'), t.get('field_name'), t.get('language'))] += 1
    if not (t.get('language') or '').lower().startswith('ar'): continue
    key = t.get('record_id') or t.get('field_value') or ''
    TR[(t.get('table_name'), t.get('field_name'))][key] = t.get('translation', '')
print('translations', trc.most_common(12))
def tr(table, field, rec_id, val):
    d = TR.get((table, field), {})
    return d.get(rec_id) or d.get(val) or val
ag = {a.get('agency_id', ''): a.get('agency_name', '') for a in rd('agency.txt')}
print('agencies', ag)
routes = {r['route_id']: r for r in rd('routes.txt')}
print('route types', Counter(r.get('route_type') for r in routes.values()))
trips = rd('trips.txt'); print('trips', len(trips))
freq = defaultdict(list)
for f in rd('frequencies.txt'): freq[f['trip_id']].append(int(f['headway_secs'] or 0))
stops = {s['stop_id']: s for s in rd('stops.txt')}; print('stops', len(stops))
st = defaultdict(list)
for r in rd('stop_times.txt'): st[r['trip_id']].append(r)
def tsec(x):
    try: h, m, s = x.split(':'); return int(h) * 3600 + int(m) * 60 + int(s)
    except Exception: return None
# أطول رحلة لكل خط وكل اتجاه
best = {}
for t in trips:
    seq = sorted(st.get(t['trip_id'], []), key=lambda r: int(r['stop_sequence']))
    if len(seq) < 2: continue
    k = (t['route_id'], t.get('direction_id', '0'))
    if k not in best or len(seq) > len(best[k][1]): best[k] = (t, seq)
sidx, S = {}, []
def si(sid):
    if sid not in sidx:
        s = stops[sid]; sidx[sid] = len(S); S.append([round(float(s['stop_lon']), 5), round(float(s['stop_lat']), 5), tr('stops', 'stop_name', sid, s.get('stop_name', ''))])
    return sidx[sid]
def dist(a, b):
    R = 6371000; t = math.pi / 180
    x = math.sin((b[1]-a[1])*t/2)**2 + math.cos(a[1]*t)*math.cos(b[1]*t)*math.sin((b[0]-a[0])*t/2)**2
    return 2 * R * math.asin(math.sqrt(x))
R = []
for (rid, d), (t, seq) in best.items():
    r = routes[rid]; ids = [si(x['stop_id']) for x in seq if x['stop_id'] in stops]
    if len(ids) < 2: continue
    tt = [tsec(x['arrival_time'] or x['departure_time']) for x in seq]
    if None in tt or tt[-1] <= tt[0]:
        acc = [0]
        for i in range(1, len(ids)): acc.append(acc[-1] + dist(S[ids[i-1]], S[ids[i]]) / 4.2)  # ~15 كم/س
        tt = acc
    else: tt = [v - tt[0] for v in tt]
    hw = sorted(freq.get(t['trip_id'], [])); hw = hw[len(hw)//2] if hw else 0
    R.append({'n': tr('routes', 'route_short_name', rid, r.get('route_short_name', '')), 'l': tr('routes', 'route_long_name', rid, r.get('route_long_name', '')), 'id': rid, 'a': ag.get(r.get('agency_id', ''), r.get('agency_id', '')),
              't': int(r.get('route_type') or 3), 'h': tr('trips', 'trip_headsign', t['trip_id'], t.get('trip_headsign', '')), 'hw': hw, 's': ids, 'tt': [int(v) for v in tt]})
out = {'source': 'Transport for Cairo (CC BY-NC-SA)', 'built': time.strftime('%Y-%m-%d'), 'agencies': sorted(set(r['a'] for r in R)), 'stops': S, 'routes': R}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pt.json')
json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('routes out', len(R), 'stops out', len(S), 'size', os.path.getsize(p))
print('by agency', Counter(r['a'] for r in R)); print('hw', Counter(r['hw'] for r in R).most_common(8))
for r in R[:6]: print(r['n'], '|', r['l'], '|', r['a'], '|', r['h'], len(r['s']), r['tt'][-1])
print('stop names sample', [s[2] for s in S[:12]])
