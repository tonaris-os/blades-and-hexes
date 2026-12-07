import { getHeroRole } from './map-hero-roles.js';
import { heroAtlas,heroHeadingOf } from './map-hero-art.js';
import { paintHeroLocomotion } from './map-hero-locomotion-rig.js';
import { HeroGait } from './map-class-gait.js';
import { offscreenSurface } from './map-render-viewport.js';

const looks={
  guard:['knight','#708273','#445b52','#d7bb7e'],
  merchant:['alchemist','#717f51','#384737','#d0bd86'],
  smith:['berserker','#99634c','#3d3833','#c29164'],
  healer:['mage','#655b91','#3a315c','#d6b78a'],
  warehouse:['priest','#a78a66','#45362e','#d9c098'],
  teleporter:['taoist','#4a7d85','#233949','#9bd9d5'],
  guide:['archer','#7b6c52','#464239','#c6aa72'],
  carter:['greatsword','#a08661','#3c5043','#caa46b'],
  researcher:['mage','#716890','#314148','#e3ca90'],
  auction:['alchemist','#ac9362','#4f3d4d','#edd794'],
  steward:['knight','#8e805b','#40584e','#f0cb8e'],
  'territory-guard':['knight','#887a60','#3e514b','#e0c17c'],
  blackmarket:['ninja','#465470','#222837','#85b6b0'],
  scout:['greatsword','#916458','#3f4a4c','#b6aa84'],
  'sanctuary-priest':['priest','#a78555','#4d455c','#f0cc87'],
};
const npcSprites=new Map(),markerSprites=new Map();
function paintNpcPose(ctx,kind,heading,x,y,scale){
  const [id,metal,cloth,trim]=looks[kind]??looks.guide,role=getHeroRole(id);
  const step=new HeroGait().advance(role,0,{heading,reduced:true});
  const grips=step.config.weaponPose;
  const left={...grips.left,type:kind==='guard'?'shield':null};
  const keep=['smith','healer','teleporter','guard','sanctuary-priest'].includes(kind);
  const right={...grips.right,type:keep?grips.right.type:null};
  const gait={...step,config:{...step.config,weaponPose:{left,right}}};
  const display=scale*.76,size=display*.93;
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='#1317156f';ctx.beginPath();ctx.ellipse(0,1,13*display,4*display,0,0,Math.PI*2);ctx.fill();
  ctx.scale(size,size);
  paintHeroLocomotion(ctx,role,gait,{source:heroAtlas(),appearance:{body:{metal,cloth,trim}}});
  ctx.restore();
}

export function paintTownNpc(ctx,npc,x,y,player,scale=1,now=0){
  if(npc.id==='territory-guard'){
    ctx.save();ctx.translate(x-20*scale,y-5*scale);ctx.scale(scale,scale);
    ctx.fillStyle='#534732';ctx.fillRect(-1,-47,3,47);
    ctx.fillStyle='#3c4941';ctx.fillRect(-14,-44,29,17);
    ctx.strokeStyle='#d1b27b';ctx.strokeRect(-14,-44,29,17);
    ctx.fillStyle='#ead6a7';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillText('領地',0,-33);
    ctx.restore();
  }
  const kind=npc.kind??npc.id, skin=Object.hasOwn(looks,kind)?kind:'guide';
  const aim=Math.hypot(player.x-npc.x,player.y-npc.y)<=4
    ?heroHeadingOf(player.x-npc.x,player.y-npc.y,npc.facing??16):npc.facing??16;
  const heading=Math.round(aim/8)*8%64;
  if(scale!==1){paintNpcPose(ctx,skin,heading,x,y,scale);return;}
  const key=skin+'/'+heading;
  let sprite=npcSprites.get(key);
  if(!sprite){
    sprite=offscreenSurface(128,132);
    const paint=sprite.getContext('2d');paint.scale(2,2);
    paintNpcPose(paint,skin,heading,32,58,1);
    npcSprites.set(key,sprite);
  }
  ctx.drawImage(sprite,x-32,y-58-(now?Math.sin(now/420)*.44:0),64,66);
}

function paintMarkerText(ctx,label,x,y){
  ctx.textAlign='center';
  ctx.font='600 11px "Microsoft JhengHei", sans-serif';
  ctx.lineWidth=3;
  ctx.strokeStyle='#101b17';ctx.fillStyle='#ede3c7';
  ctx.strokeText(label,x,y);ctx.fillText(label,x,y);
}

export function paintNpcMarker(ctx,npc,x,y,status,now){
  const token=status??npc.mark??{guard:'盾',merchant:'錢',smith:'⚒',healer:'✦',warehouse:'箱',teleporter:'門',guide:'路'}[npc.id];
  const float=now?Math.sin(now/410)*1.35:0;
  const label='['+npc.title+'] '+npc.name;
  ctx.save();
  let sprite=markerSprites.get(label);
  if(!sprite){
    ctx.font='600 11px "Microsoft JhengHei", sans-serif';
    const width=Math.ceil(ctx.measureText(label).width)+8;
    sprite=offscreenSurface(width*2,34);
    const paint=sprite.getContext('2d');paint.scale(2,2);paintMarkerText(paint,label,width/2,13);
    if(markerSprites.size>=96)markerSprites.delete(markerSprites.keys().next().value);
    markerSprites.set(label,sprite);
  }
  ctx.drawImage(sprite,x-sprite.width/4,y-71,sprite.width/2,17);
  ctx.textAlign='center';
  if(token){
    const top=y-82+float;
    ctx.beginPath();ctx.roundRect(x-9,top,18,18,5);
    ctx.fillStyle=status?'#584117':'#1d3a36';ctx.fill();
    ctx.strokeStyle=status?'#ffcc64':'#91cbc2';ctx.lineWidth=1;ctx.stroke();
    ctx.font='700 12px "Microsoft JhengHei", sans-serif';
    ctx.fillStyle=status?'#ffe59b':'#def8e7';
    ctx.fillText(token,x,top+13);
  }
  ctx.restore();
}

