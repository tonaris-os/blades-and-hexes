import { offscreenSurface } from './map-render-viewport.js';
import { additive,glow,path,TAU } from './map-vfx-drawing.js';
import { lootItems } from './map-loot-catalog.js';

const stroke=(c,points,color,width)=>path(c,points,color,width);
const poly=(c,points,color,border='#181d19')=>path(c,points,border,1,color);

const sanctuaryColors={
  cathedral:['#b7aca1','#695b59','#685e82','#e7c488'],shrine:['#ac5748','#523b38','#303e43','#eac37d'],
  abbey:['#9c9694','#646369','#4a5965','#d3bc91'],'sun-temple':['#a78a57','#605045','#4f655c','#efbb67'],
  anubis:['#ae9272','#5b5361','#485a6e','#efc57b'],outcast:['#715b61','#39383d','#62444d','#ca9b79'],
  'black-altar':['#80727d','#453f50','#544363','#e3958d'],
};
const propSizes={'core-research-lab':{width:125,height:95,cut:51},'core-shrine':{width:124,height:94,cut:56},
  'core-pantheon-altar':{width:78,height:64,cut:37},'core-torii':{width:100,height:80,cut:48},
  'core-pyramid':{width:122,height:88,cut:55},'core-megalith':{width:50,height:70,cut:35},'core-bamboo':{width:70,height:82,cut:41},
  'core-chain':{width:37,height:84,cut:47},'core-wreck':{width:75,height:63,cut:35}};
export function corePropSize(prop){
  return prop?.startsWith('core-sanctuary-')?{width:122,height:92,cut:59}:propSizes[prop];
}

function paintSanctuaryBuilding(c,style){
  const [stone,shade,roof,gold]=sanctuaryColors[style];
  poly(c,[[-57,-3],[-17,-23],[57,-6],[21,12],[-42,8]],shade);
  for(let i=0;i<3;i++)poly(c,[[-29+i*4,1-i*4],[14+i*4,7-i*4],[32+i*3,0-i*4],[-10+i*3,-7-i*4]],stone);
  if(style==='shrine'){
    for(const x of [-34,32])poly(c,[[x-4,1],[x-4,-60],[x+5,-58],[x+5,-1]],stone);
    poly(c,[[-56,-57],[-36,-75],[28,-77],[55,-60],[40,-48],[-44,-47]],roof);
    stroke(c,[[-46,-47],[42,-48]],gold,2);
    poly(c,[[-12,-18],[-12,-46],[12,-46],[12,-18]],shade);
  }else if(style==='sun-temple'||style==='anubis'){
    const tierCount=style==='sun-temple'?4:2;
    for(let i=0;i<tierCount;i++){
      const x=49-i*9,y=-8-i*13;
      poly(c,[[-x,y],[-x,y-15],[x,y-17],[x,y-1],[5,y+8]],stone);
      poly(c,[[5,y+8],[x,y-1],[x,y-17],[5,y-8]],shade);
      stroke(c,[[-x+3,y-14],[x-2,y-16]],gold,1.3);
    }
    const height=style==='anubis'?-60:-76;
    poly(c,[[-18,-36],[-14,height],[15,height],[19,-35]],roof);
    stroke(c,[[0,height-7],[0,height+17]],gold,2);
  }else if(style==='outcast'||style==='black-altar'){
    for(const side of [-1,1]){
      const x=side*33;
      poly(c,[[x-9,0],[x-8,-42],[x+3,-50],[x+9,-39],[x+7,2]],stone);
      stroke(c,[[x,-34],[x,-13]],gold,2);
    }
    poly(c,[[-20,-4],[-20,-24],[2,-32],[22,-22],[22,-4],[1,5]],roof);
    stroke(c,[[-12,-23],[0,-28],[14,-21]],gold,2);
  }else{
    poly(c,[[-48,-5],[-47,-55],[35,-62],[52,-45],[49,-8],[15,5]],stone);
    poly(c,[[15,5],[49,-8],[52,-45],[20,-35]],shade);
    poly(c,[[-52,-55],[-29,-75],[21,-79],[52,-53],[26,-39],[-49,-43]],roof);
    poly(c,[[-24,-19],[-24,-66],[-9,-85],[6,-66],[6,-14]],shade);
    stroke(c,[[-9,-93],[-9,-77]],gold,2.4);
    stroke(c,[[-14,-88],[-4,-88]],gold,2.3);
    for(const x of [-37,22,37]){
      c.fillStyle=gold;c.beginPath();c.ellipse(x,-37,3,7,0,0,TAU);c.fill();
    }
  }
  stroke(c,[[-16,-11],[0,-18],[16,-11]],gold,1.6);
}

