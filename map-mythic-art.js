import { additive,circle,diamond,fillOval,glow,ground,path,TAU } from './map-vfx-drawing.js';

function cross(ctx,x,y,r,color){
  path(ctx,[[x-r*.72,y],[x+r*.72,y]],color,1.35);
  path(ctx,[[x,y-r*.83],[x,y+r*1.18]],color,1.35);
}

function bolt(ctx,x,y,reach,phase,color){
  path(ctx,[[x,y],[x+reach*.32,y-reach*.34],[x+reach*.48,y+Math.sin(phase)*reach*.20],
    [x+reach*.72,y-reach*.19],[x+reach,y-reach*.63]],color,1.25);
}

function cursedArc(ctx,x,y,reach,phase,color){
  const points=[[x,y],[x+reach*.23,y-reach*.25],[x+reach*.38,y-reach*.06],
    [x+reach*.63,y-reach*.48],[x+reach*.79,y-reach*.37],[x+reach,y-reach*.71]];
  ctx.save();const alpha=ctx.globalAlpha;
  ctx.globalAlpha=alpha*.27;
  path(ctx,points,color,3.6);
  ctx.globalAlpha=alpha*.78;
  path(ctx,points,color,1.2);
  path(ctx,[points[2],[x+reach*.47,y+Math.sin(phase)*reach*.12],[x+reach*.68,y-reach*.09]],color,.72);
  ctx.globalAlpha=alpha*.68;
  path(ctx,points,'#edc9ff',.50);
  ctx.restore();
}

function feather(ctx,x,y,r,color,angle){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.fillStyle=color;
  ctx.beginPath();ctx.moveTo(0,-r);
  ctx.quadraticCurveTo(r*.6,-r*.56,r*.42,.05);
  ctx.quadraticCurveTo(.1,r*.55,-r*.35,r*.86);
  ctx.quadraticCurveTo(-r*.51,r*.25,-r*.4,-r*.22);
  ctx.closePath();ctx.fill();
  path(ctx,[[-r*.25,r],[r*.02,-r*.72]],'#fffce9',.55);
  ctx.restore();
}

function talisman(ctx,x,y,angle,style){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  glow(ctx,0,0,12,style.accent,.58);
  ctx.fillStyle='#ffd780';ctx.fillRect(-3.4,-7,6.8,14);
  const ink='#b43569';
  path(ctx,[[-1.6,-4],[1.45,-4],[1.45,-.6],[-1.3,-.6],[-1.3,3],[1.65,3]],ink,1);
  path(ctx,[[.25,-5.4],[.25,4.4]],ink,.7);
  ctx.restore();
}

function sigil(ctx,mark,color){
  if(mark==='cross'||mark==='feather'){
    for(let i=0;i<4;i++){
      ctx.save();ctx.rotate(i*TAU/4);
      cross(ctx,0,-26,5.7,color);ctx.restore();
    }
  }else if(mark==='talisman'||mark==='hex'){
    for(let i=0;i<8;i++){
      ctx.save();ctx.rotate(i*TAU/8);
      for(let j=0;j<3;j++){
        if((i>>j)&1)path(ctx,[[-3.7,-24-j*2.65],[3.7,-24-j*2.65]],color,.85);
        else for(const sign of [-1,1])path(ctx,[[sign*1.2,-24-j*2.65],[sign*3.7,-24-j*2.65]],color,.85);
      }
      ctx.restore();
    }
  }else{
    const tips=mark==='astral'?6:mark==='alchemy'?5:mark==='solar'?10:4;
    for(let i=0;i<tips;i++){
      const low=i*TAU/tips,high=low+TAU/tips*.46;
      path(ctx,[[Math.cos(low)*21,Math.sin(low)*21],[Math.cos(high)*34,Math.sin(high)*34],
        [Math.cos(low+TAU/tips)*21,Math.sin(low+TAU/tips)*21]],color,.95);
    }
  }
}

export function paintMythicGround(ctx,x,y,style,time,scale=1,reduced=false){
  if(!style)return;
  const clock=reduced?0:time;
  const pulse=.6+.18*Math.sin(clock/360);
  ctx.save();ctx.translate(x,y+2);ctx.scale(scale,scale);
  additive(ctx,c=>ground(c,0,0,layer=>{
    glow(layer,0,0,45,style.bloom,.28+pulse*.16);
    const alpha=layer.globalAlpha;
    layer.globalAlpha=alpha*.54;
    layer.rotate(clock*(style.dark?-.00105:.00067));
    circle(layer,0,0,33,style.primary,1.25);
    circle(layer,0,0,20,style.accent,.9);
    sigil(layer,style.mark,style.primary);
    layer.rotate(-clock*.0014);
    layer.globalAlpha=alpha*(.49+pulse*.30);
    layer.setLineDash([7,6,2,6]);
    circle(layer,0,0,40,style.core,1.15);
    layer.setLineDash([]);
    if(style.dark){
      layer.globalAlpha=alpha*.52;
      for(let i=0;i<3;i++){
        layer.save();layer.rotate(i*TAU/3+clock/390);
        bolt(layer,-8,-38,17,clock/70+i,style.arc);layer.restore();
      }
    }
  }));
  ctx.restore();
}

