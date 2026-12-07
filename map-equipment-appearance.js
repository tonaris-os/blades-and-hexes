import { armorClasses,gearTemplate,mythicPolymorph,tierOf,vocationArmorStyles } from './map-equipment-system.js';
import { enchantGlow } from './map-equipment-rules.js';

const weaponLights={
  epic:{color:'#bd8af4',highlight:'#f4d6ff',gain:.33,tier:1},
  legendary:{color:'#f3af52',highlight:'#ffecbe',gain:.53,tier:2},
  mythic:{color:'#8cdfd4',highlight:'#ffdd9d',gain:.38,tier:3},
};
function appearance(stack,role){
  if(!stack||stack.durability===0)return null;
  const tier=tierOf(stack);
  const item=gearTemplate(stack.id);
  const style=role??item?.role;
  const vocation=tier.tier>=3&&item?.armorClass===armorClasses[style]&&vocationArmorStyles[style]?style:null;
  return {glow:enchantGlow(stack.enchant)??weaponLights[stack.rarity]??null,tier:tier.tier,
    route:item?.route,vocation,armorClass:item?.armorClass};
}
export function equipmentAppearance(gear={},role){
  const main=appearance(gear.weapon,role),offhand=appearance(gear.offhand,role);
  const polymorph=mythicPolymorph(gear,role);
  const shimmer=Object.values(gear).some(stack=>stack?.rarity==='mythic'&&stack.durability!==0);
  if(main&&polymorph){
    main.glow=polymorph.route==='pve'?{color:'#ffbf50',highlight:'#fff4c3',gain:.82,tier:3}:
      {color:'#f259a6',highlight:'#e0baff',gain:.82,tier:3};
  }
  return {main,offhand,body:appearance(gear.body,role),head:appearance(gear.head,role),feet:appearance(gear.feet,role),shimmer,polymorph};
}

