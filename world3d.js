/* Siyrat — 3D dunyo (three.js). Odamlar tasvirlanmaydi: faqat joylar, binolar va tabiat. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- shovqin ---------- */
function hash(x,y){let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,s=t=>t*t*(3-2*t);const a=hash(xi,yi),b=hash(xi+1,yi),c=hash(xi,yi+1),d=hash(xi+1,yi+1),u=s(xf),v=s(yf);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function fbm(x,y,o=4){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vnoise(x*f+i*17.3,y*f-i*9.1);f*=2.03;a*=.5}return s}
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646};
const sstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const C=c=>new THREE.Color(c);
function pip(x,y,poly){let ins=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))ins=!ins}return ins}
function segDist(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?((px-ax)*dx+(py-ay)*dy)/l:0;t=Math.max(0,Math.min(1,t));const x=ax+t*dx-px,y=ay+t*dy-py;return Math.sqrt(x*x+y*y)}

/* ---------- umumiy geometriyalar ---------- */
function palmGeoms(){
  const trunk=new THREE.CylinderGeometry(.035,.06,1,6,4);trunk.translate(0,.5,0);
  const p=trunk.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);p.setX(i,p.getX(i)+Math.sin(y*2.2)*.03)}
  const leaves=[];for(let i=0;i<14;i++){const g=new THREE.PlaneGeometry(.26,.78,2,6);g.translate(0,.39,0);const a=g.attributes.position;
    for(let k=0;k<a.count;k++){const y=a.getY(k);a.setZ(k,-y*y*.6);a.setX(k,a.getX(k)+Math.abs(a.getX(k))*.0)}
    g.rotateX(-Math.PI/2+(i<5?.95:i<10?.45:.05)+hash(i,5)*.2);g.rotateY(i/14*Math.PI*2*2.3);leaves.push(g)}
  const crown=mergeGeometries(leaves);crown.computeVertexNormals();return {trunk,crown};
}
function camelGeom(){
  const parts=[];const add=(g,x,y,z,rx=0,rz=0)=>{g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z);parts.push(g)};
  add(new THREE.SphereGeometry(.22,8,6).scale(1.5,.8,.8),0,.62,0);
  add(new THREE.SphereGeometry(.15,8,6),0,.8,0);
  add(new THREE.CylinderGeometry(.05,.07,.42,6),.36,.85,0,0,-.7);
  add(new THREE.BoxGeometry(.2,.09,.09),.58,1.03,0);
  for(const [x,z] of [[.22,.1],[.22,-.1],[-.22,.1],[-.22,-.1]])add(new THREE.CylinderGeometry(.03,.025,.5,5),x,.25,z);
  add(new THREE.CylinderGeometry(.015,.01,.2,4),-.34,.55,0,0,.5);
  const g=mergeGeometries(parts.map(p=>p.toNonIndexed()));g.computeVertexNormals();return g;
}
function tentGeom(){const g=new THREE.CylinderGeometry(.5,.5,1,3,1,false);g.rotateZ(Math.PI/2);g.rotateY(Math.PI/2);g.scale(.9,.5,1.4);g.translate(0,.22,0);return g}
function inst(geo,mat,list,shadow=true){
  const m=new THREE.InstancedMesh(geo,mat,list.length);const o=new THREE.Object3D();const col=new THREE.Color();
  list.forEach((t,i)=>{o.position.set(t.x,t.y||0,t.z);o.rotation.set(t.rx||0,t.ry||0,t.rz||0);o.scale.set(t.sx||t.s||1,t.sy||t.s||1,t.sz||t.s||1);o.updateMatrix();m.setMatrixAt(i,o.matrix);if(t.c){col.set(t.c);m.setColorAt(i,col)}});
  m.castShadow=shadow;m.receiveShadow=true;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;return m;
}
function terrainMesh(size,seg,hfn,cfn,sizeZ,rp){
  const g=new THREE.PlaneGeometry(size,sizeZ||size,seg,Math.round(seg*(sizeZ||size)/size));g.rotateX(-Math.PI/2);
  const p=g.attributes.position,n=p.count,cols=new Float32Array(n*3),c=new THREE.Color();
  for(let i=0;i<n;i++){const x=p.getX(i),z=p.getZ(i),y=hfn(x,z);p.setY(i,y)}
  g.computeVertexNormals();const nr=g.attributes.normal;
  for(let i=0;i<n;i++){cfn(p.getX(i),p.getZ(i),p.getY(i),nr.getY(i),c);cols[i*3]=c.r;cols[i*3+1]=c.g;cols[i*3+2]=c.b}
  g.setAttribute("color",new THREE.BufferAttribute(cols,3));
  const s=surf("ground"),r=surf("ground");const R_=rp||size/2.2;const mp=s.map.clone(),nm=r.normalMap.clone();mp.repeat.set(R_,R_*(sizeZ||size)/size);nm.repeat.set(R_*.6,R_*.6*(sizeZ||size)/size);mp.needsUpdate=nm.needsUpdate=true;
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,map:mp,normalMap:nm,normalScale:new THREE.Vector2(.9,.9),roughness:1,metalness:0}));m.receiveShadow=true;m.castShadow=true;return m;
}
const MAT={};
function mat(k,o){return MAT[k]||(MAT[k]=new THREE.MeshStandardMaterial(Object.assign({roughness:.9},o)))}
function txtCanvasTex(draw,w=256,h=256){const c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d"),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}


/* ---------- protsedural sirt teksturalari (rang + bo'rtiqlik) ---------- */
function pnoise(x,y,P){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,s=t=>t*t*(3-2*t),m=v=>((v%P)+P)%P;
  const a=hash(m(xi),m(yi)),b=hash(m(xi+1),m(yi)),c=hash(m(xi),m(yi+1)),d=hash(m(xi+1),m(yi+1)),u=s(xf),v=s(yf);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function pfbm(x,y,P,o){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*pnoise(x*f,y*f,P*f);f*=2;a*=.5}return s}
const SURF={};
function surf(kind){
  if(SURF[kind])return SURF[kind];const N=256,H=new Float32Array(N*N),Cc=new Uint8ClampedArray(N*N*4);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=i/N,v=j/N;let h,g;
    if(kind==="sand"){const n=pfbm(u*8,v*8,8,5);h=n*.6+.25*Math.sin((v*6+n*1.6)*Math.PI*2)*.5+pfbm(u*64,v*64,64,2)*.25;g=.86+n*.22+pfbm(u*64,v*64,64,2)*.08}
    else if(kind==="ground"){const n=pfbm(u*8,v*8,8,5),f=pfbm(u*40,v*40,40,3);h=n*.6+f*.4;g=.88+n*.16+f*.08}
    else if(kind==="rock"){const n=pfbm(u*6,v*6,6,6);const cr=Math.abs(pfbm(u*12+3,v*12,12,3)-.5);h=n+pfbm(u*30,v*30,30,2)*.3;g=.78+n*.35-(cr<.04?.18:0)}
    else if(kind==="plaster"){const n=pfbm(u*10,v*10,10,4),f=pfbm(u*80,v*80,80,2);const row=(v*12)%1;h=n*.4+f*.3-(row<.05?.15:0);g=.83+n*.18+f*.07-(row<.05?.05:0)-(v>.88?.12:0)}
    else if(kind==="brick"){const rows=14,cols=7;const r=Math.floor(v*rows),off=(r%2)*.5;const cu=(u*cols+off)%1,cv=(v*rows)%1;const mort=(cu<.06||cv<.1)?1:0;const n=pfbm(u*16,v*16,16,3);
      h=mort?.1:.55+n*.3;g=mort?.72:.85+n*.2+hash(Math.floor(u*cols+off)+r*13,r)*.08-(v>.9?.1:0)}
    else if(kind==="bark"){const d=((u*6+v*14)%1),e=((u*6-v*14)%1+1)%1;const n=pfbm(u*8,v*8,8,3);h=Math.min(d,1-d,e,1-e)*2+n*.3;g=.7+h*.25+n*.1}
    else if(kind==="frondroof"){const n=pfbm(u*8,v*8,8,3);const s1=Math.abs(Math.sin(u*Math.PI*48+n*4));h=s1*.6+n*.4;g=.7+s1*.25+n*.12}
    else if(kind==="tent"){const st=Math.floor(v*10)%2;const n=pfbm(u*30,v*30,30,2);h=n*.5+(st?.2:0);g=(st?.72:.95)+n*.1}
    else {const n=pfbm(u*4,v*4,4,4);h=n;g=1}
    H[j*N+i]=h;const k=(j*N+i)*4;const gv=Math.max(0,Math.min(255,g*255));Cc[k]=gv;Cc[k+1]=gv*.985;Cc[k+2]=gv*.96;Cc[k+3]=255}
  const mk=(data)=>{const c=document.createElement("canvas");c.width=c.height=N;c.getContext("2d").putImageData(new ImageData(data,N,N),0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};
  const Nn=new Uint8ClampedArray(N*N*4);const st=kind==="rock"?5:kind==="brick"?4:3;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const l=H[j*N+(i+N-1)%N],r=H[j*N+(i+1)%N],t=H[((j+N-1)%N)*N+i],b=H[((j+1)%N)*N+i];let nx=(l-r)*st,ny=(t-b)*st,nz=1;const L=Math.hypot(nx,ny,nz);const k=(j*N+i)*4;Nn[k]=(nx/L*.5+.5)*255;Nn[k+1]=(ny/L*.5+.5)*255;Nn[k+2]=(nz/L*.5+.5)*255;Nn[k+3]=255}
  const map=mk(Cc);map.colorSpace=THREE.SRGBColorSpace;const normalMap=mk(Nn);return SURF[kind]={map,normalMap};
}
function tmat(kind,o,rep){const s=surf(kind);const m=s.map.clone(),n=s.normalMap.clone();if(rep){m.repeat.set(rep,rep);n.repeat.set(rep,rep)}m.needsUpdate=n.needsUpdate=true;
  return new THREE.MeshStandardMaterial(Object.assign({map:m,normalMap:n,normalScale:new THREE.Vector2(1,1),roughness:.95},o))}
function frondTex(){if(SURF.frond)return SURF.frond;SURF.frond=txtCanvasTex((x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle="#6b5a2c";x.lineWidth=3;x.beginPath();x.moveTo(w/2,h);x.lineTo(w/2,0);x.stroke();
  for(let i=0;i<34;i++){const y=h-i*(h/34)-4,len=(w/2-4)*(1-Math.pow(i/34,1.6)*.7);const g=60+Math.random()*40|0;x.strokeStyle=`rgb(${g-15},${g+40},${g-35})`;x.lineWidth=2.2;
    for(const s of[-1,1]){x.beginPath();x.moveTo(w/2,y);x.quadraticCurveTo(w/2+s*len*.5,y-6,w/2+s*len,y+10+Math.random()*6);x.stroke()}}},64,256);return SURF.frond}