export function paintCoreProp(c,prop,x,y,seed,time,lights=true){
  if(!prop?.startsWith('core-'))return false;
  c.save();c.translate(x,y);
  if(prop.startsWith('core-sanctuary-')){
    paintSanctuaryBuilding(c,prop.slice('core-sanctuary-'.length));
  }else if(prop==='core-bamboo'){
    const noise=i=>{const wave=Math.sin(seed*.007+i*12.9898)*43758.545;return wave-Math.floor(wave);};
    c.fillStyle='#24382041';c.beginPath();c.ellipse(0,1,15,3.7,0,0,TAU);c.fill();
    for(let i=0;i<6;i++){
      const bx=(i-2.5)*4.1+(noise(i+10)-.5)*5, foot=(noise(i+20)-.5)*5;
      const top=-36-noise(i+25)*32, lean=(noise(i+35)-.5)*17, thickness=2.1+noise(i+18)*1.6;
      const at=p=>[bx+lean*p*p,foot+(top-foot)*p];
      const stalk=[at(0),at(.37),at(.72),at(1)];
      stroke(c,stalk,i%2?'#515f36':'#374a2f',thickness+1);
      stroke(c,stalk,i%3?'#6f8850':'#91a268',thickness*.62);
      for(let joint=.18;joint<.97;joint+=.14){
        const [x,y]=at(joint);
        stroke(c,[[x-thickness*.43,y],[x+thickness*.51,y-.45]],'#9aa476',.58);
      }
      for(let b=0;b<3;b++){
        const side=noise(i*5+b+110)>.5?1:-1, [x,y]=at(.62+b*.14);
        const length=12+noise(i*5+b+65)*10;
        stroke(c,[[x,y],[x+side*length*.62,y-2],[x+side*length,y-9]],'#536648',.75);
        for(let leaf=0;leaf<5;leaf++){
          const f=(leaf+.8)/5.5,lx=x+side*length*f,ly=y-f*8;
          const h=2+noise(i*16+b*6+leaf+70)*8*(leaf%2?1:-1);
          c.beginPath();c.moveTo(lx,ly);
          c.quadraticCurveTo(lx+side*7,ly+h-4,lx+side*(8+noise(leaf+i*14+150)*8),ly+h-4);
          c.quadraticCurveTo(lx+side*5,ly+h+1,lx,ly);
          c.fillStyle=['#526c40','#698553','#93a56a','#39593c'][Math.floor(noise(leaf+i*17+b+91)*4)];c.fill();
        }
      }
    }
  }else if(prop==='core-torii'){
    for(const x of [-29,29]){
      poly(c,[[x-5,-1],[x-5,-55],[x+4,-55],[x+4,-4]],'#8c4336');
      stroke(c,[[x-2,-51],[x-2,-6]],'#c16f54',1.8);
      stroke(c,[[x-5,-4],[x+4,-5]],'#302d33',5);
    }
    poly(c,[[-46,-68],[-31,-61],[32,-61],[46,-67],[42,-56],[-41,-55]],'#483139');
    poly(c,[[-39,-50],[39,-50],[37,-44],[-37,-45]],'#a35440');
    poly(c,[[-5,-55],[6,-55],[6,-43],[-5,-43]],'#d6a25b');
  }else if(prop==='core-megalith'){
    poly(c,[[-20,-3],[-17,-46],[-10,-63],[9,-61],[19,-48],[17,-9],[5,5]],'#6d706b');
    poly(c,[[5,5],[17,-9],[19,-48],[9,-61],[2,-53]],'#41484a');
    stroke(c,[[-11,-47],[-7,-42],[-9,-28],[-2,-20]],'#a0b489',1.4);
  }else if(prop==='core-pyramid'){
    for(let tier=0;tier<5;tier++){
      const w=57-tier*10,y=-tier*13;
      poly(c,[[-w,y],[-w,y-8],[0,y-w*.39-8],[w,y-8],[w,y],[0,y+w*.39]],'#877755');
      poly(c,[[0,y+w*.39],[w,y],[w,y-8],[0,y+w*.39-8]],'#5a5142');
    }
    stroke(c,[[-6,3],[-6,-49],[5,-49],[5,3]],'#d3ab6b',2);
  }else if(prop==='core-pantheon-altar'){
    poly(c,[[-33,-4],[0,-19],[33,-4],[0,10]],'#817357');
    poly(c,[[-22,-13],[0,-25],[22,-13],[22,-6],[0,4],[-22,-6]],'#414457','#211f29');
    poly(c,[[-8,-16],[-6,-43],[0,-55],[6,-43],[8,-16],[0,-12]],'#736557','#211f29');
    stroke(c,[[0,-45],[0,-22]],'#e8c57c',1.75);
    stroke(c,[[-14,-36],[14,-36]],'#e8c57c',1.45);
    for(const side of [-1,1]){
      const x=side*13;
      stroke(c,[[x,-36],[x-5,-25],[x+5,-25],[x,-36]],'#c09e64',.9);
      poly(c,[[x-6,-25],[x+6,-25],[x,-21]],'#bc934c');
    }
    if(lights)additive(c,ctx=>glow(ctx,0,-31,18,'#ebbb75',.34));
  }else if(prop==='core-shrine'){
    poly(c,[[-53,-4],[-28,-19],[50,-17],[55,1],[27,12],[-49,5]],'#625d50');
    poly(c,[[-40,-60],[36,-62],[38,-21],[12,-9],[-40,-24]],'#5a4b3d');
    for(let i=0;i<5;i++)stroke(c,[[-38+i*14,-54],[-37+i*14,-20]],'#362c26',3.5);
    poly(c,[[-56,-54],[-34,-64],[-18,-84],[27,-88],[38,-66],[57,-58],[27,-47],[-41,-46]],'#293c3b');
    for(let i=0;i<8;i++)stroke(c,[[-31+i*9,-61],[-29+i*8,-51]],i%2?'#5e6253':'#384843',1);
    poly(c,[[-12,-39],[8,-40],[10,-12],[-10,-15]],'#25211e');
    if(lights)additive(c,ctx=>glow(ctx,-3,-25,13,'#8ffaad',.28));
  }else if(prop==='core-chain'){
    poly(c,[[-13,-2],[-8,-8],[8,-8],[13,-2],[2,3]],'#474250');
    stroke(c,[[0,-1],[-4,-25],[-5,-51],[-14,-75]],'#24232a',7);
    for(let i=0;i<11;i++){
      const y=-i*6.15,x=-i*.86-Math.sin(i*.4)*2;
      c.beginPath();c.ellipse(x,y-4,i%2?2:4,5,.15,0,TAU);c.strokeStyle=i%2?'#585164':'#776b85';c.lineWidth=1.3;c.stroke();
    }
  }else if(prop==='core-crystal'){
    for(let i=0;i<4;i++){
      const x=(i-1.5)*6,h=13+(seed+i*23)%17;
      poly(c,[[x-4,0],[x-5,-h*.55],[x+1,-h],[x+6,-h*.58],[x+4,-1]],i%2?'#b34a29':'#e96e39');
      stroke(c,[[x-1,-2],[x+1,-h]],'#ffaf67',1);
    }
    if(lights)additive(c,ctx=>glow(ctx,0,-15,22,'#ff6832',.28));
  }else if(prop==='core-wisp'&&lights){
    const h=-18+Math.sin(time/430+seed)*5;
    additive(c,ctx=>{
      glow(ctx,0,h,16,'#75ef9e',.63);
      glow(ctx,0,h,5,'#e6ffbb',.78);
    });
  }else if(prop==='core-lantern'){
    stroke(c,[[0,1],[0,-32],[9,-32]],'#504134',3);
    poly(c,[[5,-31],[13,-31],[15,-25],[13,-18],[5,-18],[3,-25]],'#c55f3c');
    stroke(c,[[7,-30],[7,-19],[11,-19],[11,-30]],'#ffbd70',1);
    if(lights)additive(c,ctx=>glow(ctx,9,-24,15,'#ff9956',.38));
  }else if(prop==='core-research-lab'){
    poly(c,[[-57,-5],[-3,-25],[54,-9],[18,12],[-29,9]],'#827c6e');
    poly(c,[[-45,-8],[-43,-48],[4,-31],[3,10]],'#7d8178');
    poly(c,[[3,10],[48,-9],[48,-49],[4,-31]],'#586a69');
    for(let i=0;i<5;i++){
      stroke(c,[[-44,-45+i*7],[3,-27+i*7]],i%2?'#505d57':'#a5a18e',.95);
      stroke(c,[[3,-26+i*7],[47,-44+i*7]],'#82908a',.65);
    }
    poly(c,[[-52,-45],[-6,-65],[53,-48],[1,-26]],'#344050','#232b34');
    poly(c,[[-51,-45],[-19,-72],[39,-53],[1,-27]],'#56687a');
    poly(c,[[-19,-72],[17,-68],[53,-48],[39,-53]],'#39495d');
    for(let i=1;i<6;i++)stroke(c,[[-51+i*5,-45-i*4],[1+i*6,-27-i*4]],'#768597',.7);
    poly(c,[[-21,0],[-21,-18],[-13,-27],[-5,-20],[-5,5]],'#263230');
    poly(c,[[19,-7],[19,-30],[33,-36],[33,-13]],'#263a3b','#a89370');
    stroke(c,[[20,-20],[32,-26]],'#bea872',1.3);stroke(c,[[26,-12],[26,-32]],'#d4b57f',1);
    poly(c,[[15,-67],[16,-78],[21,-84],[30,-79],[31,-69],[24,-65]],'#a49776');
    stroke(c,[[23,-65],[24,-88]],'#4b4744',1.8);
    poly(c,[[23,-94],[28,-89],[24,-82],[19,-89]],'#b3e6d7','#6492a5');
    poly(c,[[-26,-37],[5,-27],[5,-17],[-26,-26]],'#404745','#bbb082');
    c.save();c.transform(1,.32,0,1,-24,-29);c.font='700 8px "Microsoft JhengHei",sans-serif';
    c.fillStyle='#f5dbaa';c.fillText('研究所',0,0);c.restore();
  }else if(prop==='core-forge'){
    poly(c,[[-15,2],[-15,-10],[-6,-18],[9,-16],[15,-10],[15,1],[5,6],[-7,6]],'#65584e');
    poly(c,[[-14,-10],[-6,-15],[9,-14],[14,-10],[5,-5],[-5,-4]],'#4e3e35');
    poly(c,[[-9,-10],[-4,-13],[6,-12],[10,-10],[4,-7],[-4,-7]],'#d65c32');
    stroke(c,[[-7,-10],[-2,-9],[2,-11],[6,-9]],'#ffae58',1.8);
    stroke(c,[[-14,-4],[-4,1],[4,1],[14,-4]],'#837367',.8);
    if(lights)additive(c,ctx=>glow(ctx,1,-10,17,'#ff995e',.45));
  }else if(prop==='core-torch'){
    poly(c,[[-5,0],[-5,-4],[-2,-7],[2,-7],[5,-4],[5,0]],'#5a5156');
    stroke(c,[[0,-4],[0,-26]],'#3a3539',3);
    poly(c,[[-5,-28],[5,-28],[3,-23],[-3,-23]],'#6d5553');
    if(lights)additive(c,ctx=>glow(ctx,0,-30,16,'#ffae5a',.45));
  }else if(prop==='core-wreck'){
    poly(c,[[-40,-6],[-31,-18],[-17,-15],[2,-18],[24,-28],[36,-25],[31,-10],[17,2],[-20,7]],'#483930');
    poly(c,[[-35,-7],[-17,-12],[4,-12],[24,-20],[30,-19],[18,-6],[-14,1]],'#6d5744');
    for(let i=0;i<7;i++){
      const x=-25+i*8, y=-4-i;
      stroke(c,[[x,y+5],[x+5,y-5],[x-1,y-12-i%3*4]],i%2?'#8b7354':'#554235',2.4);
    }
    stroke(c,[[0,-11],[-4,-30],[-14,-50]],'#5c4d3e',4.3);
    stroke(c,[[-40,0],[-14,6],[20,0],[38,-12]],'#3f3632',1.8);
  }else if(prop==='core-boat'){ 
    poly(c,[[-28,-1],[-12,-11],[31,-7],[22,5],[-10,9]],'#674c35');
    poly(c,[[-22,-1],[-11,-8],[25,-5],[17,4],[-10,5]],'#aa815b');
    stroke(c,[[0,1],[0,-44]],'#6d5847',2);
    poly(c,[[2,-43],[20,-18],[20,-10],[2,-16]],'#e6ddd0','#b3a48a');
    poly(c,[[-2,-37],[-17,-11],[-2,-15]],'#b6b4a4','#8c8077');
    stroke(c,[[0,-43],[-13,-4]],'#9e8a67',.65);
  }
  c.restore();
  return true;
}

