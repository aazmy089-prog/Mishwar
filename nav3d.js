/* مشوار: منظر التقاطع 3D (نص الشاشة اللي فوق في الملاحة) + عربيتك 3D على الخريطة + الجراج
   three.js r128. كل حاجة بتتحرك هنا بتتحرك من الـ GPS الحقيقي بس (المسافة للّفّة والسرعة)، مفيش حركة وهمية. */
(function(){
'use strict';
const T=window.THREE; if(!T) return;
const D2R=Math.PI/180;
/* ألوان التصميم مكتوبة sRGB: نحوّلها لـ linear عشان الألوان تطلع زي ما هي مش باهتة */
const LC=c=>new T.Color(c).convertSRGBToLinear();

/* ================= العربيات (تصميمات أصلية، مش ماركات) ================= */
const SHAPES=[{k:'sport',n:'سبور'},{k:'sedan',n:'سيدان'},{k:'suv',n:'جيب'},{k:'arrow',n:'سهم'}];
const COLORS=[{k:'pearl',n:'أبيض لؤلؤي',c:'#EEEEE8'},{k:'black',n:'أسود',c:'#16181C'},{k:'silver',n:'فضي',c:'#A6ADB6'},{k:'red',n:'أحمر',c:'#B5121B'},
  {k:'blue',n:'أزرق',c:'#1C46C9'},{k:'yellow',n:'أصفر',c:'#F0B40C'},{k:'green',n:'أخضر',c:'#1D5A43'},{k:'gold',n:'دهبي',c:'#C29A45'}];
const colorOf=k=>(COLORS.find(c=>c.k===k)||COLORS[0]).c;

/* بروفايل جانبي لكل عربية (x = الطول، قدّام = +x، y = الارتفاع) بالمتر */
const PROF={
  sport:{L:4.6,W:1.98,wr:.36,wx:1.42,body:[[2.38,.42],[2.3,.62],[1.05,.8],[.55,.86],[-1.6,.95],[-2.22,.98],[-2.36,.74],[-2.3,.32]],
    glass:[[.62,.85],[-.05,1.2],[-.85,1.22],[-1.78,.95]]},
  sedan:{L:4.9,W:1.9,wr:.36,wx:1.5,body:[[2.45,.46],[2.38,.74],[.95,.9],[.62,.95],[-1.72,1.0],[-2.42,1.0],[-2.5,.72],[-2.45,.34]],
    glass:[[.66,.94],[.02,1.42],[-1.02,1.44],[-1.78,1.0]]},
  suv:{L:4.8,W:2.0,wr:.42,wx:1.5,body:[[2.38,.58],[2.32,.98],[1.02,1.14],[.78,1.17],[-2.2,1.22],[-2.38,1.18],[-2.42,.62],[-2.36,.42]],
    glass:[[.82,1.16],[.22,1.74],[-2.0,1.75],[-2.26,1.2]]}
};
function profShape(p){ /* الجسم: تحت (مع قوس العجل) وبعدين فوق من قدّام لورا */
  const s=new T.Shape(), b=p.body, y0=b[b.length-1][1], r=p.wr+.07, cy=p.wr;
  s.moveTo(b[b.length-1][0],y0);
  s.lineTo(-p.wx-r,y0); s.absarc(-p.wx,cy,r,Math.PI,0,true); s.lineTo(p.wx-r,y0); s.absarc(p.wx,cy,r,Math.PI,0,true);
  s.lineTo(b[0][0]-.06,y0);
  /* خط العربية من فوق ناعم (spline) مش خطوط مكسّرة */
  s.splineThru(b.slice(0,-1).map(q=>new T.Vector2(q[0],q[1])));
  s.lineTo(b[b.length-1][0],y0); return s;
}
function glassShape(p){ const s=new T.Shape(), g=p.glass; s.moveTo(g[0][0],g[0][1]);
  const m=[(g[0][0]+g[1][0])/2+.05,(g[0][1]+g[1][1])/2+.03], n=[(g[2][0]+g[3][0])/2-.04,(g[2][1]+g[3][1])/2+.05];
  s.splineThru([new T.Vector2(m[0],m[1]),new T.Vector2(g[1][0],g[1][1]),new T.Vector2((g[1][0]+g[2][0])/2,Math.max(g[1][1],g[2][1])+.03),new T.Vector2(g[2][0],g[2][1]),new T.Vector2(n[0],n[1]),new T.Vector2(g[3][0],g[3][1])]);
  s.lineTo(g[0][0],g[0][1]); return s; }
/* شكل ناعم: الجناب بتميل لجوه من فوق، والبوز والشنطة أضيق شوية */
function sculpt(geo,L,belt){ const a=geo.attributes.position; for(let i=0;i<a.count;i++){ const x=a.getX(i), y=a.getY(i), z=a.getZ(i);
    let k=1; if(y>belt) k-=Math.min(.16,(y-belt)*.32); const e=Math.abs(z)/(L/2); if(e>.72) k-=(e-.72)*.32; a.setX(i,x*k); }
  geo.computeVertexNormals(); return geo; }
function extrude(shape,w,bev){ const g=new T.ExtrudeGeometry(shape,{depth:w-2*bev,bevelEnabled:true,bevelThickness:bev,bevelSize:bev*.9,bevelSegments:6,curveSegments:24,steps:2});
  g.translate(0,0,-(w-2*bev)/2); g.rotateY(Math.PI/2); return g; } /* +x (قدّام) يبقى -z */
let shadowTex=null;
function blobShadow(L,W){ if(!shadowTex){ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'); const gr=g.createRadialGradient(64,64,6,64,64,64);
    gr.addColorStop(0,'rgba(0,0,0,.55)'); gr.addColorStop(.6,'rgba(0,0,0,.25)'); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); shadowTex=new T.CanvasTexture(c); }
  const m=new T.Mesh(new T.PlaneGeometry(W*1.5,L*1.25),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2; m.position.y=.02; m.renderOrder=-1; return m; }
function paint(col,env){ const c=new T.Color(col), dark=c.getHSL({}).l<.12;
  return new T.MeshPhysicalMaterial({color:LC(c),metalness:dark?.3:.38,roughness:dark?.26:.3,clearcoat:1,clearcoatRoughness:.05,envMap:env||null,envMapIntensity:.85}); }
/* العربية: مجموعة three.js، طولها بالمتر، قدّامها ناحية -z، والأرض عند y=0 */
function makeCar(shape,colorKey,env){
  const g=new T.Group(), col=colorOf(colorKey);
  if(shape==='arrow'||!PROF[shape]){ /* سهم مجسّم فخم (للي بيحب الشكل الكلاسيكي) */
    const s=new T.Shape(); s.moveTo(0,2.6); s.lineTo(1.7,-2.0); s.lineTo(0,-1.0); s.lineTo(-1.7,-2.0); s.lineTo(0,2.6);
    const geo=new T.ExtrudeGeometry(s,{depth:.45,bevelEnabled:true,bevelThickness:.18,bevelSize:.16,bevelSegments:4}); geo.rotateX(-Math.PI/2); geo.translate(0,.25,0); /* السن ناحية -z */
    const m=new T.Mesh(geo,paint(col,env)); g.add(m);
    const rim=new T.Mesh(new T.ExtrudeGeometry(s,{depth:.2,bevelEnabled:false}),new T.MeshBasicMaterial({color:LC('#ffffff')})); rim.geometry.rotateX(-Math.PI/2); rim.scale.set(1.16,1,1.16); rim.position.set(0,.05,-.2); g.add(rim);
    g.add(blobShadow(5,4)); g.userData={L:5,W:3.4}; return g; }
  const p=PROF[shape], body=paint(col,env);
  const glass=new T.MeshPhysicalMaterial({color:LC('#0b0f16'),metalness:.9,roughness:.06,clearcoat:1,envMap:env||null,envMapIntensity:1.4,transparent:true,opacity:.92});
  const trim=new T.MeshStandardMaterial({color:LC('#121418'),roughness:.6,metalness:.2});
  const belt=p.glass[0][1];
  g.add(new T.Mesh(sculpt(extrude(profShape(p),p.W,.2),p.L,belt-.25),body));
  g.add(new T.Mesh(sculpt(extrude(glassShape(p),p.W*.86,.12),p.L,belt),glass));
  /* سقف بلون العربية فوق الزجاج (شكل مودرن) */
  const gl=p.glass, roofL=Math.abs(gl[1][0]-gl[2][0])*.92, roofY=Math.max(gl[1][1],gl[2][1])+.02;
  const roof=new T.Mesh(new T.BoxGeometry(p.W*.62,.06,roofL*.8),body); roof.position.set(0,roofY+.01,-(gl[1][0]+gl[2][0])/2); g.add(roof);
  /* عجل: كاوتش + جنط فضي + مسامير */
  const tire=new T.MeshStandardMaterial({color:LC('#0d0e10'),roughness:.85}), rimM=new T.MeshStandardMaterial({color:LC('#c9ced6'),metalness:.9,roughness:.22,envMap:env||null});
  const tg=new T.CylinderGeometry(p.wr,p.wr,.28,28); tg.rotateZ(Math.PI/2); const rg=new T.CylinderGeometry(p.wr*.66,p.wr*.66,.3,24); rg.rotateZ(Math.PI/2);
  const sg=new T.BoxGeometry(.31,p.wr*1.15,.07);
  for(const sx of [-1,1]) for(const zx of [-p.wx,p.wx]){ const w=new T.Group(); w.add(new T.Mesh(tg,tire)); w.add(new T.Mesh(rg,rimM));
    for(let k=0;k<5;k++){ const sp=new T.Mesh(sg,trim); sp.rotation.x=k*Math.PI/5*2; w.add(sp); }
    w.position.set(sx*(p.W/2-.16),p.wr,-zx); g.add(w); }
  /* نور قدّام أبيض (LED) ونور ورا خط أحمر بعرض العربية */
  const head=new T.MeshBasicMaterial({color:LC('#f4f8ff')}), tail=new T.MeshBasicMaterial({color:LC('#ff2a2a')});
  const fy=p.body[0][1]+.12, fz=-(p.body[0][0]-.05);
  for(const sx of [-1,1]){ const h=new T.Mesh(new T.BoxGeometry(.5,.07,.08),head); h.position.set(sx*(p.W/2-.42),fy,fz); g.add(h); }
  const ry=(p.body[p.body.length-3][1]+p.body[p.body.length-2][1])/2-.12, rz=-(p.body[p.body.length-2][0]+.03);
  const t=new T.Mesh(new T.BoxGeometry(p.W*.86,.07,.06),tail); t.position.set(0,ry,rz); g.add(t);
  /* شبكة قدّام سودا */
  const gr=new T.Mesh(new T.BoxGeometry(p.W*.5,.16,.05),trim); gr.position.set(0,p.body[0][1]-.05,fz+.02); g.add(gr);
  g.add(blobShadow(p.L,p.W)); g.userData={L:p.L,W:p.W}; return g;
}
/* انعكاس بسيط للسما والأرض عشان الدهان المعدني يلمع */
function makeEnv(R,night){ const c=document.createElement('canvas'); c.width=256; c.height=128; const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,128); if(night){ gr.addColorStop(0,'#0b1020'); gr.addColorStop(.45,'#3a4a6a'); gr.addColorStop(.5,'#b8c4d8'); gr.addColorStop(.56,'#1a1c22'); gr.addColorStop(1,'#08090c'); }
  else { gr.addColorStop(0,'#7fa6d8'); gr.addColorStop(.45,'#e9f1fb'); gr.addColorStop(.5,'#ffffff'); gr.addColorStop(.56,'#5d6066'); gr.addColorStop(1,'#2b2d31'); }
  g.fillStyle=gr; g.fillRect(0,0,256,128); g.fillStyle='rgba(255,255,255,.9)'; g.fillRect(40,30,50,10); g.fillRect(150,26,70,8);
  const tx=new T.CanvasTexture(c); tx.mapping=T.EquirectangularReflectionMapping; tx.encoding=T.sRGBEncoding;
  try{ const pm=new T.PMREMGenerator(R); const e=pm.fromEquirectangular(tx).texture; pm.dispose(); tx.dispose(); return e; }catch(e){ return null; } }

/* ================= منظر التقاطع ================= */
function pal(){ const t=document.documentElement.dataset.theme;
  if(t==='lux') return {sky:['#000000','#121110','#2a261e'],fog:'#16140f',ground:'#121214',walk:'#2c2b29',asph:'#1f2023',asph2:'#26272b',line:'#e6e1d6',acc:'#D4AF5A',acc2:'#F0D78F',accE:'#8a6a24',bld:['#2a2a2e','#232327','#313036','#3a3428'],grass:'#1f2a1c',deck:'#3a3936',night:true};
  if(t==='night') return {sky:['#05080f','#101a30','#233456'],fog:'#141d31',ground:'#161a22',walk:'#2f343e',asph:'#23262c',asph2:'#2b2f36',line:'#e9edf3',acc:'#6F86FF',acc2:'#9DB0FF',accE:'#3550E6',bld:['#2f3541','#282d38','#39404d','#2c3a52'],grass:'#1b3324',deck:'#4b515c',night:true};
  return {sky:['#6f9bd6','#b4d0ef','#eef3f9'],fog:'#d5e1ef',ground:'#d6d4ca',walk:'#c3c7cd',asph:'#3d424a',asph2:'#50555e',line:'#ffffff',acc:'#3550E6',acc2:'#6F86FF',accE:'#2A41C4',bld:['#d3d9e2','#c2cad6','#e2e5ea','#a9bbd3'],grass:'#7fb36a',deck:'#8c939e',night:false};
}
function textTex(lines,o){ o=o||{}; const c=document.createElement('canvas'); c.width=o.w||1024; c.height=o.h||256; const g=c.getContext('2d');
  if(o.bg){ g.fillStyle=o.bg; g.fillRect(0,0,c.width,c.height); g.strokeStyle='#fff'; g.lineWidth=10; g.strokeRect(14,14,c.width-28,c.height-28); }
  g.fillStyle=o.color||'#fff'; g.textAlign='center'; g.textBaseline='middle'; g.direction='rtl';
  const fam='"IBM Plex Sans Arabic",system-ui,sans-serif';
  lines.forEach((l,i)=>{ let sz=o.size||110; g.font=`700 ${sz}px ${fam}`; while(g.measureText(l).width>c.width-90&&sz>40){ sz-=6; g.font=`700 ${sz}px ${fam}`; }
    g.fillText(l,c.width/2,c.height*(lines.length===1?.53:(.32+i*.4))); });
  const t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; t.anisotropy=4; return t; }
function numSprite(n,col,big){ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
  g.beginPath(); g.arc(64,64,56,0,7); g.fillStyle=col; g.fill(); g.lineWidth=8; g.strokeStyle='#fff'; g.stroke();
  g.fillStyle='#fff'; g.font='700 70px "IBM Plex Sans Arabic",system-ui,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]),64,70);
  const t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false})); s.scale.setScalar(big?6:3.6); s.renderOrder=5; return s; }
