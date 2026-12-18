(function(root){
 'use strict';
 const MAX_ZOOM=5;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function normalize(c){
  const zoom=clamp(Number.isFinite(c.zoom)?c.zoom:1,1,MAX_ZOOM),side=Math.min(c.w,c.h)/zoom,r=side/2;
  return {w:c.w,h:c.h,zoom,x:clamp(c.x,r,c.w-r),y:clamp(c.y,r,c.h-r)};
 }
 function start(w,h){if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw Error('Фото ещё не готово');return normalize({w,h,x:w/2,y:h/2,zoom:1});}
 function rect(c){const side=Math.min(c.w,c.h)/c.zoom;return {x:c.x-side/2,y:c.y-side/2,side};}
 // Keep the source pixel at the old gesture midpoint under the new midpoint.
 // All points are normalized to the square viewport, independent of screen size.
 function transform(c,from,to,requestedZoom){
  const old=rect(c).side,zoom=clamp(requestedZoom,1,MAX_ZOOM),next=Math.min(c.w,c.h)/zoom;
  return normalize({...c,zoom,x:c.x+(from.x-.5)*old-(to.x-.5)*next,y:c.y+(from.y-.5)*old-(to.y-.5)*next});
 }
 function draw(ctx,img,c,size){const r=rect(c);ctx.clearRect(0,0,size,size);ctx.drawImage(img,r.x,r.y,r.side,r.side,0,0,size,size);}
 root.wishTreeCrop={start,rect,transform,draw,maxZoom:MAX_ZOOM};
})(typeof window==='undefined'?globalThis:window);