function cloudTex(){if(SURF.cloud)return SURF.cloud;SURF.cloud=txtCanvasTex((x,w,h)=>{x.clearRect(0,0,w,h);for(let i=0;i<26;i++){const cx=w*.2+Math.random()*w*.6,cy=h*.35+Math.random()*h*.3,r=18+Math.random()*40;const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,"rgba(255,255,255,.55)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,7);x.fill()}},256,256);return SURF.cloud}
function addClouds(G,n,R,y0){seed=777;for(let i=0;i<n;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:cloudTex(),transparent:true,depthWrite:false,fog:false,opacity:.75}));const a=rnd()*6.28,r=R*.3+rnd()*R;s.position.set(Math.cos(a)*r,y0+rnd()*y0*.4,Math.sin(a)*r);const sc=R*.25+rnd()*R*.3;s.scale.set(sc,sc*.45,1);s.userData.cloud=.3+rnd()*.6;G.add(s)}}
function addRocks(G,hf,n,R,ok){seed=4242;const g=new THREE.IcosahedronGeometry(1,1);const p=g.attributes.position;for(let i=0;i<p.count;i++){const f=.75+hash(i*7,13)*.5;p.setXYZ(i,p.getX(i)*f,p.getY(i)*f*.7,p.getZ(i)*f)}g.computeVertexNormals();
  const L=[];for(let i=0;i<n*4&&L.length<n;i++){const x=(rnd()-.5)*R*2,z=(rnd()-.5)*R*2;if(ok&&!ok(x,z))continue;const y=hf(x,z);const s=.08+Math.pow(rnd(),3)*.6;L.push({x,y:y-s*.25,z,s,rx:rnd()*3,ry:rnd()*3,c:["#8a7560","#7a6450","#9b8670","#6f5d4c"][i%4]})}
  G.add(inst(g,tmat("rock",{roughness:1},1),L))}
function addAcacias(G,list){const tr=new THREE.CylinderGeometry(.03,.05,1,5);tr.translate(0,.5,0);const cn=new THREE.SphereGeometry(1,10,6);cn.scale(1,.28,1);const p=cn.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+hash(i,3)*.08);cn.computeVertexNormals();
  G.add(inst(tr,tmat("bark",{color:"#6a5038"},1),list.map(t=>({x:t.x,y:t.y,z:t.z,sx:t.s,sy:t.s*.9,sz:t.s,rz:(hash(t.x*9|0,1)-.5)*.3}))));
  G.add(inst(cn,new THREE.MeshStandardMaterial({color:"#5f6b34",roughness:.95}),list.map(t=>({x:t.x,y:t.y+t.s*.9,z:t.z,sx:t.s*.55,sy:t.s*.55,sz:t.s*.5,ry:t.x}))))}
function addShrubs(G,list){const g=new THREE.IcosahedronGeometry(1,0);G.add(inst(g,new THREE.MeshStandardMaterial({color:"#7c7a45",roughness:1,flatShading:true}),list.map(t=>({x:t.x,y:t.y+.04,z:t.z,sx:t.s,sy:t.s*.6,sz:t.s,ry:t.x*3,c:["#7d7c45","#8a8150","#6d7040","#93884f"][Math.abs(t.x*10|0)%4]}))))}
function scatter(hf,n,R,ok){const L=[];for(let i=0;i<n*5&&L.length<n;i++){const x=(rnd()-.5)*R*2,z=(rnd()-.5)*R*2;if(ok&&!ok(x,z,hf(x,z)))continue;L.push({x,y:hf(x,z),z,s:.5+rnd()*.7})}return L}

/* ---------- uy detallari ---------- */
let PLASTER=null;
function plasterTex(){if(PLASTER)return PLASTER;PLASTER=txtCanvasTex((x,w,h)=>{x.fillStyle="#fff";x.fillRect(0,0,w,h);
  for(let i=0;i<5000;i++){const v=200+Math.random()*55|0;x.fillStyle=`rgba(${v},${v-8},${v-20},.35)`;x.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,1+Math.random()*3)}
  x.strokeStyle="rgba(120,90,60,.10)";for(let y=6;y<h;y+=12){x.beginPath();x.moveTo(0,y+Math.random()*2);x.lineTo(w,y+Math.random()*2);x.stroke()}
  for(let i=0;i<14;i++){x.fillStyle="rgba(110,80,50,.08)";x.beginPath();x.ellipse(Math.random()*w,Math.random()*h,10+Math.random()*30,6+Math.random()*16,0,0,7);x.fill()}
  x.fillStyle="rgba(90,65,40,.18)";x.fillRect(0,h-14,w,14)},128,128);return PLASTER}
function parapetGeom(){const t=.07,h=1,P=[];for(const [x,z,w,d] of [[0,-.5+t/2,1,t],[0,.5-t/2,1,t],[-.5+t/2,0,t,1],[.5-t/2,0,t,1]]){const b=new THREE.BoxGeometry(w,h,d);b.translate(x,h/2,z);P.push(b)}return mergeGeometries(P)}
function addHouses(G,H,style){
  const hg=new THREE.BoxGeometry(1,1,1);hg.translate(0,.5,0);
  const hm=tmat(style==="madina"?"brick":"plaster",{roughness:.95},1);const pg=parapetGeom();const par=[],yard=[];
  const up=[],cap=[],beam=[],win=[],door=[];
  H.forEach((t,i)=>{const s=Math.sin(t.ry),c=Math.cos(t.ry);
    cap.push({x:t.x,y:t.y+t.sy,z:t.z,sx:t.sx+.04,sy:.03,sz:t.sz+.04,ry:t.ry,c:t.c});par.push({x:t.x,y:t.y+t.sy,z:t.z,sx:t.sx+.04,sy:.09,sz:t.sz+.04,ry:t.ry,c:t.c});
    if((i*131)%10<3){const yw=t.sx*1.1,yd=t.sz*.9;yard.push({x:t.x-c*0-s*(t.sz/2+yd/2),y:t.y,z:t.z-c*(t.sz/2+yd/2),sx:yw,sy:.22,sz:yd,ry:t.ry,c:t.c})}
    door.push({x:t.x+s*(t.sz/2+.006),y:t.y,z:t.z+c*(t.sz/2+.006),sx:.17,sy:Math.min(.32,t.sy*.6),sz:.02,ry:t.ry,c:"#3b2a1d"});
    for(let k=-1;k<=1;k+=2){const off=k*t.sx*.28;win.push({x:t.x+s*(t.sz/2+.006)+c*off,y:t.y+t.sy*.62,z:t.z+c*(t.sz/2+.006)-s*off,sx:.09,sy:.1,sz:.02,ry:t.ry,c:"#2a1e16"})}
    for(let k=0;k<3;k++){const off=(k-1)*t.sx*.3;beam.push({x:t.x+s*(t.sz/2+.04)+c*off,y:t.y+t.sy-.08,z:t.z+c*(t.sz/2+.04)-s*off,sx:.035,sy:.035,sz:.09,ry:t.ry,c:"#5a4028"})}
    if((i*7919)%10<3&&t.sy<1.3){const uw=t.sx*.55,ud=t.sz*.55,uh=.35+((i*31)%10)/40;up.push({x:t.x-c*t.sx*.18,y:t.y+t.sy,z:t.z+s*t.sx*.18,sx:uw,sy:uh,sz:ud,ry:t.ry,c:t.c});cap.push({x:t.x-c*t.sx*.18,y:t.y+t.sy+uh,z:t.z+s*t.sx*.18,sx:uw+.05,sy:.04,sz:ud+.05,ry:t.ry,c:t.c})}});
  G.add(inst(hg,hm,H));G.add(inst(hg,hm,up));G.add(inst(hg,new THREE.MeshStandardMaterial({roughness:.95}),cap));G.add(inst(pg,hm,par));G.add(inst(pg,hm,yard));
  const sm=new THREE.MeshStandardMaterial({roughness:.9});G.add(inst(hg,sm,door,false));G.add(inst(hg,sm,win,false));G.add(inst(hg,sm,beam,false));
}
/* ---------- nomlangan binolar (alohida modellar) ---------- */
function flatPads(h,x,z,pads){for(const p of pads){const d=Math.hypot(x-p[0],z-p[1]);const k=1-sstep(p[2],p[2]+2.5,d);h=h*(1-k)+(p[3]||.2)*k}return h}
function landmark(o){
  const g=new THREE.Group();const wm=tmat(o.brick?"brick":"plaster",{color:o.col||"#cdb18a"},1);const pg=parapetGeom();const fr=tmat("frondroof",{color:"#a08a55"},1);
  const W=o.w||1.8,D=o.d||1.4,H=o.h||.85;
  const main=new THREE.Mesh(new THREE.BoxGeometry(W,H,D),wm);main.position.set(0,H/2,-o.yd*.35||0);main.castShadow=main.receiveShadow=true;g.add(main);
  const par=new THREE.Mesh(pg,wm);par.scale.set(W+.04,.1,D+.04);par.position.set(0,H,main.position.z);g.add(par);
  if(o.up){const u=new THREE.Mesh(new THREE.BoxGeometry(W*.5,o.up,D*.6),wm);u.position.set(-W*.2,H+o.up/2,main.position.z-D*.15);u.castShadow=true;g.add(u);
    const up2=new THREE.Mesh(pg,wm);up2.scale.set(W*.5+.04,.08,D*.6+.04);up2.position.set(-W*.2,H+o.up,main.position.z-D*.15);g.add(up2)}
  const dm=new THREE.MeshStandardMaterial({color:"#5b3d22",roughness:.8});
  const door=new THREE.Mesh(new THREE.BoxGeometry(.26,.46,.03),dm);door.position.set(0,.23,main.position.z+D/2+.01);g.add(door);
  for(const s of[-1,1]){const wi=new THREE.Mesh(new THREE.BoxGeometry(.14,.14,.03),new THREE.MeshStandardMaterial({color:"#21170f"}));wi.position.set(s*W*.32,H*.62,main.position.z+D/2+.01);g.add(wi)}
  for(let k=0;k<5;k++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.14,5),dm);b.rotation.x=Math.PI/2;b.position.set(-W/2+.2+k*(W-.4)/4,H-.09,main.position.z+D/2+.06);g.add(b)}
  if(o.yd){const yw=new THREE.Mesh(pg,wm);yw.scale.set(W+.3,.3,o.yd);yw.position.set(0,0,main.position.z+D/2+o.yd/2-.02);yw.castShadow=true;g.add(yw);
    const gate=new THREE.Mesh(new THREE.BoxGeometry(.32,.3,.09),dm);gate.position.set(.25,.15,main.position.z+D/2+o.yd-.05);g.add(gate);
    if(o.palm){const t=new THREE.Mesh(new THREE.CylinderGeometry(.03,.05,1.2,6),tmat("bark",{color:"#8a6c4a"},1));t.position.set(-W*.3,.6,main.position.z+D/2+o.yd*.5);t.castShadow=true;g.add(t);
      const {crown}=palmGeoms();const c=new THREE.Mesh(crown,new THREE.MeshStandardMaterial({map:frondTex(),alphaTest:.45,side:THREE.DoubleSide,color:"#c9d9a0"}));c.scale.setScalar(1.25);c.position.set(-W*.3,1.18,t.position.z);c.castShadow=true;g.add(c)}
    if(o.well){const wl=well(.16,W*.28,main.position.z+D/2+o.yd*.5);g.add(wl)}}
  if(o.shade){const r=new THREE.Mesh(new THREE.BoxGeometry(W*.8,.04,.6),fr);r.position.set(0,.5,main.position.z+D/2+.3);r.castShadow=true;g.add(r);
    for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.5,5),dm);p.position.set(s*W*.38,.25,main.position.z+D/2+.58);g.add(p)}}
  const ring=new THREE.Mesh(new THREE.RingGeometry(Math.max(W,D)*.95+.4,Math.max(W,D)*.95+.55,40),new THREE.MeshBasicMaterial({color:"#e2b75a",transparent:true,opacity:.55,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.04;g.add(ring);
  g.position.set(o.x,o.y,o.z);g.rotation.y=o.ry||0;return g;
}
/* ---------- Ka'ba ---------- */
function kaaba(){
  const g=new THREE.Group();
  const kis=txtCanvasTex((x,w,h)=>{x.fillStyle="#111";x.fillRect(0,0,w,h);for(let i=0;i<220;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.03})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}x.fillStyle="#b8902f";x.fillRect(0,h*.26,w,h*.07);x.fillStyle="#e0bd62";for(let i=0;i<16;i++)x.fillRect(i*w/16+3,h*.28,w/16-6,h*.03)});
  const box=new THREE.Mesh(new THREE.BoxGeometry(1.1,.9,.95),new THREE.MeshStandardMaterial({map:kis,roughness:.85}));box.position.y=.45;box.castShadow=box.receiveShadow=true;g.add(box);
  const base=new THREE.Mesh(new THREE.BoxGeometry(1.16,.06,1.01),mat("marble",{color:"#cfc6b4"}));base.position.y=.03;g.add(base);
  const door=new THREE.Mesh(new THREE.BoxGeometry(.2,.32,.02),mat("gold",{color:"#c9a043",metalness:.7,roughness:.35}));door.position.set(.25,.42,-.48);g.add(door);
  const stone=new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),mat("bstone",{color:"#1a1412",roughness:.4}));stone.position.set(.56,.17,-.48);g.add(stone);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.06,.012,6,14),mat("silver",{color:"#c7c7c7",metalness:.8,roughness:.3}));ring.position.copy(stone.position);ring.rotation.y=Math.PI/2;g.add(ring);
  const hijr=new THREE.Mesh(new THREE.TorusGeometry(.85,.05,6,24,Math.PI),mat("marble"));hijr.rotation.x=-Math.PI/2;hijr.position.set(0,.05,.48);hijr.rotation.z=Math.PI;hijr.scale.set(1,1,2.2);g.add(hijr);
  g.rotation.y=Math.PI;return g;
}
function well(r=.35,x=0,z=0,y=0){const g=new THREE.Group();const rim=new THREE.Mesh(new THREE.CylinderGeometry(r,r*1.05,.22,14,1,true),mat("stone",{color:"#9a8a72",side:THREE.DoubleSide}));rim.position.y=.11;rim.castShadow=true;g.add(rim);
  const w=new THREE.Mesh(new THREE.CircleGeometry(r*.92,14),mat("wwater",{color:"#1f4c5c",roughness:.2}));w.rotation.x=-Math.PI/2;w.position.y=.12;g.add(w);g.position.set(x,y,z);return g}

