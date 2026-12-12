import {paintReforgedWeapon} from './map-gait-weapons.js';
import {reforgedHeroPalette} from './map-hero-palette.js';
import {drawSprite,lowPowerEffects} from './map-vfx-drawing.js';
import {offscreenSurface} from './map-render-viewport.js';

const turn=Math.PI*2, ink='#15151b';
const anchorX=140,anchorY=147;
const cels=new Map();
const cacheLimit=192;

function shape(c,points,fill,edge=ink,width=.85){
  c.beginPath();c.moveTo(...points[0]);
  for(const point of points.slice(1))c.lineTo(...point);
  if(fill){c.closePath();c.fillStyle=fill;c.fill();}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}

function material(c,x0,y0,x1,y1,light,base,dark){
  const shine=c.createLinearGradient(x0,y0,x1,y1);
  shine.addColorStop(0,light);shine.addColorStop(.34,base);shine.addColorStop(1,dark);
  return shine;
}

function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,turn);c.fill();
}

const rigs={
  berserker:{width:24,leg:8,height:74,plated:true},
  mage:{width:14,leg:5,height:72,robe:true},
  priest:{width:15,leg:6,height:75,robe:true},
  archer:{width:15,leg:5,height:73},
  ninja:{width:14,leg:5,height:71},
  alchemist:{width:16,leg:6,height:73,robe:true},
};

export const hasReforgedHero=id=>id==='greatsword'||Object.hasOwn(rigs,id);
const directionOf=facing=>((Math.round(facing/8)%8)+8)%8;

function paintFabric(c,{id,spread,front,wind},p){
  if(id==='archer'||id==='ninja'){
    const right=id==='ninja'?5:8;
    shape(c,[[-9,-48],[right,-53],[right+wind,-32],[16+wind,-20],[2+wind,-23],[-12+wind,-16],[-11+wind,-33]],
      p.shade);
    shape(c,[[-8,-47],[2,-47],[4+wind,-26],[-10+wind,-18],[-8+wind,-35]],p.cloth,null);
    shape(c,[[-12+wind,-17],[-5+wind,-20],[3+wind,-25],[16+wind,-21]],null,p.thread,1);
    if(id==='archer')for(let n=0;n<5;n++)
      shape(c,[[-11+wind+4*n,-18-n*.65],[-12+wind+4*n,-15-n*.65]],null,'#dec07c',.8);
  }
  if(id==='archer'||id==='alchemist'){
    const side=front?1:-1, x=side*(8+spread*.25);
    if(id==='archer'){
      shape(c,[[x-4,-54],[x+3,-56],[x+13*side,-29],[x+6*side,-28]],'#60442e','#231e21');
      shape(c,[[x-3,-55],[x+4,-57],[x+6,-53],[x-1,-50]],'#bd9a5d');
      for(let n=0;n<3;n++){
        const top=x+side*(n*2-4), y=-62+n*2;
        shape(c,[[top,y],[x+side*5,-45]],null,'#ead7a6',.8);
        shape(c,[[top-2,y+2],[top,y-1],[top+1,y+4]],'#86a88a',null);
      }
    }else{
      shape(c,[[x-6,-51],[x+4,-53],[x+9,-47],[x+8,-30],[x+3,-27],[x-7,-31]],'#725133','#c3935b',1);
      for(let k=0;k<3;k++)shape(c,[[x-6,-46+k*5],[x+7,-44+k*5]],null,'#d6a560',.9);
      shape(c,[[x-6,-45],[x-10,-47],[x-10,-58],[x-7,-61],[x-2,-61]],null,'#c69157',1.5);
      dot(c,x+4,-48,2,'#b6edbe');
    }
  }
}

const berserkerSkin=['#d9a78b','#a86e55','#563d39'];
const bloodInk='#ad3936';

export function berserkerStep(direction,phase,side){
  const yaw=direction*Math.PI/4, stride=Math.sin(phase)*side;
  const lift=Math.max(0,Math.cos(phase)*side);
  return {dx:Math.cos(yaw)*stride*9,dy:Math.sin(yaw)*stride*5-lift*5.8};
}

