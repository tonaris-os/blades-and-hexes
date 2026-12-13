import { passiveEffectsFor,passivesFor,skillsFor,starterSkillsFor,taoistSummon } from './map-hero-skills.js';
import { manualBonuses } from './map-skill-manuals.js';

import { allTomes,tomeBonuses,tomeMaxRank } from './map-universal-tomes.js';
import { EquipmentRarity,equipmentBonus,gearTemplate,mythicPolymorph,tierOf } from './map-equipment-system.js';
import { maxEnchant,safeEnchant } from './map-equipment-rules.js';
import { equipmentAppearance } from './map-equipment-appearance.js';
import { accuracyFromDexterity,armorBreakFromStrength,attackSpeedFromAgility,criticalDamageFromDexterity,dodgeFromAgility,
  dotFromIntelligence,poiseLimit,statusDurationReductionFromVitality } from './map-combat-mechanics.js';
import { ResearchTechRegistry,researchMaxLevel } from './map-research.js';
import { deathConsequence, vitalityBonus } from './map-dev08.js';
import { classMoveFactors,hasteBonus,movementFactor } from './map-hero-movement.js';
import { resurrectionPenalty } from './map-sanctuary.js';
import { monsterKillXpMultiplier } from './map-monster-tiers.js';

export const maxHeroLevel = 60;
export const absoluteMaxHeroLevel=70;
const validLevelCap=cap=>[65,70].includes(cap)?cap:maxHeroLevel;
export const heroStatKeys = ['str','vit','agi','dex','int','spi'];
export const heroStatInfo = {
  str: ['力量 STR','提高近戰物攻、物理穿甲與武器負重上限'],
  vit: ['體質 VIT','提高生命、物防、脫戰回血與韌性，縮短異常持續時間'],
  agi: ['敏捷 AGI','提高攻速、閃避、移速與物理暴擊率'],
  dex: ['靈巧 DEX','提高物理命中、遠程物攻、投擲威力與製作產量，縮短前搖'],
  int: ['智力 INT','提高元素魔攻、法力上限、魔防與毒火傷害'],
  spi: ['精神 SPI','提高治療、回魔、異常命中與抗性，以及召喚物的屬性繼承'],
};

// Legacy Lineage XP reference (L1J classic), cumulative from Lv.1 to Lv.60.
const classicTotals = [
  0, 125, 300, 500, 750, 1296, 2401, 4096, 6581, 10000, 14661, 20756, 28581, 38436, 50645, 0x10014,
  0x14655, 0x19a24, 0x1fd25, 0x27114, 0x2f7c5, 0x39324, 0x44535, 0x51010, 0x5f5f1, 0x6f920,
  0x81c01, 0x96110, 0xacae1, 0xc5c20, 0xe1791, 0x100010, 0x121891, 0x146420, 0x16e5e1, 0x19a110,
  0x1c9901, 0x1fd120, 0x234cf1, 0x271010, 0x2b1e31, 0x2f7b21, 0x342ac2, 0x393111, 0x3e9222, 0x49b332,
  0x60b772, 0x960cd1, 0x12d4c4e, 0x3539b92, 0x579ead6, 0x7a03a1a, 0x9c6895e, 0xbecd8a2,
  0xe1327e6, 0x1039772a, 0x125fc66e, 0x148615b2, 0x16ac64f6, 0x18d2b43a,
];

export const classicHeroXpAt = level => classicTotals[level-1];

function legacyXpForNext(level) {
  if(level>=maxHeroLevel) return 0;
  const classic=classicHeroXpAt(level+1)-classicHeroXpAt(level);
  return Math.ceil(classic*1.5);
}

export function heroXpForNext(level,levelCap=maxHeroLevel) {
  if(level>=validLevelCap(levelCap))return 0;
  if(level<=35)return legacyXpForNext(level);
  // The two target costs require ~25.1% growth between Lv.40 and Lv.49.
  if(level<40)return Math.round(legacyXpForNext(35)*(400_000/legacyXpForNext(35))**((level-35)/5));
  if(level<=49)return Math.round(400_000*7.5**((level-40)/9));
  return Math.round(3_000_000*1.20**(level-49));
}

function cumulativeThresholds(costForNext,limit=maxHeroLevel) {
  const totals=[0];
  for(let level=1;level<limit;level++) totals.push(totals.at(-1)+costForNext(level));
  return totals;
}

