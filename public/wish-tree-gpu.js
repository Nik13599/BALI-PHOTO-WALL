'use strict';
// Self-contained instanced WebGL2 renderer. No remote assets or CDN.
// The CPU renderer remains available when WebGL2 is unavailable.
window.createWishTreeGPU=function(canvas,particles){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'});
 if(!gl)return null;
 const H=290/190*100,T=2*Math.PI;
 let lost=false;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.hidden=true;});
 // Stay on the CPU renderer after a context loss until reload.
 const buffers=[],vaos=[],programs=[];
 function compile(type,src){
  const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(log);}
  return shader;
 }
 function program(vs,fs){
  const v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const log=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(log);}
  programs.push(p);return p;
 }
 // GLSL projection matches wishTreeProject exactly.
 const proj='vec3 turn(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);}\nvec4 project(vec3 p){float w=(210.0-p.z)/210.0;return vec4(p.x/50.0,.04*w-2.0*(p.y-uH*.48)/uH,-p.z/100.0,w);}';
 const vert='#version 300 es\nprecision highp float;\nlayout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec4 aInstance;layout(location=3) in vec2 aStyle;\nuniform float uAngle,uH;uniform int uKind;out vec3 vNormal,vWorld,vLocal;out float vTint;\n'+proj+'\nvoid main(){float spin=aStyle.x+((uKind==0||uKind==2)?uAngle*(2.+floor(aStyle.y*3.)):0.);vec3 p=turn(aPos,spin);vec3 n=turn(aNormal,spin);float tilt=(uKind==1||uKind==3)?0.:aStyle.x*.63+.28*sin(uAngle*2.+aStyle.x);float c=cos(tilt),s=sin(tilt);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);vWorld=turn(aInstance.xyz+p*aInstance.w,uAngle);vNormal=turn(n,uAngle);vLocal=aPos;vTint=aStyle.y;gl_Position=project(vWorld);}';
 const frag="#version 300 es\nprecision highp float;\nin vec3 vNormal,vWorld,vLocal;in float vTint;\nuniform int uKind;uniform float uH;out vec4 outColor;\nfloat lamp(vec3 r,vec3 p,float power){return pow(max(0.,dot(r,normalize(p))),power);}\nfloat rectLight(vec3 r,vec3 axis,float w,float h){\n vec3 n=normalize(axis),u=normalize(cross(n,vec3(0.,1.,0.))),v=cross(n,u);\n float z=max(.001,dot(r,n));\n return smoothstep(.01,.13,z)*(1.-smoothstep(w,w+.025,abs(dot(r,u)/z)))*(1.-smoothstep(h,h+.04,abs(dot(r,v)/z)));\n}\nvec3 environment(vec3 r){\n vec3 col=vec3(.012,.017,.023)+vec3(.045,.07,.07)*max(0.,-r.y);\n col+=vec3(2.6,2.4,2.1)*rectLight(r,vec3(-.72,-.38,.8),.19,.67);\n col+=vec3(1.7,1.9,2.1)*rectLight(r,vec3(.83,-.18,.25),.09,.55);\n col+=vec3(2.9,1.8,.63)*rectLight(r,vec3(.25,-.9,-.6),.48,.23);\n col+=vec3(1.7,1.2,.55)*rectLight(r,vec3(-.5,.4,-.8),.13,.45);\n col+=vec3(.65,.47,.21)*lamp(r,vec3(.25,.7,.75),8.);\n col+=vec3(4.,3.7,2.9)*lamp(r,vec3(-.5,-.65,.9),130.);\n return col;\n}\nvec3 displayColor(vec3 c){c=max(c,vec3(0.));return pow(c/(1.+c),vec3(.4545));}\nvoid main(){\n vec3 N=normalize(vNormal),V=normalize(vec3(0.,uH*.48,210.)-vWorld);if(uKind==0&&dot(N,V)<0.)N=-N;\n vec3 R=reflect(-V,N);\n float nv=clamp(dot(N,V),0.,1.);\n float fres=.04+.96*pow(1.-nv,5.);\n vec3 env=environment(R),col;\n if(uKind==0){\n  vec3 leafGreen=mix(vec3(.008,.085,.026),vec3(.035,.48,.12),vTint);\n  float light=max(0.,dot(N,normalize(vec3(-.5,-.7,.8))));\n  float veins=pow(max(0.,cos(vLocal.y*155.+abs(vLocal.x)*22.)),19.);\n  float midrib=1.-smoothstep(.007,.026,abs(vLocal.x-.10*sin((.58-vLocal.y)/1.20*2.7)));\n  col=leafGreen*(.42+.92*light+.20*veins)+env*vec3(.13,.41,.19)*(.32+.45*fres)+vec3(.24,.48,.09)*midrib*.6;\n  col+=vec3(.45,.83,.49)*lamp(R,vec3(-.5,-.65,.9),95.)*1.35;\n }else if(uKind==1){\n  float lon=atan(vLocal.z,vLocal.x),lat=asin(clamp(normalize(vLocal).y,-1.,1.));\n  float rib=cos(lon*18.+lat*3.0);\n  float tile=cos(lon*16.)*cos(lat*13.);\n  float snow=pow(max(0.,cos(lon*7.+lat*10.)*cos(lon*7.-lat*10.)),12.);\n  float body=1.-smoothstep(-.49,-.40,-vLocal.y);\n  float cap=1.-smoothstep(-.49,-.46,vLocal.y);\n  vec3 pert=N;\n  if(vTint>.33&&vTint<.67){pert=normalize(N+vec3(.13*rib,.05*tile,.10*tile));}\n  if(vTint>=.67){pert=normalize(N+vec3(.10*tile,.07*rib,-.12*tile));}\n  vec3 gold=vec3(1.,.61,.16);\n  col=environment(reflect(-V,pert))*gold*(vTint<.33?1.1:1.0)+gold*.095;\n  if(vTint>.33&&vTint<.67)col*=.72+.28*pow(abs(rib),.45);\n  if(vTint>=.67)col=col*(.72+.28*abs(tile))+gold*snow*.8;\n  col=mix(col,env*vec3(1.,.76,.36)+vec3(.17,.09,.02),cap);\n }else{\n  vec3 tint=uKind==2?vec3(.92,.018,.055):uKind==3?vec3(1.,.56,.055):vec3(.014,.68,.27);\n  float ior=uKind==3?1.55:1.64;\n  vec3 inside=refract(-V,N,1./ior);\n  vec3 n2=normalize(N+vec3(.52,-.35,.27));\n  vec3 reflected=reflect(inside,n2);\n  vec3 through=environment(normalize(reflect(reflected,normalize(N+vec3(-.37,.28,.53)))));\n  vec3 transmitted=environment(normalize(inside+vec3(.03,.01,.025)));\n  float caustic=pow(abs(sin(inside.x*13.+inside.z*9.+inside.y*5.)),14.);\n  float glint=lamp(R,vec3(-.5,-.65,.9),170.);\n  float bevel=pow(1.-nv,2.6);\n  vec3 absorption=mix(tint,tint*tint,.48);\n  col=(through*.86+transmitted*.48+vec3(.20))*absorption*(1.-fres)\n      +env*(.19+fres*.91)+tint*(.16+caustic*.42)+vec3(1.,.94,.78)*glint*3.1;\n  if(uKind==3){float facet=pow(abs(sin(atan(vLocal.y,vLocal.x)*5.)),2.);col+=vec3(1.,.60,.12)*(.60+.85*bevel+.35*facet)+vec3(1.,.88,.55)*glint*3.;col+=vec3(1.,.72,.24)*(.25+.35*pow(abs(N.z),5.));}\n }\n outColor=vec4(displayColor(col),1.);\n}";
 const lightV='#version 300 es\nprecision highp float;layout(location=0) in vec4 aLight;layout(location=1) in float aPhase;uniform float uAngle,uH,uWidth,uTime;out float vGlow;\n'+proj+'\nvoid main(){vec3 p=turn(aLight.xyz,uAngle);gl_Position=project(p);gl_PointSize=clamp(aLight.w*6.*uWidth/100./gl_Position.w,1.,128.);float twinkle=sin(uTime*.002+aPhase);vGlow=.57+.43*twinkle*twinkle;}';
 const lightF='#version 300 es\nprecision highp float;in float vGlow;out vec4 outColor;void main(){float r=length(gl_PointCoord-.5)*2.;vec2 q=abs(gl_PointCoord-.5)*2.;float rays=(exp(-q.x*34.)*exp(-q.y*4.)+exp(-q.y*34.)*exp(-q.x*4.))*.22;float a=(.65*exp(-r*r*6.)+.9*exp(-r*r*48.)+rays)*smoothstep(1.,.55,r)*vGlow;outColor=vec4(vec3(1.,.77,.30)*a,min(1.,a));}'.replace('smoothstep(1.,.55,r)','(1.-smoothstep(.55,1.,r))');
 function makeBuffer(data){const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return b;}
 function attrib(loc,n,stride,offset,div=0){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,stride*4,offset*4);gl.vertexAttribDivisor(loc,div);}
 function mesh(kind){
  const out=[];
  function tri(a,b,c,smooth=false){
   const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
   let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const center=a.map((x,i)=>(x+b[i]+c[i])/3);
   if(n.reduce((z,x,i)=>z+x*center[i],0)<0){[b,c]=[c,b];n=n.map(x=>-x);}
   let l=Math.hypot(...n)||1;n=n.map(x=>x/l);
   for(const p of [a,b,c]){out.push(...p,...(smooth?p.map(x=>x/(Math.hypot(...p)||1)):n));}
  }
  if(kind===3){return window.wishTreeStarMesh();
  }else if(kind===0){
   // A curved tropical frond, with separate tapered leaflets and raised midribs.
   const leaf=(a,b,c)=>{const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;n=n.map(x=>x/l);for(const p of [a,b,c])out.push(...p,...n);};
   const stem=t=>[.10*Math.sin(t*2.7),.58-1.20*t,.19*Math.sin(Math.PI*t)];
   for(let i=0;i<22;i++){let t=i/22,u=(i+1)/22,a=stem(t),b=stem(u),r=.012*(1-t)+.003;leaf([a[0]-r,a[1],a[2]], [a[0]+r,a[1],a[2]], [b[0],b[1],b[2]]);}
   for(let i=0;i<13;i++)for(const side of [-1,1]){
    const t=.09+i*.066,base=stem(t),length=.48*Math.pow(Math.sin(Math.PI*t),.78)*(1-.18*t),width=.044*(.7+.3*Math.sin(Math.PI*t));
    const tip=[base[0]+side*length,base[1]-.13-.13*t,base[2]-.10-.08*t];
    const prev=base;let left=prev,right=prev,mid=prev;
    for(let j=1;j<=6;j++){const v=j/6,arc=Math.sin(Math.PI*v),p=[base[0]+(tip[0]-base[0])*v,base[1]+(tip[1]-base[1])*v-.075*arc,base[2]+(tip[2]-base[2])*v+.055*arc];const l=[p[0],p[1]-width*arc,p[2]-.014*arc],r=[p[0],p[1]+width*arc,p[2]-.014*arc];leaf(mid,left,l);leaf(mid,l,p);leaf(mid,p,r);leaf(mid,r,right);mid=p;left=l;right=r;}
   }
  }else if(kind===1){
   const p=(u,v)=>[.5*Math.sin(u)*Math.cos(v),.5*Math.cos(u),.5*Math.sin(u)*Math.sin(v)];
   for(let i=0;i<20;i++)for(let j=0;j<28;j++){
    const a=p(i*Math.PI/20,j*T/28),b=p((i+1)*Math.PI/20,j*T/28),c=p((i+1)*Math.PI/20,(j+1)*T/28),d=p(i*Math.PI/20,(j+1)*T/28);
    if(i>0)tri(a,b,d,true);if(i<19)tri(b,c,d,true);
   }
   // Solid metal neck and toroidal hanging loop, aligned vertically.
   const ring=(r,y)=>Array.from({length:20},(_,i)=>[r*Math.cos(i*T/20),y,r*Math.sin(i*T/20)]);
   const lo=ring(.127,-.46),hi=ring(.10,-.575);
   for(let i=0;i<20;i++){const j=(i+1)%20;tri(lo[i],hi[i],hi[j]);tri(lo[i],hi[j],lo[j]);tri([0,-.575,0],hi[i],hi[j]);}
   const loop=(u,v)=>[(.082+.017*Math.cos(v))*Math.cos(u),-.632+(.082+.017*Math.cos(v))*Math.sin(u),.017*Math.sin(v)];
   for(let i=0;i<18;i++)for(let j=0;j<6;j++){const a=loop(i*T/18,j*T/6),b=loop((i+1)*T/18,j*T/6),c=loop((i+1)*T/18,(j+1)*T/6),d=loop(i*T/18,(j+1)*T/6);tri(a,b,c);tri(a,c,d);}
  }else{
   const n=kind===2?6:8,stretch=kind===2?.86:1.28;
   const ring=(r,y,offset=0)=>Array.from({length:n},(_,i)=>[r*Math.cos((i+offset)*T/n),y*stretch,r*Math.sin((i+offset)*T/n)]);
   const top=ring(.24,-.34,.5),girdle=ring(.46,-.04),base=ring(.34,.18,.5);
   for(let i=0;i<n;i++){const j=(i+1)%n;
    tri([0,-.34*stretch,0],top[i],top[j]);
    tri(top[i],girdle[i],girdle[j]);tri(top[i],girdle[j],top[j]);
    tri(girdle[i],base[i],girdle[j]);tri(girdle[j],base[i],base[j]);
    tri(base[i],[0,.49*stretch,0],base[j]);
   }
  }
  return out;
 }
 let solids,lights,groups,lightGroup;
 try{
  solids=program(vert,frag);lights=program(lightV,lightF);
  groups=['green','gold','red','star'].map((kind,i)=>{
   const data=mesh(i),p=i===3?[{x:0,y:H*.103,z:0,d:1,phase:0,sprite:0}]:particles.filter(o=>o.kind===kind);
   const vao=gl.createVertexArray();vaos.push(vao);gl.bindVertexArray(vao);
   makeBuffer(data);attrib(0,3,6,0);attrib(1,3,6,3);
   makeBuffer(p.flatMap(o=>[o.x,o.y,o.z,o.d,o.phase,(o.sprite%7)/6]));
   attrib(2,4,6,0,1);attrib(3,2,6,4,1);
   return {vao,count:data.length/6,instances:p.length,kind:i};
  });
  const p=particles.filter(o=>o.kind==='light'),vao=gl.createVertexArray();vaos.push(vao);gl.bindVertexArray(vao);
  makeBuffer(p.flatMap(o=>[o.x,o.y,o.z,o.d,o.phase]));attrib(0,4,5,0);attrib(1,1,5,4);lightGroup={vao,count:p.length};
 }catch(e){for(const b of buffers)gl.deleteBuffer(b);for(const v of vaos)gl.deleteVertexArray(v);for(const p of programs)gl.deleteProgram(p);console.warn('Wish tree GPU fallback',e);return null;}
 const uniform=(p,n)=>gl.getUniformLocation(p,n),su={angle:uniform(solids,'uAngle'),H:uniform(solids,'uH'),kind:uniform(solids,'uKind')},lu={angle:uniform(lights,'uAngle'),H:uniform(lights,'uH'),width:uniform(lights,'uWidth'),time:uniform(lights,'uTime')};
 return {
  get available(){return !lost;},
  render(angle,time){
   if(lost||!canvas.width||!canvas.height)return;
   gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
   gl.useProgram(solids);gl.uniform1f(su.angle,angle);gl.uniform1f(su.H,H);
   for(const group of groups){gl.bindVertexArray(group.vao);gl.uniform1i(su.kind,group.kind);gl.drawArraysInstanced(gl.TRIANGLES,0,group.count,group.instances);}
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.useProgram(lights);
   gl.uniform1f(lu.angle,angle);gl.uniform1f(lu.H,H);gl.uniform1f(lu.width,canvas.width);gl.uniform1f(lu.time,time%1000000);
   gl.bindVertexArray(lightGroup.vao);gl.drawArrays(gl.POINTS,0,lightGroup.count);gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);
  },
  destroy(){for(const b of buffers)gl.deleteBuffer(b);for(const v of vaos)gl.deleteVertexArray(v);for(const p of programs)gl.deleteProgram(p);}
 };
};
