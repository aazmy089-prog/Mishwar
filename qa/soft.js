// draws the 3D view of the app without a graphics card, so that it can be looked at in a browser that has none
import * as THREE from '../web3d/three.min.js';
export const fake=()=>({shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},info:{render:{}},setPixelRatio(){},setSize(){},render(){}});
export function draw(cv,{S,cam,cut},w,h,top){cv.width=w;cv.height=h;const g=cv.getContext('2d'),I=g.createImageData(w,h),D=I.data,Z=new Float32Array(w*h).fill(1e9);S.updateMatrixWorld(true);
 let VP;if(top){const c=new THREE.OrthographicCamera(-top*w/h,top*w/h,top,-top,1,900);c.up.set(0,1,0);c.position.set(0,0,400);c.lookAt(0,0,0);c.updateMatrixWorld();VP=c.projectionMatrix.clone().multiply(c.matrixWorld.clone().invert())}else{cam.updateMatrixWorld(true);cam.updateProjectionMatrix();VP=cam.projectionMatrix.clone().multiply(cam.matrixWorld.clone().invert())}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=(y*w+x)*4,t=Math.min(1,y/h*2.6);D[o]=156+64*t;D[o+1]=195+36*t;D[o+2]=224+14*t;D[o+3]=255}
 const TX=new Map(),tex=m=>{if(!m)return null;if(!TX.has(m)){const i=m.image;if(!i||!i.width){TX.set(m,null);return null}const c=document.createElement('canvas');c.width=Math.min(512,i.width);c.height=Math.min(512,i.height);const x=c.getContext('2d');x.drawImage(i,0,0,c.width,c.height);TX.set(m,{w:c.width,h:c.height,d:x.getImageData(0,0,c.width,c.height).data})}return TX.get(m)},sr=v=>v<=.0031?v*12.9:1.055*Math.pow(v,1/2.4)-.055,list=[];
 S.traverseVisible(m=>{if(m.isMesh&&m.geometry&&!Array.isArray(m.material))list.push(m)});list.sort((a,b)=>a.renderOrder-b.renderOrder);let n=0;
 for(const m of list){const G=m.geometry,P=G.attributes.position,Cc=m.material.vertexColors&&G.attributes.color,U=G.attributes.uv,B=G.attributes.bid,ix=G.index,N=ix?ix.count:P.count,T=tex(m.material.map),M=m.matrixWorld,mc=m.material.color,at=m.material.alphaTest||0,basic=m.material.isMeshBasicMaterial,bias=(m.material.polygonOffset?1e-4:0)+m.renderOrder*2e-5,v=[0,1,2].map(()=>new THREE.Vector3()),q=[0,1,2].map(()=>new THREE.Vector4()),e1=new THREE.Vector3(),e2=new THREE.Vector3();
  for(let i=0;i+2<N;i+=3){const id=[0,1,2].map(k=>ix?ix.getX(i+k):i+k);let top_=1e9;if(B){const b=B.getX(id[0]);if(b>.5)for(const c of cut)if(Math.abs(c.x-b)<.5)top_=c.y}
   for(let k=0;k<3;k++){v[k].fromBufferAttribute(P,id[k]).applyMatrix4(M);q[k].set(v[k].x,v[k].y,Math.min(v[k].z,top_),1).applyMatrix4(VP)}
   e1.subVectors(v[1],v[0]);e2.subVectors(v[2],v[0]);e1.cross(e2).normalize();const s=basic?1:.66+.2*Math.abs(e1.z)+.22*Math.max(0,Math.abs(e1.x*-.62+e1.y*-.42));
   const col=[0,1,2].map(j=>{let c=[mc.r,mc.g,mc.b][j];if(Cc)c*=Cc.array[id[0]*Cc.itemSize+j];return Math.min(1,sr(c)*s)});
   let V=[0,1,2].map(k=>[q[k].x,q[k].y,q[k].z,q[k].w,U?U.getX(id[k]):0,U?U.getY(id[k]):0]);
   const ne=.3;if(V.every(a=>a[3]<ne))continue;if(V.some(a=>a[3]<ne)){const o=[];for(let k=0;k<V.length;k++){const a=V[k],b=V[(k+1)%V.length];if(a[3]>=ne)o.push(a);if(a[3]>=ne!==b[3]>=ne){const t=(ne-a[3])/(b[3]-a[3]);o.push(a.map((x,j)=>x+(b[j]-x)*t))}}V=o}
   const R=V.map(a=>[(a[0]/a[3]+1)*w/2,(1-a[1]/a[3])*h/2,a[2]/a[3],1/a[3],a[4]/a[3],a[5]/a[3]]);
   for(let f=1;f+1<R.length;f++){const a=R[0],b=R[f],c=R[f+1],A=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(A)<1e-6)continue;const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),x1=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])-.5)),y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),y1=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));n++;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const X=x+.5,Y=y+.5,l1=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/A,l2=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/A,l0=1-l1-l2;if(l0<0||l1<0||l2<0)continue;const o=y*w+x,iw=a[3]*l0+b[3]*l1+c[3]*l2,d=a[2]*l0+b[2]*l1+c[2]*l2-bias*iw*4;if(d>=Z[o])continue;let r=col[0],gg=col[1],bb=col[2];
     if(T){const u=(a[4]*l0+b[4]*l1+c[4]*l2)/iw,vv=(a[5]*l0+b[5]*l1+c[5]*l2)/iw,tx=Math.floor((u-Math.floor(u))*T.w)%T.w,ty=Math.floor((1-(vv-Math.floor(vv)))*T.h)%T.h,p=(ty*T.w+tx)*4;if(at&&T.d[p+3]<at*255)continue;r*=T.d[p]/255;gg*=T.d[p+1]/255;bb*=T.d[p+2]/255}
     Z[o]=d;D[o*4]=r*255;D[o*4+1]=gg*255;D[o*4+2]=bb*255}}}}
 g.putImageData(I,0,0);return n}
