// Mirra en 3D con three.js. Carga el modelo hecho en Blender (public/mirra.glb, generado por
// blender/mirra.py). Mientras carga, o si falla, muestra una versión hecha con figuras básicas.
// La cara es un canvas que se redibuja con cada expresión.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Face } from './core';

export function createMirra(stage: HTMLElement, cv: HTMLCanvasElement) {
const R=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,.1,50);cam.position.set(0,2.2,8.6);cam.lookAt(0,1.95,0);
scene.add(new T.AmbientLight(0xffd6ea,.34*Math.PI));const key=new T.DirectionalLight(0xffffff,.58*Math.PI);key.position.set(2,4,5);scene.add(key);
const rim=new T.DirectionalLight(0xff5fa8,.6*Math.PI);rim.position.set(-3,2,-3);scene.add(rim);
const gd=new Uint8Array([120,120,120,255,190,190,190,255,235,235,235,255]),grad=new T.DataTexture(gd,3,1,T.RGBAFormat);grad.minFilter=grad.magFilter=T.NearestFilter;grad.needsUpdate=true;
const toon=(c,o={})=>new T.MeshToonMaterial(Object.assign({color:c,gradientMap:grad},o));
const gh=new Uint8Array([105,105,105,255,175,175,175,255,240,240,240,255]),gradH=new T.DataTexture(gh,3,1,T.RGBAFormat);gradH.minFilter=gradH.magFilter=T.NearestFilter;gradH.needsUpdate=true;
const M={skin:new T.MeshBasicMaterial({color:0xffe1d8}),hair:toon(0xa070dc,{side:T.DoubleSide,gradientMap:gradH}),hairD:toon(0x7c4fb8,{side:T.DoubleSide,gradientMap:gradH}),hairL:toon(0xcfb2f2,{side:T.DoubleSide,gradientMap:gradH}),
 dress:toon(0x2b1a33,{side:T.DoubleSide}),dress2:toon(0x3d2647),white:toon(0xf4eef6,{side:T.DoubleSide}),blouse:toon(0x9d97a8,{side:T.DoubleSide}),red:toon(0xd8283f),gold:toon(0xf2b630,{emissive:0x3a2600}),horn:toon(0x5a4470,{emissive:0x140a1c})};
const ol=new T.MeshBasicMaterial({color:0x1a0a1c,side:T.BackSide});
function mesh(g:any,m:any,parent:any,pos?:[number,number,number]|null,rot?:[number,number,number]|null,sc?:[number,number,number]|null,outline=true){const o=new T.Mesh(g,m);if(pos)o.position.set(...pos);if(rot)o.rotation.set(...rot);if(sc)o.scale.set(...sc);
 if(outline){const l=new T.Mesh(g,ol);l.scale.setScalar(1.04);o.add(l)}parent.add(o);return o}
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
function taper(pts:any[],r0:number,r1:number,seg=24,rad=10,flat=1){
 const c=new T.CatmullRomCurve3(pts),g=new T.TubeGeometry(c,seg,1,rad,false),p=g.attributes.position;
 for(let i=0;i<=seg;i++){const t=i/seg,C=c.getPointAt(t),r=r0+(r1-r0)*Math.pow(t,1.2);
  for(let j=0;j<=rad;j++){const k=i*(rad+1)+j,v=V(p.getX(k),p.getY(k),p.getZ(k)).sub(C);v.multiplyScalar(r);v.z*=flat;p.setXYZ(k,C.x+v.x,C.y+v.y,C.z+v.z)}}
 p.needsUpdate=true;g.computeVertexNormals();return g}
function strand(parent:any,pts:any[],r0:number,r1:number,m:any,flat=1){const o=new T.Mesh(taper(pts,r0,r1,24,10,flat),m);const l=new T.Mesh(taper(pts,r0*1.25+.012,r1*1.25+.012,24,10,flat),ol);o.add(l);parent.add(o);return o}
const lathe=(pts:number[][],seg=48,ps=0,pl=Math.PI*2)=>new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(x,y)),seg,ps,pl);

