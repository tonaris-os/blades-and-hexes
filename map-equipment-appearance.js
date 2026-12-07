import { gearTemplate,tierOf } from './map-equipment-system.js';
import { enchantGlow } from './map-equipment-rules.js';

const grades={
  uncommon:['#a2d0a6',null],rare:['#83bee9',null],
  epic:['#b998db',{color:'#bd8af4',highlight:'#f4d6ff',gain:.33,tier:1}],
  legendary:['#f5c58e',{color:'#f3af52',highlight:'#ffecbe',gain:.53,tier:2}],
  mythic:['#fde8a3',{color:'#8cdfd4',highlight:'#ffdd9d',gain:.69,tier:3}],
};
function appearance(stack){
  if(!stack)return null;
  const tier=tierOf(stack), grade=grades[stack.rarity], enchant=enchantGlow(stack.enchant);
  const trim=enchant?.highlight??grade?.[0]??tier.trim;
  return {metal:tier.metal,cloth:tier.cloth,trim,glow:enchant??grade?.[1]??null,tier:tier.tier};
}
export function equipmentAppearance(gear={}){
  const main=appearance(gear.weapon),offhand=appearance(gear.offhand);
  if(offhand){
    const role=gearTemplate(gear.offhand.id)?.role;
    offhand.kind=role==='knight'?'shield':role==='taoist'?'mirror':role==='alchemist'?'crossbow':undefined;
  }
  return {main,offhand,body:appearance(gear.body),head:appearance(gear.head),feet:appearance(gear.feet)};
}

