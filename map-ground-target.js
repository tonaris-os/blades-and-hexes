const tau=Math.PI*2;
const aimShape=skill=>skill?.aimShape??skill?.kind;
export const groundTargetable=skill=>['pool','line','cone'].includes(aimShape(skill));
export function clampAim(origin,dest,range){
  const dx=dest.x-origin.x,dy=dest.y-origin.y,gap=Math.hypot(dx,dy);
  const fraction=Math.min(1,Math.max(0,range)/Math.max(.0001,gap));
  return {x:origin.x+dx*fraction,y:origin.y+dy*fraction};
}

export function paintGroundTarget(ctx,project,origin,target,skill){
  const length=skill.range, dx=target.x-origin.x,dy=target.y-origin.y;
  const gap=Math.hypot(dx,dy), ax=gap>.001?dx/gap:1,ay=gap>.001?dy/gap:0;
  const at=(along,side)=>({x:origin.x+ax*along-ay*side,y:origin.y+ay*along+ax*side});
  const shape=aimShape(skill);
  let outline;
  if(shape==='pool'){
    const radius=skill.radius??1;
    outline=Array.from({length:40},(_,i)=>{
      const a=i*tau/40;
      return {x:target.x+Math.cos(a)*radius,y:target.y+Math.sin(a)*radius};
    });
  }else{
    const opening=shape==='line'?skill.width??.4:.61;
    const end=shape==='line'?opening:opening+length*(skill.angle??.76);
    outline=[at(0,-opening),at(length,-end),at(length,end),at(0,opening)];
  }
  ctx.save();
  ctx.beginPath();
  for(const [i,p] of outline.entries())ctx[i?'lineTo':'moveTo'](...project(p.x,p.y));
  ctx.closePath();ctx.fillStyle='#57dbfd44';ctx.strokeStyle='#9df6ff';ctx.lineWidth=1.4;
  ctx.fill();ctx.stroke();
  const [x,y]=project(target.x,target.y);
  ctx.strokeStyle='#c8faff';ctx.lineWidth=1.25;
  ctx.beginPath();ctx.moveTo(x-6,y);ctx.lineTo(x+6,y);ctx.moveTo(x,y-4);ctx.lineTo(x,y+4);ctx.stroke();
  ctx.restore();
}

export function paintTargetLock(ctx,project,point){
  ctx.save();
  ctx.beginPath();
  for(let i=0;i<40;i++){
    const a=i*tau/40,r=.70;
    ctx[i?'lineTo':'moveTo'](...project(point.x+Math.cos(a)*r,point.y+Math.sin(a)*r));
  }
  ctx.closePath();ctx.fillStyle='#b844331e';ctx.strokeStyle='#ff6861';ctx.lineWidth=2;
  ctx.fill();ctx.stroke();
  ctx.restore();
}

