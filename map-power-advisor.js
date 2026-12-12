import { bookForSkill } from './map-skill-mastery.js';
import { skillsFor } from './map-hero-skills.js';
import { collectionGroups } from './map-collection-system.js';
import { ResearchTechRegistry,researchQueueCapacity,researchQuote } from './map-research.js';
import { forgeCores } from './map-equipment-system.js';
import { forgeLootPool } from './map-loot-table-registry.js';
import { ZoneSpawnRegistry } from './map-zone-spawn-registry.js';
import { MonsterTier } from './map-monster-tiers.js';
import { familyMaterial } from './map-loot-catalog.js';
import { worldMapId,worldNumber } from './map-world-regions.js';

export function powerSuggestions({role,profile,loot,research,gearPower}){
  const options=[];
  if(profile.remaining>0)options.push({kind:'ap',label:'分配 '+profile.remaining+' 點 AP'});
  const skill=skillsFor(role).find(({id})=>{
    const progress=loot.skillProgress(role.id,id);
    return progress?.rank>0&&progress.rank<progress.max&&progress.practice>=progress.practiceCost&&loot.countItem(bookForSkill(id).id)>=progress.books;
  });
  if(skill)options.push({kind:'skill',id:skill.id,label:'升級 '+skill.name});
  let best=null;
  for(const stack of loot.bag){
    if(!stack.uid)continue;
    const power=gearPower(stack.uid)-profile.combatPower.total;
    if(power>(best?.power??0))best={kind:'gear',id:stack.uid,power,label:'更換背包装備 · CP +'+power.toLocaleString('zh-TW')};
  }
  if(best)options.push(best);
  const registered=new Set(loot.collection.ids);
  for(const group of collectionGroups){
    const missing=group.ids.filter(id=>!registered.has(id));
    if(missing.length!==1)continue;
    options.push({kind:'collection',id:missing[0],label:group.name+' · 還差 1 件'});
    break;
  }
  if(research){
    const {accountResearchLevels:levels,activeResearchQueue:queue}=research;
    if(queue.length<researchQueueCapacity(levels)){
      const tech=Object.values(ResearchTechRegistry).find(({id})=>{
        const quote=researchQuote(id,(levels[id]??0)+1);
        return quote&&!queue.some(task=>task.id===id)&&loot.wallet>=quote.coins&&
          loot.countItem(quote.material)>=quote.quantity&&loot.countItem('enchant_dust')>=quote.dust;
      });
      if(tech)options.push({kind:'research',id:tech.id,label:'研究 '+tech.name});
    }
  }
  return options.slice(0,3);
}

const otherFamilyMaterial={wisp:'wisp_essence',crawler:'crawler_shard'};
const bossTier={small:MonsterTier.MAP_BOSS,grand:MonsterTier.REGION_BOSS,world:MonsterTier.WORLD_BOSS};

export function materialHuntSource(test,candidates,{level,zone}){
  const target=typeof test==='function'?test:id=>id===test;
  const byDistance=(a,b)=>Number(b.id===zone)-Number(a.id===zone)||
    Math.abs((a.core?.levels?.[1]??level)-level)-Math.abs((b.core?.levels?.[1]??level)-level)||worldNumber(a.id)-worldNumber(b.id);
  const maps=candidates.filter(map=>worldNumber(map.id)!=null).sort(byDistance);
  for(const [id,core] of Object.entries(forgeCores)){
    if(!target(id))continue;
    const map=maps.find(row=>row.id===worldMapId(core.map));
    if(map)return {map,tier:bossTier[core.tier],label:core.source};
  }
  for(const map of maps){
    const group=ZoneSpawnRegistry[map.id];
    if(forgeLootPool(map.id,'normal').materials.some(target))return {map,tier:MonsterTier.NORMAL,label:'一般怪'};
    const creature=group?.normal.find(mob=>[familyMaterial[mob.family],otherFamilyMaterial[mob.family]].some(id=>id&&target(id)));
    if(creature)return {map,tier:MonsterTier.NORMAL,species:creature.id,label:creature.name};
    if(target('enchant_dust'))return {map,tier:MonsterTier.NORMAL,label:'一般怪'};
    if(target('mythic_shard')){
      const tier=[MonsterTier.MAP_BOSS,MonsterTier.REGION_BOSS,MonsterTier.WORLD_BOSS].find(tier=>group?.[tier]);
      if(tier)return {map,tier,label:group[tier].name};
    }
  }
  return null;
}
