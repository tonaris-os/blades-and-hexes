import { getHeroRole } from './map-hero-roles.js';
import { heroHeadingOf,paintHero } from './map-hero-art.js';
import { paintSceneShadow,paintSceneSprite } from './map-scene-sprites.js';
import { offscreenSurface } from './map-render-viewport.js';

const looks={
  confessor:['priest','#b08350','#473448','#efc17b'],
  route_keeper:['taoist','#518275','#273c3c','#d8b875'],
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
  ship:['samurai','#456e74','#34454c','#d5b77f'],
  airship:['alchemist','#8d7056','#425f62','#e0b36a'],
  smuggler:['ninja','#745d63','#403044','#ce9a71'],
  'sanctuary-priest':['priest','#a78555','#4d455c','#f0cc87'],
};
const npcSprites=new Map(),markerSprites=new Map(),pendingNpcSprites=new Map();
let npcWarmupScheduled=false;
function paintNpcPose(ctx,kind,heading,x,y,scale){
  const [id,metal,cloth,trim]=looks[kind]??looks.guide,role=getHeroRole(id);
  paintHero(ctx,role,x,y,{facing:heading,scale:scale*.55,marker:false,shadow:false,reduced:true,appearance:{body:{metal,cloth,trim}}});
}

function bakeNpcSprite(key,skin,heading){
  const sprite=offscreenSurface(128,132);
  const paint=sprite.getContext('2d');paint.scale(2,2);
  paintNpcPose(paint,skin,heading,32,58,1);
  npcSprites.set(key,sprite);
  return sprite;
}

function warmNpcSprite(key,skin,heading,onReady){
  pendingNpcSprites.set(key,{skin,heading,onReady});
  if(npcWarmupScheduled)return;
  npcWarmupScheduled=true;
  const schedule=()=>globalThis.requestIdleCallback?requestIdleCallback(warm,{timeout:75}):setTimeout(warm,16);
  function warm(){
    const [id,next]=pendingNpcSprites.entries().next().value;
    pendingNpcSprites.delete(id);
    if(!npcSprites.has(id))bakeNpcSprite(id,next.skin,next.heading);
    next.onReady();
    if(pendingNpcSprites.size)schedule();
    else npcWarmupScheduled=false;
  }
  schedule();
}

export function paintTownNpc(ctx,npc,x,y,player,scale=1,now=0,onReady){
  if(npc.id==='quest_board'){
    paintSceneShadow(ctx,x,y,33*scale);
    paintSceneSprite(ctx,'signpost',x,y+3*scale,61*scale,66*scale);
    return;
  }
  if(npc.id==='territory-guard'){
    ctx.save();ctx.translate(x-20*scale,y-5*scale);ctx.scale(scale,scale);
    paintSceneSprite(ctx,'signpost',0,0,36,44);
    ctx.fillStyle='#ead6a7';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillText('領地',0,-45);
    ctx.restore();
  }
  const kind=npc.transport??npc.kind??npc.id, skin=Object.hasOwn(looks,kind)?kind:'guide';
  const aim=Math.hypot(player.x-npc.x,player.y-npc.y)<=4
    ?heroHeadingOf(player.x-npc.x,player.y-npc.y,npc.facing??16):npc.facing??16;
  const heading=Math.round(aim/8)*8%64;
  paintSceneShadow(ctx,x,y+1,29*scale,.80,10*scale);
  if(scale!==1){paintNpcPose(ctx,skin,heading,x,y,scale);return;}
  const key=skin+'/'+heading;
  const sprite=npcSprites.get(key);
  const bob=now?Math.sin(now/420)*.44:0;
  if(!sprite&&onReady){
    warmNpcSprite(key,skin,heading,onReady);
    paintHero(ctx,getHeroRole(looks[skin][0]),x,y-bob,{facing:heading,scale:.55,marker:false,shadow:false,reduced:true});
    return;
  }
  ctx.drawImage(sprite??bakeNpcSprite(key,skin,heading),x-32,y-58-bob,64,66);
}

const markers={guard:'盾',merchant:'錢',smith:'⚒',healer:'✦',warehouse:'箱',teleporter:'門',guide:'路'};
const markerFont=size=>'700 '+size+'px "Microsoft JhengHei", sans-serif';
const offsets=[0,-14,13,-27,25];
const touches=(a,b)=>a.left<b.right+3&&a.right+3>b.left&&a.top<b.bottom+2&&a.bottom+2>b.top;

export function npcMarkerPlacements(nodes,{player,width,height,compact=false,measure,avoid=[]}){
  const visible=nodes.filter(({npc,sx,sy})=>!npc.job&&sx>=0&&sx<=width&&sy>=0&&sy-68<height)
    .map(node=>({...node,distance:Math.hypot(node.npc.x-player.x,node.npc.y-player.y)}))
    .sort((a,b)=>a.distance-b.distance);
  const placements=[],occupied=[...avoid];
  function place(node,text,size,accent){
    const labelWidth=measure(text,size),labelHeight=Math.ceil(size)+5;
    const x=Math.max(labelWidth/2+2,Math.min(width-labelWidth/2-2,node.sx));
    const base=node.sy-(node.npc.id==='quest_board'?76:65);
    for(const offset of offsets){
      const y=base+offset;
      const box={left:x-labelWidth/2,right:x+labelWidth/2,top:y,bottom:y+labelHeight};
      if(box.left<0||box.right>width||box.top<0||box.bottom>height||occupied.some(other=>touches(box,other)))continue;
      occupied.push(box);placements.push({text,size,accent,x,y,box});return true;
    }
    return false;
  }
  function mark(node){
    const {npc,status}=node;
    const text=status??npc.mark??markers[npc.id]??'✦';
    place(node,text,compact?8.5:10,true);
  }
  // Consider readable names before using the remaining space for small service icons.
  const icons=[];
  for(const node of visible){
    if(compact&&node.distance>10){icons.push(node);continue;}
    const {npc,status}=node;
    const label=(status?status+' ': '')+(compact&&npc.headLabel||'['+npc.title+'] '+npc.name);
    if(!place(node,label,compact?9.5:11,Boolean(status)))icons.push(node);
  }
  for(const node of icons)mark(node);
  return placements;
}

export function paintNpcMarkers(ctx,nodes,options){
  function spriteFor(text,size,accent){
    const key=size+'/'+accent+'/'+text;
    let sprite=markerSprites.get(key);
    if(!sprite){
      ctx.font=markerFont(size);
      const width=Math.ceil(ctx.measureText(text).width)+5;
      sprite=offscreenSurface(width*2,(Math.ceil(size)+5)*2);
      const paint=sprite.getContext('2d');
      paint.scale(2,2);paint.textAlign='center';paint.textBaseline='top';paint.font=ctx.font;
      paint.lineJoin='round';paint.lineWidth=2.35;
      paint.strokeStyle='#15110ded';paint.fillStyle=accent?'#ffe0a0':'#f7ead4';
      paint.strokeText(text,width/2,2);paint.fillText(text,width/2,2);
      if(markerSprites.size>=128)markerSprites.delete(markerSprites.keys().next().value);
      markerSprites.set(key,sprite);
    }
    return sprite;
  }
  ctx.save();
  const placements=npcMarkerPlacements(nodes,{...options,measure(text,size){
    ctx.font=markerFont(size);return Math.ceil(ctx.measureText(text).width)+5;
  }});
  for(const {text,size,accent,x,y} of placements){
    const sprite=spriteFor(text,size,accent);
    ctx.drawImage(sprite,x-sprite.width/4,y,sprite.width/2,sprite.height/2);
  }
  ctx.restore();
}
