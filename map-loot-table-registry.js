import { MonsterTierConfig } from './map-monster-tiers.js';
import { armorClasses,equipStatus,equipmentItems } from './map-equipment-system.js';
import { tomeDropRates,universalTomes } from './map-universal-tomes.js';

const tables={
  normal:{gear:.115,scroll:.072,dust:.18,protection:0,mythic:0,fragments:[0,0],quality:[8070,1580,335,14,1,0]},
  elite:{gear:.41,scroll:.32,dust:.61,protection:.022,mythic:.03,fragments:[1,1],quality:[3900,3650,2000,425,25,0]},
  small:{gear:.78,scroll:.63,dust:1,protection:.13,mythic:.29,fragments:[1,2],quality:[1850,3200,3450,1350,150,0]},
  grand:{gear:1,scroll:.90,dust:1,protection:.28,mythic:.72,fragments:[2,4],quality:[330,1900,4300,3020,450,0]},
  world:{gear:1,scroll:1,dust:1,protection:.66,mythic:1,fragments:[6,11],quality:[0,500,2500,4930,2000,70]},
};

export const LootTableRegistry={
  chance(tier,level){
    tier=MonsterTierConfig[tier]?.loot??tier;
    const row=tables[tier]??tables.normal;
    const extra=(level-1)/59;
    const quality=row.quality.slice();
    const shift=Math.round(Math.min(quality[0],350*extra));
    quality[0]-=shift;quality[2]+=shift;
    return {...row,tome:tomeDropRates[tier]??tomeDropRates.normal,quality,gear:Math.min(1,row.gear+extra*.14),scroll:Math.min(1,row.scroll+extra*.09)};
  },
};

const generic=Object.values(equipmentItems).filter(item=>item.slot!=='weapon');
const weapons=Object.values(equipmentItems).filter(item=>item.slot==='weapon');
const equipmentRarity=['common','uncommon','rare','epic','legendary','mythic'];
const pick=(list,roll)=>list[Math.min(list.length-1,Math.floor(roll*list.length))];
const amount=(min,max,roll)=>min+Math.min(max-min,Math.floor(roll*(max-min+1)));
const stack=(id,quantity=1)=>({id,quantity,level:1,rarity:'common'});

export function rollTomeDrop(tier,level,random,luck=1){
  if(random()>=Math.min(1,LootTableRegistry.chance(tier,level).tome*luck))return null;
  const book=pick(universalTomes,random()).book;
  return {...stack(book),rarity:'rare'};
}

export function rollEquipmentDrops(tier,level,role,worldOrder,random,luck){
  tier=MonsterTierConfig[tier]?.loot??tier;
  const row=LootTableRegistry.chance(tier,level), drops=[];
  const eligible=chance=>chance>0&&random()<Math.min(1,chance*luck);
  if(eligible(row.gear)){
    const classWeapon=equipmentItems['gear_weapon_'+role];
    const suitable=Object.hasOwn(armorClasses,role)?generic.filter(item=>equipStatus(item,{},role,Infinity)==='success'):generic;
    const item=random()<.48?(classWeapon??pick(weapons,random())):pick(suitable,random());
    let roll=amount(0,9999,random());
    const rarity=equipmentRarity[row.quality.findIndex(weight=>(roll-=weight)<0)];
    drops.push({id:item.id,quantity:1,rarity,level,enchant:0});
  }
  if(eligible(row.scroll)){
    const roll=random();
    const blessing={normal:.015,elite:.07,small:.14,grand:.24,world:.43}[tier]??0;
    const weapon=random()<.5;
    const scroll=roll<blessing?'enchant_'+(weapon?'weapon':'armor')+'_blessed':roll<blessing+.08?'enchant_'+(weapon?'weapon':'armor')+'_cursed':'enchant_'+(weapon?'weapon':'armor');
    drops.push(stack(scroll,
      tier==='world'?2:1));
  }
  if(eligible(row.dust))drops.push(stack('enchant_dust',1+Math.floor(level/24)+(tier==='world'?3:tier==='grand'?2:tier==='small'?1:0)));
  if(eligible(row.protection))drops.push(stack('enchant_protection',tier==='world'?2:1));
  if((tier==='grand'||tier==='world')&&eligible(tier==='world'?.14:.06))drops.push(stack('enchant_ancient_ward'));
  if(eligible(row.mythic))drops.push(stack('mythic_shard',amount(...row.fragments,random())+(tier==='world'?Math.max(0,(worldOrder??1)-1)*2:0)));
  return drops;
}