/* ======================================================================
   SAHNALAR
   ====================================================================== */
function sceneMakka(){
  seed=11;const G=new THREE.Group();
  const M=[[24,2,15,15],[30,-16,13,14],[-26,-6,15,15],[-30,14,12,14],[-8,-42,10,16],[10,36,11,15],[42,30,14,18],[-42,-34,13,18],[62,8,17,20],[-62,30,15,20],[0,-82,14,24],[-82,-10,18,22],[85,-24,15,20],[-50,70,16,22],[50,70,15,22]];
  const NUR=[66,-72],SAVR=[42,84];
  const PADS=[[13,-13,2.4,.25],[15,-25,2.4,.3],[11.5,8,2,.6],[-4.5,-6.5,2.4,.15]];
  const hb=(x,z)=>{let h=0;for(const m of M){const d2=((x-m[0])**2+(z-m[1])**2)/(m[2+1]**2);h+=m[2]*Math.exp(-d2)*(.7+.6*fbm(x*.08,z*.08))}
    const r=Math.hypot(x,z);h+=sstep(22,70,r)*fbm(x*.05+3,z*.05)*12;
    h+=24*Math.exp(-(((x-NUR[0])**2+(z-NUR[1])**2)/120))+22*Math.exp(-(((x-SAVR[0])**2+(z-SAVR[1])**2)/150));
    h+=1.4*Math.exp(-(((x-9)**2+(z-5)**2)/5))+1.2*Math.exp(-(((x-13)**2+(z+33)**2)/5));
    h+=(fbm(x*.6,z*.6)-.5)*.25*sstep(4,10,r);return h*sstep(0,6,r)};
  PADS.forEach(p=>{let s=0;for(let k=0;k<9;k++){const a=k/9*6.28;s+=hb(p[0]+Math.cos(a)*p[2]*.6,p[1]+Math.sin(a)*p[2]*.6)}p[3]=Math.min(s/9,hb(p[0],p[1]))});
  const hf=(x,z)=>flatPads(hb(x,z),x,z,PADS);
  const cf=(x,z,y,ny,c)=>{const r=Math.hypot(x,z);const sand=C("#c9ab7c"),rock=C("#8a6e55"),dark=C("#5e4a3b"),mat_=C("#d6c7a8");
    c.copy(sand).lerp(rock,sstep(.8,3.5,y)).lerp(dark,sstep(.94,.75,ny)*.8);if(r<5)c.copy(mat_);c.offsetHSL(0,0,(fbm(x*.9,z*.9)-.5)*.07)};
  const T=terrainMesh(240,220,hf,cf);G.add(T);
  const K=kaaba();G.add(K);
  G.add(well(.22,2.1,1.2));
  const mq=new THREE.Mesh(new THREE.BoxGeometry(.14,.14,.14),mat("stone2",{color:"#bba98a"}));mq.position.set(.6,.07,-1.35);G.add(mq);
  // uylar
  const H=[],D=[],tents=[],palms=[],camels=[];
  for(let i=0;i<4000&&H.length<950;i++){const a=rnd()*Math.PI*2,r=5.6+Math.pow(rnd(),1.7)*55;const x=Math.cos(a)*r,z=Math.sin(a)*r*1.15;const y=hf(x,z);
    if(y>2.6)continue;if(hf(x+1,z)-y>.7||hf(x,z+1)-y>.7)continue;if(segDist(x,z,9,5,13,-33)<1.6)continue;if(PADS.some(p=>Math.hypot(x-p[0],z-p[1])<p[2]+.8))continue;if(Math.hypot(x-2.1,z-1.2)<1)continue;if(H.some(o=>Math.abs(o.x-x)<(o.sx+.9)/2&&Math.abs(o.z-z)<(o.sz+.9)/2))continue;
    const w=.8+rnd()*1.1,d=.8+rnd()*1,h=.5+rnd()*.7+(rnd()<.15?.6:0),ry=Math.round(rnd()*3)*Math.PI/2+(rnd()-.5)*.25;
    const cc=["#b9946a","#a7845c","#c3a47a","#9c8063","#b0a08a","#c9b08a"][Math.floor(rnd()*6)];
    H.push({x,y:y-.05,z,sx:w,sy:h,sz:d,ry,c:cc})}
  addHouses(G,H,"makka");
  for(let i=0;i<60;i++){const a=rnd()*Math.PI*2,r=60+rnd()*25,x=Math.cos(a)*r,z=Math.sin(a)*r;const y=hf(x,z);if(y>4)continue;tents.push({x,y,z,ry:rnd()*3,s:.9+rnd()*.5,c:["#2d241c","#3a2e22","#4a3a2a"][i%3]})}
  G.add(inst(tentGeom(),tmat("tent",{roughness:1},1),tents));
  for(let i=0;i<40;i++){const a=rnd()*Math.PI*2,r=8+rnd()*40,x=Math.cos(a)*r,z=Math.sin(a)*r;const y=hf(x,z);if(y>1.8)continue;palms.push({x,y,z,s:1.6+rnd()*.8})}
  addPalms(G,palms);
  G.add(landmark({x:13,y:hf(13,-13),z:-13,w:1.8,d:1.4,h:.9,up:.45,yd:1.1,palm:1,well:1,ry:-.4,col:"#d3b98f"}));
  G.add(landmark({x:15,y:hf(15,-25),z:-25,w:2.2,d:1.6,h:1,up:.5,yd:1.3,palm:1,ry:-.5,col:"#cbb08a"}));
  G.add(landmark({x:11.5,y:hf(11.5,8),z:8,w:1.7,d:1.3,h:.8,yd:1,shade:1,ry:-2.2,col:"#c8ae88"}));
  G.add(landmark({x:-4.5,y:hf(-4.5,-6.5),z:-6.5,w:2.6,d:1.9,h:1.1,shade:1,ry:.6,col:"#bfa27a"}));
  addRocks(G,hf,700,100,(x,z)=>Math.hypot(x,z)>14&&!PADS.some(p=>Math.hypot(x-p[0],z-p[1])<p[2]+1));
  addAcacias(G,scatter(hf,70,90,(x,z,y)=>Math.hypot(x,z)>40&&y<5));addShrubs(G,scatter(hf,260,95,(x,z,y)=>Math.hypot(x,z)>20).map(t=>({...t,s:t.s*.25})));
  addClouds(G,14,140,45);
  const L=[
   ["Ka'ba",0,0,1.4,"Ibrohim va Ismoil alayhimassalom qurgan Allohning uyi. Payg'ambarimiz 35 yoshlarida Quraysh uni qayta qurgan. Bu davrda Ka'ba atrofida masjid devorlari yo'q edi — tavof qilinadigan ochiq maydon va atrofida uylar bo'lgan. Masjidul Harom devorlari keyinroq, Umar r.a. davrida qurila boshlagan.",1],
   ["Hajarul asvad",.55,-.5,.5,"Ka'baning sharqiy burchagidagi qora tosh. 35 yoshlarida Payg'ambarimiz uni ridoga qo'yib, qabila boshliqlari bilan birga ko'tarib, o'z qo'llari bilan joyiga qo'ydilar.",0],
   ["Hijr Ismoil",0,1.3,.4,"Ka'baning shimoli-g'arbidagi yarim doira devor. Quraysh qurilishida halol mablag' yetmagani uchun Ka'baning bu qismi tashqarida qolgan — aslida u Ka'baning ichi hisoblanadi.",0],
   ["Zamzam",2.1,1.2,.5,"Ismoil alayhissalom oyog'i ostidan chiqqan muborak quduq. Bobolari Abdulmuttalib uni tushida ko'rsatilgan joydan qayta qazib topgan.",0],
   ["Maqomi Ibrohim",.6,-1.35,.4,"Ibrohim alayhissalom Ka'bani qurayotganda ustida turgan tosh. «Maqomi Ibrohimni namozgoh qilinglar» (Baqara, 125).",0],
   ["Safo",9,5,2,"Hojar onamiz suv izlab yugurgan tepalik. Payg'ambarimiz ochiq da'vatni shu yerga chiqib boshlaganlar: «Agar sizlarga tog' ortida otliqlar bor desam, ishonasizlarmi?» Abu Lahabning «Halok bo'l» deyishi va Masad surasi shu voqeada.",1],
   ["Marva",13,-33,2,"Sa'y Safo va Marva orasida yetti marta qilinadi — Hojar onamiz yo'lini eslab.",1],
   ["Dorul Arqam",11.5,8,1.5,"Safo yonidagi Arqam ibn Abul Arqam uyi — maxfiy da'vat davrida musulmonlar yig'iladigan birinchi «madrasa». Umar r.a. shu yerda Islomni qabul qilgan.",0],
   ["Dorun-nadva",-4.5,-6.5,1.5,"Quraysh kengashi uyi. Hijrat kechasi shu yerda Payg'ambarimizni o'ldirish fitnasi tuzilgan.",0],
   ["Payg'ambarimiz tug'ilgan uy",13,-13,1.5,"Ka'baning sharq tomonidagi, Abu Qubays tog'i etagidagi Bani Hoshim mahallasida (Suq al-Layl) joylashgan uy — rivoyatlarga ko'ra Payg'ambarimiz shu yerda tug'ilganlar. Keyinchalik bu joyda masjid, hozir esa kutubxona bor. Bino ko'rinishi o'sha davr Makka uylari asosida taxminiy qayta yaratilgan.",1],
   ["Xadicha onamiz uyi",15,-25,1.5,"Payg'ambarimiz Madinaga hijratgacha 28 yil shu uyda yashaganlar; farzandlarining ko'pi shu yerda tug'ilgan, birinchi vahiydan so'ng shu yerga qaytganlar.",0],
   ["Abu Qubays tog'i",25,2,15,"Ka'baning sharqidagi tog'. Shaqqul qamar mo'jizasi bilan bog'liq rivoyatlar uchraydi.",1],
   ["Qu'ayqi'on tog'i",-26,-6,15,"Ka'baning g'arbidagi tog'.",0],
   ["Shi'bi Abu Tolib",32,4,6,"Abu Qubays ortidagi dara — Bani Hoshim uch yil qamalda qolgan joy.",1],
   ["Nur tog'i — Hiro g'ori",NUR[0],NUR[1],24.5,"Ka'badan shimoli-sharqda, ~4–5 km (bu sahnada masofa qisqartirilgan — haqiqiy joylashuvni «🧭 Makka atrofi» sahnasida ko'ring). Balandligi dengiz sathidan 642 m. Payg'ambarimiz shu tog'dagi Hiro g'orida ibodat qilardilar va 40 yoshlarida birinchi vahiy — «Iqro'» shu yerda nozil bo'lgan.",1],
   ["Savr tog'i",SAVR[0],SAVR[1],22.5,"Ka'badan janubda (biroz sharqqa), ~4–5 km (bu sahnada qisqartirilgan — «🧭 Makka atrofi» sahnasida haqiqiy masofada). Balandligi ~750 m. Hijratda Payg'ambarimiz va Abu Bakr shu tog'dagi g'orda 3 kecha yashiringan — «Qayg'urma, Alloh biz bilan».",1]
  ];
  return {G,hf,L,cam:{p:[5,12,11],t:[0,.4,0]},sh:70,fogN:60,fogF:230};
}

