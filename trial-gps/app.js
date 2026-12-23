'use strict';
const $=i=>document.getElementById(i),ar=n=>String(n).replace('.','٫').replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]),RD=Math.PI/180,KEY='mishwar-trial-1';
const dist=m=>m<950?ar(Math.max(10,Math.round(m/10)*10))+' م':ar((m/1000).toFixed(m<20000?1:0))+' كم';
const hav=(a,b)=>Math.hypot((b[0]-a[0])*Math.cos((a[1]+b[1])/2*RD)*111320,(b[1]-a[1])*110574);
let D={start:0,km:0,pts:[],marks:[],gaps:0,off:0,re:0,max:0};try{const o=JSON.parse(localStorage.getItem(KEY));if(o&&o.pts)D=o}catch(e){}
let saveBad=false,cur=null,lastT=0,follow=true,ready=false,to=null,name='',R=null,offN=0,busy=false,failAt=0,nextTry=0,lock=null,watch=null,denied=false;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));saveBad=false}catch(e){saveBad=true}};
const top_=(a,b,c)=>{$('t1').textContent=a;$('t2').textContent=b||'';$('top').className='card '+(c||'')};
let map=null;const empty={type:'FeatureCollection',features:[]},ln=c=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:c}});
const el=document.createElement('div');el.innerHTML='<svg width="54" height="54" viewBox="0 0 58 58"><circle cx="29" cy="29" r="26" fill="#fff" fill-opacity=".95"/><path d="M29 8 44 45 29 37 14 45Z" fill="#0f62e6"/></svg>';let me=null,pin=null;
function initMap(){try{
 maplibregl.setRTLTextPlugin('https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.3.0/dist/mapbox-gl-rtl-text.js',true).catch(()=>{});
 map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:[31.2357,30.0444],zoom:9,maxPitch:65,attributionControl:{compact:true}});
 me=new maplibregl.Marker({element:el,pitchAlignment:'map',rotationAlignment:'map'});pin=new maplibregl.Marker({color:'#d33b3b'});
 map.on('load',()=>{for(const l of map.getStyle().layers)if(l.type==='symbol'&&l.layout&&/name/.test(JSON.stringify(l.layout['text-field']||'')))map.setLayoutProperty(l.id,'text-field',['coalesce',['get','name:ar'],['get','name']]);
  const J={'line-cap':'round','line-join':'round'};map.addSource('trk',{type:'geojson',data:empty});map.addSource('rt',{type:'geojson',data:empty});
  map.addLayer({id:'rt0',type:'line',source:'rt',layout:J,paint:{'line-color':'#fff','line-width':13}});map.addLayer({id:'rt',type:'line',source:'rt',layout:J,paint:{'line-color':'#0f62e6','line-width':8}});map.addLayer({id:'trk',type:'line',source:'trk',layout:J,paint:{'line-color':'#0b7a4b','line-width':4,'line-opacity':.7}});
  ready=true;drawTrack();if(R)map.getSource('rt').setData(ln(R.p));D.marks.forEach(dot);if(cur)show()});
 map.on('dragstart',()=>{follow=false;$('re').hidden=false})}catch(e){top_('الخريطة ما فتحتش على الموبايل ده','المكان والتسجيل شغالين عادي','warn')}}
const drawTrack=()=>{if(ready)map.getSource('trk').setData(D.pts.length>1?ln(D.pts.map(p=>[p[0],p[1]])):empty)};
const dot=m=>{if(!map)return;const e=document.createElement('div');e.innerHTML='<svg class="dot" viewBox="0 0 26 26"><circle cx="13" cy="13" r="11" fill="#b45309" stroke="#fff" stroke-width="3"/><path d="M13 7v7M13 18v.5" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>';new maplibregl.Marker({element:e}).setLngLat([m.lng,m.lat]).addTo(map)};
function show(){if(!map)return;me.setLngLat([cur.x,cur.y]).setRotation(cur.h||0).addTo(map);if(follow)map.easeTo({center:[cur.x,cur.y],zoom:cur.v>19?14.8:cur.v>9?15.8:16.6,pitch:50,bearing:cur.h||0,padding:{top:innerHeight*.25,bottom:0,left:0,right:0},duration:900,easing:t=>t})}
function fix(g){denied=false;const c=g.coords,q=[c.longitude,c.latitude],now=g.timestamp||Date.now(),a=c.accuracy||999;let v=c.speed;
 const old=cur;if((v===null||v===undefined||isNaN(v))&&old&&now>old.t)v=a<40?hav([old.x,old.y],q)/((now-old.t)/1000):0;v=v||0;
 let h=old?old.h:0;if(v>1.5){if(c.heading!==null&&c.heading!==undefined&&!isNaN(c.heading))h=c.heading;else if(old&&hav([old.x,old.y],q)>6)h=Math.atan2((q[0]-old.x)*Math.cos(q[1]*RD),q[1]-old.y)/RD}
 cur={x:q[0],y:q[1],a,v,h,t:now};lastT=Date.now();if(!D.start)D.start=now;
 $('v').textContent=ar(Math.round(v*3.6));$('acc').textContent=ar(Math.round(a))+' م';
 if(a<=60){const p=D.pts[D.pts.length-1],d=p?hav([p[0],p[1]],q):1e9,gap=p?(now-p[2])/1000:0;
  if(!p||d>12||gap>60){if(p){if(gap>30&&d>200)D.gaps++;D.km+=d/1000}D.pts.push([+q[0].toFixed(5),+q[1].toFixed(5),now,Math.round(v*3.6),Math.round(a)]);D.max=Math.max(D.max,v*3.6);if(D.pts.length%8===0){save();drawTrack()}
   if(D.pts.length>16000)D.pts=D.pts.filter((_,i)=>i%2===0||i>12000)}}
 nums();route();show()}
