const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const slots=[[-.23,.97],[-.23,-.97],[-1,0]];

export function createKumanBond(){
  return {pets:[],actions:new Map(),charge:0,serial:0};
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