export function paintFieldRune(c,x,y,kind,time){
  const color=kind==='abyss'?'#cb7bff':kind==='crypt'?'#9dfaac':'#81deff';
  const radius=kind==='abyss'?81:kind==='crypt'?23:34;
  c.save();c.translate(x,y);c.scale(1,.5);
  additive(c,ctx=>{
    const drawRing=(r,width)=>{ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
    ctx.globalAlpha*=.54;
    drawRing(radius,2.3);drawRing(radius*.76,1);
    const points=Array.from({length:7},(_,i)=>{
      const a=time/2900+i*TAU/6;return [Math.cos(a)*radius*.72,Math.sin(a)*radius*.72];
    });
    stroke(ctx,points,color,1.7);
    glow(ctx,0,0,radius,color,.32);
    for(let i=0;i<13;i++){
      const a=i*TAU/13+time/2100;
      ctx.fillStyle=color;ctx.fillRect(Math.cos(a)*radius*.92-1,Math.sin(a)*radius*.92-1,2,2);
    }
  });
  c.restore();
}

export function paintResource(c,node,x,y,time){
  c.save();c.translate(x,y);
  const herb=node.item==='hemostatic_herb',fire=node.item==='fire_crystal';
  const tone=herb?'#a4d271':fire?'#ff9a56':'#d3c9a1';
  for(let i=0;i<4;i++){
    const x=(i-1.5)*5,h=8+(i*7+node.x)%9;
    const points=herb?[[x,1],[x-2,-h*.7],[x+2,-h],[x+4,-h*.5]]:
      [[x-5,1],[x-3,-h*.72],[x+2,-h],[x+6,-5],[x+3,2]];
    poly(c,points,i%2?tone:herb?'#568342':fire?'#a84b29':'#897e67');
  }
  additive(c,ctx=>glow(ctx,0,-7,13,tone,.35+.12*Math.sin(time/260)));
  c.textAlign='center';c.font='10px "Microsoft JhengHei",sans-serif';
  c.strokeStyle='#161c14';c.lineWidth=3;c.fillStyle=tone;
  c.strokeText(lootItems[node.item].name,0,14);c.fillText(lootItems[node.item].name,0,14);
  c.restore();
}

export function paintReturnLight(c,x,y,fraction,time){
  additive(c,ctx=>{
    const fade=.4+fraction*.5;
    const column=ctx.createLinearGradient(x-23,y,x+23,y);
    column.addColorStop(0,'#50b5ff00');column.addColorStop(.5,'#96e2ffbc');column.addColorStop(1,'#50b5ff00');
    ctx.fillStyle=column;ctx.globalAlpha*=fade;
    ctx.fillRect(x-23,y-148,46,145);
    glow(ctx,x,y-67,28,'#82ddff',.35);
    for(let i=0;i<9;i++){
      const offset=((time*.056+i*17)%135);
      glow(ctx,x+Math.sin(i*5.7)*18,y-offset,3,'#daeeff',.7);
    }
  });
  paintFieldRune(c,x,y,'harbor',time);
}


export function paintCoreSurface(c,x,y,terrain,time,seed){
  c.save();c.translate(x,y);
  c.beginPath();c.moveTo(-24,0);c.lineTo(0,-12);c.lineTo(24,0);c.lineTo(0,12);c.closePath();c.clip();
  additive(c,ctx=>{
    const phase=(time*.010+seed%37)%48, offset=phase-24;
    if(terrain==='lava'){
      ctx.globalAlpha=.55+.16*Math.sin(time/260+seed);
      stroke(ctx,[[offset-21,4],[offset-9,0],[offset,-2],[offset+13,-5]],'#f97830',2.1);
      glow(ctx,offset-2,-2,10,'#ff7031',.40);
    }else{
      const y=-3+Math.sin(time/720+seed)*4;
      glow(ctx,offset,y,21,'#7eac9e',.22);
      stroke(ctx,[[offset-12,y],[offset,y-1],[offset+13,y]],'#b9cfc128',.65);
    }
  });
  c.restore();
}

const propSurfaces=new Map();
export function paintCachedCoreProp(c,prop,x,y,seed,time,wind=true){
  if(!prop?.startsWith('core-'))return false;
  if(prop==='core-wisp')return true;
  const variant=prop==='core-bamboo'?seed%24:prop==='core-crystal'?seed%9:0;
  const key=prop+'/'+variant;
  if(!propSurfaces.has(key)){
    const raster=offscreenSurface(136,111);
    paintCoreProp(raster.getContext('2d'),prop,68,96,variant*5939,0,false);
    propSurfaces.set(key,raster);
  }
  const raster=propSurfaces.get(key);
  if(prop==='core-bamboo'&&wind){
    c.save();c.transform(1,0,Math.sin(time*.0016+variant*.83)*.042,1,x,y);
    c.drawImage(raster,-68,-96);c.restore();
  }else c.drawImage(raster,x-68,y-96);
  return true;
}
