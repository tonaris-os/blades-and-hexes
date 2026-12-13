import { worldNumber } from './map-world-regions.js';

const daySeconds=86400;
// Taipei 08:00 is 00:00 UTC year-round.
export const adventureDay=seconds=>Math.floor(seconds/daySeconds);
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

export const passiveResearchLevel=gate=>[1,10,18,26,34,42,50,60][gate-1]??Infinity;
