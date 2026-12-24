// Mock of every outside service the app talks to. Each service can be told how to behave.
const fs=require('fs'), path=require('path');
const REPO=require('path').resolve(__dirname,'..'), NM=require('path').join(__dirname,'node_modules');
function enc6(pts){ let out='',pl=0,pn=0; const e=v=>{ v=v<0?~(v<<1):v<<1; let s=''; while(v>=0x20){ s+=String.fromCharCode((0x20|(v&0x1f))+63); v>>=5;} return s+String.fromCharCode(v+63); };
  for(const [lon,lat] of pts){ const a=Math.round(lat*1e6), o=Math.round(lon*1e6); out+=e(a-pl)+e(o-pn); pl=a; pn=o; } return out; }
function routeJson(from,to,n){ // L-shaped route with real-looking OSRM steps
  const mid=[to[0],from[1]]; const seg=(a,b,k)=>Array.from({length:k+1},(_,i)=>[a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k]);
  const l1=seg(from,mid,20), l2=seg(mid,to,20).slice(1), line=l1.concat(l2);
  const d=(a,b)=>Math.hypot((a[0]-b[0])*96000,(a[1]-b[1])*111000);
  const d1=d(from,mid), d2=d(mid,to);
  const step=(type,mod,dist,name,loc,extra)=>Object.assign({distance:dist,duration:dist/12,name,maneuver:{type,modifier:mod,location:loc,bearing_after:90},intersections:[{location:loc,bearings:[0,90,180,270],entry:[true,true,true,true],out:1,lanes:type==='turn'?[{valid:false,indications:['left']},{valid:true,indications:['straight']},{valid:true,indications:['right']}]:undefined}],geometry:''},extra||{});
  const routes=[]; for(let k=0;k<(n||2);k++) routes.push({distance:d1+d2+k*400,duration:(d1+d2)/12+k*90,geometry:enc6(line),weight:1,
    legs:[{steps:[step('depart',undefined,d1,'شارع التحرير',from),step('turn','right',d2,'كوبري ٦ أكتوبر',mid),step('arrive',undefined,0,'',to)]}]});
  return {code:'Ok',routes};
}
function ttRouteJson(from,to,n,c,isRef){ // TomTom calculateRoute answer: same L-shaped road, with a jam + lanes + coded instructions
  const mid=[to[0],from[1]]; const seg=(a,b,k)=>Array.from({length:k+1},(_,i)=>[a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k]);
  const line=seg(from,mid,20).concat(seg(mid,to,20).slice(1)); const d=(a,b)=>Math.hypot((a[0]-b[0])*96000,(a[1]-b[1])*111000);
  const d1=d(from,mid), d2=d(mid,to), L=d1+d2; const delay=c.delay??300;
  const routes=[]; for(let k=0;k<(n||3);k++){ const better=isRef&&k===1&&c.better; const tt=Math.round(L/12)+delay-(better?c.better:0)+(isRef||k===0?0:k*90);
    routes.push({summary:{lengthInMeters:Math.round(L+(k&&!better?k*400:0)),travelTimeInSeconds:tt,trafficDelayInSeconds:k?0:delay,noTrafficTravelTimeInSeconds:Math.round(L/12)},
      legs:[{points:line.map(p=>({latitude:p[1],longitude:p[0]}))}],
      sections:[{startPointIndex:4,endPointIndex:12,sectionType:'TRAFFIC',simpleCategory:'JAM',magnitudeOfDelay:k?1:2,delayInSeconds:k?60:delay},
        {startPointIndex:15,endPointIndex:20,sectionType:'LANES',lanes:[{directions:['LEFT']},{directions:['STRAIGHT']},{directions:['RIGHT'],follow:'RIGHT'}]}],
      guidance:{instructions:[{routeOffsetInMeters:0,travelTimeInSeconds:0,point:{latitude:from[1],longitude:from[0]},pointIndex:0,maneuver:'DEPART',street:'شارع التحرير'},
        {routeOffsetInMeters:Math.round(d1),travelTimeInSeconds:Math.round(d1/12),point:{latitude:mid[1],longitude:mid[0]},pointIndex:20,maneuver:'TURN_RIGHT',turnAngleInDecimalDegrees:90,street:'كوبري ٦ أكتوبر'},
        {routeOffsetInMeters:Math.round(L),travelTimeInSeconds:tt,point:{latitude:to[1],longitude:to[0]},pointIndex:40,maneuver:'ARRIVE'}]}}); }
  return {formatVersion:'0.0.12',routes}; }