function paintBerserkerLegs(c,pose,p){
  const width=pose.spread;
  for(const side of [-1,1].sort((a,b)=>pose.side*(a-b))){
    const foot=side*width*.47, {dx,dy}=pose.action==='walk'?berserkerStep(pose.direction,pose.stepCycle,side):{dx:0,dy:0};
    const toe=pose.side*5, depth=side*pose.side*2, x=foot+dx, y=dy+depth;
    shape(c,[[foot-7,-33],[foot+7,-33],[x+6,-13+y],[x-5,-12+y]],p.shade);
    shape(c,[[foot-6,-29],[foot+1,-27],[x+3,-15+y],[x-5,-13+y]],p.dark,null);
    shape(c,[[x-5,-17+y],[x+5,-17+y],[x+5,-7+y],[x-4,-6+y]],p.metal,p.trim,.75);
    shape(c,[[x-5,-10+y],[x+4,-10+y],[x+7+toe,-4+y],[x+7+toe,y],[x-5,y]],p.dark);
    shape(c,[[x-4,-4+y],[x+6+toe,-4+y],[x+7+toe,-1+y],[x-4,-1+y]],p.metal,p.edge,.7);
  }
  for(const index of [-2,-1,0,1,2]){
    const x=index*width*.23, bend=pose.wind*.23+pose.step*.20, hem=-16+Math.abs(index)*1.8;
    shape(c,[[x-3,-35],[x+4,-35],[x+5+bend,hem-3],[x+bend,hem],[x-4+bend,hem-2]],p.dark,'#211718',1.1);
    shape(c,[[x-2.5,-31],[x+3,-30],[x+3+bend,hem-3],[x+bend,hem-2],[x-3+bend,hem-4]],p.metal,'#bd9562',.72);
    dot(c,x,-29,1,'#edc27b');
  }
}

function paintBerserkerArm(c,pose,p,isNear){
  const active=pose.action==='attack'||pose.action==='skill', sign=isNear?pose.near:-pose.near;
  const left=sign===(pose.front?1:pose.back?-1:pose.side>0?-1:1);
  const primary=pose.beat==='axeCross'||(pose.beat==='axeLeft'?left:!left);
  const swing=active?Math.min(1,pose.phase):0;
  const snap=primary?swing:swing*.38;
  const armX=sign*(pose.spread-2), armY=-53;
  const forward=Math.abs(pose.side)>.4?Math.sign(pose.side):sign;
  const follow=active?10*Math.sin(snap*Math.PI*.86):0;
  const handX=armX+sign*(active?2:4)+forward*follow, handY=-32+(active?(snap<.47?-38*snap:-18+23*snap):sign*pose.step*.50);
  const skin=material(c,armX-8,armY,handX+6,handY,...berserkerSkin);
  shape(c,[[armX-6,armY],[armX+6,armY-1],[armX+8,-43],[handX+5,handY],[handX-4,handY+3],[armX-6,-40]],skin);
  shape(c,[[armX+2,-49],[armX+5,-44],[handX+2,handY-5]],null,'#663e38',1.5);
  if(left){
    shape(c,[[armX-12,-54],[armX-7,-61],[armX+7,-61],[armX+12,-54],[armX+9,-45],[armX+4,-48],[armX,-44],[armX-3,-48],[armX-9,-45]],
      material(c,armX-10,-59,armX+4,-45,'#f0e1c4','#a49784','#584b46'),'#534840',.9);
    for(let i=-8;i<=8;i+=3)shape(c,[[armX+i,-57],[armX+i+1,-52],[armX+i-1,-48]],null,i%2?'#ede1ca':'#756254',.85);
    shape(c,[[armX-10,-53],[armX-5,-59],[armX+5,-58],[armX+12,-52],[armX+8,-48],[armX-9,-48]],
      material(c,armX-7,-58,armX+9,-49,'#7a7980',p.metal,'#1e1b23'),'#deb173',1.25);
    for(const at of [-6,0,6])dot(c,armX+at,-51.5,1.10,'#e8c184');
  }else{
    shape(c,[[armX-3,-52],[armX+2,-47],[armX-1,-45],[armX+4,-41]],null,bloodInk,2.2);
    shape(c,[[armX+4,-51],[armX+6,-47]],null,'#ec654e',1.3);
  }
  shape(c,[[handX-5,handY-9],[handX+3,handY-10],[handX+5,handY-2],[handX-4,handY+2]],p.dark,p.trim,.7);
  for(let i=0;i<4;i++){
    c.beginPath();c.ellipse(handX-.15*i,handY-9+i*2.4,4.9,1.5,-.19+i%2*.30,0,turn);
    c.strokeStyle=i%2?'#8a4b37':'#cb8053';c.lineWidth=1;c.stroke();
    if(i%2)dot(c,handX+3,handY-9+i*2.4,.65,'#ffab67');
  }
  const cold=left, tuning=cold?p.frostAxeFinish:p.emberAxeFinish;
  const angle=active?-2.45+snap*2.72:-1.17+sign*pose.step*.046;
  const handAngle=forward>0?angle:Math.PI-angle;
  paintReforgedWeapon(c,'berserker',handX,handY,handAngle,{...p,axeFinish:tuning},{short:cold});
  shape(c,[[handX-3,handY-1],[handX+1,handY-2],[handX+3,handY+1],[handX+2,handY+3],[handX-2,handY+2]],'#986451','#553632',.65);
}