const thresholds=cumulativeThresholds(level=>heroXpForNext(level,absoluteMaxHeroLevel),absoluteMaxHeroLevel);
const legacyClassicThresholds=cumulativeThresholds(legacyXpForNext);
const cap=thresholds[maxHeroLevel-1];
export const heroXpAt = level => thresholds[level-1];

const previousThresholds=cumulativeThresholds(level=>{
  const stage=Math.min(49,level);
  const classic=classicHeroXpAt(stage+1)-classicHeroXpAt(stage);
  return Math.ceil((18+stage*3.2+2.25*classic**.52)/5)*5;
});
export const xpCurveVersion=3;

export function migrateHeroXp(record) {
  const xp=Number.isSafeInteger(record.xp)?Math.max(0,record.xp):0;
  if(record.xpCurveVersion>=xpCurveVersion)return xp;
  const old=record.xpCurveVersion===2?legacyClassicThresholds:previousThresholds;
  const index=old.findIndex(value=>value>xp);
  if(index<0) return cap;
  const from=old[index-1];
  const oldCost=old[index]-from;
  return thresholds[index-1]+Math.floor((xp-from)*heroXpForNext(index)/oldCost);
}

// Role growth and affinities are independent of the shared starting attributes.
const builds = {
  greatsword: { hp:7, mp:2, attack:'physical', primary:'str',secondary:['vit','agi'], identity:'範圍斬擊與破甲' },
  samurai: { hp:6, mp:2, attack:'physical', primary:'agi',secondary:['dex','str'], identity:'二刀流近身連斬、流血與雙刀彈反' },
  knight: { hp:9, mp:2, attack:'physical', primary:'vit',secondary:['str','spi'], identity:'重盾抗打與守護光環' },
  taoist: { hp:5, mp:4, attack:'magic', primary:'spi',secondary:['int','dex'], identity:'驅魔符陣與召喚使魔' },
  hexer: { hp:4, mp:4, attack:'magic', primary:'spi',secondary:['int'], identity:'咒印控靈與蠱毒' },
  alchemist: { hp:6, mp:3, attack:'magic', primary:'dex',secondary:['int','vit'], identity:'中距離鍊成、機械鎧近戰與物質重組' },
  mage: { hp:4, mp:5, attack:'magic', primary:'int',secondary:['dex'], identity:'星穹精靈大魔法使' },
  priest: { hp:5, mp:5, attack:'magic', primary:'spi',secondary:['vit'], identity:'隊伍治癒、瀕死救援與破邪審判' },
  archer: { hp:5, mp:3, attack:'bow', primary:'dex',secondary:['agi'], identity:'遠距投影貫穿、雙刀反擊與後躍狙擊' },
  jester: { hp:5, mp:4, attack:'bow', primary:'dex', secondary:['agi','int'], identity:'中遠距離飛牌、念絲控場與輪盤具現' },
  berserker: { hp:8, mp:2, attack:'physical', primary:'str',secondary:['vit'], identity:'低血爆發與雙斧連斬' },
  ninja: { hp:5, mp:3, attack:'physical', primary:'agi',secondary:['dex','int'], identity:'木葉暗部・查克拉忍豪' },
};
export const statLayoutVersion=4;
export const maxBaseAttribute=99;
export const legacyStartAttribute=5;
export const legacyCompensationAP=45;
export const pointsPerLevel=5;
export const statResetRules=Object.freeze({freeBefore:30,coins:3000,potion:'forget_potion'});

const startingStats=Object.freeze({
  greatsword:[18,16,11,12,8,10],
  samurai:[16,12,17,14,8,8],
  knight:[15,18,11,11,8,12],
  jester:[10,11,17,16,13,8],
  berserker:[18,17,10,12,8,10],
  ninja:[13,11,18,16,9,8],
  archer:[11,12,15,18,9,10],
  taoist:[9,11,10,11,16,18],
  hexer:[8,12,10,11,17,17],
  alchemist:[10,13,11,15,16,10],
  mage:[8,10,10,10,19,18],
  priest:[9,13,10,10,14,19],
});

export function startingAttributes(role){
  const values=startingStats[role?.id??role]??startingStats.knight;
  return Object.fromEntries(heroStatKeys.map((key,index)=>[key,values[index]]));
}