const nums=()=>{$('km').textContent=ar(D.km.toFixed(1))+' كم';$('cnt').textContent=D.marks.length?ar(D.marks.length)+' علامات':'مفيش علامات'};
// where am I on the chosen road, honestly: compared with the GPS error itself
function route(){if(!cur)return;if(cur.a>80)return top_('إشارة المكان ضعيفة','مش أكيد إنت فين بالظبط','warn');
 if(!to)return top_('ماشي بمكانك الحقيقي','اختار وجهة عشان أقولك على الطريق ولا لأ');
 if(!R)return busy?top_('بجيب الطريق…',name):Date.now()>nextTry?find():top_('الطريق ماجاش، النت ضعيف','بجرّب تاني لوحدي','warn');
 let b=1e9,bi=0,bt=0;const q=[cur.x,cur.y],k=Math.cos(cur.y*RD)*111320;for(let i=1;i<R.p.length;i++){const u=R.p[i-1],w=R.p[i],ax=(q[0]-u[0])*k,ay=(q[1]-u[1])*110574,bx=(w[0]-u[0])*k,by=(w[1]-u[1])*110574,t=Math.max(0,Math.min(1,(ax*bx+ay*by)/(bx*bx+by*by||1))),d=Math.hypot(ax-bx*t,ay-by*t);if(d<b){b=d;bi=i;bt=t}}
 const s=R.c[bi-1]+(R.c[bi]-R.c[bi-1])*bt,left=R.c[R.c.length-1]-s;
 if(left<60&&b<60)return top_('وصلت '+name,'','good');
 if(b>Math.max(50,cur.a*1.5)){offN++;top_('إنت بعيد عن الخط '+dist(b),'بتأكد…','warn');if(offN>=4&&!busy&&Date.now()>nextTry){D.off++;find(true)}return}
 offN=0;const m=R.st.find(x=>x.s>s+8);top_(m?`${m.w}، بعد ${dist(m.s-s)}`:'كمّل على الخط الأزرق',`إنت على الطريق، فاضل ${dist(left)}`,'good')}
