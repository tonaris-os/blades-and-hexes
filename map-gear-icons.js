import { paintJesterCard,paintJesterWheel } from './map-jester-art.js';
import { paintWarAxe } from './map-gait-weapons.js';
import { gearTemplate,tierOf } from './map-equipment-system.js';

const iconSize=96,columns=6,rows=5;
const kinds=Object.freeze([
  'greatsword','katana','sword','hammer','kunai','bow',
  'peach','skull','flask','staff','scepter','shield',
  'mirror','bowl','crossbow','book','HEAVY-head','LIGHT-head',
  'ROBE-head','HEAVY-body','LIGHT-body','ROBE-body','HEAVY-feet','LIGHT-feet',
  'ROBE-feet','neck','ring','manual','scroll','pages',
]);
const cells=new Map(kinds.map((id,index)=>[id,index]));
const mainHand={jester:'cards',greatsword:'greatsword',samurai:'katana',knight:'sword',berserker:'emberAxe',ninja:'kunai',
  archer:'bow',taoist:'peach',hexer:'skull',alchemist:'flask',mage:'staff',priest:'scepter'};
const offHand={jester:'roulette',samurai:'wakizashi',knight:'shield',berserker:'frostAxe',ninja:'kunai',taoist:'mirror',hexer:'bowl',alchemist:'crossbow',priest:'book'};
const grades=['none','none','sepia(.27) saturate(1.22)','saturate(.78) hue-rotate(12deg) brightness(1.10)',
  'hue-rotate(28deg) saturate(1.18)','sepia(.45) saturate(1.36) brightness(1.11)','hue-rotate(47deg) saturate(1.27) brightness(1.22)'];
let atlas;

export async function loadGearIconArt(source='./item-relic-atlas.webp'){
  const image=new Image();
  image.src=source;
  await image.decode();
  if(image.naturalWidth!==columns*iconSize||image.naturalHeight!==rows*iconSize)
    throw new Error('Unexpected equipment icon atlas dimensions');
  atlas=image;
}

export function gearIconKey(gear){
  if(!gear)return null;
  if(gear.slot==='weapon')return mainHand[gear.role]??'sword';
  if(gear.slot==='offhand')return offHand[gear.role]??'shield';
  if(gear.slot==='neck')return 'neck';
  if(gear.slot.startsWith('ring'))return 'ring';
  return (gear.armorClass??'HEAVY')+'-'+gear.slot;
}

function paintJapaneseBlade(ctx,x,y,size,short,filter){
  const blade=short?'#ab66e5':'#fa576a';
  const tip=short?13:3;
  ctx.save();
  ctx.translate(x+size*.49,y+size*.49);
  ctx.scale(size/96,size/96);
  ctx.rotate(short?.60:.77);
  ctx.translate(-48,-48);
  ctx.filter=filter;
  ctx.lineJoin='round';
  const steel=ctx.createLinearGradient(39,0,57,0);
  steel.addColorStop(0,'#222231');
  steel.addColorStop(.48,short?'#42365e':'#563140');
  steel.addColorStop(.72,'#aa9dad');
  steel.addColorStop(1,'#eee2e7');
  ctx.beginPath();
  ctx.moveTo(42,61);
  ctx.quadraticCurveTo(39,31,47,tip+7);
  ctx.lineTo(56,tip);
  ctx.quadraticCurveTo(49,30,53,61);
  ctx.closePath();
  ctx.fillStyle=steel;ctx.fill();
  ctx.strokeStyle='#19151e';ctx.lineWidth=2.5;ctx.stroke();
  ctx.beginPath();ctx.moveTo(50,59);ctx.bezierCurveTo(46,44,52,37,49,31);
  ctx.quadraticCurveTo(50,19,55,tip+3);
  ctx.strokeStyle=blade;ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#2a202b';ctx.fillRect(43,62,9,short?16:27);
  for(let at=65;at<(short?77:88);at+=4){
    ctx.beginPath();ctx.moveTo(47.5,at-2);ctx.lineTo(51,at);ctx.lineTo(47.5,at+2);ctx.lineTo(44,at);ctx.closePath();
    ctx.fillStyle=short?'#a470ba':'#aa4e5c';ctx.fill();
  }
  ctx.fillStyle='#bd925b';ctx.fillRect(43,short?78:88,9,2);
  ctx.beginPath();ctx.ellipse(47.5,61,10.4,3.4,0,0,Math.PI*2);
  ctx.fillStyle='#322831';ctx.fill();ctx.strokeStyle='#d7ad69';ctx.lineWidth=1.6;ctx.stroke();
  ctx.restore();
  return true;
}

export function paintRelicIcon(ctx,name,x,y,size,filter='none'){
  if(name==='cards'||name==='roulette'){
    ctx.save();ctx.filter=filter;
    if(name==='roulette')paintJesterWheel(ctx,x+size*.5,y+size*.51,size/32,0,true,undefined,false);
    else for(let i=0;i<3;i++)paintJesterCard(ctx,x+size*(.36+i*.13),y+size*.49,size/23,(i-1)*.38,['club','heart','spade'][i]);
    ctx.restore();return true;
  }
  if(name==='katana'||name==='wakizashi')return paintJapaneseBlade(ctx,x,y,size,name==='wakizashi',filter);
  if(name==='emberAxe'||name==='frostAxe'){
    ctx.save();
    ctx.translate(x+size*.37,y+size*.65);
    ctx.scale(size/83,size/83);
    ctx.rotate(-.96);
    ctx.filter=filter;
    paintWarAxe(ctx,38,name==='frostAxe');
    ctx.restore();
    return true;
  }
  const index=cells.get(name);
  if(!atlas||index===undefined)return false;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.filter=filter;
  ctx.drawImage(atlas,(index%columns)*iconSize,Math.floor(index/columns)*iconSize,iconSize,iconSize,x,y,size,size);
  ctx.restore();
  return true;
}

export function paintGearIcon(ctx,id,x,y,size,stack){
  const gear=gearTemplate(id);
  const key=gearIconKey(gear);
  if(!key)return false;
  const tier=tierOf(stack??gear).tier;
  const filter=stack?.rarity==='mythic'?grades[6]:grades[tier];
  return paintRelicIcon(ctx,key,x,y,size,filter);
}