export const statMilestoneThresholds=Object.freeze([18,25,35,45]);
const extraDamage=[2,4,7,10];
const extraHp=[3,6,10,15];
const moderateRate=[.01,.02,.03,.05];
const evasionRate=[.02,.04,.07,.10];
const manaSaving=[.03,.06,.10,.15];

function statMilestoneBonuses(baseAttributes){
  const ranks=Object.fromEntries(heroStatKeys.map(key=>[key,statMilestoneThresholds.findLastIndex(value=>baseAttributes[key]>=value)]));
  const reward=(key,values)=>values[ranks[key]]??0;
  return {
    ranks,meleeDamage:reward('str',extraDamage),meleeAccuracy:reward('str',moderateRate),
    hpPerLevel:reward('vit',extraHp),physicalMitigation:reward('vit',moderateRate),
    evasion:reward('agi',evasionRate),attackSpeed:reward('agi',moderateRate),
    rangedDamage:reward('dex',extraDamage),physicalCritical:reward('dex',moderateRate),
    magicCritical:reward('int',moderateRate),manaReduction:reward('int',manaSaving),
    mpPerLevel:reward('spi',extraDamage),statusResistance:reward('spi',moderateRate),
  };
}

export function attributePointCost(current){
  if(current>=maxBaseAttribute)return 0;
  return current>=60?3:current>=30?2:1;
}

function paidPoints(start,increase){
  const end=start+increase;
  return increase+Math.max(0,end-30)-Math.max(0,start-30)+Math.max(0,end-60)-Math.max(0,start-60);
}
const tierXP = { normal:1, elite:2.1, small:5.5, grand:12, world:24, world2:31, world3:40 };
const storageRoot = 'xuanchao-role-progress-v1-';
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));

function levelForXp(xp){
  const index=thresholds.findIndex(value=>value>xp);
  return index===-1?absoluteMaxHeroLevel:index;
}

function allocateWithin(bases,requested,available){
  return heroStatKeys.map((key,index)=>{
    const base=bases[key];
    const requestedPoints=requested?.[index];
    let actual=Number.isSafeInteger(requestedPoints)?clamp(requestedPoints,0,Math.min(available,maxBaseAttribute-base)):0;
    while(paidPoints(base,actual)>available)actual--;
    available-=paidPoints(base,actual);
    return actual;
  });
}

const legacyBases=Object.fromEntries(heroStatKeys.map(key=>[key,legacyStartAttribute]));

export function migrateHeroStats(role,record,{legacyRelease=false,legacyBaseStats}={}){
  if(!record||record.statVersion>=statLayoutVersion)return record;
  const xp=Number.isSafeInteger(record.xp)?clamp(record.xp,0,cap):0;
  const earned=(levelForXp(xp)-1)*pointsPerLevel;
  // The earliest layout was STR/CON/DEX/INT/WIS/LUK; refund the removed stat.
  const saved=record.spent;
  const requested=record.statVersion>=2?saved:[saved?.[0],saved?.[1],saved?.[2],0,saved?.[3],saved?.[4]];
  const previous=allocateWithin(legacyBases,requested,earned);
  const rawBase=heroStatKeys.map(key=>legacyBaseStats?.[key]);
  const hasBase=rawBase.every(value=>Number.isInteger(value)&&value>=legacyStartAttribute&&value<=maxBaseAttribute);
  const canDetect=hasBase||Array.isArray(saved);
  const legacyTotal=hasBase?rawBase.reduce((sum,value)=>sum+value,0):heroStatKeys.length*legacyStartAttribute+
    previous.reduce((sum,value)=>sum+value,0);
  const compensated=legacyRelease&&canDetect&&legacyTotal===heroStatKeys.length*legacyStartAttribute+earned;
  const bases=startingAttributes(role);
  // Keep each stat's AP investment. Points with a higher cost at the new
  // starting value leave their unspent remainder available in the pool.
  const spent=heroStatKeys.map((key,index)=>{
    const budget=paidPoints(legacyStartAttribute,previous[index]);
    let increase=previous[index];
    while(increase>maxBaseAttribute-bases[key]||paidPoints(bases[key],increase)>budget)increase--;
    return increase;
  });
  return {...record,statVersion:statLayoutVersion,spent,
    legacyBonusAP:compensated?legacyCompensationAP:0,legacyFreeReset:compensated};
}