function paintBerserkerTorso(c,pose,p){
  const w=pose.spread, middle=pose.side*3;
  const skin=material(c,-w,-52,w,-32,...berserkerSkin);
  shape(c,[[-w,-54],[-w*.58,-61],[w*.56,-60],[w,-53],[w*.62,-31],[middle,-28],[-w*.59,-32]],skin);
  shape(c,[[-w*.87,-53],[-w*.57,-57],[middle,-56],[middle,-51],[-w*.56,-48]],'#bc866b',null);
  shape(c,[[middle+3,-56],[w*.71,-54],[w*.72,-50],[middle+3,-49]],'#c99275',null);
  shape(c,[[middle,-51],[middle+1,-36],[middle,-32]],null,'#72443d',1.15);
  shape(c,[[-w*.6,-48],[middle-3,-47]],null,'#6b443e',.85);
  shape(c,[[middle+4,-47],[w*.66,-48]],null,'#6b443e',.85);
  const bare=pose.back?1:-1;
  for(let i=0;i<3;i++){
    const point=bare*(w*(.56-i*.12));
    shape(c,[[point,-55+i*3],[point+bare*4,-52+i*3],[point+bare*1,-49+i*4]],null,i===1?'#eb624d':bloodInk,1.7);
  }
  const strap=pose.back?-1:1;
  shape(c,[[strap*w*.81,-57],[strap*w*.45,-60],[-strap*w*.47,-35],[-strap*w*.71,-34]],
    '#372b28','#865d3b',1.1);
  for(const at of [.25,.5,.75])dot(c,strap*w*(.59-1.13*at),-57+at*23,.86,'#dab477');
  shape(c,[[-w*.64,-36],[w*.65,-36],[w*.61,-29],[-w*.63,-29]],p.dark,'#b88850',1.05);
  shape(c,[[middle-5,-37],[middle,-39],[middle+6,-36],[middle+5,-30],[middle,-28],[middle-5,-31]],p.metal,p.trim,.8);
  shape(c,[[middle-2,-34],[middle+1,-35],[middle+3,-32],[middle,-30]],null,'#ff9d63',.9);
}

