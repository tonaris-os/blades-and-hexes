import { guildEffects } from './map-adventurer-guild.js';
import { cleanTutorialStep,tutorialLength } from './map-first-steps.js';
import { audioSettingsKey,cleanAudioSettings } from './map-audio-settings.js';
import { impactSettingsKey,cleanImpactMode } from './map-impact-settings.js';
import { renderSettingsKey } from './map-render-settings.js';
import { getHeroRole, heroRoles, defaultHeroRole } from './map-hero-roles.js';
import { getRegion, mainTown } from './map-world.js';
import { cleanExpedition,expeditionHours } from './map-expedition.js';
import { cleanHuntZones } from './map-wilderness-hunt.js';
import { legacyContentBlocks,legacyWorldBlockId,legacyWorldId } from './map-world-regions.js';
import { heroCombatPower,heroProfile, heroStatKeys, startingAttributes, legacyStartAttribute, statLayoutVersion, xpCurveVersion,
  migrateHeroStats, migrateHeroXp } from './map-hero-progression.js';
import { createSkillLoadouts } from './map-skill-loadout.js';
import { passivesFor,skillsFor } from './map-hero-skills.js';
import { skillConditions } from './map-skill-conditions.js';
import { equipmentBonus } from './map-equipment-system.js';
import { masteryState,skillLearningVersion,knowsSkill } from './map-skill-mastery.js';
import { currentSkillId } from './map-skill-ids.js';
import { loadHuntPreferences } from './map-hunt-settings.js';
import { cleanCollection,collectionBenefits } from './map-collection-system.js';
import { normalizeLootSave } from './map-loot.js';
import { baseWarehouseSlots,maxWarehouseSlots,cleanCapacity } from './map-storage-capacity.js';
import { ancientHero,ancientLevel,ancientArmament,ancientCanArm,ancientOrder,ancientMaxHp,cleanAncientState,settleAncient } from './map-ancient-heroes.js';
import { cleanTradeMarket,retiredAuctionBooks } from './map-player-trade.js';
import { spendItems } from './map-economy.js';

import { cleanTomeLibrary } from './map-universal-tomes.js';
import { cleanAccountResearch,ResearchQueueManager,researchEffects } from './map-research.js';
import { releaseVersion } from './map-dev08.js';
import { canonicalOutlawPoint,canonicalRespawnPoint,cleanDeathReport,insideSanctuary,resolveSanctuaryRespawn,resurrectionSicknessMs,sanctuarySite } from './map-sanctuary.js';
import { advanceQuestEvent,cleanQuestState } from './map-quest-system.js';

export const saveVersion=15;
const checksummedSaveVersion=8;
export const accountKey='xuanchao-account-v1';
export const autosaveMs=30_000;
export const slotIds=Object.freeze([1,2,3,4]);
export const activeHeroKey='xuanchao-active-hero-v1';
export const heroNameKey=id=>'xuanchao-hero-name-v1-'+id;
const slotKey=slot=>'xuanchao-save-slot-v2:'+slot;
const legacyMigrated='xuanchao-save-legacy-migrated';
const progressKey=id=>'xuanchao-role-progress-v1-'+id;
const hotbarKey=id=>'xuanchao-skill-loadout-v1-'+id;
const lootKey='xuanchao-adventure-loot-v1';
const huntKey='xuanchao-hunting-v1';
const zoneKey='xuanchao-zone-progress-v1';
const bossKey='xuanchao-boss-slot-v1:';
const auxiliaryKeys=[zoneKey,'xuanchao-smart-guide-v1','xuanchao-grand-roster-v1','xuanchao-core-bosses-v1'];
const maxCodeSize=1_200_000;
const maxEnvelopeSize=1_600_256;
const starterBag=[{id:'red_potion',rarity:'common',level:1,quantity:5},{id:'blue_potion',rarity:'common',level:1,quantity:3}];

