import { extraSkills, passiveSkills, samuraiAttacks, samuraiSupports, samuraiPassives, greatswordAttacks, greatswordSupports, greatswordPassives, berserkerAttacks, berserkerSupports, berserkerPassives, jesterAttacks, jesterSupports, jesterPassives } from './map-hero-extra-skills.js';
import { classCulture } from './map-class-culture.js';

// Range and area use map tiles. Timings are milliseconds.
const skill = (name, icon, kind, range, power, mp, cooldown, style, color, description, spec={}) =>
  Object.freeze({name,icon,kind,range,power,mp,cooldown,style,color,description:description+(spec.push||spec.pull?' 對地圖首領（三階）以上目標無效。':''),windup:350,...spec});
const ink='#c0e7ff', gold='#ffe38c', talisman='#f7bd4e', curse='#d28bff', poison='#a6ef59';
const cyan='#a1e6ff', light='#fff4ad', green='#90e7b9', arrow='#ecc983', thunder='#b2ceff', shadow='#b7a4ff';

const kits = {
  knight: [
    skill('迴旋盾擊','shield','line',6.8,1.58,12,5800,'boomerang',gold,'金盾沿橢圓路線飛出並返回，可命中路徑上的多個敵人。',{width:1.32,windup:345}),
    skill('銅牆鐵壁','shield','self',0,0,18,11800,'dome',gold,'三面金盾繞身公轉，半圓防護罩基礎減傷 55%，維持 3 秒，精神會強化防護。',{duration:3000,aura:true,buff:{type:'guard',value:.55,duration:3000}}),
    skill('審判鎖鏈','chain','selfRing',0,.62,16,9500,'chains','#a8b2c9','同時勾住周圍最多十個敵人，可拉近一般怪與精英怪。',{radius:6.2,cap:10,pull:4.5}),
    skill('嘲諷','voice','selfRing',0,0,14,13500,'shout',gold,'令周圍最多十個敵人維持仇恨十二秒。',{radius:6.5,cap:10,taunt:12000,duration:780}),
  ],
  taoist: [
    skill('五雷轟頂','bolt','pool',6.3,1.95,17,7600,'thunder','#b0d9ff','符陣引下五道雷，打擊標記區域。',{radius:2.25,hits:5,windup:510}),
    null, // taoist-cast-2 is now the innate passive. Keep the remaining IDs stable.
    skill('御靈術','wave','selfRing',0,2.62,21,9500,'spiritRing',talisman,'消耗一隻殭屍，十一道屍影向四周撲擊。',{radius:4.25,consume:1,stagger:680,windup:500}),
    skill('斬誅斬辟滅符','paper','line',7.4,1.66,14,5400,'seals',talisman,'飛符穿過一列敵人，對亡靈與闇屬性造成額外傷害。',{width:.92,holy:1.5,windup:300}),
  ],
  hexer: [
    skill('骨印詛咒','curse','target',9.25,.66,12,5800,'bone',curse,'頭骨施下骨印，八秒內使目標承受傷害提高 28%。',{debuff:{type:'exposed',value:.28,duration:8000}}),
    skill('腐霧毒殺','flask','pool',8.4,.35,16,7900,'poison',poison,'銅缽噴出毒霧，命中敵人後每秒扣血，持續六秒。',{radius:2.2,dot:{name:'腐霧',factor:.29,duration:6000,color:poison}}),
    skill('衰魂縛','chain','pool',8.8,.53,14,8700,'bind',curse,'衰魂法陣讓敵人攻擊力下降 25%、移速下降 35%，維持六秒。',{radius:2.4,debuff:{type:'weaken',value:.25,slow:.35,duration:6000}}),
    skill('滅咒回祭','spirit','pool',9,1.50,21,12000,'hexburst','#ec92ed','爆開骨印或腐毒的敵人，傷害提高 50%。',{radius:2.35,markedBonus:1.5,windup:530}),
  ],
  mage: [
    skill('霜潮暴雪','snow','pool',9.4,1.45,17,7500,'blizzard',cyan,'冰雪落入法陣，命中的敵人減速六秒。',{radius:2.9,hits:3,debuff:{type:'slow',value:.50,duration:6000},windup:505}),
    skill('落星火雨','fire','pool',9,2.3,24,12500,'meteor','#ff9e6c','延遲後落下三枚火星，炸開大片範圍。',{radius:3.1,hits:3,windup:780}),
    skill('引雷連鎖','bolt','pool',9.5,1.58,18,7200,'chainbolt','#b6c4ff','雷電從落點跳到附近敵人，上限五隻。',{radius:2.8,cap:5,windup:470}),
    skill('冰環封步','snow','selfRing',0,.86,13,8400,'frostRing',cyan,'以自己為中心爆開冰環，定身限制移動，敵人仍可攻擊。',{radius:3.4,stagger:1750,debuff:{type:'slow',value:.35,duration:4200}}),
  ],
  priest: [
    skill('聖詠治癒','cross','self',0,0,18,5600,'heal',light,'基礎恢復生命上限的 34%，並治療身邊隊友，受精神加成。',{heal:.34,partyRange:6.5}),
    skill('聖域驅魔','sun','pool',8.5,1.56,18,8600,'exorcism',light,'聖光照向區域；亡靈與闇屬性敵人受到額外傷害。',{radius:2.5,holy:1.55,windup:500}),
    skill('祝禱聖幕','shield','self',0,0,16,9600,'blessing',light,'六秒內減傷 35%。',{duration:6000,buff:{type:'guard',value:.35,duration:6000}}),
    skill('晨星審決','cross','target',9.1,2.0,20,10300,'judgment','#ffe8bd','落下集中聖柱；命中亡靈與闇屬性的敵人時傷害提高。',{holy:1.6,windup:580}),
  ],
  alchemist: [
    skill('裂酸瓶','flask','pool',6.4,.85,10,5400,'acid',green,'酸液飛向目標區，腐蝕敵人的護甲。',{radius:2,throwable:true,debuff:{type:'exposed',value:.20,duration:6000}}),
    skill('石脊鍊成','stone','line',6.6,1.72,17,7800,'spires','#d9c4a1','沿地面連續升起三段岩脊，擊退命中敵人。',{width:1.04,hits:3,push:1.25,windup:500}),
    skill('催化護膜','shield','self',0,0,14,9400,'crystal',green,'獲得五秒護膜，並恢復 12% 生命。',{duration:5000,heal:.12,buff:{type:'guard',value:.38,duration:5000}}),
    skill('灼晶連爆','fire','pool',6.8,2.20,20,10600,'blast','#ffaf7f','標記區接連炸開，溫度使酸蝕目標額外受傷。',{radius:2.6,hits:3,volatile:true,markedBonus:1.32,windup:520}),
  ],
  archer: [
    skill('破甲穿矢','arrow','line',11.2,1.75,13,6000,'pierce',arrow,'重箭沿直線穿過目標，護甲傷害抵扣減半。',{width:.54,armor:.50,windup:370}),
    skill('絆網特種箭','net','pool',9.7,.68,12,7300,'net','#bce0b6','網箭在落點張開，纏住普通怪的腳，再以減速延長牽制。',{radius:2.1,stagger:1200,debuff:{type:'slow',value:.44,duration:5100}}),
    skill('散星箭雨','wave','pool',9.2,1.92,19,9500,'arrowRain',arrow,'向上拋射，在目標區落下六段箭雨。',{radius:2.7,hits:6,windup:610}),
    skill('震爆箭','fire','pool',9.4,2.12,19,10300,'blast','#ffae70','爆裂箭擊中落點並推開周圍敵人。',{radius:2.45,push:1.4,windup:435}),
  ],
  ninja: [
    skill('霧渡影步','dash','line',5.2,1.5,12,6100,'ghost',shadow,'化為殘影掠過敵人，移動時短暫迴避。',{width:.65,advance:4.65,buff:{type:'dodge',value:1,duration:600},windup:185}),
    skill('火遁・裂菱手裏劍','star','cone',4.9,1.10,10,4900,'shuriken','#ff8853','向前擲出三段火焰手裏劍並灼燒敵人。智力強化忍術。',{radius:4.9,hits:3,windup:205,ninjutsu:true,dotStyle:'emberCoat',dot:{factor:.11,duration:3000,color:'#ff8853'}}),
    skill('替身煙幕','mist','self',0,0,14,9400,'smoke','#cbd7ee','用煙幕迴避攻擊 1.3 秒。',{duration:1300,buff:{type:'dodge',value:1,duration:1300},windup:210}),
    skill('朧月連刃','sword','target',2.6,2.28,17,7600,'ghost','#dfb0ff','從近身死角出手，在目標身上留下七次斬擊。',{hits:7,stagger:650,windup:250}),
  ],
};

