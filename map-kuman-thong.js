import { kumanPassive } from './map-hero-skills.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const slots=[[-.23,.97],[-.23,-.97],[-1,0]];

export function createKumanBond(){
  return {pets:[],summonAt:null,serial:0};
}

export function kumanSummonSeconds(bond,time){
  if(bond.summonAt===null)return null;
  return Math.ceil(Math.max(0,bond.summonAt-time)/1000);
}

export function syncKumanDefense(pet,player){
  const profile=player.profile, ratio=kumanPassive.inheritance;
  if(pet.ownerProfile===profile&&pet.ownerMaxHp===player.maxHp)return;
  const maxHp=Math.max(1,Math.round(player.maxHp*ratio));
  pet.hp=Math.max(1,Math.round(pet.hp*maxHp/pet.maxHp));
  pet.maxHp=maxHp;
  pet.ownerProfile=profile;
  pet.ownerMaxHp=player.maxHp;
  pet.level=player.level;
  pet.profile={level:player.level,armor:(profile?.armor??0)*ratio,magicArmor:(profile?.magicArmor??0)*ratio};
}

export function advanceKumanSummon(bond,hero,time,{facing,clear,player}){
  bond.summonAt??=time+kumanPassive.summonInterval;
  if(time<bond.summonAt)return null;
  bond.summonAt=time+kumanPassive.summonInterval;
  if(bond.pets.length>=kumanPassive.capacity){
    const pet=bond.pets.reduce((first,next)=>first.expires<=next.expires?first:next);
    syncKumanDefense(pet,player);
    pet.hp=pet.maxHp;
    pet.expires=time+kumanPassive.lifetime;
    return {pet,spawned:false};
  }
  const orbit=slots.findIndex((_,slot)=>!bond.pets.some(pet=>pet.orbit===slot));
  const pet={x:hero.x,y:hero.y,id:'kuman-'+bond.serial++,skillId:kumanPassive.id,kuman:true,orbit,
    born:time,expires:time+kumanPassive.lifetime,ready:time+560,hp:1,maxHp:1};
  syncKumanDefense(pet,player);
  followKuman(pet,hero,facing,0,clear,true);
  bond.pets.push(pet);
  return {pet,spawned:true};
}

export function pruneKuman(bond,time){
  for(let i=bond.pets.length-1;i>=0;i--){
    const pet=bond.pets[i];
    if(!pet.hp||pet.expires<=time)bond.pets.splice(i,1);
  }
}

export function followKuman(pet,hero,facing,dt,clear,place=false){
  const [behind,side]=slots[pet.orbit];
  let goal=hero;
  for(const radius of [1.42,1.12,.62]){
    const point={
      x:hero.x+(facing.x*behind-facing.y*side)*radius,
      y:hero.y+(facing.y*behind+facing.x*side)*radius,
    };
    if(clear(hero,point)){goal=point;break;}
  }
  const gap=distance(pet,goal);
  if(!pet.volley)pet.aim=facing;
  pet.moving=gap>.065&&!place;
  if(place||gap>2.45){
    Object.assign(pet,goal);
    pet.volley=null;
    pet.attackAt=-Infinity;
    pet.aim=facing;
    return;
  }
  if(!pet.moving)return;
  const progress=Math.min(1,dt*.012);
  const next={x:pet.x+(goal.x-pet.x)*progress,y:pet.y+(goal.y-pet.y)*progress};
  if(clear(pet,next))Object.assign(pet,next);
  else if(clear(hero,goal))Object.assign(pet,goal);
}
