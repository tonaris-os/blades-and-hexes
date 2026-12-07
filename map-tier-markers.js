import { MonsterTier,MonsterTierConfig } from './map-monster-tiers.js';

export function paintTierMarker(c,tier,x,y,now=0,size){
  const {NORMAL,ELITE,MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
  const radius=size??{[NORMAL]:1.75,[ELITE]:4,[MAP_BOSS]:6,[REGION_BOSS]:7,[WORLD_BOSS]:9}[tier];
  if(!radius)return;
  c.save();c.translate(x,y);c.scale(radius,radius);
  c.lineJoin='round';c.lineWidth=.21;c.fillStyle=MonsterTierConfig[tier].color;c.strokeStyle='#181121';
  if(tier===NORMAL){c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();}
  else if(tier===ELITE){
    c.strokeStyle='#9bd8ff';c.fillStyle='#284c79';
    polygon(c,[[0,-1],[.85,0],[0,1],[-.85,0]]);
  }else if(tier===REGION_BOSS){
    polygon(c,[[-.83,.55],[-1,-.60],[-.46,-.22],[0,-.96],[.46,-.22],[1,-.60],[.83,.55]]);
    c.fillStyle='#fff0bc';c.fillRect(-.55,.24,1.1,.15);
  }else{
    if(tier===WORLD_BOSS){
      c.globalAlpha=.74+.26*Math.cos(now/280);
      c.fillStyle='#9b63d1';
      polygon(c,[[-.70,-.33],[-1,-.93],[-.27,-.64],[.27,-.64],[1,-.93],[.70,-.33],
        [.65,.28],[.36,.47],[.28,.83],[-.28,.83],[-.36,.47],[-.65,.28]]);
    }else{
      c.beginPath();c.roundRect(-.72,-.68,1.44,1.07,.28);c.fill();c.stroke();
      c.fillRect(-.39,.22,.78,.38);
    }
    c.fillStyle='#23162e';c.fillRect(-.46,-.19,.30,.23);c.fillRect(.16,-.19,.30,.23);
  }
  c.restore();
}
function polygon(c,points){
  c.beginPath();
  for(const [index,[x,y]] of points.entries())index?c.lineTo(x,y):c.moveTo(x,y);
  c.closePath();c.fill();c.stroke();
}