const STYLE={version:8,sources:{e:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},layers:[{id:'bg',type:'background',paint:{'background-color':'#eef0e8'}},{id:'lbl',type:'symbol',source:'e',layout:{'text-field':['get','name']}}]};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=','base64');
const svc=u=>{ const h=new URL(u).host+new URL(u).pathname;
  if(h.includes('api.tomtom.com')) return h.includes('/routing/')?'ttRoute':h.includes('/traffic/')?'ttTraffic':h.includes('nearbySearch')?'ttNearby':'tomtom';
  if(h.includes('photon.komoot')) return 'photon'; if(h.includes('nominatim')) return 'nominatim';
  if(h.includes('valhalla')) return 'valhalla'; if(h.includes('project-osrm')) return 'osrm';
  if(h.includes('overpass')) return 'overpass'; if(h.includes('openfreemap')) return 'tiles';
  if(h.includes('arcgisonline')) return 'sat'; if(h.includes('overturemaps')) return 'overture';
  if(h.includes('unpkg.com')) return 'cdn'; if(h.includes('cdn.jsdelivr.net')) return 'cdn3'; if(/allorigins|codetabs|corsproxy|cors\.lol|everyorigin/.test(h)) return 'proxy';
  if(h.includes('hereapi')) return 'here'; if(/fonts\.(googleapis|gstatic)\.com/.test(h)) return 'font'; return null; };
const NAMES=['صيدلية العزبي','مستشفى الدمرداش','كافيه بيانكو','مطعم أبو طارق','بنزينة وطنية','بنك مصر','مسجد السيدة','سوبر ماركت خير زمان'];
function body(s,u,req,ctx){ const q=new URL(u); const lat=+(q.searchParams.get('lat')||30.05), lon=+(q.searchParams.get('lon')||31.24);
  const near=i=>[lon+0.002*(i+1)*(i%2?1:-1), lat+0.0015*(i+1)];
  switch(s){
    case 'tomtom': case 'ttNearby': return {results:NAMES.slice(0,ctx.n??6).map((n,i)=>({type:'POI',poi:{name:n,categories:['pharmacy']},address:{streetName:'شارع ٩',municipality:'القاهرة'},position:{lat:near(i)[1],lon:near(i)[0]}}))};
    case 'photon': return {features:NAMES.slice(0,ctx.n??4).map((n,i)=>({type:'Feature',geometry:{type:'Point',coordinates:near(i+3)},properties:{name:n+' (OSM)',countrycode:'EG',city:'القاهرة',osm_key:'amenity',osm_value:'cafe'}}))};
    case 'nominatim': return NAMES.slice(0,ctx.n??3).map((n,i)=>({name:n+' ن',display_name:n+'، شارع، القاهرة، مصر',lon:String(near(i+5)[0]),lat:String(near(i+5)[1]),category:'amenity',type:'cafe'}));
    case 'valhalla': case 'osrm': { let from=[31.2357,30.0444],to=[31.25,30.06];
      if(s==='valhalla'){ try{ const b=JSON.parse(req.postData()||'{}'); from=[b.locations[0].lon,b.locations[0].lat]; to=[b.locations[1].lon,b.locations[1].lat]; }catch(e){} }
      else { const m=u.match(/driving\/([\d.-]+),([\d.-]+);([\d.-]+),([\d.-]+)/); if(m){ from=[+m[1],+m[2]]; to=[+m[3],+m[4]]; } }
      return routeJson(from,to,ctx.n); }
    case 'ttRoute': { const m=u.match(/calculateRoute\/([\d.-]+),([\d.-]+):([\d.-]+),([\d.-]+)/); const from=m?[+m[2],+m[1]]:[31.2357,30.0444], to=m?[+m[4],+m[3]]:[31.25,30.06];
      const isRef=req.method()==='POST'; return ttRouteJson(from,to,isRef?(ctx.better?2:1):ctx.n,ctx,isRef); }
    case 'overpass': { const d=decodeURIComponent((req.postData()||'').replace(/^data=/,'')); const m=d.match(/around:(\d+),([\d.-]+),([\d.-]+)/); const la=m?+m[2]:30.05, lo=m?+m[3]:31.24;
      if(d.includes('way(')||d.includes('[maxspeed]')) return {elements:[...(d.includes('traffic_calming')?[{type:'node',id:11,lat:la+0.0008,lon:lo,tags:{traffic_calming:'bump'}},{type:'node',id:12,lat:la+0.002,lon:lo,tags:{highway:'speed_camera'}},{type:'node',id:13,lat:la+0.0005,lon:lo,tags:{highway:'traffic_signals'}}]:[]),{type:'way',id:1,tags:{highway:'primary',maxspeed:String(ctx.maxspeed??60),name:'شارع رمسيس'},geometry:[{lat:la-0.001,lon:lo-0.001},{lat:la+0.001,lon:lo+0.001}]}]};
      if(d.includes('traffic_calming')) return {elements:[{type:'node',id:11,lat:la+0.0008,lon:lo,tags:{traffic_calming:'bump'}},{type:'node',id:12,lat:la+0.002,lon:lo,tags:{highway:'speed_camera'}},{type:'node',id:13,lat:la+0.0005,lon:lo,tags:{highway:'traffic_signals'}}]};
      return {elements:[{type:'node',id:21,lat:la+0.003,lon:lo+0.002,tags:{amenity:'fuel',name:'بنزينة OSM'}}]}; }
  } return {}; }
