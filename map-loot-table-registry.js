import { MonsterTierConfig } from './map-monster-tiers.js';
import { armorClasses,equipStatus,equipmentItems,forgeCores,legacyEquipment,lightWeaponTemplates,tierFor } from './map-equipment-system.js';
import { legacyContentBlocks,worldNumber } from './map-world-regions.js';
import { secretRarity,tomeDropRates,universalSecrets,universalTomes } from './map-universal-tomes.js';
import { manualList } from './map-skill-manuals.js';
import { booksByTier } from './map-skill-mastery.js';
import { trophyForMonster } from './map-collection-system.js';

const tables={
  normal:{coin:.65,coinFactor:[1,1],piles:1,material:[.04,.08],supplies:0,gear:[.012,.02],
    books:[.0008,.0015],scroll:[.001,.003],blessed:[0,0],dust:.025,protection:0,mythic:0,fragments:[0,0],quality:[8800,1170,30,0,0,0]},
  elite:{coin:1,coinFactor:[5,8],piles:1,material:[.18,.25],supplies:0,gear:[.08,.12],
    books:[.004,.008],scroll:[.008,.015],blessed:[0,0],dust:.13,protection:0,mythic:0,fragments:[0,0],quality:[3100,4800,2000,100,0,0]},
  small:{coin:1,coinFactor:[25,40],piles:5,material:[.30,.40],supplies:.18,gear:[.28,.35],
    books:[.03,.05],scroll:[.04,.07],blessed:[.015,.015],dust:.30,protection:.04,mythic:.08,fragments:[1,2],quality:[0,2450,5500,2000,50,0]},
  grand:{coin:1,coinFactor:[80,120],piles:7,material:[.45,.55],supplies:.24,gear:[.55,.55],
    books:[.08,.12],scroll:[.08,.12],blessed:[.08,.12],dust:.46,protection:.08,mythic:.22,fragments:[2,4],quality:[0,0,4700,3900,1300,100]},
  world:{coin:1,coinFactor:[250,400],piles:9,material:[.60,.70],supplies:.34,gear:[.85,.85],
    books:[.12,.18],scroll:[.12,.16],blessed:[.12,.18],dust:.60,protection:.14,mythic:.82,fragments:[4,8],quality:[0,0,1100,2500,5400,1000]},
};
const bookPools={
  normal:[...booksByTier.basic,...booksByTier.starter],elite:booksByTier.intermediate,
  small:booksByTier.advanced,grand:booksByTier.signature,world:booksByTier.signature,
};
const coreChance={small:.50,grand:.65,world:1};
export function forgeLootPool(regionId,tier,role,level=1){
  const map=worldNumber(regionId);
  tier=MonsterTierConfig[tier]?.loot??tier;
  const weaponTier=tierFor(level).tier;
  const maxTier={normal:3,elite:3,small:5,grand:6,world:6}[tier]??0;
  const equipment=['samurai','jester'].includes(role)&&weaponTier<=maxTier?
    lightWeaponTemplates(role,weaponTier).filter(item=>item.requiredLevel<=level).map(item=>item.id):[];
  if(map==null)return {materials:[],cores:[],equipment};
  const block=legacyContentBlocks[Math.floor((map-1)/50)];
  return {materials:block.id==='east'?[...block.resources,'basic_ore']:block.resources,equipment,
    cores:Object.entries(forgeCores).filter(([,core])=>core.map===map&&core.tier===tier)
      .map(([id])=>({id,rate:coreChance[tier]}))};
}
export const classBookDropPool=tier=>bookPools[tier]??bookPools.normal;

export const baseCoinFactors=[1.2,2.5];
export const lootTiers=Object.keys(tables);
const levelRate=(bounds,level)=>bounds[0]+(bounds[1]-bounds[0])*level;
const trophyRates={normal:[.006,.012],elite:[.03,.05],small:[.15,.15],grand:[.25,.25],world:[.35,.35]};
export function rollCollectionTrophy(mob,zone,tier,level,random=Math.random,bonus=1){
  const trophy=trophyForMonster(mob,zone);
  return trophy&&random()<Math.min(1,LootTableRegistry.chance(tier,level).trophy*bonus)?
    {id:trophy.id,rarity:trophy.rarity,level:1,quantity:1}:null;
}

export const LootTableRegistry={
  chance(tier,level){
    tier=MonsterTierConfig[tier]?.loot??tier;
    const row=tables[tier]??tables.normal;
    const ratio=(Math.max(1,Math.min(60,Number(level)||1))-1)/59;
    return {...row,trophy:levelRate(trophyRates[tier]??trophyRates.normal,ratio),tome:levelRate(tomeDropRates[tier]??tomeDropRates.normal,ratio),quality:row.quality.slice(),
      gear:levelRate(row.gear,ratio),material:levelRate(row.material,ratio),books:levelRate(row.books,ratio),
      scroll:levelRate(row.scroll,ratio),blessed:levelRate(row.blessed,ratio)};
  },
};