function normalize(role,record,levelCap=maxHeroLevel) {
  record=migrateHeroStats(role,record);
  const xp=Number.isSafeInteger(record?.xp)?clamp(record.xp,0,heroXpAt(validLevelCap(levelCap))):0;
  const level=levelForXp(xp);
  const legacyBonusAP=record?.legacyBonusAP===legacyCompensationAP?legacyCompensationAP:0;
  const earned=(level-1)*pointsPerLevel+legacyBonusAP;
  const bases=startingAttributes(role);
  const spent=allocateWithin(bases,record?.spent,earned);
  const remaining=earned-heroStatKeys.reduce((sum,key,index)=>sum+paidPoints(bases[key],spent[index]),0);
  return {xp,level,earned,remaining,spent,legacyBonusAP,legacyFreeReset:Boolean(legacyBonusAP&&record.legacyFreeReset===true),
    statVersion:statLayoutVersion,resetReceipt:Number.isSafeInteger(record?.resetReceipt)?Math.max(0,record.resetReceipt):0,
    npcXpReceipt:Number.isSafeInteger(record?.npcXpReceipt)?Math.max(0,record.npcXpReceipt):0};
}

export function heroProfile(role,record,manuals={},passiveRank=()=>0,library,loadout,minimumTomeLevel=0,research={},soulWeakness=false,collection={},guild={}) {
  const levelCap=validLevelCap(collection.levelCap),collectionStats=collection.stats??{};
  const build=builds[role.id]??builds.knight;
  const state=normalize(role,record,levelCap);
  const grown=state.level-1;
  const base=startingAttributes(role);
  const baseAttributes=Object.fromEntries(heroStatKeys.map((key,i)=>[key,base[key]+state.spent[i]]));
  const milestones=statMilestoneBonuses(baseAttributes);
  const allocationCost=Object.fromEntries(heroStatKeys.map(key=>[key,attributePointCost(baseAttributes[key])]));
  const bookStats=manualBonuses(manuals), passives=passiveEffectsFor(role,passiveRank);
  const tomes=tomeBonuses(library,Math.max(minimumTomeLevel,state.level),Boolean(research.extraTome)),gear=equipmentBonus(loadout);
  const polymorph=mythicPolymorph(loadout,role.id);
  gear.glow=equipmentAppearance(loadout,role.id).main?.glow??null;
  const attributes=Object.fromEntries(heroStatKeys.map(key=>{
    const raw=baseAttributes[key]+(bookStats[key]??0)+(tomes[key]??0)+(gear[key]??0);
    return [key,Math.round(raw*(1+(tomes.resonance[key]??0))*(1+(guild.stats??0))*(soulWeakness?1-resurrectionPenalty:1)*100)/100];
  }));
  const {str,vit,agi,dex,int,spi}=attributes;
  const attackFactor=1+(research.attack??0),defenseFactor=1+(research.defense??0),manaFactor=1+(research.mana??0);
  const growth=(role.power??26)+state.level*1.38;
  const ranged=build.attack==='bow'||role.id==='alchemist';
  const physicalPower=growth+2.5*(ranged?dex:str)+gear.attack+(ranged?milestones.rangedDamage:milestones.meleeDamage);
  const magicPower=growth+int*2.5+(passives.spell??0)+gear.magicAttack;
  const power=build.attack==='magic'?growth+int*2.5+gear.magicAttack+(ranged?milestones.rangedDamage:0):physicalPower;
  const hpClass=role.id==='knight'||role.id==='berserker'?1.3:1;
  const armored=['knight','greatsword','berserker'].includes(role.id);
  const passiveHaste=passives.haste??0;
  const baseAttackSpeed=attackSpeedFromAgility(agi)+(tomes.attackSpeed??0)+(gear.attackSpeed??0)+milestones.attackSpeed;
  const attackSpeed=baseAttackSpeed+(1+baseAttackSpeed+passiveHaste)*(polymorph?.attackSpeed??0);
  const statusHitBonus=spi*.005+(tomes.statusChance??0)+(gear.statusChance??0)+(research.afflict??0)+(passives.statusChance??0);
  const vitalityReduction=1-(1-statusDurationReductionFromVitality(vit))*(1-(tomes.debuffReduction??0));
  const statusResistance=Math.min(.95,spi*.004+(research.ward??0)+milestones.statusResistance+(collectionStats.resistance??0)+(passives.statusResistance??0));
  const physicalCritical=Math.min(.80,.02+agi*.0025+(passives.critical??0)+(tomes.allCritical??0)+(gear.critical??0)+milestones.physicalCritical);
  const summonBonus=role.id==='hexer'?Math.floor(baseAttributes.spi/30):0;
  const castMilestones=role.id==='mage'||role.id==='taoist'?Math.floor(baseAttributes.dex/30):0;
  const poiseShieldMax=hpClass>1?Math.floor(baseAttributes.vit/30):0;
  const agilityMoveBonus=Math.min(.15,Math.floor(agi/20)*.01);
  const baseMovementFactor=(classMoveFactors[role.id]??1)*(1+agilityMoveBonus+(tomes.moveSpeed??0)+(gear.moveSpeed??0)+(passives.moveSpeed??0))*
    (1+(polymorph?.moveSpeed??0));
  const baseCastHaste=Math.min(.50,dex*.004+castMilestones*.10+(tomes.castHaste??0)+(gear.castHaste??0));
  return {
    ...state, base, baseAttributes, allocationCost, attributes, bookStats, passives, primary:build.primary, secondary:build.secondary,
    identity:build.identity, attackType:build.attack,guild, maxBaseAttribute,tomes,gear,research,milestones,polymorph,
    physicalPower:Math.round((physicalPower+(passives.power??0))*attackFactor),magicPower:Math.round(magicPower*attackFactor),
    summonBonus,castMilestones,poiseShieldMax,karmaLimit:Math.round((100+3*spi+(tomes.karmaLimit??0)+(gear.karmaLimit??0))*(1+(research.ward??0)))+(passives.karmaCapacity??0),
    levelCap,next:heroXpForNext(state.level,levelCap), current:state.xp-thresholds[state.level-1],
    maxHp:Math.round(((67+vit*25+grown*build.hp)*hpClass+grown*milestones.hpPerLevel+(passives.hp??0)+(tomes.maxHp??0)+gear.hp)*defenseFactor*(1+(passives.hpRate??0))),
    maxMp:Math.round((30+int*15+grown*(build.mp+milestones.mpPerLevel)+(passives.mp??0)+(tomes.maxMp??0))*manaFactor),
    hpGain:build.hp*hpClass+milestones.hpPerLevel, mpGain:build.mp+milestones.mpPerLevel,
    power:Math.round((power+(passives.power??0))*attackFactor),
    spellPower:Math.round((build.attack==='magic'?magicPower:power+(passives.spell??0))*attackFactor),
    thrownPower:Math.round((growth+dex*2.5+(passives.spell??0)+gear.attack+milestones.rangedDamage)*attackFactor),
    dotPower:Math.round(magicPower*attackFactor),
    dotMultiplier:dotFromIntelligence(int)*(1+(tomes.dotDamage??0)+(gear.dotDamage??0))*(1+(research.afflict??0)),
    armor:(vit*1.2+grown*.30+(passives.armor??0)+(tomes.armor??0)+gear.armor)*defenseFactor*(1+(passives.armorRate??0)),
    magicArmor:(int+grown*.26+(passives.magicArmor??0)+(tomes.magicArmor??0)+gear.magicArmor)*defenseFactor,
    attackSpeed,
    agilityMoveBonus,baseMovementFactor,hasteStages:0,moveSpeed:movementFactor({baseMovementFactor}),
    cooldown:Math.round((role.cooldown??450)/(1+attackSpeed+(passives.haste??0))),
    castHaste:baseCastHaste+(1-baseCastHaste)*(polymorph?.castHaste??0),
    accuracyBonus:accuracyFromDexterity(dex)+(tomes.accuracy??0)+(collectionStats.accuracy??0),
    meleeAccuracyBonus:milestones.meleeAccuracy,physicalMitigation:milestones.physicalMitigation+(gear.physicalMitigation??0),
    manaReduction:milestones.manaReduction+(1-milestones.manaReduction)*(passives.manaDiscount??0),statusMilestoneResistance:milestones.statusResistance+(passives.statusResistance??0),
    evasion:Math.min(.75,dodgeFromAgility(agi)+(passives.evade??0)+(tomes.evasion??0)+milestones.evasion),
    armorBreak:armorBreakFromStrength(str)+(tomes.armorBreak??0)+(collectionStats.penetration??0),
    guardBonus:armored?Math.min(.12,(str-7)*.004):0,
    parryWindow:role.id==='samurai'?Math.min(340,95+dex*6):0,
    weaponLoadLimit:8+str*15+(research.weight??0)+(research.packWeight??0)+(collectionStats.carry??0),
    collectionPotion:collectionStats.potion??0,
    critical:build.attack==='magic'&&role.id!=='alchemist'?0:physicalCritical,
    throwCritical:physicalCritical,
    magicCritical:Math.min(.8,(tomes.allCritical??0)+(gear.critical??0)+milestones.magicCritical+(passives.magicCritical??0)),
    criticalDamage:criticalDamageFromDexterity(dex)+(gear.criticalDamage??0)+(collectionStats.criticalDamage??0)+(guild.critical??0)+(passives.spellCritDamage??0),
    physicalCriticalDamage:criticalDamageFromDexterity(dex)+(tomes.physicalCritDamage??0)+(passives.physicalCritDamage??0)+(gear.criticalDamage??0)+(collectionStats.criticalDamage??0)+(guild.critical??0),
    auraPower:role.id==='knight'?Math.min(.28,Math.max(0,spi-8)*.014):0,
    fractureBonus:role.id==='greatsword'?Math.min(.18,Math.max(0,str-8)*.006):0,
    ninjutsuPower:role.id==='ninja'?1+Math.min(.68,Math.max(0,int-8)*.023):1,
    supplyHaste:role.id==='alchemist'?Math.min(.38,Math.max(0,dex-8)*.014):0,
    craftBonus:Math.min(.65,dex*.024),
    healthRegen:.9+vit*.10,
    restingHealthRegen:(.9+vit*.10)*2.5,
    manaRegen:((5.1+spi*.24+(passives.manaRegen??0))*(1+(passives.manaRate??0))+(tomes.manaRegen??0))*manaFactor*(1+(gear.manaRegenRate??0)),
    elementalResistance:Math.min(.35,Math.max(0,int-7)*.0065+(gear.elementalMitigation??0)),
    vitalityReduction,statusResistance,statusHitBonus,
    support:(1+spi*.008+(passives.support??0))*(1+(tomes.healing??0))*(1+(research.healing??0)),
    summonInheritance:role.id==='taoist'?taoistSummon.inheritance:.40+spi*.004,
  };
}

