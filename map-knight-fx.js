import { knightDeadline } from './map-rage-awakening.js';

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
