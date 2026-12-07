import { skillsFor } from './map-hero-skills.js';
import { worldNumber } from './map-world-regions.js';

export const EquipmentSlots=Object.freeze({
  MAIN_HAND:'weapon',OFF_HAND:'offhand',HEAD:'head',BODY:'body',FEET:'feet',NECK:'neck',RING_1:'ring1',RING_2:'ring2',
});
export const equipmentSlots=Object.freeze({
  weapon:'主手',offhand:'副手',head:'頭盔',body:'胸甲',feet:'戰靴',neck:'項鍊',ring1:'左戒',ring2:'右戒',
});
export const armorClasses=Object.freeze({
  greatsword:'HEAVY',knight:'HEAVY',berserker:'HEAVY',
  samurai:'LIGHT',ninja:'LIGHT',archer:'LIGHT',alchemist:'LIGHT',
  taoist:'ROBE',hexer:'ROBE',mage:'ROBE',priest:'ROBE',
});
export const armorLabels={HEAVY:'重甲',LIGHT:'輕甲',ROBE:'法袍'};
export const equipmentTiers=Object.freeze([
  {tier:1,requiredLevel:1,name:'粗製',scale:1,metal:'#87908a',cloth:'#5f6153',trim:'#b3a182'},
  {tier:2,requiredLevel:10,name:'潮汐青銅',scale:1.85,metal:'#ae8054',cloth:'#595243',trim:'#e4c191'},
  {tier:3,requiredLevel:20,name:'幽冥精鋼',scale:3,metal:'#6f8fae',cloth:'#374862',trim:'#c1e0ed'},
  {tier:4,requiredLevel:30,name:'黑曜秘銀',scale:4.45,metal:'#6e5e86',cloth:'#36344d',trim:'#ceb6ec'},
  {tier:5,requiredLevel:40,name:'深淵龍骨',scale:6.25,metal:'#d1af75',cloth:'#61483f',trim:'#f5dcb7'},
  {tier:6,requiredLevel:50,name:'太古神話',scale:8.4,metal:'#80bcba',cloth:'#325966',trim:'#f8d996'},
]);
export const EquipmentRarity=Object.freeze({
  common:{multiplier:1,affixes:0},uncommon:{multiplier:1.2,affixes:1},rare:{multiplier:1.45,affixes:2},
  epic:{multiplier:1.8,affixes:3},legendary:{multiplier:2.3,affixes:4},mythic:{multiplier:3,affixes:4},
});
const kit={
  greatsword:['斷潮巨劍',true,'physical'],samurai:['澄火太刀',true,'physical'],
  knight:['銘潮單手劍',false,'physical','潮紋大盾'],
  berserker:['震灣主戰錘',false,'physical','震灣副戰錘'],
  ninja:['隱潮主苦無',false,'physical','隱潮副苦無'],
  archer:['聽風長弓',true,'physical'],
  taoist:['玄紋桃木劍',false,'magic','伏潮八卦鏡'],
  hexer:['暮骨頭骨法器',false,'magic','縛魂銅缽'],
  alchemist:['晶流煉金瓶',false,'hybrid','煉金手弩'],
  mage:['星礁雙手法杖',true,'magic'],
  priest:['曦潮權杖',false,'magic','晨星聖典'],
};
const offense={
  physical:{attack:10,magicAttack:1},magic:{attack:2,magicAttack:10},hybrid:{attack:8,magicAttack:8},
};
const armorBase={
  HEAVY:{armor:10,magicArmor:4,hp:21},LIGHT:{armor:7,magicArmor:5,hp:16},ROBE:{armor:4,magicArmor:9,hp:13},
};
const gear=(id,name,slot,icon,weight,base,requirements={})=>({
  id,name,slot,icon,weight,base,kind:'equipment',...requirements,
  description:'穿戴後生效，可交給城鎮鐵匠強化。',
});
const weapons=Object.entries(kit).flatMap(([role,[name,twoHanded,damage,offhand]])=>{
  const base=Object.fromEntries(Object.entries(offense[damage]).map(([key,value])=>[key,twoHanded?value*1.45:value]));
  const entries=[gear('gear_weapon_'+role,name,'weapon',11,twoHanded?7:5,base,{role,twoHanded})];
  if(offhand){
    const offBase=role==='knight'?{armor:7,magicArmor:3,hp:16}:
      damage==='magic'?{attack:.5,magicAttack:4,magicArmor:2}:{attack:4,magicAttack:damage==='hybrid'?1.5:.5,armor:1};
    entries.push(gear(role==='knight'?'gear_tide_buckler':'gear_offhand_'+role,offhand,'offhand',13,3,offBase,{role,towerShield:role==='knight'}));
  }
  return entries;
});
const armors=Object.entries(armorBase).flatMap(([armorClass,base])=>[
  ['head','頭盔',.52,2],['body','胸甲',1,6],['feet','戰靴',.42,2.5],
].map(([slot,name,scale,weight])=>{
  const id=armorClass==='HEAVY'&&slot==='body'?'gear_warden_armor':'gear_'+armorClass.toLowerCase()+'_'+slot;
  return gear(id,armorLabels[armorClass]+'・'+name,slot,12,weight+(armorClass==='HEAVY'?1:0),
    Object.fromEntries(Object.entries(base).map(([key,value])=>[key,value*scale])),{armorClass});
}));
const accessories=[
  gear('gear_reef_pendant','回音墜飾','neck',14,.6,{armor:2.5,magicArmor:3.2,hp:10}),
  gear('gear_tide_ring','潮印戒','ring1',14,.3,{attack:1.8,magicAttack:1.8,magicArmor:1.8},{slots:['ring1','ring2']}),
];
export const EquipmentRegistry=Object.freeze(Object.fromEntries([...weapons,...armors,...accessories].map(item=>[item.id,item])));
export const equipmentItems=EquipmentRegistry;
export const forgeCores=Object.freeze({
  forge_sun_core:{name:'瑪雅大祭司核心魂石',map:120,tier:'small',source:'120 瑪雅曆刻大祭司'},
  forge_feather_core:{name:'羽蛇炎龍核心魂石',map:150,tier:'grand',source:'150 焚天羽蛇炎龍・魁札爾科亞特爾'},
  forge_gate_core:{name:'刻耳柏洛斯核心魂石',map:195,tier:'grand',source:'195 冥界三頭地獄犬・刻耳柏洛斯'},
  forge_pantheon_core:{name:'萬神核心魂石',map:200,tier:'world',source:'200 萬神終焉祭壇世界首領'},
});
const blueprints=[
  [80,{basic_ore:3,bronze_ore:2}],
  [450,{bronze_ore:8,talisman_papyrus:2}],
  [1750,{nether_steel_sand:8,moonlit_silver_ore:4}],
  [5500,{obsidian_fragment:10,fire_crystal:5,forge_sun_core:1}],
  [15000,{tempered_sand:10,solar_gold_sand:6,forge_feather_core:1}],
  [48000,{abyssal_dragon_bone:12,primordial_mithril:8,mythic_crystal:4,forge_gate_core:1,forge_pantheon_core:1}],
];
export function equipmentBlueprint(id,tier){
  const item=gearTemplate(id),rank=equipmentTiers[tier-1],blueprint=blueprints[tier-1];
  if(!item||!rank||!blueprint)return null;
  const [baseFee,items]=blueprint;
  const scale={weapon:1.25,body:1.15,neck:.85,ring1:.75}[item.slot]??1;
  return {item,rank,fee:Math.round(baseFee*scale),
    materials:Object.entries(items).map(([id,count])=>({id,count:id.startsWith('forge_')?count:Math.ceil(count*scale)}))};
}
export function forgeRarity(roll){
  if(roll<.005)return 'legendary';
  if(roll<.10)return 'epic';
  if(roll<.45)return 'rare';
  return 'uncommon';
}
export function gearTemplate(id){return Object.hasOwn(EquipmentRegistry,id)?EquipmentRegistry[id]:null;}
export function slotsFor(item){return item?.slots??(item?[item.slot]:[]);}
export function armorTemplate(armorClass,slot){return armors.find(item=>item.armorClass===armorClass&&item.slot===slot);}
export function tierFor(level){return equipmentTiers.findLast(tier=>level>=tier.requiredLevel)??equipmentTiers[0];}
export function tierOf(stack){return equipmentTiers[stack?.tier-1]??tierFor(stack?.level??1);}
export function equipStatus(item,stack,role,level){
  if(!item||!Object.hasOwn(armorClasses,role))return 'class';
  if(item.role&&item.role!==role||item.armorClass&&item.armorClass!==armorClasses[role])return 'class';
  return level<(stack.requiredLevel??tierOf(stack).requiredLevel)?'level':'success';
}
export const handLocked=gear=>Boolean(gearTemplate(gear?.weapon?.id)?.twoHanded);

