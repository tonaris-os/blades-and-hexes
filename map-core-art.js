import { additive,glow,path,TAU } from './map-vfx-drawing.js';
import { paintSceneShadow,paintSceneSprite } from './map-scene-sprites.js';
import { paintVillageSprite } from './map-village-art-assets.js';

const stroke=(c,points,color,width)=>path(c,points,color,width);
const assets={
  'core-bamboo':['bamboo',82,81,36,30],
  'core-torii':['torii',101,81,50,52],
  'core-megalith':['megalith',59,69,34,30],
  'core-pyramid':['pyramid',124,96,55,75],
  'core-pantheon-altar':['pantheon-altar',80,73,37,51],
  'core-shrine':['shrine',122,94,56,68],
  'core-chain':['chain',68,78,47,42],
  'core-crystal':['crystal',48,47,0,35],
  'core-lantern':['lantern',35,40,0,17],
  'core-research-lab':['research-lab',125,100,52,74],
  'core-forge':['forge',42,32,0,30],
  'core-torch':['torch',35,42,0,18],
  'core-wreck':['wreck',85,70,35,56],
  'core-boat':['boat',77,66,0,0],
  'core-colonnade':['colonnade',75,75,39,49],
  'core-obelisk':['obelisk',53,84,51,24],
  column:['colonnade',56,65,38,37],
  grave:['megalith',31,36,0,18],
};
for(const [style,name] of [
  ['cathedral','cathedral'],['shrine','east-shrine'],['abbey','abbey'],['sun-temple','sun-temple'],
  ['anubis','anubis'],['outcast','outcast'],['black-altar','black-altar'],
])assets['core-sanctuary-'+style]=[name,124,99,58,75];

export function corePropSize(prop){
  const sizes=assets[prop];
  if(!sizes?.[3])return undefined;
  const [,width,height,cut]=sizes;
  return {width,height,cut};
}

export function paintCoreProp(c,prop,x,y,seed,time,wind=true){
  if(prop==='core-wisp')return true;
  if(prop==='shrub'){
    paintSceneShadow(c,x,y,25,.47);
    return paintVillageSprite(c,'berries',x,y,36,{flip:Boolean(seed&1),shade:'saturate(.68)'});
  }
  const frame=assets[prop];
  if(!frame)return false;
  const [name,width,height,,shadowWidth]=frame;
  if(shadowWidth)paintSceneShadow(c,x,y-3,shadowWidth);
  const foliage=name==='bamboo';
  const drift=foliage&&wind?Math.sin(time*.0016+seed*.013)*1.4:0;
  paintSceneSprite(c,name,x+drift,y+3,width,height,{flip:foliage&&Boolean(seed&1)});
  return true;
}

export const paintCachedCoreProp=paintCoreProp;

export function paintFieldRune(c,x,y,kind,time){
  const color=kind==='abyss'?'#cb7bff':kind==='crypt'?'#9dfaac':'#81deff';
  const radius=kind==='abyss'?81:kind==='crypt'?23:34;
  c.save();c.translate(x,y);c.scale(1,.5);
  additive(c,ctx=>{
    const drawRing=(r,width)=>{ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
    ctx.globalAlpha*=.54;
    drawRing(radius,2.3);drawRing(radius*.76,1);
    const points=Array.from({length:7},(_,i)=>{
      const a=time/2900+i*TAU/6;return [Math.cos(a)*radius*.72,Math.sin(a)*radius*.72];
    });
    stroke(ctx,points,color,1.7);
    glow(ctx,0,0,radius,color,.32);
    for(let i=0;i<13;i++){
      const a=i*TAU/13+time/2100;
      ctx.fillStyle=color;ctx.fillRect(Math.cos(a)*radius*.92-1,Math.sin(a)*radius*.92-1,2,2);
    }
  });
  c.restore();
}

export function paintReturnLight(c,x,y,fraction,time){
  additive(c,ctx=>{
    const fade=.4+fraction*.5;
    const column=ctx.createLinearGradient(x-23,y,x+23,y);
    column.addColorStop(0,'#50b5ff00');column.addColorStop(.5,'#96e2ffbc');column.addColorStop(1,'#50b5ff00');
    ctx.fillStyle=column;ctx.globalAlpha*=fade;
    ctx.fillRect(x-23,y-148,46,145);
    glow(ctx,x,y-67,28,'#82ddff',.35);
    for(let i=0;i<9;i++){
      const offset=((time*.056+i*17)%135);
      glow(ctx,x+Math.sin(i*5.7)*18,y-offset,3,'#daeeff',.7);
    }
  });
  paintFieldRune(c,x,y,'harbor',time);
}


export function paintCoreSurface(c,x,y,terrain,time,seed){
  c.save();c.translate(x,y);
  c.beginPath();c.moveTo(-24,0);c.lineTo(0,-12);c.lineTo(24,0);c.lineTo(0,12);c.closePath();c.clip();
  additive(c,ctx=>{
    const phase=(time*.010+seed%37)%48, offset=phase-24;
    if(terrain==='lava'){
      ctx.globalAlpha=.55+.16*Math.sin(time/260+seed);
      stroke(ctx,[[offset-21,4],[offset-9,0],[offset,-2],[offset+13,-5]],'#f97830',2.1);
      glow(ctx,offset-2,-2,10,'#ff7031',.40);
    }else{
      const y=-3+Math.sin(time/720+seed)*4;
      glow(ctx,offset,y,21,'#7eac9e',.22);
      stroke(ctx,[[offset-12,y],[offset,y-1],[offset+13,y]],'#b9cfc128',.65);
    }
  });
  c.restore();
}