let root:any=new T.Group();scene.add(root);
// cuerpo
let body:any=new T.Group();root.add(body);
mesh(lathe([[.0,1.02],[.3,1.02],[.6,.92],[.68,.78],[.64,.5],[.5,.15],[.44,0],[.5,-.12],[.75,-.5],[1.05,-1.1],[1.3,-1.7]]),M.dress,body);
mesh(lathe([[.452,.06],[.452,-.08]]),M.gold,body,null,null,null,false);
mesh(new T.TorusGeometry(.09,.025,8,24),M.gold,body,[0,.36,.6],[-.15,0,0],null,false);mesh(new T.SphereGeometry(.05,12,8),M.red,body,[0,.36,.6],null,null,false);
mesh(lathe([[.17,1.06],[.36,.98],[.56,.86]],48,Math.PI*.15,Math.PI*1.7),M.white,body,null,[0,Math.PI*.5,0]);
mesh(new T.CylinderGeometry(.16,.18,.45,20),M.skin,body,[0,1.22,0],null,null,false);
const bow=new T.Group();bow.position.set(0,.93,.42);bow.rotation.x=-.4;body.add(bow);
mesh(new T.ConeGeometry(.13,.26,12),M.red,bow,[-.14,0,0],[0,0,Math.PI/2]);mesh(new T.ConeGeometry(.13,.26,12),M.red,bow,[.14,0,0],[0,0,-Math.PI/2]);
mesh(new T.ConeGeometry(.06,.3,8),M.red,bow,[-.06,-.18,0],[0,0,-.3]);mesh(new T.ConeGeometry(.06,.3,8),M.red,bow,[.06,-.18,0],[0,0,.3]);
mesh(new T.SphereGeometry(.07,12,8),M.gold,bow,[0,0,.04]);
function arm(side){const g=new T.Group();g.position.set(side*.66,.86,0);body.add(g);
 mesh(lathe([[.0,.05],[.17,.02],[.2,-.2],[.15,-.55],[.14,-.8],[.19,-.95],[.0,-.95]],24),M.dress,g);
 mesh(lathe([[.15,-.85],[.2,-.98]],24),M.white,g,null,null,null,false);
 mesh(new T.SphereGeometry(.12,16,12),M.skin,g,[0,-1.06,0],null,[1,1.15,.8]);return g}
let armL:any=arm(-1),armR:any=arm(1);armL.rotation.z=-.15;armL.rotation.x=-.1;
const glass=new T.Group();glass.position.set(0,-1.2,.06);armR.add(glass);
mesh(new T.CylinderGeometry(.15,.11,.3,20,1,true),new T.MeshToonMaterial({color:0xffffff,transparent:true,opacity:.45,gradientMap:grad,side:T.DoubleSide}),glass,null,null,null,false);
const liquid=mesh(new T.CylinderGeometry(.135,.11,.2,20),toon(0xff5fa8,{emissive:0x661033}),glass,[0,-.04,0],null,null,false);
// cabeza
let head:any=new T.Group();head.position.set(0,2.05,0);root.add(head);
mesh(new T.SphereGeometry(1,48,32),M.skin,head,null,null,[1,1,.96]);
const fc=document.createElement('canvas');fc.width=768;fc.height=512;const fx=fc.getContext('2d')!,ftex=new T.CanvasTexture(fc);ftex.colorSpace=T.SRGBColorSpace;
const face=new T.Mesh(new T.SphereGeometry(1.006,48,24,Math.PI/2-.9,1.8,Math.PI/2-.6,1.2),new T.MeshBasicMaterial({map:ftex,transparent:true}));face.scale.z=.96;head.add(face);
mesh(new T.SphereGeometry(1.06,48,32),M.hair,head,[0,.1,-.2]);
mesh(new T.SphereGeometry(1.045,48,24,0,Math.PI*2,0,1.0),M.hair,head,[0,.12,.05],[-.25,0,0],null,false);
// flequillo
[-.78,-.52,-.26,0,.26,.52,.78].forEach((x,i)=>{const tipY=.22+Math.abs(x)*.12-(i%2)*.1,s=Math.sqrt(Math.max(0,1-x*x*.8));
 strand(head,[V(x*.6,1.0,.25),V(x*.85,.85,.75*s+.1),V(x*.95,tipY+.18,.98*s+.02),V(x*.98,tipY,.97*s)],.17,.02,i===3?M.hairL:M.hair,.55)});
