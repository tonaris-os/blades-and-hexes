import { worldNumber } from './map-world-regions.js';

const daySeconds=86400;
// Taipei 08:00 is 00:00 UTC year-round.
export const villageDay=seconds=>Math.floor(seconds/daySeconds);
export const wagePerVillager=20;
export const academyMaterials={
  academy_rune:{name:'古文明符文石',block:0,source:'001–050 東亞與南洋怪物'},
  academy_heart:{name:'精靈樹心',block:1,source:'051–100 歐洲與地中海怪物'},
  academy_obsidian:{name:'黑曜結晶',block:2,source:'101–150 美洲怪物'},
  academy_core:{name:'深淵魔核',block:3,source:'151–200 埃及與深淵怪物'},
  academy_elite:{name:'精英研究印記',source:'精英怪物'},
  academy_boss:{name:'首領研究印記',source:'地圖首領'},
  academy_region:{name:'區域研究印記',source:'區域首領'},
};
export const isAcademyMaterial=id=>Object.hasOwn(academyMaterials,id);
export const marketVillageResources=['food','wood','stone'];
export const isVillageResource=id=>marketVillageResources.includes(id);
export const academyCost=(rank,advanced=false,id)=>id==='hexer-passive-9'?[
  {academy_rune:2,academy_boss:1},{academy_rune:3,academy_boss:1},{academy_rune:4,academy_boss:2},
  {academy_rune:6,academy_boss:3},{academy_rune:8,academy_boss:4},
][rank-1]??null:advanced?[
  {academy_elite:2,academy_boss:1},{academy_elite:3,academy_boss:2},{academy_elite:4,academy_boss:3,academy_region:1},
  {academy_elite:5,academy_boss:4,academy_region:2},{academy_elite:6,academy_boss:5,academy_region:3},
][rank-1]??null:[
  {academy_rune:1},{academy_rune:2,academy_heart:1},{academy_rune:3,academy_heart:2,academy_obsidian:1},
  {academy_heart:3,academy_obsidian:2,academy_core:1},{academy_rune:4,academy_heart:4,academy_obsidian:3,academy_core:3},
][rank-1]??null;
export function academyDrop(regionId,tier,random,luck){
  const map=worldNumber(regionId);
  if(!map)return null;
  const advanced={elite:'academy_elite',small:'academy_boss',grand:'academy_region',world:'academy_region'}[tier];
  if(advanced&&random()<Math.min(1,({elite:.3,small:.65,grand:.9,world:1}[tier])*luck))
    return {id:advanced,level:1,rarity:'common',quantity:1};
  const odds={normal:.045,elite:.19,small:.38,grand:.64,world:1}[tier]??0;
  if(random()>=Math.min(1,odds*luck))return null;
  const id=['academy_rune','academy_heart','academy_obsidian','academy_core'][Math.floor((map-1)/50)];
  return {id,level:1,rarity:'common',quantity:{normal:1,elite:1,small:2,grand:3,world:4}[tier]};
}

export function territoryGateMap(zone){
  const n=worldNumber(zone);
  return n>=1&&n<=10;
}
export const territoryHomeMap=slot=>slot===1?'core-bamboo':'pantheon-'+String(1+slot*2).padStart(3,'0');

export const militaryTechnology=Object.freeze({
  infantry:{name:'步兵鍛造',blueprint:'military_infantry_plan',material:'academy_rune',building:'barracks'},
  ranged:{name:'弓兵射術',blueprint:'military_ranged_plan',material:'academy_heart',building:'range'},
  cavalry:{name:'騎兵衝鋒',blueprint:'military_cavalry_plan',material:'academy_obsidian',building:'stable'},
  siege:{name:'攻城機械',blueprint:'military_siege_plan',material:'academy_core',building:'workshop'},
});
export const militaryTechCap=10;
export function militaryResearchCost(family,rank){
  if(!Object.hasOwn(militaryTechnology,family)||!Number.isInteger(rank)||rank<1||rank>militaryTechCap)return null;
  const {blueprint,material}=militaryTechnology[family];
  return {wood:38+rank*22,stone:23+rank*19,coins:60+rank*rank*18,
    items:{[blueprint]:Math.ceil(rank/3),[material]:Math.ceil(rank/2)}};
}
export function militaryBlueprintDrop(regionId,tier,random,luck=1){
  const map=worldNumber(regionId);
  const chance={normal:.035,elite:.15,small:.5,grand:.8,world:1}[tier]??0;
  if(!map||!chance||random()>=Math.min(1,chance*luck))return null;
  const {blueprint}=Object.values(militaryTechnology)[Math.floor((map-1)/50)];
  return {id:blueprint,level:1,rarity:'common',quantity:tier==='world'?3:tier==='grand'?2:1};
}