const words=q=>{const m=q.maneuver,r=/right/.test(m.modifier||''),l=/left/.test(m.modifier||''),d=r?'يمين':l?'شمال':'على طول',n=q.name?' '+q.name:'';if(m.type==='arrive')return'توصل';if(/uturn/.test(m.modifier||''))return'لف وارجع';if(/rotary|roundabout/.test(m.type)&&!/exit/.test(m.type))return'الميدان، المخرج رقم '+ar(m.exit||1);if(m.type==='on ramp')return'المطلع '+d;if(m.type==='off ramp')return'المخرج '+d;if(m.type==='fork')return'خليك '+d;return d+n};
async function find(re){if(!cur||!to)return;busy=true;nextTry=Date.now()+15000;try{const ab=new AbortController,tm=setTimeout(()=>ab.abort(),12000);const u=`https://router.project-osrm.org/route/v1/driving/${cur.x.toFixed(5)},${cur.y.toFixed(5)};${to}?overview=full&geometries=geojson&steps=true`+(cur.v>3?`&bearings=${Math.round((cur.h+360)%360)},60;`:'');const j=await(await fetch(u,{signal:ab.signal})).json();clearTimeout(tm);if(j.code!=='Ok')throw 0;const r=j.routes[0],p=r.geometry.coordinates,c=[0];for(let i=1;i<p.length;i++)c.push(c[i-1]+hav(p[i-1],p[i]));const k=c[c.length-1]/(r.distance||1),st=[];let d=0;for(const q of r.legs[0].steps){if(d&&!(/new name|continue/.test(q.maneuver.type)&&/straight/.test(q.maneuver.modifier||'')))st.push({s:d*k,w:words(q)});d+=q.distance}R={p,c,st};offN=0;if(re)D.re++;if(ready)map.getSource('rt').setData(ln(p));if(pin)pin.setLngLat(to).addTo(map)}catch(e){}busy=false;route()}
let tm,ctl;$('q').oninput=()=>{clearTimeout(tm);const t=$('q').value.trim();if(t.length<2)return;tm=setTimeout(async()=>{const L=$('list');try{ctl&&ctl.abort();ctl=new AbortController;const j=await(await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(t)}${cur?`&lat=${cur.y.toFixed(2)}&lon=${cur.x.toFixed(2)}`:''}&limit=6&bbox=24.6,21.9,37,31.8`,{signal:ctl.signal})).json();L.replaceChildren(...j.features.map(f=>{const p=f.properties,b=document.createElement('button'),s=document.createElement('small');b.textContent=p.name||p.street||t;s.textContent=[p.district,p.city,p.state].filter((v,i,a)=>v&&v!==p.name&&a.indexOf(v)===i).join('، ');b.append(s);b.onclick=()=>{to=f.geometry.coordinates;name=p.name||t;R=null;nextTry=0;$('nod').hidden=false;$('dd').close();route()};return b}));if(!j.features.length)L.textContent='مش لاقيه، اكتبه بطريقة تانية'}catch(e){if(e.name!=='AbortError')L.textContent='البحث مش شغال، اتأكد من النت'}},400)};
$('nod').onclick=()=>{to=null;R=null;if(ready)map.getSource('rt').setData(empty);if(pin)pin.remove();$('nod').hidden=true;$('dd').close();route()};
$('dest').onclick=()=>$('dd').showModal();
const KINDS=['السهم في شارع غلط','الطريق مش مظبوط على الخريطة','اسم غلط أو ناقص','الاتجاه أو المخرج غلط','الصفحة قطّعت أو علّقت','حاجة تانية'];let snap=null;
KINDS.forEach(k=>{const b=document.createElement('button');b.textContent=k;b.onclick=()=>{const m={lng:snap.x,lat:snap.y,t:Date.now(),k,kmh:Math.round(snap.v*3.6),acc:Math.round(snap.a),dest:!!to};D.marks.push(m);save();dot(m);nums();$('mk').close()};$('kinds').append(b)});
$('mark').onclick=()=>{if(!cur)return top_('مستني إشارة المكان الأول','','warn');snap={...cur};$('mkp').textContent='المكان اتسجل. اختار بسرعة:';$('mk').showModal()};
document.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('end').onclick=()=>{save();const h=D.pts.length>1?(D.pts[D.pts.length-1][2]-D.pts[0][2])/60000:0,ul=document.createElement('ul');for(const t of[`مشيت ${ar(D.km.toFixed(1))} كم في ${ar(Math.round(h))} دقيقة`,`علامات المشاكل: ${ar(D.marks.length)}`,`خرجت عن الخط: ${ar(D.off)} مرة، وجبت طريق جديد: ${ar(D.re)} مرة`,`مرات التسجيل فيها قطع: ${ar(D.gaps)}`,...(saveBad?['الحفظ على الموبايل مش شغال، ابعت الملف قبل ما تقفل الصفحة']:[])]){const l=document.createElement('li');l.textContent=t;ul.append(l)}$('rs').replaceChildren(ul);$('rep').showModal()};
$('send').onclick=async()=>{const f=new File([JSON.stringify({...D,ua:navigator.userAgent})],'mishwar-trip.txt',{type:'text/plain'});try{if(navigator.canShare&&navigator.canShare({files:[f]}))return await navigator.share({files:[f],title:'تقرير مشوار'})}catch(e){if(e.name==='AbortError')return}const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)};
let sure=0;$('wipe').onclick=()=>{if(Date.now()-sure>4000){sure=Date.now();$('wipe').textContent='دوس تاني عشان تمسح كل حاجة';setTimeout(()=>$('wipe').textContent='امسح وابدأ من جديد',4000);return}try{localStorage.removeItem(KEY)}catch(e){}location.reload()};
$('re').onclick=()=>{follow=true;$('re').hidden=true;if(cur)show()};
async function awake(){try{lock=await navigator.wakeLock.request('screen')}catch(e){lock=null}}
function listen(){if(watch!==null)navigator.geolocation.clearWatch(watch);watch=navigator.geolocation.watchPosition(fix,e=>{if(e.code===1){denied=true;top_('الموبايل مانع المكان','اسمح للمتصفح بالمكان من الإعدادات، وافتح الصفحة تاني','warn')}},{enableHighAccuracy:true,maximumAge:1000,timeout:20000})}
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();else if(watch!==null){awake();listen()}});addEventListener('pagehide',save);
setInterval(()=>{if(watch!==null&&!denied&&Date.now()-lastT>12000){top_('مفيش إشارة مكان دلوقتي',lastT?'آخر مكان من '+ar(Math.round((Date.now()-lastT)/1000))+' ثانية':'اتأكد إن المكان مفتوح، وقرّب من الشباك','warn');$('v').textContent='--'}},3000);
$('go').onclick=()=>{$('start').close();if(!navigator.geolocation)return top_('المتصفح ده مفيهوش مكان','افتح الصفحة من Safari أو Chrome','warn');awake();listen()};
$('start').addEventListener('cancel',e=>e.preventDefault());nums();initMap();$('start').showModal();