const affixRanges={
  str:[1,3,1],vit:[1,3,1],agi:[1,3,1],dex:[1,3,1],int:[1,3,1],spi:[1,3,1],
  critical:[.008,.018,.003],criticalDamage:[.025,.05,.008],attackSpeed:[.01,.025,.004],
  castHaste:[.01,.023,.004],statusChance:[.012,.026,.004],dotDamage:[.02,.04,.008],poise:[3,8,2],
};
export const affixLabels={
  str:'力量',vit:'體質',agi:'敏捷',dex:'靈巧',int:'智力',spi:'精神',critical:'暴擊率',
  criticalDamage:'暴擊傷害',attackSpeed:'攻擊速度',castHaste:'前搖縮短',statusChance:'異常命中率',
  dotDamage:'持續傷害',poise:'韌性',attack:'物理攻擊',armor:'物理防禦',magicArmor:'魔法防禦',
};
const round=value=>Math.round(value*1000)/1000;
const percentAffixes=new Set(['critical','criticalDamage','attackSpeed','castHaste','statusChance','dotDamage']);
export const printAffix=({id,amount})=>affixLabels[id]+' +'+((percentAffixes.has(id)?round(amount*100)+'%':amount));

const mythics={
  weapon:{name:'太古刃心',text:'普攻傷害 +12%',basicDamage:.12},
  offhand:{name:'星隙屏障',text:'所受傷害 −8%',mitigation:.08},
  head:{name:'秘律回環',text:'技能冷卻 −12%',cooldown:.12},
  body:{name:'龍骨不滅',text:'所受傷害 −12%',mitigation:.12},
  feet:{name:'虛潮踏影',text:'移動速度 +7%',moveSpeed:.07},
  neck:{name:'定魂古契',text:'韌性 +40、反噬抵抗 +20',poise:40,karmaLimit:20},
  ring1:{name:'災印共鳴',text:'異常狀態命中率 +9%',statusChance:.09},
};
export const mythicEffect=id=>Object.hasOwn(mythics,id)?mythics[id]:null;
export function cleanAffixes(value){
  const unique=new Map();
  for(const entry of Array.isArray(value)?value:[]){
    if(Object.hasOwn(affixLabels,entry?.id)&&Number.isFinite(entry.amount)&&entry.amount>0&&
      entry.amount<=(percentAffixes.has(entry.id)?.30:30))unique.set(entry.id,{id:entry.id,amount:round(entry.amount)});
  }
  return [...unique.values()];
}
function hash(text,seed){
  let value=seed;
  for(let i=0;i<text.length;i++){value=Math.imul(value^text.charCodeAt(i),16777619);}
  return value>>>0;
}
function legacyUuid(uid){
  const bytes=[0x811c9dc5,0x17bd1019,0xfed38aff,0xa7e1b693].map(seed=>hash(uid,seed).toString(16).padStart(8,'0')).join('');
  return bytes.slice(0,8)+'-'+bytes.slice(8,12)+'-5'+bytes.slice(13,16)+'-a'+bytes.slice(17,20)+'-'+bytes.slice(20);
}
function seeded(uid){
  let value=hash(uid,0x811c9dc5);
  return ()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296);
}
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function freshUuid(){
  if(globalThis.crypto?.randomUUID)return crypto.randomUUID();
  const data=globalThis.crypto?.getRandomValues(new Uint8Array(16))??
    Uint8Array.from({length:16},()=>Math.floor(Math.random()*256));
  data[6]=data[6]&15|64;data[8]=data[8]&63|128;
  const value=Array.from(data,byte=>byte.toString(16).padStart(2,'0')).join('');
  return [value.slice(0,8),value.slice(8,12),value.slice(12,16),value.slice(16,20),value.slice(20)].join('-');
}
const pick=(array,random)=>array[Math.min(array.length-1,Math.floor(random()*array.length))];