export const battlePassiveDescriptions=Object.freeze({
  ninja:[['影襲瞬殺','煙幕或潛形中攻擊，有 25%～40% 機率傳至背後造成 3.5 倍暴擊。可斬殺低於 30% HP 的一般怪。']],
  taoist:[['雷符御靈','符籙有 25% 起跳機率引雷。殭屍命中替主人回魔並降低反噬。']],
  knight:[['聖盾反震','持盾時有 22% 起跳機率格擋物理攻擊，並反震及回血。']],
  archer:[['疾風獵手','五格外暴傷增加 35%，暴擊後短暫提升攻速與移速。']],
  hexer:[['蠱咒蔓延','每層異常提高 12% 持續傷害。受咒目標死亡時引爆並傳染詛咒。']],
  alchemist:[['元素爆轟','命中異常目標有機率濺射。受到可能致命的攻擊時生成保命護盾。']],
  mage:[['元素共鳴','交替冰、火、雷法術可追加元素打擊。耗魔時獲得魔力護盾。']],
  priest:[['聖恩追擊','治療或增益有機率淨化及加盾，對不死與惡魔追加 25% 神聖傷害。']],
});

const castUpdates={
  'knight-2':{color:'#9ee0ff',aura:false,wallCounter:1.2,
    buff:{type:'guard',value:.60,duration:3000}},
  'knight-3':{color:'#b586e7',conditions:[{type:'root',duration:1800,value:1,guaranteed:true}]},
  'knight-5':{kind:'selfRing',range:0,radius:3.25,color:'#b5e8ff',windup:490,advance:1.9,
    defenseHit:1,guardianBurst:true,bonusPoise:36,
    conditions:[{type:'stagger',value:1,duration:1300,guaranteed:true},{type:'fracture',value:.20,duration:5000,guaranteed:true}]},
  'knight-6':{travel:'charge',advance:4.7},
  'knight-7':{color:'#acdfff',aura:false,buff:null,duration:7000,
    lifeShield:{hp:.25,defense:1.5,resistance:.15}},
  'knight-8':{kind:'line',range:7,width:1.5,radius:undefined,power:2.35,mp:30,cooldown:14_000,
    windup:1330,color:'#fd3c4c',style:'waves',push:0,holy:0,defensePower:1.8,
    conditions:[{type:'exposed',value:.25,duration:5500,guaranteed:true}],
    selfDebuff:{type:'backlash',label:'狂亂過載',value:.10,duration:3000}},
  'ninja-1':{travel:'through'},'ninja-4':{hits:5,travel:'orbit'},
  'ninja-5':{hits:2,travel:'through'},'ninja-6':{dot:{type:'poison',factor:.035,duration:3000,stackMode:'independent',maxStacks:3,perHit:true}},'ninja-10':{travel:'through',execute:.14},
  'archer-1':{conditions:[{type:'evasion',value:.10,duration:4200,stackMode:'refresh'}]},
  'archer-7':{coverShot:true},'archer-8':{conditions:[{type:'root',value:1,duration:680}]},
  'taoist-4':{hits:3},
  'hexer-1':{conditions:[{type:'healBlock',value:.30,duration:6500}]},
  'hexer-3':{conditions:[{type:'accuracyBonus',value:.10,duration:5200,stackMode:'refresh'}]},
  'hexer-5':{bonusAgainst:{condition:'poison',multiplier:1.25,label:'毒咒連攜'}},
  'alchemist-1':{conditions:[{type:'magicArmor',value:.12,duration:7600,stackMode:'stack',maxStacks:2}]},
  'alchemist-4':{throwable:true},'alchemist-5':{kind:'pool',radius:2.15},'alchemist-6':{chain:true},
  'mage-1':{conditions:[{type:'root',value:1,duration:720},
    {type:'attackSpeed',value:.10,duration:4200,stackMode:'stack',maxStacks:2,perHit:true}]},
  'mage-2':{costEffects:[{type:'strain',value:14}]},
  'mage-6':{kind:'line',width:.83,style:'arcLance'},
  'priest-2':{dot:{factor:.11,duration:4000}},
  'priest-5':{purge:true},'priest-6':{heal:.12,push:1.12},'priest-10':{stagger:850},
};

