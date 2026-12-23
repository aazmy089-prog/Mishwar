// Builds the inline SVG icon sprite in index.html from Tabler Icons (MIT, https://tabler.io/icons).
// Usage: npm pack @tabler/icons && tar xzf tabler-icons-*.tgz && node tools/build-icons.js package/icons
// Then the <svg id="icons"> block in index.html is replaced. Add a name to LIST to get a new icon: <svg class="i"><use href="#i-NAME"/></svg>
const fs=require('fs'), path=require('path'); const dir=process.argv[2]||'package/icons';
const LIST='motorbike moped search microphone x stack-2 current-location map-pin gas-station pill building-hospital cash building-bank tools-kitchen-2 parking car car-suv alert-triangle volume volume-off phone brand-whatsapp world link coffee shopping-bag school train bus road building-skyscraper building-mosque bed stethoscope shirt sofa device-mobile scissors barbell building plane trees shopping-cart user-shield car-crash barrier-block traffic-lights device-cctv building-bridge-2 ban arrow-big-up arrow-back-up mood-smile user share lifebuoy bus-stop keyboard refresh player-play settings sun moon crown check star walk bike clock chevron-left message-circle wave-sine route sparkles palette steering-wheel traffic-cone map-2 bell arrow-right'.split(' ');
const FILLED='map-pin navigation star'.split(' ');
let out='<svg id="icons" xmlns="http://www.w3.org/2000/svg" style="display:none">';
const sym=(id,f,filled)=>{ const s=fs.readFileSync(f,'utf8'); const inner=s.replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'').replace(/<path stroke="none" d="M0 0h24v24H0z" fill="none" \/>/,'').replace(/\s*\n\s*/g,'');
  return filled?`<symbol id="${id}" viewBox="0 0 24 24" fill="currentColor" stroke="none">${inner}</symbol>`:`<symbol id="${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</symbol>`; };
for(const n of LIST) out+=sym('i-'+n, path.join(dir,'outline',n+'.svg'));
for(const n of FILLED) out+=sym('if-'+n, path.join(dir,'filled',n+'.svg'), true);
out+='</svg>';
const f=path.join(__dirname,'..','index.html'); let h=fs.readFileSync(f,'utf8');
const RX=/<svg id="icons"[\s\S]*?<\/symbol><\/svg>/; if(RX.test(h)) h=h.replace(RX,()=>out); else h=h.replace('<body>\n','<body>\n'+out+'\n');
fs.writeFileSync(f,h); console.log('icons',LIST.length+FILLED.length,'bytes',out.length);
