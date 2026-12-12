import { transportModes,transportRoutePosition } from './map-transport-routes.js';
import { paintSceneShadow,paintSceneSprite,paintSceneTile,sceneCell,sceneFrame } from './map-scene-sprites.js';
import { additive,glow } from './map-vfx-drawing.js';
import { isoTilemap } from './map-isometric-tilemap.js';
import { transportSprites,warmTransportSprites } from './map-transport-sprites.js';

const cycle=(value,size)=>(value%size+size)%size;

const iso=(x,y,z=0)=>isoTilemap.worldToScreen(x,y,undefined,z);

function paintWake(ctx,time,motion){
  const strength=motion?.wake??0,travel=motion?.travel??0;
  // The waterline stays level while the vessel rises and falls around it.
  ctx.save();
  ctx.translate(0,-(motion?.bob??0));
  if(strength){
    const pulse=cycle(travel/1150,1);
    ctx.globalAlpha=.24+pulse*.24;
    paintSceneSprite(ctx,'wake',207-pulse*23,-44,82+pulse*25,42,{smooth:true});
    ctx.globalAlpha=.46-pulse*.18;
    paintSceneSprite(ctx,'wake',-158-pulse*32,118+pulse*7,147,52,{smooth:true});
  }
  ctx.rotate(-Math.atan(.5));
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const phase=cycle(i/8+travel/1650,1),length=16+phase*24;
      const x=-133-phase*(strength?102:35),y=side*(28+phase*33)+51;
      ctx.beginPath();ctx.moveTo(x+length,y-side*4);
      ctx.quadraticCurveTo(x,y+Math.sin(time/210+i)*3,x-length,y+side*4);
      ctx.strokeStyle='#b7d8dc';ctx.lineWidth=1.2+(1-phase);
      ctx.globalAlpha=(strength?.64:.23)*(1-phase);ctx.stroke();
    }
    if(strength){
      for(let i=0;i<3;i++){
        const phase=cycle(i/3+travel/1400,1);
        const x=213-phase*44,y=28+side*(7+phase*15);
        ctx.beginPath();ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x-16,y+side*9,x-37-phase*17,y+side*13);
        ctx.globalAlpha=.58*(1-phase);ctx.lineWidth=2.7-1.5*phase;
        ctx.strokeStyle='#effceb';ctx.stroke();
      }
    }
    for(let i=0;i<16;i++){
      const phase=cycle(i/16+travel/920,1),x=216-phase*103;
      const y=28+side*(7+phase*(strength?32:14))+Math.sin(time/130+i*5)*2.4;
      ctx.globalAlpha=(1-phase)*(strength?.82:.3);
      ctx.fillStyle=i%3?'#bfe5e5':'#f8f7da';
      ctx.fillRect(x,y,3.2-1.5*phase,1.65);
    }
  }
  ctx.restore();
}

function paintEngineLights(ctx,time){
  for(const [x,y] of [[-4.65,-2.4],[-3.12,3.25]]){
    const [px,py]=iso(x,y,-15);
    additive(ctx,c=>{
      glow(c,px-7,py,18,'#68ffd2',.43+(time?Math.sin(time/170)*.12:0));
      if(!time)return;
      c.save();c.translate(px-8,py);c.scale(.5,1);c.rotate(time*.022);
      for(let blade=0;blade<3;blade++){
        c.fillStyle='#b5fff0bb';c.fillRect(-1,-9,2,8);c.rotate(Math.PI*2/3);
      }
      c.restore();
    });
  }
}

export function paintTransportCraft(ctx,x,y,kind,{time=0,view='dock',motion,onReady}={}){
  const air=kind==='airship',docked=view==='dock';
  const bob=docked&&time?Math.sin(time/(air?680:580))*1.15:0;
  const art=transportSprites(kind,{cachedOnly:docked&&Boolean(onReady)});
  if(!art){
    if(docked){
      warmTransportSprites(kind,onReady);
      paintSceneSprite(ctx,kind,x,y+bob,air?144:166,118,{smooth:true});
    }
    return;
  }
  if(docked)paintSceneShadow(ctx,x,y+8,air?131:145,.53);
  ctx.save();
  ctx.translate(x,y+bob);
  if(docked)ctx.scale(.36,.36);
  ctx.imageSmoothingEnabled=true;
  if(view!=='front'){
    if(!air)paintWake(ctx,time,motion);
    ctx.drawImage(art.hull,art.left,art.top);
    if(air)paintEngineLights(ctx,time);
    else additive(ctx,c=>{
      for(const side of [-1,1]){
        const [lx,ly]=iso(-6.43,side*2.22,15);
        glow(c,lx,ly,13,'#ffad54',.36+(time?Math.sin(time/320+side)*.08:0));
      }
    });
  }
  if(view!=='deck')ctx.drawImage(art.rail,art.left,art.top);
  ctx.restore();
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

export function paintTransportScenery(ctx,width,height,region,layout,ride,project,time,motion){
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
    if(air)paintSceneShadow(ctx,cx+18,cy+119,280,.44);
    else paintSceneShadow(ctx,cx+6,cy+77-(motion?.bob??0),320,.40,112);
    paintTransportCraft(ctx,cx,cy,region.transit.kind,{time,view:'deck',motion});
    return;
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
