import { monsterArenaRadius } from './map-monster-ai.js';

export const BossBehaviorProfile=Object.freeze({
  abyssDragon:Object.freeze({
    thresholds:[.70,.30],
    primary:['dragonClaw','corrosiveBreath'],
    roar:{move:'worldRoar',interval:25000},
    adds:{count:3,name:'深淵骷髏兵',family:'sentinel',color:'#ab9bbb',element:'亡靈'},
    enrage:{attackSpeed:1.25,moveSpeed:1.25,cooldown:.70},
  }),
});

export const phaseOf=(profile,ratio)=>ratio<profile.thresholds[1]?3:ratio<=profile.thresholds[0]?2:1;

export const dragonMoves={
  dragonClaw:{name:'龍爪順劈',shape:'cone',angle:Math.PI/4,range:4.3,size:5.4,windup:1120,recovery:630,factor:1.25},
  corrosiveBreath:{name:'腐蝕吐息',shape:'pool',bar:'spell',elemental:true,range:7,size:2.55,windup:1400,recovery:700,
    factor:.85,zone:{duration:6000,interval:1000,factor:.36}},
  worldRoar:{name:'滅世龍吟',shape:'ring',arena:true,bar:'spell',elemental:true,range:monsterArenaRadius,size:monsterArenaRadius,
    windup:3000,recovery:1200,factor:2.65,afflictions:[
      {type:'fear',value:1,duration:2200},{type:'weaken',value:.32,duration:6500},
    ]},
};

