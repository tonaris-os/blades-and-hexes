import { legacyWorldBlockId,worldNumber } from './map-world-regions.js';
import { monsterAttributes } from './map-monster-stats.js';

export const huntThresholds=[100,500,2000];
export const huntBlockBonusCap=.15;
export const treasureBeastChance=.015;
export const treasureBeastDuration=25_000;
export const validHuntZone=id=>typeof id==='string'&&worldNumber(id)!==null;
export const wildHuntZone=zone=>validHuntZone(zone?.id)&&['COMBAT_ZONE','PVP_BOSS_ZONE'].includes(zone.core?.zone);
export const cleanZoneKills=raw=>Object.fromEntries(Object.entries(raw??{}).filter(([id,n])=>validHuntZone(id)&&Number.isSafeInteger(n)&&n>0)
  .map(([id,n])=>[id,Math.min(1_000_000,n)]));
export const cleanHuntZones=raw=>[...new Set(Array.isArray(raw)?raw.filter(validHuntZone):[])];
export const huntZoneBonus=(kills,zone)=>kills?.[zone]>=500?.08:0;
export function huntBlockBonus(zones,zone){
  if(!validHuntZone(zone))return 0;
  const block=legacyWorldBlockId(zone);
  return Math.min(huntBlockBonusCap,cleanHuntZones(zones).filter(id=>legacyWorldBlockId(id)===block).length*.03);
}
export function treasureBeast(at,level,time,id){
  const attrs=monsterAttributes('beast',level,'normal');
  attrs.hp=Math.round(attrs.hp*.34);attrs.armor*=2.3;attrs.magicArmor*=2.3;attrs.stride=Math.max(150,attrs.stride*.7);
  return {...at,id,name:'潮紋秘寶獸',rank:'normal',tier:'NORMAL',family:'beast',art:'beast',level,attrs,aggro:false,
    element:'物理',color:'#efd390',treasureBeast:true,expires:time+treasureBeastDuration};
}
const treasureForgeMaterials={east:'bronze_ore',europe:'moonlit_silver_ore',america:'solar_gold_sand',abyss:'primordial_mithril'};

export function treasureRewards(random,zone){
  const roll=random();
  return [{id:'tide_coin',quantity:220+Math.floor(random()*281),level:1,rarity:'common'},
    {id:roll<.25?'enchant_weapon_blessed':roll<.5?'enchant_armor_blessed':roll<.75?'enchant_weapon':'enchant_armor',
      quantity:roll<.5?1:3,level:1,rarity:roll<.5?'rare':'uncommon'},
    {id:treasureForgeMaterials[legacyWorldBlockId(zone)]??treasureForgeMaterials.east,quantity:2,level:1,rarity:'rare'}];
}
export function paintHuntMilestones(node,{kills,claimed,blockBonus,claim}){
  const line=document.createElement('p');
  line.textContent='狩獵 '+kills.toLocaleString('zh-TW')+' 隻 · 500 隻解鎖經驗與掉寶 +8% · 2000 隻解鎖文明傷害 +3%（現有 '+Math.round(blockBonus*100)+'%）';
  const meter=document.createElement('progress');meter.max=huntThresholds.find(n=>n>kills)??2000;meter.value=Math.min(kills,meter.max);
  meter.setAttribute('aria-label','區域狩獵里程碑');
  const button=document.createElement('button');button.type='button';button.textContent=claimed?'100 隻獎勵已領取':'領取 100 隻狩獵獎勵';
  button.disabled=claimed||kills<100;button.addEventListener('click',claim);
  node.replaceChildren(line,meter,button);
}
