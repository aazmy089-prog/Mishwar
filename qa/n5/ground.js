// The ground of the 3D view as one surface: every street joined into one sheet of asphalt with rounded corners, kerbs, pavements, and the
// islands between the streets (squares, medians, gaps where you turn back). It is worked out from the centre lines of the map, so it fits any place.
import * as THREE from './three.min.js';
import {Buf} from './buf.js';
const K=100,C=h=>new THREE.Color(h),up=[0,0,1];
const off=(paths,d,open,tol=14)=>{const c=new ClipperLib.ClipperOffset(2,tol),o=new ClipperLib.Paths();c.AddPaths(paths,ClipperLib.JoinType.jtRound,open?ClipperLib.EndType.etOpenRound:ClipperLib.EndType.etClosedPolygon);c.Execute(o,d*K);return o};
const clip=(a,b,op)=>{const c=new ClipperLib.Clipper(),o=new ClipperLib.Paths(),N=ClipperLib.PolyFillType.pftNonZero;c.AddPaths(a,ClipperLib.PolyType.ptSubject,true);if(b)c.AddPaths(b,ClipperLib.PolyType.ptClip,true);c.Execute(ClipperLib.ClipType[op],o,N,N);return ClipperLib.Clipper.CleanPolygons(o,5)};
const tree=(a,b,op)=>{const c=new ClipperLib.Clipper(),t=new ClipperLib.PolyTree(),N=ClipperLib.PolyFillType.pftNonZero;c.AddPaths(a,ClipperLib.PolyType.ptSubject,true);if(b)c.AddPaths(b,ClipperLib.PolyType.ptClip,true);c.Execute(ClipperLib.ClipType[op],t,N,N);return ClipperLib.JS.PolyTreeToExPolygons(t)};
const area=p=>Math.abs(ClipperLib.Clipper.Area(p))/K/K;
export function ground(roads,{keep,ring}){
 const by={};for(const[p,hw]of roads)(by[hw]=by[hw]||[]).push(p.map(e=>({X:Math.round(e[0]*K),Y:Math.round(e[1]*K)})));
 let all=[],wide=[];for(const h in by){const o=off(by[h],+h,true);all=all.concat(o);if(+h>=2.7)wide=wide.concat(o)}
 const U=clip(all,null,'ctUnion'),holes=U.filter(p=>!ClipperLib.Clipper.Orientation(p)),isl=[];
 // small holes are islands: soften their corners. Holes with houses in them are blocks and stay pavement
 for(const h of holes){const a=area(h);const hp=h.map(q=>[q.X/K,q.Y/K]);if(a>9000||a<5||keep(hp)||!ring(hp))continue;const r=h.slice().reverse();let o=off(off([r],-1.300),1.050);if(!o.length)o=off(off([r],-.5),.25);for(const q of o)if(area(q)>3){q.st=1;isl.push(q)}}
 // fill the sharp inner corners where streets meet, as a real kerb does
 // lanes between houses have tight corners, wider streets sweep round
 const Uw=clip(wide,null,'ctUnion'),Vw=off(off(Uw,4.5,false,4),-4.5,false,4),V=clip(off(off(U,1.200,false,4),-1.200,false,4),Vw,'ctUnion');
 // a long narrow strip that this fills between two streets is no corner: it is a median that runs out of the picture
 for(const c of tree(V,U.filter(p=>ClipperLib.Clipper.Orientation(p)),'ctDifference')){if(area(c.outer)<110)continue;const hp=c.outer.map(q=>[q.X/K,q.Y/K]);if(keep(hp))continue;const st=ring(hp)?1:0;for(const o of off(off([c.outer],-.7),.45))if(area(o)>20){o.st=st;isl.push(o)}}
 const A=tree(V,isl.length?isl:null,'ctDifference');
 return{A,isl,V,Vw}}
