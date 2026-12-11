# بيعمل ملفات الصوت من phrases.js بصوت "سلمى" المصري
import asyncio, json, hashlib, os, sys
import edge_tts
VOICE = 'ar-EG-SalmaNeural'
D = os.path.dirname(os.path.abspath(__file__))
phr = json.load(open(sys.argv[1], encoding='utf-8'))
idx = {}
async def one(sem, p):
    f = hashlib.sha1((VOICE + '|' + p['say']).encode()).hexdigest()[:12] + '.mp3'
    idx[p['key']] = f
    path = os.path.join(D, f)
    if os.path.exists(path) and os.path.getsize(path) > 500: return
    async with sem:
        for t in range(4):
            try:
                await edge_tts.Communicate(p['say'], VOICE, rate='-5%').save(path); return
            except Exception as e:
                print('retry', p['key'], e); await asyncio.sleep(2 + t * 3)
        raise SystemExit('failed ' + p['key'])
async def main():
    sem = asyncio.Semaphore(6)
    await asyncio.gather(*(one(sem, p) for p in phr))
    keep = set(idx.values())
    for f in os.listdir(D):
        if f.endswith('.mp3') and f not in keep: os.remove(os.path.join(D, f))
    json.dump(idx, open(os.path.join(D, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
    print('clips', len(idx))
asyncio.run(main())
