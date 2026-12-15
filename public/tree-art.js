// Orthographic projection of stacked evergreen boughs, cached between growth steps.
window.treeArt=function(canvas,role){
  const palette=['#ffc052','#f52c43','#8fcaff','#27e2bd','#ff70b5'];
  const ctx=canvas.getContext('2d'),layer=document.createElement('canvas'),g=layer.getContext('2d');
  const tau=Math.PI*2,{sin,cos}=Math;
  let w,h,u,state,stamp='',seed=1,burst=0,offset=0,last=0;
  const images=new Map();
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function circle(c,x,y,r,fill){
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  function glow(c,x,y,r,color){
    const gradient=c.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);gradient.addColorStop(1,color.slice(0,7)+'00');circle(c,x,y,r,gradient);
  }
  function line(c,x,y,a,b,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
  }
  function star(c,x,y,r){
    glow(c,x,y,3*r,'#ffb23399');
    c.beginPath();
    for(let i=0;i<10;i++){
      const a=i*tau/10,d=i%2?r*.46:r;
      c.lineTo(x+sin(a)*d,y-cos(a)*d);
    }
    const gold=c.createLinearGradient(x-r,y-r,x+r,y+r);
    ['#fff8ca','#ffbe38','#fffbea','#fc9130'].forEach((v,i)=>gold.addColorStop(i/3,v));
    c.fillStyle=gold;c.fill();
  }
  function ball(c,x,y,r,p){
    c.save();c.translate(x,y);
    const color=palette[p.color];
    c.fillStyle='#edc278';c.fillRect(-r*.21,-1.13*r,.42*r,.32*r);
    c.beginPath();
    if(p.shape===2){c.moveTo(0,-r);c.lineTo(r,0);c.lineTo(0,r);c.lineTo(-r,0);c.closePath()}
    else if(p.shape===1){
      c.moveTo(0,r);c.bezierCurveTo(-2*r,-.38*r,-.62*r,-1.48*r,0,-.62*r);
      c.bezierCurveTo(.62*r,-1.48*r,2*r,-.38*r,0,r);
    }else c.arc(0,0,r,0,tau);
    c.clip();
    const gloss=c.createRadialGradient(-r*.34,-r*.45,0,0,0,r);
    ['#ffffff',color,'#431921',color].forEach((v,i)=>gloss.addColorStop([0,.42,.89,1][i],v));
    c.fillStyle=gloss;c.fillRect(-r,-r,r*2,r*2);
    const img=images.get(p.id);
    if(img?.naturalWidth){
      c.scale(.92,.92);c.clip();c.drawImage(img,-r,-r,2*r,2*r);
    }
    circle(c,-.37*r,-.46*r,.14*r,'#ffffffaa');c.restore();
  }
  const growth=level=>Math.min(1,level/22);
  function rebuild(level){
    seed=176;
    const bg=g.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,'#021813');bg.addColorStop(.59,'#125049');bg.addColorStop(1,'#021311');
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    glow(g,w*.5,h*.52,u*.68,'#77cbb696');
    for(let i=0;i<95;i++)glow(g,rand()*w,rand()*h,u*(.01+.045*rand()),'#ffdb8819');
    const base=h*.756,height=h*(.29+.23*growth(level));
    glow(g,w*.5,base,u*.42,'#e1fff93b');
    g.save();g.translate(w*.5,base);
    g.fillStyle='#513823';g.fillRect(-.023*u,-height*.55,.046*u,height*.55);
    // Each ring is drawn from the far side to the near side.
    for(let j=0;j<36;j++){
      const t=j/36,R=u*(.235+.165*growth(level))*(1-t)**.81;
      const branches=[];
      for(let k=0;k<38;k++){
        const a=tau*(k+rand())/38;
        branches.push({x:cos(a),z:sin(a),r:R*(.72+rand()*.31)});
      }
      for(const {x,z,r} of branches.sort((a,b)=>a.z-b.z)){
        const y=-height*(.13+.87*t);
        const dx=x*r,dy=r*(.25+.13*z);
        const shade=rand();
        for(let l=0;l<24;l++){
          const f=l/24,px=dx*f,py=y+dy*f-r*.13*f*f;
          const len=r*(.13-.078*f)*(.6+rand());
          const a=Math.atan2(dy,dx)+(l%2?1:-1)*(.35+rand()*.95);
          const ink=z<0?'#04372f':shade<.3?'#05614b':shade<.72?'#087354':'#238768';
          line(g,px,py,px+cos(a)*len,py+sin(a)*len,ink,Math.max(1,r*.017));
          if(l>12&&rand()<.52)line(g,px,py,px+cos(a)*len,py+sin(a)*len,(shade>.75?'#cefff4cc':'#83d8aa77'),Math.max(1,r*.005));
        }
      }
    }
    for(let i=0;i<Math.max(0,level-26)*30;i++){
      const f=i/420,r=(.195+.141*growth(level))*u*(1-f);
      const a=f*tau*7;
      if(sin(a)<0)continue;
      const x=r*cos(a),y=-height*(.1+.86*f)+r*.14*sin(a);
      if(i%3===0)glow(g,x,y,u*.028,'#ff9b31bb');
      circle(g,x,y,u*.0028,'#fff7b2');
    }
    for(let i=0;i<Math.min(60,(level-14)*5);i++){
      const t=1-Math.sqrt(1-i/64);
      ball(g,sin(i*2.4)*(.19+.15*growth(level))*u*(1-t),-height*(.06+.92*t),u*(.011+.012*rand()),{color:i%3});
    }
    if(level===40)star(g,0,-height-.012*u,.064*u);
    g.restore();
  }
  function bear(x,y,r,i,time){
    ctx.save();ctx.translate(x,y+sin(i+time*.005)*r*.1);
    const bronze=ctx.createLinearGradient(-r,0,r,0);
    ['#75351c','#ffd396','#a35936','#ffdfa0','#7e3418'].forEach((v,k)=>bronze.addColorStop(k/4,v));
    for(const side of [-1,1]){
      circle(ctx,side*r*.7,-r*.73,r*.4,bronze);
      circle(ctx,side*r*.48,r*1.37,r*.38,bronze);
      circle(ctx,side*r*.88,r*(.66+sin(time*.006+i)*.4),r*.32,bronze);
    }
    circle(ctx,0,r*.86,r*.76,'#dd252d');circle(ctx,0,0,r,bronze);
    for(const side of [-1,1])circle(ctx,side*r*.38,-r*.16,r*.09,'#241410');
    circle(ctx,0,.26*r,r*.43,'#ffcd97');circle(ctx,0,.15*r,r*.17,'#311817');ctx.restore();
  }
  function draw(time){
    if(!state)return;
    const now=Date.now()+offset;
    const level=state.mode==='off'?40:Math.min(40,Math.floor(40*state.total/state.goal));
    const key=[w,h,level].join(':');
    if(stamp!==key){rebuild(level);stamp=key}
    ctx.drawImage(layer,0,0);
    seed=761;
    for(let i=0;i<155;i++){
      const speed=rand(),x=rand()*w+sin(i+time*.00066)*u*.02,y=(rand()*h+time*u*.000055*(speed+.23))%h;
      circle(ctx,x,y,u*(.0008+.0025*speed),'#eaffff99');
    }
    if(role!=='screen')return;
    const items=state.items;
    if(level<40&&state.mode!=='off'&&!state.finished){
      const y=h*.756-h*(.29+.23*growth(level))-.043*u;
      const r=u*.035;
      glow(ctx,w*.5,y,r*3,'#ffb74d55');
      ctx.save();ctx.globalAlpha=.6+.2*sin(time*.003);star(ctx,w*.5,y,r);ctx.restore();
    }
    const height=h*(.29+.23*growth(level));
    const count=Math.min(items.length,42);
    for(let i=0;i<count;i++){
      const p=items[(i+Math.floor(now/9000)*42)%items.length];
      const f=1-Math.sqrt(1-(i+.4)/count),angle=i*2.4+time*.00016;
      const x=w*.5+sin(angle)*(.203+.142*growth(level))*u*(1-f);
      const y=h*.756-height*(.06+.84*f);
      ball(ctx,x,y,Math.min(u*.048,height*.08),p);
    }
    ctx.textAlign='center';ctx.fillStyle='white';
    for(let i=0;i<Math.min(3,count);i++){
      const p=items[(i+Math.floor(now/7000)*3)%items.length],x=w*.5+(i-(Math.min(3,count)-1)/2)*.302*u;
      bear(x,.765*h,.038*u,i,time);
      ctx.font='600 '+u*.029+'px system-ui';ctx.fillStyle='white';ctx.fillText(p.name,x,h*.829,u*.28);
    }
    const age=now-burst;
    if(age>=0&&age<5000)for(let k=0;k<7;k++){
      const a=(age-k*510)/1300;
      if(a<0||a>1)continue;
      ctx.globalAlpha=1-a;
      for(let i=0;i<55;i++){
        const d=u*.24*Math.sqrt(a)*(.6+rand()*.4),x=w*(.5+.32*cos(k*3.4)),y=h*(.38-.16*sin(k));
        circle(ctx,x+d*cos(i*2.4),y+d*sin(i*2.4)+u*.14*a*a,u*.005,palette[k%5]);
      }
      ctx.globalAlpha=1;
    }
    const p=state.focus?.until>now&&items.find(p=>p.id===state.focus.id);
    if(p){
      ctx.fillStyle='#001813d9';ctx.fillRect(0,0,w,h);
      const y=h*.34;
      glow(ctx,w/2,y,.43*u,'#ffbd5766');ball(ctx,w/2,y,.218*u,p);
      ctx.fillStyle='white';ctx.font='bold '+u*.064+'px system-ui';ctx.fillText(p.name,w/2,h*.506,.9*u);
      ctx.font=u*.037+'px system-ui';
      const letters=Array.from(p.wish);
      for(let i=0;i<letters.length;i+=27)ctx.fillText(letters.slice(i,i+27).join(''),w/2,h*.55+i/27*u*.05,.91*u);
    }
  }
  function resize(){
    const scale=Math.min(devicePixelRatio,1800/innerHeight,1200/innerWidth);
    w=layer.width=canvas.width=Math.round(innerWidth*scale);
    h=layer.height=canvas.height=Math.round(innerHeight*scale);
    u=Math.min(w,h*.62);stamp='';
  }
  function frame(t){
    if(t-last>(role==='screen'?32:65)){draw(t);last=t}
    requestAnimationFrame(frame);
  }
  if(role!=='admin'){resize();window.addEventListener('resize',resize);requestAnimationFrame(frame)}
  return {palette,clear(){state=null;images.clear();ctx.clearRect(0,0,w,h)},update(s){
    if(state?.round!==s.round){images.clear();burst=0}
    if(state&&state.total<state.goal&&s.total>=s.goal)burst=s.now;
    offset=s.now-Date.now();burst=Math.max(burst,s.effect);state=s;
    if(!s.items)return;
    const visible=new Set(s.items.filter(p=>p.pic).map(p=>p.id));
    const page=Math.floor(s.now/9000)*42;
    const needed=new Set([s.focus?.id]);
    for(let i=0;i<Math.min(42,s.items.length);i++)needed.add(s.items[(page+i)%s.items.length].id);
    for(const id of images.keys())if(!visible.has(id)||!needed.has(id))images.delete(id);
    for(const id of needed)if(visible.has(id)&&!images.has(id)){
      const img=new Image();img.src='/api/screen/tree/photo/'+id;images.set(id,img);
    }
  }};
};
