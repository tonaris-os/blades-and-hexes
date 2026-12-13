import { addCivilizationReputation,civilizationForgeQuote,civilizationKillReputation,civilizationStanding,cleanCivilizationReputation } from './map-civilizations.js';
import { cleanGuild,creditGuildPoints,guildDay,guildEffects,guildExchange,guildKillPoints,guildOrders,guildPromotion,guildRankAtLeast,recordGuildKill } from './map-adventurer-guild.js';
import { cleanRegionalClaims,regionalDay } from './map-region-events.js';
import { advanceHandover,claimHandover,cleanHandoverEvents,handoverPowerTier,handoverTitles,handoverView,legendaryChoiceBox } from './map-handover-events.js';
import { researchHourglass,ResearchQueueManager } from './map-research.js';
import { baseBagSlots,maxBagSlots,baseWarehouseSlots,maxWarehouseSlots,cleanCapacity,storageExpansion } from './map-storage-capacity.js';
import { MonsterTier,MonsterTierConfig,monsterTier,tierConfig } from './map-monster-tiers.js';
import { currencyId, consumablePool, familyMaterial, isBossManuscript,lootItems, materialRarityWeights, rarityInfo,rareDropStyle,lootDropCue,occupiedLootSlots,roomForLoot,canBulkDepositMaterial } from './map-loot-catalog.js';

import { LootTableRegistry,baseCoinFactors,classBookDropPool,forgeLootPool,rollClassBook,rollEquipmentDrops,
  rollForgingMaterials,rollTomeDrop,rollCollectionTrophy } from './map-loot-table-registry.js';
export { LootTableRegistry };
import { enchantGlow,repairCost } from './map-equipment-rules.js';
import { EquipmentGenerator,equipmentBlueprint,equipmentSet,equipmentItems,equipmentBonus,equipStatus,EquipmentRarity,
  equipmentTiers,legacyEquipment,normalizeEquipmentStack,normalizeLegacyArmor,validEquipped } from './map-equipment-system.js';
import { awakenGear,bagWeight,bulkGear,changeEquipmentPreset,cleanEquipmentPresets,encumbrance,equipGear,equippedIds,exchangeMaterials,inheritGear,itemWeight,marketDraft,monsterIngredient,registerLootWeights,spendItems,grantItem,scatterDrop,strengthen,salvagePowder } from './map-economy.js';
import { autoReturnLoadRatio,potionFamily } from './map-auto-combat.js';
import { getHeroRole } from './map-hero-roles.js';
import { rollVariant } from './map-loot-variants.js';
import { manualItems } from './map-skill-manuals.js';
import { currentSkillItem } from './map-skill-ids.js';
import { bookForSkill,cleanTraining,duplicateBookPractice,knowsSkill,masteryState } from './map-skill-mastery.js';
import { shopMaxQuantity } from './map-shop.js';
import { shopBuyback } from './map-shop-buyback.js';
import { statResetRules } from './map-hero-progression.js';
import { bookmarkKey, bookmarkLimit, bookmarkName, cleanBookmarks, isBookmarkPoint } from './map-bookmarks.js';

import { cleanTomeLibrary,getTome,tomeSlotsFor,tomeUpgradeCosts } from './map-universal-tomes.js';
import { mergeRetiredBookPowder,retiredBookReplacement } from './map-retired-books.js';

import { collectionBenefits,monsterTrophies,trophyForMonster } from './map-collection-system.js';
import { cleanStations,stationId } from './map-carriage-stations.js';
import { cleanNpcProgress,harborQuest,isEquipmentSmith,marketOffers,fieldEventSchedule,harborSkillBookPrice } from './map-npc-system.js';
import { cleanTradeMarket,receiveTradeItem,soulbound } from './map-player-trade.js';
import { cleanHardRules, cleanAlignment, deathConsequence, incrementAchievement, monsterAlignment,
  offlineRewards, pantheonPrayer, penitence, replenishVitality, vitalityBonus, vitalityCap } from './map-dev08.js';
import { canonicalWorldRegionId,pvpLootBonus,legacyWorldBlockId,legacyContentBlocks,worldBlockId,worldBossMapId } from './map-world-regions.js';
import { cleanTrialTower,trialDate,trialFloors,trialReward,trialSweepReward } from './map-trial-tower.js';
import { cleanNemesis,nemesisCandidate,nemesisDust } from './map-monster-nemesis.js';
import { cleanHuntZones,cleanZoneKills,huntBlockBonus,huntZoneBonus,treasureRewards,validHuntZone,wildHuntZone } from './map-wilderness-hunt.js';
import { expeditionReward } from './map-expedition.js';
import { hasteStages } from './map-hero-movement.js';
import { academyCost,academyDrop,passiveResearchLevel } from './map-academy.js';
import { academyOnly,academyGate,academyAdvanced } from './map-hero-skills.js';
import { advanceQuestEvent,cleanQuestState,completedCampaignQuest,questCommand,questRows,questTitles } from './map-quest-system.js';

export const lootRankNames=Object.fromEntries(Object.values(MonsterTierConfig).map(row=>[row.loot,row.label]));
export const lootRarities = Object.keys(rarityInfo);
export const warehouseWithdrawalFee = 30;
const amounts = {
  normal: { material: [1, 1], consumable: [1, 1] },
  elite: { material: [1, 2], consumable: [1, 1] },
  small: { material: [2, 3], consumable: [1, 2] },
  grand: { material: [3, 5], consumable: [2, 3] },
  world: { material: [5, 8], consumable: [3, 5] },
};
const otherMaterial = {
  wisp: 'wisp_essence', beast: 'beast_fang', crawler: 'crawler_shard',
  sentinel: 'sentinel_core', drake: 'drake_core',
};
const maxCoinBalance = Number.MAX_SAFE_INTEGER;
const bagKey = 'xuanchao-adventure-loot-v1';
const disappearMs = 60_000;
export const lootLandingMs=600;
const pickupRange = 12;
const isPotion=id=>Boolean(lootItems[id]?.effect)&&id!=='ward_scroll';
registerLootWeights(lootItems);
const defaultFilters={coins:true,materials:true,supplies:true,gear:true,offClassBooks:true,minRarity:'common'};
const validRarity=value=>Object.hasOwn(rarityInfo,value);
function cleanFilters(raw){
  const filters={...defaultFilters};
  for(const key of ['coins','materials','supplies','gear','offClassBooks'])if(typeof raw?.[key]==='boolean')filters[key]=raw[key];
  if(['common','uncommon','rare'].includes(raw?.minRarity))filters.minRarity=raw.minRarity;
  else if(validRarity(raw?.minRarity))filters.minRarity='rare';
  if(['common','uncommon'].includes(raw?.salvage))filters.salvage=raw.salvage;
  return filters;
}

function matchesFilter(item,filters){
  if(item.id.startsWith('enchant_')||lootItems[item.id].travel||item.id.endsWith('_scroll'))return filters.materials;
  switch(lootItems[item.id].kind){
    case 'currency': return filters.coins;
    case 'tomePage':
    case 'material': return filters.materials;
    case 'equipment': return filters.gear&&qualifies(item.rarity,filters.minRarity);
    default: return filters.supplies;
  }
}

const herbs={name:'旅人草包或止血草',test:id=>id==='herb_bundle'||id==='hemostatic_herb'};
const essence={name:'精華或幽光碎晶',test:id=>id.endsWith('-essence')||id==='wisp_shard'||id==='wisp_essence'};
const shell={name:'甲片或潮行甲殼',test:id=>id.endsWith('-carapace')||id==='crawler_shell'};
export const supplyRecipes=Object.freeze({
  red_potion:[{...herbs,needed:2}],
  blue_potion:[{...herbs,needed:1},{...essence,needed:1}],
  antidote:[{...herbs,needed:1},{...shell,needed:1}],
  high_red_potion:[{name:'止血草',needed:3,test:id=>id==='hemostatic_herb'},{name:'火晶石',needed:1,test:id=>id==='fire_crystal'}],
  high_blue_potion:[{name:'止血草',needed:2,test:id=>id==='hemostatic_herb'},{name:'火晶石',needed:2,test:id=>id==='fire_crystal'}],
  enchant_armor:[{name:'基礎礦石',needed:3,test:id=>id==='basic_ore'},
    {name:'強化粉末',needed:2,test:id=>id==='enchant_dust'}],
  forget_potion:[{...herbs,needed:3},{...essence,needed:2},{...shell,needed:1}],
});

export function lootRank(mob) {
  return tierConfig(mob).loot;
}

export function monsterLootPreview(mob,regionId,roleId){
  if(mob.trainingDummy||mob.master||mob.escortBandit||mob.localRival)return [];
  const tier=lootRank(mob), level=mob.level;
  const rates=LootTableRegistry.chance(tier,level);
  const {materials,cores}=forgeLootPool(regionId,tier);
  const label=id=>lootItems[id]?.name??id;
  const book=classBookDropPool(tier).find(item=>item.role===roleId);
  const trophy=trophyForMonster(mob,regionId);
  const bookGrade={normal:'初階',elite:'中階',small:'高階',grand:'終極',world:'終極'}[tier];
  return [
    [label(currencyId),rates.coin],
    [trophy?trophy.name+' [可登錄收藏]':'',rates.trophy],
    [label(familyMaterial[mob.family]??'sentinel_shard')+'等生態素材',rates.material],
    [materials.map(label).join('、'),rates.material],
    ...cores.map(({id,rate})=>[label(id),rate]),
    [bookGrade+'職業技能書'+(book?'（如'+label(book.id)+'）':''),rates.books],
    ['武器／防具強化卷軸',rates.scroll],
    ['受祝福的武器／防具強化卷軸',rates.blessed],
    [label('enchant_protection'),rates.protection],
    [label('enchant_dust'),rates.dust],
    [tier==='small'?'精良以上裝備':'稀有以上裝備',rates.gear],
    [tier==='small'?'共用技能書／典籍殘頁':'共用技能書／完整典籍',rates.tome],
    [label('mythic_shard'),rates.mythic],
    [tier==='world'?'世界首領功勳寶箱（依貢獻結算）':'',null],
  ].filter(([name,rate])=>name&&(rate===null||rate>0))
    .map(([name,rate])=>[name,rate==null?null:Math.min(1,rate*(mob.affix?1.5:1))]);
}

export function lootQuantities(tier, level, worldOrder = 1) {
  const table=LootTableRegistry.chance(tier,level);
  const base = amounts[tier] ?? amounts.normal;
  const normalized = Math.min(60, Math.max(1, Math.floor(Number(level) || 1)));
  const band = Math.floor((normalized - 1) / 15);
  const worldBonus = tier === 'world' ? Math.min(2, Math.max(0, (Number(worldOrder) || 1) - 1)) : 0;
  return {
    coins:baseCoinFactors.map((factor,index)=>Math.round(normalized*factor*table.coinFactor[index])),
    material: base.material.map(n => n + band + worldBonus),
    consumable: base.consumable.map(n => n + Math.floor(band / 2) + worldBonus),
  };
}

function pick(array, random) {
  return array[Math.min(array.length - 1, Math.floor(random() * array.length))];
}

function quantity(bounds, random) {
  const [min, max] = bounds;
  return min + Math.min(max - min, Math.floor(random() * (max - min + 1)));
}

function rolledRarity(weights, random) {
  let threshold = Math.max(0, Math.min(9999, Math.floor(random() * 10000)));
  for (let i = 0; i < weights.length; i++) {
    threshold -= weights[i];
    if (threshold < 0) return lootRarities[i];
  }
  return lootRarities[0];
}

const pityRules={
  field:{floor:'rare',starts:8,guaranteed:20},
  boss:{floor:'epic',starts:2,guaranteed:6},
};
const rarityOrder=Object.keys(rarityInfo);
const qualifies=(rarity,floor)=>rarityOrder.indexOf(rarity)>=rarityOrder.indexOf(floor);

function regionalGuardReward(mob,region,role,random){
  const gear='gear_weapon_'+(getHeroRole(role)?.id??'knight');
  const id=equipmentItems[gear]?gear:'gear_weapon_knight';
  const level=Math.max(1,Math.min(60,Math.round(mob.level??1)));
  const trophies=Object.values(monsterTrophies).filter(trophy=>trophy.maps.includes(region));
  if(trophies.length&&random()<.30){
    const trophy=pick(trophies,random);
    return [{id:trophy.id,level:1,quantity:1,rarity:trophy.rarity}];
  }
  return [{id,level,quantity:1,rarity:'rare'}];
}

function pityMaterial(items,rule){
  return items.some(item=>qualifies(item.rarity,rule.floor)&&
    (lootItems[item.id]?.kind==='material'||item.id==='boss_seal'));
}

