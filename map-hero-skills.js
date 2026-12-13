import { extraSkills, passiveSkills, samuraiAttacks, samuraiSupports, samuraiPassives, greatswordAttacks, greatswordSupports, greatswordPassives, berserkerAttacks, berserkerSupports, berserkerPassives, jesterAttacks, jesterSupports, jesterPassives, mageAttacks, mageSupports, magePassives, ninjaAttacks, ninjaSupports, ninjaPassives, alchemistAttacks, alchemistSupports, alchemistPassives, archerAttacks, archerSupports, archerPassives, priestAttacks, priestSupports, priestPassives, knightAttacks, knightSupports, knightPassives } from './map-hero-extra-skills.js';
import { classCulture } from './map-class-culture.js';

// Range and area use map tiles. Timings are milliseconds.
const skill = (name, icon, kind, range, power, mp, cooldown, style, color, description, spec={}) =>
  Object.freeze({name,icon,kind,range,power,mp,cooldown,style,color,description:description+(spec.push||spec.pull?' 對地圖首領（三階）以上目標無效。':''),windup:350,...spec});
const ink='#c0e7ff', gold='#ffe38c', talisman='#f7bd4e', curse='#d28bff', poison='#a6ef59';
const cyan='#a1e6ff', light='#fff4ad', green='#90e7b9', thunder='#b2ceff';

const kits = {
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
};

export const battlePassiveDescriptions=Object.freeze({
  taoist:[['雷符御靈','符籙有 25% 起跳機率引雷。殭屍命中替主人回魔並降低反噬。']],
  hexer:[['蠱咒蔓延','每層異常提高 12% 持續傷害。受咒目標死亡時引爆並傳染詛咒。']],
});

const castUpdates={
  'taoist-4':{hits:3},
  'hexer-1':{conditions:[{type:'healBlock',value:.30,duration:6500}]},
  'hexer-3':{conditions:[{type:'accuracyBonus',value:.10,duration:5200,stackMode:'refresh'}]},
  'hexer-5':{bonusAgainst:{condition:'poison',multiplier:1.25,label:'毒咒連攜'}},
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
  description:'角色 Lv.10 於萬國研究所解鎖，消耗古文明符文石與地圖首領研究印記。每 5 秒自動召喚 1 隻古曼童，安全區內也能召喚。最多 3 隻，每隻存續 60 秒。滿員後每 5 秒替最早到期的古曼童回滿生命並重設存續時間。古曼童繼承 45% 生命與雙防，列成三角陣隨行。在戰鬥中會優先朝當前目標發射 8.2 格射程的幽綠鬼火。傷害隨法術強度、智力與被動階級提高。',
});

const catalog=Object.fromEntries(Object.entries(kits).map(([role,base])=>{
  const casts=[...base,...extraSkills[role]].flatMap((item,index)=>{
    if(!item)return [];
    const spec={...item,...castUpdates[role+'-'+(index+1)]};
    const [name,copy]=classCulture[role][index];
    return [Object.freeze({...spec,name,description:copy+(spec.push||spec.pull?' 對地圖首領（三階）以上目標無效。':''),
      id:role+'-cast-'+(index+1),category:spec.power>0?'attack':'support'})];
  });
  const passive=passiveSkills[role].map((item,index)=>Object.freeze({
    ...item,id:role+'-passive-'+(index+1),category:'passive',
    description:item.description+(battlePassiveDescriptions[role]?.[index]?' '+battlePassiveDescriptions[role][index].join(' · '):'')+
      (index===5?' 爆擊時追加 28%–48% 傷害，冷卻 2.5 秒。':index===6?' 生命低於或等於 35% 受擊時獲得最大生命 8%–16% 護盾，持續 5 秒，冷卻 30 秒。':index===7?' 技能命中時對附近其他敵人追加 22%–38% 傷害，冷卻 4 秒。':''),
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
catalog.mage=artsCatalog('mage',{attacks:mageAttacks,supports:mageSupports,passives:magePassives,
  fixed:{0:true,1:true,2:true,3:true,4:true,5:true,6:true}});
catalog.ninja=artsCatalog('ninja',{attacks:ninjaAttacks,supports:ninjaSupports,passives:ninjaPassives,
  fixed:{0:true,1:true,2:true,3:true,4:true,5:true,6:true}});
catalog.alchemist=artsCatalog('alchemist',{attacks:alchemistAttacks,supports:alchemistSupports,passives:alchemistPassives,
  fixed:{0:true,1:true,2:true,3:true,4:true,5:true,6:true}});
catalog.archer=artsCatalog('archer',{attacks:archerAttacks,supports:archerSupports,passives:archerPassives,
  fixed:{0:true,1:true,2:true,3:true,4:true,5:true,6:true}});
catalog.priest=artsCatalog('priest',{attacks:priestAttacks,supports:priestSupports,passives:priestPassives,
  fixed:{0:true,1:true,2:true,3:true,4:true,5:true,6:true}});
catalog.knight=artsCatalog('knight',{attacks:knightAttacks,supports:knightSupports,passives:knightPassives,
  fixed:{0:true,1:true,2:true,3:true,4:true,5:true,6:true}});
export function skillsFor(role) {return catalog[role?.id??role]?.casts??[];}
export function passivesFor(role) {return catalog[role?.id??role]?.passive??[];}
export const academyOnly=(role,id)=>passivesFor(role).some(skill=>skill.id===id&&!skill.innate);
export const academyGate=id=>id===kumanPassive.id?kumanPassive.academyLevel:
  [1,1,2,3,4,5,6,8][Number(id.split('-').at(-1))-1]??Infinity;
export const academyAdvanced=id=>academyGate(id)>=4;

// Skill IDs stay stable across save, loot, and animation registries.
const bookProgression={
  taoist:{starter:[5,10],basic:[6,9],signature:[1,3,8]},
  hexer:{starter:[5,7],basic:[1,2,10],signature:[4,6]},
};

export function starterSkillsFor(role){
  const id=role?.id??role;
  if(['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(id))return skillsFor(id).filter(skill=>skill.id===id+'-atk-1'||skill.id===id+'-sup-1');
  return (bookProgression[id]?.starter??[]).map(index=>skillsFor(id).find(skill=>skill.id===id+'-cast-'+index));
}

export function skillBookTier(role,skill){
  if(['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role)){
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