const generic=legacyEquipment.filter(item=>item.slot!=='weapon');
const weapons=legacyEquipment.filter(item=>item.slot==='weapon');
const equipmentRarity=['common','uncommon','rare','epic','legendary','mythic'];
const pick=(list,roll)=>list[Math.min(list.length-1,Math.floor(roll*list.length))];
const amount=(min,max,roll)=>min+Math.min(max-min,Math.floor(roll*(max-min+1)));
const stack=(id,quantity=1)=>({id,quantity,level:1,rarity:'common'});

export function rollForgingMaterials(regionId,tier,level,random,luck=1){
  tier=MonsterTierConfig[tier]?.loot??tier;
  const {materials,cores}=forgeLootPool(regionId,tier);
  if(!materials.length)return [];
  const chance=LootTableRegistry.chance(tier,level).material;
  const drops=[];
  if(random()<Math.min(1,chance*luck)){
    const id=pick(materials,random());
    const quantity={normal:1,elite:2,small:3,grand:4,world:5}[tier]??1;
    drops.push(stack(id,quantity+Math.floor((level-1)/20)));
  }
  for(const {id,rate} of cores){
    if(random()<Math.min(1,rate*luck))
      drops.push({...stack(id),rarity:tier==='world'?'legendary':'epic'});
  }
  return drops;
}

export function rollClassBook(tier,level,random,luck=1){
  tier=MonsterTierConfig[tier]?.loot??tier;
  if(random()>=Math.min(1,LootTableRegistry.chance(tier,level).books*luck))return null;
  const book=pick(classBookDropPool(tier),random());
  return {...stack(book.id),rarity:book.rarity};
}

const sharedPools=Object.fromEntries(['small','grand','world'].map(tier=>{
  const manuscripts=universalSecrets.filter(tome=>tome.dropTier===tier)
    .map(tome=>({...stack(tome.book),rarity:secretRarity[tier]}));
  const manuals=manualList.filter(item=>tier==='small'?item.amount<=2:tier==='grand'?item.amount===3||item.amount===4:item.amount===5)
    .map(item=>({...stack(item.id),rarity:item.rarity}));
  const volumes=universalTomes.map(tome=>tier==='small'?stack(tome.page):{...stack(tome.book),rarity:'rare'});
  if(tier==='grand')manuscripts.push(...['grand_heal_scroll','sanctuary_scroll'].map(id=>({...stack(id),rarity:'rare'})));
  return [tier,[volumes,manuscripts,manuals]];
}));
export function rollTomeDrop(tier,level,random,multiplier=1){
  tier=MonsterTierConfig[tier]?.loot??tier;
  if(!Object.hasOwn(sharedPools,tier))return null;
  const pool=sharedPools[tier],rate=LootTableRegistry.chance(tier,level).tome;
  if(random()>=Math.min(1,rate*multiplier))return null;
  const category=random();
  return {...pick(pool[category<.55?0:category<.90?1:2],random())};
}

export function rollEquipmentDrops(tier,level,role,worldOrder,random,luck=1,regionId,shardBonus=0){
  tier=MonsterTierConfig[tier]?.loot??tier;
  const row=LootTableRegistry.chance(tier,level), drops=[];
  const eligible=chance=>chance>0&&random()<Math.min(1,chance*luck);
  if(eligible(row.gear)){
    const classWeapon=equipmentItems['gear_weapon_'+role];
    const suitable=Object.hasOwn(armorClasses,role)?generic.filter(item=>equipStatus(item,{},role,Infinity)==='success'):generic;
    const classDrop=random()<.48;
    let item=classDrop?(classWeapon??pick(weapons,random())):pick(suitable,random());
    let roll=amount(0,9999,random());
    let rarity=equipmentRarity[row.quality.findIndex(weight=>(roll-=weight)<0)];
    if(classDrop&&['samurai','jester'].includes(role)){
      const {equipment}=forgeLootPool(regionId,tier,role,level);
      const eligibleWeapons=equipment.filter(id=>equipmentItems[id].rarity===rarity);
      if(eligibleWeapons.length){
        item=equipmentItems[pick(eligibleWeapons,random())];
        rarity=item.rarity;
      }else if(random()<.38)item=equipmentItems['gear_offhand_'+role];
    }
    drops.push({id:item.id,quantity:1,rarity,level,enchant:0});
  }
  if(eligible(row.scroll)){
    drops.push(stack(random()<.5?'enchant_weapon':'enchant_armor'));
  }
  if(eligible(row.blessed))drops.push(stack(random()<.5?'enchant_weapon_blessed':'enchant_armor_blessed'));
  if(Object.hasOwn(sharedPools,tier)&&eligible(row.scroll*.14))
    drops.push(stack(random()<.5?'enchant_weapon_cursed':'enchant_armor_cursed'));
  if(eligible(row.dust))drops.push(stack('enchant_dust',1+Math.floor(level/24)+(tier==='world'?3:tier==='grand'?2:tier==='small'?1:0)));
  if(eligible(row.protection))drops.push(stack('enchant_protection',tier==='world'?2:1));
  if((tier==='grand'||tier==='world')&&eligible(tier==='world'?.14:.06))drops.push(stack('enchant_ancient_ward'));
  if(eligible(row.mythic*(1+shardBonus)))drops.push(stack('mythic_shard',amount(...row.fragments,random())+(tier==='world'?Math.max(0,(worldOrder??1)-1)*2:0)));
  return drops;
}

