/* BALI — Architectural concrete + cast bronze. Real-time orthographic WebGL facade. */
(function(){
'use strict';
const T=window.THREE,stage=document.getElementById('stage');
if(!T||!stage)return;
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){return}
try{
const scene=new T.Scene();scene.background=new T.Color(0x17130f);
const camera=new T.OrthographicCamera(-464,464,824,-824,.1,4200);camera.position.set(0,0,2400);camera.lookAt(0,0,0);
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=0.98;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
let seed=17832;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}const clamp=(v,a=0,b=255)=>Math.max(a,Math.min(b,v));
function hash(x,y){let v=Math.imul(x,374761393)+Math.imul(y,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295}
function noise(x,y){let X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y;u=u*u*(3-2*u);v=v*v*(3-2*v);return (hash(X,Y)*(1-u)+hash(X+1,Y)*u)*(1-v)+(hash(X,Y+1)*(1-u)+hash(X+1,Y+1)*u)*v}
function canvas(w,h,fn){let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);return c}
function tex(c,color=true){let t=new T.CanvasTexture(c);if(color)t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
function materialMaps(type){const N=1024,al=document.createElement('canvas'),ht=document.createElement('canvas');al.width=al.height=ht.width=ht.height=N;let a=al.getContext('2d'),b=ht.getContext('2d'),A=a.createImageData(N,N),H=b.createImageData(N,N),p=A.data,q=H.data;
for(let y=0;y<N;y++)for(let x=0;x<N;x++){let i=(y*N+x)*4,n0=noise(x/142,y/142),n1=noise(x/39+20,y/39),n2=noise(x/9,y/9+30),n3=hash(x,y),n4=noise(x/2.5,y/2.5);let v,he,col;
if(type==='concrete'){let pore=Math.max(0,(.18-n4)/.18),grain=(n3-.5)*18;let aggregate=Math.max(0,(noise(x/5.5+70,y/6.5)-.65)*2.8),mottle=noise(x/310+9,y/290+19);v=153+(mottle-.5)*40+(n0-.5)*28+(n1-.5)*22+(n2-.5)*16+grain*.55-pore*30+aggregate*13;he=142+(n1-.5)*20+(n2-.5)*26+(n3-.5)*10-pore*78+aggregate*35;col=[v*1.015,v*.994,v*.95]}
else if(type==='bronze'){let ox=Math.max(0,(n0*.55+n1*.45-.54)*2),brush=(hash(x,y>>2)-.5)*12;v=178+(n0-.5)*38+(n1-.5)*18+(n2-.5)*10+brush*.5-ox*62;he=145+(n2-.5)*9+(n3-.5)*5-ox*17;col=[v,v*.78+ox*7,v*.55+ox*13]}
else{v=76+(n0-.5)*24+(n1-.5)*20+(n2-.5)*12+(n3-.5)*9;he=140+(n2-.5)*24+(n3-.5)*17;col=[v*1.12,v*.85,v*.63]}
p[i]=clamp(col[0]);p[i+1]=clamp(col[1]);p[i+2]=clamp(col[2]);p[i+3]=255;q[i]=q[i+1]=q[i+2]=clamp(he);q[i+3]=255}
a.putImageData(A,0,0);b.putImageData(H,0,0);
if(type==='concrete'){for(let i=0;i<3800;i++){let x=rnd()*N,y=rnd()*N,r=.65+Math.pow(rnd(),2)*3.2;a.fillStyle='rgba(25,21,17,'+(.10+rnd()*.23)+')';a.beginPath();a.ellipse(x,y,r,r*(.5+rnd()*.6),rnd()*6.28,0,6.28);a.fill();b.fillStyle='rgba(0,0,0,.4)';b.beginPath();b.arc(x,y,r*.9,0,6.28);b.fill()}}
return {map:tex(al),bumpMap:tex(ht,false)}
}
const stoneMaps=materialMaps('concrete'),bronzeMaps=materialMaps('bronze'),darkMaps=materialMaps('dark');
const M=(color,roughness,metalness,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
const concrete=M(0xbcbab6,.94,.0,{...stoneMaps,bumpScale:2.7}),concreteDark=M(0x8d8982,.96,.0,{...stoneMaps,bumpScale:2.4}),bronze=M(0xcbb49a,.42,.82,{...bronzeMaps,bumpScale:.38,envMapIntensity:.85}),brass=M(0xe8cda1,.24,.92,{...bronzeMaps,bumpScale:.18,envMapIntensity:1.25}),iron=M(0x585956,.56,.67,{...darkMaps,bumpScale:.32}),plate=M(0x554e46,.66,.23,{...darkMaps,bumpScale:.42}),gold=M(0xcba776,.31,.87),black=M(0x25292a,.34,.74,{envMapIntensity:.8});
const env=canvas(1024,512,(c,w,h)=>{let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#6f7376');g.addColorStop(.38,'#35352f');g.addColorStop(.75,'#30241c');g.addColorStop(1,'#151718');c.fillStyle=g;c.fillRect(0,0,w,h);for(const [x,y,r,col] of [[180,152,165,'rgba(255,230,190,1)'],[670,175,115,'rgba(225,229,224,.8)'],[900,310,95,'rgba(255,185,96,.9)']]){let l=c.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,col);l.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=l;c.fillRect(0,0,w,h)}});
let et=tex(env);et.mapping=T.EquirectangularReflectionMapping;const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(et).texture;et.dispose();pm.dispose();
scene.add(new T.HemisphereLight(0xe8dfce,0x39271a,.58));
let key=new T.DirectionalLight(0xffe5cb,3.3);key.position.set(-950,1120,850);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-720,right:720,top:1100,bottom:-1100,near:1,far:3000});key.shadow.normalBias=.7;key.shadow.bias=-.0002;scene.add(key);
const fill=new T.DirectionalLight(0xdce9f5,.63);fill.position.set(900,-120,1000);scene.add(fill);const rimLight=new T.DirectionalLight(0xffedd2,.36);rimLight.position.set(80,-1000,470);scene.add(rimLight);
function xyz(x,y,z){return new T.Vector3(x-464,824-y,z)}
function mesh(g,m,x,y,z,shadow=true){const o=new T.Mesh(g,m);o.position.copy(xyz(x,y,z));o.castShadow=shadow;o.receiveShadow=true;scene.add(o);return o}
function box(x,y,w,h,d,z,m,shadow=true){return mesh(new T.BoxGeometry(w,h,d),m,x+w/2,y+h/2,z,shadow)}
function rounded(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s}
function slab(x,y,w,h,z,d,m,r=3,bev=3){let g=new T.ExtrudeGeometry(rounded(w-2*bev,h-2*bev,r),{depth:d,bevelEnabled:true,bevelSize:bev,bevelThickness:bev,bevelSegments:3,steps:1,curveSegments:8}); // remap face UVs to physical texel size
let pos=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+w/2)/420,(pos.getY(i)+h/2)/420);
return mesh(g,m,x+w/2,y+h/2,z)}
for(let t of [...Object.values(stoneMaps),...Object.values(bronzeMaps),...Object.values(darkMaps)]){t.wrapS=t.wrapT=T.RepeatWrapping}
function ring(x,y,r,t,z,m){return mesh(new T.TorusGeometry(r,t,16,160),m,x,y,z)}
function disc(x,y,r,d,z,m){let o=mesh(new T.CylinderGeometry(r,r,d,160),m,x,y,z);o.rotation.x=Math.PI/2;return o}
function sphere(x,y,z,r,m){return mesh(new T.SphereGeometry(r,12,8),m,x,y,z)}
function frame(x,y,w,h,z){slab(x,y,w,h,z,8,bronze,3,3);slab(x+8,y+8,w-16,h-16,z+10,2,iron,2,2);slab(x+13,y+13,w-26,h-26,z+12,1,plate,2,1.5);
for(let xx of [x+8,x+w-8])for(let yy of [y+8,y+h-8]){let o=disc(xx,yy,3.8,2,z+15,brass)}}
function cornice(y,h){slab(4,y,920,h,15,14,concrete,2,3);slab(4,y+2,920,4,32,3,bronze,1,1);slab(4,y+h-5,920,4,31,2,brass,1,1)}
// Extend the concrete behind the fixed-proportion facade to every screen edge.
const edgeBacking=new T.Mesh(new T.PlaneGeometry(1,1),concreteDark);edgeBacking.position.set(0,0,-80);edgeBacking.receiveShadow=true;scene.add(edgeBacking);
// Broad cast architectural concrete, visible through the metal ornamentation.
slab(-110,0,1148,1648,-28,30,concreteDark,2,2);
for(let [x,y,w,h] of [[79,20,770,185],[79,220,770,660],[79,899,770,112],[79,1026,770,345],[79,1388,770,231]])slab(x,y,w,h,4,11,concrete,5,4);
for(let x of [11,861]){
for(let [y,h] of [[20,184],[225,649],[899,110],[1025,344],[1390,225]]){
slab(x,y,56,h,15,16,concrete,3,5);slab(x+7,y+6,7,h-12,32,2,concreteDark,1,1.5);slab(x+42,y+6,5,h-12,32,2,concreteDark,1,1.2);
for(let yy of [y+9,y+h-9]){slab(x-3,yy-5,62,10,35,3,bronze,1,1.5);}
}}
for(let [y,h] of [[0,18],[204,18],[877,20],[1009,16],[1370,18],[1618,30]])cornice(y,h);
frame(94,35,740,151,31);frame(94,907,740,95,31);frame(94,1034,740,329,31);frame(94,1396,740,214,31);
// Recessed plate lines behind the SVG lettering.
for(let [x,y,w,h] of [[464,920,1.6,69],[130,1110,668,1.3],[130,1145,668,1.1],[130,1447,668,1.2],[290,1464,1.3,124],[464,1464,1.3,124],[638,1464,1.3,124]])box(x,y,w,h,1,48,bronze,false);
// Stone mounting flange and solid turned bronze clock bezel.
disc(464,552,341,16,22,concreteDark);
// Machined annular cross-sections, not round decorative pipes. Profile is radius/depth.
function turned(profile,m){const g=new T.LatheGeometry(profile.slice().reverse().map(p=>new T.Vector2(p[0],p[1])),192);const o=mesh(g,m,464,552,0);o.rotation.x=Math.PI/2;return o}
turned([[302,30],[302,55],[305,62],[311,64],[315,60],[319,55],[325,54],[329,49],[337,42],[339,34],[339,30],[302,30]],bronze);
turned([[305,60],[307,64],[310,65],[313,64],[315,61],[315,59],[305,60]],brass);
turned([[323,53],[326,55],[329,54],[333,48],[333,46],[323,53]],brass);
turned([[300,54],[302,59],[305,60],[305,55],[303,52],[300,54]],iron);
// Satin enamel with subtle firing variation, engraved indices and a recessed perimeter.
const dialCanvas=canvas(2048,2048,(c,w,h)=>{
const cx=w/2,cy=h/2;
let g=c.createRadialGradient(cx-240,cy-300,35,cx,cy,1060);
g.addColorStop(0,'#f3eddb');g.addColorStop(.55,'#e1d8be');g.addColorStop(.86,'#c7b99b');g.addColorStop(1,'#9b8b70');c.fillStyle=g;c.fillRect(0,0,w,h);
let im=c.getImageData(0,0,w,h),p=im.data;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=(y*w+x)*4,rr=Math.hypot(x-cx,y-cy)/1024;if(rr>1.01)continue;let v=(noise(x/220,y/210)-.5)*6+(noise(x/44,y/40)-.5)*3+(hash(x,y)-.5)*2;for(let ch=0;ch<3;ch++)p[i+ch]=clamp(p[i+ch]+v)}
c.putImageData(im,0,0);c.save();c.translate(cx,cy);
function circle(r,sw,col){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=col;c.lineWidth=sw;c.stroke()}
circle(966,7,'#6b604c');circle(955,2,'#f3e5c7');circle(704,4,'#75664e');circle(695,2,'#f5e6c7');
for(let i=0;i<60;i++){let a=i*Math.PI/30;c.save();c.rotate(a);c.strokeStyle='#312e29';c.lineWidth=i%5?5:12;c.beginPath();c.moveTo(0,-942);c.lineTo(0,-(i%5?905:877));c.stroke();c.restore()}
const romans=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];c.textAlign='center';c.textBaseline='middle';c.font='bold 156px Georgia, serif';
for(let i=0;i<12;i++){let a=i*Math.PI/6,x=Math.sin(a)*808,y=-Math.cos(a)*808;c.fillStyle='#f8edd3';c.fillText(romans[i],x+1.6,y+2.6);c.fillStyle='#292b2a';c.fillText(romans[i],x,y)}
// Fine architectural engraving is subordinate to the time reading.
for(let i=0;i<12;i++){c.save();c.rotate(i*Math.PI/6);c.beginPath();c.moveTo(0,-50);c.bezierCurveTo(-95,-145,-132,-350,0,-580);c.bezierCurveTo(132,-350,95,-145,0,-50);c.strokeStyle='rgba(113,94,64,.28)';c.lineWidth=2.8;c.stroke();c.restore()}circle(82,3,'#9c8b6b');c.restore()});
const originalDial=canvas(2048,2048,c=>c.drawImage(dialCanvas,0,0));const dtex=tex(dialCanvas);const dialMat=M(0xffffff,.54,.04,{map:dtex,emissive:0xb8a78a,emissiveMap:dtex,emissiveIntensity:.16});
let face=mesh(new T.CircleGeometry(302,160),dialMat,464,552,55,false);
let dialGeneration=0;window.baliSetDial=(style,url)=>{const generation=++dialGeneration;function render(img){if(generation!==dialGeneration)return;const c=dialCanvas.getContext('2d');c.clearRect(0,0,2048,2048);c.drawImage(originalDial,0,0);if(style==='warm'||style==='dark'){c.globalCompositeOperation='multiply';c.fillStyle=style==='warm'?'#d3a26d':'#777c70';c.fillRect(0,0,2048,2048);c.globalCompositeOperation='source-over'}if(img){c.save();c.beginPath();c.arc(1024,1024,670,0,Math.PI*2);c.clip();const sc=Math.max(1340/img.width,1340/img.height);c.globalAlpha=.72;c.drawImage(img,1024-img.width*sc/2,1024-img.height*sc/2,img.width*sc,img.height*sc);c.restore()}dtex.needsUpdate=true}if(url){const im=new Image();im.onload=()=>render(im);im.onerror=()=>render(null);im.src=url}else render(null)};face.receiveShadow=true;
const glare=canvas(1024,1024,(c,w,h)=>{let g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'rgba(235,245,255,.13)');g.addColorStop(.23,'rgba(235,245,255,.045)');g.addColorStop(.44,'rgba(255,255,245,0)');g.addColorStop(.85,'rgba(255,255,245,0)');g.addColorStop(1,'rgba(255,255,245,.025)');c.fillStyle=g;c.fillRect(0,0,w,h)});
let glass=new T.MeshBasicMaterial({map:tex(glare),transparent:true,opacity:.8,depthWrite:false});let glassDisc=mesh(new T.CircleGeometry(301,160),glass,464,552,84,false);glassDisc.renderOrder=10;
function hand(length,width,z,material){
let s=new T.Shape();s.moveTo(-width*.55,-27);s.quadraticCurveTo(-width,-15,-width,2);s.lineTo(-width*.60,length*.46);s.quadraticCurveTo(-width*.35,length*.77,0,length);s.quadraticCurveTo(width*.35,length*.77,width*.60,length*.46);s.lineTo(width,2);s.quadraticCurveTo(width,-15,width*.55,-27);s.closePath();
const group=new T.Group();group.position.copy(xyz(464,552,z));scene.add(group);
const body=new T.Mesh(new T.ExtrudeGeometry(s,{depth:2.6,bevelEnabled:true,bevelSize:.85,bevelThickness:.85,bevelSegments:3,curveSegments:12}),material);body.castShadow=true;body.receiveShadow=true;group.add(body);
if(width>3){const spine=new T.Mesh(new T.BoxGeometry(1.25,length*.73,.65),brass);spine.position.set(0,length*.34,3.3);group.add(spine)}
return group}
const hands=[hand(171,11,62,black),hand(267,7,69,black),hand(278,1.5,75,bronze)];disc(464,552,14,5,79,black);ring(464,552,11,1.2,82,brass);disc(464,552,4.5,2,82,brass);
// Reusable relief curve geometry for the facade ornaments.
function tube(points,r,material){let c=new T.CatmullRomCurve3(points.map(([x,y,z])=>xyz(x,y,z)));let o=new T.Mesh(new T.TubeGeometry(c,48,r,8,false),material);o.castShadow=false;o.receiveShadow=true;scene.add(o);return o}
for(let i=0;i<48;i++){let a=i*Math.PI/24,x=464+Math.sin(a)*338,y=552-Math.cos(a)*338;let o=disc(x,y,1.7,1.5,45,bronze);o.castShadow=false}
function leafRelief(x,y,sx,sy){const outline=new T.Shape();outline.moveTo(0,0);outline.bezierCurveTo(8,8,22,17,28,34);outline.bezierCurveTo(12,31,-1,18,0,0);const g=new T.ExtrudeGeometry(outline,{depth:2,bevelEnabled:true,bevelSize:1.2,bevelThickness:1,bevelSegments:2,curveSegments:9});let o=mesh(g,bronze,x,y,39);o.scale.set(sx,sy,1);o.rotation.z=0;return o}
for(let [x,y,side] of [[112,292,1],[816,292,-1],[112,813,1],[816,813,-1]]){for(let i=0;i<3;i++){let yy=y+i*21;leafRelief(x,yy,side*.85,.8);tube([[x,yy,40],[x+side*9,yy-8,43],[x+side*23,yy-22,41]],.75,brass)}tube([[x,y-75+75,39],[x-side*7,y+16,40],[x-side*3,y+43,41],[x+side*12,y+62,42]],1.8,bronze)}
// Recessed casting seams and countersunk anchor bolts in the stone uprights.
for(let x of [38,890])for(let y of [54,179,245,431,615,833,946,1090,1310,1423,1582]){disc(x,y,6,1.5,33,concreteDark);disc(x,y,3.8,2,35,iron);let o=box(x-2.6,y-.55,5.2,1.1,.7,36.3,black,false)}
// Mechanical fasteners, mounting lugs, solid cast decorative rosettes.
for(let i=0;i<24;i++){let a=i*Math.PI/12;disc(464+Math.sin(a)*332,552-Math.cos(a)*332,2.9,2,47,brass)}
for(let [x,y] of [[114,253],[814,253],[114,849],[814,849]]){disc(x,y,26,8,36,bronze);ring(x,y,21,2.5,44,brass);disc(x,y,16,3,45,iron);for(let i=0;i<10;i++){let a=i*Math.PI/5;let o=sphere(x+Math.sin(a)*11,y+Math.cos(a)*11,48,4.4,bronze);o.scale.set(.7,1.3,.55);o.rotation.z=a}sphere(x,y,50,5,brass)}
// Small, dimensional Christmas garlands mounted onto the cornices; no floating trees.
const leafMaterials=[0x304a27,0x294522,0x496135,0x213a22].map(v=>M(v,.64,.04,{side:T.DoubleSide}));
const berry=M(0x952b23,.36,.15),pine=M(0x715235,.88,.02),lampMat=new T.MeshStandardMaterial({color:0xffe0a1,emissive:0xffb54a,emissiveIntensity:2.7,roughness:.36});
let shape=new T.Shape();shape.moveTo(0,0);shape.quadraticCurveTo(-8,17,-2,32);shape.quadraticCurveTo(0,36,2,32);shape.quadraticCurveTo(8,17,0,0);
const leafGeo=new T.ShapeGeometry(shape,7);let pp=leafGeo.attributes.position;for(let i=0;i<pp.count;i++)pp.setZ(i,Math.sin(pp.getY(i)/35*Math.PI)*3.5);leafGeo.computeVertexNormals();
const leafLists=leafMaterials.map(()=>[]),dummy=new T.Object3D(),lights=[];
function leaf(x,y,z,angle,s){let m=Math.floor(rnd()*leafMaterials.length);dummy.position.copy(xyz(x,y,z));dummy.rotation.set((rnd()-.5)*.8,(rnd()-.5)*.9,angle);dummy.scale.set(s*(.75+rnd()*.4),s,1);dummy.updateMatrix();leafLists[m].push(dummy.matrix.clone())}
function spray(cx,cy,length){for(let i=0;i<length/2;i++){let u=rnd()*2-1,x=cx+u*length/2,y=cy+(rnd()-.5)*19+8*Math.abs(u),z=45+rnd()*12;leaf(x,y,z,(u<0?1:-1)*(.65+rnd()*1.7),.55+rnd()*.58);leaf(x,y,z+1,Math.PI+(rnd()-.5)*1.8,.46+rnd()*.49)}
for(let i=0;i<Math.floor(length/36);i++){let x=cx+(rnd()-.5)*length,y=cy+(rnd()-.5)*18;for(let j=0;j<3;j++)sphere(x+(rnd()-.5)*12,y+(rnd()-.5)*9,60,3+rnd()*1.7,berry)}
for(let i=0;i<length/20;i++){let x=cx-length*.48+i*19,y=cy+4*Math.sin(i*1.7)+(rnd()-.5)*7;let o=sphere(x,y,63,2.1,lampMat);o.castShadow=false;lights.push(o)}}
for(let y of [10,884,1377]){spray(145,y,200);spray(783,y,200)}for(let i=0;i<leafLists.length;i++){let a=new T.InstancedMesh(leafGeo,leafMaterials[i],leafLists[i].length);leafLists[i].forEach((m,j)=>a.setMatrixAt(j,m));a.castShadow=true;a.receiveShadow=true;scene.add(a)}
const canvasEl=renderer.domElement;canvasEl.id='materialScene';canvasEl.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';stage.insertBefore(canvasEl,stage.querySelector('svg'));
function size(){let r=stage.getBoundingClientRect();const aspect=r.width/Math.max(1,r.height),half=Math.max(464,824*aspect),vhalf=half/aspect;camera.left=-half;camera.right=half;camera.top=vhalf;camera.bottom=-vhalf;camera.updateProjectionMatrix();edgeBacking.scale.set(half*2,vhalf*2,1);const uv=edgeBacking.geometry.attributes.uv;uv.setXY(0,0,vhalf/210);uv.setXY(1,half/210,vhalf/210);uv.setXY(2,0,0);uv.setXY(3,half/210,0);uv.needsUpdate=true;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2.5,2160/Math.max(1,r.width),3840/Math.max(1,r.height)));renderer.setSize(r.width,r.height,false);renderer.shadowMap.needsUpdate=true}
new ResizeObserver(size).observe(stage);size();
let last=0,lastShadow=0,running=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;function loop(now){if(!running)return;if(now-last>=50){if(now-lastShadow>1000){renderer.shadowMap.needsUpdate=true;lastShadow=now;}last=now;for(let [i,id] of ['hour','minute','second'].entries()){let t=document.getElementById(id).getAttribute('transform')||'rotate(0)';let a=parseFloat(t.slice(7));hands[i].rotation.z=-a*Math.PI/180}lampMat.emissiveIntensity=2.3+.38*Math.sin(now*.0018);renderer.render(scene,camera)}requestAnimationFrame(loop)}
renderer.render(scene,camera);stage.classList.add('material3d');stage.dataset.materialScene='ready';size();requestAnimationFrame(loop);
canvasEl.addEventListener('webglcontextlost',e=>{e.preventDefault();running=false;stage.classList.remove('material3d');canvasEl.style.display='none';if(window.baliFacadeFallback)window.baliFacadeFallback()});
}catch(e){console.error('BALI material scene',e);stage.classList.remove('material3d');renderer.dispose();renderer.domElement.remove()}
})();