function rollAffixes(tier,rarity,random,previous=[]){
  const wanted=EquipmentRarity[rarity].affixes;
  const mythic=rarity==='mythic';
  const retained=cleanAffixes(previous).filter(affix=>!mythic||Object.hasOwn(affixRanges,affix.id)).slice(0,wanted);
  const pool=Object.keys(affixRanges).filter(id=>!retained.some(affix=>affix.id===id));
  function amount(id,maximum){
    const [min,upper,growth]=affixRanges[id];
    const floor=min+(tier-1)*growth, ceiling=upper+(tier-1)*growth;
    return round(maximum?ceiling:percentAffixes.has(id)?floor+(ceiling-floor)*random():
      floor+Math.floor(random()*(ceiling-floor+1)));
  }
  while(retained.length<wanted){
    const id=pick(pool,random);
    pool.splice(pool.indexOf(id),1);
    retained.push({id,amount:amount(id,mythic)});
  }
  return mythic?retained.map(({id})=>({id,amount:amount(id,true)})):retained;
}
function skillBonus(template,role,random,existing){
  const compatible=Object.keys(armorClasses).filter(id=>equipStatus(template,{},id,Infinity)==='success');
  const chosen=template.role??(compatible.includes(role)?role:pick(compatible,random));
  const valid=(classId,id)=>compatible.includes(classId)&&skillsFor(classId).some(skill=>skill.id===id&&(skill.power||skill.heal||skill.renew));
  if(valid(existing?.classId,existing?.skillId))return {classId:existing.classId,skillId:existing.skillId,amount:.10};
  const skill=pick(skillsFor(chosen).filter(skill=>skill.power||skill.heal||skill.renew),random);
  return skill?{classId:chosen,skillId:skill.id,amount:.10}:null;
}

