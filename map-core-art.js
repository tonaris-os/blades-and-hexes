import { additive,glow,path,TAU } from './map-vfx-drawing.js';
import { paintSceneShadow,paintSceneSprite } from './map-scene-sprites.js';
import { offscreenSurface } from './map-render-viewport.js';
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

let fountain;
function paintHarborFountain(c,x,y,time){
  if(!fountain){
    fountain=offscreenSurface(148,132);
    const b=fountain.getContext('2d');b.scale(2,2);b.translate(37,39);
    for(const [offset,radius,fill] of [[7,32,'#445452'],[2,33,'#8b8e78'],[-2,31,'#b3a988'],[-4,27,'#275866']]){
      b.beginPath();b.ellipse(0,offset,radius,radius*.48,0,0,TAU);
      b.fillStyle=fill;b.fill();b.lineWidth=1.25;b.strokeStyle='#343d39';b.stroke();
    }
    for(let i=0;i<16;i++){
      const a=i*TAU/16,dx=Math.cos(a),dy=Math.sin(a);
      path(b,[[dx*28,-4+dy*13],[dx*32,1+dy*15]],'#5c5b4d',1);
    }
    const stone=b.createLinearGradient(-5,0,5,0);
    stone.addColorStop(0,'#91866d');stone.addColorStop(1,'#484b41');
    path(b,[[-7,-6],[-3,-27],[3,-27],[7,-6]],'#4a5244',1,stone);
    b.beginPath();b.ellipse(0,-26,9.4,4.8,0,0,TAU);
    b.fillStyle='#b8ab85';b.fill();b.strokeStyle='#4c5048';b.stroke();
  }
  c.drawImage(fountain,x-37,y-39,74,66);
  c.save();c.translate(x,y);
  c.strokeStyle='#a4e1dacc';c.lineWidth=1;
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(side*2,-28);
    c.quadraticCurveTo(side*14,-36,side*19,-11+Math.sin(time/145+side)*1.6);c.stroke();
  }
  c.globalAlpha=.52;
  for(let i=0;i<2;i++){
    const spread=time?1+(time/270+i*8)%16:6+i*8;
    c.beginPath();c.ellipse(0,-4,spread,spread*.39,0,0,TAU);c.stroke();
  }
  c.restore();
}

function paintHarborRack(c,x,y){
  c.save();c.translate(x,y);
  paintSceneShadow(c,0,0,43,.58);
  for(const sx of [-18,18]){
    path(c,[[sx,-3],[sx,-25]],'#4a3022',4.5);
    path(c,[[sx-1,-5],[sx-1,-24]],'#b68b55',1.4);
  }
  path(c,[[-19,-22],[19,-28]],'#653f28',4);
  path(c,[[-19,-23],[19,-29]],'#c89e6f',1.3);
  for(const offset of [-12,-3,6,14]){
    const tip=-27-offset*.12;
    path(c,[[offset,tip-8],[offset+2,tip],[offset+1,-8]],'#39494a',1,'#9facab');
    path(c,[[offset-3,-9],[offset+4,-10]],'#b19359',1.8);
    path(c,[[offset+1,-9],[offset-1,-4]],'#614531',2);
  }
  c.restore();
}

export function paintCoreProp(c,prop,x,y,seed,time,wind=true){
  if(prop==='core-harbor-fountain'){paintHarborFountain(c,x,y,time);return true;}
  if(prop==='core-harbor-rack'){paintHarborRack(c,x,y);return true;}
  if(prop==='core-harbor-cauldron'){
    paintSceneShadow(c,x,y,36);
    paintVillageSprite(c,'brazier',x,y,49,{shade:'hue-rotate(65deg)'});
    additive(c,ctx=>glow(ctx,x,y-18,12,'#a4eeb0',.31));
    return true;
  }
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
  paintSceneSprite(c,name,x+drift,y+3,width,height,{flip:foliage&&Boolean(seed&1),sunlit:Boolean(shadowWidth&&name!=='forge')});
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

export function paintSecretRiftGround(c,x,y,time,lowPower){
  const angle=lowPower?0:time/8200;
  c.save();c.translate(x,y);c.scale(1,.5);
  for(const [radius,alpha] of [[47,.08],[95,.24],[118,.15]]){
    c.beginPath();c.arc(0,0,radius,0,Math.PI*2);
    c.strokeStyle='#fadb88';c.globalAlpha=alpha;c.lineWidth=2;c.stroke();
  }
  c.rotate(angle);c.globalAlpha=.34;c.lineWidth=2;c.strokeStyle='#ffc767';
  for(let i=0;i<12;i++){
    c.rotate(Math.PI/6);
    c.beginPath();c.moveTo(95,-8);c.lineTo(108,0);c.lineTo(95,8);c.stroke();
  }
  c.restore();
}