function sceneMadina(){
  seed=23;const G=new THREE.Group();
  const MP_=[[4.8,-5.6,1.8,0]];
  const hf0=(x,z)=>{let h=0;
    const uh=Math.exp(-((z+62)**2)/90)*sstep(-40,-20,x)*(1-sstep(25,45,x));h+=uh*15*(.65+.7*fbm(x*.09,z*.09));
    h+=11*Math.exp(-((z-80)**2)/140)*Math.exp(-(x**2)/700);
    h+=4*Math.exp(-(((x+9)**2+(z+15)**2)/14));
    h+=1.1*Math.exp(-(((x+1)**2+(z+48)**2)/6));
    const harra=sstep(26,34,Math.abs(x+ (z*.08)));h+=harra*(.4+fbm(x*.4,z*.4)*.9);
    h-=.55*Math.exp(-((z+25)**2)/.35)*sstep(-30,-26,x)*(1-sstep(26,30,x));
    h-=.25*Math.exp(-((x+22)**2)/6);
    h+=(fbm(x*.3,z*.3)-.5)*.3;return h};
  const hf=(x,z)=>flatPads(hf0(x,z),x,z,MP_);
  const cf=(x,z,y,ny,c)=>{const harra=sstep(26,34,Math.abs(x+z*.08));c.set("#cdb48a");c.lerp(C("#9c7a5c"),sstep(1.5,6,y));c.lerp(C("#3b322d"),harra*.85);
    c.lerp(C("#8d9a5a"),.25*sstep(.55,.75,fbm(x*.12+5,z*.12))*(1-harra));if(y<-.2)c.set("#6b5440");c.offsetHSL(0,0,(fbm(x,z)-.5)*.06)};
  G.add(terrainMesh(240,220,hf,cf));
  // Masjidi Nabaviy
  const mud=new THREE.MeshStandardMaterial({color:"#b99a72",map:plasterTex(),roughness:.95}),frond=mat("frond",{color:"#8c7a46",roughness:1}),wood=mat("wood",{color:"#6e5434"});
  const W=5,Dd=5.4,wh=.32,t=.12;const walls=[[0,-Dd/2,W,t],[0,Dd/2,W,t],[-W/2,0,t,Dd],[W/2,0,t,Dd]];
  walls.forEach(([x,z,w,d],i)=>{const parts=i>1?[[z-Dd/4-.3,Dd/2-.6],[z+Dd/4+.3,Dd/2-.6]]:[[x,w]];parts.forEach(([c,len])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(i>1?t:len,wh,i>1?len:t),mud);m.position.set(i>1?x:c,wh/2,i>1?c:z);m.castShadow=m.receiveShadow=true;G.add(m)})});
  const pil=[];for(let r=0;r<3;r++)for(let k=0;k<8;k++)pil.push({x:-W/2+.4+k*(W-.8)/7,y:0,z:Dd/2-.25-r*.55,sx:.05,sy:wh+.02,sz:.05});
  for(let k=0;k<4;k++)pil.push({x:W/2-.3-k*.45,y:0,z:-Dd/2+.3,sx:.05,sy:wh,sz:.05});
  const pg=new THREE.CylinderGeometry(.5,.6,1,6);pg.translate(0,.5,0);G.add(inst(pg,wood,pil));
  const roof=new THREE.Mesh(new THREE.BoxGeometry(W-.1,.04,1.3),frond);roof.position.set(0,wh+.02,Dd/2-.7);roof.castShadow=true;G.add(roof);
  const suffa=new THREE.Mesh(new THREE.BoxGeometry(1.6,.04,.6),frond);suffa.position.set(W/2-.9,wh,-Dd/2+.35);suffa.castShadow=true;G.add(suffa);
  const minb=new THREE.Mesh(new THREE.BoxGeometry(.18,.18,.2),wood);minb.position.set(.35,.09,Dd/2-.3);G.add(minb);
  const hj=[];for(let i=0;i<9;i++)hj.push({x:W/2+.33,y:0,z:Dd/2-.35-i*.58,sx:.5,sy:.28,sz:.5,c:i===0?"#c4a47a":"#ad8f69"});
  const hg=new THREE.BoxGeometry(1,1,1);hg.translate(0,.5,0);G.add(inst(hg,new THREE.MeshStandardMaterial({roughness:.95}),hj));
  hj.forEach(h=>{const r=new THREE.Mesh(new THREE.BoxGeometry(.54,.03,.54),frond);r.position.set(h.x,.29,h.z);G.add(r)});
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(W-.1,Dd-.1),mat("court",{color:"#d8c39b"}));ground.rotation.x=-Math.PI/2;ground.position.y=.01;ground.receiveShadow=true;G.add(ground);
  // uylar, xurmolar
  const H=[],D=[],palms=[],tow=[];
  for(let i=0;i<4000&&H.length<650;i++){const a=rnd()*Math.PI*2,r=4.2+Math.pow(rnd(),1.6)*32;const x=Math.cos(a)*r,z=Math.sin(a)*r*1.1;const y=hf(x,z);
    if(Math.abs(x)<3.4&&Math.abs(z)<3.6)continue;if(Math.hypot(x-4.8,z+5.6)<2.6)continue;if(y>1.2||y<-.15)continue;if(Math.abs(z+25)<1.2)continue;if(Math.hypot(x-11,z-2)<3.5)continue;if(H.some(o=>Math.abs(o.x-x)<(o.sx+.8)/2&&Math.abs(o.z-z)<(o.sz+.8)/2))continue;
    const w=.7+rnd()*.9,d=.7+rnd()*.8,h=.35+rnd()*.45,ry=(rnd()-.5)*.5;H.push({x,y:y-.04,z,sx:w,sy:h,sz:d,ry,c:["#b4956c","#a88a62","#c1a57d","#9f8361"][Math.floor(rnd()*4)]})}
  addHouses(G,H,"madina");
  for(let i=0;i<2600&&palms.length<1100;i++){const x=(rnd()-.5)*150,z=(rnd()-.5)*150;const y=hf(x,z);
    const grove=fbm(x*.07+2,z*.07+7);const south=sstep(0,20,z)*(1-sstep(60,75,z));if(grove+south*.25<.55)continue;if(y>1||y<-.1)continue;if(Math.abs(x)<4&&Math.abs(z)<4)continue;if(Math.abs(z+25)<1.5)continue;if(sstep(26,34,Math.abs(x+z*.08))>.3)continue;
    palms.push({x,y,z,s:1.4+rnd()*.9})}
  addPalms(G,palms);
  for(const [x,z,n] of [[26,24,6],[16,42,5],[-14,30,4]])for(let k=0;k<n;k++){const xx=x+(rnd()-.5)*7,zz=z+(rnd()-.5)*7;tow.push({x:xx,y:hf(xx,zz)-.05,z:zz,sx:.9,sy:1.4+rnd()*.6,sz:.9,c:"#8d775e"})}
  G.add(inst(hg,new THREE.MeshStandardMaterial({map:plasterTex(),roughness:.95}),tow));
  const q=new THREE.Group();[[0,-.75,1.5,.12],[0,.75,1.5,.12],[-.75,0,.12,1.5],[.75,0,.12,1.5]].forEach(([x,z,w,d])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,.28,d),mud);m.position.set(x,.14,z);m.castShadow=true;q.add(m)});
  const qr=new THREE.Mesh(new THREE.BoxGeometry(1.5,.03,.6),frond);qr.position.set(0,.29,.45);q.add(qr);q.position.set(5,hf(5,48),48);G.add(q);
  const qb=q.clone();qb.position.set(-22,hf(-22,-14),-14);qb.scale.setScalar(.8);G.add(qb);
  const graves=[];for(let i=0;i<90;i++){const x=11+(rnd()-.5)*5,z=2+(rnd()-.5)*5;graves.push({x,y:hf(x,z),z,sx:.06,sy:.08,sz:.14,ry:.1,c:"#7b6e60"})}
  const gg=new THREE.BoxGeometry(1,1,1);gg.translate(0,.5,0);G.add(inst(gg,new THREE.MeshStandardMaterial({roughness:1}),graves,false));
  G.add(well(.3,-20,-36,hf(-20,-36)));
  G.add(landmark({x:4.8,y:hf(4.8,-5.6),z:-5.6,w:1.5,d:1.2,h:.6,up:.5,yd:.9,palm:1,brick:1,ry:2.6,col:"#c2a37b"}));
  addRocks(G,hf,600,110,(x,z)=>Math.abs(x+z*.08)>26||Math.abs(z+62)<12);
  addShrubs(G,scatter(hf,300,90,(x,z,y)=>Math.hypot(x,z)>8&&Math.abs(z+25)>2).map(t=>({...t,s:t.s*.22})));
  addAcacias(G,scatter(hf,50,95,(x,z,y)=>Math.hypot(x,z)>34&&y<3));addClouds(G,14,140,45);
  const L=[
   ["Masjidi Nabaviy",0,0,1,"Hijratning 1-yilida Payg'ambarimiz sahobalar bilan birga o'z qo'llari bilan qurgan masjid: devorlari xom g'ishtdan, ustunlari xurmo tanasidan, tomi xurmo shoxlaridan. Avval qibla shimolda (Quddus tomonda) edi, 2-h.da janubga — Ka'baga o'zgardi. 7-h.da kengaytirilgan (bu yerda ~50×54 m ko'rinishida).",1],
   ["Suffa",W/2-.9,-Dd/2+.35,.6,"Masjidning shimoliy qismidagi soyabon — uysiz, kambag'al sahobalar (Suffa ahli) yashab, ilm o'rganadigan joy. Abu Hurayra shulardan edi.",0],
   ["Ummahotul mo'minin hujralari",W/2+.33,0,.7,"Masjidning sharqiy devori yonida Payg'ambarimiz ayollarining kichik hujralari bo'lgan. Oisha onamiz hujrasida Payg'ambarimiz vafot etib, o'sha yerga dafn qilinganlar.",1],
   ["Minbar",.35,Dd/2-.3,.5,"Avval Payg'ambarimiz xurmo tanasiga suyanib xutba qilardilar. Uch pog'onali yog'och minbar yasalgach, xurmo tanasi ingrab yig'lagan (Buxoriy).",0],
   ["Abu Ayyub Ansoriy uyi",4.8,-5.6,1.4,"Ikki qavatli uy. Hijratda Qasvo tuyasi shu yerga cho'kdi. Masjid va hujralar qurilguncha Payg'ambarimiz 7 oyga yaqin shu uyning pastki qavatida yashadilar; Abu Ayyub hurmat yuzasidan u zotni yuqori qavatga ko'chishlarini so'ragan (Muslim).",1],
   ["Baqi' qabristoni",11,2,.6,"Madinaning asosiy qabristoni. Usmon ibn Maz'un (birinchi dafn qilingan muhojir), o'g'illari Ibrohim, qizlari, ko'plab ayollari va sahobalar shu yerda.",1],
   ["Uhud tog'i",0,-62,15,"«Uhud bizni yaxshi ko'radigan, biz ham uni yaxshi ko'radigan tog'» (Buxoriy). 3-h.da Uhud jangi shu tog' etagida bo'lgan (asl masofa ~5 km).",1],
   ["Jabal Rumot (kamonchilar tepaligi)",-1,-48,1.6,"Uhudda 50 kamonchi turgan kichik tepalik. Ularning joyni tashlab ketishi jang taqdirini o'zgartirdi.",0],
   ["Uhud shahidlari",3,-50,1,"Hamza r.a. va 70 sahoba Uhud etagida dafn qilingan.",0],
   ["Xandaq",0,-25,.4,"5-h.da Salmon Forsiy maslahati bilan Madinaning ochiq shimoliy tomoniga qazilgan xandaq. Sharq va g'arbdagi qora toshli harra yerlari tabiiy to'siq edi.",1],
   ["Sal' tog'i",-9,-15,4.5,"Xandaq g'azotida musulmonlar qo'shini shu tog'ni orqaga olib turgan.",0],
   ["Quba masjidi",5,48,1,"Islomdagi birinchi masjid — hijratda Madinaga kirishdan oldin qurilgan (asl masofa ~3 km). «Taqvo asosiga qurilgan masjid» (Tavba, 108).",1],
   ["Masjidi Qiblatayn",-22,-14,1,"«Ikki qiblali masjid» — rivoyatlarga ko'ra qibla o'zgarishi haqidagi oyat shu yerda namoz paytida yetib kelgan.",0],
   ["Ruma qudug'i",-20,-36,.6,"Usmon r.a. yahudiy egasidan sotib olib, musulmonlarga vaqf qilgan quduq.",0],
   ["Bani Qurayza qal'alari",26,24,2.2,"Xandaqda ahdni buzgan yahudiy qabilasining qo'rg'onlari (utum).",0],
   ["Harra (qora toshli yerlar)",33,0,1.2,"Madinaning sharq va g'arbidagi vulqon toshli yerlar — ot va tuya yura olmasdi, shuning uchun xandaq faqat shimolga qazilgan.",0],
   ["Ayr tog'i",0,80,11,"Madinaning janubidagi tog'. Hadisda Madina haromi «Ayrdan Savrgacha» deb belgilangan (Buxoriy, Muslim).",0],
   ["Aqiq vodiysi",-22,6,.4,"Madinaning g'arbidan o'tadigan muborak vodiy. «Bu muborak vodiyda namoz o'qi» (Buxoriy).",0]
  ];
  return {G,hf,L,cam:{p:[7,8,13],t:[0,.3,0]},sh:60,fogN:55,fogF:220};
}