// ctx.cfg[svc] = {mode:'ok'|'empty'|'500'|'429'|'403'|'hang'|'abort'|'badjson'|'html'|'slow', ms, n}
async function install(context,ctx){
  ctx.count={}; ctx.cfg=ctx.cfg||{};
  await context.route('**/*', async (route)=>{
    const req=route.request(), u=req.url();
    if(u.startsWith('https://app.local/')){ let p=decodeURIComponent(new URL(u).pathname.slice(1))||'index.html'; const f=path.join(REPO,p);
      const lc=ctx.cfg.local||{}; if(lc.mode==='abort'&&!p.endsWith('index.html')) return route.abort();
      if(fs.existsSync(f)&&fs.statSync(f).isFile()){ const ct=p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.json')?'application/json':p.endsWith('.mp3')?'audio/mpeg':p.endsWith('.png')?'image/png':p.endsWith('.js')?'text/javascript':p.endsWith('.jpg')?'image/jpeg':'text/plain; charset=utf-8';
        const hd=ctx.cfg.lm&&p.endsWith('index.html')?{'last-modified':ctx.cfg.lm}:{};
        if(req.method()==='HEAD') return route.fulfill({status:200,contentType:ct,headers:hd,body:''});
        return route.fulfill({status:200,contentType:ct,headers:hd,body:fs.readFileSync(f)}); }
      return route.fulfill({status:404,body:'nf'}); }
    const s=svc(u); ctx.count[s||'other']=(ctx.count[s||'other']||0)+1;
    if(s==='cdn3'&&/three@0\.170/.test(u)) return route.fulfill({path:path.join(NM,'three170','build','three.module.js'),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
    if(s==='cdn'){ const m=u.match(/unpkg\.com\/(@?[^@/]+(?:\/[^@/]+)?)@[^/]+\/(.*)$/); const f=m&&path.join(NM,m[1],m[2]);
      if((ctx.cfg.cdn||{}).mode==='abort') return route.abort(); if(f&&fs.existsSync(f)) return route.fulfill({status:200,contentType:f.endsWith('.css')?'text/css':'application/javascript',body:fs.readFileSync(f)}); return route.abort(); }
    if(s==='tiles'){ if((ctx.cfg.tiles||{}).mode==='abort') return route.abort();
      if(ctx.cfg.realmap){ try{ const r=await require('./realmap').handle(u); if(r) return route.fulfill({status:200,contentType:r.ct,body:r.body,headers:{'access-control-allow-origin':'*'}}); }catch(e){ console.log('realmap',e.message); } return route.fulfill({status:404,body:''}); }
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(STYLE)}); }
    if(s==='sat'||(s==='ttTraffic'&&!(ctx.cfg.ttTraffic||{}).mode)) return route.fulfill({status:200,contentType:'image/png',body:PNG});
    if(s==='overture'&&ctx.cfg.realmap) return route.continue();
    if(s==='font') return route.continue().catch(()=>{});
    if(s==='overture'||s==='here'||!s) return route.abort();
    if(s==='proxy') return route.abort();
    const c=Object.assign({mode:'ok'},ctx.cfg[s]||{});
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    if(c.ms) await wait(c.ms);
    try{
      switch(c.mode){
        case 'hang': await wait(c.hang||20000); return route.abort().catch(()=>{});
        case 'abort': return route.abort();
        case '500': case '429': case '403': case '503': return route.fulfill({status:+c.mode,contentType:'text/html',body:'<html>busy</html>'});
        case 'badjson': return route.fulfill({status:200,contentType:'application/json',body:'{"results":[{"pos'});
        case 'html': return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Access Denied</title>'});
        case 'empty': return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(s==='nominatim'?[]:s==='photon'?{features:[]}:s==='overpass'?{elements:[]}:s==='valhalla'||s==='osrm'?{code:'NoRoute',message:'No path could be found'}:s==='ttRoute'?{formatVersion:'0.0.12',routes:[]}:{results:[]})});
        default: return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body(s,u,req,c))});
      }
    }catch(e){}
  });
}
module.exports={install,routeJson,ttRouteJson,enc6};
