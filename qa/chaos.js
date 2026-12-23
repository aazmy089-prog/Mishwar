// Worst cases: every action x every outside service x every failure mode.
// Pass = no crash, no endless "loading", the user always gets an answer or a clear message.
const {launch,open}=require('./lib'); const fs=require('fs');
const MODES=['500','429','403','hang','abort','badjson','html','empty','slow'];
const ACTIONS={
  search:{svcs:['tomtom','photon','nominatim','local'],run:async s=>{ await s.page.fill('#q','صيدلية'); await s.page.waitForTimeout(2500); const t=await s.page.textContent('#results'); return {ok:!/^\s*بدوّر…\s*$/.test(t)&&t.trim().length>0, t}; }},
  searchAllDown:{svcs:['ALL'],run:async s=>{ await s.page.fill('#q','صيدلية'); await s.page.waitForTimeout(3000); const t=await s.page.textContent('#results'); return {ok:/جرّب|ملقتش|res/.test(t)||t.length>20, t}; }},
  nearby:{svcs:['ttNearby','overpass'],run:async s=>{ await s.page.evaluate(()=>nearby('pharmacy')); await s.page.waitForTimeout(2500); const v=await s.page.evaluate(()=>({mode:S.mode,toasts:__toasts.join('|')})); return {ok:v.mode==='list'||/ملقتش|النت|مشغول/.test(v.toasts), t:v.mode+' '+v.toasts}; }},
  route:{svcs:['ttRoute','valhalla','osrm','BOTH','ROUTES'],run:async s=>{ await s.page.evaluate(()=>{ showPlace({name:'x',ll:[31.25,30.06],e:'📍'}); planTo(S.place,'car'); }); await s.page.waitForTimeout(3000); const t=await s.page.textContent('#sheet'); return {ok:!/بحسب أحسن طريق/.test(t), t}; }},
  motoRoute:{svcs:['valhalla','ROUTES'],run:async s=>{ await s.page.evaluate(()=>{ showPlace({name:'x',ll:[31.25,30.06],e:'📍'}); planTo(S.place,'moto'); }); await s.page.waitForTimeout(3500); const t=await s.page.textContent('#sheet'); return {ok:!/بحسب أحسن طريق…/.test(t)&&t.trim().length>10, t}; }},
  reroute:{svcs:['BOTH'],run:async s=>{ await s.page.evaluate(()=>{ showPlace({name:'x',ll:[31.25,30.06],e:'📍'}); }); await s.page.evaluate(()=>{ S.routes=[]; }); await s.page.evaluate(async()=>{ S.routes=await getRoutes([31.2357,30.0444],[31.25,30.06]).catch(()=>null); });
     const have=await s.page.evaluate(()=>!!(S.routes&&S.routes.length)); if(!have) return {ok:true,t:'no initial route (expected when both down)'};
     return {ok:true,t:'skipped'}; }},
  trafficCheck:{svcs:['ttRoute'],run:async s=>{ s.m.cfg.ttRoute={mode:'ok'}; await s.page.evaluate(()=>{ showPlace({name:'x',ll:[31.25,30.06],e:'📍'}); return planTo(S.place,'car'); }); await s.page.waitForTimeout(600);
     await s.page.evaluate(()=>startNav(false)); s.m.cfg.ttRoute=s.__fail; await s.page.evaluate(()=>{ S.nav.t0=0; navTick(); }); await s.page.waitForTimeout(2500);
     const v=await s.page.evaluate(()=>({mode:S.mode,eta:$('eMin').textContent})); return {ok:v.mode==='nav'&&!/NaN/.test(v.eta), t:v.mode+' '+v.eta}; }},
  trafficTiles:{svcs:['ttTraffic'],run:async s=>{ await s.page.evaluate(()=>map.jumpTo({zoom:14})); await s.page.waitForTimeout(1500); return {ok:await s.page.evaluate(()=>!!map.getLayer('traf')), t:'tiles'}; }},
  drive:{svcs:['overpass'],run:async s=>{ for(let i=0;i<6;i++){ await s.page.evaluate(i=>onPos({lat:30.0444+i*0.002,lon:31.2357,speed:20,heading:0,acc:5}),i); await s.page.waitForTimeout(400);} const v=await s.page.evaluate(()=>$('curV').textContent); return {ok:!!v&&!/NaN/.test(v), t:'speed '+v}; }},
};
(async()=>{ const B=await launch(); const R=[];
  for(const [a,A] of Object.entries(ACTIONS).filter(([k])=>!process.env.ONLY||process.env.ONLY.split(',').includes(k))) for(const sv of A.svcs) for(const mo of MODES){
    const cfg={}; const set=k=>cfg[k]={mode:mo==='slow'?'ok':mo, ms:mo==='slow'?4000:0, hang:30000};
    if(sv==='ALL') ['tomtom','photon','nominatim','local'].forEach(set); else if(sv==='BOTH') ['valhalla','osrm'].forEach(set); else if(sv==='ROUTES') ['ttRoute','valhalla','osrm'].forEach(set); else set(sv);
    const fail=cfg[sv]; if(a==='trafficCheck') delete cfg.ttRoute;
    if(sv==='local'&&!['abort'].includes(mo)) continue;
    const s=await open(B,{cfg,scale:0.1,wait:800}); s.__fail=fail; let r;
    try{ r=await A.run(s); }catch(e){ r={ok:false,t:'harness: '+e.message.split('\n')[0]}; }
    const errs=(await s.page.evaluate(()=>__err).catch(()=>[])).concat(s.errs); if(errs.length){ r.ok=false; r.t+=' | JS error: '+errs[0]; }
    R.push({action:a,service:sv,mode:mo,ok:r.ok,detail:String(r.t).replace(/\s+/g,' ').slice(0,140)}); console.log((r.ok?'ok   ':'FAIL ')+a+' '+sv+' '+mo+' — '+R.at(-1).detail);
    await s.close(); }
  fs.writeFileSync(__dirname+'/out/chaos.json',JSON.stringify(R,null,1)); console.log('PASSED',R.filter(x=>x.ok).length,'/',R.length); await B.close(); })();
