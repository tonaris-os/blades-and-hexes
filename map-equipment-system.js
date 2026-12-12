import { skillsFor } from './map-hero-skills.js';
import { currentSkillId } from './map-skill-ids.js';
import { worldNumber } from './map-world-regions.js';
import { getHeroRole } from './map-hero-roles.js';
import { civilizationSets,civilizationSetId,cleanCivilizationSet,cleanMythicSkillMod,rollMythicSkillMod } from './map-equipment-sets.js';

export const EquipmentSlots=Object.freeze({
  MAIN_HAND:'weapon',OFF_HAND:'offhand',HEAD:'head',BODY:'body',FEET:'feet',NECK:'neck',RING_1:'ring1',RING_2:'ring2',
});
export const equipmentSlots=Object.freeze({
  weapon:'主手',offhand:'副手',head:'頭盔',body:'胸甲',feet:'戰靴',neck:'項鍊',ring1:'左戒',ring2:'右戒',
});
export const armorClasses=Object.freeze({
  greatsword:'HEAVY',knight:'HEAVY',berserker:'HEAVY',
  samurai:'LIGHT',ninja:'LIGHT',archer:'LIGHT',alchemist:'LIGHT',jester:'LIGHT',
  taoist:'ROBE',hexer:'ROBE',mage:'ROBE',priest:'ROBE',
});
export const armorLabels={HEAVY:'重甲',LIGHT:'輕甲',ROBE:'法袍'};
export const vocationArmorStyles=Object.freeze({
  taoist:Object.freeze({head:'鎮符道冠',body:'陰陽八卦寬袖道袍',feet:'雲紋法履'}),
  hexer:Object.freeze({head:'白骨羽冠',body:'南洋巫鈴蠱祭服',feet:'蠱紋纏足靴'}),
  mage:Object.freeze({head:'尖頂奧術帽',body:'星象符文長袍',feet:'星圖法靴'}),
  priest:Object.freeze({head:'聖金主祭冠',body:'銀白聖金十字袍',feet:'明光禮靴'}),
  samurai:Object.freeze({head:'新月兜盔',body:'陣羽織大鎧',feet:'金縁脛甲'}),
  ninja:Object.freeze({head:'遮面忍巾',body:'暗影夜行忍裝',feet:'無聲足袋'}),
  archer:Object.freeze({head:'遊俠風帽',body:'硬化皮甲與連帽披風',feet:'荒野皮靴'}),
  jester:Object.freeze({head:'金鈴戲帽',body:'絳紫菱紋燕尾輕甲',feet:'尖趾戲靴'}),
  alchemist:Object.freeze({head:'黃銅煉金護目鏡',body:'多袋工匠皮袍',feet:'耐蝕工靴'}),
  knight:Object.freeze({head:'十字桶盔',body:'銀白聖殿板甲與披風',feet:'聖殿板甲靴'}),
  greatsword:Object.freeze({head:'黑鐵角盔',body:'黑鐵重鋒戰鎧',feet:'重鋒鐵靴'}),
  berserker:Object.freeze({head:'荒獸角盔',body:'雷紋獸骨重甲',feet:'獸骨護脛'}),
});
const vocationPart=(item,role)=>item.armorClass===armorClasses[role]?vocationArmorStyles[role]?.[item.slot]:undefined;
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
  greatsword:['斷潮巨劍',true,'physical'],samurai:['澄火太刀',false,'physical','薄暮脇差'],
  knight:['銘潮單手劍',false,'physical','潮紋大盾'],
  berserker:['粗鐵手斧',false,'physical','粗鐵副手斧'],
  jester:['魔術撲克',false,'physical','念氣輪盤'],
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
  id,name,slot,icon,weight,base,kind:'equipment',
  description:'穿戴後生效，可交給城鎮鐵匠強化。',...requirements,
});
const weapons=Object.entries(kit).flatMap(([role,[name,twoHanded,damage,offhand]])=>{
  const base=Object.fromEntries(Object.entries(offense[damage]).map(([key,value])=>[key,twoHanded?value*1.45:value]));
  const entries=[gear('gear_weapon_'+role,name,'weapon',11,twoHanded?7:5,base,{role,twoHanded,...(role==='samurai'?{weaponKind:'katana',description:'武士主手長太刀。可與副手脇差一併穿戴。'}:role==='berserker'?{weaponKind:'emberAxe',description:'狂戰士主手符文戰斧，可與副手戰斧一併穿戴。'}:role==='jester'?{weaponKind:'cards',description:'道化師專用飛牌，可搭配念氣輪盤。'}:{})})];
  if(offhand){
    const offBase=role==='knight'?{armor:7,magicArmor:3,hp:16}:
      damage==='magic'?{attack:.5,magicAttack:4,magicArmor:2}:{attack:4,magicAttack:damage==='hybrid'?1.5:.5,armor:1};
    entries.push(gear(role==='knight'?'gear_tide_buckler':'gear_offhand_'+role,offhand,'offhand',13,3,offBase,{role,towerShield:role==='knight',...(role==='samurai'?{weaponKind:'wakizashi',description:'武士專用副手短刀。提供物理攻擊，使用武器強化卷軸。'}:role==='berserker'?{weaponKind:'frostAxe',description:'狂戰士副手符文戰斧，使用武器強化卷軸。'}:role==='jester'?{weaponKind:'roulette',description:'道化師副手念氣輪盤，使用武器強化卷軸。'}:{})}));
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
const tierSetNames=[
  {HEAVY:['鑄鐵衛'],LIGHT:['掠潮客'],ROBE:['靈紋行者']},
  {HEAVY:['銅壁衛','裂波軍'],LIGHT:['追風巡','定潮眼'],ROBE:['奧潮術','白潮禱']},
  {HEAVY:['鎮幽重衛','破陣鐵鋒','不移山'],LIGHT:['無影巡風','精鋼鷹眼','幽跡刺客'],ROBE:['幽冥星軌','安靈祝典','靈鋼契印']},
];
const specialties=[
  {HEAVY:[{vit:1}],LIGHT:[{agi:1}],ROBE:[{spi:1}]},
  {HEAVY:[{vit:2},{str:2}],LIGHT:[{agi:2},{dex:2}],ROBE:[{int:2},{spi:2}]},
  {HEAVY:[{vit:3},{str:3},{poise:5}],LIGHT:[{agi:3},{dex:3},{critical:.012}],ROBE:[{int:3},{spi:3},{statusChance:.018}]},
];
const roles=Object.keys(armorClasses);
const grades=['common','uncommon','rare','epic','legendary','mythic'];
const mythicWear={weapon:50,offhand:50,head:52,body:55,feet:50,neck:58,ring1:60};
const sharedSets=tierSetNames.flatMap((types,index)=>Object.entries(types).flatMap(([armorClass,names])=>
  names.map((name,variant)=>({id:'t'+(index+1)+'_'+armorClass.toLowerCase()+'_'+(variant+1),name,tier:index+1,armorClass,
    specialty:specialties[index][armorClass][variant]}))));
const samuraiSets=Object.freeze({
  t4_samurai:{
    name:'黑鐵鬼武者・二天具足',description:'黑漆輕鎧與黑鋼雙刀，承襲戰國鬼武者的近身劍術。',
    parts:{weapon:'黑鋼太刀',offhand:'影流脇差',head:'黑鐵半面鬼面',body:'黑漆金邊輕鎧',feet:'踏風腳絆草鞋',neck:'修羅玉佩',ring1:'劍豪指環'},
  },
  t5_samurai:{
    name:'妖刀村正・血櫻戰裝',description:'村正與貞宗交斬時，刃紋宛如飄落的血櫻。',
    parts:{weapon:'妖刀・村正',offhand:'妖脇差・貞宗',head:'暗紅抹額鬼面兜',body:'血櫻戰國輕鎧',feet:'鬼步疾行草鞋',neck:'血櫻勾玉',ring1:'二天印戒'},
  },
  t6_samurai_pve:{
    name:'二天一流・劍聖獵神套',description:'緋紅與暗紫神刃共鳴，強化首領戰中的雙刀連斬、削韌與流血。',
    parts:{weapon:'天叢雲・緋紅神太刀',offhand:'布都御魂・暗紫神脇差',head:'劍聖羅剎鬼面',body:'獵神戰國大鎧',feet:'無想踏空履',neck:'八咫瓊勾玉',ring1:'修羅神戒'},
  },
  t6_samurai_pvp:{
    name:'第六天魔王・修羅霸主套',description:'漆金具足與一長一短的破陣妖刀，為戰國決鬥與突陣而鑄。',
    parts:{weapon:'鬼丸國綱・滅世妖刀',offhand:'三日月宗近・破陣脇差',head:'魔王雙角鬼面',body:'霸主黑金具足',feet:'影殺瞬步履',neck:'修羅血晶墜',ring1:'鬼神霸戒'},
  },
});
const warAxesByTier=[
  ['粗鐵手斧','粗鐵副手斧'],['潮汐雙刃斧','潮汐破浪戰斧'],['幽冥破甲斧','幽冥斷魂斧'],
  ['黑曜戰神斧','黑曜霜紋戰斧'],['深淵屠龍戰斧','深淵鎖龍戰斧'],
  ['弒神者・混沌神斧','弒神者・利維坦神斧'],
];
const warAxesFor=(tier,route)=>tier===6&&route==='pvp'?['弒神者・赤燼破陣斧','弒神者・寒牙裂盾斧']:warAxesByTier[tier-1];
const jesterSets={t4_jester:'幻影劇團輕裝',t5_jester:'伸縮念絲戰裝',t6_jester_pve:'死神撲克・獵神套',t6_jester_pvp:'瘋狂小丑・萬神霸主套'};
const jesterWeapons=[['魔術撲克','念氣輪盤'],['銀箔飛牌','戲法輪盤'],['幽冥詭刃','幽影魔盒'],
  ['劇團暗金飛牌','幻影輪盤'],['念絲飛刃','萬象魔盒'],['死神獵神撲克','終幕神秘輪盤']];
const classSets=[4,5,6].flatMap(tier=>roles.flatMap(role=>(tier===6?['pve','pvp']:[null]).map(route=>({
  id:'t'+tier+'_'+role+(route?'_'+route:''),tier,role,route,armorClass:armorClasses[role],
  name:tier===6&&role==='berserker'?(route==='pve'?'弒神者・混沌與利維坦雙神斧':'弒神者・赤燼寒牙戰裝'):getHeroRole(role).name+'・'+({4:'黑曜秘銀',5:'深淵龍骨'}[tier]??(route==='pve'?'獵神史詩':'萬神霸主')),
}))));
const setParts=new Map();
export const equipmentSets=Object.freeze([...sharedSets,...classSets].map(set=>{
  const samuraiStyle=samuraiSets[set.id];
  const setName=samuraiStyle?.name??jesterSets[set.id]??set.name;
  const allowed=role=>set.role?role===set.role:armorClasses[role]===set.armorClass;
  const bases=[...weapons.filter(item=>allowed(item.role)),...armors.filter(item=>item.armorClass===set.armorClass),...accessories];
  const parts=bases.map(item=>{
    const id='gear_'+set.id+'_'+item.id.slice(5);
    const base={...item.base};
    for(const [key,value] of Object.entries(set.specialty??{}))base[key]=(base[key]??0)+value;
    const axe=item.role==='berserker'&&item.weaponKind?warAxesFor(set.tier,set.route)[Number(item.slot==='offhand')]:undefined;
    const jesterWeapon=item.role==='jester'&&item.weaponKind?(set.route==='pvp'?['萬神破幕飛牌','狂宴幻影魔盒']:jesterWeapons[set.tier-1])[Number(item.slot==='offhand')]:undefined;
    const piece={...item,id,base,role:item.role??set.role,name:axe??jesterWeapon??samuraiStyle?.parts[item.slot]??(setName+'・'+(vocationPart(item,set.role)??item.name.split('・').at(-1))),
      description:samuraiStyle?`${samuraiStyle.description}${item.weaponKind?' '+item.description:''}`:item.description,
      setId:set.id,setTier:set.tier,route:set.route,rarity:grades[set.tier-1],
      requiredLevel:set.tier===6?mythicWear[item.slot]:equipmentTiers[set.tier-1].requiredLevel};
    setParts.set(id,Object.freeze(piece));
    return id;
  });
  return Object.freeze({...set,name:setName,description:samuraiStyle?.description,rarity:grades[set.tier-1],parts:Object.freeze(parts)});
}));
export const equipmentSet=id=>equipmentSets.find(set=>set.id===id);
export const EquipmentRegistry=Object.freeze(Object.fromEntries([...weapons,...armors,...accessories,...setParts.values()].map(item=>[item.id,item])));
export const equipmentItems=EquipmentRegistry;
export const legacyEquipment=Object.freeze([...weapons,...armors,...accessories]);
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
export const forgeMaterialIds=Object.freeze([...new Set(blueprints.flatMap(([,materials])=>Object.keys(materials)))]);
export const blacksmithAgeByLevel=[0,0,1,2,3,3];
export function blacksmithUpgradeCost(level){
  return level>=1&&level<5?{wood:level*95,stone:level*70}:null;
}
export const forgeTierRequirements=Object.freeze([
  {age:0,level:1},{age:0,level:1},{age:1,level:2},{age:2,level:3},{age:3,level:4},{age:3,level:5},
]);
export function equipmentBlueprint(id,tier){
  const item=gearTemplate(id),rank=equipmentTiers[tier-1],blueprint=blueprints[tier-1];
  if(!item?.setId||item.setTier!==tier||!rank||!blueprint)return null;
  const [baseFee,items]=blueprint;
  const scale={weapon:1.25,body:1.15,neck:.85,ring1:.75}[item.slot]??1;
  const routeItems=item.route==='pvp'?{forge_gate_core:2,mythic_shard:22}:item.route==='pve'?{mythic_shard:18}:{};
  return {item,rank,requiredLevel:item.requiredLevel,rarity:item.rarity,set:equipmentSet(item.setId),forge:forgeTierRequirements[tier-1],fee:Math.round(baseFee*scale),
    materials:Object.entries({...items,...routeItems}).map(([id,count])=>({id,count:id.startsWith('forge_')?count:Math.ceil(count*scale)}))};
}
export function eligibleVillageForge(village,recipe){
  return Boolean(recipe&&village&&village.age>=recipe.forge.age&&village.buildings.some(
    b=>b.kind==='blacksmith'&&b.hp>0&&!b.work&&(b.level??1)>=recipe.forge.level));
}
export function gearTemplate(id){return Object.hasOwn(EquipmentRegistry,id)?EquipmentRegistry[id]:null;}
export function slotsFor(item){return item?.slots??(item?[item.slot]:[]);}
export function armorTemplate(armorClass,slot){return armors.find(item=>item.armorClass===armorClass&&item.slot===slot);}
export function tierFor(level){return equipmentTiers.findLast(tier=>level>=tier.requiredLevel)??equipmentTiers[0];}
export function tierOf(stack){return equipmentTiers[(gearTemplate(stack?.id)?.setTier??stack?.tier)-1]??tierFor(stack?.level??1);}
export function equipmentPartName(item,tier,role){
  if(item.role==='jester'&&item.weaponKind&&!item.setTier)return jesterWeapons[tier-1]?.[Number(item.slot==='offhand')]??item.name;
  if(item.role==='berserker'&&item.weaponKind&&!item.setTier)return warAxesFor(tier)[Number(item.slot==='offhand')]??item.name;
  if(tier<3||item.role)return item.name;
  const part=vocationPart(item,role);
  return part?(item.setId?equipmentSet(item.setId).name+'・':'')+part:item.name;
}
export function equipStatus(item,stack,role,level){
  if(!item||!Object.hasOwn(armorClasses,role))return 'class';
  if(item.role&&item.role!==role||item.armorClass&&item.armorClass!==armorClasses[role])return 'class';
  return level<(item.requiredLevel??tierOf(stack).requiredLevel)?'level':'success';
}
export const handLocked=gear=>Boolean(gearTemplate(gear?.weapon?.id)?.twoHanded);
export const isWeaponEquipment=item=>item?.slot==='weapon'||Boolean(item?.slot==='offhand'&&(item.weaponKind==='wakizashi'||item.base.attack>=4));
export function lightWeaponTemplates(role,tier){
  return equipmentSets.filter(set=>set.tier===tier&&(set.role===role||!set.role&&set.armorClass==='LIGHT'))
    .flatMap(set=>set.parts.map(gearTemplate).filter(item=>item.role===role&&item.weaponKind));
}
export const samuraiBladeTemplates=tier=>lightWeaponTemplates('samurai',tier);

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
  const value=template.setTier===5?{ranks:1}:{amount:.10};
  const previousId=currentSkillId(existing?.skillId);
  if(valid(existing?.classId,previousId))return {classId:existing.classId,skillId:previousId,...value};
  const skill=pick(skillsFor(chosen).filter(skill=>skill.power||skill.heal||skill.renew),random);
  return skill?{classId:chosen,skillId:skill.id,...value}:null;
}

export const weaponMaterials=Object.freeze({silver:{name:'銀質',bonus:.15},holy:{name:'神聖',bonus:.20},orichalcum:{name:'奧里哈魯根',bonus:.30}});
export function weaponMonsterBonus(gear,role,region,monster,silverArrows=false){
  if(monster?.race){
    if(monster.race!=='undead'&&monster.race!=='demon')return 0;
  }else{
    const number=worldNumber(typeof region==='string'?region:region?.id);
    if(!(number>=51&&number<=100||number>=151&&number<=200))return 0;
    const ids=[monster?.id,monster?.speciesId,monster?.ecologyElite,monster?.type?.id].filter(Boolean);
    const eligible=monster?.element==='亡靈'||ids.some(id=>/^(wreck-wraith|white-jiangshi|crypt-ghoul|sea-general|ghost-admiral|abyss-fiend|cerberus|leviathan)(-|$)/.test(id))||
      /亡靈|幽靈|骸骨|殭屍|惡魔|深淵邪靈/.test(monster?.name??'');
    if(!eligible)return 0;
  }
  const bonus=gear?.weapon?.durability===0?0:weaponMaterials[gear?.weapon?.weaponMaterial]?.bonus??0;
  return Math.min(.30,bonus+(role==='archer'&&silverArrows?.15:0));
}
function assemble(template,level,rarity,tier,identity,random,{enchant=0,affixes,skillEnhancement,role,favoriteLocked=false,weaponMaterial,durability=100,setId,civilizationSet,mythicSkillMod}={}){
  if(template.setTier){tier=equipmentTiers[template.setTier-1];rarity=template.rarity;level=Math.max(level,tier.requiredLevel);}
  const civil=tier.tier>=3?cleanCivilizationSet(civilizationSet??setId):null;
  const mod=rarity==='mythic'?cleanMythicSkillMod(mythicSkillMod):null;
  return {id:template.id,templateId:template.id,uid:identity.uid,uuid:identity.uuid,rarity,level,tier:tier.tier,
    ...(template.setId||civil?{setId:template.setId??civil}:{}),...(civil?{civilizationSet:civil}:{}),...(mod?{mythicSkillMod:mod}:{}),durability:Math.min(100,Math.max(0,Number.isFinite(durability)?Math.floor(durability):100)),
    requiredLevel:template.requiredLevel??tier.requiredLevel,quantity:1,enchant,...(template.slot==='weapon'&&Object.hasOwn(weaponMaterials,weaponMaterial)?{weaponMaterial}:{}),affixes:rollAffixes(tier.tier,rarity,random,affixes),
    skillEnhancement:rarity==='legendary'?skillBonus(template,role,random,skillEnhancement):null,
    mythicEffect:rarity==='mythic'?template.slot:null,...(favoriteLocked===true?{favoriteLocked:true}:{})};
}
export const EquipmentGenerator=Object.freeze({
  generate(id,level,rarity,{random=Math.random,role,civilizationBlock,civilizationChance=0,forge=false}={}){
    const template=gearTemplate(id);
    if(!template||!Object.hasOwn(EquipmentRarity,rarity))return null;
    const uuid=freshUuid();
    const sourceLevel=Math.min(60,Math.max(1,Math.round(Number(level)||1)));
    const material=template.slot==='weapon'&&random()<.12?pick(Object.keys(weaponMaterials),random):undefined;
    const stack=assemble(template,sourceLevel,rarity,tierFor(sourceLevel),{uid:uuid,uuid},random,{role,weaponMaterial:material});
    const civil=civilizationSetId(civilizationBlock);
    if(civil&&stack.tier>=3&&civilizationChance>0&&random()<civilizationChance){
      stack.civilizationSet=civil;stack.setId??=civil;
    }
    if(forge&&stack.tier===6&&stack.rarity==='mythic')stack.mythicSkillMod=rollMythicSkillMod([template.role??role],random);
    return stack;
  },
  reforge(stack,locked,random){
    const template=gearTemplate(stack.id);
    const affixes=locked?stack.affixes.filter(affix=>affix.id===locked):[];
    return assemble(template,stack.level,stack.rarity,tierOf(stack),stack,random,{...stack,affixes});
  },
  awaken(stack,random,role){
    const template=gearTemplate(stack.id);
    const roles=role?[role]:template.role?[template.role]:Object.keys(armorClasses).filter(key=>!template.armorClass||armorClasses[key]===template.armorClass);
    return assemble(template,stack.level,'mythic',tierOf(stack),stack,random,{affixes:stack.affixes,favoriteLocked:stack.favoriteLocked,
      weaponMaterial:stack.weaponMaterial,civilizationSet:stack.civilizationSet??stack.setId,mythicSkillMod:rollMythicSkillMod(roles,random)});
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
  if(!template||stack.durability===0)return {};
  const scale=tierOf(stack).scale*(EquipmentRarity[stack.rarity]?.multiplier??1)*(1+(stack.enchant??0)*.065);
  const values=Object.fromEntries(Object.entries(template.base).map(([key,value])=>[key,round(scale*value)]));
  for(const {id,amount} of cleanAffixes(stack.affixes))values[id]=round((values[id]??0)+amount);
  if(template.armorClass==='HEAVY'||template.towerShield){
    values.moveSpeed=-(template.towerShield ? .03 : heavyPenalty[template.slot]);
    values.poise=(values.poise??0)+(template.towerShield?4:platePoise[template.slot]);
    values.physicalMitigation=template.slot==='body'?.028:.012;
  }else if(template.armorClass==='ROBE'){
    const weight=robePenalty[template.slot];
    values.moveSpeed=-weight;
    values.castHaste=(values.castHaste??0)+weight*2;
    values.manaRegenRate=weight*4;
    values.elementalMitigation=weight*2;
  }else{
    const speed=inherentBootSpeed(stack);
    if(speed)values.moveSpeed=speed;
    if(template.armorClass==='LIGHT')values.physicalMitigation=.006;
  }
  const bonus=stack.rarity==='mythic'?mythicEffect(template.slot):null;
  if(bonus)for(const [key,value] of Object.entries(bonus))if(typeof value==='number')values[key]=(values[key]??0)+value;
  return values;
}
export function equipmentBonus(gear={}){
  const result={attack:0,magicAttack:0,armor:0,magicArmor:0,hp:0,enchant:gear.weapon?.enchant??0,skills:{},skillRanks:{}};
  for(const stack of Object.values(gear)){
    if(!stack)continue;
    for(const [key,value] of Object.entries(itemEquipmentStats(stack)))result[key]=(result[key]??0)+value;
    const bonus=stack.skillEnhancement;
    if(bonus?.ranks&&stack.durability!==0)result.skillRanks[bonus.skillId]=(result.skillRanks[bonus.skillId]??0)+bonus.ranks;
    if(bonus?.amount&&stack.durability!==0)result.skills[bonus.skillId]=(result.skills[bonus.skillId]??0)+bonus.amount;
  }
  result.mythicSkillMods={};
  for(const stack of Object.values(gear))if(stack?.durability!==0&&stack?.mythicSkillMod)
    result.mythicSkillMods[stack.mythicSkillMod.skillId]??=stack.mythicSkillMod;
  result.civilizationSets=civilizationSetProgress(gear);
  for(const set of result.civilizationSets)for(const [threshold,stats] of [[2,set.stats],[4,set.effect]]){
    if(set.count>=threshold)for(const [key,value] of Object.entries(stats))result[key]=(result[key]??0)+value;
  }
  result.sets=equipmentSetProgress(gear);
  for(const set of result.sets)for(const [threshold,stats] of Object.entries(mythicSetEffects[set.route]??{})){
    if(set.count<Number(threshold))continue;
    for(const [key,value] of Object.entries(stats))result[key]=(result[key]??0)+value;
  }
  const samuraiSet=result.sets.find(set=>set.id==='t6_samurai_pve');
  if(samuraiSet?.pairedBlades){
    for(const [threshold,{stats}] of Object.entries(samuraiHuntingBonuses)){
      if(samuraiSet.count<Number(threshold))continue;
      for(const [key,value] of Object.entries(stats))result[key]=(result[key]??0)+value;
    }
  }
  return result;
}

export const samuraiHuntingBonuses=Object.freeze({
  2:{text:'對精英與首領的普攻連段與多段刀技傷害 +5%',stats:{samuraiComboDamage:.05}},
  4:{text:'首領削韌效率 +10%',stats:{bossPoise:.10}},
  6:{text:'對精英與首領造成的流血傷害 +8%',stats:{samuraiBleedDamage:.08}},
});
export const mythicSetEffects={
  pve:{2:{bossDamage:.20,bossPenetration:.10},4:{bossPoise:.35,cooldown:.10,bossLifeSteal:.025},6:{bossDamage:.15,areaDamage:.18,bossManaLeech:.012}},
  pvp:{2:{pvpMitigation:.25,pvpControl:.22},4:{pvpPierce:.20,pvpTrueDamage:.12,pvpDuration:.25},6:{pvpShield:.20,pvpRetaliation:.25}},
};
export const mythicSetText={
  pve:{2:'對精英與首領傷害 +20%，忽略 10% 防禦',4:'破韌效率 +35%，冷卻 −10%，對精英與首領吸血 2.5%',
    6:'對精英與首領總增傷 +35%，範圍技 +18%，對精英與首領傷害的 1.2% 轉為魔力'},
  pvp:{2:'玩家傷害減免 25%，控制命中率額外降低 22 個百分點',4:'忽略玩家防禦 20%，追加 12% 真實傷害，受控時間 −25%',
    6:'生命低於 30% 時觸發 20% 最大生命護盾與 +25% 對玩家傷害，冷卻 60 秒'},
};
export const hasReadiedShield=gear=>Boolean(gear?.offhand&&gear.offhand.durability!==0&&gearTemplate(gear.offhand.id)?.towerShield);

export const mythicPolymorphBonus=Object.freeze({attackSpeed:.15,castHaste:.15,moveSpeed:.10});
const mythicCoreSlots=['weapon','head','body','feet','neck'];
export function mythicPolymorph(gear={},role){
  const set=gearTemplate(gear.weapon?.id);
  if(set?.setTier!==6||!set.route||role&&set.role!==role)return null;
  const coreAt=(slot,templateSlot)=>{
    const stack=gear[slot],template=gearTemplate(stack?.id);
    return stack?.rarity==='mythic'&&stack.durability!==0&&template?.setId===set.setId&&template.slot===templateSlot;
  };
  if(!mythicCoreSlots.every(slot=>coreAt(slot,slot))||
    !coreAt('ring1','ring1')&&!coreAt('ring2','ring1'))return null;
  return {...mythicPolymorphBonus,setId:set.setId,route:set.route};
}
export function civilizationSetProgress(gear={}){
  const counts=new Map(),seen=new Set();
  for(const [slot,stack] of Object.entries(gear)){
    const id=cleanCivilizationSet(stack?.civilizationSet??stack?.setId),uid=stack?.uuid??stack?.uid??slot;
    if(!id||stack.durability===0||seen.has(uid))continue;
    seen.add(uid);counts.set(id,(counts.get(id)??0)+1);
  }
  return [...counts].map(([id,count])=>({id,count,...civilizationSets[id]}));
}

export function equipmentSetProgress(gear={}){
  const counts=new Map();
  for(const stack of Object.values(gear)){
    const template=gearTemplate(stack?.id);
    if(!template?.setId||stack.durability===0)continue;
    const pieces=counts.get(template.setId)??new Set();
    pieces.add(template.slot);counts.set(template.setId,pieces);
  }
  return [...counts].map(([id,pieces])=>{
    const {name,tier,route}=equipmentSet(id);
    const pairedBlades=pieces.has('weapon')&&pieces.has('offhand')&&gearTemplate(gear.weapon?.id)?.setId===id&&
      gearTemplate(gear.offhand?.id)?.setId===id&&gear.weapon.durability!==0&&gear.offhand.durability!==0;
    return {id,name,tier,route,count:pieces.size,pairedBlades};
  });
}

export function mythicDefenseBypass(gear,mob,eliteOrBoss){
  return mob.localRival?gear?.pvpPierce??0:eliteOrBoss?gear?.bossPenetration??0:0;
}
export function pvpRetaliation(gear,state,time){
  return (state.mythicShieldUntil??0)>time?gear?.pvpRetaliation??0:0;
}
export function mitigateMythicPvp(target,gear,time,damage,trueDamage=0){
  let loss=damage*(1-(gear?.pvpMitigation??0))+trueDamage;
  const max=target.maxHp??target.max;
  if(gear?.pvpShield&&target.hp>0&&target.hp-loss<=max*.30&&time>=(target.mythicShieldReady??0)){
    target.mythicShieldReady=time+60_000;
    target.mythicShieldUntil=time+8000;
    target.mythicShield=max*gear.pvpShield;
  }
  if((target.mythicShieldUntil??0)>time){
    const absorbed=Math.min(target.mythicShield??0,loss);
    target.mythicShield-=absorbed;loss-=absorbed;
  }
  return Math.max(0,Math.round(loss));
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