function sceneBadr(){
  seed=37;const G=new THREE.Group();
  const hf=(x,z)=>{const r=Math.hypot(x*.9,z);let h=sstep(30,70,r)*(6+fbm(x*.05,z*.05)*16);
    h+=9*Math.exp(-(((x+40)**2+(z+30)**2)/200))+8*Math.exp(-(((x-45)**2+(z+10)**2)/250))+7*Math.exp(-(((x-10)**2+(z-55)**2)/260));
    h+=1.6*Math.exp(-(((x-14)**2+(z+12)**2)/10));
    h+=(fbm(x*.25,z*.25)-.5)*.7+2.2*Math.exp(-(((x-6)**2+(z-26)**2)/40))*fbm(x*.5,z*.5);
    h-=sstep(-60,-25,x)*.0;return h};
  const cf=(x,z,y,ny,c)=>{c.set("#d2b07c").lerp(C("#a98157"),sstep(2,9,y)).lerp(C("#6e5643"),sstep(.95,.78,ny)*.7);c.offsetHSL(0,0,(fbm(x*.8,z*.8)-.5)*.08)};
  G.add(terrainMesh(240,200,hf,cf));
  [[-2,-6],[3,-4],[-6,-1],[1,2],[7,-1]].forEach(([x,z])=>G.add(well(.3,x,z,hf(x,z))));
  const hawd=new THREE.Mesh(new THREE.BoxGeometry(1.4,.12,.9),mat("wwater",{color:"#2c6c80",roughness:.15}));hawd.position.set(-1,hf(-1,-8)+.05,-8);G.add(hawd);
  const ar=new THREE.Group();const wood=mat("wood",{color:"#6e5434"}),frond=mat("frond",{color:"#8c7a46",roughness:1});
  for(const [x,z] of [[-.4,-.3],[.4,-.3],[-.4,.3],[.4,.3]]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.6,5),wood);p.position.set(x,.3,z);p.castShadow=true;ar.add(p)}
  const rf=new THREE.Mesh(new THREE.BoxGeometry(1,.04,.8),frond);rf.position.y=.62;rf.castShadow=true;ar.add(rf);ar.position.set(14,hf(14,-12),-12);G.add(ar);
  const tents=[],camels=[],mcam=[];
  for(let i=0;i<70;i++){const x=(rnd()-.5)*34,z=22+rnd()*16;tents.push({x,y:hf(x,z),z,ry:rnd()*3,s:.9+rnd()*.5,c:["#2d241c","#4a3a2a","#5b4631","#7a2e22"][i%4]})}
  G.add(inst(tentGeom(),tmat("tent",{roughness:1},1),tents));
  addRocks(G,hf,650,110,(x,z)=>Math.hypot(x*.9,z)>16);
  addShrubs(G,scatter(hf,320,90,(x,z,y)=>Math.hypot(x,z)>6).map(t=>({...t,s:t.s*.22})));
  addAcacias(G,scatter(hf,45,80,(x,z,y)=>y<4&&Math.hypot(x,z)>12));
  const pl=scatter(hf,40,30,(x,z,y)=>Math.hypot(x+2,z+4)<12&&Math.hypot(x+2,z+4)>3);addPalms(G,pl.map(p=>({...p,s:1.3+p.s*.6})));addClouds(G,14,140,45);
  const L=[
   ["Badr quduqlari",0,-3,1,"Badr — Makka-Shom karvon yo'lidagi suv manbai. Hubob ibn Munzir maslahati bilan musulmonlar dushmanga eng yaqin quduq yonida to'xtab, boshqalarini yopib, hovuz qurishdi (Ibn Hishom).",1],
   ["Hovuz",-1,-8,.6,"Musulmonlar qurgan suv hovuzi — Quraysh suvsiz qoldi.",0],
   ["Ariysh (soyabon)",14,-12,2.3,"Sa'd ibn Muoz taklifi bilan tepalikda Payg'ambarimiz uchun qurilgan soyabon. U zot shu yerda tun bo'yi Allohga duo qilganlar.",1],
   ["Musulmonlar (Al-Udvatud-dunyo)",0,-20,1.5,"Vodiyning Madina tomonidagi yaqin cheti. 313 ga yaqin sahoba, 70 tuya va 2 ot.",1],
   ["Quraysh qarorgohi (Al-Udvatul-qusvo)",0,30,2,"Vodiyning uzoq cheti — 1000 ga yaqin mushrik, 100 ot va ko'plab tuyalar. Jang kechasi Alloh yomg'ir yog'dirdi: musulmonlar tomonida qum qotib, mushriklar tomoni loy bo'ldi (Anfol, 11).",1],
   ["Jang maydoni",2,6,.6,"2-h., 17 Ramazon, juma kuni. Alloh 1000 farishta bilan yordam berdi (Anfol, 9). 14 sahoba shahid, 70 mushrik o'ldirildi, 70 tasi asir olindi.",1],
   ["Karvon yo'li (dengiz tomon)",-55,0,3,"Abu Sufyon karvoni xavfni sezib, g'arbga — Qizil dengiz sohili bo'ylab burilib, qutulib ketdi.",0],
   ["Badr shahidlari",-8,-12,1,"Badrda shahid bo'lgan 14 sahoba shu yerda dafn qilingan.",0]
  ];
  return {G,hf,L,cam:{p:[10,16,-30],t:[0,0,4]},sh:70,fogN:70,fogF:240};
}


