import { transportModes,transportRoutePosition } from './map-transport-routes.js';
import { paintSceneShadow,paintSceneSprite,paintSceneTile,sceneCell,sceneFrame } from './map-scene-sprites.js';
import { additive,glow } from './map-vfx-drawing.js';

const cycle=(value,size)=>(value%size+size)%size;

export function paintTransportCraft(ctx,x,y,kind,{time=0,view='dock',alert=false}={}){
  const sky=kind==='airship',smuggler=kind==='smuggler';
  const bob=time?Math.sin(time/(sky?660:410))*2.4:0;
  if(view==='deck'){
    const rig=sky?'air-rail':smuggler?'dark-mast':'mast';
    for(const [i,offset] of [-116,-63,88].entries()){
      paintSceneSprite(ctx,rig,x+offset,y-22+bob,i===1?80:95,i===1?102:118,{flip:i===2});
    }
    return;
  }
  paintSceneShadow(ctx,x,y+(sky?11:3),sky?110:90,.66);
  if(!sky&&time){
    ctx.save();ctx.globalAlpha=.42;
    paintSceneSprite(ctx,'wake',x+6,y+18,158,28,{smooth:true});ctx.restore();
  }
  paintSceneSprite(ctx,kind,x,y+8+bob,sky?155:128,sky?112:96);
  if(sky)additive(ctx,c=>glow(c,x-12,y-15+bob,15,'#5ff1d8',.38));
  if(alert)additive(ctx,c=>glow(c,x,y-35,42,'#ff6139',.31));
}

export function paintTransportInfrastructure(ctx,x,y,facility){
  const sky=facility.kind==='airship';
  paintSceneShadow(ctx,x,y,sky?58:68);
  ctx.save();
  if(facility.kind==='smuggler')ctx.filter='saturate(.58) brightness(.79)';
  paintSceneSprite(ctx,sky?'air-tower':'dock',x,y+8,sky?105:85,sky?108:53);
  ctx.restore();
  ctx.save();
  ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillStyle='#f3deb0';
  ctx.fillText(transportModes[facility.kind].station,x,y-(sky?98:43));
  ctx.restore();
}

function paintOpenWater(ctx,width,height,travel,time){
  const frame=sceneFrame('ocean');
  if(!frame)return;
  const span=420,drift=cycle(travel*.14,span);
  ctx.save();
  ctx.globalAlpha=.77;
  for(let y=0;y<height;y+=150)for(let x=-drift-span;x<width;x+=span){
    ctx.save();
    const flip=(Math.round((x+drift)/span)+Math.floor(y/150))%2===0;
    ctx.translate(x+(flip?span:0),y);if(flip)ctx.scale(-1,1);
    ctx.drawImage(frame.image,frame.sx,frame.sy,sceneCell,sceneCell,0,0,span,151);
    ctx.restore();
  }
  ctx.globalAlpha=.20;
  for(let i=0;i<5;i++){
    const travelSpan=width+155,x=cycle(i*187-travel*.26,travelSpan)-72;
    paintSceneSprite(ctx,'wake',x,height*(.12+i*.17)+Math.sin(time/530+i)*3,95,30,{smooth:true});
  }
  ctx.restore();
}

export function paintTransportScenery(ctx,width,height,region,layout,ride,project,time){
  const air=region.transit.kind==='airship',layover=region.transit.layover;
  const [east,north]=ride?.route?transportRoutePosition(ride.route,ride.progress??.5):[0,0];
  const travel=east*5+north*2.3;
  const atmosphere=ctx.createLinearGradient(0,0,0,height);
  atmosphere.addColorStop(0,air?'#242945':'#18384a');
  atmosphere.addColorStop(.6,air?'#8d9db2':'#2a6480');
  atmosphere.addColorStop(1,air?'#d5c8b6':'#183c51');
  ctx.fillStyle=atmosphere;ctx.fillRect(0,0,width,height);
  if(air){
    for(let i=0;i<5;i++){
      const span=width+220,x=cycle(i*211-travel*.43,span)-110;
      ctx.save();ctx.globalAlpha=.56;
      paintSceneSprite(ctx,'summit',x,height*(.71+i%3*.11),144+i*17,128+i*5,{flip:Boolean(i%2),smooth:true});
      ctx.restore();
    }
    for(let i=0;i<7;i++){
      const span=width+160,x=cycle(i*142-travel*(.21+i%3*.10),span)-80;
      ctx.save();ctx.globalAlpha=.25;
      paintSceneSprite(ctx,'cloud',x,height*(.26+i*.092),139+i%3*22,52,{smooth:true});
      ctx.restore();
    }
  }else paintOpenWater(ctx,width,height,travel,time);
  if(layover||ride?.mode==='layover')
    paintSceneSprite(ctx,air?'sky-island':'sea-island',width*.81,height*.42,220,156,{smooth:true});
  const {spawn}=region;
  const [cx,cy]=project(spawn.x,spawn.y);
  if(!layover){
    paintSceneShadow(ctx,cx,cy+72,215,air?.48:.4);
    paintSceneSprite(ctx,'bow-rail',cx+2,cy+144,352,185);
    if(!air){
      ctx.save();ctx.globalAlpha=.59;
      paintSceneSprite(ctx,'wake',cx-143,cy+76,198,74,{smooth:true});
      ctx.restore();
    }
  }
  for(let dy=-10;dy<=10;dy++)for(let dx=10;dx>=-10;dx--){
    const x=spawn.x+dx,y=spawn.y+dy,cell=layout.getCell(x,y);
    if(cell.blocked&&!cell.npc)continue;
    const [sx,sy]=project(x,y);
    if(sx<-26||sx>width+26||sy<-14||sy>height+14)continue;
    const stone=cell.terrain==='plaza'||cell.terrain==='sand';
    paintSceneTile(ctx,stone?'deck-stone':'deck-planks',sx,sy,(x&1)|((y&1)<<1));
  }
}