function stripeTex(){ const c=document.createElement('canvas'); c.width=64; c.height=8; const g=c.getContext('2d'); for(let i=0;i<8;i++){ g.fillStyle=i%2?'#111':'#f3c623'; g.fillRect(i*8,0,8,8); }
  const t=new T.CanvasTexture(c); t.wrapS=T.RepeatWrapping; t.encoding=T.sRGBEncoding; return t; }

function createJV(host){
  let R=null; try{ R=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'}); }catch(e){ return null; }
  R.setPixelRatio(Math.min(2,devicePixelRatio||1)); R.outputEncoding=T.sRGBEncoding; R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1.0;
  R.shadowMap.enabled=true; R.shadowMap.type=T.PCFSoftShadowMap;
  R.domElement.className='jv3'; host.appendChild(R.domElement);
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(48,1,.5,900);
  let env=null, envNight=null, P=pal(), desc=null, key='', carObj=null, carK='', arrowMat=null, chev=null, scroll=null, laneSide=null, visible=false, raf=0, last=0, dirty=true;
  let dCur=70, dTgt=70, spd=0, base=0, carX=0, lookZ=-30, fade=1;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const disp=[]; const keep=o=>{ disp.push(o); return o; };
  const M=(c,o)=>keep(new T.MeshStandardMaterial(Object.assign({color:LC(c),roughness:.9,metalness:0},o||{})));
  const B=(c,o)=>keep(new T.MeshBasicMaterial(Object.assign({color:LC(c)},o||{})));
  function size(){ const w=host.clientWidth,h=host.clientHeight; if(!w||!h) return; R.setSize(w,h,false); cam.aspect=w/h; cam.fov=w/h<1.1?56:46; cam.updateProjectionMatrix(); dirty=true; }
  new ResizeObserver(size).observe(host); size();
  function clear(){ while(scene.children.length){ const o=scene.children.pop(); o.traverse&&o.traverse(x=>{ if(x.geometry) x.geometry.dispose(); }); }
    disp.splice(0).forEach(m=>{ if(m.map) m.map.dispose(); m.dispose(); }); carObj=null; carK=''; chev=null; scroll=null; }
  /* شريط أسفلت/علامة مفرود على الأرض: يبدأ من نقطة (x,z) في اتجاه زاوية a (0 = قدّام، + يمين) */
  function strip(a,start,len,w,y,mat,off,parent){ const g=new T.PlaneGeometry(w,len); g.rotateX(-Math.PI/2); g.translate(off||0,0,-(start+len/2));
    const m=new T.Mesh(g,mat); m.rotation.y=-a*D2R; m.position.y=y; (parent||scene).add(m); return m; }
  const U=(a,r)=>[Math.sin(a*D2R)*r,-Math.cos(a*D2R)*r];
  function boxAt(w,h,d,mat,x,y,z,ry){ const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); if(ry) m.rotation.y=ry; scene.add(m); return m; }
  function laneArrowGeo(kind){ const s=new T.Shape();
    if(kind==='right'||kind==='left'){ const k=kind==='right'?1:-1; s.moveTo(-.2,2.2); s.lineTo(.2,2.2); s.lineTo(.2,.15); s.lineTo(.2+.7*k,.15); s.lineTo(.2+.7*k,.55); s.lineTo(1.35*k,-.1); s.lineTo(.2+.7*k,-.75); s.lineTo(.2+.7*k,-.35); s.lineTo(-.2,-.35); s.lineTo(-.2,2.2);
      if(k<0){ /* اتجاه الرسم اتعكس */ } }
    else if(kind==='uturn'){ s.moveTo(.6,2.2); s.lineTo(1,2.2); s.lineTo(1,-.3); s.quadraticCurveTo(1,-1.1,.2,-1.1); s.quadraticCurveTo(-.6,-1.1,-.6,-.3); s.lineTo(-.6,.3); s.lineTo(-1,.3); s.lineTo(-.4,1.1); s.lineTo(.2,.3); s.lineTo(-.2,.3); s.lineTo(-.2,-.3); s.quadraticCurveTo(-.2,-.7,.2,-.7); s.quadraticCurveTo(.6,-.7,.6,-.3); s.lineTo(.6,2.2); }
    else { s.moveTo(-.2,2.2); s.lineTo(.2,2.2); s.lineTo(.2,-.2); s.lineTo(.62,-.2); s.lineTo(0,-1.5); s.lineTo(-.62,-.2); s.lineTo(-.2,-.2); s.lineTo(-.2,2.2); }
    const g=new T.ShapeGeometry(s); g.rotateX(Math.PI/2); return g; } /* السن ناحية -z */
  function tube(pts,rad,mat,seg){ const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],p[2])),false,'centripetal'); return [c,new T.Mesh(new T.TubeGeometry(c,seg||90,rad,14,false),mat)]; }
  function bigArrow(pts){
    arrowMat=keep(new T.MeshStandardMaterial({color:LC(P.acc),emissive:LC(P.accE),emissiveIntensity:.5,roughness:.3,metalness:.15,clippingPlanes:[clip]}));
    const wm=B('#ffffff',{side:T.BackSide,clippingPlanes:[clip]});
    const [c,m]=tube(pts,.62,arrowMat); scene.add(m); scene.add(tube(pts,.86,wm)[1]);
    const end=c.getPoint(1), tan=c.getTangent(1); const hg=new T.ConeGeometry(1.75,3.4,28);
    const h=new T.Mesh(hg,arrowMat); h.position.copy(end).addScaledVector(tan,1.4); h.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tan); scene.add(h);
    const ho=new T.Mesh(new T.ConeGeometry(2.05,3.95,28),wm); ho.position.copy(h.position); ho.quaternion.copy(h.quaternion); scene.add(ho);
    /* ضل السهم على الأسفلت عشان يبان طاير فوق الطريق */
  }
  let base0=()=>0;
  /* السهم بيبدأ من قدّام العربية بالظبط (الجزء اللي ورا العربية مش بيترسم) */
  const clip=new T.Plane(new T.Vector3(0,0,-1),0); R.localClippingEnabled=true;
  function zebra(a,at,w){ for(let k=-w/2+.6;k<w/2-.3;k+=1.1) strip(a,at,3.2,.55,.025,lineM(),k); }
  let _line=null; const lineM=()=>_line||(_line=B(P.line,{side:T.DoubleSide}));
  /* بلوكات مباني وشجر بين الشوارع (بنتأكد إنها مش فوق أي طريق) */
  function city(roads,seed,elev){ let sd=seed||7; const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
    const clearOf=(x,z,r)=>roads.every(o=>{ const dx=Math.sin(o.a*D2R), dz=-Math.cos(o.a*D2R); const t=Math.max(o.s||0,Math.min(o.e||400,x*dx+z*dz)); const px=dx*t-x+(o.ox||0)*Math.cos(o.a*D2R), pz=dz*t-z+(o.ox||0)*Math.sin(o.a*D2R); return Math.hypot(px,pz)>o.w/2+r; });
    const geo=new T.BoxGeometry(1,1,1); geo.translate(0,.5,0); const mat=M('#ffffff',{roughness:.82}); const N=170; const im=new T.InstancedMesh(geo,mat,N); let n=0;
    const mx=new T.Matrix4(), col=new T.Color(); const pal4=P.bld.map(c=>LC(c));
    for(let tries=0;tries<1400&&n<N;tries++){ const x=(rnd()*2-1)*170, z=-260+rnd()*430; const w=9+rnd()*13, d=9+rnd()*12, h=7+Math.pow(rnd(),1.6)*36;
      if(!clearOf(x,z,Math.max(w,d)*.72+3.5)) continue; mx.makeScale(w,h,d); mx.setPosition(x,0,z); im.setMatrixAt(n,mx); im.setColorAt(n,pal4[Math.floor(rnd()*4)]); n++; }
    im.count=n; im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true; scene.add(im);
    /* شجر على الرصيف */
    const tr=new T.InstancedMesh(new T.IcosahedronGeometry(1.7,1),M(P.grass,{roughness:1}),140), st=new T.InstancedMesh(new T.CylinderGeometry(.18,.24,2.2,6),M('#6b5a48'),140); let m2=0;
    for(const o of roads){ if(o.noTrees) continue; for(let t=(o.s||0)+12;t<Math.min(o.e||200,200)&&m2<140;t+=13+rnd()*6) for(const sgn of [-1,1]){ if(m2>=140) break;
      const off=(o.ox||0)+sgn*(o.w/2+2.2), x=Math.sin(o.a*D2R)*t+Math.cos(o.a*D2R)*off, z=-Math.cos(o.a*D2R)*t+Math.sin(o.a*D2R)*off;
      if(!clearOf(x,z,1.6)) continue; mx.makeTranslation(x,(elev||0)*0+3.2,z); tr.setMatrixAt(m2,mx); mx.makeTranslation(x,1.1,z); st.setMatrixAt(m2,mx); m2++; } }
    tr.count=st.count=m2; tr.instanceMatrix.needsUpdate=st.instanceMatrix.needsUpdate=true; scene.add(tr); scene.add(st); }
  /* لافتة خضرا مصري فوق الطريق */
  function gantry(z,W,cx,title,sub,y0){ y0=y0||0; const post=M('#9aa1ab',{metalness:.5,roughness:.4});
    boxAt(.35,7.4,.35,post,cx-W/2-1,y0+3.7,z); boxAt(.35,7.4,.35,post,cx+W/2+1,y0+3.7,z); boxAt(W+2.4,.35,.35,post,cx,y0+7.2,z);
    const tex=textTex(sub?[title,sub]:[title],{bg:'#0d6b3b',size:sub?86:104}); keep({dispose(){},map:tex});
    const bw=Math.min(W+1.5,16), board=new T.Mesh(new T.PlaneGeometry(bw,bw/4),keep(new T.MeshBasicMaterial({map:tex}))); board.position.set(cx,y0+7.2+bw/8-.6,z+.25); scene.add(board);
    const back=new T.Mesh(new T.PlaneGeometry(bw,bw/4),B('#0a4f2c')); back.rotation.y=Math.PI; back.position.copy(board.position); back.position.z-=.05; scene.add(back); }

  function build(d){
    clear(); desc=d; P=pal(); _line=null; arrowMat=null;
    if(!env||envNight!==P.night){ if(env) env.dispose(); env=makeEnv(R,P.night); envNight=P.night; }
    const sky=document.createElement('canvas'); sky.width=2; sky.height=256; const sg=sky.getContext('2d'); const gr=sg.createLinearGradient(0,0,0,256); gr.addColorStop(0,P.sky[0]); gr.addColorStop(.6,P.sky[1]); gr.addColorStop(1,P.sky[2]); sg.fillStyle=gr; sg.fillRect(0,0,2,256);
    const st=new T.CanvasTexture(sky); st.encoding=T.sRGBEncoding; keep({dispose(){ st.dispose(); }}); scene.background=st; scene.fog=new T.Fog(P.fog,170,420);
    scene.add(new T.HemisphereLight(P.night?'#9fb2d9':'#eaf2ff',P.night?'#15171c':'#6d675e',P.night?.5:.55));
    /* شمس بضل حقيقي: الكباري والمباني والسهم بيرموا ضلهم على الأرض فتبان مرفوعة */
    const sun=new T.DirectionalLight(P.night?'#c8d4ff':'#fff3e0',P.night?.6:1.35); sun.position.set(-70,120,50); sun.target.position.set(0,0,-30); scene.add(sun); scene.add(sun.target);
    sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); const sc=sun.shadow.camera; sc.left=-130; sc.right=130; sc.top=150; sc.bottom=-150; sc.near=10; sc.far=420; sun.shadow.bias=-.0008; sun.shadow.normalBias=.4;
    const asph=M(P.asph,{roughness:.95}), asph2=M(P.asph2,{roughness:.9}), walk=M(P.walk), ground=M(P.ground,{roughness:1}), white=lineM();
    const hiM=B(P.acc,{transparent:true,opacity:.32,depthWrite:false}), hiArrow=B(P.acc2,{side:T.DoubleSide}), curbM=M('#b9bec6');
    const n=Math.max(1,Math.min(6,(d.lanes||[]).length||3)), LW=3.5, W=n*LW, lx=i=>-W/2+LW*(i+.5);
    const lanes=d.lanes&&d.lanes.length?d.lanes:Array.from({length:n},()=>({i:'straight',v:true}));
    const ch=lanes.map((l,i)=>l.v?i:-1).filter(i=>i>=0); const cx=ch.length?(lx(ch[0])+lx(ch[ch.length-1]))/2:0;
    const k=d.kind, br=d.bridge, H=7.5; const up=br==='up', down=br==='down', under=br==='under';
    const bs=d.bside==='left'?-1:(d.bside==='right'?1:0);
    base=down?H:0; base0=()=>0; carX=cx;
    const roads=[];
    const ring=k==='round'?d.ring:null, Rr=ring?Math.max(13,Math.min(24,ring.r||16)):0;
    const r0=ring?Rr+4.5:(k==='straight'?0:Math.max(W,12)/2+2.5);
    { const gm=new T.Mesh(new T.PlaneGeometry(1400,1400).rotateX(-Math.PI/2),ground); gm.position.set(0,-.08,-200); scene.add(gm); }
    /* الطريق اللي إنت جاي عليه: حاراتك + جزيرة نص صفرا وسودا + الاتجاه التاني */
    const zEnd=k==='straight'||up||under||down?-420:0;
    const yA=down?H:0;
    const app=new T.Group(); app.position.y=yA; scene.add(app);
    /* z من +260 لحد التقاطع (أو لآخر الطريق) */
    const zA0=260, zA1=ring?Rr+3:(zEnd||(k==='straight'?-420:r0*0)); const aLen=zA0-zA1, aMid=(zA0+zA1)/2;
    const flat=(w,len,mat,x,y,z,par)=>{ const g=new T.PlaneGeometry(w,len); g.rotateX(-Math.PI/2); const m=new T.Mesh(g,mat); m.position.set(x,y,z); (par||scene).add(m); return m; };
    flat(W+1.2,aLen,asph,0,0,aMid,app);
    const med=-W/2-1.25; const mt=stripeTex(); mt.repeat.set(aLen/1.2,1); keep({dispose(){ mt.dispose(); }});
    const medM=keep(new T.MeshStandardMaterial({map:mt,roughness:.8})); const mb=new T.Mesh(new T.BoxGeometry(1.1,.32,aLen),[curbM,curbM,M(P.grass),curbM,medM,medM]); mb.position.set(med,.16,aMid); app.add(mb);
    flat(7.6,aLen,asph,med-4.4,0,aMid,app);
    roads.push({a:180,s:ring?Rr:0,e:260,w:W+22,ox:4,noTrees:true});
    flat(3.2,aLen,walk,W/2+2.2,.12,aMid,app); boxAt(.25,.22,aLen,curbM,W/2+.6,.11+yA,aMid);
    /* خطوط الحارات (متقطعة) والحواف */
    const dash=new T.Group(); app.add(dash); scroll=dash;
    for(let i=1;i<n;i++) for(let z=zA0;z>zA1+2;z-=9) flat(.15,3,white,-W/2+LW*i,.02,z-1.5,dash);
    flat(.16,aLen,white,-W/2+.2,.02,aMid,app); flat(.16,aLen,white,W/2-.2,.02,aMid,app);
    for(let z=zA0;z>zA1;z-=9) flat(.13,3,white,med-4.4,.02,z-1.5,dash);
    /* أسهم الحارات مرسومة على الأسفلت، والحارات الصح متلوّنة */
    const near=k!=='straight';
    if(near){ const stopZ=r0+5.5; flat(W,.5,white,0,.025,stopZ,app); if(!down) zebra(180,r0+.8,W+.01);
      lanes.forEach((l,i)=>{ for(const z of [stopZ+8,stopZ+34]){ const m=new T.Mesh(laneArrowGeo(l.i),l.v?hiArrow:white); m.position.set(lx(i),.03,z); m.scale.setScalar(1.15); app.add(m); } });
      lanes.forEach((l,i)=>{ if(l.v) flat(LW-.3,aLen-(stopZ-zA1),hiM,lx(i),.028,(zA0+stopZ)/2,app); }); }
    /* ===== التقاطع نفسه ===== */
    if(k==='turn'||k==='uturn'){
      const arms=(d.arms||[]).filter(o=>Math.abs(Math.abs(o.a)-180)>8);
      const disc=new T.Mesh(new T.CircleGeometry(r0+1.5,40).rotateX(-Math.PI/2),asph); disc.position.y=.001; scene.add(disc);
      for(const o of arms){ const w=o.w||12; strip(o.a,r0-1,240,w,0,asph); strip(o.a,r0+3,230,.15,.02,white); zebra(o.a,r0+.6,w);
        strip(o.a,r0+6,230,3.2,.12,walk,w/2+1.8); strip(o.a,r0+6,230,3.2,.12,walk,-w/2-1.8); roads.push({a:o.a,s:0,e:260,w:w+7}); }
      const out=arms.find(o=>o.out)||{a:k==='uturn'?180:0};
      if(k==='uturn'){ const ox=med-4.4; bigArrow([[cx,1.4,140],[cx,1.4,r0+14],[cx-1,1.4,r0+1],[ (cx+ox)/2,1.4,r0-6],[ox+.4,1.4,r0+1],[ox,1.4,r0+16],[ox,1.4,r0+40]]); }
      else { const ea=out.a, e1=U(ea,r0+8), e2=U(ea,r0+34), rx=Math.cos(ea*D2R)*2.4, rz=Math.sin(ea*D2R)*2.4;
        bigArrow([[cx,1.4,140],[cx,1.4,r0+12],[cx*.4,1.4,r0*.25+2],[e1[0]+rx,1.4,e1[1]+rz],[e2[0]+rx,1.4,e2[1]+rz]]); }
    } else if(ring){
      const ringM=new T.Mesh(new T.RingGeometry(Rr-4.5,Rr+4.5,72).rotateX(-Math.PI/2),asph); ringM.position.y=.001; scene.add(ringM);
      const isl=new T.Mesh(new T.CylinderGeometry(Rr-4.5,Rr-4.3,.35,64),M(P.grass,{roughness:1})); isl.position.y=.17; scene.add(isl);
      const curb=new T.Mesh(new T.TorusGeometry(Rr-4.5,.14,6,72),curbM); curb.rotation.x=Math.PI/2; curb.position.y=.3; scene.add(curb);
      /* مسلّة صغيرة في نص الميدان (لمسة مصري) */
      const sand=M('#d9c08f',{roughness:.7}); const ob=new T.Mesh(new T.CylinderGeometry(.55,.95,9,4),sand); ob.rotation.y=Math.PI/4; ob.position.y=4.8; scene.add(ob);
      const tip=new T.Mesh(new T.ConeGeometry(.62,1.3,4),M('#e8c770',{metalness:.6,roughness:.3})); tip.rotation.y=Math.PI/4; tip.position.y=9.95; scene.add(tip);
      for(let t=0;t<360;t+=9){ const g=new T.PlaneGeometry(.14,2.2); g.rotateX(-Math.PI/2); const m=new T.Mesh(g,white); m.position.set(Math.sin(t*D2R)*Rr,.02,-Math.cos(t*D2R)*Rr); m.rotation.y=-(t+90)*D2R; scene.add(m); }
      const arms=ring.arms||[]; let num=0;
      for(const o of arms){ strip(o.p,Rr+3.5,240,12,0,asph); strip(o.p,Rr+7,230,.15,.02,white); zebra(o.p,Rr+5,12);
        strip(o.p,Rr+9,230,3.2,.12,walk,7.8); strip(o.p,Rr+9,230,3.2,.12,walk,-7.8); roads.push({a:o.p,s:0,e:260,w:19}); }
      /* أرقام المخارج بالترتيب اللي بتعدّي عليه (عكس عقارب الساعة) */
      const ord=arms.slice().sort((a,b)=>((180-a.p)%360+360)%360-((180-b.p)%360+360)%360);
      for(const o of ord){ num++; const s=numSprite(num,o.exit?P.acc:'#6b7480',o.exit); const q=U(o.p,Rr+15); s.position.set(q[0],o.exit?6:4.2,q[1]); scene.add(s); }
      const ex=arms.find(o=>o.exit)||{p:0}; let trav=((180-ex.p)%360+360)%360; if(trav<20) trav+=360;
      const pts=[[cx,1.4,140],[cx,1.4,Rr+14],[2.5,1.4,Rr+4]]; for(let t=160;t>=180-trav+18;t-=10){ const q=U(t,Rr); pts.push([q[0],1.4,q[1]]); }
      const e1=U(ex.p,Rr+9), e2=U(ex.p,Rr+34), rx=Math.cos(ex.p*D2R)*2.6, rz=Math.sin(ex.p*D2R)*2.6; pts.push([e1[0]+rx,1.4,e1[1]+rz],[e2[0]+rx,1.4,e2[1]+rz]); bigArrow(pts);
    } else if(up||under||down){
      /* كوبري: سطح مرفوع على أعمدة، وطلعة/نزلة على جنب */
      const rw=8, rampL=70, deckM=M(P.deck,{roughness:.75}), para=M(P.night?'#8d939c':'#f4f5f7',{roughness:.5}), pil=M(P.night?'#5d636d':'#7d848e');
      const bx=up||under?(bs?bs*(W/2-rw/2+.4):0):0;
      if(up||under){ /* الطلعة بتبدأ من الأرض عند z=+40 لحد ارتفاع H عند z=-30، والكوبري يكمّل لقدّام */
        const z0=22, z1=z0-rampL; const ramp=new T.Mesh(new T.BoxGeometry(rw,.9,Math.hypot(rampL,H)),deckM); ramp.position.set(bx,H/2-.2,(z0+z1)/2); ramp.rotation.x=Math.atan2(H,rampL); scene.add(ramp);
        const rtop=new T.Mesh(new T.PlaneGeometry(rw-.4,Math.hypot(rampL,H)).rotateX(-Math.PI/2),up?asph2:asph); rtop.position.set(bx,H/2+.27,(z0+z1)/2); rtop.rotation.x=Math.atan2(H,rampL); scene.add(rtop);
        for(const sx of [-1,1]){ const w=new T.Mesh(new T.BoxGeometry(.3,1,Math.hypot(rampL,H)),para); w.position.set(bx+sx*(rw/2-.15),H/2+.7,(z0+z1)/2); w.rotation.x=Math.atan2(H,rampL); scene.add(w); }
        boxAt(rw,1.2,400,deckM,bx,H-.6,z1-200); flat(rw-.4,400,up?asph2:asph,bx,H+.01,z1-200);
        for(const sx of [-1,1]) boxAt(.3,1,400,para,bx+sx*(rw/2-.15),H+.5,z1-200);
        for(let z=z1-6;z>-420;z-=24) boxAt(1.6,H-.6,1.6,pil,bx,(H-.6)/2,z);
        for(let z=z1;z>-420;z-=9) flat(.14,3,white,bx,H+.03,z-1.5);
        if(up){ base0=p=>p[2]<z0&&p[2]>z1?H*(z0-p[2])/rampL:(p[2]<=z1?H:0); const rz=z0+10;
          void rz; bigArrow([[cx,1.4,140],[cx,1.4,50],[bx,1.6,z0+12],[bx,2.0,z0-6],[bx,1.4+H*.55,(z0+z1)/2],[bx,1.4+H,z1-4],[bx,1.4+H,z1-40]]); }
        else { const gx=bs>0?-W/2+LW*.5:W/2-LW*.5;
          bigArrow([[cx,1.4,140],[cx,1.4,50],[gx,1.4,32],[gx,1.4,0],[gx,1.4,-40],[gx,1.4,-80]]); }
      } else { /* إنت فوق الكوبري: نزلة على جنب لتحت، والكوبري يكمّل */
        const s=bs||1, rx=s*(W/2+rw/2+1.2), z0=30, z1=z0-rampL;
        boxAt(W+1.4,1.2,260+30,deckM,0,H-.66,(260-30)/2); for(let z=250;z>-30;z-=24) boxAt(1.6,H-.6,1.6,pil,0,(H-.6)/2,z);
        boxAt(W+1.4,1.2,390,deckM,0,H-.66,-30-195); flat(W,390,asph,0,H+.01,-30-195); for(let z=-30;z>-420;z-=24) boxAt(1.6,H-.6,1.6,pil,0,(H-.6)/2,z);
        for(const sx of [-1,1]) boxAt(.3,1,680,para,sx*(W/2+.55),H+.5,-80);
        const ramp=new T.Mesh(new T.BoxGeometry(rw,.9,Math.hypot(rampL,H)),deckM); ramp.position.set(rx,H/2-.2,(z0+z1)/2); ramp.rotation.x=-Math.atan2(H,rampL); scene.add(ramp);
        const rtop=new T.Mesh(new T.PlaneGeometry(rw-.4,Math.hypot(rampL,H)).rotateX(-Math.PI/2),asph2); rtop.position.set(rx,H/2+.27,(z0+z1)/2); rtop.rotation.x=-Math.atan2(H,rampL); scene.add(rtop);
        flat(rw,60,asph2,rx,H+.01,z0+30); flat(14,420,asph,rx+s*3,0,z1-200); /* الشارع اللي تحت */
        flat(16,600,asph,0,0,-60); /* شارع تحت الكوبري */
        base0=p=>p[2]>z0?H:(p[2]<z1?0:H*(p[2]-z1)/rampL);
        bigArrow([[cx,H+1.4,140],[cx,H+1.4,z0+40],[rx,H+1.4,z0+8],[rx,H*.55+1.4,(z0+z1)/2],[rx,1.4,z1-6],[rx+s*3,1.4,z1-40]]); }
      roads.push({a:0,s:-40,e:420,w:Math.max(W+20,30)});
    } else if(k==='fork'){
      const s=d.side==='left'?-1:1, rx=s*(W/2+3.6);
      flat(7,120,asph,rx,0,40-60); const g=new T.PlaneGeometry(8,140); g.rotateX(-Math.PI/2); g.translate(0,0,-70); const m=new T.Mesh(g,asph); m.rotation.y=-s*24*D2R; m.position.set(rx,0,-18); scene.add(m);
      flat(W+1.2,400,asph,0,0,-220);
      roads.push({a:0,s:0,e:420,w:W+18},{a:s*24,s:0,e:300,w:16,ox:rx});
      const e=[rx+Math.sin(s*24*D2R)*60,-18-Math.cos(24*D2R)*60];
      bigArrow([[cx,1.4,140],[cx,1.4,40],[rx,1.4,10],[rx+s*4,1.4,-22],[e[0],1.4,e[1]]]);
    } else if(k==='arrive'){
      const pin=new T.Group(); const pm=M(P.acc,{emissive:LC(P.accE),emissiveIntensity:.4,roughness:.35});
      const sp=new T.Mesh(new T.SphereGeometry(2.2,32,24),pm); sp.position.y=7; pin.add(sp); const cn=new T.Mesh(new T.ConeGeometry(1.5,4.2,32),pm); cn.rotation.x=Math.PI; cn.position.y=4.1; pin.add(cn);
      const dot=new T.Mesh(new T.SphereGeometry(.9,20,14),B('#ffffff')); dot.position.set(0,7,1.6); pin.add(dot); pin.position.set(W/2+3,0,-6); scene.add(pin);
      flat(W+1.2,300,asph,0,0,-150); roads.push({a:0,s:0,e:300,w:W+14});
      bigArrow([[cx,1.4,140],[cx,1.4,20],[W/2-1.2,1.4,-2]]);
    } else { /* على طول */
      roads.push({a:0,s:-20,e:420,w:W+18});
      bigArrow([[cx,1.4,140],[cx,1.4,40],[cx,1.4,-10],[cx,1.4,-60]]);
    }
    if(d.sign&&near&&!(up||under||down)) gantry(r0+12,W,0,d.sign,d.signSub,0);
    city(roads,(d.seed||7));
    scene.traverse(o=>{ if(!o.isMesh) return; const t=o.geometry&&o.geometry.type||''; const flat=/Plane|Ring|Circle|Shape/.test(t);
      o.receiveShadow=true; o.castShadow=!flat&&!(o.material&&o.material.transparent); });
    if(d.lc){ /* تغيير الحارة: أسهم على الأسفلت بتشاور ناحية الحارة المطلوبة */
      chev=new T.Group(); const s=d.lc==='right'?1:-1; const cg=new T.Shape(); cg.moveTo(-1.1,.9); cg.lineTo(0,-.4); cg.lineTo(1.1,.9); cg.lineTo(1.1,.1); cg.lineTo(0,-1.2); cg.lineTo(-1.1,.1); cg.lineTo(-1.1,.9);
      const geo=new T.ShapeGeometry(cg); geo.rotateX(Math.PI/2);
      for(let i=0;i<3;i++){ const m=new T.Mesh(geo,keep(new T.MeshBasicMaterial({color:LC(P.acc2),transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}))); m.rotation.y=-s*38*D2R; m.position.set(s*i*1.3,base+.06,-i*3.4); m.userData.i=i; chev.add(m); }
      scene.add(chev); }
    laneSide=d.lc||null;
    setCar(); dirty=true; fade=0;
  }
  let carPref={shape:'sport',color:'pearl'};
  function setCar(){ const k=carPref.shape+carPref.color; if(carObj&&carK===k) return; if(carObj){ scene.remove(carObj); carObj.traverse(x=>{ if(x.geometry) x.geometry.dispose(); if(x.material) x.material.dispose(); }); }
    carObj=makeCar(carPref.shape,carPref.color,env); carK=k; scene.add(carObj); dirty=true; }
  function frame(t){
    raf=0; if(!visible) return;
    const dt=Math.min(.1,(t-(last||t))/1000); last=t; let anim=false;
    if(Math.abs(dTgt-dCur)>.05){ dCur+=(dTgt-dCur)*Math.min(1,dt*2.4); anim=true; }
    if(scroll&&desc&&desc.kind==='straight'&&spd>2&&!reduce){ scroll.position.z=(scroll.position.z+spd/3.6*dt*.6)%9; anim=true; }
    if(arrowMat&&!reduce){ arrowMat.emissiveIntensity=.42+.28*Math.sin(t/360); anim=true; }
    if(chev&&!reduce){ chev.children.forEach(m=>{ m.material.opacity=.25+.75*Math.max(0,Math.sin(t/260-m.userData.i*.9)); }); anim=true; }
    if(fade<1){ fade=Math.min(1,fade+dt*4); R.domElement.style.opacity=String(.35+.65*fade); anim=true; }
    const z=dCur, yb=base0([0,0,z])||base;
    if(carObj){ carObj.position.set(carX,yb,z); const s=carObj.userData.L>4.8?1.05:1.15; carObj.scale.setScalar(s); }
    clip.constant=z-2.6;
    if(chev) chev.position.set(carX+(laneSide==='right'?1.8:-1.8),yb,z-12);
    /* في الكباري الكاميرا أوطى شوية عشان الارتفاع يبان */
    const brg=desc&&desc.kind==='bridge', ch=brg?8:11, lz=Math.min(z-(brg?40:36),-10); lookZ+= (lz-lookZ)*Math.min(1,dt*3);
    cam.position.set(carX*.5,yb+ch,z+19); cam.lookAt(carX*.2,yb+(brg?1.5:0),lookZ);
    if(anim||dirty){ R.render(scene,cam); dirty=false; }
    raf=requestAnimationFrame(frame);
  }
  return {
    set(d){ const k=JSON.stringify(d); if(k===key) return false; key=k; build(d); return true; },
    progress(toTurn,kmh){ spd=kmh||0; const near=desc&&desc.kind!=='straight'; dTgt=near?15+Math.min(Math.max(toTurn,0),300)*.27:44; },
    car(p){ carPref=Object.assign({},carPref,p); if(desc) setCar(); },
    show(on){ visible=on; R.domElement.style.display=on?'block':'none'; if(on&&!raf){ last=0; dirty=true; raf=requestAnimationFrame(frame); } },
    snapshot(){ R.render(scene,cam); return R.domElement; },
    get desc(){ return desc; },
    _dbg(f){ return f({scene,cam,R,T}); }
  };
}