export function rollLoot(mob,random=Math.random,regionId="",roleId,luck=0,pity=null,research=0,blessed=false,regionData=null,materialYield=0,bonuses={}) {
  const blessing=blessed?1+vitalityBonus:1;
  const riskBonus=regionData?.core?.zone==='PVP_BOSS_ZONE'?1+pvpLootBonus:1;
  const huntMultiplier=(1+(bonuses.huntOdds??0))*(bonuses.regionalOdds??1)*(1+(bonuses.guild?.drop??0))*(1+(bonuses.reputationDrop??0));
  const dropMultiplier=(1+Math.min(.25,Math.max(0,luck)))*(1+research)*blessing*riskBonus*huntMultiplier;
  const tier = lootRank(mob);
  const boss=!['normal','elite'].includes(tier);
  const level = Math.min(60, Math.max(1, Math.round(mob.level ?? 1)));
  const table=LootTableRegistry.chance(tier,level);
  const materialRarities=materialRarityWeights[tier]??materialRarityWeights.normal;
  const bounds = lootQuantities(tier, level, mob.type?.worldOrder);
  const result=[];
  if(random()<Math.min(1,table.coin*huntMultiplier)){
    const [low,high]=baseCoinFactors, [min,max]=table.coinFactor;
    const base=level*(low+(high-low)*random());
    const total=Math.round(base*(min+(min===max?0:(max-min)*random()))*(1+research)*(1+(bonuses.collectionCoin??0)));
    const piles=Math.min(total,table.piles), each=Math.floor(total/piles);
    for(let pile=0;pile<piles;pile++)result.push({id:currencyId,rarity:'common',quantity:each+Number(pile<total%piles),level:1});
  }
  const district = regionData?.district??(Number(/^zone-(0[1-9]|1[0-2])-/.exec(regionId)?.[1]) || 1);
  const variant = (kind, rarity) => random() < .92
    ? rollVariant(lootItems, kind, { district, level, rarity, family: mob.family }, random)
    : undefined;
  const entry = (item, quantity) => ({ id: item.id, rarity: item.rarity, quantity, level: item.level });
  if (random()<Math.min(1,table.material*dropMultiplier)||pity?.force) {
    let rarity = rolledRarity(materialRarities, random);
    if(pity&&!qualifies(rarity,pity.floor)&&(pity.force||random()<pity.bonus))rarity=pity.floor;
    const choice = random();
    const id = (tier === 'grand' || tier === 'world') && (rarity === 'epic' || rarity === 'legendary') && choice < .24
      ? 'boss_seal' : (choice < .32 ? otherMaterial[mob.family] : familyMaterial[mob.family]) ?? 'sentinel_shard';
    const item = tier==='normal'||id==='boss_seal'?undefined:variant('material', rarity);
    const count = quantity(bounds.material, random);
    result.push(item ? entry(item, count) : { id, rarity, quantity: count, level: 1 });
  }
  if (table.supplies>0&&random() < Math.min(1,table.supplies*dropMultiplier)) {
    const item = variant('consumable', rolledRarity(materialRarities, random));
    const count = quantity(bounds.consumable, random);
    result.push(item ? entry(item, count) : { id: pick(consumablePool, random), rarity: 'common', quantity: count, level: 1 });
  }
  const classBook=rollClassBook(tier,level,random,dropMultiplier);
  if(classBook)result.push(classBook);
  result.push(...rollEquipmentDrops(tier,level,roleId,mob.type?.worldOrder,random,dropMultiplier,regionId,bonuses.guild?.shards));
  const tome=rollTomeDrop(tier,level,random,huntMultiplier);
  if(tome)result.push(tome);
  const hourglassRate={normal:.002,elite:.012,small:.045,grand:.10,world:.25}[tier];
  if(random()<hourglassRate*(1+research)*huntMultiplier)result.push({id:researchHourglass,rarity:'rare',level:1,quantity:1});
  const researchMaterial=mob.element==='亡靈'||mob.element==='闇'?'research_bone':
    mob.family==='beast'?'beast_fang':mob.family==='crawler'?'crawler_shell':null;
  const researchMaterialRate={normal:.025,elite:.09,small:.16,grand:.23,world:.35}[tier];
  if(researchMaterial&&random()<researchMaterialRate*(1+research)*huntMultiplier)result.push({id:researchMaterial,rarity:'common',level:1,quantity:1});
  if(boss&&random()<.07*dropMultiplier)
    result.push({id:random()<.5?'return_scroll':'blink_scroll',rarity:'common',level:1,quantity:1});
  if(boss&&level>=16&&random()<.025*dropMultiplier)
    result.push({id:'expedition_pass',rarity:'common',level:1,quantity:1});
  const academy=academyDrop(regionId,tier,random,dropMultiplier);
  if(academy)result.push(academy);
  const forged=rollForgingMaterials(regionId,tier,level,random,dropMultiplier).map(item=>
    item.rarity==='common'&&materialYield&&random()<materialYield?{...item,quantity:item.quantity*2}:item);
  const trophy=rollCollectionTrophy(mob,regionId,tier,level,random,huntMultiplier);
  if(trophy)forged.push(trophy);
  return [...result,...forged];
}

export const lootStackKey = item => item.uid??item.id+'/'+item.rarity+'/'+item.level;

function validItem(stack) {
  return stack && Object.hasOwn(lootItems, stack.id) && Object.hasOwn(rarityInfo, stack.rarity) &&
    Number.isInteger(stack.level) && stack.level >= 1 && stack.level <= (/^world_cache_(bronze|silver|gold)$/.test(stack.id)?70:60) &&
    (!(lootItems[stack.id].origin || ['manual','collection'].includes(lootItems[stack.id].kind)||lootItems[stack.id].tomeId) || (stack.level === lootItems[stack.id].level && stack.rarity === lootItems[stack.id].rarity)) &&
    Number.isSafeInteger(stack.quantity) && stack.quantity>0&&
    (equipmentItems[stack.id]?stack.quantity===1&&typeof stack.uid==='string'&&/^[a-z0-9-]{1,75}$/.test(stack.uid)&&
      Number.isInteger(stack.enchant)&&stack.enchant>=0&&stack.enchant<=20:stack.uid===undefined);
}

function duplicateTomePages(stack,unlocked){
  const entry=lootItems[stack.id];
  const tome=entry?.kind==='tome'&&getTome(entry.tomeId);
  return tome&&Object.hasOwn(unlocked,tome.id)?
    {id:tome.page,rarity:'common',level:1,quantity:stack.quantity}:stack;
}

function settleTomeCopies(bag,unlocked){
  if(!bag.some(stack=>duplicateTomePages(stack,unlocked)!==stack))return bag;
  const next=[],pages=new Map();
  for(const stack of bag){
    const item=duplicateTomePages(stack,unlocked);
    if(lootItems[item.id]?.kind!=='tomePage'){next.push(item);continue;}
    const previous=pages.get(item.id);
    if(previous)previous.quantity=Math.min(maxCoinBalance,previous.quantity+item.quantity);
    else{const copy={...item};pages.set(item.id,copy);next.push(copy);}
  }
  return next;
}

const validWorldReceipt=id=>typeof id==='string'&&/^[a-z0-9-]{8,120}$/.test(id);
const worldCacheLoot={world_cache_bronze:{coins:110,shards:6},world_cache_silver:{coins:230,shards:9},world_cache_gold:{coins:400,shards:12}};
const validEscortId=id=>typeof id==='string'&&/^[a-z0-9-]{8,80}$/.test(id);

const saneHuntCount=(value,cap)=>Number.isSafeInteger(value)?Math.min(cap,Math.max(0,value)):0;
export function normalizeLootSave(saved, now=Date.now(),levelAt=()=>Infinity,collection={}) {
  const visitedGear=new Set(),visitedUuids=new Set();
  function cleanItems(items){
    if(!Array.isArray(items))return [];
    let compensation=0;
    const normalizedItems=items.map(currentSkillItem).filter(item=>{
      const powder=retiredBookReplacement(item);
      if(powder)compensation=Math.min(maxCoinBalance,compensation+powder.quantity);
      return !powder&&validItem(item);
    }).flatMap(item=>{
      const {id,rarity,level,quantity,uid}=item;
      if(!uid)return [{id,rarity,level,quantity}];
      if(visitedGear.has(uid))return [];
      const normalized=normalizeEquipmentStack(item);
      if(!normalized||visitedUuids.has(normalized.uuid))return [];
      visitedGear.add(uid);visitedUuids.add(normalized.uuid);
      return [normalized];
    });
    return mergeRetiredBookPowder(normalizedItems,compensation);
  }
  const bag = cleanItems(normalizeLegacyArmor(Array.isArray(saved?.bag)?saved.bag:[],saved?.equipped)).filter(item=>item.id!==currencyId);
  const warehouse = cleanItems(saved?.warehouse).filter(item=>item.id!==currencyId);
  const migrationWarehouse=cleanItems(saved?.migrationWarehouse).filter(item=>item.id!==currencyId);
  const ground = Array.isArray(saved?.ground) ? saved.ground.filter(drop => drop &&
    typeof drop.id === 'string' && typeof drop.region === 'string' &&
    [drop.x, drop.y, drop.fellAt].every(Number.isFinite) && drop.fellAt + disappearMs > now &&
    Array.isArray(drop.items)).map(drop => ({ ...drop, region:canonicalWorldRegionId(drop.region), items: cleanItems(drop.items) })).filter(drop => drop.items.length) : [];
  const equipped=validEquipped(saved?.equipped,bag,levelAt);
  const library=cleanTomeLibrary(saved?.unlockedTomes,saved?.equippedTomeSlots,Infinity,saved?.equippedTomeSlots?.length>4);
  const bounties=Object.fromEntries(Object.entries(saved?.bounties??{}).filter(([tier,count])=>
    Object.hasOwn(MonsterTierConfig,tier)&&Number.isSafeInteger(count)&&count>=0&&count<=MonsterTierConfig[tier].quota));
  const hardRules=cleanHardRules(saved?.hardRules,now);
  hardRules.offlineHunt=typeof saved?.hardRules?.offlineHunt==='string'?saved.hardRules.offlineHunt.slice(0,80):'';
  hardRules.onlineHuntMs=saneHuntCount(saved?.hardRules?.onlineHuntMs,3_600_000);
  hardRules.onlineHuntKills=saneHuntCount(saved?.hardRules?.onlineHuntKills,3_600);
  hardRules.swiftUntil=Math.max(0,Math.min(now+405_000,Number(saved?.hardRules?.swiftUntil)||0));
  hardRules.braveUntil=Math.max(0,Math.min(now+405_000,Number(saved?.hardRules?.braveUntil)||0));
  const guild=cleanGuild(saved?.guild,now);
  const guildBagBonus=guildEffects(guild.rank).bag??0;
  const collectionBagBonus=saved?.collectionBagBonus===true||collection.bagBonus>0;
  const bagCapacity=Math.min(maxBagSlots,cleanCapacity(saved?.bagCapacity,baseBagSlots,maxBagSlots)+
    (saved?.collectionBagBonus!==true?(collection.bagBonus??0):0)+(guild.bagGranted?0:guildBagBonus));
  if(guildBagBonus)guild.bagGranted=true;
  const inventory=settleTomeCopies(bag,library.unlockedTomes);
  if(occupiedLootSlots(inventory)>bagCapacity){
    const worn=equippedIds(equipped),held=inventory.filter(item=>worn.has(item.uid));
    const carry=[...held];
    for(const stack of inventory){
      if(worn.has(stack.uid))continue;
      const quantity=Math.min(stack.quantity,roomForLoot(carry,stack,null,bagCapacity));
      if(quantity)carry.push({...stack,quantity});
      if(quantity<stack.quantity)migrationWarehouse.push({...stack,quantity:stack.quantity-quantity});
    }
    inventory.splice(0,inventory.length,...carry);
  }
  return { ...library,guild,civilizationReputation:cleanCivilizationReputation(saved?.civilizationReputation),nemesis:cleanNemesis(saved?.nemesis),regionalClaims:cleanRegionalClaims(saved?.regionalClaims,now),handoverEvents:cleanHandoverEvents(saved?.handoverEvents,now),trialTower:cleanTrialTower(saved?.trialTower),zoneKills:cleanZoneKills(saved?.zoneKills),
    zoneHuntClaims:cleanHuntZones(saved?.zoneHuntClaims),hardRules,bounties,questState:saved?.questState??null,worldReceipts:Array.isArray(saved?.worldReceipts)?saved.worldReceipts.filter(validWorldReceipt).slice(-128):[],
    unlockedStations:cleanStations(saved?.unlockedStations),
    escortReceipts:Array.isArray(saved?.escortReceipts)?saved.escortReceipts.filter(validEscortId).slice(-48):[],npcProgress:cleanNpcProgress(saved?.npcProgress,now),wallet: Number.isSafeInteger(saved?.wallet) && saved.wallet >= 0 ? saved.wallet : 0,
    filters:cleanFilters(saved?.filters),bag:inventory,bagCapacity,collectionBagBonus,warehouse,migrationWarehouse,ground,
    warehouseCapacity:cleanCapacity(saved?.warehouseCapacity,baseWarehouseSlots,maxWarehouseSlots),
    equipped:validEquipped(equipped,inventory,levelAt),equipmentPresets:cleanEquipmentPresets(saved?.equipmentPresets),bookmarks:cleanBookmarks(saved?.bookmarks),
    training:cleanTraining(saved?.training),resetReceipts:Object.fromEntries(Object.entries(saved?.resetReceipts??{})
      .filter(([role,receipt])=>/^[a-z]+$/.test(role)&&Number.isSafeInteger(receipt)&&receipt>0)),pity:Object.fromEntries(Object.entries(saved?.pity??{})
      .filter(([key,count])=>/^[a-z]+:(field|boss)$/.test(key)&&Number.isInteger(count)&&count>0)
      .map(([key,count])=>[key,Math.min(pityRules[key.split(':')[1]].guaranteed-1,count)])) };
}

function storeMaterials(inventory,warehouse,limit){
    const indices=new Map(warehouse.map((stack,index)=>[lootStackKey(stack),index]));
    const bag=[];
    let moved=0,groups=0,remaining=0;
    for(const stack of inventory){
      if(!canBulkDepositMaterial(stack.id)){bag.push(stack);continue;}
      const key=lootStackKey(stack),index=indices.get(key),existing=warehouse[index];
      const room=existing?Number.MAX_SAFE_INTEGER-existing.quantity:warehouse.length<limit?stack.quantity:0;
      const quantity=Math.min(stack.quantity,room);
      if(quantity){
        moved+=quantity;
        groups++;
        if(existing)warehouse[index]={...existing,quantity:existing.quantity+quantity};
        else{
          indices.set(key,warehouse.length);
          warehouse.push({...stack,quantity});
        }
      }
      if(quantity<stack.quantity){
        remaining++;
        bag.push({...stack,quantity:stack.quantity-quantity});
      }
    }
  return {bag,moved,groups,remaining};
}

