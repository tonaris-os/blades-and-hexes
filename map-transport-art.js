import { transportModes,transportRoutePosition } from './map-transport-routes.js';

function poly(ctx,vertices,fill,stroke){
  ctx.beginPath();
  vertices.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}
function ellipse(ctx,x,y,rx,ry,color){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
}
function line(ctx,x,y,ex,ey,color,width=1){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function sail(ctx,x,y,size,air,wind){
  const cloth=ctx.createLinearGradient(x-size,y-size,x+size,y);
  cloth.addColorStop(0,air?'#f9dfab':'#ead8ae');cloth.addColorStop(.52,air?'#b48666':'#c0a57a');
  cloth.addColorStop(1,air?'#715060':'#7b6251');
  ctx.beginPath();ctx.moveTo(x-size*.30,y-size);ctx.quadraticCurveTo(x+size*(.93+wind),y-size*.6,x+size*.48,y);
  ctx.quadraticCurveTo(x+size*.07,y-size*.34,x-size*.53,y-size*.2);
  ctx.quadraticCurveTo(x-size*.21,y-size*.62,x-size*.30,y-size);ctx.fillStyle=cloth;ctx.fill();
  ctx.lineWidth=1;ctx.strokeStyle=air?'#dbb281':'#61503e';ctx.stroke();
}
export function paintTransportCraft(ctx,x,y,kind,{time=0,view='dock',alert=false}={}){
  const aerial=kind==='airship',smuggler=kind==='smuggler',deckView=view==='deck';
  const bob=time?Math.sin(time/(aerial?660:410))*2.4:0;
  ctx.save();ctx.translate(x,y);
  if(!deckView){
    ellipse(ctx,3,aerial?18:8,aerial?59:45,7,aerial?'#14182790':'#163449a0');
    ctx.translate(0,bob);
    if(aerial){
      ellipse(ctx,1,-66,45,17,'#775263');ellipse(ctx,-5,-68,43,15,'#d1a788');
      ellipse(ctx,-7,-72,32,7,'#efd0a28c');
      for(const offset of [-28,-12,11,29]){
        line(ctx,offset,-56,offset*.7,-18,'#9d7152',1.4);
        line(ctx,offset,-76,offset-4,-57,'#9b745d',1.5);
      }
      ellipse(ctx,-31,-24,14,5,'#d98d79');ellipse(ctx,35,-14,13,5,'#ffcb80');
    }
    poly(ctx,[[-52,-6],[-30,11],[12,14],[40,1],[57,-16],[21,-10],[-21,-15]],smuggler?'#2e333a':'#402f30','#6f5145');
    poly(ctx,[[-50,-7],[-25,-28],[13,-24],[55,-16],[15,1],[-26,1]],smuggler?'#62605b':'#9a744c','#caa778');
    line(ctx,-32,1,29,-4,'#e2ab62',2);
    if(!aerial)for(const [i,dx] of (smuggler?[-7,16]:[-23,0,25]).entries()){
      const height=[38,53,40][i];
      line(ctx,dx,-13,dx+2,-height-12,'#4d3f34',2.3);
      sail(ctx,dx,-height*.53-13,height*.7,false,bob*.025);
      line(ctx,dx+1,-height-12,dx+11,-height-8,'#a65e55',2.5);
    }
    if(alert){ctx.strokeStyle='#ed674f';ctx.strokeRect(-49,-17,98,25);}
  }else{
    ctx.globalAlpha=.86;
    for(const [index,offset] of [-116,-69,83].entries()){
      line(ctx,offset,-22,offset,-98-index*7,'#684737',3);
      sail(ctx,offset,-47,47+index*4,aerial,bob*.035);
      line(ctx,offset,-96-index*7,offset+(index===2?-28:27),-33,'#a47a54',.9);
    }
  }
  ctx.restore();
}

export function paintTransportInfrastructure(ctx,x,y,facility){
  ctx.save();ctx.translate(x,y);
  const sky=facility.kind==='airship';
  if(sky){
    poly(ctx,[[-27,4],[0,-9],[27,4],[0,18]],'#584b59','#ac9180');
    poly(ctx,[[-16,3],[-15,-53],[0,-62],[17,-53],[18,2],[0,10]],'#424456','#bda286');
    poly(ctx,[[-22,-49],[0,-79],[25,-50],[0,-38]],'#515279','#e2b875');
    line(ctx,0,-77,0,-92,'#d9ae6c',2);
    ellipse(ctx,0,-93,5,5,'#d4eff2');
    for(const offset of [-7,7])line(ctx,offset,-38,offset,-23,'#b5c7d3',3);
  }else{
    for(const dx of [-16,3,22]){
      line(ctx,dx,7,dx,-19,'#513d32',5);
      ellipse(ctx,dx,-19,3.1,2,'#b38a5f');
    }
    line(ctx,-16,-15,22,-15,'#ad8056',2);
    ellipse(ctx,22,-22,2.7,3,facility.kind==='smuggler'?'#867078':'#e4b97c');
  }
  ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillStyle='#f3deb0';
  ctx.fillText(transportModes[facility.kind].station,0,sky?-101:-25);
  ctx.restore();
}

export function paintTransportScenery(ctx,width,height,region,layout,ride,project,time){
  const air=region.transit.kind==='airship',layover=region.transit.layover;
  const progress=ride?.progress??.5;
  const [east,north]=ride?.route?transportRoutePosition(ride.route,progress):[0,0];
  const travel=east*5+north*2.3;
  const atmosphere=ctx.createLinearGradient(0,0,0,height);
  atmosphere.addColorStop(0,air?'#242945':'#18384a');atmosphere.addColorStop(.6,air?'#8d9db2':'#2a6480');
  atmosphere.addColorStop(1,air?'#d5c8b6':'#183c51');
  ctx.fillStyle=atmosphere;ctx.fillRect(0,0,width,height);
  if(air){
    for(let i=0;i<5;i++){
      const span=width+220,x=(i*211+span*4-travel*.43)%span-110,y=height*(.62+i%3*.11),r=45+i*8;
      poly(ctx,[[x-r,y],[x-10,y-57-i*3],[x+12,y-35],[x+r,y+8],[x,y+32]],'#3f5c6f79');
      poly(ctx,[[x-30,y-40],[x-10,y-57-i*3],[x+11,y-34],[x-7,y-42]],'#d3dbe29a');
    }
    for(let i=0;i<19;i++){
      const span=width+160,x=(i*131+span*5-travel*(.22+i%3*.13))%span-80;
      ellipse(ctx,x,height*(.21+i%8*.092),21+i%5*9,4+i%5*2,'#e8e5ed32');
    }
    ellipse(ctx,width*.57,height*.78,82,14,'#1c223d43');
  }else{
    for(let i=0;i<18;i++){
      const span=width+100,x=(span*12+i*97-travel*(.5+i%3*.19))%span-50;
      const y=height*(.05+(i*7%17)*.055)+Math.sin((time||0)/530+i)*4;
      ctx.beginPath();ctx.ellipse(x,y,20+i%4*7,2+i%4,0,.22,2.85);ctx.strokeStyle=i%2?'#9dc8d85b':'#cee5e847';ctx.stroke();
    }
    if(ride&&!layover){
      const [x,y]=project(region.spawn.x,region.spawn.y);
      for(let i=0;i<4;i++)ellipse(ctx,x-85-i*28,y+22+i*4,34+i*10,3,'#b5e1e55e');
    }
  }
  if(layover||ride?.mode==='layover'){
    ellipse(ctx,width*.81,height*.32,120,32,air?'#8d7f81':'#364e51');
    ellipse(ctx,width*.81,height*.29,94,16,air?'#c4b9a2':'#a6a480');
  }
  const {spawn}=region;
  const [cx,cy]=project(spawn.x,spawn.y);
  if(!layover)poly(ctx,[[cx-175,cy+5],[cx-67,cy+107],[cx+68,cy+109],[cx+176,cy+5],
    [cx+99,cy+102],[cx+5,cy+145],[cx-88,cy+108]],air?'#332a45':'#332a2c','#926f53');
  for(let dy=-10;dy<=10;dy++)for(let dx=10;dx>=-10;dx--){
    const x=spawn.x+dx,y=spawn.y+dy,cell=layout.getCell(x,y);
    if(cell.blocked&&!cell.npc)continue;
    const [sx,sy]=project(x,y);
    const stone=cell.terrain==='plaza'||cell.terrain==='sand';
    const color=stone?['#6f6674','#887484','#9b826c']:['#755045','#89614b','#956b50'];
    poly(ctx,[[sx,sy-12],[sx+24,sy],[sx,sy+12],[sx-24,sy]],color[((x*12+y*19)%3+3)%3],stone?'#544f59':'#513d35');
    if(!stone)line(ctx,sx-17,sy+2,sx+6,sy-9,'#996e52',.75);
  }
}
