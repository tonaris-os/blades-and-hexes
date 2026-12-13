import { worldBlockFor } from './map-world-regions.js';
import { monsterArenaRadius } from './map-monster-ai.js';

export const BossBehaviorProfile=Object.freeze({
  foxSovereign:Object.freeze({
    thresholds:[.70,.30],
    enrage:{attackSpeed:1.25,moveSpeed:1.25,cooldown:.70},
  }),
  flameDragon:Object.freeze({
    thresholds:[.70,.30], primary:['dragonClaw','flameBreath'],
    roar:{move:'flameRoar',interval:25000},
    adds:{count:3,name:'熔焰守衛',family:'sentinel',color:'#ff9b61',element:'火'},
    enrage:{attackSpeed:1.25,moveSpeed:1.25,cooldown:.70},
  }),
  abyssDragon:Object.freeze({
    thresholds:[.70,.30],
    primary:['dragonClaw','corrosiveBreath'],
    roar:{move:'worldRoar',interval:25000},
    adds:{count:3,name:'阿努比斯木乃伊援軍',family:'sentinel',color:'#ab9bbb',element:'亡靈'},
    enrage:{attackSpeed:1.25,moveSpeed:1.25,cooldown:.70},
  }),
  yamata:Object.freeze({
    thresholds:[.70,.30],primary:['serpentFangs','serpentVolley'],
    roar:{move:'thunderfireField',interval:25000},
    adds:{count:3,name:'百鬼妖群・提燈妖',family:'wisp',color:'#ccabff',element:'闇'},
    enrage:{attackSpeed:1.25,moveSpeed:1.25,cooldown:.70},
  }),
  solarDestroyer:Object.freeze({
    thresholds:[.70,.30],primary:['solarSpear','solarFurnace'],
    roar:{move:'solarEclipse',interval:25000},shieldShare:.10,
    adds:{count:3,name:'黑曜獻祭衛士',family:'sentinel',color:'#cfa660',element:'火'},
    enrage:{attackSpeed:1.25,moveSpeed:1.25,cooldown:.70},
  }),
});

export const phaseOf=(profile,ratio)=>ratio<profile.thresholds[1]?3:ratio<=profile.thresholds[0]?2:1;

export const dragonMoves={
  serpentFangs:{name:'百鬼雙牙',shape:'cone',angle:.44,range:5,size:6.2,windup:1040,recovery:520,factor:1.28},
  serpentVolley:{name:'八首連擊扇形噴吐',shape:'cone',angle:.62,range:7,size:8.3,windup:1650,
    recovery:1680,factor:.47,pulses:8,pulseInterval:180,bar:'spell',elemental:true},
  thunderfireField:{name:'雷火狂暴領域',shape:'ring',arena:true,bar:'spell',elemental:true,range:monsterArenaRadius,size:monsterArenaRadius,
    windup:2850,recovery:1180,factor:2.32,zone:{duration:4300,interval:1050,factor:.38}},
  solarSpear:{name:'日輪獵矛',shape:'line',width:1.25,range:7,size:8.5,windup:1280,recovery:570,factor:1.37,elemental:true},
  solarFurnace:{name:'黑曜熔井',shape:'pool',range:7,size:3.1,windup:1550,recovery:620,factor:1.03,elemental:true},
  solarEclipse:{name:'日蝕隕星 · 尋找金光庇護',shape:'ring',arena:true,bar:'spell',elemental:true,range:monsterArenaRadius,
    size:monsterArenaRadius,windup:3200,recovery:1360,factor:3.2,shelter:1.5},
  dragonClaw:{name:'龍爪順劈',shape:'cone',angle:Math.PI/4,range:4.3,size:5.4,windup:1120,recovery:630,factor:1.25},
  corrosiveBreath:{name:'腐蝕吐息',shape:'pool',bar:'spell',elemental:true,range:7,size:2.55,windup:1400,recovery:700,
    factor:.85,zone:{duration:6000,interval:1000,factor:.36}},
  flameBreath:{name:'焚天龍息',shape:'pool',bar:'spell',elemental:true,range:7,size:2.55,windup:1400,recovery:700,
    factor:.85,zone:{duration:6000,interval:1000,factor:.36}},
  flameRoar:{name:'焚天怒吼',shape:'ring',arena:true,bar:'spell',elemental:true,range:monsterArenaRadius,size:monsterArenaRadius,
    windup:3000,recovery:1200,factor:2.65,afflictions:[{type:'fear',value:1,duration:2200},{type:'weaken',value:.32,duration:6500}]},
  worldRoar:{name:'滅世龍吟',shape:'ring',arena:true,bar:'spell',elemental:true,range:monsterArenaRadius,size:monsterArenaRadius,
    windup:3000,recovery:1200,factor:2.65,afflictions:[
      {type:'fear',value:1,duration:2200},{type:'weaken',value:.32,duration:6500},
    ]},
};


const wind={shape:'cone',range:6.8,size:7.4,angle:.7,windup:1280,recovery:730,factor:1.08};
const rift={shape:'ring',bar:'spell',elemental:true,range:7.7,size:7.7,inner:2.5,
  windup:1800,recovery:865,factor:1.48,pull:.95};