function paintLegs(c,pose,p){
  if(pose.id==='berserker')return paintBerserkerLegs(c,pose,p);
  const {id,rig,spread,step,front,back,wind}=pose;
  const feet=[-spread*.51,spread*.51];
  for(const [index,foot] of feet.entries()){
    const stride=(index?-1:1)*step;
    const legFill=material(c,foot-4,-18,foot+5,-14,p.shade,p.dark,'#181820');
    shape(c,[[foot-rig.leg,-28],[foot+rig.leg,-27],[foot+rig.leg*.85+stride,-8],[foot-3+stride,-6]],legFill);
    shape(c,[[foot-rig.leg,-26],[foot+1,-23],[foot+2+stride,-9],[foot-3+stride,-10]],p.shade,null);
    const toe=pose.side*4.5;
    shape(c,[[foot-4+stride,-9],[foot+4+stride,-9],[foot+4+stride+toe,-3],[foot+3+stride+toe,0],[foot-4+stride,0]],p.metal);
    shape(c,[[foot-3+stride,-3],[foot+3+stride+toe,-3]],null,p.edge,.75);
    shape(c,[[foot-3+stride,-6],[foot+2+stride,-6],[foot+3+stride+toe,-4]],null,p.trim,.55);
    if(rig.plated)shape(c,[[foot-4+stride*.55,-17],[foot+4+stride*.67,-16],[foot+2+stride*.8,-8],[foot-3+stride*.8,-9]],p.metal,p.edge,.55);
  }
  if(rig.robe){
    const hem=-7, panel=spread+3;
    const sheen=material(c,-panel,-18,panel,-14,p.thread,p.cloth,p.shade);
    shape(c,[[-spread*.64,-33],[spread*.62,-33],[panel+wind*.42,hem-2],[panel*.29+wind*.42,hem+1],
      [wind*.42,hem-3],[-panel*.46+wind*.42,hem],[-panel+wind*.42,hem-3]],sheen);
    shape(c,[[front?-3:-5,-32],[5,-31],[panel*.27+wind*.38,hem-1],[wind*.42,hem-3],[-panel*.46+wind*.42,hem-1]],
      back?p.shade:p.thread,null);
    for(const fold of [-.74,.56,.84]){
      const x=panel*fold+wind*.43;
      shape(c,[[spread*fold*.67,-29],[x,hem-2],[x+2,hem-3]],p.shade,null);
      shape(c,[[spread*fold*.64+1,-30],[x+1.9,hem-3]],null,p.thread,.55);
    }
    shape(c,[[-panel+wind*.42,hem-4],[-panel*.46+wind*.42,hem-1],[wind*.43,hem-4],
      [panel*.29+wind*.42,hem],[panel+wind*.42,hem-3]],null,p.trim,1);
    if(id==='alchemist')shape(c,[[1,-32],[1+wind*.43,hem+1],[6+wind*.42,hem-2]],p.dark,null);
  }
}

function paintArm(c,pose,p,isNear){
  if(pose.id==='berserker')return paintBerserkerArm(c,pose,p,isNear);
  const {id,spread,side,action,phase}=pose;
  const attack=action==='attack'||action==='skill';
  const sign=isNear?pose.near:-pose.near;
  const root=sign*(spread-1);
  const handX=attack?root+side*(isNear?12+phase*9:7):root+sign*1.3;
  const armFill=material(c,root-5,-54,root+5,-38,pose.rig.plated?p.edge:p.thread,pose.rig.plated?p.metal:p.cloth,p.dark);
  const handY=attack?-42-(isNear?7:3)*phase:-31+sign*pose.step*.38;
  shape(c,[[root-4,-53],[root+4,-54],[root+5,-42],[handX+4,handY],[handX,handY+3],[handX-4,handY],[root-4,-41]],
    armFill);
  shape(c,[[root-4,-50],[root-3,-42],[handX-2,handY]],null,p.thread,1.2);
  shape(c,[[handX-4,handY-5],[handX+4,handY-6],[handX+4,handY-2],[handX-3,handY]],p.metal,p.trim,.55);
  if(pose.rig.plated){
    shape(c,[[root-7,-55],[root,-59],[root+8,-54],[root+7,-47],[root+1,-44],[root-6,-46]],armFill);
    shape(c,[[root-6,-53],[root,-57],[root+7,-53]],null,p.edge,1.05);
    shape(c,[[root-7,-49],[root,-47],[root+7,-50],[root+7,-47],[root+1,-44],[root-6,-46]],p.dark,p.trim,.6);
  }
  const twin=id==='ninja';
  if(isNear||twin){
    let angle=-.80+(attack?phase*1.35-.5:0);
    if(id==='ninja')angle=(isNear?-.65:-1.4)+(attack?phase*.9:0);
    if(id==='mage'||id==='priest')angle=attack?.51*side:(pose.step*.013);
    else if(sign<0&&twin||!twin&&side<0)angle=Math.PI-angle;
    paintReforgedWeapon(c,id,handX,handY,angle,p,{attack,phase,short:!isNear});
  }
  shape(c,[[handX-2.5,handY-2],[handX+2,handY-2],[handX+3,handY+1],[handX+.5,handY+3],[handX-2.5,handY+2]],p.dark,p.edge,.56);
}