export function heroExpReward(mob, level, levelCap=maxHeroLevel) {
  const difference=mob.level-level;
  if(difference<=-11||level>=validLevelCap(levelCap))return 0;
  const modifier=difference<0?Math.max(.10,1+difference*.085):1+Math.min(6,difference)*.043;
  const tier=mob.bodyTier??mob.bossTier??mob.rank;
  return Math.max(1,Math.round((18+mob.level*3.3+Math.max(0,(mob.mapNumber??1)-1)*.6)*(tierXP[tier]??(mob.rank==='boss'?tierXP.small:1))*modifier*monsterKillXpMultiplier));
}

function cpRank(value,cap){
  return Number.isFinite(value)?clamp(Math.floor(value),0,cap):0;
}

export function heroCombatPower(role,profile,{loadout,rankAt=()=>0,library,researchLevels}={}){
  const {milestones,guild={}}=profile;
  const attributes=heroStatKeys.reduce((sum,key)=>sum+profile.attributes[key],0);
  const seen=new Set();
  let gear=0;
  for(const item of Object.values(loadout??{})){
    const rarity=Object.hasOwn(EquipmentRarity,item?.rarity)?EquipmentRarity[item.rarity]:null;
    if(!rarity||item.durability===0||!gearTemplate(item?.id)||seen.has(item.uid??item))continue;
    seen.add(item.uid??item);
    const enchant=cpRank(item.enchant,maxEnchant), safe=safeEnchant(item);
    gear+=(tierOf(item).tier*55+enchant*15+Math.max(0,enchant-safe)*30+Math.max(0,enchant-6)*25)*rarity.multiplier;
  }
  const starters=new Set(starterSkillsFor(role).map(skill=>skill.id));
  const skillRanks=skillsFor(role).reduce((sum,skill)=>sum+Math.max(Number(starters.has(skill.id)),cpRank(rankAt(skill.id),10)),0);
  const passiveRanks=passivesFor(role).reduce((sum,skill)=>sum+(skill.innate?1:cpRank(rankAt(skill.id),5)),0);
  const tomeRanks=allTomes.reduce((sum,tome)=>sum+cpRank(library?.unlockedTomes?.[tome.id],tomeMaxRank),0);
  const technologyRanks=Object.keys(ResearchTechRegistry).reduce((sum,id)=>sum+cpRank(researchLevels?.[id],researchMaxLevel),0);
  const physicalCritical=role.id==='alchemist'?profile.throwCritical:profile.critical;
  const critical=profile.attackType==='magic'?profile.magicCritical*800+physicalCritical*300:
    physicalCritical*800+profile.magicCritical*300;
  const polymorph=profile.polymorph?2500:0;
  const parts={
    attributes:Math.round(profile.level*50+attributes*12+400*(milestones.meleeAccuracy+milestones.physicalMitigation+
      milestones.evasion+milestones.manaReduction+milestones.statusResistance)),
    combat:Math.round(profile.maxHp*.4+profile.maxMp*.2+(profile.physicalPower+profile.magicPower+(profile.passives.basicPower??0)+(profile.passives.skillPower??0))*3.5+
      (profile.armor+profile.magicArmor)*4+poiseLimit(role,profile)*2.5*(1+(guild.poise??0))+
      critical+(profile.attackSpeed+(profile.passives.haste??0))*600+profile.armorBreak*8+
      Math.max(0,profile.criticalDamage-1.55)*300)+Math.round((profile.power+profile.spellPower)*3.5*(guild.damage??0)),
    equipment:Math.round(gear)+polymorph,
    skills:skillRanks*80+passiveRanks*200,
    knowledge:tomeRanks*35+technologyRanks*25,
  };
  return {total:Object.values(parts).reduce((sum,value)=>sum+value,0),parts,polymorph,
    skillRanks,passiveRanks,tomeRanks,technologyRanks};
}

