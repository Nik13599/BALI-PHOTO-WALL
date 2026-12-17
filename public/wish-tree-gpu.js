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
 const vert='#version 300 es\nprecision highp float;\nlayout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec4 aInstance;layout(location=3) in vec2 aStyle;\nuniform float uAngle,uH;out vec3 vNormal,vWorld,vLocal;out float vTint;\n'+proj+'\nvoid main(){float spin=aStyle.x;vec3 p=turn(aPos,spin);vec3 n=turn(aNormal,spin);float c=cos(spin*.63),s=sin(spin*.63);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);vWorld=turn(aInstance.xyz+p*aInstance.w,uAngle);vNormal=turn(n,uAngle);vLocal=aPos;vTint=aStyle.y;gl_Position=project(vWorld);}';
 const frag="#version 300 es\nprecision highp float;\nin vec3 vNormal,vWorld,vLocal;in float vTint;\nuniform int uKind;uniform float uH;out vec4 outColor;\nfloat lamp(vec3 r,vec3 p,float power){return pow(max(0.,dot(r,normalize(p))),power);}\nvec3 studio(vec3 r){\n float soft=lamp(r,vec3(-.6,-.65,.8),12.);\n float key=lamp(r,vec3(-.6,-.65,.8),95.);\n float edge=lamp(r,vec3(.8,-.25,-.4),42.);\n float strip=pow(max(0.,cos(r.x*12.+r.z*3.)),32.)*(.25+.75*max(0.,-r.y));\n return vec3(.065,.055,.04)+vec3(1.,.90,.73)*(soft*.7+key*1.6)+vec3(.65,.87,1.)*edge+vec3(1.,.72,.34)*strip*.55;\n}\nvoid main(){\n vec3 N=normalize(vNormal),V=normalize(vec3(0.,uH*.48,210.)-vWorld),L=normalize(vec3(-.5,-.75,.9));\n vec3 R=reflect(-V,N);\n float fres=pow(1.-clamp(dot(N,V),0.,1.),4.);\n float diff=max(dot(N,L),0.);\n vec3 env=studio(R),col;\n if(uKind==1){\n  float lon=atan(vLocal.z,vLocal.x),lat=asin(clamp(normalize(vLocal).y,-1.,1.));\n  float rib=.5+.5*cos(lon*16.+lat*2.7);\n  float tile=.5+.5*cos(lon*14.)*cos(lat*13.);\n  float motif=vTint<.34?1.:vTint<.67?(.52+.48*pow(rib,.5)):(.54+.46*pow(tile,.4));\n  vec3 gold=vec3(1.,.64,.18);\n  col=gold*(.14+.24*diff+env*1.25)*motif+env*.18+vec3(.65,.42,.12)*fres*.25;\n  float cap=(1.-smoothstep(-.49,-.43,vLocal.y));\n  col=mix(col,vec3(.95,.69,.27)*(.45+env),cap*.8);\n }else{\n  vec3 tint=uKind==2?vec3(.92,.018,.10):vec3(.018,.85,.39);\n  vec3 inner=refract(-V,N,1./1.53);\n  float internal=.20+.72*lamp(-inner,vec3(.4,.6,.7),5.)+.52*pow(abs(sin(inner.x*8.+inner.z*6.)),4.);\n  vec3 bounce=studio(normalize(reflect(inner,normalize(N+vec3(.25,.55,-.12)))));\n  col=tint*(.08+internal*.80+diff*.23)+tint*bounce*.7+env*(.10+.78*fres);\n  col+=vec3(.87,.98,1.)*lamp(R,vec3(-.6,-.65,.8),110.)*1.25;\n }\n col=1.-exp(-col*1.5);outColor=vec4(clamp(col,0.,1.),1.);\n}";
 const lightV='#version 300 es\nprecision highp float;layout(location=0) in vec4 aLight;layout(location=1) in float aPhase;uniform float uAngle,uH,uWidth,uTime;out float vGlow;\n'+proj+'\nvoid main(){vec3 p=turn(aLight.xyz,uAngle);gl_Position=project(p);gl_PointSize=clamp(aLight.w*6.*uWidth/100./gl_Position.w,1.,128.);float twinkle=sin(uTime*.002+aPhase);vGlow=.57+.43*twinkle*twinkle;}';
 const lightF='#version 300 es\nprecision highp float;in float vGlow;out vec4 outColor;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(.85*exp(-r*r*5.)+.8*exp(-r*r*40.))*smoothstep(1.,.55,r)*vGlow;outColor=vec4(vec3(1.,.77,.30)*a,min(1.,a));}'.replace('smoothstep(1.,.55,r)','(1.-smoothstep(.55,1.,r))');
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
  if(kind===1){
   const p=(u,v)=>[.5*Math.sin(u)*Math.cos(v),.5*Math.cos(u),.5*Math.sin(u)*Math.sin(v)];
   for(let i=0;i<12;i++)for(let j=0;j<20;j++){
    const a=p(i*Math.PI/12,j*T/20),b=p((i+1)*Math.PI/12,j*T/20),c=p((i+1)*Math.PI/12,(j+1)*T/20),d=p(i*Math.PI/12,(j+1)*T/20);
    if(i>0)tri(a,b,d,true);if(i<11)tri(b,c,d,true);
   }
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
  groups=['green','gold','red'].map((kind,i)=>{
   const data=mesh(i),p=particles.filter(o=>o.kind===kind);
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
