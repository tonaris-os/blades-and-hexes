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
const mainHand={greatsword:'greatsword',samurai:'katana',knight:'sword',berserker:'hammer',ninja:'kunai',
  archer:'bow',taoist:'peach',hexer:'skull',alchemist:'flask',mage:'staff',priest:'scepter'};
const offHand={knight:'shield',berserker:'hammer',ninja:'kunai',taoist:'mirror',hexer:'bowl',alchemist:'crossbow',priest:'book'};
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

export function paintRelicIcon(ctx,name,x,y,size,filter='none'){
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

