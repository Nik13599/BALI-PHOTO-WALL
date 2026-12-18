(function(root){
 'use strict';
 // The same photographed glass surface as the approved preview. Only the
 // display texture is changed; the original upload and crop stay intact.
 const SIZE=384,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
 let cached=null;
 function map(size=SIZE){
  if(cached?.size===size)return cached;
  const count=size*size,indices=new Int32Array(count*4),mix=new Float32Array(count*4),shade=new Float32Array(count),reflect=new Float32Array(count),glow=new Float32Array(count),specular=new Float32Array(count),alpha=new Uint8ClampedArray(count);
  const exp=x=>Math.exp(-x*x);
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
   const k=row*size+col,x=2*col/(size-1)-1,y=2*row/(size-1)-1,r2=x*x+y*y,r=Math.sqrt(r2),z=Math.sqrt(Math.max(0,1-r2));
   alpha[k]=255*clamp((1-r)*size/2);if(!alpha[k])continue;
   const u=clamp((x/(.92+.08*z)+1)/2)*(size-1),v=clamp((y/(.92+.08*z)+1)/2)*(size-1),ix=Math.floor(u),iy=Math.floor(v),dx=u-ix,dy=v-iy,jx=Math.min(size-1,ix+1),jy=Math.min(size-1,iy+1);
   indices.set([4*(iy*size+ix),4*(iy*size+jx),4*(jy*size+ix),4*(jy*size+jx)],k*4);
   mix.set([(1-dx)*(1-dy),dx*(1-dy),(1-dx)*dy,dx*dy],k*4);
   shade[k]=.50+.56*clamp(-.36*x-.45*y+.81*z)+.16*z;
   reflect[k]=.35*(1-z)**3*(.60+.40*Math.sin(3*x-4*y)**2);
   const phi=Math.atan2(y,x);
   glow[k]=.22*exp((r-.88)/.027)*exp((phi+2.18)/.40)+.60*exp((r-.94)/.019)*exp((phi+2.5)/.5)+.36*exp((r-.88)/.036)*exp((phi-.63)/.32);
   specular[k]=.28*exp((x+.48)/.115)*exp((y+.66)/.05);
  }
  return cached={size,indices,mix,shade,reflect,glow,specular,alpha};
 }
 function renderPixels(source,size=SIZE){
  if(source.length!==size*size*4)throw RangeError('Unexpected photo dimensions');
  const {indices,mix,shade,reflect,glow,specular,alpha}=map(size),out=new Uint8ClampedArray(source.length);
  const warm=[255,201.45,114.75],shine=[255,242.25,201.45],soft=[255,255,244.8];
  for(let k=0;k<alpha.length;k++){
   const j=k*4;if(!alpha[k])continue;
   for(let c=0;c<3;c++){
    // each source channel is interpolated in sRGB
    let x=0;for(let i=0;i<4;i++)x+=source[indices[j+i]+c]*mix[j+i];
    x=clamp(x*shade[k],0,255);x=x*(1-reflect[k])+warm[c]*reflect[k];x=x*(1-glow[k])+shine[c]*glow[k];out[j+c]=x*(1-specular[k])+soft[c]*specular[k];
   }
   out[j+3]=alpha[k];
  }
  return out;
 }
 function texture(img){
  const c=document.createElement('canvas');c.width=c.height=SIZE;
  const g=c.getContext('2d',{willReadFrequently:true});if(!g)throw Error('Canvas unavailable');
  const w=img.naturalWidth,h=img.naturalHeight,side=Math.min(w,h);if(!side)throw Error('Photo unavailable');
  g.drawImage(img,(w-side)/2,(h-side)/2,side,side,0,0,SIZE,SIZE);
  const pixels=g.getImageData(0,0,SIZE,SIZE);pixels.data.set(renderPixels(pixels.data,SIZE));g.putImageData(pixels,0,0);
  return c.toDataURL('image/webp',.94);
 }
 function prepare(img){
  // Let the unmodified photo show immediately and paint the glass as an
  // idle task so uploads never wait on the animation or texture generation.
  img.addEventListener('load',()=>{
   const job=()=>{if(!img.isConnected)return;try{img.src=texture(img);img.dataset.spherical='true';}catch{/* CSS glass fallback */}};
   if(typeof root.requestIdleCallback==='function')root.requestIdleCallback(job,{timeout:850});else setTimeout(job,0);
  },{once:true});
 }
 root.wishTreeSphere={renderPixels,prepare,size:SIZE};
})(typeof window==='undefined'?globalThis:window);