export function paint(g,{A,isl,V,Vw},{near,mats,plants,O}){
 const xy=p=>p.map(q=>[q.X/K,q.Y/K]),flat=(b,ex,z,c)=>{for(const e of ex){const o=e.outer.map(q=>new THREE.Vector2(q.X/K,q.Y/K)),h=(e.holes||[]).map(h=>h.map(q=>new THREE.Vector2(q.X/K,q.Y/K)));if(o.length<3)continue;const P=o.concat(...h);for(const[i,j,k]of THREE.ShapeUtils.triangulateShape(o,h))b.tri([P[i].x,P[i].y,z],[P[j].x,P[j].y,z],[P[k].x,P[k].y,z],c,null,null,null,up)}};
 const ab=new Buf(),pb=new Buf(),kb=new Buf(),gb=new Buf(),pt=[new Buf(),new Buf()],W=C('#fff'),grey=C('#e3dfd5'),wh=C('#f7f7f2'),bl=C('#34373b'),gr=C('#9fb983'),ea=C('#9a8a6c');
 flat(ab,A,.02,W);
 // pavement beside the streets
 const SW=tree(clip(off(Vw,2.6),off(V,.35),'ctUnion'),V,'ctDifference');flat(pb,SW,.16,W);
 // kerbs: a step up all along the edge of the asphalt, striped on the islands
 const kerb=(p,stripe)=>{const q=xy(p),n=q.length;let run=0;for(let i=0;i<n;i++){const a=q[i],e=q[(i+1)%n],l=Math.hypot(e[0]-a[0],e[1]-a[1]);if(l<.02||!near(a,stripe?190:240))continue;const x=(e[0]-a[0])/l,y=(e[1]-a[1])/l,N=stripe?Math.max(1,Math.ceil(l/1.500)):1;for(let j=0;j<N;j++){const u=l*j/N,v=l*(j+1)/N,c=stripe?(Math.floor((run+u)/3)&1?bl:wh):grey,P=(s,o,z)=>[a[0]+x*s+y*o,a[1]+y*s-x*o,z],h=stripe?.5:.2,w=stripe?.5:.55;kb.quad(P(u,0,0),P(v,0,0),P(v,0,h),P(u,0,h),c,0,0,1,1,[-y,x,0]);kb.quad(P(u,0,h),P(v,0,h),P(v,w,h),P(u,w,h),c,0,0,1,1,up)}run+=l}};
 for(const e of A){kerb(e.outer,false)}
 for(const e of A)for(const h of e.holes||[]){const c=h.reduce((s,q)=>[s[0]+q.X/h.length,s[1]+q.Y/h.length],[0,0]);kerb(h,isl.some(i=>i.st&&Math.abs(area(i)-area(h))<.05*area(h)+1&&Math.abs(i[0].X-c[0])<5e4&&ClipperLib.Clipper.PointInPolygon({X:Math.round(h[0].X),Y:Math.round(h[0].Y)},off([i],.3)[0]||i)!==0))}
 // what grows on an island depends on how wide it is
 let np=0;for(const p of isl){const a=area(p),q=xy(p);if(!q.some(e=>near(e,260)))continue;const inn=off([p],-.28);const wide=off([p],-2.900),big=wide.length>0&&a>150;flat(gb,inn.map(o=>({outer:o,holes:[]})),.42,big?gr:C('#cfc8b8'));
  if(big){for(const w of wide){const X=w.map(e=>e.X/K),Y=w.map(e=>e.Y/K),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),st=a>900?11:8;for(let x=Math.ceil(x0/st)*st;x<=x1;x+=st)for(let y=Math.ceil(y0/st)*st;y<=y1;y+=st){const jx=x+Math.sin(x*3.1+y)*1.600,jy=y+Math.cos(y*2.7+x)*1.600;if(np>70||!near([jx,jy],170)||!ClipperLib.Clipper.PointInPolygon({X:Math.round(jx*K),Y:Math.round(jy*K)},w))continue;np++;const t=Math.abs(Math.round(x*7+y*13))%5<3?0:1,H=t?5.5+Math.abs(Math.sin(x))*1.500:7+Math.abs(Math.cos(y))*2.500,R=t?H*.5:H/3;for(const an of[.4,.4+Math.PI/2]){const c=Math.cos(an)*R,s=Math.sin(an)*R;pt[t].quad([jx-c,jy-s,.4],[jx+c,jy+s,.4],[jx+c,jy+s,H],[jx-c,jy-s,H],W,0,0,1,1,[0,-.3,.95])}disc(gb,jx,jy,.7,.44,ea)}}}}
 function disc(b,x,y,r,z,c){for(let k=0;k<8;k++){const a=k*.7854,e=a+.7854;b.tri([x,y,z],[x+Math.cos(a)*r,y+Math.sin(a)*r,z],[x+Math.cos(e)*r,y+Math.sin(e)*r,z],c,null,null,null,up)}}
 const world=(b,s)=>{for(let i=0,j=0;i<b.p.length;i+=3,j+=2){b.u[j]=(b.p[i]+O[0])/s;b.u[j+1]=(b.p[i+1]+O[1])/s}};world(ab,5.2);world(pb,1.900);world(gb,4);
 const add=(b,m,o=0)=>{if(!b.p.length)return;const M=new THREE.Mesh(b.geo(),m);M.renderOrder=o;g.add(M)};add(ab,mats.road);add(pb,mats.pave);add(kb,mats.kerb);add(gb,mats.kerb);if(plants){add(pt[0],mats.palm);add(pt[1],mats.tree)}
 return{islands:isl.length,plants:np}}