export const weaponMaterials=Object.freeze({silver:{name:'銀質',bonus:.15},holy:{name:'神聖',bonus:.20},orichalcum:{name:'奧里哈魯根',bonus:.30}});
export function weaponMonsterBonus(gear,role,region,monster,silverArrows=false){
  const number=worldNumber(typeof region==='string'?region:region?.id);
  if(!(number>=51&&number<=100||number>=151&&number<=200))return 0;
  const ids=[monster?.id,monster?.speciesId,monster?.ecologyElite,monster?.type?.id].filter(Boolean);
  const eligible=monster?.element==='亡靈'||ids.some(id=>/^(wreck-wraith|white-jiangshi|crypt-ghoul|sea-general|ghost-admiral|abyss-fiend|cerberus|leviathan)(-|$)/.test(id))||
    /亡靈|幽靈|骸骨|殭屍|惡魔|深淵邪靈/.test(monster?.name??'');
  if(!eligible)return 0;
  const bonus=weaponMaterials[gear?.weapon?.weaponMaterial]?.bonus??0;
  return Math.min(.30,bonus+(role==='archer'&&silverArrows?.15:0));
}
function assemble(template,level,rarity,tier,identity,random,{enchant=0,affixes,skillEnhancement,role,favoriteLocked=false,weaponMaterial}={}){
  return {id:template.id,templateId:template.id,uid:identity.uid,uuid:identity.uuid,rarity,level,tier:tier.tier,
    requiredLevel:tier.requiredLevel,quantity:1,enchant,...(template.slot==='weapon'&&Object.hasOwn(weaponMaterials,weaponMaterial)?{weaponMaterial}:{}),affixes:rollAffixes(tier.tier,rarity,random,affixes),
    skillEnhancement:rarity==='legendary'?skillBonus(template,role,random,skillEnhancement):null,
    mythicEffect:rarity==='mythic'?template.slot:null,...(favoriteLocked===true?{favoriteLocked:true}:{})};
}
export const EquipmentGenerator=Object.freeze({
  generate(id,level,rarity,{random=Math.random,role}={}){
    const template=gearTemplate(id);
    if(!template||!Object.hasOwn(EquipmentRarity,rarity))return null;
    const uuid=freshUuid();
    const sourceLevel=Math.min(60,Math.max(1,Math.round(Number(level)||1)));
    const material=template.slot==='weapon'&&random()<.12?pick(Object.keys(weaponMaterials),random):undefined;
    return assemble(template,sourceLevel,rarity,tierFor(sourceLevel),{uid:uuid,uuid},random,{role,weaponMaterial:material});
  },
  reforge(stack,locked,random){
    const template=gearTemplate(stack.id);
    const affixes=locked?stack.affixes.filter(affix=>affix.id===locked):[];
    return assemble(template,stack.level,stack.rarity,tierOf(stack),stack,random,{...stack,affixes});
  },
  awaken(stack,random){
    const template=gearTemplate(stack.id);
    return assemble(template,stack.level,'mythic',tierOf(stack),stack,random,{affixes:stack.affixes,favoriteLocked:stack.favoriteLocked,weaponMaterial:stack.weaponMaterial});
  },
});
export function normalizeEquipmentStack(stack){
  const template=gearTemplate(stack.id);
  if(!template||!Object.hasOwn(EquipmentRarity,stack.rarity))return null;
  const uuid=uuidPattern.test(stack.uuid??'')?stack.uuid:uuidPattern.test(stack.uid)?stack.uid:legacyUuid(stack.uid);
  return assemble(template,stack.level,stack.rarity,tierOf(stack),{uid:stack.uid,uuid},seeded(uuid),stack);
}