export function createHeroProgression(storage,manualsFor=()=>({}),skillRank=()=>0,
  {receiptFor=()=>0,payReset=()=>({status:'funds'}),tomesFor=()=>null,gearFor=()=>undefined,npcXpFor=()=>0,minimumTomeLevel=0,researchFor=()=>({}),researchLevelsFor=()=>undefined,alignmentFor=()=>0,hasteFor=()=>0,weaknessFor=()=>false,collectionFor=()=>({}),guildFor=()=>({})}={}) {
  const cache=new Map();
  const levelCap=()=>validLevelCap(collectionFor().levelCap);
  const xpCap=()=>heroXpAt(levelCap());
  function load(id) {
    if(!cache.has(id)) {
      let record;
      try {record=JSON.parse(storage?.getItem(storageRoot+id)??'null');} catch { /* Start at level one. */ }
      if(Number.isSafeInteger(record?.xp)&&(record.xpCurveVersion??0)<xpCurveVersion) {
        save(id,{...record,xp:migrateHeroXp(record)});
      }else if(Number.isSafeInteger(record?.xp)&&record.statVersion!==statLayoutVersion){
        save(id,record);
      }else{
        cache.set(id,normalize(id,record,levelCap()));
      }
    }
    let state=cache.get(id);
    const receipt=receiptFor(id),reward=npcXpFor(id);
    if(receipt>state.resetReceipt)state=save(id,{...state,spent:[],resetReceipt:receipt});
    if(reward>state.npcXpReceipt)state=save(id,{...state,xp:Math.min(xpCap(),state.xp+reward-state.npcXpReceipt),npcXpReceipt:reward});
    return state;
  }
  const progressRecord=state=>({xpCurveVersion,statVersion:statLayoutVersion,xp:state.xp,
    spent:state.spent,legacyBonusAP:state.legacyBonusAP,legacyFreeReset:state.legacyFreeReset,
    resetReceipt:state.resetReceipt,npcXpReceipt:state.npcXpReceipt});
  function deathPenalty(role,alignment){
    const before=load(role.id),basis=heroXpForNext(before.level,levelCap())||heroXpForNext(before.level-1,levelCap());
    const loss=Math.min(before.xp-thresholds[before.level-1],Math.ceil(basis*deathConsequence(alignment).xp));
    return {after:normalize(role,{...before,xp:before.xp-loss},levelCap()),loss};
  }
  function save(id, record,requireCommit=false) {
    const normalized=normalize(id,record,levelCap());
    const previous=cache.get(id);
    cache.set(id,normalized);
    try {storage?.setItem(storageRoot+id,JSON.stringify(progressRecord(normalized)));} catch {
      if(requireCommit){cache.set(id,previous);return null;}
      // Keep the session progress for ordinary offline changes.
    }
    return normalized;
  }
  return {
    level(role){return load(role.id).level;},
    profile(role,equipment=gearFor(role.id),soulWeakness=weaknessFor()){
      const state=load(role.id), manuals=manualsFor(role.id), library=tomesFor(role.id), research=researchFor();
      const rankAt=id=>skillRank(role.id,id);
      const collection=collectionFor(),guild=guildFor();
      const stable=heroProfile(role,state,manuals,rankAt,library,equipment,minimumTomeLevel,research,false,collection,guild);
      const profile=soulWeakness?heroProfile(role,state,manuals,rankAt,library,equipment,minimumTomeLevel,research,true,collection,guild):stable;
      if(alignmentFor()>=10000){
        stable.armor+=2;stable.magicArmor+=2;
        if(soulWeakness){profile.armor+=2;profile.magicArmor+=2;}
        profile.alignmentPotion=1.05;
      }
      profile.combatPower=heroCombatPower(role,stable,{loadout:equipment,rankAt,library,researchLevels:researchLevelsFor()});
      profile.hasteStages=hasteFor();
      const boost=hasteBonus(profile.hasteStages), passive=profile.passives.haste??0;
      profile.attackSpeed+=(1+profile.attackSpeed+passive)*boost;
      profile.cooldown=Math.round((role.cooldown??450)/(1+profile.attackSpeed+passive));
      profile.moveSpeed=movementFactor(profile);
      return profile;
    },
    award(role,mob,blessed=false,zoneBonus=0) {
      const before=load(role.id);
      const xp=Math.min(xpCap()-before.xp,Math.round(heroExpReward(mob,before.level,levelCap())*(1+(researchFor().xp??0))*(blessed?1+vitalityBonus:1)*(1+zoneBonus)));
      const after=xp?save(role.id,{...before,xp:before.xp+xp}):before;
      return {xp,levels:after.level-before.level};
    },
    penalizeDeath(role,alignment){
      const {after,loss}=deathPenalty(role,alignment);
      if(loss>0)save(role.id,after);
      return loss;
    },
    settleDeath(role,alignment,write){
      const {after,loss}=deathPenalty(role,alignment);
      const result=write(loss,progressRecord(after));
      if(result.status==='success')cache.set(role.id,after);
      return result;
    },
    spend(role,key) {
      const state=load(role.id);
      const index=heroStatKeys.indexOf(key);
      if(index<0)return false;
      const cost=attributePointCost(startingAttributes(role)[key]+state.spent[index]);
      if(!cost||state.remaining<cost)return false;
      const spent=[...state.spent];
      spent[index]++;
      save(role.id,{...state,spent});
      return true;
    },
    reset(role,method){
      const state=load(role.id);
      if(state.earned===state.remaining)return {status:'empty'};
      let receipt=state.resetReceipt;
      const useLegacyReset=state.legacyFreeReset&&(method==='legacy'||method==='free'&&state.level>=statResetRules.freeBefore);
      if(method==='legacy'&&!useLegacyReset)return {status:'used'};
      if(!useLegacyReset&&state.level>=statResetRules.freeBefore){
        const paid=payReset(role.id,method,receipt);
        if(paid.status!=='success')return paid;
        receipt=paid.receipt;
      }
      const reset=save(role.id,{...state,spent:[],resetReceipt:receipt,legacyFreeReset:state.legacyFreeReset&&!useLegacyReset},useLegacyReset);
      if(!reset)return {status:'storage'};
      return {status:'success',refunded:state.earned-state.remaining};
    },
  };
}