function spark(ctx,style,x,y,age,index){
  const flicker=age*.8+.35;
  switch(style.mark){
    case 'sakura':
      fillOval(ctx,x,y,3.1,1.65,style.primary,age*3+index*.55);break;
    case 'thunder':
      bolt(ctx,x,y,8+index%3,age*TAU,index%2?style.primary:style.arc);break;
    case 'cross':
      cross(ctx,x,y,3.3,style.core);break;
    case 'wind':
    case 'feather':
      feather(ctx,x,y,style.mark==='feather'?6.2:4.4,style.primary,age*2-index*.7);break;
    case 'astral':
      diamond(ctx,x,y,3.2,style.primary);
      if(index%3===0)cross(ctx,x,y,3.8,style.core);
      break;
    case 'alchemy':
      circle(ctx,x,y,2.15+age*1.5,style.primary,1);
      diamond(ctx,x,y,1.5,style.core);break;
    case 'phantom':
    case 'hex':
      glow(ctx,x,y,7.5,index%2?style.accent:style.primary,.72);
      fillOval(ctx,x,y+1,1.5,3.3,style.primary,age-.55);break;
    default:
      path(ctx,[[x-2,y+4],[x+2,y-4]],style.core,flicker);
  }
}

export function paintMythicAir(ctx,style,weapon,size,time,reduced=false){
  if(!style)return;
  const clock=reduced?0:time;
  ctx.save();ctx.scale(size,size);
  additive(ctx,c=>{
    const alpha=c.globalAlpha;
    if(style.mark==='feather'){
      c.globalAlpha=alpha*.44;
      for(const flip of [-1,1]){
        c.save();c.scale(flip,1);
        glow(c,21,-52,21,style.core,.26);
        for(let i=0;i<5;i++)feather(c,19+i*3,-41-i*5,9-i*.58,i%2?style.core:style.accent,.92);
        c.restore();
      }
    }
    if(style.mark==='cross'){
      c.globalAlpha=alpha*.31;
      cross(c,0,-52,32,style.core);glow(c,0,-53,28,style.accent,.36);
    }
    if(style.mark==='wind'){
      c.globalAlpha=alpha*.52;
      for(let i=0;i<3;i++){
        const turn=clock/450+i*TAU/3;
        c.save();c.translate(0,-22-i*17);c.scale(1,.40);
        circle(c,0,0,28+i*3,style.primary,1.5,turn,turn+1.35);c.restore();
      }
    }
    if(style.mark==='talisman'){
      c.globalAlpha=alpha*.87;
      for(let i=0;i<2;i++){
        const angle=clock/760+i*Math.PI;
        talisman(c,Math.cos(angle)*33,-40+Math.sin(angle)*11,Math.sin(angle)*.65,style);
      }
    }
    c.globalAlpha=alpha*.67;
    for(let i=0;i<(reduced?4:9);i++){
      const age=(clock/(1580+i%3*390)+i*.618)%1;
      const angle=i*2.399+clock*(style.mark==='wind'?.004:.00125);
      const x=Math.cos(angle)*(25+age*13),y=-9-age*74;
      c.globalAlpha=alpha*(.25+.68*Math.sin(age*Math.PI));
      glow(c,x,y,4.5,style.bloom,.64);
      spark(c,style,x,y,age,i);
    }
    if(style.dark){
      c.globalAlpha=alpha*.54;
      for(let i=0;i<(reduced?1:3);i++){
        const age=(clock/(940+i*220)+i*.35)%1, side=i%2?-1:1;
        const x=side*(30+4*Math.sin(age*TAU)),y=-13-age*52;
        glow(c,x,y,11,style.arc,.38);
        fillOval(c,x,y-3,2.9,7.5,style.bloom,side*(age+.24));
        c.save();c.translate(x,y);c.scale(side,1);
        cursedArc(c,0,0,12+age*7,clock/64+i,style.arc);c.restore();
      }
    }
    if(!weapon)return;
    const [ax,ay,bx,by]=weapon;
    const x=ax-72,y=ay-100,tx=bx-72,ty=by-100;
    c.globalAlpha=alpha*.63;
    if(style.mark==='solar'||style.mark==='sakura'){
      const sweep=(clock/610)%1;
      glow(c,tx,ty,12,style.primary,.68);
      path(c,[[x,y],[tx,ty]],style.primary,style.mark==='solar'?3.2:1.9);
      glow(c,x+(tx-x)*sweep,y+(ty-y)*sweep,9,style.core,.59);
      if(style.mark==='solar'){
        for(let i=0;i<4;i++){
          const phase=(sweep+i/4)%1, px=x+(tx-x)*phase,py=y+(ty-y)*phase;
          const rise=7+Math.sin(phase*Math.PI)*7;
          c.fillStyle=style.accent;c.beginPath();c.moveTo(px-3,py+2);
          c.quadraticCurveTo(px+7,py-rise*.43,px+2,py-rise);
          c.quadraticCurveTo(px+1,py-rise*.57,px-3,py-2);c.fill();
        }
      }
    }else if(style.mark==='astral'||style.mark==='alchemy'||style.mark==='thunder'){
      glow(c,tx,ty,style.mark==='astral'?17:12,style.bloom,.84);
      diamond(c,tx,ty,style.mark==='astral'?4.5:2.6,style.core);
      if(style.mark==='thunder'){
        bolt(c,tx-13,ty+3,24,clock/85,style.primary);
        const otherX=x>0?-21:22;
        glow(c,otherX,-27,11,style.bloom,.56);
        bolt(c,otherX-8,-24,18,clock/98+.8,style.arc);
      }
    }else{
      glow(c,tx,ty,9,style.primary,.62);
    }
  });
  ctx.restore();
}