/* ---------- Makka atrofi: haqiqiy masofalar (1 birlik = 100 m, balandlik ×2) ---------- */
function sceneAtrof(){
  seed=55;const G=new THREE.Group();const OX=80,OZ=30;const p=(x,z)=>[x-OX,z-OZ];
  const KA=[0,0],NUR=[36.5,-39.6],SAVR=[25.5,50.1],MINA=[69.5,10.2],MUZ=[114,43],ARAF=[163.7,75.2],MUAL=[2.5,-10.2],TAN=[-15.4,-52.5];
  const COR=[[0,-30],[0,-12],[2,-8],[12,-12],[30,-6],[50,2],[69.5,10.2],[90,24],[114,43],[135,58],[160,76]],WAD=[[0,0],[3,18],[10,34],[14,46]];
  const pk=[[NUR,7.3,3.2],[SAVR,9.5,4.5],[[4,.5],2.9,1.5],[[-4,-1],3,1.7],[[7,3.5],2.6,1.8],[ARAF,1.3,1.1]];
  const hf=(xw,zw)=>{const x=xw+OX,z=zw+OZ;
    let dv=1e9;for(let i=0;i<COR.length-1;i++)dv=Math.min(dv,segDist(x,z,COR[i][0],COR[i][1],COR[i+1][0],COR[i+1][1]));for(let i=0;i<WAD.length-1;i++)dv=Math.min(dv,segDist(x,z,WAD[i][0],WAD[i][1],WAD[i+1][0],WAD[i+1][1]));
    const wv=x>95?8:x>60?3.5:3;let vf=sstep(wv,wv+7,dv);vf=Math.min(vf,sstep(20,34,Math.hypot((x-ARAF[0])*.8,z-ARAF[1]-3)));
    let h=.2+(1.4+fbm(x*.06,z*.06)*3.4+fbm(x*.3,z*.3)*.9)*vf;
    for(const [c,hh,s] of pk){const d2=((x-c[0])**2+(z-c[1])**2)/(s*s);h+=hh*Math.exp(-d2)*(.85+.3*fbm(x*.5,z*.5))}
    h+=1.2*Math.exp(-(((x-NUR[0]-1.5)**2+(z-NUR[1]+1)**2)/1.2));return h};
  const cf=(x,z,y,ny,c)=>{c.set("#cdb084").lerp(C("#8f7357"),sstep(.8,3.5,y)).lerp(C("#5e4b3c"),sstep(.95,.72,ny)*.75);c.offsetHSL(0,0,(fbm(x*.4,z*.4)-.5)*.07)};
  const T=terrainMesh(260,240,hf,cf,200,90);G.add(T);
  const at=(pt,yo=0)=>{const [x,z]=p(pt[0],pt[1]);return new THREE.Vector3(x,hf(x,z)+yo,z)};
  // Makka shahri (VII asr) — kichik uylar vodiyda
  const H=[];for(let i=0;i<3000&&H.length<420;i++){const x=(rnd()-.5)*22,z=-14+rnd()*30;if(Math.hypot(x,z)<.7)continue;const [xw,zw]=p(x,z);const y=hf(xw,zw);if(y>.9)continue;
    const s=.12+rnd()*.12;H.push({x:xw,y:y-.01,z:zw,sx:s,sy:.08+rnd()*.08,sz:s*(.8+rnd()*.4),ry:rnd()*.4,c:["#b9946a","#a7845c","#c3a47a"][i%3]})}
  const hg=new THREE.BoxGeometry(1,1,1);hg.translate(0,.5,0);G.add(inst(hg,tmat("plaster",{},1),H));
  const k=kaaba();k.scale.setScalar(.14);k.position.copy(at(KA));G.add(k);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,9,12,1,true),new THREE.MeshBasicMaterial({color:"#ffd36b",transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}));beam.position.copy(at(KA,4.5));G.add(beam);
  const cave=(pt)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.35,10,8),new THREE.MeshStandardMaterial({color:"#1a120c",roughness:1}));m.scale.set(1,.7,.6);m.position.copy(at(pt,.1));G.add(m);
    const r=new THREE.Mesh(new THREE.TorusGeometry(.9,.08,8,30),new THREE.MeshBasicMaterial({color:"#ffd36b"}));r.rotation.x=-Math.PI/2;r.position.copy(at(pt,.15));G.add(r);return r};
  const HIRA=[NUR[0]-.8,NUR[1]+.9],THAWRC=[SAVR[0]-.5,SAVR[1]-.6];
  const rings=[cave(HIRA),cave(THAWRC)];G.userData.rings=rings;
  const route=(pts,col,r=.18)=>{const v=pts.map(q=>at(q,.25));const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v),200,r,6),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.5}));G.add(m)};
  route([KA,[3,12],[9,26],[16,38],[22,46],THAWRC],"#c0392b");
  route([KA,[2,-8],[12,-12],[30,-6],[50,2],MINA,[90,24],MUZ,[135,58],ARAF],"#2f9a6b",.14);
  route([KA,[6,-12],[18,-24],[30,-34],HIRA],"#d4a94a",.12);
  for(let j=0;j<3;j++){const s=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,.7,8),tmat("rock",{color:"#9a8a75"},1));s.position.copy(at([MINA[0]-4+j*2.2,MINA[1]-1.5+j*.9],.35));G.add(s)}
  addRocks(G,hf,900,120,(x,z)=>hf(x,z)>1.2);addAcacias(G,scatter(hf,90,120,(x,z,y)=>y<1.1).map(t=>({...t,s:t.s*.6})));
  const km=q=>(Math.hypot(q[0],q[1])/10).toFixed(1).replace(".0","");
  const L=[
   ["Ka'ba (Masjidul Harom)",...p(0,0),1.4,"Makka — Ibrohim vodiysi (Vodiy Ibrohim) deb ataladigan tor, qumli vodiyning eng past joyida, dengiz sathidan ~277 m balandlikda. Atrofi tog'lar bilan o'ralgan: sharqda Abu Qubays, g'arbda Qu'ayqi'on. Shuning uchun Ka'ba haqiqatan ham tog'lar orasidagi vodiyda turadi. Ibrohim a.s. duosi: «Robbimiz, men zurriyotimdan ba'zilarini ekin o'smaydigan vodiyga, Sening hurmatli uying oldiga joylashtirdim» (Ibrohim, 37).",1],
   ["Abu Qubays tog'i",...p(4,.5),1,"Ka'badan bevosita sharqda, ~400 m. Safo tepaligi uning etagida edi (keyinchalik ajratilgan).",1],
   ["Qu'ayqi'on tog'i",...p(-4,-1),1,"Ka'badan g'arbda. Marva tepaligi uning etagiga tutashgan edi.",0],
   ["Jannatul Mu'allo (Hajun)",...p(MUAL[0],MUAL[1]),.5,`Ka'badan shimolda, ~${km(MUAL)} km. Xadicha onamiz, Abdulmuttalib va Abu Tolib shu qabristonda dafn qilingan.`,0],
   ["Nur tog'i — Hiro g'ori",...p(HIRA[0],HIRA[1]),.6,`Ka'badan shimoli-sharqda, to'g'ri chiziqda ~${km(HIRA)} km (yo'l bo'ylab ~4–6 km). Tog' balandligi dengiz sathidan 642 m, vodiydan ~365 m baland. Hiro g'ori cho'qqiga yaqin joyda; g'orning ichki tomoni Ka'ba tomonga qaragan. Payg'ambarimiz shu yerda ibodat qilardilar va 40 yoshlarida birinchi vahiy — «Iqro'» nozil bo'ldi. Sariq yo'l — Makkadan Hiroga taxminiy yo'nalish.`,1],
   ["Savr tog'i — Savr g'ori",...p(THAWRC[0],THAWRC[1]),.6,`Ka'badan janubda (biroz sharqqa), to'g'ri chiziqda ~${km(THAWRC)} km. Balandligi ~750 m — atrofdagi eng baland tog'lardan. Hijrat kechasi Payg'ambarimiz va Abu Bakr shimoldagi Madinaga emas, aksincha janubga — shu g'orga yo'l olib, 3 kecha yashiringan (Tavba, 40). Qizil yo'l — taxminiy yo'nalish.`,1],
   ["Mino",...p(MINA[0],MINA[1]),.5,`Ka'badan sharqda, ~${km(MINA)} km. Tog'lar orasidagi tor vodiy — haj kunlari shu yerda qolinadi va Jamaralarga tosh otiladi. Aqaba bay'atlari Mino yaqinidagi Aqaba degan joyda bo'lgan.`,1],
   ["Muzdalifa (Mash'arul Harom)",...p(MUZ[0],MUZ[1]),.5,`Ka'badan ~${km(MUZ)} km sharqi-janubi-sharqda, Mino bilan Arofat oralig'ida. Hojilar Arofatdan qaytib, shu yerda tunaydi.`,1],
   ["Arofat — Jabalur-Rahma",...p(ARAF[0],ARAF[1]),1.6,`Ka'badan ~${km(ARAF)} km janubi-sharqda — keng tekislik. Haj ruknining asosi — Arafa kuni shu yerda turish. 10-hijriyda Payg'ambarimiz Vidolashuv xutbasini Arofatda o'qiganlar. Yashil yo'l — Makka → Mino → Muzdalifa → Arofat haj yo'li.`,1],
   ["Tan'im (Masjidi Oisha)",...p(TAN[0],TAN[1]),.5,`Ka'badan shimolda, ~${km(TAN)} km — Harom chegarasidagi eng yaqin joy. Oisha onamiz umra uchun shu yerdan ehrom bog'lagan.`,0]
  ];
  const c0=p(40,0),c1=p(10,105);return {G,hf,L,cam:{p:[c1[0],95,c1[1]],t:[c0[0],0,c0[1]]},sh:150,fogN:220,fogF:520,atrof:true};
}
function addPalms(G,list){
  const {trunk,crown}=palmGeoms();
  G.add(inst(trunk,tmat("bark",{color:"#8a6c4a"},1),list.map(p=>({x:p.x,y:p.y,z:p.z,sx:p.s,sy:p.s,sz:p.s,ry:p.x*3}))));
  G.add(inst(crown,new THREE.MeshStandardMaterial({map:frondTex(),alphaTest:.45,side:THREE.DoubleSide,roughness:.8,color:"#c9d9a0"}),list.map(p=>({x:p.x+Math.sin(p.s*2.2)*.03*p.s,y:p.y+p.s*.98,z:p.z,s:p.s,ry:p.z*2.3}))));
}