// mechones largos
const hairG=new T.Group();head.add(hairG);let locks:any[]=[];
for(let i=0;i<22;i++){const a=Math.PI*(.28+1.44*i/21),sx=Math.cos(a),sz=Math.sin(a)*-1,len=2.9+Math.sin(i*1.7)*.25;
 if(sz>.35)continue;
 const s=strand(hairG,[V(sx*.7,.75,sz*.7),V(sx*1.08,.1,sz*1.08),V(sx*1.15,-.7,sz*1.12-.05),V(sx*1.2,-1.6,sz*1.1-.1),V(sx*1.15,-len,sz*1.0-.15)],.3,.04,i%3?M.hair:M.hairD,.6);
 s.userData.ph=i*.7;locks.push(s)}
[-1,1].forEach(sd=>{const s=strand(hairG,[V(sd*.82,.4,.35),V(sd*1.02,-.2,.45),V(sd*1.0,-1.0,.55),V(sd*.92,-1.8,.5)],.2,.03,M.hair,.6);s.userData.ph=sd;locks.push(s)});
strand(head,[V(0,1.05,.1),V(.05,1.35,.15),V(.3,1.5,.0),V(.4,1.3,-.1)],.06,.01,M.hair);
// cuernos
[-1,1].forEach(sd=>strand(head,[V(sd*.5,.78,.08),V(sd*.72,1.12,.0),V(sd*1.02,1.3,-.18),V(sd*1.25,1.15,-.38),V(sd*1.22,.92,-.42)],.15,.015,M.horn));
// cara
let F:Face={eyes:'open',mouth:'smile',blush:.35,green:0},blink=0;
function ell(x:number,y:number,rx:number,ry:number,c:any){fx.fillStyle=c;fx.beginPath();fx.ellipse(x,y,rx,ry,0,0,Math.PI*2);fx.fill()}
function line(c:string,w:number,f:()=>void){fx.strokeStyle=c;fx.lineWidth=w;fx.lineCap='round';fx.lineJoin='round';fx.beginPath();f();fx.stroke()}
function iris(x:number,y:number,rx:number,ry:number){const g=fx.createLinearGradient(0,y-ry,0,y+ry);g.addColorStop(0,'#5a0a22');g.addColorStop(.45,'#d0284e');g.addColorStop(1,'#ff9fb6');ell(x,y,rx,ry,g);
 line('#3a0614',4,()=>fx.ellipse(x,y,rx,ry,0,0,Math.PI*2))}