export function createLootStore(storage, { now = Date.now, random = Math.random, storageKey = bagKey, initialWallet = 0, initialBag = [], roleAt=()=>null, capacityAt=()=>Infinity, gearLevelAt=()=>1, canApplyEquipmentPreset=()=>true, accountVault=null, onRareDrop=()=>{},onDropSound=()=>{},onGuideEvent=()=>{},questPickup=()=>false,researchAt=()=>({}),huntingAt=()=>false,tomeContextAt=()=>({level:1,safe:false}),researchContextAt=()=>false,smithContextAt=()=>false,guildContextAt=()=>false,questContextAt=()=>null,combatPowerAt=()=>0 } = {}) {
  let collection=collectionBenefits(accountVault?.collection?.ids),huntingUnlocks=cleanHuntZones(accountVault?.huntingMilestones?.zones);
  function fetch() {
    try {
      const raw = storage?.getItem(storageKey);
      if (!raw) return null;
      const saved = JSON.parse(raw), normalized = normalizeLootSave(saved,now(),gearLevelAt,collection);
      return normalized;
    } catch {
      return null;
    }
  }
  let state = fetch() ?? normalizeLootSave({ wallet: initialWallet, bag: initialBag.map(item => ({ ...item })) },now(),gearLevelAt,collection), revision = 0, serial = 0, canSync = true;
  const latestQuest=draft=>draft.questState===state.questState?accountVault?.questState??draft.questState:draft.questState;
  const defeated = new WeakMap();
  const instance = Math.random().toString(36).slice(2, 10);

  function save() {
    revision++;
    state.questState=latestQuest(state);
    try {
      storage?.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Preserve the current session if the browser rejects further writes.
      canSync = false;
    }
  }

  const slotLimit=()=>state.bagCapacity;
  const fitsBag=next=>occupiedLootSlots(next.bag)<=(next.bagCapacity??slotLimit());
  function commit(next,shared=null,write=null) {
    next={...next,questState:latestQuest(next),bag:settleTomeCopies(next.bag,next.unlockedTomes)};
    if(!fitsBag(next))return false;
    try {
      if(write)write(next);
      else if(shared)accountVault.commitShared(next,shared.items,shared.revision,shared.capacity);
      else storage?.setItem(storageKey, JSON.stringify(next));
    } catch {
      return false;
    }
    state = next;
    revision++;
    return true;
  }

  function updateFromStorage() {
    const updated = canSync ? fetch() : null;
    if (!updated) return;
    state = updated;
    if(accountVault)huntingUnlocks=cleanHuntZones(accountVault.huntingMilestones?.zones);
    revision++;
  }

  function findStack(item) {
    const key = lootStackKey(item);
    return state.bag.find(stack => lootStackKey(stack) === key);
  }

  function nearby(drop,region,hero,stamp) {
    const age=stamp-drop.fellAt;
    return drop.region===region&&!drop.ownerLost&&drop.source!=='死亡掉落'&&age>=lootLandingMs&&age<disappearMs&&
      Math.hypot(drop.x - hero.x, drop.y - hero.y) <= pickupRange;
  }

  function changeMarket(plan,write=null){
    const stored=canSync?fetch():null;
    if(stored)state=stored;
    const draft=marketDraft(state), result=plan(draft);
    if(!['success','shattered','protected','downgraded','awakened'].includes(result.status))return result;
    draft.bag=draft.bag.filter(stack=>stack.quantity>0);
    if(!fitsBag(draft)||!draft.bag.every(validItem))return {status:'capacity'};
    return commit(draft,null,write&&((next)=>write(next,result)))?result:{status:'storage'};
  }

  function grantFeatureReward(draft,reward,{overflow=false}={}){
    if(draft.wallet>maxCoinBalance-reward.gold)return 'capacity';
    for(const [id,count] of Object.entries(reward.items)){
      const item=lootItems[id];
      if(!item)return 'invalid';
      const stack=draft.bag.find(entry=>entry.id===id&&!entry.uid&&entry.level===1&&entry.rarity==='common');
      const space=Math.max(0,roomForLoot(draft.bag,{id},stack,draft.bagCapacity));
      const weight=itemWeight(id);
      const allowedWeight=weight>0?Math.max(0,Math.floor((Math.max(capacityAt(),bagWeight(state.bag))-bagWeight(draft.bag)+1e-8)/weight)):Infinity;
      if(!overflow&&count>space)return 'capacity';
      if(!overflow&&count>allowedWeight)return 'weight';
      const put=Math.min(count,space,allowedWeight);
      if(put>0)grantItem(draft.bag,id,put);
      if(put<count)draft.migrationWarehouse=[...draft.migrationWarehouse,{id,level:1,rarity:'common',quantity:count-put}];
    }
    draft.wallet+=reward.gold;
    return 'success';
  }

  function questContext(draft){
    const context=questContextAt();
    if(!context)return null;
    return {...context,bag:draft.bag,bagSlots:draft.bagCapacity,
      learned:draft.training[context.role]??{},count:id=>draft.bag.reduce((sum,item)=>sum+(item.id===id?item.quantity:0),0)};
  }
  function questEvent(draft,event){
    const raw=latestQuest(draft);
    if(!raw)return false;
    const context=questContextAt();
    const next=advanceQuestEvent(raw,event,now(),context?.level??1);
    if(next===raw)return false;
    draft.questState=next;
    const completed=completedCampaignQuest(next);
    if(completed){
      const claim=questCommand(next,'claim','main/'+completed.id,context??{});
      const reward={...completed.reward,gold:Math.min(completed.reward.gold,maxCoinBalance-draft.wallet)};
      if(claim.status==='success'&&grantFeatureReward(draft,reward,{overflow:true})==='success'){
        draft.questState=claim.state;
        draft.npcProgress={...draft.npcProgress,xp:Math.min(maxCoinBalance,draft.npcProgress.xp+reward.xp)};
      }
    }
    return true;
  }

  function openEquipmentCache(role,rarity,id){
    if(!getHeroRole(role))return {status:'class'};
    return changeMarket(draft=>{
      if(!spendItems(draft.bag,key=>key===id,1))return {status:'missing'};
      const level=gearLevelAt(role),candidates=legacyEquipment.filter(item=>equipStatus(item,{},role,level)==='success');
      const gear=EquipmentGenerator.generate(pick(candidates,random).id,level,rarity,{random,role});
      if(bagWeight(draft.bag)+itemWeight(gear.id)>Math.max(capacityAt(),bagWeight(state.bag))+1e-9)return {status:'weight'};
      draft.bag.push(gear);
      return {status:'success',gear};
    });
  }

  const guildContext=(draft,power=combatPowerAt())=>{
    const quests=latestQuest(draft), marks=quests?.main?.marks??{};
    const completedMap=(quests?.campaign?.next??1)-1;
    const alignment=draft.hardRules.alignment;
    const verifiedBosses=[[12,'awakening/4'],[50,'homestead/8'],[100,'crossing/5'],[150,'sun/4'],[200,'pantheon/1']]
      .flatMap(([map,id])=>marks[id]>0?[map]:[]);
    const worldCollection=draft.guild.rank==='SS'&&completedMap>=200&&alignment>=0?
      accountVault?.collection?.ids??collection.ids:[];
    return {tower:draft.trialTower.highestFloor,completedMap,worldReceipts:draft.worldReceipts,
      verifiedBosses,collection:worldCollection,alignment,power};
  };
  const commissionRewards=(reward,rank)=>{
    const factor=1+(guildEffects(rank).board??0),scale=value=>Math.round(value*factor);
    return {...reward,gold:scale(reward.gold),...(reward.xp===undefined?{}:{xp:scale(reward.xp)}),
      items:Object.fromEntries(Object.entries(reward.items).map(([id,count])=>[id,scale(count)]))};
  };
  return {
    civilizationStanding(id){return civilizationStanding(state.civilizationReputation,id);},
    forgeQuote(id,tier){return civilizationForgeQuote(equipmentBlueprint(id,tier),state.civilizationReputation);},
    get guild(){return cleanGuild(state.guild,now());},
    get guildEffects(){return guildEffects(state.guild.rank);},
    get guildTracked(){return state.guild.board.day===guildDay(now())?state.guild.board.tracked:null;},
    guildView(includePromotion=true){
      const guild=cleanGuild(state.guild,now());
      const orders=guildOrders(guild,id=>this.countItem(id)).map(order=>({...order,reward:commissionRewards(order.reward,guild.rank)}));
      return {guild,promotion:includePromotion?guildPromotion(guild,guildContext(state)):null,orders};
    },
    promoteGuild(){
      if(!guildContextAt())return {status:'guild'};
      return changeMarket(draft=>{
        const result=guildPromotion(draft.guild,guildContext(draft));
        if(!result?.ready||result.next.hidden)return {status:'locked'};
        draft.guild={...draft.guild,rank:result.next.id};
        if(result.next.bag&&!draft.guild.bagGranted){
          draft.bagCapacity=Math.min(maxBagSlots,draft.bagCapacity+result.next.bag);
          draft.guild.bagGranted=true;
        }
        return {status:'success',rank:result.next.id};
      });
    },
    awakenGuild(power){
      if(!['S','SS'].includes(state.guild.rank))return null;
      const context=guildContext(state,power);
      if(!guildPromotion(state.guild,context)?.ready)return null;
      return changeMarket(draft=>{
        let promoted=false;
        for(let next=guildPromotion(draft.guild,guildContext(draft,power));next?.next.hidden&&next.ready;
          next=guildPromotion(draft.guild,guildContext(draft,power))){
          draft.guild={...draft.guild,rank:next.next.id,unlockedHidden:[...draft.guild.unlockedHidden,next.next.id]};
          promoted=true;
        }
        return promoted?{status:'success',rank:draft.guild.rank}:{status:'locked'};
      });
    },
    guildOrder(action,id,day){
      if(action!=='track'&&!guildContextAt())return {status:'guild'};
      return changeMarket(draft=>{
        const guild=cleanGuild(draft.guild,now()),board=guild.board;
        if(day!==board.day)return {status:'expired'};
        const order=guildOrders(guild,id=>draft.bag.reduce((sum,item)=>sum+(item.id===id?item.quantity:0),0)).find(row=>row.id===id);
        if(!order||order.claimed)return {status:'locked'};
        if(action==='accept'&&!order.accepted)board.orders[id]={rank:order.rank,count:0,claimed:false};
        else if(action==='track'&&order.accepted)board.tracked=id;
        else if(action==='claim'&&order.ready){
          if(order.item&&!spendItems(draft.bag,key=>key===order.item,order.count))return {status:'materials'};
          const reward=commissionRewards(order.reward,guild.rank);
          const status=grantFeatureReward(draft,reward,{overflow:true});
          if(status!=='success')return {status};
          board.orders[id].claimed=true;
          if(board.tracked===id)board.tracked=null;
          draft.guild=creditGuildPoints(guild,order.points);
          draft.civilizationReputation=addCivilizationReputation(draft.civilizationReputation,order.zone,Math.ceil(order.points/2));
          return {status:'success',reward,points:order.points};
        }else return {status:'locked'};
        draft.guild=guild;
        return {status:'success'};
      });
    },
    redeemGuild(id){
      if(!guildContextAt())return {status:'guild'};
      const offer=guildExchange.find(row=>row.id===id);
      if(!offer)return {status:'invalid'};
      return changeMarket(draft=>{
        const guild=draft.guild;
        if(!guildRankAtLeast(guild.rank,offer.rank))return {status:'locked'};
        if(guild.points-guild.spent<offer.cost)return {status:'funds'};
        const status=grantFeatureReward(draft,{gold:0,items:offer.items},{overflow:true});
        if(status==='success')draft.guild={...guild,spent:guild.spent+offer.cost};
        return {status};
      });
    },
    get wallet() { return state.wallet; },
    quests(group){
      const context=questContext(state);
      if(!context)return null;
      const current=cleanQuestState(latestQuest(state),now(),context.level);
      return {rows:questRows(current,group,context),current,titles:[...questTitles(current),...handoverTitles(state.handoverEvents)],context};
    },
    recordQuest(event){
      if(!latestQuest(state))return false;
      const next=marketDraft(state);
      if(!questEvent(next,event))return false;
      return commit(next);
    },
    questAction(action,key,expectedPeriod){
      return changeMarket(draft=>{
        const context=questContext(draft);
        if(!context)return {status:'invalid'};
        const current=cleanQuestState(latestQuest(draft),now(),context.level);
        const group=key.split('/')[0];
        if(['daily','weekly'].includes(group)&&current[group].at!==expectedPeriod)return {status:'expired'};
        const result=questCommand(current,action,key,context);
        if(result.status!=='success')return result;
        draft.questState=result.state;
        if(action!=='claim'){
          if(action==='track'&&draft.guild.board.tracked)draft.guild={...draft.guild,board:{...draft.guild.board,tracked:null}};
          return {status:'success'};
        }
        const {steps}=result.quest,commission=group==='daily'||group==='weekly';
        const reward=commission?commissionRewards(result.quest.reward,draft.guild.rank):result.quest.reward;
        if(commission)draft.guild=creditGuildPoints(draft.guild,group==='daily'?30:150);
        if(group==='daily')draft.handoverEvents=advanceHandover(draft.handoverEvents,'daily',now());
        for(const step of steps){
          if(step.event==='material'&&!spendItems(draft.bag,id=>id===step.match.item,step.count))return {status:'materials'};
        }
        if(draft.wallet>maxCoinBalance-reward.gold)return {status:'capacity'};
        for(const [id,count] of Object.entries(reward.items))grantItem(draft.bag,id,count);
        if(bagWeight(draft.bag)>Math.max(capacityAt(),bagWeight(state.bag))+1e-9)return {status:'weight'};
        draft.wallet+=reward.gold;
        draft.npcProgress={...draft.npcProgress,xp:Math.min(maxCoinBalance,draft.npcProgress.xp+reward.xp)};
        return {status:'success',reward};
      });
    },
    openQuestPowderCache(key){
      return changeMarket(draft=>{
        const box=draft.bag.find(item=>item.id==='quest_powder_cache'&&lootStackKey(item)===key);
        if(!box)return {status:'missing'};
        box.quantity--;
        const quantity=12;
        grantItem(draft.bag,'enchant_dust',quantity);
        if(bagWeight(draft.bag)>Math.max(capacityAt(),bagWeight(state.bag))+1e-9)return {status:'weight'};
        return {status:'success',quantity};
      });
    },
    combineQuestWard(){
      return changeMarket(draft=>{
        if(!spendItems(draft.bag,id=>id==='quest_ward_fragment',5))return {status:'materials'};
        grantItem(draft.bag,'enchant_protection',1);
        return {status:'success'};
      });
    },
    get researchBonuses(){return researchAt();},
    get collection(){return collection;},
    refreshCollection(){
      const ids=accountVault?.collection?.ids;
      if(!ids)return false;
      if(ids.length===collection.ids.length&&ids.every((id,index)=>id===collection.ids[index]))return false;
      collection=collectionBenefits(ids);updateFromStorage();return true;
    },
    registerCollection(id){
      if(!accountVault?.commitCollection||!Object.hasOwn(monsterTrophies,id))return {status:'invalid'};
      try{
        const current=accountVault.collection;
        collection=collectionBenefits(current.ids);
        if(collection.ids.includes(id))return {status:'known'};
        const next=collectionBenefits([...collection.ids,id]);
        const result=changeMarket(draft=>{
          if(!spendItems(draft.bag,key=>key===id,1))return {status:'missing'};
          if(next.bagBonus&&!draft.collectionBagBonus){
            draft.bagCapacity=Math.min(maxBagSlots,draft.bagCapacity+next.bagBonus);draft.collectionBagBonus=true;
          }
          return {status:'success'};
        },draft=>accountVault.commitCollection(draft,next.ids,current.revision));
        if(result.status==='success')collection=next;
        return result;
      }catch{return {status:'storage'};}
    },
    get bagSlots(){return {used:occupiedLootSlots(state.bag),limit:slotLimit()};},
    researchTransaction(action,id,method,expectedLevel){
      if(!accountVault?.commitResearch)return {status:'storage'};
      if(!researchContextAt())return {status:'academy'};
      try{
        const stored=canSync?fetch():null;
        if(stored)state=stored;
        const current=accountVault.research,draft=marketDraft(state);
        const time=now();
        const result=action==='start'?ResearchQueueManager.start(current,id,time):
          ResearchQueueManager.accelerate(current,id,method,time,expectedLevel);
        if(result.status!=='success')return result;
        if(draft.wallet<result.cost.coins)return {status:'funds'};
        for(const [material,amount] of result.cost.items){
          if(!spendItems(draft.bag,key=>key===material,amount))return {status:'materials'};
        }
        draft.wallet-=result.cost.coins;draft.bag=draft.bag.filter(stack=>stack.quantity>0);
        accountVault.commitResearch(draft,result.account,current.revision);
        state=draft;revision++;
        return {status:'success'};
      }catch{return {status:'storage'};}
    },
    get tradeAvailable(){return Boolean(accountVault?.commitTrade);},
    get tradeOwner(){return accountVault?.data.tradeIdentity;},
    get tradeMarket(){try{return accountVault?.tradeMarket.market??cleanTradeMarket();}catch{return cleanTradeMarket();}},
    setFavorite(uid){
      return changeMarket(draft=>{
        const item=draft.bag.find(stack=>stack.uid===uid&&equipmentItems[stack.id]);
        if(!item)return {status:'invalid'};
        if(item.favoriteLocked)delete item.favoriteLocked;else item.favoriteLocked=true;
        return {status:'success',locked:Boolean(item.favoriteLocked)};
      });
    },
    tradeTransaction(plan){
      if(!accountVault?.commitTrade)return {status:'storage'};
      try{
        const stored=canSync?fetch():null;
        const draft=marketDraft(stored??state);
        const {market,revision:accountRevision,vault}=accountVault.tradeMarket;
        const receive=item=>receiveTradeItem(draft,item,capacityAt,[...vault,...draft.warehouse,...draft.migrationWarehouse]);
        const result=plan({draft,market,receive,capacity:capacityAt,owner:accountVault.data.tradeIdentity,name:accountVault.data.characterName});
        if(result.status!=='success')return result;
        if(!fitsBag(draft)||!draft.bag.every(validItem))return {status:'capacity'};
        draft.bag=settleTomeCopies(draft.bag,draft.unlockedTomes);
        accountVault.commitTrade(draft,market,accountRevision);
        state=draft;revision++;
        return result;
      }catch{return {status:'storage'};}
    },
    get load(){
      const used=bagWeight(state.bag),limit=capacityAt();
      return {used,limit,state:encumbrance(used,limit)};
    },
    get filters(){return {...state.filters,salvage:state.filters.salvage??'off'};},
    setFilters(next){return changeMarket(draft=>{draft.filters=cleanFilters({...draft.filters,...next});return {status:'success'};});},
    previewEquip(role,uid){
      const draft={bag:state.bag,equipped:structuredClone(state.equipped)};
      const result=equipGear(draft,role,uid,true,gearLevelAt(role));
      if(result.status!=='success')return null;
      return Object.fromEntries(Object.entries(draft.equipped[role]).flatMap(([slot,id])=>{
        const item=draft.bag.find(stack=>stack.uid===id);
        return item?[[slot,item]]:[];
      }));
    },
    gear(role){return Object.fromEntries(Object.entries(state.equipped[role]??{}).flatMap(([slot,uid])=>{
      const stack=state.bag.find(item=>item.uid===uid);
      return stack?[[slot,stack]]:[];
    }));},
    gearOwner(uid){return Object.keys(state.equipped).find(role=>Object.values(state.equipped[role]).includes(uid));},
    combatGear(role){
      const bonus=equipmentBonus(this.gear(role));
      return {...bonus,glow:enchantGlow(bonus.enchant)};
    },
    countItem(id){return state.bag.reduce((total,stack)=>total+(stack.id===id?stack.quantity:0),0);},
    potionStock(kind){return state.bag.filter(stack=>potionFamily(lootItems[stack.id])===kind);},
    takePotion(kind,key){
      const stored=canSync?fetch():null;
      if(stored)state=stored;
      const stack=state.bag.find(item=>lootStackKey(item)===key&&potionFamily(lootItems[item.id])===kind);
      if(!stack)return null;
      const bag=state.bag.map(item=>item===stack?{...item,quantity:item.quantity-1}:item).filter(item=>item.quantity>0);
      return commit({...state,bag})?lootItems[stack.id]:null;
    },
    get exchangeMaterials(){return state.bag.reduce((total,stack)=>total+(monsterIngredient(stack.id)?stack.quantity:0),0);},
    equipmentPresets(role){return structuredClone(state.equipmentPresets[role]??{});},
    changeEquipmentPreset(role,id,mode){
      return changeMarket(draft=>mode==='apply'&&!canApplyEquipmentPreset()?{status:'combat'}:
        changeEquipmentPreset(draft,role,id,mode,gearLevelAt(role)));
    },
    equip(role,uid,wear=true,slot){return getHeroRole(role)?changeMarket(draft=>equipGear(draft,role,uid,wear,gearLevelAt(role),slot)):{status:'class'};},
    enchant(uid,scroll,protect,expected){return ['standard','blessed','cursed','legacyBlessed'].includes(scroll)?
      changeMarket(draft=>{
        const result=strengthen(draft,uid,scroll,protect,expected,random,researchAt().enchant);
        if(result.status==='success'){
          questEvent(draft,{type:'enchant'});
          draft.handoverEvents=advanceHandover(draft.handoverEvents,'enchant',now());
        }
        return result;
      }):{status:'invalid'};},
    awaken(uid,expected){
      if(!accountVault||!smithContextAt())return {status:'forge'};
      if(gearLevelAt(accountVault.data.classId)<equipmentTiers[5].requiredLevel)return {status:'level'};
      return changeMarket(draft=>equipmentItems[draft.bag.find(stack=>stack.uid===uid)?.id]?.setId?{status:'invalid'}:awakenGear(draft,uid,expected,random,roleAt()));
    },
    repairGear(uid,npc){
      if(!isEquipmentSmith(npc))return {status:'invalid'};
      return changeMarket(draft=>{
        const stack=draft.bag.find(item=>item.uid===uid&&equipmentItems[item.id]);
        if(!stack)return {status:'missing'};
        const cost=repairCost(stack);
        if(!cost)return {status:'full'};
        if(draft.wallet<cost)return {status:'funds'};
        stack.durability=100;draft.wallet-=cost;
        return {status:'success',cost};
      });
    },
    inherit(source,target,expected){return changeMarket(draft=>inheritGear(draft,source,target,expected));},
    bulkGear(mode,maxRarity='common',includeEnhanced=false){return changeMarket(draft=>bulkGear(draft,mode,lootRarities,maxRarity,includeEnhanced,researchAt().salvage));},
    exchange(id){return changeMarket(draft=>exchangeMaterials(draft,id));},
    resetReceipt(role){
      return Object.hasOwn(state.resetReceipts,role)?state.resetReceipts[role]:0;
    },
    payStatReset(role,method,expected){
      if(!/^[a-z]+$/.test(role)||!['coins','potion'].includes(method))return {status:'invalid'};
      const stored=canSync?fetch():null;
      if(stored)state=stored;
      const last=Object.hasOwn(state.resetReceipts,role)?state.resetReceipts[role]:0;
      if(last!==expected||last>=Number.MAX_SAFE_INTEGER)return {status:'stale'};
      let {wallet,bag}=state;
      if(method==='coins'){
        if(wallet<statResetRules.coins)return {status:'funds'};
        wallet-=statResetRules.coins;
      }else{
        const index=bag.findIndex(stack=>stack.id===statResetRules.potion);
        if(index<0)return {status:'potion'};
        bag=bag.map((stack,i)=>i===index?{...stack,quantity:stack.quantity-1}:stack).filter(stack=>stack.quantity>0);
      }
      const receipt=last+1;
      // The charge and receipt are persisted together. Progression can replay an interrupted reset.
      const next={...state,wallet,bag,resetReceipts:{...state.resetReceipts,[role]:receipt}};
      return commit(next)?{status:'success',receipt}:{status:'storage'};
    },
    get bag() { return state.bag; },
    get warehouse(){
      if(!accountVault)return state.warehouse;
      try{return accountVault.sharedStorage.items;}catch{return [];}
    },
    get warehouseSize(){
      try{return accountVault?.sharedStorage.capacity??state.warehouseCapacity;}
      catch{return state.warehouseCapacity;}
    },
    get migrationWarehouse(){return state.migrationWarehouse;},
    get legacyWarehouse(){return accountVault?state.warehouse:[];},
    get warehouseFee(){return accountVault?0:warehouseWithdrawalFee;},
    get accountWarehouse(){return Boolean(accountVault);},
    get bookmarks() { return state.bookmarks; },
    learnedManuals(roleId){
      return Object.fromEntries(Object.entries(state.training[roleId]??{}).filter(([id,entry])=>
        Object.hasOwn(manualItems,id)&&entry.rank>0).map(([id,entry])=>[id,entry.rank]));
    },
    knowsSkill(roleId,id){return knowsSkill(roleId,id,state.training[roleId]?.[id]);},
    skillProgress(roleId,id){return masteryState(roleId,id,state.training[roleId]?.[id]);},
    bookCount(id){
      const book=bookForSkill(id);
      return book?state.bag.reduce((total,stack)=>total+(stack.id===book.id?stack.quantity:0),0):0;
    },
    addPractice(roleId,awards){
      if(!roleId||!awards.size)return 0;
      const data={...state.training[roleId]};
      let applied=0;
      for(const [id,gain] of awards){
        if(!Number.isSafeInteger(gain)||gain<=0)continue;
        const current=masteryState(roleId,id,data[id]);
        if(!current?.practiceCost)continue;
        const normalized=masteryState(roleId,id,{rank:current.rank,practice:current.practice+gain*(1+collection.mastery)});
        if(normalized.practice===current.practice)continue;
        data[id]={rank:current.rank,practice:normalized.practice};
        applied+=normalized.practice-current.practice;
      }
      if(applied){
        state.training={...state.training,[roleId]:data};
        save();
      }
      return applied;
    },
    upgradeSkill(roleId,id,bookStackKey=null){
      if(academyOnly(roleId,id))return 'academy';
      const stored=canSync?fetch():null;
      if(stored)state=stored;
      const current=masteryState(roleId,id,state.training[roleId]?.[id]);
      if(!current)return 'role';
      if(current.rank===current.max)return 'max';
      const book=bookForSkill(id);
      const duplicate=Boolean(bookStackKey&&book.skillId&&current.rank&&current.max===10);
      if(duplicate&&current.rank>=5)return 'breakthrough';
      if(!duplicate&&current.practice<current.practiceCost)return 'practice';
      let needed=duplicate?1:current.books;
      const bag=state.bag.flatMap(stack=>{
        if(stack.id!==book.id||!needed||(duplicate&&lootStackKey(stack)!==bookStackKey))return [stack];
        const amount=Math.min(needed,stack.quantity);
        needed-=amount;
        return stack.quantity>amount?[{...stack,quantity:stack.quantity-amount}]:[];
      });
      if(needed)return 'books';
      const rank=current.rank+Number(!duplicate);
      const practice=duplicate?current.practice+duplicateBookPractice:current.practice-current.practiceCost;
      const {practice:normalized}=masteryState(roleId,id,{rank,practice});
      if(duplicate&&normalized===current.practice)return 'practiceFull';
      const record={rank,practice:normalized};
      const training={...state.training,[roleId]:{...state.training[roleId],[id]:record}};
      return commit({...state,bag,training})?(duplicate?'trained':'success'):'storage';
    },
    researchPassive(roleId,id){
      if(accountVault?.data.classId!==roleId||!academyOnly(roleId,id)||!researchContextAt())return {status:'academy'};
      if(gearLevelAt(roleId)<passiveResearchLevel(academyGate(id)))return {status:'level'};
      return changeMarket(draft=>{
        const progress=masteryState(roleId,id,draft.training[roleId]?.[id]);
        const cost=academyCost(progress.rank+1,academyAdvanced(id),id);
        const gold=(progress.rank+1)*(academyAdvanced(id)?500:100);
        if(!cost)return {status:'max'};
        if(draft.wallet<gold)return {status:'funds'};
        for(const [material,count] of Object.entries(cost))
          if(!spendItems(draft.bag,key=>key===material,count))return {status:'materials'};
        draft.wallet-=gold;
        const rank=progress.rank+1;
        draft.training={...draft.training,[roleId]:{...draft.training[roleId],[id]:{rank,practice:0}}};
        questEvent(draft,{type:'passive'});
        return {status:'success',rank};
      });
    },
    get unlockedStations(){return state.unlockedStations.slice();},
    unlockStation(id){
      if(!stationId(id))return 'invalid';
      return changeMarket(draft=>{
        if(draft.unlockedStations.includes(id))return {status:'known'};
        draft.unlockedStations=cleanStations([...draft.unlockedStations,id]);return {status:'success'};
      }).status;
    },
    payCarriageFare(fee,to,at){
      if(!stationId(to)||!Number.isSafeInteger(fee)||fee<1||!Number.isInteger(at.x)||!Number.isInteger(at.y))return 'invalid';
      const stored=canSync?fetch():null;
      if(stored)state=stored;
      if(!state.unlockedStations.includes(to))return 'locked';
      if(state.wallet<fee)return 'funds';
      const draft={...state,wallet:state.wallet-fee};
      if(!accountVault?.commitCarriageTravel)return commit(draft)?'success':'storage';
      try{accountVault.commitCarriageTravel(draft,to,at);state=draft;revision++;return 'success';}
      catch{return 'storage';}
    },
    awardCarriageEscort(id,kind='carriage'){
      if(!validEscortId(id))return 'invalid';
      const result=changeMarket(draft=>{
        if(draft.escortReceipts.includes(id))return {status:'known'};
        const reward=kind==='carriage'?'carriage_gift':kind==='airship'?'enchant_weapon':'sailor_cache';
        const add=(item,quantity)=>grantItem(draft.bag,item,quantity);
        if(!lootItems[reward])return {status:'invalid'};
        draft.escortReceipts=[...draft.escortReceipts.slice(-47),id];
        add(reward,1);
        if(kind==='carriage')draft.wallet=Math.min(maxCoinBalance,draft.wallet+24);
        else if(kind==='airship')add('high_blue_potion',1);
        else add('sea_chart',1);
        if(bagWeight(draft.bag)>capacityAt()&&bagWeight(draft.bag)>bagWeight(state.bag))return {status:'weight'};
        return {status:'success'};
      });
      return result.status==='known'?'success':result.status;
    },
    openSailorCache(){
      return changeMarket(draft=>{
        if(!draft.bag.some(item=>item.id==='sailor_cache'))return {status:'empty'};
        const roll=random(),id=roll<.35?currencyId:roll<.90?'sea_chart':'expedition_pass';
        const quantity=id===currencyId?45:1;
        spendItems(draft.bag,id=>id==='sailor_cache',1);
        if(id===currencyId)draft.wallet=Math.min(maxCoinBalance,draft.wallet+quantity);
        else grantItem(draft.bag,id,quantity);
        if(bagWeight(draft.bag)>capacityAt())return {status:'weight'};
        return {status:'success',id,quantity};
      });
    },
    openCarriageGift(){
      return changeMarket(draft=>{
        if(!draft.bag.some(item=>item.id==='carriage_gift'&&item.quantity))return {status:'empty'};
        if(bagWeight(draft.bag)+Math.max(itemWeight('high_red_potion'),itemWeight('high_blue_potion'),6*itemWeight('enchant_dust'))>capacityAt())
          return {status:'weight'};
        const roll=random();
        const id=roll<.45?currencyId:roll<.80?'enchant_dust':random()<.5?'high_red_potion':'high_blue_potion';
        const quantity=id===currencyId?36+Math.floor(random()*35):id==='enchant_dust'?3+Math.floor(random()*4):1;
        if(id===currencyId){
          if(draft.wallet>maxCoinBalance-quantity)return {status:'capacity'};
          draft.wallet+=quantity;
        }else grantItem(draft.bag,id,quantity);
        spendItems(draft.bag,id=>id==='carriage_gift',1);return {status:'success',id,quantity};
      });
    },
    handover(){return handoverView(state.handoverEvents,now(),{tower:state.trialTower.highestFloor,power:combatPowerAt()});},
    noteHandoverPower(power){
      if(handoverPowerTier(power)<=state.handoverEvents.power.reached)return false;
      return changeMarket(draft=>{
        const next=advanceHandover(draft.handoverEvents,'power',now(),power);
        if(next===draft.handoverEvents)return {status:'already'};
        draft.handoverEvents=next;
        return {status:'success'};
      }).status==='success';
    },
    claimHandover(group,id,expectedDay){
      return changeMarket(draft=>{
        const result=claimHandover(draft.handoverEvents,group,id,now(),{tower:draft.trialTower.highestFloor,power:combatPowerAt()},expectedDay);
        if(result.status!=='success')return result;
        const status=grantFeatureReward(draft,result.reward,{overflow:true});
        if(status==='success')draft.handoverEvents=result.state;
        return {...result,status};
      });
    },
    handoverGearChoices(role){return (equipmentSet('t5_'+role)?.parts??[]).map(id=>equipmentItems[id]);},
    redeemHandoverGear(role,id){
      if(role!==roleAt()||!equipmentSet('t5_'+role)?.parts.includes(id))return {status:'invalid'};
      return changeMarket(draft=>{
        if(!spendItems(draft.bag,key=>key===legendaryChoiceBox,1))return {status:'missing'};
        const gear=EquipmentGenerator.generate(id,40,'legendary',{random,role});
        if(!gear)return {status:'invalid'};
        const carry=draft.bag.filter(stack=>stack.quantity>0);
        const overflow=occupiedLootSlots(carry)>=draft.bagCapacity||bagWeight(carry)+itemWeight(id)>Math.max(capacityAt(),bagWeight(state.bag));
        if(overflow)draft.migrationWarehouse=[...draft.migrationWarehouse,gear];
        else draft.bag.push(gear);
        return {status:'success',gear,overflow};
      });
    },
    get trialTower(){return {...state.trialTower};},
    clearTrialFloor(floor){
      return changeMarket(draft=>{
        if(!Number.isInteger(floor)||floor>trialFloors||floor<1||floor>draft.trialTower.highestFloor+1)return {status:'invalid'};
        if(floor<=draft.trialTower.highestFloor)return {status:'already'};
        const reward=trialReward(floor),status=grantFeatureReward(draft,reward,{overflow:true});
        if(status==='success'){
          draft.trialTower={...draft.trialTower,highestFloor:floor};
          draft.guild=creditGuildPoints(draft.guild,20);
          questEvent(draft,{type:'trial',floor});
          draft.handoverEvents=advanceHandover(draft.handoverEvents,'trial',now());
        }
        return {status,reward};
      });
    },
    recordTrialReplay(floor){
      return changeMarket(draft=>{
        if(!Number.isInteger(floor)||floor<1||floor>draft.trialTower.highestFloor)return {status:'invalid'};
        questEvent(draft,{type:'trial',floor});
        draft.handoverEvents=advanceHandover(draft.handoverEvents,'trial',now());
        return {status:'success'};
      });
    },
    sweepTrialTower(){
      return changeMarket(draft=>{
        const stamp=trialDate(now()),{highestFloor,sweptDate}=draft.trialTower;
        if(!highestFloor)return {status:'invalid'};
        if(sweptDate===stamp)return {status:'already'};
        const reward=trialSweepReward(highestFloor),status=grantFeatureReward(draft,reward,{overflow:true});
        if(status==='success')draft.trialTower={...draft.trialTower,sweptDate:stamp};
        return {status,reward};
      });
    },
    huntProgress(zone){
      return {kills:state.zoneKills[zone]??0,claimed:state.zoneHuntClaims.includes(zone),
        dropBonus:huntZoneBonus(state.zoneKills,zone),blockBonus:huntBlockBonus(accountVault?huntingUnlocks:Object.keys(state.zoneKills).filter(id=>state.zoneKills[id]>=2000),zone)};
    },
    claimHuntMilestone(zone){
      return changeMarket(draft=>{
        if(!validHuntZone(zone)||!(draft.zoneKills[zone]>=100))return {status:'invalid'};
        if(draft.zoneHuntClaims.includes(zone))return {status:'already'};
        const status=grantFeatureReward(draft,{gold:250,items:{enchant_dust:10}},{overflow:true});
        if(status==='success')draft.zoneHuntClaims=[...draft.zoneHuntClaims,zone];
        return {status};
      });
    },
    claimExpedition(){
      const info=accountVault?.expeditionClaim();
      if(!info)return {status:'notReady'};
      return changeMarket(draft=>({status:grantFeatureReward(draft,expeditionReward(info.run))}),
        next=>accountVault.commitExpeditionClaim(next,info));
    },
    get bounties(){return {...state.bounties};},
    acceptBounty(tier){
      if(!Object.hasOwn(MonsterTierConfig,tier))return {status:'invalid'};
      return changeMarket(draft=>{
        if(Object.hasOwn(draft.bounties,tier))return {status:'already'};
        draft.bounties={...draft.bounties,[tier]:0};return {status:'success'};
      });
    },
    recordBountyKill(mob,zone){
      const tier=monsterTier(mob),quota=MonsterTierConfig[tier].quota;
      if(!zone&&(!Object.hasOwn(state.bounties,tier)||state.bounties[tier]>=quota))return;
      const event={type:'kill',zone,tier,species:mob.ecologyElite??String(mob.id).replace(/-ecology-\d+-\d+$/u,'')};
      if(zone)onGuideEvent(event);
      changeMarket(draft=>{
        const count=draft.bounties[tier];
        const progressed=zone&&questEvent(draft,event);
        const guildCredit=zone&&guildKillPoints[tier]&&tier!==MonsterTier.WORLD_BOSS&&!mob.trainingDummy&&!mob.master&&!mob.regionEvent;
        if(guildCredit)draft.guild=recordGuildKill(cleanGuild(draft.guild,now()),event);
        if(count===undefined||count>=quota)return {status:progressed||guildCredit?'success':'stale'};
        draft.bounties={...draft.bounties,[tier]:count+1};return {status:'success'};
      });
    },
    claimBounty(tier){
      if(!Object.hasOwn(MonsterTierConfig,tier))return {status:'invalid'};
      const {quota,bountyGold,bountyXp}=MonsterTierConfig[tier];
      return changeMarket(draft=>{
        if(draft.bounties[tier]!==quota)return {status:'missing'};
        if(draft.wallet>maxCoinBalance-bountyGold)return {status:'capacity'};
        const bounties={...draft.bounties};delete bounties[tier];draft.bounties=bounties;
        draft.wallet+=bountyGold;
        const npc=draft.npcProgress;
        draft.npcProgress={...npc,xp:Math.min(maxCoinBalance,npc.xp+bountyXp)};
        return {status:'success',gold:bountyGold,xp:bountyXp};
      });
    },
    awardWorldChest(receipt,id,level,{guildCredit=false}={}){
      if(!validWorldReceipt(receipt)||!Object.hasOwn(worldCacheLoot,id)||!Number.isInteger(level)||level<1||level>70)return {status:'invalid'};
      return changeMarket(draft=>{
        if(draft.worldReceipts.includes(receipt))return {status:'already'};
        const count=1+(guildEffects(draft.guild.rank).chests??0);
        const stack=draft.bag.find(item=>item.id===id&&item.level===level);
        const space=roomForLoot(draft.bag,{id},stack,draft.bagCapacity),carried=Math.min(count,space);
        if(carried&&stack)stack.quantity+=carried;
        else if(carried)draft.bag.push({id,rarity:'legendary',level,quantity:carried});
        if(carried<count)draft.migrationWarehouse=[...draft.migrationWarehouse,{id,rarity:'legendary',level,quantity:count-carried}];
        const shards=id==='world_cache_gold'?3:id==='world_cache_silver'?2:1;
        grantFeatureReward(draft,{gold:0,items:{mythic_shard:shards}},{overflow:true});
        if(guildCredit){
          draft.guild={...creditGuildPoints(draft.guild,200),world:true};
          draft.civilizationReputation=addCivilizationReputation(draft.civilizationReputation,worldBossMapId,civilizationKillReputation.WORLD_BOSS);
        }
        draft.worldReceipts=[...draft.worldReceipts.slice(-127),receipt];
        return {status:'success'};
      });
    },
    openWorldChest(key){
      return changeMarket(draft=>{
        const item=draft.bag.find(stack=>lootStackKey(stack)===key);
        const cache=item&&worldCacheLoot[item.id];
        if(!cache)return {status:'empty'};
        const research=researchAt().loot??0;
        const coins=Math.round(cache.coins*(1+research));
        if(draft.wallet>maxCoinBalance-coins)return {status:'capacity'};
        item.quantity--;
        const award={id:'mythic_shard',quantity:cache.shards,level:1,rarity:'common'};
        const status=receiveTradeItem(draft,award,capacityAt);
        if(status)return {status};
        draft.wallet+=coins;
        return {status:'success',shards:cache.shards,coins};
      });
    },
    get npcQuest(){return state.npcProgress.quest;},
    get npcXp(){return state.npcProgress.xp;},
    redWater(){return state.bag.find(stack=>potionFamily(lootItems[stack.id])==='hp');},
    hasRescued(id){return state.npcProgress.rescued[id]>now();},
    marketRemaining(event,id){
      const offer=marketOffers.find(item=>item.id===id);
      const spent=state.npcProgress.markets[event.id]?.spent[id]??0;
      return offer&&event.expires>now()?offer.quantity-spent:0;
    },
    harborErrand(){
      return changeMarket(draft=>{
        const npc=cleanNpcProgress(draft.npcProgress,now());
        if(npc.quest==='done')return {status:'claimed'};
        if(!npc.quest){draft.npcProgress={...npc,quest:'active'};return {status:'success',step:'active'};}
        if(!spendItems(draft.bag,id=>id===harborQuest.item,harborQuest.quantity))return {status:'materials'};
        draft.wallet=Math.min(maxCoinBalance,draft.wallet+harborQuest.gold);
        draft.npcProgress={...npc,quest:'done',xp:Math.min(maxCoinBalance,npc.xp+harborQuest.xp)};
        return {status:'success',step:'done'};
      });
    },
    rescueScout(region,event){
      if(!fieldEventSchedule(region,now()).some(entry=>entry.id===event.id&&entry.kind==='scout'))return {status:'expired'};
      return changeMarket(draft=>{
        const npc=cleanNpcProgress(draft.npcProgress,now());
        if(Object.hasOwn(npc.rescued,event.id))return {status:'claimed'};
        if(!spendItems(draft.bag,id=>potionFamily(lootItems[id])==='hp',1))return {status:'potion'};
        const tier=region.core?.levels[0]??1, xp=65+tier*5,gold=48+tier*3;
        draft.wallet=Math.min(maxCoinBalance,draft.wallet+gold);
        draft.npcProgress={...npc,xp:Math.min(maxCoinBalance,npc.xp+xp),rescued:{...npc.rescued,[event.id]:event.expires}};
        questEvent(draft,{type:'rescue',zone:region.id});
        return {status:'success',xp,gold};
      });
    },
    buyBlackMarket(region,event,id){
      const offer=marketOffers.find(item=>item.id===id);
      if(!offer)return {status:'invalid'};
      if(!fieldEventSchedule(region,now()).some(entry=>entry.id===event.id&&entry.kind==='blackmarket'))return {status:'expired'};
      return changeMarket(draft=>{
        const npc=cleanNpcProgress(draft.npcProgress,now());
        const entry=npc.markets[event.id]??{expires:event.expires,spent:{}};
        const spent=entry.spent[id]??0;
        if(spent>=offer.quantity)return {status:'soldOut'};
        if(draft.wallet<offer.price)return {status:'funds'};
        if(bagWeight(draft.bag)+itemWeight(id)>capacityAt()+1e-9)return {status:'weight'};
        draft.wallet-=offer.price;grantItem(draft.bag,id,1);
        draft.npcProgress={...npc,markets:{...npc.markets,[event.id]:{...entry,spent:{...entry.spent,[id]:spent+1}}}};
        return {status:'success'};
      });
    },
    openEpicCache(role){return openEquipmentCache(role,'epic','epic_cache');},
    openVillageCache(role,id='village_siege_cache'){
      return lootItems[id]?.effect==='village_cache'?openEquipmentCache(role,'rare',id):{status:'invalid'};
    },
    reforgeGear(uid,locked){
      return changeMarket(draft=>{
        const stack=draft.bag.find(item=>item.uid===uid);
        if(!stack||EquipmentRarity[stack.rarity].affixes<1)return {status:'missing'};
        if(locked&&(stack.affixes.length<2||!stack.affixes.some(affix=>affix.id===locked)))return {status:'invalid'};
        const price=65+stack.tier*15, powder=1+stack.tier;
        if(draft.wallet<price)return {status:'funds'};
        if(!spendItems(draft.bag,id=>id==='enchant_dust',powder))return {status:'materials'};
        draft.wallet-=price;
        Object.assign(stack,EquipmentGenerator.reforge(stack,locked,random));
        return {status:'success'};
      });
    },
    exchangeTomePages(tomeId){
      const tome=getTome(tomeId);
      if(!tome)return {status:'invalid'};
      return changeMarket(draft=>{
        if(!spendItems(draft.bag,id=>lootItems[id]?.kind==='tomePage'&&id!==tome.page,3))return {status:'materials'};
        grantItem(draft.bag,tome.page,1);
        return {status:'success'};
      });
    },
    canChangeSkillPreset(){return canApplyEquipmentPreset();},
    get tomeLibrary(){return cleanTomeLibrary(state.unlockedTomes,state.equippedTomeSlots,Infinity,Boolean(researchAt().extraTome));},
    get tomeRequirements(){return tomeSlotsFor(Boolean(researchAt().extraTome));},
    learnTome(id){
      const tome=getTome(id);
      if(!tome)return {status:'invalid'};
      return changeMarket(draft=>{
        if(Object.hasOwn(draft.unlockedTomes,id))return {status:'known'};
        if(!spendItems(draft.bag,key=>key===tome.book,1))return {status:'missing'};
        draft.unlockedTomes={...draft.unlockedTomes,[id]:1};
        return {status:'success',rank:1};
      });
    },
    upgradeTome(id,expected){
      const tome=getTome(id);
      if(!tome)return {status:'invalid'};
      return changeMarket(draft=>{
        const rank=draft.unlockedTomes[id];
        if(!rank)return {status:'missing'};
        if(rank!==expected)return {status:'stale'};
        const cost=tomeUpgradeCosts[rank];
        if(!cost)return {status:'max'};
        if(draft.wallet<cost.gold)return {status:'funds'};
        if(!spendItems(draft.bag,key=>key===tome.page,cost.pages))return {status:'pages'};
        draft.wallet-=cost.gold;
        draft.unlockedTomes={...draft.unlockedTomes,[id]:rank+1};
        return {status:'success',rank:rank+1};
      });
    },
    equipTome(slot,id){
      const {level,safe}=tomeContextAt();
      if(!safe)return {status:'unsafe'};
      const requirements=tomeSlotsFor(Boolean(researchAt().extraTome));
      if(!Number.isInteger(slot)||slot<0||slot>=requirements.length)return {status:'invalid'};
      if(level<requirements[slot])return {status:'locked'};
      return changeMarket(draft=>{
        if(id!==null&&(!getTome(id)||!Object.hasOwn(draft.unlockedTomes,id)))return {status:'missing'};
        const slots=cleanTomeLibrary(draft.unlockedTomes,draft.equippedTomeSlots,level,requirements.length>4).equippedTomeSlots;
        if(slots[slot]===id)return {status:'stale'};
        const prior=id===null?-1:slots.indexOf(id);
        if(prior>=0)slots[prior]=slots[slot];
        slots[slot]=id;
        draft.equippedTomeSlots=slots;
        return {status:'success'};
      });
    },
    get revision() { return revision; },
    get hardRules(){return {...state.hardRules,achievements:{...state.hardRules.achievements}};},
    hasteStages(){
      const stamp=now(),rules=state.hardRules;
      return (rules.swiftUntil>stamp ? hasteStages.first : 0)|(rules.braveUntil>stamp ? hasteStages.second : 0);
    },
    settleAbsence(regionId,{safe,level,experience,coin,material,huntEfficiency=1}){
      return changeMarket(draft=>{
        const stamp=now(),rules=draft.hardRules;
        const killRate=rules.onlineHuntMs>=60_000?Math.min(30,rules.onlineHuntKills*60_000/rules.onlineHuntMs):2;
        const rewards=offlineRewards(rules.offlineAt?stamp-rules.offlineAt:0,{
          safe:safe||rules.offlineHunt!==regionId,level,killRate:killRate*huntEfficiency,experience,coin,material});
        draft.hardRules={...replenishVitality(rules,stamp,safe),offlineAt:stamp,offlineHunt:''};
        if(rewards.kills){
          draft.wallet=Math.min(maxCoinBalance,draft.wallet+rewards.gold);
          draft.npcProgress={...draft.npcProgress,xp:Math.min(Number.MAX_SAFE_INTEGER,draft.npcProgress.xp+rewards.xp)};
          const id='enchant_dust', capacity=Math.max(0,capacityAt()-bagWeight(draft.bag));
          const dust=draft.bag.find(row=>row.id===id&&row.level===1&&row.rarity==='common');
          rewards.material=Math.min(rewards.material,Math.floor(capacity/itemWeight(id)),roomForLoot(draft.bag,{id},dust,slotLimit()));
          if(rewards.material)grantItem(draft.bag,id,rewards.material);
          draft.hardRules=incrementAchievement(draft.hardRules,'offlineClaims');
        }
        return {status:'success',...rewards};
      });
    },
    stampAdventure(regionId,safe,hunting){
      const stamp=now();
      return changeMarket(draft=>{
        const rules=draft.hardRules, elapsed=rules.offlineHunt===regionId&&hunting?Math.min(45_000,Math.max(0,stamp-rules.offlineAt)):0;
        const reset=rules.onlineHuntMs+elapsed>3_600_000;
        draft.hardRules={...replenishVitality(rules,stamp,safe),offlineAt:stamp,offlineHunt:hunting?regionId:'',
          onlineHuntMs:reset?elapsed:rules.onlineHuntMs+elapsed,onlineHuntKills:reset?0:rules.onlineHuntKills};
        return {status:'success'};
      });
    },
    settlePlayerConduct(update){
      return changeMarket(draft=>{
        draft.hardRules=update(draft.hardRules);
        return {status:'success',alignment:draft.hardRules.alignment};
      });
    },
    donateForAbsolution(){
      return changeMarket(draft=>{
        if(draft.hardRules.alignment>=0)return {status:'neutral'};
        if(draft.wallet<penitence.cost)return {status:'funds'};
        draft.wallet-=penitence.cost;
        draft.hardRules=incrementAchievement({...draft.hardRules,
          alignment:Math.min(0,draft.hardRules.alignment+penitence.alignment)},'penitences');
        return {status:'success',alignment:draft.hardRules.alignment};
      });
    },
    forgeSilverWeapon(roleId){
      if(!getHeroRole(roleId)||accountVault&&accountVault.data.classId!==roleId||!smithContextAt())return {status:'forge'};
      return changeMarket(draft=>{
        const uid=draft.equipped[roleId]?.weapon;
        const item=uid&&draft.bag.find(stack=>stack.uid===uid);
        if(!item||equipmentItems[item.id]?.slot!=='weapon'||item.favoriteLocked||item.weaponMaterial)return {status:'weapon'};
        if(draft.wallet<120)return {status:'funds'};
        if(!spendItems(draft.bag,id=>id==='moonlit_silver_ore',6))return {status:'materials'};
        item.weaponMaterial='silver';draft.wallet-=120;
        questEvent(draft,{type:'silver'});
        return {status:'success'};
      });
    },
    prayAtPantheon(){
      return changeMarket(draft=>{
        const stamp=now(), rules=replenishVitality(draft.hardRules,stamp,true);
        if(rules.pantheonPrayerAt&&stamp-rules.pantheonPrayerAt<pantheonPrayer.cooldown)return {status:'cooldown'};
        const restored=Math.min(pantheonPrayer.vitality,vitalityCap-rules.vitality);
        if(!restored)return {status:'full'};
        draft.hardRules={...rules,vitality:rules.vitality+restored,pantheonPrayerAt:stamp};
        return {status:'success',restored};
      });
    },
    useSwiftness(key,role){
      return changeMarket(draft=>{
        const stack=draft.bag.find(row=>lootStackKey(row)===key);
        if(!stack||lootItems[stack.id]?.effect!=='swiftness')return {status:'invalid'};
        if(stack.id==='brave_draught'&&role?.distance!=='近距離'||stack.id==='ranger_biscuit'&&role?.id!=='archer')return {status:'role'};
        const field=stack.id==='swift_draught'?'swiftUntil':'braveUntil';
        draft.hardRules={...draft.hardRules,[field]:now()+300_000};
        stack.quantity--;
        return {status:'success'};
      });
    },
    spendSilverArrow(){
      return changeMarket(draft=>({status:spendItems(draft.bag,id=>id==='silver_arrows',1)?'success':'missing'})).status==='success';
    },
    recordAdventureKill(mob,region){
      const stamp=now(),aligned=replenishVitality(state.hardRules,stamp,false);
      const blessed=aligned.vitality>0;
      const alignment=cleanAlignment(aligned.alignment+(monsterAlignment[monsterTier(mob)]??10));
      const next=incrementAchievement({...aligned,vitality:Math.max(0,aligned.vitality-1),alignment,
        onlineHuntKills:Math.min(3600,aligned.onlineHuntKills+Number(huntingAt()))},'kills');
      const hardRules=mob.rank==='boss'?incrementAchievement(next,'bosses'):next;
      if(wildHuntZone(region)&&!mob.treasureBeast&&!mob.trainingDummy&&!mob.localRival&&!mob.master&&!mob.regionEvent){
        const tier=monsterTier(mob);
        const civilizationReputation=tier===MonsterTier.WORLD_BOSS?state.civilizationReputation:
          addCivilizationReputation(state.civilizationReputation,region.id,civilizationKillReputation[tier]);
        const id=region.id, kills=Math.min(1_000_000,(state.zoneKills[id]??0)+1);
        const zoneKills={...state.zoneKills,[id]:kills};
        const type=monsterTier(mob)==='ELITE'?'elite':'kill';
        const handoverEvents=advanceHandover(state.handoverEvents,type,stamp);
        if(kills===2000&&accountVault&&!huntingUnlocks.includes(id)){
          try{
            const unlock=accountVault.huntingMilestones, zones=cleanHuntZones([...unlock.zones,id]);
            if(commit({...state,zoneKills,hardRules,handoverEvents,civilizationReputation},null,next=>accountVault.commitHuntingMilestone(next,zones,unlock.revision))){
              huntingUnlocks=zones;return blessed;
            }
          }catch{ /* Retain the pending milestone until the next kill. */ }
          zoneKills[id]=1999;
        }
        state={...state,zoneKills,hardRules,handoverEvents,civilizationReputation};
      }else state={...state,hardRules};
      save();
      return blessed;
    },
    isNemesis(region,mob){
      return state.nemesis?.region===region&&state.nemesis.id===mob.id&&state.nemesis.tier===mob.tier;
    },
    claimNemesis(region,mob){
      const target=nemesisCandidate(region,mob);
      if(!target)return {status:'invalid'};
      return changeMarket(draft=>{
        if(draft.nemesis?.region!==region||draft.nemesis.id!==target.id||draft.nemesis.tier!==target.tier)return {status:'missing'};
        const dust=nemesisDust(target.tier);
        const status=grantFeatureReward(draft,{gold:0,items:{enchant_dust:dust}},{overflow:true});
        if(status==='success')draft.nemesis=null;
        return {status,dust};
      });
    },
    deathDrop(region,point,canLand,write,nemesis){
      return changeMarket(draft=>{
        const killer=cleanNemesis(nemesis);
        if(killer?.region===region)draft.nemesis=killer;
        const rules=deathConsequence(draft.hardRules.alignment);
        draft.hardRules=incrementAchievement(draft.hardRules,'deaths');
        const worn=equippedIds(draft.equipped);
        for(const stack of draft.bag)if(worn.has(stack.uid))stack.durability=Math.max(0,(stack.durability??100)-12);
        if(random()>=rules.dropChance)return {status:'success',count:0,drops:[]};
        const available=draft.bag.filter(row=>!row.favoriteLocked&&!soulbound(row)&&!isBossManuscript(row.id)&&
          (rules.materialOnly?lootItems[row.id]?.kind==='material':Boolean(lootItems[row.id])));
        const count=Math.min(available.length,1+Math.floor(random()*rules.maxDrops));
        if(!count)return {status:'success',count,drops:[]};
        const positions=scatterDrop(point,count,canLand);
        const drops=[];
        draft.ground=draft.ground.slice();
        const stamp=now(),token=instance+'-death-'+(++serial);
        for(let i=0;i<count;i++){
          const index=Math.min(available.length-1,Math.floor(random()*available.length));
          const [stack]=available.splice(index,1);
          const dropped={...stack,quantity:1};
          drops.push({name:lootItems[stack.id].name+(stack.enchant?' +'+stack.enchant:''),
            worn:Boolean(stack.uid&&Object.values(draft.equipped).some(items=>Object.values(items).includes(stack.uid)))});
          stack.quantity--;
          if(stack.uid)for(const items of Object.values(draft.equipped))
            for(const slot of Object.keys(items))if(items[slot]===stack.uid)delete items[slot];
          draft.ground.push({...positions[i],id:token+'-'+i,region,source:'死亡掉落',
            from:{x:point.x,y:point.y},fellAt:stamp,items:[dropped]});
        }
        return {status:'success',count,drops};
      },write);
    },
    paySanctuaryPrayer(fee,write){
      return changeMarket(draft=>{
        if(draft.wallet<fee)return {status:'funds'};
        draft.wallet-=fee;
        return {status:'success'};
      },write);
    },
    now,
    regionalClaimed(key){return state.regionalClaims?.day===regionalDay(now())&&state.regionalClaims.ids.includes(key);},
    claimRegionalProp(key,region,point,level=1,reward=false){
      return changeMarket(draft=>{
        const stamp=now(),claims=cleanRegionalClaims(draft.regionalClaims,stamp);
        if(claims.ids.includes(key))return {status:'claimed'};
        draft.regionalClaims={day:claims.day,ids:[...claims.ids,key]};
        if(reward){
          const items=[{id:currencyId,rarity:'common',level:1,quantity:35+Math.floor(level*3.5)},
            {id:'enchant_dust',rarity:'common',level:1,quantity:3+Math.floor(level/8)}];
          draft.ground=[...draft.ground,{...point,id:instance+'-regional-'+(++serial),region,
            source:'古代封印石棺',from:{...point},fellAt:stamp,items}];
        }
        return {status:'success'};
      });
    },
    clearRiftDrops(region){
      if(state.ground.some(drop=>drop.region===region)){
        state={...state,ground:state.ground.filter(drop=>drop.region!==region)};save();
      }
    },
    refresh: updateFromStorage,
    drop(mob,region,point,roleId,luck=0,heroLevel,canLand,blessed=false,regionData=null,regionalOdds=1) {
      const life = mob.lootLife ?? 0;
      if (mob.hp !== 0 || defeated.get(mob) === life) return null;
      defeated.set(mob, life);
      const stamp = now(), kind=['normal','elite'].includes(lootRank(mob))?'field':'boss';
      const key=!mob.regionEvent&&!mob.treasureBeast&&roleId&&Number.isFinite(heroLevel)&&mob.level>=heroLevel-5?roleId+':'+kind:null;
      const rule=pityRules[kind], missed=key?(state.pity[key]??0):0;
      const pity=key&&missed>=rule.starts?{
        floor:rule.floor,force:missed+1>=rule.guaranteed,bonus:.045*(missed-rule.starts+1),
      }:null;
      const token=instance+'-'+(++serial);
      const research=researchAt();
      const level=Math.max(1,mob.level??1);
      const row=(id,quantity)=>({id,quantity,level:1,rarity:'common'});
      const rewards=mob.regionEvent==='guardian'?regionalGuardReward(mob,region,roleId,random):
        mob.regionEvent==='coin'?[row(currencyId,20+level*3),row('enchant_dust',2+Math.floor(level/12))]:
        mob.regionEvent==='book'?[row(currencyId,12+level),row('enchant_dust',2),row('tome_page_swift_art',1)]:null;
      const items=(rewards??(mob.treasureBeast?treasureRewards(random,region):
        rollLoot(mob,random,region,roleId,luck,pity,research.loot??0,blessed,regionData,research.materialYield,
          {collectionCoin:collection.stats.coin,huntOdds:huntZoneBonus(state.zoneKills,region),regionalOdds,guild:guildEffects(state.guild.rank),reputationDrop:civilizationStanding(state.civilizationReputation,worldBlockId(region)).drop}))).map(item=>
        equipmentItems[item.id]?EquipmentGenerator.generate(item.id,item.level,item.rarity,{random,role:roleId,
          civilizationBlock:legacyWorldBlockId(region),civilizationChance:mob.rank==='boss'?.65:monsterTier(mob)==='ELITE'?.3:0}):item);
      const pityCounters={...state.pity};
      if(key){
        if(pityMaterial(items,rule))delete pityCounters[key];
        else pityCounters[key]=Math.min(rule.guaranteed-1,missed+1);
      }
      const fall={id:token,region,x:point.x,y:point.y,source:mob.name,fellAt:stamp,items};
      const positions=scatterDrop(point,items.length,canLand);
      const ground=state.ground.filter(drop=>drop.fellAt+disappearMs>stamp);
      for(const [i,item] of items.entries())ground.push({...fall,...positions[i],id:token+'-'+i,
        from:{x:point.x,y:point.y},items:[item]});
      state={...state,ground,pity:pityCounters};
      save();
      const cues=items.map(lootDropCue);
      const sound=['collectionTrophy','mythic','legendary','lootBook','lootScroll','epic','rare'].find(cue=>cues.includes(cue));
      if(sound)onDropSound(sound);
      const rare=items.filter(rareDropStyle);
      if(rare.length)onRareDrop({source:mob.name,items:rare});
      return fall;
    },
    ground(region) {
      const cutoff = now() - disappearMs;
      return state.ground.filter(drop => drop.region === region && drop.fellAt > cutoff);
    },
    collect(region,hero) {
      const stamp=now(),collected=[],flights=[];
      let full=false;
      if(!state.ground.some(drop=>nearby(drop,region,hero,stamp)))return {items:collected,flights,full};
      let room=Math.max(0,capacityAt()-bagWeight(state.bag));
      const draft=marketDraft(state),research=researchAt(),salvageGrade=state.filters.salvage;
      const slotCap=slotLimit(),role=roleAt();
      draft.ground=state.ground.flatMap(drop=>{
        if(!nearby(drop,region,hero,stamp))return [drop];
        const remaining=[];
        for(const item of drop.items){
          const rarity=lootRarities.indexOf(item.rarity);
          const info=lootItems[item.id];
          const filteredBook=!state.filters.offClassBooks&&role&&info.role&&info.role!==role&&Boolean(info.bookTier);
          const recoverPages=filteredBook&&['starter','basic'].includes(info.bookTier);
          const allowed=info.kind==='collection'||filteredBook||matchesFilter(item,state.filters)||questPickup(item,region);
          const salvage=Boolean(!allowed&&salvageGrade&&equipmentItems[item.id]&&item.uid&&!item.enchant&&!item.favoriteLocked&&
            (rarity===0||rarity===1&&salvageGrade==='uncommon'));
          if(!salvage&&!allowed){remaining.push(item);continue;}
          const weight=itemWeight(item.id);
          let quantity=salvage?1:isPotion(item.id)?Math.min(Math.floor((room+1e-9)/weight),item.quantity):item.quantity;
          if(!quantity){remaining.push(item);continue;}
          const picked=salvage?{id:'enchant_dust',rarity:'common',level:1,
            quantity:salvagePowder(item,rarity,(research.salvage??0)+(research.autoSalvage ? .25 : 0))}:
            recoverPages?{id:'universal_skill_page',rarity:'common',level:1,quantity}:
            duplicateTomePages({...item,quantity},draft.unlockedTomes);
          if(picked.id===currencyId)draft.wallet=Math.min(maxCoinBalance,draft.wallet+picked.quantity);
          else{
            const stack=draft.bag.find(entry=>lootStackKey(entry)===lootStackKey(picked));
            const merges=stack&&!picked.uid;
            const space=Math.min(roomForLoot(draft.bag,picked,merges?stack:null,slotCap),maxCoinBalance-(stack?.quantity??0));
            if(space<picked.quantity){
              full=true;
              if(!space||salvage){remaining.push(item);continue;}
              picked.quantity=quantity=space;
            }
            if((salvage||recoverPages)&&itemWeight(picked.id)*picked.quantity>room+1e-9){remaining.push(item);continue;}
            if(merges)stack.quantity+=picked.quantity;
            else if(!stack)draft.bag.push({...picked});
          }
          collected.push(picked);
          flights.push({x:drop.x,y:drop.y,rarity:item.rarity});
          if(quantity<item.quantity)remaining.push({...item,quantity:item.quantity-quantity});
          room=Math.max(0,room-itemWeight(picked.id)*picked.quantity);
        }
        return remaining.length?[{...drop,items:remaining}]:[];
      });
      if(collected.length)questEvent(draft,{type:'pickup',zone:region});
      if(collected.length){
        if(!commit(draft))return {items:[],flights:[],full};
        onGuideEvent({type:'pickup',zone:region});
      }
      return {items:collected,flights,full};
    },
    forgeEquipment(id,tier){
      const recipe=this.forgeQuote(id,tier);
      if(!recipe||!accountVault)return {status:'invalid'};
      const role=accountVault.data.classId;
      if(equipStatus(recipe.item,{},role,Infinity)!=='success')return {status:'class'};
      if(!smithContextAt())return {status:'forge'};
      if(gearLevelAt(role)<recipe.requiredLevel)return {status:'level'};
      return changeMarket(draft=>{
        const quote=civilizationForgeQuote(equipmentBlueprint(id,tier),draft.civilizationReputation);
        if(draft.wallet<quote.fee)return {status:'funds'};
        for(const material of recipe.materials)
          if(!spendItems(draft.bag,id=>id===material.id,material.count))return {status:'materials'};
        const gear=EquipmentGenerator.generate(id,recipe.requiredLevel,recipe.rarity,{random,role:accountVault.data.classId,forge:true,
          civilizationBlock:legacyContentBlocks[Math.min(3,tier-3)]?.id,civilizationChance:1});
        if(!gear)return {status:'invalid'};
        draft.bag.push(gear);draft.wallet-=quote.fee;
        questEvent(draft,{type:'forge',tier});
        if(tier===6&&gear.rarity==='mythic')questEvent(draft,{type:'mythic'});
        if(bagWeight(draft.bag)>Math.max(capacityAt(),bagWeight(state.bag))+1e-9)return {status:'weight'};
        return {status:'success',gear};
      });
    },
    expansionQuote(kind,count){
      const limit=kind==='bag'?state.bagCapacity:this.warehouseSize;
      return storageExpansion(kind,limit,count);
    },
    expandStorage(kind,count,expectedLimit){
      const stored=canSync?fetch():null;
      if(stored)state=stored;
      let shared;
      try{if(kind==='warehouse'&&accountVault)shared=accountVault.sharedStorage;}
      catch{return {status:'storage'};}
      const limit=kind==='bag'?state.bagCapacity:shared?.capacity??state.warehouseCapacity;
      if(limit!==expectedLimit)return {status:'stale'};
      const quote=storageExpansion(kind,limit,count);
      if(!quote)return {status:'invalid'};
      if(state.wallet<quote.cost)return {status:'funds'};
      const next={...state,wallet:state.wallet-quote.cost};
      if(kind==='bag'){next.bagCapacity=quote.limit;questEvent(next,{type:'bag',amount:quote.limit-limit});}
      else if(!shared)next.warehouseCapacity=quote.limit;
      const transaction=shared?{items:shared.items,revision:shared.revision,capacity:quote.limit}:null;
      return commit(next,transaction)?{status:'success',...quote}:{status:'storage'};
    },
    craftStock(output) {
      const recipe=Object.hasOwn(supplyRecipes,output)?supplyRecipes[output]:null;
      return recipe?.map(({needed,name,test})=>({needed,name,test,owned:state.bag.reduce(
        (total,stack)=>total+(test(stack.id)?stack.quantity:0),0)}))??[];
    },
    craftSupply(output,bonus=0,role,{workshop=false}={}) {
      if(!workshop)return {status:'invalid'};
      if(output===statResetRules.potion&&role!=='alchemist')return {status:'class'};
      const recipe=Object.hasOwn(supplyRecipes,output)?supplyRecipes[output]:null;
      if(!recipe)return {status:'invalid'};
      const stored=canSync?fetch():null;
      if(stored)state=stored;
      const bag=state.bag.map(stack=>({...stack}));
      for(const {needed,test} of recipe){
        const supplies=bag.filter(stack=>test(stack.id)).sort((a,b)=>
          lootRarities.indexOf(a.rarity)-lootRarities.indexOf(b.rarity)||a.level-b.level);
        let remaining=needed;
        for(const stack of supplies){
          const taken=Math.min(remaining,stack.quantity);
          stack.quantity-=taken;
          remaining-=taken;
          if(!remaining)break;
        }
        if(remaining)return {status:'materials'};
      }
      const chance=Number.isFinite(bonus)?Math.min(.65,Math.max(0,bonus)):0;
      const quantity=1+Number(random()<chance);
      const produced={id:output,rarity:'common',level:1,quantity};
      const previous=bag.find(stack=>lootStackKey(stack)===lootStackKey(produced));
      if(previous){
        if(previous.quantity>maxCoinBalance-quantity)return {status:'capacity'};
        previous.quantity+=quantity;
      }else bag.push(produced);
      if(bagWeight(bag)>Math.max(capacityAt(),bagWeight(state.bag))+1e-9)return {status:'weight'};
      return commit({...state,bag:bag.filter(stack=>stack.quantity>0)})?{status:'success',quantity}:{status:'storage'};
    },
    purchase(offer,quantity,{npc,region,role}={}) {
      const item = offer?.item;
      if (!item || lootItems[item.id] !== item || item.bossOnly || (!['consumable','manual'].includes(item.kind)&&item.id!=='expedition_pass') ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > shopMaxQuantity ||
        !Number.isSafeInteger(offer.unitPrice) || offer.unitPrice < 1) return 'invalid';
      if(item.kind==='manual'&&(npc?.id!=='merchant'||region?.id!=='core-harbor'||harborSkillBookPrice(role,item)!==offer.unitPrice))
        return 'invalid';
      const cost = offer.unitPrice * quantity;
      if (!Number.isSafeInteger(cost)) return 'invalid';
      const stored = canSync ? fetch() : null;
      if (stored) state = stored;
      if (cost > state.wallet) return 'funds';
      if(bagWeight(state.bag)+itemWeight(item.id)*quantity>capacityAt()+1e-9)return 'weight';
      const purchase = { id: item.id, rarity: item.rarity ?? 'common', quantity, level: item.level ?? 1 };
      const stack = findStack(purchase);
      if (stack && stack.quantity > maxCoinBalance - quantity) return 'capacity';
      const bag=stack?state.bag.map(entry=>entry===stack?{...entry,quantity:entry.quantity+quantity}:entry):[...state.bag,purchase];
      if(!fitsBag({bag}))return 'capacity';
      const next={...state,bag,wallet:state.wallet-cost};
      if(item.kind==='manual')questEvent(next,{type:'book'});
      if(!commit(next))return 'storage';
      if(item.kind==='manual')onGuideEvent({type:'book',skillId:item.skillId});
      return 'success';
    },
    sell(npc, region, key, quantity) {
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > shopMaxQuantity) return { status: 'invalid' };
      const stored = canSync ? fetch() : null;
      if (stored) state = stored;
      const index = state.bag.findIndex(item => lootStackKey(item) === key);
      const stack = state.bag[index];
      if (!stack || stack.quantity < quantity) return { status: 'quantity' };
      if(stack.favoriteLocked)return {status:'locked'};
      const offer = shopBuyback(npc, region, stack);
      if (!offer) return { status: 'unavailable' };
      const proceeds = offer.unitPrice * quantity;
      if (!Number.isSafeInteger(proceeds) || state.wallet > maxCoinBalance - proceeds) return { status: 'capacity' };
      const bag=state.bag.map((item,i)=>i===index?{...item,quantity:item.quantity-quantity}:item).filter(item=>item.quantity>0);
      return commit({...state,bag,wallet:state.wallet+proceeds})?{status:'success',proceeds}:{status:'storage'};
    },
    resupplyHunt(targets,offers){
      const stored=canSync?fetch():null;
      if(stored)state=stored;
      let shared;
      try{shared=accountVault?.sharedStorage;}catch{return {status:'storage'};}
      const warehouse=[...(shared?.items??state.warehouse)];
      const draft=marketDraft(state);
      const salvageGrade=state.filters.salvage;
      if(salvageGrade==='common'||salvageGrade==='uncommon'){
        const salvage=bulkGear(draft,'dismantle',lootRarities,salvageGrade,false,researchAt().salvage);
        if(salvage.status==='capacity')return {status:'walletFull'};
        if(!['success','empty'].includes(salvage.status))return salvage;
      }
      const transfer=storeMaterials(draft.bag.filter(stack=>stack.quantity>0),warehouse,shared?.capacity??state.warehouseCapacity);
      draft.bag=transfer.bag;
      const purchased={};
      for(const [kind,id] of [['hp','red_potion'],['mp','blue_potion']]){
        const owned=draft.bag.reduce((total,stack)=>total+(potionFamily(lootItems[stack.id])===kind?stack.quantity:0),0);
        const count=Math.max(0,targets[kind]-owned);
        const offer=offers.find(row=>row.item?.id===id);
        if(!count)continue;
        if(!offer)return {status:'merchant'};
        const price=count*offer.unitPrice;
        if(draft.wallet<price)return {status:'coins'};
        draft.wallet-=price;
        grantItem(draft.bag,id,count);
        purchased[kind]=count;
      }
      if(!fitsBag(draft)||!draft.bag.every(validItem))return {status:'capacity'};
      if(bagWeight(draft.bag)>=capacityAt()*autoReturnLoadRatio)return {status:'weight'};
      if(!shared)draft.warehouse=warehouse;
      if(!commit(draft,shared&&transfer.groups?{items:warehouse,revision:shared.revision}:null))return {status:'storage'};
      return {status:'success',moved:transfer.moved,purchased};
    },
    depositMaterials() {
      const stored=canSync?fetch():null;
      if(stored)state=stored;
      let shared;
      try{shared=accountVault?.sharedStorage;}catch{return {status:'storage'};}
      const warehouse=[...(shared?.items??state.warehouse)];
      const limit=shared?.capacity??state.warehouseCapacity;
      const {bag,moved,groups,remaining}=storeMaterials(state.bag,warehouse,limit);
      if(!groups)return {status:remaining?'full':'empty',remaining};
      const next={...state,bag,warehouse:shared?state.warehouse:warehouse};
      const transfer=shared?{items:warehouse,revision:shared.revision}:null;
      return commit(next,transfer)?{status:'success',moved,groups,remaining}:{status:'storage'};
    },
    transferWarehouse(direction, key, quantity) {
      if ((!['deposit','withdraw','migration'].includes(direction)&&!(direction==='legacy'&&accountVault)) ||
        !Number.isSafeInteger(quantity) || quantity < 1) return { status: 'invalid' };

      const stored = canSync ? fetch() : null;
      if (stored) state = stored;
      const withdrawing=direction!=='deposit',migration=direction==='migration';
      const useShared=Boolean(accountVault&&['deposit','withdraw'].includes(direction));
      let shared;
      try{if(useShared)shared=accountVault.sharedStorage;}catch{return {status:'storage'};}
      const vault=migration?state.migrationWarehouse:shared?.items??state.warehouse;
      const source=withdrawing?vault:state.bag;
      const target=withdrawing?state.bag:vault;
      const sourceIndex = source.findIndex(item => lootStackKey(item) === key);
      const stack = source[sourceIndex];
      if (!stack || stack.quantity < quantity) return { status: 'quantity' };
      if(!withdrawing&&stack.uid&&equippedIds(state.equipped).has(stack.uid))return {status:'equipped'};
      const targetIndex = target.findIndex(item => lootStackKey(item) === key);
      const targetStack = target[targetIndex];
      if(stack.uid&&target.some(item=>item.uid===stack.uid||item.uuid&&item.uuid===stack.uuid))return {status:'duplicate'};
      if(!withdrawing&&!targetStack&&target.length>=(shared?.capacity??state.warehouseCapacity))return {status:'full'};
      if (targetStack && targetStack.quantity > Number.MAX_SAFE_INTEGER - quantity) return { status: 'capacity' };

      const fee=withdrawing&&!migration&&!accountVault?warehouseWithdrawalFee:0;
      if (state.wallet < fee) return { status: 'funds' };
      if(withdrawing&&bagWeight(state.bag)+itemWeight(stack.id)*quantity>capacityAt()+1e-9)return {status:'weight'};
      const remaining = stack.quantity - quantity;
      const nextSource = source.slice();
      if (remaining) nextSource[sourceIndex] = { ...stack, quantity: remaining };
      else nextSource.splice(sourceIndex, 1);
      const nextTarget = target.slice();
      if (targetStack) nextTarget[targetIndex] = { ...targetStack, quantity: targetStack.quantity + quantity };
      else nextTarget.push({ ...stack, quantity });

      const next = {
        ...state,
        wallet: state.wallet - fee,
        bag: withdrawing ? nextTarget : nextSource,
        warehouse: useShared||migration?state.warehouse:withdrawing?nextSource:nextTarget,
        migrationWarehouse:migration?nextSource:state.migrationWarehouse,
      };
      if(!fitsBag(next))return {status:'capacity'};
      return commit(next,useShared?{items:withdrawing?nextSource:nextTarget,revision:shared.revision}:null)?
        {status:'success',fee}:{status:'storage'};
    },
    payTravelFare(fee) {
      if (!Number.isSafeInteger(fee) || fee < 1) return 'invalid';
      const stored = canSync ? fetch() : null;
      if (stored) state = stored;
      if (state.wallet < fee) return 'funds';
      return commit({ ...state, wallet: state.wallet - fee }) ? 'success' : 'storage';
    },
    saveBookmark(point, label) {
      const name = bookmarkName(label);
      if (!name || !isBookmarkPoint(point)) return 'invalid';
      const stored = canSync ? fetch() : null;
      if (stored) state = stored;
      const key = bookmarkKey(point);
      const bookmarks = state.bookmarks.slice();
      const index = bookmarks.findIndex(entry => bookmarkKey(entry) === key);
      const entry = { region: point.region, x: point.x, y: point.y, name };
      if (index >= 0) bookmarks[index] = entry;
      else {
        if (bookmarks.length >= bookmarkLimit) return 'full';
        bookmarks.push(entry);
      }
      return commit({ ...state, bookmarks }) ? 'success' : 'storage';
    },
    removeBookmark(key) {
      const stored = canSync ? fetch() : null;
      if (stored) state = stored;
      const bookmarks = state.bookmarks.filter(entry => bookmarkKey(entry) !== key);
      if (bookmarks.length === state.bookmarks.length) return 'unavailable';
      return commit({ ...state, bookmarks }) ? 'success' : 'storage';
    },
    consumeTravelScroll(key, itemId, destinationKey) {
      const stored = canSync ? fetch() : null;
      if (stored) state = stored;
      const index = state.bag.findIndex(item => lootStackKey(item) === key);
      const stack = state.bag[index];
      if (!stack || stack.id !== itemId || !lootItems[itemId].travel) return 'unavailable';
      if (lootItems[itemId].travel === 'bookmark' && !state.bookmarks.some(point => bookmarkKey(point) === destinationKey)) return 'location';
      const bag = state.bag.slice();
      if (stack.quantity === 1) bag.splice(index, 1);
      else bag[index] = { ...stack, quantity: stack.quantity - 1 };
      return commit({ ...state, bag }) ? 'success' : 'storage';
    },
    consume(key, effect) {
      const index = state.bag.findIndex(stack => lootStackKey(stack) === key);
      if (index < 0) return false;
      const stack = state.bag[index], item = lootItems[stack.id];
      if (item.kind !== 'consumable' || !effect(item)) return false;
      if (--stack.quantity === 0) state.bag.splice(index, 1);
      save();
      return true;
    },
  };
}