function paintTorso(c,pose,p){
  if(pose.id==='berserker')return paintBerserkerTorso(c,pose,p);
  const {id,rig,spread,front,back,side}=pose;
  const sheen=material(c,-spread,-59,spread*.65,-36,rig.plated?p.edge:p.thread,rig.plated?p.metal:p.cloth,p.shade);
  shape(c,[[-spread,-53],[-spread*.56,-59],[spread*.55,-59],[spread,-52],[spread*.59,-33],
    [spread*.42,-28],[-spread*.51,-28],[-spread*.62,-36]],sheen);
  shape(c,[[-spread*.94,-52],[-spread*.56,-57],[spread*.5,-57],[spread*.37,-51],[-spread*.61,-45]],rig.plated?p.edge:p.thread,null);
  shape(c,[[spread*.88,-51],[spread*.61,-39],[spread*.43,-28],[spread*.13,-30],[spread*.39,-43]],p.shade,null);
  if(rig.plated){
    for(let row=0;row<3;row++){
      const y=-48+row*5, w=spread*(.76-row*.08);
      shape(c,[[-w,y],[0,y+3],[w,y],[w*.9,y+4],[0,y+6],[-w*.9,y+4]],row%2?p.metal:p.dark,p.edge,.58);
    }
    shape(c,[[0,-53],[5,-49],[0,-43],[-5,-49]],p.shade,p.trim,.85);
    if(!back)shape(c,[[0,-51],[0,-45],[-3,-49]],p.glow,null);
    for(const x of [-1,1])for(let i=0;i<3;i++)dot(c,x*spread*(.50-i*.045),-46+i*5,.73,p.trim);
  }else if(id==='priest'){
    for(const x of [-5.5,5.5]){
      shape(c,[[x*.65,-58],[x+2,-54],[x+2,-29],[x-2,-26],[x-2,-53]],'#eee2bf','#ad7949',.7);
      shape(c,[[x-1.5,-42],[x+1.5,-42],[x,-42],[x,-44],[x,-39]],null,'#ae7849',.75);
    }
  }else if(id==='mage'){
    shape(c,[[-spread*.64,-54],[0,-48],[spread*.65,-54]],null,p.trim,1);
    for(const [x,y] of [[-spread*.52,-47],[-3,-44],[4,-42],[2,-36],[spread*.5,-46]]){
      shape(c,[[x-1.9,y],[x+1.9,y],[x,y],[x,y-1.9],[x,y+1.9]],null,p.glow,.65);
    }
    shape(c,[[-spread*.52,-47],[-3,-44],[4,-42],[2,-36]],null,'#728eae',.6);
  }else if(id==='archer'||id==='alchemist'){
    shape(c,[[-spread*.64,-56],[-spread*.38,-57],[spread*.52,-38],[spread*.37,-34]],'#98724d','#c5a06c',.55);
    for(let i=-1;i<=1;i++)dot(c,i*3+side*3,-43+i*3,.7,p.trim);
  }else if(id==='ninja'){
    for(let n=0;n<3;n++)shape(c,[[-spread*.65,-53+n*5],[spread*.60,-42+n*3]],null,p.edge,.64);
    shape(c,[[-7,-58],[8,-59],[8,-54],[-6,-53]],'#544066','#8d698e',.72);
  }
  shape(c,[[-spread*.66,-34],[spread*.65,-34],[spread*.61,-30],[-spread*.63,-30]],p.dark,p.trim,.54);
  if(!back)shape(c,[[-2,-35],[3,-35],[3,-30],[-2,-30]],p.metal,p.trim,.7);
  if(id==='alchemist')for(const [i,color] of ['#ef655f','#75badf','#80e8a0'].entries()){
    const x=(i-1)*5+side*(front?2:5),y=-31+(i%2)*2;
    shape(c,[[x-1,y-3],[x+1,y-3],[x+1,y],[x+2.5,y+2],[x+2,y+5],[x-2,y+5],[x-2.5,y+2],[x-1,y]],color,'#3e2824',.65);
    shape(c,[[x-1,y+1],[x-1,y+3]],null,'#e7fbdb',.65);
  }
}

