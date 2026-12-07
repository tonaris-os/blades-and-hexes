import { civilizations } from './map-civilizations.js';
import { harborServices,carterProfile,blackMarketProfile } from './map-npc-system.js';
import { ZoneSpawnRegistry,pantheonWorldBosses } from './map-zone-spawn-registry.js';
import { MonsterTierConfig } from './map-monster-tiers.js';

export function mountCivilizationAtlas(panel){
  if(!panel)return;
  const choice=panel.querySelector('select'),list=panel.querySelector('#atlas-culture-entries');
  const groups=[...new Set(Object.values(civilizations).map(culture=>culture.group))];
  choice.replaceChildren(new Option('全部文明',''),...groups.map(group=>new Option(group,group)));
  const exemplars=new Map();
  const note=(entry,category)=>{
    const names=exemplars.get(entry.culture)??new Map();
    names.set(entry.name,entry.origin??category);
    exemplars.set(entry.culture,names);
  };
  for(const zone of Object.values(ZoneSpawnRegistry)){
    for(const creature of zone.normal)note(creature,'一般怪');
    for(const creature of zone.elites)note(creature,'精英怪');
    for(const [tier,config] of Object.entries(MonsterTierConfig))if(zone[tier])note(zone[tier],config.label);
  }
  for(const boss of pantheonWorldBosses)note(boss,'輪替世界首領');
  for(const npc of [...Object.values(harborServices),carterProfile,blackMarketProfile])note(npc,npc.title);
  function render(){
    if(!panel.open)return;
    const articles=Object.entries(civilizations).filter(([,culture])=>!choice.value||choice.value===culture.group)
      .map(([id,culture])=>{
        const article=document.createElement('article'),name=document.createElement('h3'),lore=document.createElement('p');
        name.textContent=culture.group+' · '+culture.name;lore.textContent=culture.lore;
        article.append(name,lore);
        const names=exemplars.get(id);
        if(names?.size){
          const entries=document.createElement('ul');
          for(const [label,origin] of names){
            const item=document.createElement('li');item.textContent=label+' · '+origin;entries.append(item);
          }
          article.append(entries);
        }
        return article;
      });
    list.replaceChildren(...articles);
  }
  panel.addEventListener('toggle',render);
  choice.addEventListener('change',render);
}