/* ---------- Arabiston (hudud) ---------- */
function sceneRegion(D){
  seed=5;const G=new THREE.Group();
  const X=lo=>(lo-42)*3.7,Z=la=>(24-la)*4;const tp=a=>a.map(p=>[X(p[1]),Z(p[0])]);
  const asia=tp(D.GEO.asia),af=tp(D.GEO.africa),gu=tp(D.GEO.gulf),cy=tp(D.GEO.cyprus);
  const ranges=D.RANGES.map(r=>({p:tp(r.p),h:r.h[1]/30,c:r.c}));
  const rivers=[D.GEO.nile,D.GEO.euphrates,D.GEO.tigris].map(tp);
  const land=(x,z)=>(pip(x,z,asia)&&!pip(x,z,gu))||pip(x,z,af)||pip(x,z,cy);
  const cache=new Map();
  const hf=(x,z)=>{const k=(x*100|0)+","+(z*100|0);if(cache.has(k))return cache.get(k);
    let h;if(!land(x,z))h=-.7-fbm(x*.1,z*.1)*.6;else{h=.25+fbm(x*.15,z*.15)*.55;
      for(const r of ranges){let d=1e9;for(let i=0;i<r.p.length-1;i++)d=Math.min(d,segDist(x,z,r.p[i][0],r.p[i][1],r.p[i+1][0],r.p[i+1][1]));h+=r.h*2.6*Math.exp(-(d*d)/1.1)*(.55+.9*fbm(x*.7,z*.7))}}
    cache.set(k,h);return h};
  const cf=(x,z,y,ny,c)=>{if(y<0){c.set("#3a6f86");return}
    let rv=1e9;for(const r of rivers)for(let i=0;i<r.length-1;i++)rv=Math.min(rv,segDist(x,z,r[i][0],r[i][1],r[i+1][0],r[i+1][1]));
    c.set("#e3c48d");const dune=(Math.hypot((x-X(50))/12,(z-Z(20))/8)<1||Math.hypot((x-X(41.3))/7,(z-Z(28.3))/4)<1)?1:0;
    if(dune)c.lerp(C("#e9a85e"),.55+.25*Math.sin(x*3+fbm(x,z)*4));
    const green=Math.max(Math.exp(-rv*rv/1.2),sstep(31,34.5,24-z/4)*sstep(37.5,35.5,42+x/3.7)*.8,Math.exp(-((x-X(44))**2+(z-Z(15))**2)/30)*.7,Math.exp(-((x-X(38.5))**2+(z-Z(12.5))**2)/60)*.8);
    c.lerp(C("#8ea65a"),green*.8);c.lerp(C("#9a7a57"),sstep(.9,2.6,y));c.lerp(C("#6e5845"),sstep(.92,.7,ny)*.6);if(y<.12)c.lerp(C("#efe0b8"),.5);c.offsetHSL(0,0,(fbm(x*2,z*2)-.5)*.05)};
  G.add(terrainMesh(100,240,hf,cf,112,150));
  for(const r of rivers){const pts=r.map(p=>new THREE.Vector3(p[0],Math.max(hf(p[0],p[1]),0)+.04,p[1]));const tb=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),120,.07,5),mat("river",{color:"#3f8fb8",roughness:.3}));G.add(tb)}
  const marks=[];const L=[];
  D.MPOINTS.forEach((p,i)=>{const x=X(p[2]),z=Z(p[1]),y=Math.max(hf(x,z),0);const col={s:"#14634a",j:"#c0392b",p:"#2e6fa3",f:"#7b4f9a"}[p[3]];
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,1,5),mat("pole",{color:"#e8e0cc"}));pole.position.set(x,y+.5,z);G.add(pole);
    let top;if(p[0]==="Makka"){top=kaaba();top.scale.setScalar(.45);top.position.set(x,y+1,z);}else{top=new THREE.Mesh(new THREE.OctahedronGeometry(.2),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.35,roughness:.4}));top.position.set(x,y+1.15,z)}
    top.castShadow=true;G.add(top);marks.push(top);L.push([p[0],x,z,y+1.6,p[5],p[4],p[3]])});
  const hp=D.HIJ.map(h=>new THREE.Vector3(X(h[1]),Math.max(hf(X(h[1]),Z(h[0])),0)+.08,Z(h[0])));
  const curve=new THREE.CatmullRomCurve3(hp);const tube=new THREE.Mesh(new THREE.TubeGeometry(curve,200,.06,6),new THREE.MeshStandardMaterial({color:"#c0392b",emissive:"#c0392b",emissiveIntensity:.4}));tube.geometry.setDrawRange(0,0);G.add(tube);
  addClouds(G,18,60,14);
  return {G,hf,L,marks,curve,tube,X,Z,cam:{p:[X(39.4)+6,26,Z(23)+26],t:[X(39.4),0,Z(23)]},sh:60,fogN:70,fogF:200,region:true,water:true};
}

/* ======================================================================
   DVIGATEL
   ====================================================================== */
