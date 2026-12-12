import {paintSceneShadow} from './map-scene-sprites.js';
import {additive,energyTail,fillOval,glow,ground,path,TAU} from './map-vfx-drawing.js';

const cel=176,anchor=162;
const atlases={};
const clamp01=value=>Math.max(0,Math.min(1,value));

export async function loadBacklashArt(role,source){
  const image=new Image();
  image.src=source;
  await image.decode();
  if(image.naturalWidth!==cel*2||image.naturalHeight!==cel*2)throw Error('Invalid backlash form atlas');
  atlases[role]=image;
}

function tintOval(c,x,y,rx,ry,color,alpha){
  const opacity=c.globalAlpha;
  c.globalAlpha=opacity*alpha;
  fillOval(c,x,y,rx,ry,color);
  c.globalAlpha=opacity;
}

export function paintBacklashForm(c,form,x,y,now,{facing=8,moving=false,attack,lowPower=false,reduced=false,reflection=false}={}){
  const atlas=atlases[form.role];
  if(!atlas)return false;
  const ghost=form.role==='hexer', clock=reduced?0:now-form.starts;
  const hop=moving&&!reduced?Math.sin(Math.PI*(clock%470)/470):0;
  const lift=ghost?13+Math.sin(clock/190)*4+(moving?4:0):hop*13;
  const scale=ghost?.54:.57*form.scale;
  const strike=Boolean(attack&&now>=attack.release-115&&now<Math.min(attack.ends,attack.release+325));
  const rear=facing>34&&facing<62,mirror=facing>16&&facing<48;
  const sx=strike?cel:0,sy=rear?cel:0;
  const drift=Math.cos(facing*TAU/64)<0?-1:1;
  const emersion=.75+.25*clamp01(clock/240);
  if(!reflection){
    paintSceneShadow(c,x,y+1,ghost?42:62,.68,ghost?12:19);
    tintOval(c,x,y+1,ghost?19:27,ghost?6:8,form.accent,.25);
    if(!lowPower)additive(c,ctx=>glow(ctx,x,y-(ghost?35:58),ghost?46:40,ghost?form.color:form.accent,.21));
  }
  c.save();
  c.translate(x,y-lift);
  if(mirror)c.scale(-1,1);
  c.globalAlpha*=ghost?.86:emersion;
  if(ghost){
    const split=82;
    if(moving&&!lowPower&&!reflection&&!reduced){
      c.save();c.globalAlpha*=.24;
      c.drawImage(atlas,sx,sy,cel,cel,-cel*scale/2-(mirror?-1:1)*drift*12,-anchor*scale+3,cel*scale,cel*scale);
      c.restore();
    }
    c.drawImage(atlas,sx,sy+split,cel,cel-split,-cel*scale/2+Math.sin(clock/175)*3,(split-anchor)*scale,cel*scale,(cel-split)*scale);
    c.drawImage(atlas,sx,sy,cel,split,-cel*scale/2,-anchor*scale,cel*scale,split*scale);
  }else c.drawImage(atlas,sx,sy,cel,cel,-cel*scale/2,-anchor*scale,cel*scale,cel*scale);
  c.restore();
  if(reflection)return true;

  if(!lowPower&&!reduced){
    if(ghost){
      for(let i=0;i<7;i++){
        const t=(clock/720+i/7)%1;
        const strand=Math.sin(clock/172+i*2.39)*16;
        tintOval(c,x+strand-drift*t*(moving?39:11),y-lift-7+t*20,2.7*(1-t)+.5,1.9,
          i%3?form.color:form.accent,.47*(1-t));
      }
    }else{
      if(!rear){
        tintOval(c,x+11*drift,y-lift-91,3.3,5,form.accent,.23+.12*Math.sin(clock/85));
        path(c,[[x+11*drift,y-lift-95],[x+(15+Math.sin(clock/80)*2)*drift,y-lift-86]],'#d68cf1',1.1);
      }
      if(moving&&hop<.58){
        for(let i=0;i<5;i++){
          const a=i*TAU/5,spread=12+clock%470/35;
          tintOval(c,x+Math.cos(a)*spread,y+Math.sin(a)*spread*.39,3.6,1.8,form.accent,.27*(1-hop));
        }
      }
    }
  }
  return true;
}

export function paintBacklashAttack(c,e,project,now,lowPower=false){
  if(now<e.starts||now>=e.ends)return;
  const [ox,oy]=project(e.origin.x,e.origin.y),[tx,ty]=project(e.aim.x,e.aim.y);
  const ghost=e.role==='hexer',tint=ghost&&e.variant?e.accent:ghost?e.color:e.accent;
  const angle=Math.atan2(ty-oy,tx-ox);
  if(now<e.release){
    if(!lowPower)additive(c,ctx=>glow(ctx,ox+Math.cos(angle)*13,oy-(ghost?63:67),17,tint,.37));
    return;
  }
  if(e.projectile&&Number.isFinite(e.impactAt)&&now<e.impactAt){
    const progress=clamp01((now-e.release)/(e.impactAt-e.release));
    const x=ox+(tx-ox)*progress,y=oy+(ty-oy)*progress-(ghost?60:51)*(1-progress)-25*progress;
    if(!lowPower)additive(c,ctx=>glow(ctx,x,y,21,tint,.35));
    energyTail(c,x,y,angle,ghost?34:41,ghost?7:10,tint,progress);
    tintOval(c,x,y,ghost?5:8,4,tint,.94);
    tintOval(c,x+1,y-1,2.5,2.3,'#fff0de',.94);
  }
  if(!e.hit)return;
  const progress=clamp01((now-e.impactAt)/400);
  const fade=1-progress;
  if(!e.projectile){
    const reach=Math.min(74,Math.hypot(tx-ox,ty-oy));
    c.save();c.translate(ox,oy-24);c.rotate(angle);c.globalAlpha*=fade;
    for(let i=0;i<2;i++){
      const side=i?-1:1;
      c.beginPath();c.moveTo(7,side*24);
      c.quadraticCurveTo(reach*.48,side*31,reach+12,side*-5);
      c.quadraticCurveTo(reach*.57,side*16,7,side*24);c.fillStyle=i?'#d685fa':'#9a409d';c.fill();
    }
    c.restore();
  }
  if(!lowPower)additive(c,ctx=>glow(ctx,tx,ty-17,(ghost?25:21)+progress*28,tint,fade*.35));
  ground(c,tx,ty,ctx=>{
    ctx.save();ctx.globalAlpha*=fade*.67;
    ctx.strokeStyle=tint;ctx.lineWidth=3-2*progress;
    ctx.beginPath();ctx.arc(0,0,8+progress*(ghost?61:44),0,TAU);ctx.stroke();ctx.restore();
  });
  for(let i=0;i<(lowPower?4:11);i++){
    const a=i*2.40,reach=progress*(14+i*3);
    tintOval(c,tx+Math.cos(a)*reach,ty+Math.sin(a)*reach*.57-21-progress*13,
      ghost?3.5:2.8,1.9,i%3?tint:formColor(ghost),fade*.74);
  }
}

function formColor(ghost){return ghost?'#ffd4bf':'#e4b5ff';}
