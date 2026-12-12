import { taoistSummon } from './map-hero-skills.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const hopDuration=230;
const hopRest=55;
const hopAngles=[0,.64,-.64,1.18,-1.18];

export function createTaoistBond(){return {pets:[],rebirths:[],summonAt:null,serial:0};}

export function syncTaoistProfile(pet,player,basePower){
  const owner=player.profile;
  if(pet.ownerProfile===owner&&pet.ownerMaxHp===player.maxHp)return;
  const inheritance=taoistSummon.inheritance;
  const tomeMultiplier=1+(owner?.tomes?.summonPower??0);
  const combatInheritance=inheritance*tomeMultiplier;
  const maxHp=Math.max(1,Math.round(player.maxHp*combatInheritance));
  pet.hp=pet.hp>0?Math.max(1,Math.round(pet.hp*maxHp/pet.maxHp)):0;
  pet.maxHp=maxHp;
  pet.ownerProfile=owner;
  pet.ownerMaxHp=player.maxHp;
  pet.level=player.level;
  pet.inheritedPower=(owner?.physicalPower??owner?.power??basePower)*inheritance;
  pet.walkMultiplier=tomeMultiplier;
  pet.tomeScale=tomeMultiplier;
  pet.profile={level:pet.level,attributes:Object.fromEntries(['str','vit','agi','dex','int','spi']
    .map(key=>[key,(owner?.attributes?.[key]??0)*inheritance])),
    armor:(owner?.armor??0)*combatInheritance,magicArmor:(owner?.magicArmor??0)*combatInheritance,
    accuracyBonus:(owner?.accuracyBonus??0)*inheritance,
    evasion:(owner?.evasion??0)*inheritance,attackSpeed:(owner?.attackSpeed??0)*combatInheritance};
}

export function advanceTaoistSummon(bond,hero,time,{facing,clear,player,basePower}){
  if(bond.pets.length>=taoistSummon.capacity){
    bond.summonAt=null;
    return null;
  }
  bond.summonAt??=time+taoistSummon.summonInterval;
  if(time<bond.summonAt)return null;
  const slot=bond.serial++;
  const at=taoistFormationPoint(hero,facing,bond.pets.length,clear);
  const attackReady=bond.rebirths.shift()??0;
  const pet={...at,bonded:true,slot,id:'jiangshi-bond-'+slot,skillId:taoistSummon.id,
    maxHp:player.maxHp,hp:player.maxHp,tomeScale:1,expires:time+taoistSummon.lifetime,
    ready:Math.max(time+680,attackReady),attackAt:-Infinity,aim:facing,moving:false,hopReady:time,born:time};
  syncTaoistProfile(pet,player,basePower);
  bond.pets.push(pet);
  bond.summonAt=bond.pets.length<taoistSummon.capacity?time+taoistSummon.summonInterval:null;
  return pet;
}

export function taoistFormationPoint(hero,facing,index,clear){
  const rank=Math.floor(index/2);
  const right=index%2===1;
  const back=1.55+rank*1.48+(right?.28:0);
  const side=right?.84:-.84;
  const offset=(depth,width)=>({
    x:hero.x-facing.x*depth-facing.y*width,
    y:hero.y-facing.y*depth+facing.x*width,
  });
  const candidates=[
    offset(back,side),
    offset(back,side*.52),
    offset(1.05+index*.82,0),
    offset((back+1.55)*.5,side*.38),
  ];
  return candidates.find(point=>clear(hero,point))??{x:hero.x,y:hero.y};
}

export function placeTaoistFollower(pet,position,facing,time){
  Object.assign(pet,position,{aim:facing,moving:false,hop:null,hopReady:time,attackAt:-Infinity,landedAt:-Infinity});
}

export function advanceTaoistHop(pet,goal,facing,time,clear,reach=.15){
  const hop=pet.hop;
  if(hop){
    const progress=Math.min(1,(time-hop.start)/hopDuration);
    pet.x=hop.from.x+(hop.to.x-hop.from.x)*progress;
    pet.y=hop.from.y+(hop.to.y-hop.from.y)*progress;
    if(progress<1)return false;
    pet.hop=null;
    pet.landedAt=hop.start+hopDuration;
    pet.landedX=pet.x;
    pet.landedY=pet.y;
    pet.hopReady=pet.landedAt+hopRest;
  }
  pet.moving=false;
  const distance=gap(pet,goal);
  if(distance<=reach+.001){
    pet.aim=facing;
    return true;
  }
  if(time<pet.hopReady)return false;

  const direction=Math.atan2(goal.y-pet.y,goal.x-pet.x);
  const stride=Math.min(distance-reach,(distance>2.2?1.65:1.22)*(pet.walkMultiplier??1));
  const from={x:pet.x,y:pet.y};
  for(const angle of hopAngles){
    const aim={x:Math.cos(direction+angle),y:Math.sin(direction+angle)};
    const to={x:from.x+aim.x*stride,y:from.y+aim.y*stride};
    if(!clear(from,to))continue;
    pet.hop={from,to,start:time};
    pet.moving=true;
    pet.aim=aim;
    break;
  }
  return false;
}

export function taoistHopHeight(pet,time){
  if(!pet.hop)return 0;
  const progress=taoistHopProgress(pet,time);
  return 13*4*progress*(1-progress);
}

export function taoistHopProgress(pet,time){
  return pet.hop?Math.max(0,Math.min(1,(time-pet.hop.start)/hopDuration)):0;
}