function paintHead(c,pose,p){
  const {id,rig,front,back,side}=pose, top=-rig.height, cheek=side*2;
  const skin=material(c,-7,top+5,8,top+15,'#e5bb9d','#b78873','#735450');
  shape(c,[[-8,top+5],[-4,top],[4,top],[8,top+5],[7,top+12],[3+cheek,top+17],
    [-3+cheek,top+17],[-7,top+12]],back?p.dark:skin);
  shape(c,[[-7,top+7],[-7,top+3],[-3,top-1],[4,top],[8,top+3],[8,top+7],[3,top+5],
    [0,top+7],[-4,top+6],[-6,top+10]],p.dark);
  if(!back){
    shape(c,[[cheek-4,top+9],[cheek-1,top+9],[cheek+1,top+11],[cheek+3,top+9],[cheek+5,top+8]],null,'#33272b',1.1);
    if(front)dot(c,cheek-2.3,top+9.7,.68,'#e5dac7');
    dot(c,cheek+3.2,top+9.4,.68,'#e5dac7');
    shape(c,[[cheek+1,top+14],[cheek+4,top+13.3]],null,'#785449',.7);
  }
  if(id==='berserker'){
    shape(c,[[-8,top+8],[-8,top+2],[-4,top-1],[4,top-2],[8,top+1],[9,top+6],[5,top+5],
      [-3,top+4],[-7,top+6]],'#282326','#595353',.7);
    for(const x of [-5,-2,1,4])shape(c,[[x,top+1],[x+2,top+.6]],null,'#72615d',.58);
    if(!back){
      shape(c,[[cheek-5,top+11],[cheek-2,top+13],[cheek+3,top+11],[cheek+6,top+11],
        [cheek+6,top+16],[cheek+3,top+19],[cheek-2,top+20],[cheek-6,top+16]],'#382a2a','#231d23',.9);
      shape(c,[[cheek,top+14],[cheek+3,top+14],[cheek+1,top+18]],null,'#78554b',.7);
      const eye=cheek+2.75;
      shape(c,[[eye-1,top+3],[eye+.8,top+5.5],[eye-.6,top+8],[eye+1.2,top+10.6],[eye,top+12]],null,'#b83233',1.45);
      dot(c,eye,top+9.25,.82,'#ffad6f');
      if(front)dot(c,cheek-3,top+9.4,.65,'#f6be83');
    }
  }
  if(id==='mage'||id==='priest'){
    const sacred=id==='priest';
    shape(c,[[-9,top+9],[-7,top+2],[-4,top-4],[side*2,top-10],[6,top-5],[9,top+9],[5,top+8],
      [2,top+4],[-3,top+4],[-6,top+8]],sacred?'#eee4ca':p.cloth,p.trim,.9);
    if(!sacred)shape(c,[[-11,top+7],[side,top+5],[10,top+6],[12,top+8],[-10,top+9]],p.metal,p.trim,.72);
    if(!back)shape(c,[[side,top-4],[side+2,top-1],[side,top+2],[side-2,top-1]],p.glow,p.edge,.45);
  }
  if(id==='archer'){
    shape(c,[[-8,top+11],[-10,top+4],[-5,top-3],[3,top-5],[8,top],[10,top+5],[2,top+3],[-4,top+7],[-6,top+12]],p.cloth,p.thread,.8);
  }
  if(id==='ninja'){
    shape(c,[[-8,top+7],[-8,top+2],[-4,top-2],[5,top-2],[8,top+3],[8,top+7]],p.dark,p.edge,.65);
    shape(c,[[-7,top+11],[side*2,top+11],[7,top+10],[4,top+17],[-5,top+16]],p.shade,p.edge,.55);
    if(!back)shape(c,[[cheek-3,top+5],[cheek+4,top+5],[cheek+3,top+7],[cheek-2,top+7]],p.metal,p.edge,.6);
    shape(c,[[-6,top+16],[-9+pose.wind*.6,top+18],[-15+pose.wind,top+21],[-4,top+20],[4,top+17]],p.cloth,p.thread,.6);
  }
  if(id==='alchemist'){
    shape(c,[[-8,top+5],[-3,top+3],[6,top+4],[8,top+6]],null,'#d3a35d',1.6);
    if(!back)for(const x of [cheek-3,cheek+2.5]){
      dot(c,x,top+5,2.4,'#d5a24c');dot(c,x,top+5,1.45,'#506e72');dot(c,x-.5,top+4.5,.63,'#c2e7ce');
    }
  }
}