/* ================= عربيتك على الخريطة (طبقة three.js جوه MapLibre) ================= */
function carLayer(map){
  let R=null, scene=null, cam=null, car=null, pref={shape:'sport',color:'pearl'}, env=null, envN=null;
  let A=null, Bt=null, t0=0, dur=900, on=false;
  const lerpA=(a,b,t)=>{ let d=((b-a)%360+540)%360-180; return a+d*t; };
  function state(now){ if(!Bt) return null; const t=Math.min(1,(now-t0)/dur); if(!A||t>=1) return Bt; return {lng:A.lng+(Bt.lng-A.lng)*t,lat:A.lat+(Bt.lat-A.lat)*t,h:lerpA(A.h,Bt.h,t)}; }
  function rebuild(){ if(!scene) return; if(car){ scene.remove(car); car.traverse(x=>{ if(x.geometry) x.geometry.dispose(); if(x.material) x.material.dispose(); }); }
    const night=document.documentElement.dataset.theme!=='day'; if(!env||envN!==night){ try{ env&&env.dispose(); env=makeEnv(R,night); }catch(e){ env=null; } envN=night; }
    car=makeCar(pref.shape,pref.color,env); scene.add(car); map.triggerRepaint(); }
  const layer={id:'mishwar-car',type:'custom',renderingMode:'3d',
    onAdd(m,gl){ try{ R=new T.WebGLRenderer({canvas:m.getCanvas(),context:gl,antialias:true}); R.autoClear=false; R.outputEncoding=T.sRGBEncoding; }catch(e){ R=null; return; }
      scene=new T.Scene(); cam=new T.Camera();
      scene.add(new T.HemisphereLight('#f2f6ff','#5a544c',.85)); const s=new T.DirectionalLight('#ffffff',1.0); s.position.set(-.4,1,.6); scene.add(s);
      rebuild(); R.resetState(); },
    render(gl,args){ window.__carF=(window.__carF||0)+1; if(!R||!car||!on) return; const now=performance.now(), st=state(now); if(!st) return; window.__carD=(window.__carD||0)+1;
      const mc=maplibregl.MercatorCoordinate.fromLngLat([st.lng,st.lat],0), z=map.getZoom();
      const mpp=40075016.686*Math.cos(st.lat*D2R)/(512*Math.pow(2,z)); const want=(window.innerWidth<500?52:60)*mpp/car.userData.L; const k=Math.max(1,want);
      const s=mc.meterInMercatorCoordinateUnits()*k;
      const mat=args&&args.modelViewProjectionMatrix?args.modelViewProjectionMatrix:(args&&args.defaultProjectionData?args.defaultProjectionData.mainMatrix:args);
      const l=new T.Matrix4().makeTranslation(mc.x,mc.y,mc.z).scale(new T.Vector3(s,-s,s)).multiply(new T.Matrix4().makeRotationX(Math.PI/2)).multiply(new T.Matrix4().makeRotationY(-st.h*D2R));
      cam.projectionMatrix=new T.Matrix4().fromArray(mat).multiply(l);
      R.resetState(); R.clearDepth(); R.render(scene,cam);
      if(now-t0<dur+50) map.triggerRepaint(); }
  };
  return {
    layer,
    add(){ if(!map.getLayer('mishwar-car')) try{ map.addLayer(layer); }catch(e){ return false; } on=true; map.triggerRepaint(); return !!R; },
    remove(){ on=false; try{ if(map.getLayer('mishwar-car')) map.removeLayer('mishwar-car'); }catch(e){} R=null; scene=null; car=null; },
    pos(lng,lat,h){ const now=performance.now(), cur=state(now); A=cur; const gap=Bt&&Bt.at?now-Bt.at:900; dur=Math.max(300,Math.min(1200,gap)); Bt={lng,lat,h:h||0,at:now}; t0=now; map.triggerRepaint(); },
    set(p){ pref=Object.assign({},pref,p); rebuild(); },
    theme(){ envN=null; rebuild(); },
    get ok(){ return !!R; }
  };
}

