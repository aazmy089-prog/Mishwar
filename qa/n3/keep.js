// Three things a phone on the dashboard needs: the screen stays lit, a trip that was cut comes back, and the next turn can sit in a small window over other apps.
const KEY='mishwar_trip',get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}},put=v=>{try{v?localStorage.setItem(KEY,JSON.stringify(v)):localStorage.removeItem(KEY)}catch(e){}};
const nav=()=>S.mode==='nav'&&S.nav&&S.nav.dest&&!S.sim?S.nav:null;
// 1) the phone lets go of the screen lock whenever the page is left (a call, another app): take it again on the way back
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.mode==='nav')toNative({type:'keepAwake',on:true})});
// 2) remember where the trip was going
let was=false,left=null;
setInterval(()=>{const N=nav();if(N){was=true;put({n:N.dest.name,ll:N.dest.ll,m:N.mode,t:Date.now()})}else if(was&&S.mode!=='nav'){was=false;put(null)}},1000);
left=get();
function ask(){const j=left;if(!j||!Array.isArray(j.ll)||Date.now()-j.t>3*3600e3){put(null);return}if(S.mode!=='home'||!S.pos||!$('modal').classList.contains('hide'))return setTimeout(ask,1500);if(Date.now()-j.t>3*3600e3||dist([S.pos.lon,S.pos.lat],j.ll)<150){put(null);return}
 modal('<h2>نكمّل المشوار؟</h2><p class="sub">كنت رايح '+esc(j.n||'المكان')+' والبرنامج اتقفل.</p><button class="big" id="kGo">كمّل</button><button class="big gray" id="kNo" style="margin-top:8px">لأ، خلاص</button>');
 $('kNo').onclick=()=>{put(null);closeModal()};
 $('kGo').onclick=async()=>{closeModal();showPlace({name:j.n||'المكان',ll:j.ll,e:'📍'});await planTo(S.place,j.m||'car');if(S.mode==='routes'&&S.routes&&S.routes.length)startNav(false)}}
if(left)setTimeout(ask,1500);
// 3) the small window: a picture-in-picture video painted with the next turn, the distance and the arrival time
const cv=document.createElement('canvas');cv.width=480;cv.height=270;const x=cv.getContext('2d'),vd=document.createElement('video');vd.muted=true;vd.playsInline=true;vd.setAttribute('playsinline','');vd.style.cssText='position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
const ios=()=>typeof vd.webkitSupportsPresentationMode==='function'&&vd.webkitSupportsPresentationMode('picture-in-picture'),can=()=>!!cv.captureStream&&(document.pictureInPictureEnabled||ios());
const open=()=>document.pictureInPictureElement===vd||vd.webkitPresentationMode==='picture-in-picture';
let img=null,ik='';const T=i=>($(i)&&$(i).textContent||'').trim();
function paint(){const a=$('arrow'),h=a?a.innerHTML:'';if(h!==ik){ik=h;const i=new Image();i.onload=()=>{img=i};i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120" color="#fff" fill="#fff">'+h.replace(/var\(--[^)]*\)/g,'#fff')+'</svg>')}
 x.fillStyle='#141a3a';x.fillRect(0,0,480,270);x.direction='rtl';x.textAlign='right';x.fillStyle='#fff';if(S.mode!=='nav'){x.font='600 34px system-ui';x.fillText('المشوار خلص',456,145);return}
 if(img)x.drawImage(img,346,22,112,112);x.font='700 60px system-ui';x.fillText(T('nDist'),330,92,310);x.font='600 34px system-ui';x.fillText(T('nIns'),456,184,432);x.fillStyle='#8fe3b4';x.font='600 30px system-ui';x.fillText([T('eArr'),T('eKm')].filter(Boolean).join('، '),456,238,432)}
let on=0;async function small(){if(!can())return false;paint();if(!vd.srcObject){document.body.append(vd);vd.srcObject=cv.captureStream(4)}on=1;try{await vd.play();if(document.pictureInPictureEnabled)await vd.requestPictureInPicture();else vd.webkitSetPresentationMode('picture-in-picture');return true}catch(e){on=0;vd.pause();toast('الموبايل ده مش بيسمح بالشباك الصغير من المتصفح',3500);return false}}
async function shut(){on=0;try{if(document.pictureInPictureElement===vd)await document.exitPictureInPicture();else if(vd.webkitPresentationMode==='picture-in-picture')vd.webkitSetPresentationMode('inline')}catch(e){}vd.pause()}
vd.addEventListener('leavepictureinpicture',()=>{on=0;vd.pause()});
const st=document.createElement('style');st.textContent='#pipb{position:fixed;left:84px;z-index:6;min-width:64px;min-height:48px;padding:0 12px;border:0;border-radius:14px;background:var(--card,#fff);color:var(--ink,#17212e);font:600 15px/1 inherit;box-shadow:0 2px 10px rgba(0,0,0,.22)}#pipb[hidden]{display:none}';document.head.append(st);
const bt=document.createElement('button');bt.id='pipb';bt.hidden=true;bt.textContent='شباك صغير';document.body.append(bt);bt.onclick=()=>open()?shut():small();
setInterval(()=>{if(on)paint();if(on&&open()&&S.mode!=='nav')shut();bt.hidden=!(S.mode==='nav'&&can());const v=document.getElementById('v3t');if(!bt.hidden&&v){bt.style.bottom=v.style.bottom||'112px';bt.style.left=v.hidden?'12px':'84px'}},500);
window.keep={paint,cv,small,get};