export const cultureBossMoves=Object.freeze({
  courtWind:{...wind,name:'天狗・風刃連斬',factor:.51,pulses:3,pulseInterval:180,recovery:850},
  shrineTide:{...wind,name:'水鏡・破浪陣',elemental:true,bar:'spell'},
  glacialRing:{name:'寒霜領域・擴散冰環',shape:'ring',bar:'spell',elemental:true,range:6,size:6,
    windup:1550,recovery:820,factor:1.10,spread:true,zone:{duration:2850,interval:850,factor:.26},
    afflictions:[{type:'slow',value:.25,duration:2200}]},
  bronzeSiege:{...wind,name:'重甲・盾鋒重砸',size:6.1,range:5.7,angle:.50,factor:1.24},
  solarRite:{name:'日輪祭火',shape:'pool',bar:'spell',elemental:true,range:7,size:2.7,
    windup:1450,recovery:760,factor:1.25,afflictions:[{type:'burn',factor:.11,value:1,duration:3000}]},
  jaguarRay:{name:'黑曜日槍',shape:'line',bar:'physical',range:7,size:8,width:.78,windup:1150,recovery:650,factor:1.30},
  sandVortex:{...rift,name:'流沙雙環・深淵牽引',color:'#e8b170'},
  netherVortex:{...rift,name:'冥火雙環・深淵牽引',color:'#d397ff'},
});

export function cultureBossEncounter(block,mapNumber){
  const pair={east:['courtWind','shrineTide'],europe:['glacialRing','bronzeSiege'],
    america:['solarRite','jaguarRay'],abyss:['sandVortex','netherVortex']}[block];
  if(!pair)return null;
  const turn=Math.floor(mapNumber/5)%2;
  return {block,moves:[pair[turn],pair[1-turn]]};
}

const rite=(name,field,color,extra={})=>({name,field,color,shape:'pool',range:7,size:2.6,
  windup:1370,recovery:670,factor:1.22,elemental:true,bar:'spell',...extra});
const decree=(name,field,color,extra={})=>({name,field,color,shape:'ring',range:7.5,size:7.5,inner:2,
  windup:2120,recovery:1050,factor:1.75,elemental:true,bar:'red',...extra});
export const kingdomBossMoves=Object.freeze({
  tenguSquall:rite('天狗・暴風羽刃陣','fusoThunder','#b2e4ed',{shape:'cone',angle:.7,range:6.8,size:7.1,pulses:3,pulseInterval:180,factor:.52,recovery:850}),
  fusoMoon:decree('百鬼夜行・月下妖刃','fusoThunder','#f57176'),
  qinArrows:rite('秦陵軍陣・萬箭齊發','qinSigil','#e3c18c',{shape:'cone',angle:.64,size:8,elemental:false,projectile:'javelin',pulses:3,pulseInterval:180,factor:.53,recovery:780}),
  bronzeChariots:decree('青銅戰車・破陣衝鋒','qinSigil','#e0ac6e',{shape:'line',width:1.7,range:8,size:9,knockback:1.3,elemental:false}),
  nagaVenom:rite('娜迦祭儀・五毒蠱池','venomPool','#a9df6c',{zone:{duration:3600,interval:900,factor:.28}}),
  angkorQuake:decree('吳哥石衛・地藏崩裂','venomPool','#badd8a',{elemental:false}),
  nordicVolley:rite('霜嗥・冰晶裂谷','frostRift','#a9e0ff',{shape:'line',width:.9,size:8,projectile:'frostArrow'}),
  nordicWinter:decree('世界樹・長冬冰環','frostRift','#82dffe',{afflictions:[{type:'slow',value:.32,duration:3500}]}),
  gorgonGlare:rite('美杜莎・石化凝視','gorgonEye','#dfa6ea',{shape:'cone',angle:.53,size:7.5,afflictions:[{type:'petrify',duration:1150}]}),
  romanVolley:decree('墮落軍團・青銅矛雨','gorgonEye','#f6cb8a',{shape:'pool',size:3.7,inner:0,projectile:'javelin'}),
  sunObsidian:rite('羽蛇祭儀・黑曜日輪','solarVent','#ffaf69',{afflictions:[{type:'burn',factor:.2,duration:4500}]}),
  obsidianSun:decree('焚天太陽・黑曜火瀑','solarVent','#ff8f56',{zone:{duration:3200,interval:960,factor:.31}}),
  anubisSpear:rite('胡狼冥衛・骨槍審斷','abyssInk','#a4dfd1',{shape:'line',size:8,width:.9,projectile:'boneSpear'}),
  anubisVerdict:decree('阿努比斯・冥界死神審判','abyssInk','#c4a1ed',{reinforce:true}),
});
const royalRites={fuso:['tenguSquall','fusoMoon'],huaxia:['qinArrows','bronzeChariots'],lanna:['nagaVenom','angkorQuake'],
  nordic:['nordicVolley','nordicWinter'],greco_roman:['gorgonGlare','romanVolley'],
  mesoamerica:['sunObsidian','obsidianSun'],egypt_abyss:['anubisSpear','anubisVerdict']};
export function kingdomBossRotation(mapNumber,moves){
  const country=worldBlockFor(mapNumber)?.id,pair=royalRites[country];
  if(!pair||!moves?.length)return null;
  const [signature,ultimate]=pair;
  return {country,moves:[...moves.slice(0,2),{base:signature}],ultimate};
}