export const taoistSummon=Object.freeze({
  id:'taoist-cast-2',name:'茅山趕屍・陰兵召喚',icon:'spirit',category:'passive',innate:true,color:talisman,mods:{},
  summonInterval:5000,attackInterval:10_000,attackBaseInterval:20_000,attackSpiritScale:75,
  capacity:6,inheritance:.75,lifetime:30*60*1000,
  description:'初始習得。道士每 5 秒自動召喚一隻殭屍，安全區內也能召喚，最多 6 隻。各承襲主人 75% 六圍，平時在背後排成兩列跳躍跟隨。存續 30 分鐘，期間攻擊次數無上限。主人精神越高，殭屍出手越快，最短間隔 10 秒。空缺依同一召喚倒數補上。',
});

export const kumanPassive=Object.freeze({
  id:'hexer-passive-9',name:'陰靈契・古曼童',icon:'spirit',category:'passive',companion:true,color:poison,mods:{},
  academyLevel:2,summonInterval:5000,capacity:3,lifetime:60_000,inheritance:.45,range:8.2,
  description:'封建時代研究院 Lv.2 解鎖，消耗古文明符文石與地圖首領研究印記。每 5 秒自動召喚 1 隻古曼童，安全區內也能召喚。最多 3 隻，每隻存續 60 秒。滿員後每 5 秒替最早到期的古曼童回滿生命並重設存續時間。古曼童繼承 45% 生命與雙防，列成三角陣隨行。在戰鬥中會優先朝當前目標發射 8.2 格射程的幽綠鬼火。傷害隨法術強度、智力與被動階級提高。',
});

