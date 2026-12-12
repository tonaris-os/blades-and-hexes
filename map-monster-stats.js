import { unholyRace } from './map-monster-ecology.js';
import { monsterBodyGrade,monsterBodyMultipliers,monsterHpMultipliers } from './map-monster-tiers.js';
import { accuracyFromDexterity,armorBreakFromStrength,attackSpeedFromAgility,criticalDamageFromDexterity,
  dodgeFromAgility,dotFromIntelligence,statusDurationReductionFromVitality } from './map-combat-mechanics.js';

export const monsterStatKeys=Object.freeze(['str','vit','agi','dex','int','spi']);
export const monsterArchetypes=Object.freeze({
  bulwark:{label:'重裝鐵壁',base:[15,21,3,8,5,6],growth:[.91,1.25,.20,.43,.30,.25],
    weakness:'魔防與異常抗性偏低，適合使用法術、符咒或降頭。'},
  skirmisher:{label:'迅捷游擊',base:[10,8,25,17,7,9],growth:[.64,.72,1.10,.82,.40,.35],
    weakness:'物理閃避高，使用高靈巧物理攻擊或同級法術；生命與物防較低。'},
  occult:{label:'幽冥秘術',base:[5,7,9,10,23,24],growth:[.36,.72,.47,.48,1.13,1.04],
    weakness:'物防較薄，適合貼身物理輸出；小心法術與異常抗性。'},
  sovereign:{label:'全能霸主',base:[18,20,16,17,19,18],growth:[.90,1.04,.73,.70,.92,.77],
    weakness:'善用讀條反制與破韌窗口，狂暴時留意追擊與近戰傷害。'},
});
const familyArchetype={wisp:'occult',beast:'skirmisher',crawler:'bulwark',sentinel:'bulwark',drake:'sovereign'};
const familyStride={wisp:322,beast:342,crawler:367,sentinel:371,drake:363};
const gradeScaling={
  normal:[1,1,1,1,10],elite:[1.18,1.14,1.17,1.32,10],
  small:[1.66,1.36,1.49,2.45,12],grand:[1.96,1.66,1.8,3.06,14],
  world:[2.35,2.13,2.18,3.55,16],world2:[2.62,2.35,2.50,3.9,17],world3:[2.94,2.65,2.63,4.25,18],
};

function monsterHealth(vit,level,archetype){
  const minimum=284+Math.min(4,level-1)*6;
  const base=Math.max(minimum,(23+vit*3.2)*3.45);
  const reserve=archetype==='occult'?1.10:1;
  if(level<=5)return Math.min(344+(level-1)*9,base*reserve);
  return (base+Math.min(8,level-5)*111+Math.max(0,level-13)*37)*reserve;
}

export function monsterAttributes(family,level,rank,{archetype,phase=1,hp=1,armorScale=1,magicArmorScale=1,fieldTuning=true,mapNumber=0,race,damageType,bodySize}={}){
  const grade=monsterBodyGrade(rank);
  const tierMultiplier=monsterBodyMultipliers[grade]??1;
  const [offense,plating,casting,stability,leash]=gradeScaling[grade]??gradeScaling.normal;
  const key=Object.hasOwn(monsterArchetypes,archetype)?archetype:familyArchetype[family]??'sovereign';
  const model=monsterArchetypes[key];
  const rankLevel=Math.min(70,Math.max(1,Math.round(Number(level)||1)));
  const mapGrowth=Math.max(0,mapNumber-1)/199;
  const hpTuning=fieldTuning?(mapNumber?1.46+.12*mapGrowth:1.5):1;
  const defenseGrowth=Math.max(0,rankLevel-14)*1.15+mapGrowth*4;
  const emphasis=phase===3?[1.35,1,1.40,1.08,1.16,1.1]:phase===2?[1,1,1,1.05,1.15,1.14]:[1,1,1,1,1,1];
  const stats=Object.fromEntries(monsterStatKeys.map((stat,i)=>[stat,
    Math.round((model.base[i]+rankLevel*model.growth[i])*(stat==='vit'&&fieldTuning?1.10:1)*emphasis[i])*tierMultiplier]));
  // Tier scaling keeps large boss totals meaningful without saturating every percentage at its cap.
  const rate=(1+Math.log2(tierMultiplier)*.10)/tierMultiplier;
  const [str,vit,agi,dex,int,spi]=monsterStatKeys.map(stat=>stats[stat]/tierMultiplier);
  const speed=Math.min(.65,attackSpeedFromAgility(stats.agi*rate));
  const baseInterval=1860/(1+speed);
  const dodge=dodgeFromAgility(stats.agi*rate);
  const swiftDodge=dodge*2.15;
  const evasion=key==='skirmisher'?Math.min(.60,swiftDodge-Math.max(0,swiftDodge-.37)*.40):Math.min(.75,dodge);
  const physical=damageType==='physical',magical=damageType==='magical',construct=race==='construct';
  return {...stats,archetype:key,tierMultiplier,
    hp:Math.max(1,Math.round((fieldTuning?monsterHealth(vit,rankLevel,key):23+vit*3.2)*(monsterHpMultipliers[grade]??1)*hp*hpTuning*(bodySize==='large'?1.12:1))),
    maxMp:Math.round((18+int*2.4+spi*.8)*casting),
    mpRegen:Math.max(1,Math.round((1+spi*.25)*casting)),
    castRecoverySpeed:Math.min(.45,stats.spi*rate*.004),
    attack:Math.round((5+str*.82)*offense*(physical?1.12:magical?.9:1)),
    rangedAttack:Math.round((5+dex*.87)*offense*(physical?1.12:magical?.9:1)),
    focus:Math.round((5+int*.98)*casting*(magical?1.16:physical?.9:1)),
    armor:Math.round((fieldTuning?18+rankLevel*.66+defenseGrowth+vit*.77:vit*.45)*plating*armorScale*(construct?(damageType==='hybrid'?1:1.32):physical?1.14:magical?.88:1)),
    magicArmor:Math.round((fieldTuning?16+rankLevel*.66+defenseGrowth+spi*.80:spi*.47)*plating*magicArmorScale*(construct?(damageType==='hybrid'?.85:.70):magical?1.16:physical?.88:1)),
    armorBreak:armorBreakFromStrength(str)*offense*.36,
    poise:Math.round((28+vit*2)*stability*(bodySize==='large'?1.22:1)),
    debuffReduction:statusDurationReductionFromVitality(stats.vit*rate),
    statusSpirit:stats.spi*rate,
    evasion:bodySize==='tiny'?Math.min(.75,evasion+.10):evasion,
    accuracyBonus:accuracyFromDexterity(stats.dex*rate),
    attackSpeed:speed,
    critical:Math.min(.30,stats.agi*rate*.0018),
    criticalDamage:criticalDamageFromDexterity(stats.dex*rate),
    dotMultiplier:dotFromIntelligence(stats.int*rate),
    alert:3.2+Math.min(2.1,spi*.043),
    stride:Math.max(145,(familyStride[family]??370)/(1+agi*.012)),
    interval:Math.round(baseInterval),leash,
  };
}

export const monsterBossAttributes=(type,level,grade,phase=1)=>monsterAttributes(type.family,level,grade,{...type,phase});
export const monsterFrostWeakness=mob=>mob.frostWeakness??(mob.element==='火'?1.20:1);
export const isUnholyMonster=mob=>mob.race?unholyRace(mob.race):
  /闇|暗|幽|亡靈/.test(mob.element??'')||mob.family==='wisp'||/亡靈|殭屍|骷髏/.test(mob.name??'');