function drawFace(){
 fx.clearRect(0,0,768,512);const E=[262,506],ey=262,ink='#2a1230',eyes=blink&&F.eyes==='open'?'closed':F.eyes;
 if(F.green){fx.globalAlpha=F.green!;ell(384,330,240,120,'#8fd17a');fx.globalAlpha=1}
 fx.globalAlpha=F.blush;ell(205,345,50,22,'#ff7fa8');ell(563,345,50,22,'#ff7fa8');
 fx.globalAlpha=Math.min(1,F.blush*1.4);for(const x of[205,563])for(let k=-1;k<=1;k++)line('#ff5f8f',4,()=>{fx.moveTo(x+k*16-6,340);fx.lineTo(x+k*16+6,350)});fx.globalAlpha=1;
 const sd=[-1,1];
 E.forEach((x,n)=>{const s=sd[n];
  if(eyes!=='spiral'&&eyes!=='closed')line(ink,6,()=>{fx.moveTo(x-40*s,ey-92);fx.quadraticCurveTo(x,ey-108,x+44*s,ey-96)});
  if(eyes==='open'){ell(x,ey+4,48,60,'#fff');iris(x,ey+12,38,50);ell(x,ey+16,12,30,ink);ell(x-12*s,ey-8,13,15,'#fff');ell(x+14*s,ey+36,6,6,'#fff');
   line(ink,13,()=>{fx.moveTo(x-56*s,ey-30);fx.quadraticCurveTo(x-10*s,ey-74,x+52*s,ey-44);fx.lineTo(x+66*s,ey-26)});
   line(ink,4,()=>{fx.moveTo(x-38*s,ey+62);fx.quadraticCurveTo(x,ey+72,x+38*s,ey+60)})}
  if(eyes==='half'){fx.save();fx.beginPath();fx.rect(x-70,ey+4,140,120);fx.clip();ell(x,ey+20,44,38,'#fff');iris(x,ey+24,36,34);ell(x,ey+26,10,20,ink);ell(x-10*s,ey+12,9,9,'#fff');fx.restore();
   line(ink,13,()=>{fx.moveTo(x-56*s,ey+6);fx.lineTo(x+56*s,ey-2);fx.lineTo(x+68*s,ey+12)})}
  if(eyes==='closed')line(ink,11,()=>{fx.moveTo(x-46,ey+16);fx.quadraticCurveTo(x,ey-30,x+46,ey+16)});
  if(eyes==='wide'){ell(x,ey,54,60,'#fff');iris(x,ey,18,20);line(ink,8,()=>fx.ellipse(x,ey,54,60,0,0,Math.PI*2))}
  if(eyes==='spiral')line(ink,7,()=>{for(let a=0;a<6*Math.PI;a+=.2){const r=3+a*2.6;fx.lineTo(x+Math.cos(a)*r,ey+Math.sin(a)*r)}});
 });
 ell(384,318,4,3,'#e8a99a');
 const mx=384,my=372,mc='#7a2340';
 ({smile:()=>line(mc,8,()=>{fx.moveTo(mx-34,my);fx.quadraticCurveTo(mx,my+30,mx+34,my)}),
  smug:()=>{line(mc,8,()=>{fx.moveTo(mx-36,my+6);fx.quadraticCurveTo(mx+10,my+28,mx+40,my-10)});fx.fillStyle='#fff';fx.beginPath();fx.moveTo(mx-18,my+13);fx.lineTo(mx-11,my+31);fx.lineTo(mx-4,my+15);fx.fill()},
  open:()=>{ell(mx,my+10,22,28,mc);ell(mx,my+24,13,10,'#ff8fa3')},
  wavy:()=>line(mc,7,()=>{fx.moveTo(mx-44,my+10);for(let i=0;i<8;i++)fx.quadraticCurveTo(mx-38+i*11,my+(i%2?0:20),mx-33+i*11,my+10)}),
  frown:()=>line(mc,8,()=>{fx.moveTo(mx-30,my+18);fx.quadraticCurveTo(mx,my-6,mx+30,my+18)}),
  laugh:()=>{fx.fillStyle=mc;fx.beginPath();fx.moveTo(mx-46,my-6);fx.quadraticCurveTo(mx,my+70,mx+46,my-6);fx.closePath();fx.fill();ell(mx,my+30,18,10,'#ff8fa3');fx.fillStyle='#fff';fx.fillRect(mx-32,my-4,64,9)}
 } as Record<string,()=>void>)[F.mouth]?.();
 ftex.needsUpdate=true;
}
let mood='idle',moodT=0,drinkT=-9,pX=0,pY=0,t0=performance.now(),slow=matchMedia('(prefers-reduced-motion: reduce)').matches;
stage.addEventListener('pointermove',e=>{const r=stage.getBoundingClientRect();pX=(e.clientX-r.left)/r.width-.5;pY=(e.clientY-r.top)/r.height-.5});
function size(){const w=stage.clientWidth,h=stage.clientHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h*.9?36:28;cam.updateProjectionMatrix()}
new ResizeObserver(size).observe(stage);size();
const L=(a,b,k)=>a+(b-a)*k;let nextBlink=2;
function frame(now:number){
 const t=(now-t0)/1000,k=slow?.2:1,dt=t-moodT;
 root.position.y=Math.sin(t*1.6)*.04*k;body.scale.set(1,1+Math.sin(t*1.6)*.012,1);
 let rz=0,ry=pX*.5,rx=pY*.25,jump=0;
 if(mood==='tipsy'||mood==='lose'){rz=Math.sin(t*1.8)*.14*k;ry+=Math.sin(t*1.1)*.2*k}
 if(mood==='sick'){rz=Math.sin(t*1.2)*.06*k;rx+=.15}
 if(mood==='happy'&&dt<1.2)jump=Math.abs(Math.sin(dt*12))*.12*k;
 if(mood==='shock'&&dt<.5)jump=Math.sin(dt*Math.PI*2)*.15*k;
 if(mood==='think'){ry+=.25;rz=.08}
 root.rotation.z=L(root.rotation.z,rz,.08);root.position.y+=jump;
 head.rotation.y=L(head.rotation.y,ry,.08);head.rotation.x=L(head.rotation.x,rx,.08);head.rotation.z=L(head.rotation.z,rz*.6,.08);
 const sw=-(head.rotation.z+root.rotation.z)*.6;
 locks.forEach(s=>{s.rotation.x=Math.sin(t*1.3+s.userData.ph)*.025*k-head.rotation.x*.5;s.rotation.z=L(s.rotation.z,sw+Math.sin(t*1.1+s.userData.ph)*.015*k,.1)});
 const d=t-drinkT,up=d<1.6?Math.sin(Math.min(d/1.6,1)*Math.PI):0;
 armR.rotation.z=L(.2,-.85,up)+Math.sin(t*1.6)*.03;armR.rotation.x=L(-.3,-2.35,up);
 liquid.visible=!(d>.6&&d<1.8);
 if(t>nextBlink){blink=1;drawFace();setTimeout(()=>{blink=0;drawFace()},130);nextBlink=t+2+Math.random()*3}
 R.render(scene,cam);requestAnimationFrame(frame);
}
drawFace();requestAnimationFrame(frame);