const catalog=Object.fromEntries(Object.entries(kits).map(([role,base])=>{
  const casts=[...base,...extraSkills[role]].flatMap((item,index)=>{
    if(!item)return [];
    const spec={...item,...castUpdates[role+'-'+(index+1)]};
    const [name,copy]=classCulture[role][index];
    if((role==='archer'||role==='alchemist')&&spec.power>0)spec.power=Math.round(spec.power*1100)/1000;
    return [Object.freeze({...spec,name,description:copy+(spec.push||spec.pull?' 對地圖首領（三階）以上目標無效。':''),
      id:role+'-cast-'+(index+1),category:spec.power>0?'attack':'support'})];
  });
  const passive=passiveSkills[role].map((item,index)=>Object.freeze({
    ...item,...(role==='knight'&&index===6?{name:'死線的暴龍'}:{}),id:role+'-passive-'+(index+1),category:'passive',
    description:item.description+(battlePassiveDescriptions[role]?.[index]?' '+battlePassiveDescriptions[role][index].join(' · '):'')+
      (role==='knight'&&index===0?' 受擊累積守護印記，最多 5 層。攻擊技能附加總物防與魔防的 8.64%～17.28%。':
      role==='knight'&&index===5?' 格擋額外取得 1 層守護印記。攻擊技能另附加總雙防的 7.2%～14.4%。':'')+
      (role==='knight'&&index===6?' 生命低於 30% 受擊時護盾與淨化同時觸發，6 秒內攻擊力、攻速和防轉攻效率各提高 45%。冷卻 30 秒。':
      index===5?' 爆擊時追加 28%–48% 傷害，冷卻 2.5 秒。':index===6?' 生命低於或等於 35% 受擊時獲得最大生命 8%–16% 護盾，持續 5 秒，冷卻 30 秒。':index===7?' 技能命中時對附近其他敵人追加 22%–38% 傷害，冷卻 4 秒。':''),
  }));
  return [role,{casts:Object.freeze(casts),
    passive:Object.freeze(role==='taoist'?[...passive,taoistSummon]:role==='hexer'?[...passive,kumanPassive]:passive)}];
}));
function artsCatalog(role,{attacks,supports,passives,fixed}){
  const group=(rows,tag,category)=>rows.map((skill,index)=>Object.freeze({...skill,
    ...(category==='passive'?{fixedMods:fixed[index]}:{}),id:role+'-'+tag+'-'+(index+1),category}));
  return {casts:Object.freeze([...group(attacks,'atk','attack'),...group(supports,'sup','support')]),
    passive:Object.freeze(group(passives,'pas','passive'))};
}
catalog.samurai=artsCatalog('samurai',{attacks:samuraiAttacks,supports:samuraiSupports,passives:samuraiPassives,fixed:{1:true,3:true,5:true}});
catalog.greatsword=artsCatalog('greatsword',{attacks:greatswordAttacks,supports:greatswordSupports,passives:greatswordPassives,
  fixed:{2:true,3:['criticalMitigation'],4:true,5:true}});