function frameOf(action,frame){
  if(action==='walk')return Math.round(frame)%6;
  if(action==='idle')return Math.round(frame)%2;
  return Math.max(0,Math.min(7,Math.round(frame)));
}

function celFor(id,facing,action,frame,appearance,rage,bladeBeat,castClip){
  const direction=directionOf(facing), rig=rigs[id], material=reforgedHeroPalette(id,appearance,rage);
  const phaseIndex=frameOf(action,frame);
  const bear=id==='berserker';
  const beat=bear?bladeBeat??(['leap','chop','sweep'].includes(castClip)?'axeCross':'axeRight'):null;
  const main=appearance?.main,offhand=appearance?.offhand;
  const key=[id,direction,action,phaseIndex,beat,...Object.values(material),bear?main?.metal:null,bear?offhand?.metal:null].join('|');
  if(bear){
    if(main)material.emberAxeFinish={metal:main.metal,trim:main.trim};
    if(offhand)material.frostAxeFinish={metal:offhand.metal,trim:offhand.trim};
  }
  const cached=cels.get(key);
  if(cached)return cached;
  const canvas=offscreenSurface(280,160);
  const c=canvas.getContext('2d');
  const yaw=direction*Math.PI/4, lateral=Math.cos(yaw), forward=Math.sin(yaw);
  const pose={id,rig,action,direction,beat,stepCycle:phaseIndex*turn/6,phase:phaseIndex/(bear?7:action==='attack'?4:5),side:lateral,front:forward>.27,back:forward<-.27,
    near:lateral<0?-1:1,spread:rig.width*(.62+.38*Math.abs(forward)),
    step:action==='walk'?Math.sin(phaseIndex*turn/6)*6:0,
    wind:action==='walk'?Math.cos(phaseIndex*turn/6)*5+lateral*4:lateral*4+phaseIndex*.4};
  c.translate(anchorX,anchorY);
  paintFabric(c,pose,material);
  paintLegs(c,pose,material);
  if(action==='attack'||action==='skill')c.transform(1,0,-lateral*(.04+pose.phase*.06),1,-lateral*1.6,0);
  paintArm(c,pose,material,false);
  paintTorso(c,pose,material);
  paintHead(c,pose,material);
  paintArm(c,pose,material,true);
  if(cels.size>=cacheLimit)cels.delete(cels.keys().next().value);
  cels.set(key,canvas);
  return canvas;
}

