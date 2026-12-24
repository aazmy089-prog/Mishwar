const {chromium}=require('playwright'); require('fs').mkdirSync(__dirname+'/out',{recursive:true}); const {install}=require('./mock');
const ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'];
async function launch(){ return chromium.launch({args:ARGS}); }
// scale: shrink long timers (timeouts, intervals) so slow-network scenarios finish quickly
async function open(browser,{cfg={},realmap=false,dark=false,welcome=false,geo={latitude:30.0444,longitude:31.2357},scale=1,storage=null,noGeo=false,v3=false,viewport={width:390,height:844},wait=2500}={}){
  const ctx=await browser.newContext({viewport,geolocation:noGeo?undefined:geo,permissions:noGeo?[]:['geolocation'],locale:'ar-EG',deviceScaleFactor:1,colorScheme:dark?'dark':'light'});
  if(realmap) cfg=Object.assign({realmap:true},cfg); const m={cfg}; await install(ctx,m);
  await ctx.addInitScript(([scale,storage,welcome,v3])=>{
    if(!v3 && !localStorage.getItem('mishwar_3d')) localStorage.setItem('mishwar_3d','0');
    if(!welcome && !localStorage.getItem('mishwar_welcome2')) localStorage.setItem('mishwar_welcome2','1');
    if(storage) for(const [k,v] of Object.entries(storage)) localStorage.setItem(k,v);
    if(scale!==1){ const st=window.setTimeout, si=window.setInterval; window.setTimeout=(f,ms,...a)=>st(f,ms>=1000?ms*scale:ms,...a); window.setInterval=(f,ms,...a)=>si(f,ms>=1000?ms*scale:ms,...a); }
    window.__said=[]; window.__toasts=[]; window.__err=[];
    window.addEventListener('error',e=>window.__err.push(String(e.message)));
    window.addEventListener('unhandledrejection',e=>window.__err.push('rej '+String(e.reason&&e.reason.message||e.reason)));
    addEventListener('DOMContentLoaded',()=>{ /* hooks set after app script */ });
  },[scale,storage,welcome,v3]);
  const page=await ctx.newPage(); const errs=[];
  page.on('pageerror',e=>errs.push(e.message));
  await page.goto('https://app.local/index.html');
  await page.evaluate(()=>{ const s=speak, t=toast; window.speak=function(x,u){ __said.push(x); return s(x,u); }; window.toast=function(x,ms){ __toasts.push(x); return t(x,ms); }; });
  await page.waitForFunction(()=>window.map&&map.loaded&&map.loaded(),null,{timeout:20000}).catch(()=>{});
  await page.waitForTimeout(wait);
  return {ctx,page,m,errs, close:()=>ctx.close()};
}
module.exports={launch,open};