catalog.berserker=artsCatalog('berserker',{attacks:berserkerAttacks,supports:berserkerSupports,passives:berserkerPassives,
  fixed:{0:true,1:true,2:true,3:true,4:true,5:true,6:true}});
catalog.jester=artsCatalog('jester',{attacks:jesterAttacks,supports:jesterSupports,passives:jesterPassives,
  fixed:{0:true,1:true,2:true,3:true,4:true,5:true,6:true}});
export function skillsFor(role) {return catalog[role?.id??role]?.casts??[];}
export function passivesFor(role) {return catalog[role?.id??role]?.passive??[];}
export const academyOnly=(role,id)=>passivesFor(role).some(skill=>skill.id===id&&!skill.innate);
export const academyGate=id=>id===kumanPassive.id?kumanPassive.academyLevel:
  [1,1,2,3,4,5,6,8][Number(id.split('-').at(-1))-1]??Infinity;
export const academyAdvanced=id=>academyGate(id)>=4;

// Skill IDs stay stable across save, loot, and animation registries.
const bookProgression={
  knight:{starter:[1,2],basic:[4,5,10],signature:[7,8]},
  taoist:{starter:[5,10],basic:[6,9],signature:[1,3,8]},
  hexer:{starter:[5,7],basic:[1,2,10],signature:[4,6]},
  mage:{starter:[5,9],basic:[4,6,7],signature:[1,2,8]},
  priest:{starter:[2,1],basic:[3,5,7],signature:[4,10]},
  alchemist:{starter:[1,3],basic:[5,7,10],signature:[4,6]},
  archer:{starter:[1,7],basic:[2,5,9],signature:[3,10]},
  ninja:{starter:[5,3],basic:[1,2,7],signature:[4,10]},
};

export function starterSkillsFor(role){
  const id=role?.id??role;
  if(['samurai','greatsword','berserker','jester'].includes(id))return skillsFor(id).filter(skill=>skill.id===id+'-atk-1'||skill.id===id+'-sup-1');
  return (bookProgression[id]?.starter??[]).map(index=>skillsFor(id).find(skill=>skill.id===id+'-cast-'+index));
}

export function skillBookTier(role,skill){
  if(['samurai','greatsword','berserker','jester'].includes(role)){
    const slot=Number(skill.id.split('-').at(-1));
    if(skill.category==='passive')return slot<=2?'advanced':'signature';
    if(slot===1)return 'starter';
    return (skill.category==='support'?['basic','basic','intermediate','advanced','advanced','signature']:
      ['basic','intermediate','intermediate','signature','signature','signature'])[slot-2];
  }
  const {starter,basic,signature}=bookProgression[role];
  const index=Number(skill.id.split('-').at(-1));
  if(skill.category==='passive')return index<=2?'advanced':'signature';
  if(starter.includes(index))return 'starter';
  if(basic.includes(index))return 'basic';
  if(signature.includes(index))return 'signature';
  return [2,3,4,5,6,7].includes(index)?'intermediate':'advanced';
}

export function passiveEffectsFor(role,rankAt) {
  const effects={};
  for(const skill of passivesFor(role)){
    const rank=rankAt(skill.id);
    if(!rank)continue;
    for(const [stat,value] of Object.entries(skill.mods))
      effects[stat]=(effects[stat]??0)+value*(skill.fixedMods===true||skill.fixedMods?.includes(stat)?1:1+(rank-1)*.12);
  }
  return effects;
}