function ornament(c,id,time,action,facing){
  const side=Math.cos(directionOf(facing)*Math.PI/4);
  if(id==='mage'){
    c.save();c.translate(-side*6,-56);c.scale(.80,1);
    c.strokeStyle='#8ad3f1';c.globalAlpha*=.52;
    c.lineWidth=.8;c.beginPath();c.ellipse(0,0,29,31,0,0,turn);c.stroke();
    c.rotate(time/3800);c.setLineDash([3,7]);c.beginPath();c.arc(0,0,25,0,turn);c.stroke();
    for(let i=0;i<3;i++)dot(c,Math.cos(i*turn/3)*29,Math.sin(i*turn/3)*29,1.5,'#b9eafa');
    c.restore();
  }
  if(id==='priest'&&action==='walk')for(let i=0;i<3;i++){
    const drift=(time/900+i/3)%1;
    c.save();c.globalAlpha*=.75*(1-drift);
    dot(c,-side*(11+drift*16)+i*5,-29+drift*25,1.2,'#fff0b5');c.restore();
  }
  if(id==='berserker'){
    const drift=time/650%1;
    c.globalAlpha*=.8*(1-drift);
    dot(c,side*33+drift*6,-62-drift*8,1.3,'#ffe7a7');
  }
}

export function paintReforgedHero(c,id,{facing,action,frame,size,time,reduced,appearance,rage,flash,effects,bladeBeat,castClip,releasePose}){
  const cel=celFor(id,facing,action,id==='berserker'?(releasePose??frame):frame,appearance,rage,bladeBeat,castClip);
  const animated=effects&&!reduced&&!lowPowerEffects(c);
  c.save();c.scale(size,size);
  if(animated&&id==='ninja'&&action==='walk'){
    const heading=directionOf(facing)*Math.PI/4;
    const dx=Math.cos(heading),dy=Math.sin(heading);
    for(let i=2;i>0;i--){
      c.save();c.globalAlpha*=.14/i;
      drawSprite(c,cel,true,0,0,cel.width,cel.height,-anchorX-dx*i*8,-anchorY-dy*i*5,cel.width,cel.height,'#78549f');
      c.restore();
    }
  }
  if(animated&&id==='mage'){c.save();ornament(c,id,time,action,facing);c.restore();}
  drawSprite(c,cel,flash,0,0,cel.width,cel.height,-anchorX,-anchorY,cel.width,cel.height);
  if(animated&&id!=='mage'){c.save();ornament(c,id,time,action,facing);c.restore();}
  c.restore();
}

export function paintReforgedPortrait(c,id,x,y,size){
  const cel=celFor(id,8,'idle',0);
  c.drawImage(cel,anchorX-24,anchorY-93,48,48,x,y,size,size);
}

export function paintAncientMantle(c,facing,size,time,reduced){
  const yaw=directionOf(facing)*Math.PI/4;
  const wind=(reduced?0:Math.sin(time/480)*2)+Math.cos(yaw)*7;
  c.save();c.scale(size,size);
  c.lineJoin='round';
  shape(c,[[-13,-52],[10,-54],[14+wind,-34],[25+wind,-19],[13+wind,-13],[-2+wind,-18],[-17+wind,-14],[-12+wind,-30]],
    '#735536','#f0c070',1.6);
  shape(c,[[3,-52],[10,-53],[14+wind,-34],[25+wind,-19],[13+wind,-13],[11+wind,-25]],'#a07848',null);
  shape(c,[[-16+wind,-17],[-2+wind,-21],[13+wind,-16],[23+wind,-20]],null,'#ffe6a2',.9);
  for(const x of [-13,-8,-3,2,7,12,17])dot(c,x+wind,-21+Math.cos(x)*1.3,.8,'#ffe8a3');
  c.restore();
}
