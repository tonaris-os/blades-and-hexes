export const monsterRaces=Object.freeze({spirit:'妖靈',undead:'不死',beast:'野獸',construct:'傀儡機關',
  insect:'蟲豸',demon:'惡魔',humanoid:'墮落人形',dragon:'龍族'});
export const monsterElements=Object.freeze({
  earth:{label:'地',color:'#dfbf87'},water:{label:'水',color:'#8bdcff'},
  fire:{label:'火',color:'#ffad74'},wind:{label:'風',color:'#9fe3a4'},
  ice:{label:'冰',color:'#c9efff'},lightning:{label:'雷',color:'#ffe67e'},
  poison:{label:'毒',color:'#bdde85'},shadow:{label:'冥闇',color:'#d2b1ff'},
});
const elementKeys={土:'earth',岩:'earth',潮:'water',水:'water',火:'fire',風:'wind',冰:'ice',
  雷:'lightning',毒:'poison',闇:'shadow',冥:'shadow',亡靈:'shadow'};
export const ecologyElement=element=>elementKeys[element]??'earth';
export const monsterDamageTypes=Object.freeze({physical:'物理系',magical:'法術系',hybrid:'雙修'});
export const monsterBodies=Object.freeze({
  tiny:{label:'微型',scale:.68,radius:.15},small:{label:'小型',scale:.85,radius:.20},
  medium:{label:'標準',scale:1.05,radius:.26},large:{label:'大型',scale:1.35,radius:.37},
  colossal:{label:'巨型',scale:1.75,radius:.50},
});

export function ecologySize(mob){
  if(mob.bodySize!=='colossal')return monsterBodies[mob.bodySize]?.scale;
  return mob.bodyScale??monsterBodies.colossal.scale;
}
export function monsterTraitLabels(mob){
  return [monsterRaces[mob.race],monsterElements[mob.elementId]?.label??mob.element,
    monsterDamageTypes[mob.damageType],monsterBodies[mob.bodySize]?.label].filter(Boolean);
}
export function conditionRaceMultiplier(mob,type){
  if(mob.race==='construct'&&(type==='bleed'||type==='poison'))return 0;
  if((mob.race==='beast'||mob.race==='humanoid')&&(type==='bleed'||type==='fracture'))return 1.25;
  return 1;
}
export const unholyRace=race=>race==='undead'||race==='demon';
