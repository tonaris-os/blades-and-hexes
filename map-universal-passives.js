// Boss-drop universal passive books. Each additional copy advances one rank.
const definitions=[
 ['god_hunter','古神獵殺者','對地圖、區域、世界首領傷害 +8–20%，韌性 +15–30%',{bossDamage:[.08,.20],bossPoise:[.15,.30]}],
 ['rage_blood','狂怒血脈','怒氣獲取 +15–35%，持續 +2–5 秒',{rageGain:[.15,.35],rageDuration:[2000,5000]}],
 ['weakness','弱點洞悉','敵人生命低於 30%：暴擊率 +10–25%，暴擊傷害 +15–35%',{executeCrit:[.10,.25],executeCritDamage:[.15,.35]}],
 ['treasure','萬國尋寶術','金幣 +15–35%，稀有素材與技能書機率 +8–20%',{coinGain:[.15,.35],rareOdds:[.08,.20]}],
 ['strength','大力士負重術','負重 +300–1000，減速門檻提高至 65%',{carry:[300,1000],slowThreshold:[.65,.65]}],
 ['renewal','生生不息','擊殺時回復最大生命與魔力各 2–5%',{killRestore:[.02,.05]}],
 ['iron_will','鋼鐵意志','受控時間 -12–30%',{controlReduction:[.12,.30]}],
 ['divine_guard','神聖庇護','致命傷有 25–50% 機率保留 1 生命並免疫 2 秒，冷卻 120 秒',{deathChance:[.25,.50]}],
 ['blood_hunt','嗜血追獵','PvP 與攻城移速 +8–18%，對玩家無視 10–20% 護甲',{pvpSpeed:[.08,.18],pvpPenetration:[.10,.20]}],
 ['commander','名將統帥光環','古代英雄全能力 +10–25%，攻防戰部隊攻防 +15%',{ancientStats:[.10,.25],troopStats:[.15,.15]}],
 ['alchemy','煉金藥理學','藥水回復與綠水、勇水持續時間 +15–35%',{potion:[.15,.35]}],
 ['arcane_economy','秘術節流','魔力消耗 -10–25%，施法前搖 -5–12%',{manaCostReduction:[.10,.25],windupReduction:[.05,.12]}],
];
export const universalPassives=Object.freeze(definitions.map(([id,name,description,effects])=>Object.freeze({id,name,description,effects,book:'universal_passive_'+id})));
export const universalPassiveById=Object.freeze(Object.fromEntries(universalPassives.map(item=>[item.id,item])));
export const universalPassiveItems=Object.freeze(Object.fromEntries(universalPassives.map(item=>[item.book,{id:item.book,name:item.name+'技能書',kind:'universalPassiveBook',rarity:'rare',level:1,weight:.15,icon:22,bossOnly:true,description:'僅首領掉落。使用一本學習或升級通用被動，最高 Lv.5。'}])));
export function cleanUniversalPassives(raw,slots=Object.values(raw?.presets??{}).some(values=>Array.isArray(values)&&values.length>=5)?5:4){
 const ranks=Object.fromEntries(universalPassives.flatMap(({id})=>Number.isInteger(raw?.ranks?.[id])&&raw.ranks[id]>0?[[id,Math.min(5,raw.ranks[id])]]:[]));
 const presets=Object.fromEntries(['hunt','boss'].map(key=>{const seen=new Set();return [key,Array.from({length:slots},(_,i)=>{const id=raw?.presets?.[key]?.[i];if(!Object.hasOwn(ranks,id)||seen.has(id))return null;seen.add(id);return id;})];}));
 return {ranks,presets};
}
export function universalPassiveEffects(raw,preset='hunt',slots=4){
 const state=cleanUniversalPassives(raw), effects={};
 for(const id of Object.hasOwn(state.presets,preset)?state.presets[preset].slice(0,slots):[]){const item=universalPassiveById[id],rank=state.ranks[id];if(!item||!rank)continue;
  for(const [key,[min,max]] of Object.entries(item.effects))effects[key]=min+(max-min)*(rank-1)/4;
 }
 return effects;
}
export function rollUniversalPassive(tier,random=Math.random,multiplier=1){
 const chance={small:.025,grand:.06,world:.12}[tier]??0;
 if(!chance||random()>=Math.min(1,chance*multiplier))return null;
 const item=universalPassives[Math.min(11,Math.floor(random()*12))];
 return {id:item.book,rarity:'rare',level:1,quantity:1};
}
