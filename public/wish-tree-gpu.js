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
 const vert='#version 300 es\nprecision highp float;\nlayout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec4 aInstance;layout(location=3) in vec2 aStyle;\nuniform float uAngle,uH;out vec3 vNormal,vWorld;out float vTint;\n'+proj+'\nvoid main(){float spin=aStyle.x;vec3 p=turn(aPos,spin);vec3 n=turn(aNormal,spin);float c=cos(spin*.63),s=sin(spin*.63);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);vWorld=turn(aInstance.xyz+p*aInstance.w,uAngle);vNormal=turn(n,uAngle);vTint=aStyle.y;gl_Position=project(vWorld);}';
 const frag='#version 300 es\nprecision highp float;in vec3 vNormal,vWorld;in float vTint;uniform int uKind;uniform float uH;out vec4 outColor;\nvoid main(){vec3 N=normalize(vNormal);vec3 V=normalize(vec3(0.,uH*.48,210.)-vWorld);vec3 L=normalize(vec3(-.5,-.75,.9));vec3 R=reflect(-V,N);float diff=max(dot(N,L),0.);float spec=pow(max(dot(N,normalize(L+V)),0.),uKind==1?65.:32.);float rim=pow(1.-max(dot(N,V),0.),2.5);float band=pow(max(0.,sin(R.y*7.+R.x*2.)),8.);float strip=pow(max(0.,cos(R.x*10.+R.z*2.)),20.);vec3 base=uKind==1?vec3(.73,.43,.105):uKind==2?vec3(.54,.048,.045):vec3(.035,.31,.16);vec3 col=base*(.20+.83*diff+.27*vTint)+vec3(1.,.88,.59)*(spec*.88+rim*.14);if(uKind==1)col+=vec3(1.,.78,.31)*(.24*band+.36*strip+.17*rim);else col+=base*(.18*band)+vec3(.16,.31,.22)*(.15*rim);outColor=vec4(clamp(col,0.,1.),1.);}';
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
  }else if(kind===2){
   const p=[[-.42,-.42,-.42],[.42,-.42,-.42],[.42,.42,-.42],[-.42,.42,-.42],[-.42,-.42,.42],[.42,-.42,.42],[.42,.42,.42],[-.42,.42,.42]];
   for(const [a,b,c,d] of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]]){tri(p[a],p[b],p[c]);tri(p[a],p[c],p[d]);}
  }else{
   // Triangular, asymmetric emerald bipyramid with real rotating facets.
   const ring=Array.from({length:3},(_,i)=>[.48*Math.cos(i*T/3),.045,.48*Math.sin(i*T/3)]);
   for(let i=0;i<3;i++){tri([.05,-.62,-.04],ring[i],ring[(i+1)%3]);tri([-.08,.37,.09],ring[(i+1)%3],ring[i]);}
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
