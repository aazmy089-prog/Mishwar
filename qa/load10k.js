// 10,000 users at once: count the outside requests ONE real user makes per action (in a real browser),
// multiply by N users, compare with each service's published free limit.
const {launch,open}=require('./lib'); const fs=require('fs');
const N=+(process.argv[2]||10000);
// published limits (check again before trusting): perSec = burst the service tolerates, perDay = daily budget
const LIMITS={
  tomtom:{perSec:5,perDay:2500/30,src:'docs.tomtom.com/pricing (Search API 2.5K/month) + default QPS 5'},
  ttNearby:{perSec:5,perDay:2500/30,src:'same TomTom Search quota'},
  nominatim:{perSec:1,perDay:86400,src:'operations.osmfoundation.org/policies/nominatim: max 1 req/s for the whole app, no autocomplete'},
  photon:{perSec:null,perDay:null,src:'komoot: "reasonable" use only, heavy use banned'},
  overpass:{perSec:null,perDay:10000,src:'overpass-api.de: ~10,000 queries/day'},
  ttRoute:{perSec:5,perDay:20000/30,src:'docs.tomtom.com/pricing: Routing API 20K free/month (no card) + default QPS 5'},
  ttTraffic:{perSec:null,perDay:200000/30,src:'docs.tomtom.com/pricing: Traffic raster tiles 200K free/month'},
  valhalla:{perSec:1,perDay:null,src:'FOSSGIS: max 1 req/s, no heavy use'},
  osrm:{perSec:1,perDay:null,src:'OSRM demo: max 1 req/s'},
  github:{perSec:null,perDay:null,src:'GitHub Pages: 100 GB/month soft, may answer 429'},
};
const ACTIONS={
  'فتح التطبيق':async s=>{ await s.page.waitForTimeout(1500); },
  'بحث واحد (كتابة كلمة)':async s=>{ for(const ch of 'صيدلية العزبي'){ await s.page.type('#q',ch); await s.page.waitForTimeout(120);} await s.page.waitForTimeout(2500); },
  'دوسة "أقرب صيدلية"':async s=>{ await s.page.evaluate(()=>nearby('pharmacy')); await s.page.waitForTimeout(1500); },
  'طلب مسار':async s=>{ await s.page.evaluate(()=>{ showPlace({name:'x',ll:[31.25,30.06],e:'📍'}); return planTo(S.place,'car'); }); await s.page.waitForTimeout(1000); },
  'متابعة الزحمة وانت سايق (كل ٣ دقايق)':async s=>{ await s.page.evaluate(()=>{ showPlace({name:'x',ll:[31.25,30.06],e:'📍'}); return planTo(S.place,'car'); }); await s.page.waitForTimeout(600); await s.page.evaluate(()=>startNav(false)); s.__b=Object.assign({},s.m.count); await s.page.evaluate(()=>{ S.nav.t0=0; navTick(); }); await s.page.waitForTimeout(1200); },
  'سواقة ٥ كم':async s=>{ for(let i=0;i<60;i++){ await s.page.evaluate(i=>onPos({lat:30.0444+i*0.00075,lon:31.2357,speed:20,heading:0,acc:5}),i); await s.page.waitForTimeout(40);} await s.page.waitForTimeout(1500); },
};
(async()=>{ const B=await launch(); const rows=[];
  for(const [name,fn] of Object.entries(ACTIONS)){
    const s=await open(B,{wait:300,scale:name.startsWith('سواقة')?0.02:1}); const before=Object.assign({},s.m.count); await fn(s); if(s.__b) Object.assign(before,s.__b);
    const used={}; for(const [k,v] of Object.entries(s.m.count)) if(LIMITS[k]&&v-(name==='فتح التطبيق'?0:(before[k]||0))>0) used[k]=v-(name==='فتح التطبيق'?0:(before[k]||0));
    for(const [k,v] of Object.entries(used)){ const L=LIMITS[k], total=v*N;
      const verdict = L.perSec ? (total<=L.perSec?'ينفع':`يقع: ${total} طلب في نفس الثانية والحد ${L.perSec}/ث`) : L.perDay ? (total<=L.perDay?'ينفع':`يقع: ${total} طلب والحد ${Math.round(L.perDay)} في اليوم`) : 'ممنوع الاستخدام الكبير';
      rows.push({action:name,service:k,perUser:v,total,verdict,src:L.src}); }
    await s.close(); }
  console.table(rows.map(r=>({action:r.action,service:r.service,perUser:r.perUser,['x'+N]:r.total,verdict:r.verdict})));
  fs.writeFileSync(__dirname+'/out/load10k.json',JSON.stringify(rows,null,1)); await B.close(); })();
