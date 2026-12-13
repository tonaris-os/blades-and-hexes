import { knightDeadline } from './map-rage-awakening.js';
import { crescentRibbon } from './map-vfx-drawing.js';

const tau=Math.PI*2;
const unit=n=>Math.min(1,Math.max(0,n));
const wallBlue='#93d8ff', wallSilver='#effbff', fangRed='#ff3e4f';

function drawPath(c,points,fill,stroke,width=1){
  c.beginPath();
  for(let i=0;i<points.length;i++)c[i?'lineTo':'moveTo'](...points[i]);
  if(fill){c.closePath();c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}

function hex(c,x,y,r,fill,stroke,width=1){
  const corners=Array.from({length:7},(_,i)=>{
    const a=i*tau/6;
    return [x+Math.sin(a)*r,y-Math.cos(a)*r];
  });
  drawPath(c,corners,fill,stroke,width);
}

function screenHeading(project,at,direction){
  const [x,y]=project(at.x,at.y),[tx,ty]=project(at.x+direction.x,at.y+direction.y);
  return Math.atan2(ty-y,tx-x);
}

function wall(c,x,y,heading,phase,reduced){
  c.save();
  c.translate(x+Math.cos(heading)*15,y-27+Math.sin(heading)*15);
  c.transform(1,-Math.cos(heading)*.16,0,1,0,0);
  const size=.9+phase*.12;
  c.scale(size,size);
  const rim=[[-36,-20],[-20,-34],[16,-36],[37,-19],[35,13],[18,30],[0,36],[-19,28],[-36,11],[-36,-20]];
  drawPath(c,rim,'#2265847c','#607f9f',4);
  c.save();
  c.beginPath();
  for(const [i,p] of rim.entries())c[i?'lineTo':'moveTo'](...p);
  c.closePath();c.clip();
  const lattice=reduced?1:2;
  for(let row=-lattice;row<=lattice;row++){
    for(let col=-1;col<=1;col++)hex(c,col*18+(row%2)*9,row*16,10,null,'#9de1ff8c',.85);
  }
  c.restore();
  drawPath(c,rim,null,wallBlue,2);
  drawPath(c,[rim[0],rim[1],rim[2],rim[3]],null,wallSilver,1.45);
  hex(c,0,0,13,null,wallSilver,1.6);
  drawPath(c,[[-5,2],[0,-6],[5,2],[0,7],[-5,2]],'#d6faffb5',wallSilver,1);
  c.restore();
}

function fang(c,x,y,angle,t,reduced){
  c.save();c.translate(x,y);c.rotate(angle);
  const stretch=.78+.30*t;
  c.scale(stretch,stretch);
  const edge=[[-34,-44],[-4,-38],[18,-27],[32,-12],[37,0],[32,12],[18,27],[-4,38],[-34,44]];
  const teeth=[[-14,31],[-4,25],[6,31],[5,17],[13,12],[20,16],[16,4],[18,-3],[22,-13],
    [11,-11],[7,-19],[6,-30],[-5,-24],[-14,-32],[-34,-44]];
  drawPath(c,[...edge,...teeth],'#220b19',fangRed,2.6);
  drawPath(c,edge,null,'#ff7480',2.2);
  drawPath(c,[[-19,-37],[6,-28],[25,-12],[29,0],[25,12],[6,28],[-19,37]],null,'#fff0ef',1.35);
  if(!reduced)for(let i=0;i<6;i++){
    const side=i%2?1:-1, dy=side*(12+i*4), dx=-13-i*5-t*18;
    drawPath(c,[[dx,dy],[dx-8-t*10,dy+side*2]],null,i%2?fangRed:'#d8768d',1.1);
  }
  c.restore();
}

export function paintKnightCast(c,e,profile,line,project,now,reduced){
  if(line.elapsed<0)return;
  const {flavor}=profile;
  const [ox,oy]=project(e.origin.x,e.origin.y);
  const heading=screenHeading(project,e.origin,e.direction??{x:1,y:0});
  if(flavor==='fang'){
    const t=unit(line.elapsed/Math.max(205,e.flight??0));
    const fade=1-unit((line.elapsed-Math.max(205,e.flight??0))/210);
    const p={x:e.origin.x+(e.target.x-e.origin.x)*t,y:e.origin.y+(e.target.y-e.origin.y)*t};
    const [x,y]=project(p.x,p.y);
    c.save();c.globalAlpha*=fade;
    fang(c,x,y-21,heading,t,reduced);
    c.restore();
  }else if(flavor==='shadowBind'){
    const t=unit(line.elapsed/670);
    c.save();c.globalAlpha*=1-t;
    for(const point of (e.points??[]).slice(0,reduced?5:10)){
      const [x,y]=project(point.x,point.y);
      const points=[[ox,oy],[ox+(x-ox)*.30,oy+(y-oy)*.30-5],[ox+(x-ox)*.64,oy+(y-oy)*.64+4],[x,y]];
      drawPath(c,points,null,'#1c102b',9);
      drawPath(c,points,null,'#a56bce',1.75);
      const links=reduced?4:Math.min(10,Math.ceil(Math.hypot(x-ox,y-oy)/13));
      for(let i=1;i<=links;i++){
        const u=i/(links+1), kx=ox+(x-ox)*u, ky=oy+(y-oy)*u-8*Math.sin(u*Math.PI);
        c.beginPath();c.ellipse(kx,ky,5.8,2.45,heading+(i%2?.4:-.4),0,tau);
        c.lineWidth=1.2;c.strokeStyle='#ffe3a1';c.stroke();
      }
    }
    c.restore();
  }else if(flavor==='silverThrow'){
    const hit=e.points?.length?e.points:[e.target??e.origin];
    const travel=Math.max(120,e.flight??0), returning=220+(hit.length-1)*60;
    const route=[e.origin,...hit,e.origin];
    const cursor=line.elapsed<travel?unit(line.elapsed/travel):1+unit((line.elapsed-travel)/returning)*hit.length;
    const segment=Math.min(route.length-2,Math.floor(cursor));
    const [a,b]=route.slice(segment,segment+2).map(p=>project(p.x,p.y));
    const t=cursor-segment,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t-23;
    const trail=[[x-(b[0]-a[0])*.24,y-(b[1]-a[1])*.24],[x,y]];
    c.save();c.globalAlpha*=1-unit((line.elapsed-travel-returning)/80);
    drawPath(c,trail,null,'#427faec8',6);drawPath(c,trail,null,wallBlue,1.7);
    c.translate(x,y);c.rotate(line.elapsed/49);
    const rim=[[-10,-10],[10,-10],[13,-5],[11,9],[0,16],[-11,9],[-13,-5],[-10,-10]];
    drawPath(c,rim,'#152535',wallSilver,1.7);hex(c,0,0,6,null,wallBlue,1.2);
    c.restore();
  }else if(flavor==='ironRush'){
    const t=unit(line.elapsed/430);
    c.save();c.globalAlpha*=1-t;
    wall(c,ox+Math.cos(heading)*t*34,oy+Math.sin(heading)*t*34,heading,t,true);
    c.restore();
  }else if(flavor==='silverCross'||flavor==='silverStorm'){
    const pulses=e.pulses?.length?e.pulses:[{at:now-line.elapsed,index:0,targets:[]}];
    for(const pulse of pulses.slice(reduced?-1:-3)){
      const t=unit((now-pulse.at)/300);
      if(now<pulse.at||t>=1)continue;
      const storm=flavor==='silverStorm', at=storm?e.origin:pulse.targets[0]??e.target??e.origin;
      const [x,y]=project(at.x,at.y);
      c.save();c.translate(x,y-13);c.rotate(storm?heading+pulse.index*.9:heading+(pulse.index?.63:-.57));
      c.scale(1,storm?.46:.76);c.globalAlpha*=1-t;
      for(let i=0;i<(reduced?1:2);i++){
        const radius=(storm?34:24)+t*28+i*6;
        c.beginPath();c.arc(0,0,radius,-1.4,storm?4.1:1.4);
        c.strokeStyle=i?wallSilver:pulse.index%2?'#f98b98':wallBlue;c.lineWidth=i?1.3:4.5;c.stroke();
      }
      c.restore();
    }
  }else if(flavor==='shieldQuake'){
    const at=e.shieldImpact??e.origin,[x,y]=project(at.x,at.y),t=unit(line.elapsed/530);
    c.save();c.globalAlpha*=1-t;
    c.translate(x,y);c.scale(1,.50);
    hex(c,0,0,23+42*t,null,wallBlue,2.6);
    for(let i=0;i<4;i++){
      const a=heading+i*tau/4, r=22+48*t;
      c.save();c.rotate(a);
      drawPath(c,[[5,0],[r*.36,-2],[r*.56,4],[r,0]],null,'#102c43',5);
      drawPath(c,[[5,0],[r*.36,-2],[r*.56,4],[r,0]],null,wallSilver,1.4);
      c.restore();
    }
    if(e.guardianSpent)fang(c,0,-19,heading-.3,t,true);
    c.restore();
  }
}

export function paintKnightFieldEffects(c,state,effects,subjects,project,hero,facing,now,reduced,fangActive=false){
  const [hx,hy]=project(hero.x,hero.y);
  const heading=(facing??8)*tau/64;
  const field=state.find(entry=>entry.id==='knight-sup-1'||entry.id==='knight-sup-7'||entry.type==='lifeShield');
  if(field){
    const d=state.find(entry=>entry.type==='lifeShield')?.direction;
    const phase=reduced?0:(1+Math.sin(now/135))*.5;
    wall(c,hx,hy,d?screenHeading(project,hero,d):heading,phase,reduced);
  }
  if(fangActive||state.some(entry=>entry.type==='knightDeadline')){
    c.save();c.translate(hx,hy);
    for(let i=0;i<(reduced?5:11);i++){
      const a=i*2.399, t=(now/(420+i*25)+i*.19)%1, x=Math.cos(a)*(12+13*t);
      const y=Math.sin(a)*7-t*(20+(i%3)*12);
      c.globalAlpha=.88*(1-t*.69);
      drawPath(c,[[x-5,y+5],[x-1,y-1],[x+2,y-12],[x+4,y-3],[x+7,y+3]],i%2?'#5b1425':'#1e101d',knightDeadline.color,1);
    }
    c.globalAlpha=.63+Math.sin(now/92)*.20;
    drawPath(c,[[-12,-32],[-9,-25],[-3,-29],[0,-22],[5,-30],[10,-26],[15,-34]],null,'#ff695b',1.5);
    c.restore();
  }
  for(const e of effects.filter(entry=>entry.type==='knightRipple').slice(reduced?-2:-5)){
    const t=unit((now-e.time)/(e.until-e.time));
    if(now<e.time||t>=1)continue;
    const [x,y]=project(e.at.x,e.at.y),a=screenHeading(project,e.at,e.direction);
    c.save();c.globalAlpha*=1-t;c.translate(x,y);c.scale(1,.62);
    hex(c,Math.cos(a)*(17+t*28),Math.sin(a)*(19+t*24)-15,14+t*31,null,wallSilver,2.5);
    if(e.counter)hex(c,Math.cos(a)*(36+t*43),Math.sin(a)*(28+t*35)-10,18+t*31,null,wallBlue,2);
    c.restore();
  }
  for(const subject of subjects){
    if(!subject.entries.some(([type,entry])=>type==='root'&&entry.skillId==='knight-atk-2'))continue;
    const [x,y]=project(subject.x,subject.y);
    c.save();c.translate(x,y);c.scale(1,.53);
    hex(c,0,0,16,'#201027a8','#be78eb',1.25);
    for(let i=0;i<6;i++){
      const a=i*tau/6+now/3100;
      c.save();c.rotate(a);
      drawPath(c,[[7,2],[12,0],[23,-2],[15,4]],'#21102c','#8154af');
      c.restore();
    }
    c.restore();
  }
}

// Each directional cel includes both arms and their equipment at the original depth.
// Only one combined cel is drawn per exposure, including the return to guard.
const swordAndShieldStances={
  shieldCut:{prepare:[-.11,-.10,.95],strike:[.19,.08,1.02],hold:[.11,.04,.98],rows:[7,8,8]},
  shieldBash:{prepare:[-.07,-.16,.88],strike:[.12,.19,.94],hold:[.09,.12,.95],rows:[0,7,7]},
  shieldThrust:{prepare:[.08,-.06,.97],strike:[.17,.11,1.03],hold:[.10,.05,1],rows:[7,8,8]},
  shieldChop:{prepare:[.31,-.09,1.10],strike:[.40,.08,.90],hold:[.25,.06,.93],rows:[7,8,8]},
};
const mix=(a,b,t)=>a+(b-a)*t;

export function knightCombatStance(phase,beat){
  const {prepare,strike,hold,rows}=swordAndShieldStances[beat];
  const {stage,t,prep,swing,settle}=phase;
  const neutral=[0,0,1];
  let row=rows[1], values=strike;
  if(stage==='anticipation'){
    row=beat==='shieldThrust'&&prep>.62?rows[1]:rows[0];
    values=prepare.map((value,i)=>mix(neutral[i],value,prep));
  }else if(stage==='active'){
    values=strike.map((value,i)=>mix(prepare[i],value,swing));
  }else{
    row=t>=.77?0:rows[2];
    values=hold.map((value,i)=>mix(mix(strike[i],value,unit(t*4)),neutral[i],settle));
  }
  const [rotation,lean,scaleY]=values;
  return {rotation,lean,scaleY,frame:row===7?1:row===8?2:0};
}

export function paintKnightBasicMotion(c,pose,{simple,articulated}){
  if(pose.stage==='anticipation'||pose.swing<=0||pose.settle>=.94)return;
  const {aim,beat,swing,settle}=pose;
  const diagonal=Math.sin(aim), forward=Math.cos(aim);
  const reach=14+25*swing;
  c.save();
  c.globalAlpha*=Math.min(1,swing*3)*(1-settle)**1.4;
  if(beat==='shieldBash'){
    c.translate(forward*(12+16*swing),-32+diagonal*reach*.48);
    c.rotate(aim);c.scale(.48,1);
    hex(c,0,0,14+22*swing,'#1a5b7960','#5dbde5',3.5);
    hex(c,0,0,11+16*swing,null,wallSilver,1.1);
    if(!simple)hex(c,0,0,19+27*swing,null,wallBlue,1);
  }else if(beat==='shieldThrust'){
    c.translate(forward*8,-44+diagonal*4);c.rotate(aim);
    const length=22+43*swing, edge=[[0,0],[length*.28,-5],[length,0],[length*.28,5]];
    drawPath(c,edge,'#9b7446ab','#eacb8d',1.6);
    drawPath(c,[[2,0],[length,0]],null,wallSilver,2.6);
    if(!simple)drawPath(c,[[8,8],[length*.60,4],[length,0]],null,'#ffdb9d',1.1);
  }else if(beat==='shieldChop'){
    if(!articulated){
      const angle=Math.atan2(-1+2.25*swing,forward<0?-.52:.52);
      crescentRibbon(c,forward*13,-48,angle,46,1.3*swing,fangRed,12,false);
      crescentRibbon(c,forward*13,-48,angle,45,1.2*swing,wallSilver,3.2,true);
    }
    if(swing>.70){
      c.translate(forward*reach,-8+diagonal*reach*.44);c.rotate(aim);c.scale(1,.53);
      const crack=[[-16,-3],[-8,0],[-2,-4],[3,2],[9,0],[16,3]];
      drawPath(c,crack,null,'#732f43',5);
      drawPath(c,crack,null,fangRed,2.7);
      drawPath(c,crack.slice(1,-1),null,wallSilver,1.15);
    }
  }else{
    c.translate(0,-38);c.scale(1,.62);
    const angle=aim-.98+1.68*swing;
    crescentRibbon(c,0,0,angle,44,2.4*swing,wallBlue,10,false);
    crescentRibbon(c,0,0,angle,45,2.36*swing,wallSilver,3.2,true);
  }
  c.restore();
}

// The narrow edge and rear cels retain their baked occlusion and receive no painted face rune.
const shieldFaces={0:[null,[13,-37],[13,-40],[5,-38],[-11,-37],[-15,-38],null,null],
  7:[null,[18,-37],[9,-39],[5,-36],[-10,-36],[-15,-38],null,null]};
const swordTips={7:[[-36,-43],[-35,-35],[-44,-39],[-44,-36],[-36,-46],[-26,-52],[22,-32],[37,-38]],
  8:[[56,-46],[43,-41],[-25,-23],[-51,-38],[-55,-44],[-45,-44],[31,-50],[56,-48]]};

export function paintKnightContactGlow(c,column,row,size,pose,reduced){
  const {beat,stage,t,swing,settle}=pose;
  const shield=beat==='shieldBash'&&stage!=='anticipation';
  if(!shield&&stage!=='anticipation'||shield&&settle>.75||!shield&&t<.66)return;
  let point=(shield?shieldFaces:swordTips)[row]?.[column];
  if(beat==='shieldChop'&&!reduced){
    const [gx,gy,tx,ty]=swordCels[row][column];
    const angle=Math.atan2(ty-gy,tx-gx), radius=Math.hypot(tx-gx,ty-gy)*1.25;
    const turned=angle+knightSwordTurn(pose,angle);
    point=[gx-54+Math.cos(turned)*radius,gy-99+Math.sin(turned)*radius];
  }
  if(!point)return;
  const [x,y]=point;
  c.save();c.scale(size,size);c.translate(x,y);
  c.globalAlpha*=shield?Math.min(1,swing*2)*(1-settle):unit((t-.66)/.34);
  if(shield){
    hex(c,0,0,5,'#589ed98a',wallBlue,1.15);
    if(!reduced)hex(c,0,0,7,null,wallSilver,.7);
  }else{
    const tint=beat==='shieldChop'?'#ffd0d1':beat==='shieldThrust'?'#fff0b0':wallSilver;
    const radius=reduced?2.4:3.9;
    drawPath(c,[[-radius,0],[radius,0]],null,tint,1.2);
    drawPath(c,[[0,-radius],[0,radius]],null,tint,1.2);
  }
  c.restore();
}

// Calibrated grip and tip on the original 108×112 figure, before atlas padding.
const swordCels={
  7:[[48,40,24,53,4],[27,43,21,60,4],[35,44,15,57,4.5],[33,44,15,59,4.3],
     [41,43,23,51,4],[43,40,31,46,3.8],[72,53,75,64,3],[71,44,87,58,3.6]],
  8:[[83,52,105,53,4.5],[67,54,91,57,4.3],[33,61,30,73,4],[29,51,8,59,4],
     [30,51,5,54,4.1],[38,51,15,55,4],[75,49,83,49,3],[84,53,105,51,4.2]],
};

function knightSwordTurn(pose,angle){
  const stroke=pose.stage==='anticipation'?pose.prep:1-pose.settle;
  const direction=Math.cos(pose.aim)<0?-.52:.52;
  const desired=Math.atan2(-1+2.25*pose.swing,direction);
  return Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle))*stroke;
}

