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