// ---------- modelo de Blender ----------
// Cabello púrpura con puntas más claras: color por vértice según la altura
const HAIR:Record<string,number>={hair:0xa070dc,hairD:0x7c4fb8,hairL:0xcfb2f2},TIP=new T.Color(0xf3e6ff);
const hairMats:Record<number,any>={};
function tipColors(o:any,base:number){
 const g=o.geometry,p=g.attributes.position,c=new Float32Array(p.count*3),b=new T.Color(base),k=new T.Color();
 for(let i=0;i<p.count;i++){const t=Math.min(1,Math.max(0,(-.6-p.getY(i))/2.4))**1.6;k.copy(b).lerp(TIP,t);c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b}
 g.setAttribute('color',new T.BufferAttribute(c,3));
 o.material=hairMats[0]??=toon(0xffffff,{side:T.DoubleSide,gradientMap:gradH,vertexColors:true});
}
// Contorno anime: copia de cada malla vista por dentro y empujada a lo largo de sus normales
const olMat=new T.MeshBasicMaterial({color:0x1a0a1c,side:T.BackSide});
olMat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed = position + normal * 0.014;')};
new GLTFLoader().load(new URL(import.meta.env.VITE_MODEL||'./mirra.glb',document.baseURI).href,g=>{
 const m=g.scene;
 const meshes:any[]=[];m.traverse((o:any)=>{if(o.isMesh)meshes.push(o)});
 meshes.forEach((o:any)=>{
  const name=(o.material?.name||'').replace(/\.\d+$/,'');
  o.material=(M as any)[name]||M.dress;
  if(name.startsWith('hair'))tipColors(o,HAIR[name]);
  if(name!=='skin'||!/Head/.test(o.name)){const l=new T.Mesh(o.geometry,olMat);o.add(l)}
 });
 const H=m.getObjectByName('Head'),A=m.getObjectByName('ArmR'),AL=m.getObjectByName('ArmL'),Lk=m.getObjectByName('Locks');
 if(!H||!A||!AL||!Lk)return;
 face.removeFromParent();H.add(face);
 glass.removeFromParent();glass.position.set(0,-1.2,.06);A.add(glass);
 scene.remove(root);root=new T.Group();root.add(m);scene.add(root);
 H.scale.setScalar(.86);H.position.y-=.12;
 body=m;head=H;armR=A;armL=AL;armL.rotation.set(-.1,0,-.15);
 locks=Lk.children.map((s:any,i:number)=>{s.userData.ph=i*.7;return s});
},undefined,e=>console.warn('No se pudo cargar mirra.glb, uso el modelo básico',e));
return {
  mood(m: Face, name: string) { F = m; if (name !== mood) { mood = name; moodT = (performance.now() - t0) / 1000; } drawFace(); },
  drink() { drinkT = (performance.now() - t0) / 1000; },
};
}
