import { ObjectPool } from './map-vfx-pool.js';
import { additive,glow,path,diamond,TAU,unit } from './map-vfx-drawing.js';

import { gameAudio } from './map-procedural-audio.js';

export const economySound=event=>gameAudio.play(event);
export const carriageHooves=()=>gameAudio.hooves();

const enchantPass=new WeakMap();
export function beginEnchantPass(ctx){enchantPass.set(ctx,[]);}
export function finishEnchantPass(ctx){
  const edges=enchantPass.get(ctx);enchantPass.delete(ctx);
  if(!edges?.length)return;
  ctx.save();
  for(const {matrix,alpha,from,to,look} of edges){
    ctx.setTransform(matrix);ctx.globalAlpha=alpha;paintEnchantEdge(ctx,from,to,look);
  }
  ctx.restore();
}
export function paintEnchantEdge(ctx,from,to,look){
  if(!look)return;
  const edges=enchantPass.get(ctx);
  if(edges){edges.push({matrix:ctx.getTransform(),alpha:ctx.globalAlpha,from,to,look});return;}
  additive(ctx,c=>{
    c.lineCap='round';
    c.globalAlpha*=look.gain*.35;
    path(c,[[from.x,from.y],[to.x,to.y]],look.color,look.tier*1.5+2);
    c.globalAlpha*=1.7;
    path(c,[[from.x,from.y],[to.x,to.y]],look.highlight,1+look.tier*.3);
    glow(c,to.x,to.y,4+look.tier*2.5,look.color,look.gain);
  });
}

export function paintEnchantedBasic(ctx,strike,project,time){
  const look=strike?.enchantGlow;
  if(!look||time<strike.releaseAt||time>strike.hitAt+230)return;
  const [sx,sy]=project(strike.origin.x,strike.origin.y),[tx,ty]=project(strike.target.x,strike.target.y);
  const arc=Math.atan2(ty-sy,tx-sx), age=time-strike.releaseAt;
  ctx.save();
  ctx.globalAlpha*=unit(1-(time-strike.hitAt)/230);
  if(strike.flight){
    const travel=unit(age/strike.flight), x=sx+(tx-sx)*travel,y=sy+(ty-sy)*travel-24;
    paintEnchantEdge(ctx,{x:x-Math.cos(arc)*21,y:y-Math.sin(arc)*21},{x,y},look);
  }else additive(ctx,c=>{
    const sweep=unit(age/135), radius=18+look.tier*4;
    c.globalAlpha*=look.gain;
    c.translate(sx+Math.cos(arc)*8,sy-24);c.scale(1,.68);
    for(const [color,width,opacity] of [[look.color,3+look.tier*1.4,.56],[look.highlight,1+look.tier*.35,1]]){
      c.save();c.globalAlpha*=opacity;c.beginPath();
      c.arc(0,0,radius,arc-1.25+sweep*.8,arc-.85+sweep*2.2);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();c.restore();
    }
  });
  ctx.restore();
}

export function mountForgeEffects(canvas){
  const ctx=canvas.getContext('2d'), pool=new ObjectPool(100);
  let frame=0, start=0, outcome='';
  const center=()=>[canvas.width/2,canvas.height*.72];

  function draw(now){
    const [cx,cy]=center(), t=(now-start)/1000;
    const shattered=outcome==='shattered', golden=outcome==='success'||outcome==='awakened';
    const tint=shattered?'#ff533d':golden?'#ffd767':'#ffad83';
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    const shake=shattered?Math.sin(t*105)*Math.max(0,(.31-t)*26):0;
    ctx.translate(shake,0);
    if(t<.20&&golden){
      ctx.save();ctx.translate(cx,cy-4);ctx.rotate(-.9*(1-t/.20));
      path(ctx,[[4,4],[3,-34]],'#c39442',8);
      ctx.fillStyle='#ffc95e';ctx.fillRect(-19,-45,37,19);
      ctx.fillStyle='#fff4ba';ctx.fillRect(-18,-44,34,3);ctx.restore();
    }
    if(t>=.16){
      additive(ctx,c=>{
        glow(c,cx,cy-3,26+100*unit(t-.15),tint,.75*Math.max(0,1-t));
        c.beginPath();c.ellipse(cx,cy,10+t*100,3+t*33,0,0,TAU);
        c.strokeStyle=tint;c.globalAlpha=.6*Math.max(0,1-t);c.stroke();
      });
    }
    pool.each(now,item=>{
      const life=(now-item.start)/1000, x=cx+item.vx*life,y=cy+item.vy*life+life*life*115;
      ctx.globalAlpha=unit((item.end-now)/290);
      if(shattered){
        ctx.save();ctx.translate(x,y);ctx.rotate(item.angle+life*8);
        path(ctx,[[-item.size,4],[0,-item.size*1.8],[item.size,2]],item.color,1.8);ctx.restore();
      }else additive(ctx,c=>diamond(c,x,y,item.size,item.color));
    });
    ctx.restore();
    if(t<1.20)frame=requestAnimationFrame(draw);
    else canvas.hidden=true;
  }

  return event=>{
    cancelAnimationFrame(frame);
    pool.each(Infinity);
    gameAudio.play('anvil',120);
    gameAudio.play(event==='awakened'?'mythic':event,70,{delay:.16});
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){canvas.hidden=true;return;}
    outcome=event;start=performance.now();canvas.hidden=false;
    for(let i=0;i<32;i++){
      const angle=i*2.39996, velo=30+i%8*17, burst=start+.16*1000;
      pool.acquire({start:burst,end:burst+470+i%7*45,vx:Math.cos(angle)*velo,vy:-40+Math.sin(angle)*velo*.79,
        angle,size:1.4+i%4,color:event==='shattered'?(i%3?'#fc654e':'#ffb5a2'):(i%3?'#fbc657':'#fff9d4')});
    }
    draw(start);
  };
}

