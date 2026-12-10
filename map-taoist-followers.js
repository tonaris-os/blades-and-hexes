const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const hopDuration=230;
const hopRest=55;
const hopAngles=[0,.64,-.64,1.18,-1.18];

export function taoistFormationPoint(hero,facing,index,clear){
  const rank=Math.floor(index/2);
  const back=1.35+rank*1.1;
  const side=index%2?.60:-.60;
  const offset=(depth,width)=>({
    x:hero.x-facing.x*depth-facing.y*width,
    y:hero.y-facing.y*depth+facing.x*width,
  });
  const candidates=[
    offset(back,side),
    offset(back+.24*(index%2),side*.46),
    offset(.95+index*.56,0),
    offset((back+1.35)*.5,side*.38),
  ];
  return candidates.find(point=>clear(hero,point))??{x:hero.x,y:hero.y};
}

export function placeTaoistFollower(pet,position,facing,time){
  Object.assign(pet,position,{aim:facing,moving:false,hop:null,hopReady:time,attackAt:-Infinity});
}

export function advanceTaoistHop(pet,goal,facing,time,clear,reach=.15){
  const hop=pet.hop;
  if(hop){
    const progress=Math.min(1,(time-hop.start)/hopDuration);
    pet.x=hop.from.x+(hop.to.x-hop.from.x)*progress;
    pet.y=hop.from.y+(hop.to.y-hop.from.y)*progress;
    if(progress<1)return false;
    pet.hop=null;
    pet.hopReady=hop.start+hopDuration+hopRest;
  }
  pet.moving=false;
  const distance=gap(pet,goal);
  if(distance<=reach+.001){
    pet.aim=facing;
    return true;
  }
  if(time<pet.hopReady)return false;

  const direction=Math.atan2(goal.y-pet.y,goal.x-pet.x);
  const stride=Math.min(distance-reach,distance>2.2?1.65:1.22);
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
  const progress=Math.max(0,Math.min(1,(time-pet.hop.start)/hopDuration));
  return 13*4*progress*(1-progress);
}