const heavyPenalty={head:.025,body:.03,feet:.025};
const platePoise={head:3,body:6,feet:3};
const robePenalty={head:.005,body:.01,feet:.005};
const lightBootSpeed={uncommon:.04,rare:.055,epic:.07,legendary:.085,mythic:.10};
export function inherentBootSpeed(stack){
  const template=gearTemplate(stack?.id);
  return template?.armorClass==='LIGHT'&&template.slot==='feet'?(lightBootSpeed[stack.rarity]??0):0;
}

export function itemEquipmentStats(stack){
  const template=gearTemplate(stack?.id);
  if(!template)return {};
  const scale=tierOf(stack).scale*(EquipmentRarity[stack.rarity]?.multiplier??1)*(1+(stack.enchant??0)*.065);
  const values=Object.fromEntries(Object.entries(template.base).map(([key,value])=>[key,round(scale*value)]));
  for(const {id,amount} of cleanAffixes(stack.affixes))values[id]=round((values[id]??0)+amount);
  if(template.armorClass==='HEAVY'||template.towerShield){
    values.moveSpeed=-(template.towerShield ? .03 : heavyPenalty[template.slot]);
    values.poise=(values.poise??0)+(template.towerShield?4:platePoise[template.slot]);
  }else if(template.armorClass==='ROBE'){
    const weight=robePenalty[template.slot];
    values.moveSpeed=-weight;
    values.castHaste=(values.castHaste??0)+weight*2;
    values.manaRegenRate=weight*4;
  }else{
    const speed=inherentBootSpeed(stack);
    if(speed)values.moveSpeed=speed;
  }
  const bonus=stack.rarity==='mythic'?mythicEffect(template.slot):null;
  if(bonus)for(const [key,value] of Object.entries(bonus))if(typeof value==='number')values[key]=(values[key]??0)+value;
  return values;
}
export function equipmentBonus(gear={}){
  const result={attack:0,magicAttack:0,armor:0,magicArmor:0,hp:0,enchant:gear.weapon?.enchant??0,skills:{}};
  for(const stack of Object.values(gear)){
    for(const [key,value] of Object.entries(itemEquipmentStats(stack)))result[key]=(result[key]??0)+value;
    const bonus=stack.skillEnhancement;
    if(bonus)result.skills[bonus.skillId]=(result.skills[bonus.skillId]??0)+bonus.amount;
  }
  return result;
}

export function validEquipped(saved,bag,levelAt=()=>Infinity){
  const equipped={},claimed=new Set(),byUid=new Map(bag.filter(stack=>stack.uid).map(stack=>[stack.uid,stack]));
  for(const [role,raw] of Object.entries(saved??{})){
    if(!raw||!Object.hasOwn(armorClasses,role))continue;
    const ids={...raw,neck:raw.neck??raw.accessory}, slots={};
    for(const slot of Object.keys(equipmentSlots)){
      const uid=ids[slot], stack=byUid.get(uid), item=gearTemplate(stack?.id);
      if(!stack||claimed.has(uid)||equipStatus(item,stack,role,levelAt(role))!=='success'||!slotsFor(item).includes(slot))continue;
      if(slot==='offhand'&&gearTemplate(byUid.get(slots.weapon)?.id)?.twoHanded)continue;
      slots[slot]=uid;claimed.add(uid);
    }
    if(Object.keys(slots).length)equipped[role]=slots;
  }
  return equipped;
}

export function normalizeLegacyArmor(bag,equipped){
  const legacyWear=new Map(Object.entries(equipped??{}).flatMap(([role,slots])=>slots?.body?[[slots.body,role]]:[]));
  return bag.map(stack=>{
    const role=legacyWear.get(stack?.uid);
    const armorClass=Object.hasOwn(armorClasses,role)?armorClasses[role]:null;
    if(stack?.id!=='gear_warden_armor'||!armorClass||armorClass==='HEAVY'||stack.templateId)return stack;
    const id=armorTemplate(armorClass,'body').id;
    return {...stack,id};
  });
}

