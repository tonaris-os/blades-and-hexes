import { armorClasses,gearTemplate,mythicPolymorph,tierOf,vocationArmorStyles } from './map-equipment-system.js';
import { enchantGlow } from './map-equipment-rules.js';

const weaponLights={
  epic:{color:'#bd8af4',highlight:'#f4d6ff',gain:.33,tier:1},
  legendary:{color:'#f3af52',highlight:'#ffecbe',gain:.53,tier:2},
  mythic:{color:'#8cdfd4',highlight:'#ffdd9d',gain:.38,tier:3},
};
const classLights={
  greatsword:['赤金烈陽','solar','#ffac42','#ff6331','#fff3bc'],
  samurai:['二天妖焰','sakura','#ff3b5c','#9d4edd','#ffb6ba'],
  knight:['聖白金十字','cross','#ffe29a','#bfe1ff','#fff9de'],
  jester:['詭術輪盤','arcane','#ef73ab','#9d6cfd','#ffe197'],
  berserker:['赤燼寒牙','thunder','#ff8853','#86d8ff','#ffedb1'],
  ninja:['幽冥青紫','phantom','#8d79ff','#36d8ce','#d7caff'],
  archer:['蒼翠風神','wind','#62f0a5','#2dce90','#d6ffb4'],
  taoist:['太極金紫','talisman','#c182ff','#f8c165','#fff1a1'],
  hexer:['深淵蠱火','hex','#a7ef60','#9f53db','#d8ffb0'],
  alchemist:['賢者流金','alchemy','#41e5bb','#eabc5a','#d9fff1'],
  mage:['奧術星藍','astral','#69aeff','#7477ff','#bcf5ff'],
  priest:['熾天使光羽','feather','#fff6dc','#f4c978','#fffdf0'],
};
const rgb=hex=>[1,3,5].map(at=>parseInt(hex.slice(at,at+2),16));
const hex=rgb=>'#'+rgb.map(value=>Math.round(value).toString(16).padStart(2,'0')).join('');
const blend=(a,b,ratio)=>a.map((value,index)=>Math.round(value+(b[index]-value)*ratio));
const mythicLights=Object.fromEntries(Object.entries(classLights).map(([role,[name,mark,primary,accent,core]])=>{
  const color=rgb(primary),secondary=rgb(accent),highlight=rgb(core);
  return [role,Object.fromEntries(['pve','pvp'].map(route=>{
    const dark=route==='pvp';
    const edge=blend(color,highlight,dark?.24:.62);
    const halo=dark?blend(color,[66,22,103],.36):blend(color,secondary,.20);
    return [route,Object.freeze({name,mark,route,dark,primary,accent,core,edge,halo,
      bloom:hex(halo),arc:dark?'#b050e9':accent})];
  }))];
}));

export function mythicLightStyle(role,route){
  return mythicLights[role?.id??role]?.[route]??null;
}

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
  if(role==='samurai'&&main&&main.tier<6){
    const {glow}=main;
    if(glow)main.blade={metal:'#653968',trim:glow.highlight};
    else if(main.tier>1)main.blade={metal:'#52304d',trim:'#fb7690'};
  }
  const polymorph=mythicPolymorph(gear,role);
  const samurai=role==='samurai'||!role&&gearTemplate(gear.weapon?.id)?.role==='samurai';
  const dualBlades=Boolean(samurai&&polymorph&&offhand&&gear.offhand.rarity==='mythic'&&
    gearTemplate(gear.offhand.id)?.setId===polymorph.setId);
  if(samurai){
    if(main)main.blade={metal:main.tier>=4?'#862e48':'#70243d',trim:'#ff3b5c',light:main.glow?.highlight??'#ffb2b2'};
    if(offhand)offhand.blade={metal:offhand.tier>=4?'#61368b':'#523475',trim:'#9d4edd',light:offhand.glow?.highlight??'#e0b2ff'};
  }
  return {main,offhand,dualBlades,body:appearance(gear.body,role),head:appearance(gear.head,role),feet:appearance(gear.feet,role),polymorph,
    mythicLight:mythicLightStyle(role,polymorph?.route)};
}