/* ================= الجراج: معاينة العربية بتلف ================= */
function garage(host){
  let R=null; try{ R=new T.WebGLRenderer({antialias:true,alpha:true}); }catch(e){ return null; }
  R.setPixelRatio(Math.min(2,devicePixelRatio||1)); R.outputEncoding=T.sRGBEncoding; R.toneMapping=T.ACESFilmicToneMapping; host.appendChild(R.domElement);
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(30,1,.1,100); let car=null, raf=0, ang=-.6, alive=true;
  const night=document.documentElement.dataset.theme!=='day'; const env=makeEnv(R,night);
  scene.add(new T.HemisphereLight('#ffffff','#666055',.9)); const s=new T.DirectionalLight('#ffffff',1.1); s.position.set(-3,6,4); scene.add(s);
  const fl=new T.Mesh(new T.CircleGeometry(4.2,64).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:LC(night?'#1c1d21':'#e9ebef'),roughness:.5,metalness:.1})); scene.add(fl);
  function size(){ const w=host.clientWidth||300,h=host.clientHeight||170; R.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); }
  size(); const ro=new ResizeObserver(size); ro.observe(host);
  function loop(t){ raf=0; if(!alive) return; ang+=.006; cam.position.set(Math.sin(ang)*8.2,3.1,Math.cos(ang)*8.2); cam.lookAt(0,.75,0); R.render(scene,cam); raf=requestAnimationFrame(loop); }
  raf=requestAnimationFrame(loop);
  return { set(shape,color){ if(car){ scene.remove(car); car.traverse(x=>{ if(x.geometry) x.geometry.dispose(); if(x.material) x.material.dispose(); }); } car=makeCar(shape,color,env); if(car.userData.L===5) car.scale.setScalar(.9); scene.add(car); },
    dispose(){ alive=false; cancelAnimationFrame(raf); ro.disconnect(); try{ R.dispose(); R.forceContextLoss(); }catch(e){} R.domElement.remove(); } };
}

window.MishwarNav3D={SHAPES,COLORS,makeCar,createJV,carLayer,garage};
})();