export function mount(el,api){
  const R=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
  R.setPixelRatio(Math.min(devicePixelRatio,2));R.setSize(el.clientWidth,el.clientHeight);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
  R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.outputColorSpace=THREE.SRGBColorSpace;
  el.appendChild(R.domElement);R.domElement.className="w3cv";
  const labWrap=document.createElement("div");labWrap.className="w3labs";el.appendChild(labWrap);
  const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(50,el.clientWidth/el.clientHeight,.1,800);
  const ctl=new OrbitControls(cam,R.domElement);ctl.enableDamping=true;ctl.dampingFactor=.08;ctl.maxPolarAngle=1.42;ctl.screenSpacePanning=false;
  const hemi=new THREE.HemisphereLight("#cfe8ff","#b08a5a",.9);scene.add(hemi);
  const sun=new THREE.DirectionalLight("#fff1d6",2.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;scene.add(sun);scene.add(sun.target);
  const skyU={top:{value:C("#4f8fd0")},bot:{value:C("#e9dcc0")},sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:C("#fff3d0")},night:{value:0}};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(500,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:skyU,
    vertexShader:"varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform vec3 top,bot,sunCol,sunDir;uniform float night;varying vec3 vP;float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}void main(){float t=clamp(vP.y*1.6+.15,0.,1.);vec3 c=mix(bot,top,pow(t,.7));float s=max(dot(vP,normalize(sunDir)),0.);c+=sunCol*pow(s,600.)*3.+sunCol*pow(s,12.)*.35;vec3 q=floor(vP*420.);float st=step(.9975,h(q))*night*smoothstep(0.,.3,vP.y);c+=vec3(st);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}"}));
  scene.add(sky);
  const pmrem=new THREE.PMREMGenerator(R);const envScene=new THREE.Scene();const envSky=sky.clone();envScene.add(envSky);let envRT=null;
  function updEnv(){if(envRT)envRT.dispose();envRT=pmrem.fromScene(envScene,.02);scene.environment=envRT.texture;scene.environmentIntensity=.55}
  const wn=(()=>{const N=256,D=new Uint8ClampedArray(N*N*4),Hh=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++)Hh[j*N+i]=pfbm(i/N*6,j/N*6,6,5)+.3*Math.sin((i/N+pfbm(i/N*3,j/N*3,3,2)*.3)*Math.PI*2*10);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const l=Hh[j*N+(i+N-1)%N],r=Hh[j*N+(i+1)%N],t=Hh[((j+N-1)%N)*N+i],b=Hh[((j+1)%N)*N+i];const nx=(l-r)*3,ny=(t-b)*3,L=Math.hypot(nx,ny,1),k=(j*N+i)*4;D[k]=(nx/L*.5+.5)*255;D[k+1]=(ny/L*.5+.5)*255;D[k+2]=(1/L*.5+.5)*255;D[k+3]=255}
    const c=document.createElement("canvas");c.width=c.height=N;c.getContext("2d").putImageData(new ImageData(D,N,N),0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(40,40);return t})();
  const stars=null;
  let water=null;let cur=null,curName="",animT=0,hijAnim=null,camel=null,auto=false,tod=0;
  const fires=[];
  function setTOD(k){tod=k;const P=[
    {n:"Kunduz",sd:[.25,.9,.38],top:"#4f8fd0",bot:"#e9dcc0",sc:"#fff1d6",si:2.0,hs:"#cfe8ff",hg:"#b08a5a",hi:.85,fog:"#e3d6bb",exp:1.05,night:0},
    {n:"Shom",sd:[-.8,.18,.3],top:"#3b4f86",bot:"#f2a65a",sc:"#ffb26b",si:2.2,hs:"#ffc9a0",hg:"#5a3b2a",hi:.6,fog:"#e0a77a",exp:1.0,night:0},
    {n:"Tun",sd:[.4,.6,-.6],top:"#06102a",bot:"#233a5e",sc:"#b4c8ff",si:1.0,hs:"#6f84bd",hg:"#2a2018",hi:.7,fog:"#142038",exp:1.35,night:1}][k];
    skyU.top.value.set(P.top);skyU.bot.value.set(P.bot);skyU.sunCol.value.set(P.sc);skyU.night.value=P.night;skyU.sunDir.value.set(...P.sd).normalize();
    sun.color.set(P.sc);sun.intensity=P.si;hemi.color.set(P.hs);hemi.groundColor.set(P.hg);hemi.intensity=P.hi;R.toneMappingExposure=P.exp;
    if(scene.fog)scene.fog.color.set(P.fog);placeSun();updEnv();fires.forEach(f=>f.visible=k===2);return P.n}
  function placeSun(){if(!cur)return;const d=skyU.sunDir.value;const c=ctl.target;sun.position.set(c.x+d.x*80,c.y+d.y*80,c.z+d.z*80);sun.target.position.copy(c);
    const s=sun.shadow.camera;const k=cur.sh*.5;s.left=-k;s.right=k;s.top=k;s.bottom=-k;s.near=1;s.far=260;s.updateProjectionMatrix()}
  function clearScene(){if(!cur)return;scene.remove(cur.G);cur.G.traverse(o=>{if(o.geometry)o.geometry.dispose()});labWrap.innerHTML="";if(water){scene.remove(water);water=null}fires.length=0;hijAnim=null;camel=null}
  function build(name){
    clearScene();curName=name;
    cur=name==="makka"?sceneMakka():name==="madina"?sceneMadina():name==="badr"?sceneBadr():name==="atrof"?sceneAtrof():sceneRegion(api.data);
    scene.add(cur.G);scene.fog=new THREE.Fog("#e3d6bb",cur.fogN,cur.fogF);
    if(cur.water){water=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:"#1f6f96",roughness:.12,metalness:.25,normalMap:wn,normalScale:new THREE.Vector2(.55,.55),transparent:true,opacity:.92,envMapIntensity:1.2}));water.rotation.x=-Math.PI/2;water.position.y=-.02;water.receiveShadow=true;scene.add(water)}
    if(name!=="region"){seed=91;for(let i=0;i<24;i++){const a=rnd()*6.28,r=6+rnd()*40,x=Math.cos(a)*r,z=Math.sin(a)*r,y=cur.hf(x,z);if(y>2)continue;
      const f=new THREE.PointLight("#ffa040",2.5,7,2);f.position.set(x,y+.35,z);const fm=new THREE.Mesh(new THREE.SphereGeometry(.06,6,5),new THREE.MeshBasicMaterial({color:"#ffb050"}));fm.position.copy(f.position);const gF=new THREE.Group();gF.add(f,fm);if(fires.length<8)gF.add(f);else gF.remove(f);cur.G.add(gF);fires.push(gF)}}
    cur.labs=cur.L.map((l,i)=>{const d=document.createElement("button");d.className="w3lab"+(l[5]?" maj":"")+(l[6]?" c"+l[6]:"");d.innerHTML=`<span>${l[0]}</span>`;d.onclick=e=>{e.stopPropagation();select(i,true)};labWrap.appendChild(d);return {el:d,v:new THREE.Vector3(l[1],cur.region?l[3]:cur.hf(l[1],l[2])+Math.min(l[3],1.5)+.3,l[2])}});
    cam.position.set(...cur.cam.p);ctl.target.set(...cur.cam.t);
    ctl.minDistance=cur.region?4:cur.atrof?3:1.6;ctl.maxDistance=cur.region?95:cur.atrof?220:120;ctl.update();setTOD(tod);
    if(cur.region){cam.position.set(cur.cam.p[0],60,cur.cam.p[2]+40);fly(cur.cam.t,cur.cam.p,1800)}else{const p=cur.cam.p;cam.position.set(p[0]*4,p[1]*4,p[2]*4);fly(cur.cam.t,p,1800)}
    api.onScene&&api.onScene(name);
  }
  let flyA=null;function fly(t,p,ms=900){const t0=performance.now(),st=ctl.target.clone(),sp=cam.position.clone(),et=new THREE.Vector3(...t),ep=p?new THREE.Vector3(...p):sp.clone().sub(st).setLength(Math.min(sp.distanceTo(st),cur.region?14:9)).add(et);flyA={t0,ms,st,sp,et,ep}}
  function select(i,go){const l=cur.L[i];cur.labs.forEach((x,j)=>x.el.classList.toggle("on",j===i));api.onInfo(l[0],l[4],curName,l);
    if(go){const y=cur.region?Math.max(cur.hf(l[1],l[2]),0):cur.hf(l[1],l[2]);const dir=cam.position.clone().sub(ctl.target).normalize();const dist=cur.region?12:cur.atrof?22:(l[3]>3?Math.max(18,l[3]*1.6):6.5);let hx=dir.x,hz=dir.z;const hl=Math.hypot(hx,hz)||1;hx/=hl;hz/=hl;const el=cur.region?.75:.6;let cx=l[1]+hx*dist*Math.cos(el),cz=l[2]+hz*dist*Math.cos(el),cy=y+dist*Math.sin(el);if(!cur.region)cy=Math.max(cy,cur.hf(cx,cz)+2.5);fly([l[1],y+(cur.region?0:.4),l[2]],[cx,cy,cz])}}
  function playHijrat(){if(!cur||!cur.region)return;if(camel)cur.G.remove(camel);camel=new THREE.Group();
    const orb=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),new THREE.MeshStandardMaterial({color:"#ffd36b",emissive:"#ffb02e",emissiveIntensity:2.2}));orb.position.y=.45;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.035,8,30),new THREE.MeshBasicMaterial({color:"#ffe39a",transparent:true,opacity:.8}));ring.rotation.x=-Math.PI/2;ring.position.y=.05;
    const pl=new THREE.PointLight("#ffc04d",6,6,2);pl.position.y=.6;camel.add(orb,ring,pl);camel.userData.ring=ring;cur.G.add(camel);hijAnim={t0:performance.now(),T:16000,last:-1};auto=false;ctl.autoRotate=false}
  const v=new THREE.Vector3();let last=performance.now(),running=true,raf=0;
  function loop(now){if(!running)return;raf=requestAnimationFrame(loop);if(!el.isConnected){destroy();return}if(el.offsetParent===null&&!el.classList.contains("w3full")){last=now;return}
    const dt=Math.min(.05,(now-last)/1000);last=now;animT+=dt;
    if(flyA){let k=Math.max(0,Math.min(1,(now-flyA.t0)/flyA.ms));k=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;ctl.target.lerpVectors(flyA.st,flyA.et,k);cam.position.lerpVectors(flyA.sp,flyA.ep,k);if(k>=1)flyA=null}
    if(cur&&cur.marks)cur.marks.forEach((m,i)=>{m.rotation.y+=dt*.8;m.position.y+=Math.sin(animT*2+i)*.002});
    if(hijAnim&&cur.region){const k=Math.max(0,Math.min(1,(now-hijAnim.t0)/hijAnim.T));const n=Math.floor(k*200*6*6);cur.tube.geometry.setDrawRange(0,n);
      const p=cur.curve.getPointAt(k),tg=cur.curve.getTangentAt(Math.min(k,.999));camel.position.copy(p);
      ctl.target.lerp(p,.05);const off=cam.position.clone().sub(ctl.target);if(off.length()>9)cam.position.copy(ctl.target).add(off.setLength(9).add(new THREE.Vector3(0,.0,0)));
      const st=Math.min(api.data.HIJ.length-1,Math.floor(k*(api.data.HIJ.length-1)+.15));if(st!==hijAnim.last){hijAnim.last=st;api.onCaption&&api.onCaption(`<b>${st+1}/${api.data.HIJ.length}</b> ${api.data.HIJ[st][2]}`)}
      if(k>=1){hijAnim=null;setTimeout(()=>api.onCaption&&api.onCaption(""),2500);api.onDone&&api.onDone()}}
    fires.forEach((f,i)=>{if(f.children[0]&&f.children[0].isPointLight)f.children[0].intensity=2+Math.sin(animT*9+i)*.6});
    if(water){wn.offset.set(animT*.004,animT*.0025)}
    if(cur)cur.G.children.forEach(o=>{if(o.userData&&o.userData.cloud){o.position.x+=dt*o.userData.cloud;if(o.position.x>150)o.position.x=-150}});
    if(api.compass){api.compass.style.transform=`rotate(${ctl.getAzimuthalAngle()}rad)`}
    if(cur&&cur.G.userData.rings)cur.G.userData.rings.forEach(r=>r.scale.setScalar(1+Math.sin(animT*3)*.2));
    if(camel&&camel.userData.ring){camel.userData.ring.scale.setScalar(1+Math.sin(animT*6)*.25)}
    ctl.update();if(cur&&!cur.region){const gy=cur.hf(cam.position.x,cam.position.z)+1.2;if(cam.position.y<gy)cam.position.y=gy}placeSun();R.render(scene,cam);
    if(cur&&cur.labs){const w=el.clientWidth,h=el.clientHeight;const dist=cam.position.distanceTo(ctl.target);
      cur.labs.forEach((lb,i)=>{v.copy(lb.v).project(cam);const vis=v.z<1&&v.x>-1.1&&v.x<1.1&&v.y>-1.1&&v.y<1.15;const maj=cur.L[i][5];const show=vis&&(maj||dist<(cur.region?22:cur.atrof?60:14));
        lb.el.style.display=show?"":"none";if(show){lb.el.style.transform=`translate(${(v.x*.5+.5)*w}px,${(-v.y*.5+.5)*h}px) translate(-50%,-100%)`;lb.el.style.zIndex=String(1000-Math.round(v.z*1000))}})}
  }
  const ro=new ResizeObserver(()=>{R.setSize(el.clientWidth,el.clientHeight);cam.aspect=el.clientWidth/el.clientHeight;cam.updateProjectionMatrix()});ro.observe(el);
  function destroy(){running=false;cancelAnimationFrame(raf);ro.disconnect();clearScene();R.dispose();ctl.dispose()}
  build(api.start||"region");raf=requestAnimationFrame(loop);
  return {build,setTOD:()=>setTOD((tod+1)%3),autoRotate:()=>{auto=!auto;ctl.autoRotate=auto;ctl.autoRotateSpeed=.6;return auto},home:()=>fly(cur.cam.t,cur.cam.p,1000),playHijrat,select,destroy,get scene(){return curName}};
}