function fail(message){throw new Error(message);}
function record(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
function parse(raw){
  if(typeof raw!=='string')return null;
  try{return JSON.parse(raw);}catch{return null;}
}
function uint(value,fallback=0){return Number.isSafeInteger(value)&&value>=0?value:fallback;}
function vitals(value,fallback){return Number.isFinite(value)&&value>=0?Math.min(1_000_000,Math.floor(value)):fallback;}
export function cleanName(value){
  return typeof value==='string'?[...value.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim()].slice(0,20).join(''):'';
}
function requireSlot(slot){if(!slotIds.includes(slot))fail('角色欄位須為 1～4。');}
function ownsKey(key,id){
  return [lootKey,huntKey,audioSettingsKey,impactSettingsKey,renderSettingsKey,progressKey(id),hotbarKey(id),heroNameKey(id),activeHeroKey,...auxiliaryKeys].includes(key)||
    (key.startsWith(bossKey)&&Boolean(getRegion(key.slice(bossKey.length))));
}
function readable(key,modules){return Object.hasOwn(modules,key)?modules[key]:null;}
function saveItem(item){const {enchant,...rest}=item;return enchant===undefined?rest:{...rest,enchantLevel:enchant};}
function lootItem(item){return {...record(item),id:item?.id??item?.templateId,uid:item?.uid??item?.uuid,
  enchant:item?.enchantLevel??item?.enchant};}
function identity(slot){return globalThis.crypto?.randomUUID?.()??'trade-'+slot+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
const validCharacterId=value=>typeof value==='string'&&/^[0-9]{10}$/u.test(value);
function randomCharacterId(){
  const digits=globalThis.crypto.getRandomValues(new Uint8Array(10));
  return String(1+digits[0]%9)+Array.from(digits.subarray(1),value=>value%10).join('');
}
function gearIdentifier(value){return typeof value==='string'?value:value?.uid??value?.uuid;}

function saveRecord(input, slot, now, collection={}){
  const source=record(input), role=getHeroRole(source.classId??source.role);
  if(!role)fail('存檔職業無法辨識。');
  const id=role.id, pk=progressKey(id), hk=hotbarKey(id), nk=heroNameKey(id);
  const modules=Object.fromEntries(Object.entries(record(source.modules))
    .filter(([key,value])=>ownsKey(key,id)&&typeof value==='string'));
  const read=key=>readable(key,modules);
  const characterName=cleanName(source.characterName??source.name??read(nk))||role.name;

  const picked=parse(read(pk));
  const statVersion=source.statVersion??(source.baseStats?3:statLayoutVersion);
  const birth=startingAttributes(role);
  const spending=heroStatKeys.map(key=>{
    const baseline=statVersion>=statLayoutVersion?birth[key]:legacyStartAttribute;
    return Math.max(0,uint(source.baseStats?.[key],baseline)-baseline);
  });
  const olderRelease=source.version==null
    ? Number.isInteger(source.saveVersion)&&source.saveVersion<checksummedSaveVersion
    : /^0\.[67](?:\.|$)/.test(String(source.version));
  const raw=picked??{statVersion,xp:uint(source.exp??source.xp),spent:source.baseStats?spending:undefined,
    xpCurveVersion:olderRelease?2:xpCurveVersion,legacyBonusAP:source.legacyBonusAP,legacyFreeReset:source.legacyFreeReset};
  const migrated=heroProfile(role,migrateHeroStats(role,{...raw,xp:migrateHeroXp(raw)},{
    legacyRelease:olderRelease,legacyBaseStats:source.baseStats,
  }),{},()=>0,null,undefined,0,{},false,collection);
  const progress={xpCurveVersion,statVersion:statLayoutVersion,xp:migrated.xp,spent:migrated.spent,
    legacyBonusAP:migrated.legacyBonusAP,legacyFreeReset:migrated.legacyFreeReset,
    resetReceipt:migrated.resetReceipt,npcXpReceipt:migrated.npcXpReceipt};

  const decodedLoot=parse(read(lootKey));
  const legacyLoot=decodedLoot&&typeof decodedLoot==='object'&&!Array.isArray(decodedLoot)?decodedLoot:null;
  const items=Array.isArray(source.inventoryItems)?source.inventoryItems.map(lootItem):[];
  const gear=record(source.equippedItems);
  for(const candidate of Object.values(gear)){
    const uid=gearIdentifier(candidate);
    if(uid&&typeof candidate==='object'&&!items.some(item=>item.uid===uid))items.push(lootItem(candidate));
  }
  const savedLoot=normalizeLootSave(legacyLoot?{...legacyLoot,guild:legacyLoot.guild??source.guild,civilizationReputation:legacyLoot.civilizationReputation??source.civilizationReputation,handoverEvents:legacyLoot.handoverEvents??source.handoverEvents}:{wallet:uint(source.gold),bag:items,
    bagCapacity:source.bagCapacity,collectionBagBonus:source.collectionBagBonus,equipmentPresets:source.equipmentPresets,migrationWarehouse:Array.isArray(source.migrationWarehouse)?source.migrationWarehouse.map(lootItem):[],
    hardRules:source.hardRules??{alignment:source.alignment,vitality:source.vitality,trainingPity:source.trainingPity,
      achievements:source.achievements},
    unlockedTomes:source.unlockedTomes,equippedTomeSlots:source.equippedTomeSlots,npcProgress:source.npcProgress,unlockedStations:source.unlockedStations,
    guild:source.guild,civilizationReputation:source.civilizationReputation,trialTower:source.trialTower,zoneKills:source.zoneKills,zoneHuntClaims:source.zoneHuntClaims,handoverEvents:source.handoverEvents,
    training:{[id]:record(source.learnedSkills)},equipped:{[id]:Object.fromEntries(
      Object.entries(gear).map(([position,value])=>[position,gearIdentifier(value)]))}},now,roleId=>roleId===id?migrated.level:Infinity,collection);
  const savedQuests=savedLoot.questState??source.questState;
  savedLoot.questState=cleanQuestState(savedQuests,now,migrated.level,{legacy:!savedQuests&&migrated.level>1});
  const training=savedLoot.training[id]??{};
  if(source.skillLearningVersion!==skillLearningVersion){
    const legacyLearned=source.learnedSkills==null?null:record(source.learnedSkills);
    for(const [oldId,learned] of Object.entries(legacyLearned??{})){
      const skillId=currentSkillId(oldId);
      if(!Number.isSafeInteger(learned?.rank)||learned.rank<=0)continue;
      const entry=masteryState(id,skillId,learned);
      if(entry&&entry.rank>(training[skillId]?.rank??0))
        training[skillId]={rank:entry.rank,practice:entry.practice};
    }
    if(legacyLearned===null)for(const {id:skillId} of skillsFor(role))
      training[skillId]??={rank:1,practice:0};
    savedLoot.training[id]=training;
  }
  // New characters start with the same consumables as the normal exploration entry.
  Object.assign(savedLoot,cleanTomeLibrary(savedLoot.unlockedTomes,savedLoot.equippedTomeSlots,migrated.level,savedLoot.equippedTomeSlots.length>4));
  const equippedItems=Object.fromEntries(Object.entries(savedLoot.equipped[id]??{}).map(([position,uid])=>
    [position,saveItem(savedLoot.bag.find(item=>item.uid===uid))]));
  const learnedSkills={};
  const innate=passivesFor(role).filter(skill=>skill.innate);
  for(const skillId of new Set([...skillsFor(role).map(skill=>skill.id),...innate.map(skill=>skill.id),...Object.keys(training)])){
    const entry=masteryState(id,skillId,training[skillId]);
    if(entry?.rank)learnedSkills[skillId]={rank:entry.rank,practice:entry.practice};
  }

  const storedLoadout=parse(read(hk))??{
    active:'hunt',bars:{hunt:source.hotbarSlots},tactical:{hunt:source.manualTacticalSkill},support:{hunt:source.supportHotbarSlots},
  };
  const loadouts=createSkillLoadouts({getItem:()=>JSON.stringify(storedLoadout)},(_role,skillId)=>knowsSkill(id,skillId,training[skillId]));
  const active=loadouts.preset(role);
  const slotSkills=()=>loadouts.get(role).map(skill=>skill?.id??null);
  const supportSlots=()=>loadouts.support(role).map(skill=>skill?.id??null);
  const hotbarSlots=slotSkills(),bars={[active]:hotbarSlots};
  const supportHotbarSlots=supportSlots(),support={[active]:supportHotbarSlots};
  const manualTacticalSkill=loadouts.tactical(role)?.id??null,tactical={[active]:manualTacticalSkill};
  const other=active==='hunt'?'boss':'hunt';
  loadouts.setPreset(role,other);
  bars[other]=slotSkills();tactical[other]=loadouts.tactical(role)?.id??null;support[other]=supportSlots();

  const tutorialStep=cleanTutorialStep(source.tutorialStep,source.tutorialSeen);
  const audioSettings=cleanAudioSettings(parse(read(audioSettingsKey))??source.audioSettings);
  const impactMode=cleanImpactMode(read(impactSettingsKey)??source.impactMode);
  const hunt=parse(read(huntKey))??record(source.autoCombatSettings);
  const settings=loadHuntPreferences({getItem:()=>JSON.stringify(hunt)});
  const autoCombatSettings={autoAttackBosses:settings.autoAttackBosses,autoRage:settings.autoRage,potions:settings.potions,disabledSkills:skillsFor(role)
    .map(skill=>skill.id).filter(skillId=>!settings.enabled(skillId))};
  const savedZoneId=source.currentZoneId??source.zoneId;
  const savedZone=getRegion(savedZoneId);
  const zone=savedZone??mainTown;
  const gridX=uint(source.gridX,zone.spawn.x), gridY=uint(source.gridY,zone.spawn.y);
  const validPosition=Boolean(savedZone)&&!legacyWorldId(savedZoneId)&&gridX<zone.width&&gridY<zone.height;
  const profile=heroProfile(role,progress,{},()=>0,savedLoot,Object.fromEntries(Object.entries(equippedItems).map(([slot,item])=>[slot,lootItem(item)])),0,{},false,collection,guildEffects(savedLoot.guild.rank));
  const weaknessUntil=uint(source.soulWeaknessUntil);
  return {
    saveVersion,version:releaseVersion,skillLearningVersion,slotId:slot,tradeIdentity:typeof source.tradeIdentity==='string'&&/^[a-z0-9-]{1,80}$/.test(source.tradeIdentity)?source.tradeIdentity:'legacy-'+slot,
    characterId:validCharacterId(source.characterId)?source.characterId:null,
    characterName,classId:id,level:profile.level,levelCap:profile.levelCap,exp:profile.xp,gold:savedLoot.wallet,
    availableAP:profile.remaining,baseStats:profile.baseAttributes,statVersion:statLayoutVersion,
    legacyBonusAP:profile.legacyBonusAP,legacyFreeReset:profile.legacyFreeReset,currentHP:vitals(source.currentHP,profile.maxHp),
    currentMP:vitals(source.currentMP,profile.maxMp),
    respawnPoint:canonicalRespawnPoint(source.respawnPoint,getRegion),
    outlawRespawnPoint:canonicalOutlawPoint(source.outlawRespawnPoint??source.respawnPoint,getRegion),
    deathReport:source.currentHP===0?cleanDeathReport(source.deathReport):null,
    soulWeaknessUntil:weaknessUntil>now?Math.min(weaknessUntil,now+resurrectionSicknessMs):0,
    learnedSkills,hotbarSlots,supportHotbarSlots,manualTacticalSkill,autoCombatSettings,audioSettings,impactMode,equippedItems,equipmentPresets:savedLoot.equipmentPresets,
    unlockedTomes:savedLoot.unlockedTomes,equippedTomeSlots:savedLoot.equippedTomeSlots,npcProgress:savedLoot.npcProgress,
    questState:savedLoot.questState,handoverEvents:savedLoot.handoverEvents,guild:savedLoot.guild,civilizationReputation:savedLoot.civilizationReputation,trialTower:savedLoot.trialTower,zoneKills:savedLoot.zoneKills,zoneHuntClaims:savedLoot.zoneHuntClaims,
    hardRules:savedLoot.hardRules,alignment:savedLoot.hardRules.alignment,vitality:savedLoot.hardRules.vitality,
    trainingPity:savedLoot.hardRules.trainingPity,achievements:savedLoot.hardRules.achievements,
    unlockedStations:savedLoot.unlockedStations,inventoryItems:savedLoot.bag.map(saveItem),bagCapacity:savedLoot.bagCapacity,collectionBagBonus:savedLoot.collectionBagBonus,
    migrationWarehouse:savedLoot.migrationWarehouse.map(saveItem),currentZoneId:zone.id,gridX:validPosition?gridX:zone.spawn.x,
    gridY:validPosition?gridY:zone.spawn.y,tutorialStep,tutorialSeen:tutorialStep===tutorialLength,updatedAt:uint(source.updatedAt,now),
    revision:uint(source.revision),
    modules:{...modules,[activeHeroKey]:id,[nk]:characterName,[pk]:JSON.stringify(progress),
      [lootKey]:JSON.stringify(savedLoot),[audioSettingsKey]:JSON.stringify(audioSettings),[impactSettingsKey]:impactMode,
      [hk]:JSON.stringify({active,bars,tactical,support}),[huntKey]:JSON.stringify(autoCombatSettings)},
  };
}

function decode(raw,limit=maxCodeSize){
  if(typeof raw!=='string'||!raw.trim()||raw.length>limit)fail('存檔代碼空白或超出大小限制。');
  try{
    const data=Uint8Array.from(atob(raw.trim()),char=>char.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
  }catch{fail('存檔代碼格式不正確。');}
}
function checked(value){
  const version=value?.saveVersion??1;
  if(!Number.isSafeInteger(version)||version<1)fail('存檔版本格式不正確。');
  if(version>saveVersion)fail('存檔來自較新的遊戲版本。');
  if(!getHeroRole(value?.classId??value?.role))fail('存檔職業無法辨識。');
  return value;
}
function encode(value,limit=maxCodeSize){
  const bytes=new TextEncoder().encode(JSON.stringify(value));
  let text='';
  for(let offset=0;offset<bytes.length;offset+=8192)text+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
  const code=btoa(text);
  if(code.length>limit)fail('此存檔已超過備份代碼大小限制。');
  return code;
}

async function backupChecksum(payload){
  if(!globalThis.crypto?.subtle)fail('存檔校驗需要 HTTPS 或 localhost。');
  const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export class SaveManager {
  constructor(storage,{now=Date.now,status=()=>{}}={}){
    Object.assign(this,{storage,now,status});
  }

  requireStorage(){
    if(!this.storage)fail('瀏覽器目前無法使用本機存檔。');
    return this.storage;
  }

  accountEnvelope(){
    const raw=this.requireStorage().getItem(accountKey);
    if(this.cachedAccount?.raw!==raw)this.cachedAccount={raw,saved:parse(raw)};
    return this.cachedAccount;
  }

  raw(slot){
    requireSlot(slot);
    const storage=this.requireStorage(),{saved:account}=this.accountEnvelope();
    if(account?.pending?.slot===slot&&typeof account.pending.raw==='string')return account.pending.raw;
    const journals=account?.pending?.other;
    return (Array.isArray(journals)?journals.find(row=>row?.slot===slot&&typeof row.raw==='string')?.raw:null)??storage.getItem(slotKey(slot));
  }

  issueCharacterId(slot,preferred){
    const occupied=new Set(slotIds.filter(other=>other!==slot).map(other=>parse(this.raw(other))?.characterId));
    if(validCharacterId(preferred)&&!occupied.has(preferred))return preferred;
    let id;
    do{id=randomCharacterId();}while(occupied.has(id));
    return id;
  }

  readCharacter(slot,raw){
    const source=checked(parse(raw));
    if(validCharacterId(source.characterId))return {raw,source};
    this.settleAccount();
    if(this.raw(slot)!==raw)fail('此欄位已在另一個視窗更新，請返回大廳重新載入。');
    source.characterId=this.issueCharacterId(slot);
    const next=JSON.stringify(source);
    this.requireStorage().setItem(slotKey(slot),next);
    return {raw:next,source};
  }

  inspect(slot){
    const raw=this.raw(slot);
    if(raw===null)return {slot,state:'empty'};
    try{
      const account=this.accountEnvelope().saved;
      const {source}=this.readCharacter(slot,raw);
      const data=saveRecord(source,slot,this.now(),collectionBenefits(account?.collectionIds));
      return {slot,state:'ready',data};
    }
    catch(error){return {slot,state:'invalid',message:error.message};}
  }

  list(){return slotIds.map(slot=>this.inspect(slot));}

  account(){
    const {raw,saved}=this.accountEnvelope();
    if(raw===null)return {revision:0,sharedStorage:[],warehouseCapacity:baseWarehouseSlots,tradeMarket:cleanTradeMarket(),
      ancient:cleanAncientState(),collectionIds:[],huntingZones:[],expedition:null,...cleanAccountResearch(),pending:null};
    if(!saved||!Array.isArray(saved.sharedStorage))fail('帳號共用倉庫存檔無法讀取。');
    const transaction=saved.pending;
    if(transaction&&(!slotIds.includes(transaction.slot)||typeof transaction.raw!=='string'))fail('共用倉庫轉移紀錄無法讀取。');
    if(transaction?.other!=null&&(!Array.isArray(transaction.other)||transaction.other.some(row=>!slotIds.includes(row?.slot)||typeof row.raw!=='string')))
      fail('舊版跨角色交易紀錄無法讀取。');
    return {revision:uint(saved.revision),sharedStorage:normalizeLootSave({warehouse:[...saved.sharedStorage,...retiredAuctionBooks(saved.tradeMarket)]},this.now()).warehouse,
      warehouseCapacity:cleanCapacity(saved.warehouseCapacity,baseWarehouseSlots,maxWarehouseSlots),
      tradeMarket:cleanTradeMarket(saved.tradeMarket),ancient:cleanAncientState(saved.ancient??saved.villageEstate?.ancient),
      ...cleanAccountResearch(saved),collectionIds:cleanCollection(saved.collectionIds),huntingZones:cleanHuntZones(saved.huntingZones),
      expedition:cleanExpedition(saved.expedition),pending:transaction??null};
  }

  settleAccount(account){
    if(!account){
      if(!this.accountEnvelope().saved?.pending)return;
      account=this.account();
    }
    if(!account.pending)return;
    const storage=this.requireStorage(),{slot,raw}=account.pending;
    for(const row of account.pending.other??[])
      if(storage.getItem(slotKey(row.slot))!==row.raw)storage.setItem(slotKey(row.slot),row.raw);
    if(storage.getItem(slotKey(slot))!==raw)storage.setItem(slotKey(slot),raw);
    storage.setItem(accountKey,JSON.stringify({...account,pending:null}));
  }

  settleResearch(){
    const current=this.account(),result=ResearchQueueManager.settle(current,this.now());
    if(!result.completed.length)return {revision:current.revision,...result.account};
    this.settleAccount(current);
    const next={...current,...result.account,pending:null,revision:current.revision+1};
    this.requireStorage().setItem(accountKey,JSON.stringify(next));
    return {revision:next.revision,...result.account};
  }

  writeShared(slot,draft,expectedRaw,{items,market,research,revision,capacity,ancient,collectionIds,huntingZones,expedition,other=[]}){
    const storage=this.requireStorage();
    const current=this.account();
    if(current.revision!==revision||this.raw(slot)!==expectedRaw||other.some(row=>this.raw(row.slot)!==row.expected))
      fail('帳號資料已更新，請重新確認。');
    const warehouseCapacity=cleanCapacity(capacity??current.warehouseCapacity,baseWarehouseSlots,maxWarehouseSlots);
    if((items?.length??current.sharedStorage.length)>warehouseCapacity)fail('共用倉庫已滿。');
    this.settleAccount(current);
    const collection=collectionBenefits(collectionIds??current.collectionIds);
    const updated=saveRecord({...draft,updatedAt:this.now(),revision:uint(parse(expectedRaw)?.revision)+1},slot,this.now(),collection);
    const raw=JSON.stringify(updated);
    // A single browser storage write makes both sides of the transfer authoritative.
    const others=other.map(row=>({slot:row.slot,raw:JSON.stringify(saveRecord({...row.draft,updatedAt:this.now(),
      revision:uint(parse(row.expected)?.revision)+1},row.slot,this.now(),collection))}));
    const account={revision:revision+1,sharedStorage:items??current.sharedStorage,warehouseCapacity,tradeMarket:market??current.tradeMarket,
      ancient:ancient===undefined?current.ancient:cleanAncientState(ancient),
      ...cleanAccountResearch(research??current),collectionIds:collection.ids,huntingZones:cleanHuntZones(huntingZones??current.huntingZones),
      expedition:expedition===undefined?current.expedition:cleanExpedition(expedition),pending:{slot,raw,other:others}};
    storage.setItem(accountKey,JSON.stringify(account));
    try{this.settleAccount(account);}catch{ /* The journal is already durable and is retried on the next write. */ }
    return {updated,raw};
  }

  write(slot,draft,expectedRaw){
    const storage=this.requireStorage();
    this.settleAccount();
    if(this.raw(slot)!==expectedRaw)fail('此欄位已在另一個視窗更新，請返回大廳重新載入。');
    const updated=saveRecord({...draft,updatedAt:this.now(),revision:uint(parse(expectedRaw)?.revision)+1},slot,this.now(),this.collectionStatus());
    const raw=JSON.stringify(updated);
    storage.setItem(slotKey(slot),raw);
    return {updated,raw};
  }

  create(slot,classId,name){
    const current=this.raw(slot);
    if(current!==null)fail('這個角色欄位已有存檔。');
    if(!cleanName(name))fail('請輸入角色名稱。');
    const draft={classId,characterId:this.issueCharacterId(slot),characterName:cleanName(name),inventoryItems:starterBag,
      tradeIdentity:identity(slot),skillLearningVersion};
    return this.write(slot,draft,current).updated;
  }

  migrateLegacy(){
    const storage=this.requireStorage();
    if(storage.getItem(legacyMigrated))return;
    if(this.list().every(entry=>entry.state==='empty')){
      const oldRole=getHeroRole(storage.getItem(activeHeroKey));
      const hasRole=role=>Boolean(cleanName(storage.getItem(heroNameKey(role.id)))||
        parse(storage.getItem(progressKey(role.id)))?.xp>0);
      const existing=heroRoles.find(hasRole);
      const loot=parse(storage.getItem(lootKey)??storage.getItem('xuanchao-hero-trial-v1'));
      const role=oldRole??existing??(loot?.bag?.length||loot?.wallet?defaultHeroRole:null);
      if(role){
        const id=role.id, modules={};
        for(let index=0;index<storage.length;index++){
          const key=storage.key(index);
          if(key&&ownsKey(key,id))modules[key]=storage.getItem(key);
        }
        if(loot&&!modules[lootKey])modules[lootKey]=JSON.stringify(loot);
        this.write(1,{classId:id,characterId:this.issueCharacterId(1),modules,inventoryItems:starterBag,tutorialSeen:true},null);
      }
    }
    storage.setItem(legacyMigrated,'1');
  }

  collectionStatus(){
    const source=this.accountEnvelope().saved?.collectionIds;
    if(!this.cachedCollection||this.cachedCollection.source!==source)this.cachedCollection={source,value:collectionBenefits(source)};
    return this.cachedCollection.value;
  }

  checkExpeditionSlot(slot){
    const pending=cleanExpedition(this.accountEnvelope().saved?.expedition);
    if(pending?.leader==='slot-'+slot&&pending.readyAt>this.now())fail('此角色仍在航路遠征中。');
  }

  open(slot){
    this.checkExpeditionSlot(slot);
    const stored=this.raw(slot);
    if(!stored)fail('找不到這個角色欄位。');
    let {raw,source}=this.readCharacter(slot,stored);
    let data=saveRecord(source,slot,this.now(),this.collectionStatus());
    let capture=()=>({}), frozen=false;
    const recordQuests=(loot,events)=>{
      for(const event of events)loot.questState=advanceQuestEvent(loot.questState,event,this.now(),data.level);
      return loot;
    };
    const questModules=(modules,events)=>{
      if(!events.length)return modules;
      const loot=JSON.parse(modules[lootKey]);
      return {...modules,[lootKey]:JSON.stringify(recordQuests(loot,events))};
    };
    const commit=(modules=data.modules,extra={},shared=null)=>{
      if(frozen)fail('存檔已停用，請回到大廳重新選擇角色。');
      try{
        this.status('saving');
        const draft={...data,...capture(),...extra,modules};
        const {updated,raw:nextRaw}=shared?this.writeShared(slot,draft,raw,shared):this.write(slot,draft,raw);
        data=updated;raw=nextRaw;
        return true;
      }catch(error){
        this.status('error',error.message);
        throw error;
      }
    };
    const storage={
      getItem:key=>readable(key,data.modules),
      setItem:(key,value)=>{
        if(!ownsKey(key,data.classId))return;
        const fields=key===heroNameKey(data.classId)?{characterName:cleanName(value)}:{};
        commit({...data.modules,[key]:String(value)},fields);
      },
    };
    const thisManager=this;
    function ancientWithArmament(){
      const account=thisManager.account(), {ancient}=account;
      if(!ancient.hero?.weaponUid)return ancient;
      const armament=ancientArmament(ancient.hero,account.sharedStorage);
      return {...ancient,hero:{...ancient.hero,armament}};
    }
    const activeExpedition=()=>cleanExpedition(thisManager.accountEnvelope().saved?.expedition);
    const ancientDeployed=()=>{
      const run=activeExpedition();
      return Boolean(run&&run.leader===thisManager.account().ancient.hero?.id&&run.readyAt>thisManager.now());
    };
    function expeditionOptions(account){
      const rows=thisManager.list().filter(row=>row.state==='ready');
      const visited=new Set(['east']);
      for(const row of rows){
        const zones=parse(row.data.modules[zoneKey])?.visited;
        for(const id of [row.data.currentZoneId,...(Array.isArray(zones)?zones:[])])visited.add(legacyWorldBlockId(id));
      }
      const libraryResearch=researchEffects(account.accountResearchLevels);
      const leaders=rows.filter(row=>row.slot!==slot&&row.data.currentHP>0).map(({slot:idleSlot,data:entry})=>{
        const role=getHeroRole(entry.classId),rankAt=id=>entry.learnedSkills[id]?.rank??0;
        const loadout=Object.fromEntries(Object.entries(entry.equippedItems).map(([place,stack])=>[place,lootItem(stack)]));
        const profile=heroProfile(role,parse(entry.modules[progressKey(role.id)]),{},rankAt,entry,loadout,0,libraryResearch,false,
          collectionBenefits(account.collectionIds),guildEffects(entry.guild.rank));
        const power=heroCombatPower(role,profile,{loadout,library:entry,rankAt,researchLevels:account.accountResearchLevels}).total;
        return {id:'slot-'+idleSlot,name:entry.characterName,power};
      });
      const hero=ancientWithArmament().hero;
      if(hero?.hp>0&&hero.loyalty>=30)leaders.push({id:hero.id,name:ancientHero(hero.id)?.name??hero.id,
        power:Math.round(ancientLevel(hero)*110+(hero.armament?.power??0)*10+hero.loyalty*8)});
      return {leaders,blocks:legacyContentBlocks.filter(block=>visited.has(block.id))};
    }
    return {
      slot,storage,get data(){return data;},
      get questState(){return data.questState;},
      get ancient(){return ancientWithArmament();},
      get ancientOnExpedition(){return ancientDeployed();},
      get huntingMilestones(){const {saved}=thisManager.accountEnvelope();return {zones:cleanHuntZones(saved?.huntingZones),revision:uint(saved?.revision)};},
      commitHuntingMilestone(next,zones,revision){return commit({...data.modules,[lootKey]:JSON.stringify(next)},{},{huntingZones:zones,revision});},
      expeditionView(){
        const account=thisManager.account();
        return account.expedition?{run:account.expedition}:expeditionOptions(account);
      },
      startExpedition(leader,block,hours){
        const account=thisManager.account();
        if(account.expedition||!expeditionHours.includes(hours))return {status:'locked'};
        const {leaders,blocks}=expeditionOptions(account), chosen=leaders.find(row=>row.id===leader);
        if(!chosen||!blocks.some(row=>row.id===block))return {status:'locked'};
        const expedition=cleanExpedition({leader,name:chosen.name,power:chosen.power,block,hours,startedAt:thisManager.now()});
        commit(data.modules,{},{expedition,revision:account.revision});
        return {status:'success',expedition};
      },
      expeditionClaim(){
        const account=thisManager.account(),run=account.expedition;
        return run&&run.readyAt<=thisManager.now()?{run,revision:account.revision}:null;
      },
      commitExpeditionClaim(next,{run,revision}){
        const current=thisManager.account();
        if(current.revision!==revision||current.expedition?.startedAt!==run.startedAt||
          run.readyAt>thisManager.now())fail('遠征紀錄已更新，請重新開啟航路司。');
        return commit({...data.modules,[lootKey]:JSON.stringify(next)},{},{expedition:null,revision});
      },
      get collection(){const {saved}=thisManager.accountEnvelope();return {ids:cleanCollection(saved?.collectionIds),revision:uint(saved?.revision)};},
      commitCollection(next,collectionIds,revision){return commit({...data.modules,[lootKey]:JSON.stringify(next)},{},{collectionIds,revision});},
      get sharedStorage(){const account=thisManager.account();return {items:account.sharedStorage,capacity:account.warehouseCapacity,revision:account.revision};},
      commitShared(next,items,revision,capacity){return commit({...data.modules,[lootKey]:JSON.stringify(next)},{},{items,revision,capacity});},
      get tradeMarket(){const account=thisManager.account();return {market:account.tradeMarket,revision:account.revision,vault:account.sharedStorage};},
      commitTrade(next,market,revision){return commit({...data.modules,[lootKey]:JSON.stringify(next)},{},{market,revision});},
      get research(){return thisManager.settleResearch();},
      commitResearch(next,research,revision){return commit({...data.modules,[lootKey]:JSON.stringify(next)},{},{research,revision});},
      ancientCommand(action){
        if(ancientDeployed())return {status:'locked'};
        const account=thisManager.account(),ancient=account.ancient;
        const hadHero=Boolean(ancient.hero);
        const loot=JSON.parse(data.modules[lootKey]);
        let result;
        if(action.kind==='award'){
          if(!ancient.hero||!ancient.hero.hp||ancient.hero.loyalty<30)return {status:'missing'};
          const medal=loot.bag.find(item=>item.id==='quest_gold_medal'&&item.quantity>0);
          if(!medal)return {status:'materials'};
          medal.quantity--;
          ancient.hero.merit+=30;
          ancient.hero.loyalty=Math.min(100,ancient.hero.loyalty+15);
          result={status:'success',coins:0};
        }else if(action.kind==='arm'){
          if(!ancient.hero||!ancient.hero.hp||ancient.hero.loyalty<30)return {status:'missing'};
          if(action.uid){
            const item=account.sharedStorage.find(stack=>stack.uid===action.uid);
            if(!ancientCanArm(ancient.hero,item))return {status:'invalid'};
            ancient.hero.weaponUid=item.uid;
          }else delete ancient.hero.weaponUid;
          result={status:'success',coins:0};
        }else result=ancientOrder(ancient,action,loot.wallet,thisManager.now());
        if(result.status!=='success')return result;
        loot.wallet-=result.coins;
        const modules={...data.modules,[lootKey]:JSON.stringify(loot)};
        commit(questModules(modules,!hadHero&&ancient.hero?[{type:'ancient'}]:[]),{},{ancient,revision:account.revision});
        return result;
      },
      ancientBattle(owner,change){
        if(ancientDeployed())return false;
        const account=thisManager.account(),ancient=account.ancient,hero=ancient.hero;
        if(!hero||hero.id!==owner||hero.duty!=='follow')return false;
        hero.hp=Math.max(0,Math.min(ancientMaxHp(hero),hero.hp+(change.hp??0)));
        hero.xp+=change.xp??0;hero.merit+=change.merit??0;
        hero.loyalty=Math.max(0,Math.min(100,hero.loyalty+(change.loyalty??0)));
        settleAncient(ancient,thisManager.now());
        commit(data.modules,{},{ancient,revision:account.revision});return true;
      },
      commitCarriageTravel(next,currentZoneId,at){return commit({...data.modules,[lootKey]:JSON.stringify(next)},
        {currentZoneId,gridX:at.x,gridY:at.y});},
      bindSanctuary(point){
        const site=sanctuarySite(getRegion(point.zoneId));
        const state={...data,...capture()};
        if(!site||site.arrivalOnly||!state.currentHP||state.currentZoneId!==point.zoneId||
          !insideSanctuary(site,state.gridX,state.gridY))fail('請在可綁定的聖殿內與祭司交談。');
        if(data.alignment<0&&!site.outlaw)fail('正規聖殿拒絕紅名角色綁定。');
        return commit(questModules(data.modules,[{type:'sanctuary'}]),{respawnPoint:site.respawnPoint,
          outlawRespawnPoint:site.outlaw?site.respawnPoint:data.outlawRespawnPoint});
      },
      commitDeath(next,progress,report){
        if(data.deathReport)fail('死亡結算已寫入。');
        return commit({...data.modules,[lootKey]:JSON.stringify(next),[progressKey(data.classId)]:JSON.stringify(progress)},
          {currentHP:0,deathReport:report});
      },
      reviveAtSanctuary({hp,mp}){
        if(data.currentHP>0)fail('角色已復活。');
        const point=resolveSanctuaryRespawn(data.respawnPoint,data.alignment,getRegion,data.outlawRespawnPoint);
        return commit(data.modules,{currentZoneId:point.zoneId,gridX:point.x,gridY:point.y,currentHP:hp,currentMP:mp,
          soulWeaknessUntil:thisManager.now()+resurrectionSicknessMs,deathReport:null});
      },
      commitSanctuaryPrayer(next,{hp,mp}){
        const state={...data,...capture()};
        const site=sanctuarySite(getRegion(state.currentZoneId));
        if(!state.currentHP||!insideSanctuary(site,state.gridX,state.gridY)||data.alignment<0&&!site.outlaw)
          fail('請在允許進入的聖殿內祈禱。');
        return commit({...data.modules,[lootKey]:JSON.stringify(next)},{currentHP:hp,currentMP:mp,soulWeaknessUntil:0});
      },
      bind(fn){capture=fn;},flush(){return commit();},
      setTutorialStep(step){return commit(data.modules,{tutorialStep:Math.max(data.tutorialStep,cleanTutorialStep(step))});},
      dismissTutorial(){return commit(data.modules,{tutorialStep:tutorialLength,tutorialSeen:true});},
      detach(){frozen=true;},
    };
  }

  async export(slot){
    const entry=this.inspect(slot);
    if(entry.state!=='ready')fail('這個角色欄位沒有可匯出的存檔。');
    const account=this.account();
    const payload=encode({...entry.data,accountAncient:account.ancient,accountCollection:account.collectionIds,accountHuntingZones:account.huntingZones});
    return encode({version:releaseVersion,payload,sha256:await backupChecksum(payload)},maxEnvelopeSize);
  }

  async previewImport(code,slot){
    requireSlot(slot);
    let input=decode(code,maxEnvelopeSize);
    const wrapped=[releaseVersion,'0.9.0','0.8.0'].includes(input?.version)&&Object.hasOwn(input,'payload');
    if(wrapped){
      if(typeof input.payload!=='string'||!(/^[a-f0-9]{64}$/u).test(input.sha256??'')||
        input.sha256!==await backupChecksum(input.payload))fail('存檔校驗碼不符。');
      input=decode(input.payload);
    }else if((input?.saveVersion??0)>=checksummedSaveVersion||input?.version===releaseVersion)fail('此版本存檔缺少校驗碼。');
    const accountCollection=wrapped?cleanCollection(input.accountCollection):[];
    const collection=collectionBenefits([...this.collectionStatus().ids,...accountCollection]);
    return {...saveRecord(checked(input),slot,this.now(),collection),accountCollection,accountHuntingZones:wrapped?cleanHuntZones(input.accountHuntingZones):[],accountAncient:cleanAncientState(input.accountAncient)};
  }

  async import(code,slot,confirmOverwrite){
    const data=await this.previewImport(code,slot);
    this.checkExpeditionSlot(slot);
    if(this.raw(slot)!==null&&this.confirmation(slot)!==confirmOverwrite)fail('覆寫必須輸入欄位的確認文字。');
    const raw=this.raw(slot);
    if(raw!==null)this.checkTradeEscrow(parse(raw)?.tradeIdentity??'legacy-'+slot);
    const account=this.account();
    const held=[...account.sharedStorage,...account.tradeMarket.offers.map(offer=>offer.item),...account.tradeMarket.peer.bag];
    const settled=account.tradeMarket.history.filter(row=>row.item.uid&&!row.sim).map(row=>row.item.uuid);
    for(const entry of this.list())if(entry.slot!==slot&&entry.state==='ready')
      held.push(...entry.data.inventoryItems.filter(item=>settled.includes(item.uuid)));
    const occupied=new Set(held.flatMap(item=>item.uid?[item.uid,item.uuid]:[]));
    if(data.inventoryItems.some(item=>item.uid&&(occupied.has(item.uid)||occupied.has(item.uuid))))
      fail('匯入的裝備仍在其他角色、共用倉庫或交易所。');
    const draft={...data,characterId:this.issueCharacterId(slot,data.characterId),tradeIdentity:identity(slot)};
    const collectionIds=cleanCollection([...account.collectionIds,...data.accountCollection]);
    const huntingZones=cleanHuntZones([...account.huntingZones,...data.accountHuntingZones]);
    const ancient=account.ancient.hero||account.ancient.readyAt?account.ancient:data.accountAncient;
    if(ancient!==account.ancient||collectionIds.length!==account.collectionIds.length||huntingZones.length!==account.huntingZones.length)
      return this.writeShared(slot,draft,raw,{revision:account.revision,collectionIds,huntingZones,ancient}).updated;
    return this.write(slot,draft,raw).updated;
  }

  checkTradeEscrow(owner){
    const {tradeMarket}=this.account();
    if(tradeMarket.offers.some(row=>row.seller===owner)||tradeMarket.history.some(row=>row.seller===owner&&!row.claimed))
      fail('請先下架寄售品並領取拍賣行貨款。');
  }

  confirmation(slot){
    return this.inspect(slot).data?.characterName??('刪除第'+slot+'號');
  }

  remove(slot,typed){
    this.checkExpeditionSlot(slot);
    if(this.raw(slot)===null||typed!==this.confirmation(slot))fail('確認文字不符，角色已保留。');
    this.checkTradeEscrow(parse(this.raw(slot))?.tradeIdentity??'legacy-'+slot);
    this.settleAccount();
    this.requireStorage().removeItem(slotKey(slot));
  }
}