export function paintKnightSwordCel(c,source,cel,size,pose,paint){
  const rig=pose?.beat==='shieldChop'?swordCels[source.row]?.[source.column]:null;
  if(!rig){paint();return;}
  const [gx,gy,tx,ty,width]=rig;
  const x=(gx-54)*size, y=(gy-99)*size;
  const angle=Math.atan2(ty-gy,tx-gx);
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const length=(Math.hypot(tx-gx,ty-gy)*1.25+2)*size;
  const local=(along,across)=>[x+dx*along-dy*across,y+dy*along+dx*across];
  const base=size*.7, edge=width*size;
  const mask=[local(base,-edge),local(length,-edge),local(length,edge),local(base,edge)];
  const bladePath=()=>{c.moveTo(...mask[0]);for(const point of mask.slice(1))c.lineTo(...point);c.closePath();};
  const turn=knightSwordTurn(pose,angle);
  if(pose.stage!=='anticipation'&&pose.swing>.02&&pose.settle<.88){
    c.save();c.globalAlpha*=Math.min(1,pose.swing*3.4)*(1-pose.settle);
    const back=Math.cos(pose.aim)<0?-1:1, radius=Math.max(32*size,length*1.5);
    const sweep=pose.swing*1.67, center=angle+turn-back*sweep*.37;
    crescentRibbon(c,x,y,center,radius,sweep,'#48192f',14*size,false);
    crescentRibbon(c,x,y,center,radius,sweep,fangRed,9*size,false);
    crescentRibbon(c,x,y,center,radius,sweep*.88,wallSilver,2.8*size,true);
    c.restore();
  }

  // Reuse the painted steel at its grip. The complete original body and shield sit above it.
  c.save();c.translate(x,y);c.rotate(turn);c.translate(-x,-y);
  c.beginPath();bladePath();c.clip();paint();c.restore();
  c.save();c.beginPath();
  c.rect(-cel.width*size/2,-cel.anchor*size,cel.width*size,cel.height*size);
  bladePath();c.clip('evenodd');paint();c.restore();
}
