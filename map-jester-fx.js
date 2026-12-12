import { jesterCardSuits } from './map-hero-roles.js';
import { circle,crescentRibbon,energyTail,fillOval,lowPowerEffects,path,TAU,unit } from './map-vfx-drawing.js';
import { paintJesterCard,paintJesterWheel } from './map-jester-art.js';
import { paintHero } from './map-hero-art.js';

const pink='#ef8cd7', purple='#a47af9', pale='#fff2de';
const gold='#e9bb77';
const at=(project,p)=>project(p.x,p.y);

export function paintJesterCast(c,e,line,project,now,quality){
  const low=quality===0||lowPowerEffects(c);
  const elapsed=line.elapsed, rank=e.roulette;
  const [ox,oy]=at(project,e.origin), [tx,ty]=at(project,e.target);
  const angle=Math.atan2(ty-oy,tx-ox), style=e.style??e.fx;
  const progress=unit(elapsed/530), opacity=c.globalAlpha;
  c.save();c.lineJoin='round';c.lineCap='round';
  if(rank&&elapsed<420){
    c.globalAlpha*=elapsed<0?.5+.5*line.warmup:1-progress;
    paintJesterWheel(c,ox-24,oy-86,.95,now,low,elapsed<0?undefined:rank);
    c.globalAlpha=opacity;
  }
  if(elapsed<0){c.restore();return;}
  if(style==='cards'){
    const count=e.basic?1:Math.min(4,e.hits??1), duration=Math.max(70,e.flight??155);
    for(let i=0;i<count;i++){
      const age=elapsed-i*(e.hitInterval??105);
      if(age<0||age>duration+52)continue;
      const previous=e.chain&&i?e.pulses[i-1]?.targets[0]:null;
      const victim=e.chain?e.pulses[i]?.targets[0]??e.target:e.target;
      const [sx,sy]=previous?at(project,previous):[ox,oy];
      const [ex,ey]=at(project,victim);
      const t=unit(age/duration), theta=Math.atan2(ey-sy,ex-sx);
      const drift=(i+1-(count+1)/2)*7*Math.sin(t*Math.PI);
      const x=sx+(ex-sx)*t-Math.sin(theta)*drift,y=sy+(ey-sy)*t-38+10*t+Math.cos(theta)*drift;
      if(!low)energyTail(c,x,y,theta,25,3,i%2?purple:pink,t);
      paintJesterCard(c,x,y,.92,theta+t*2.8,e.suit??jesterCardSuits[i%4]);
    }
  }else if(style==='cardThread'&&e.kind==='pool'){
    const remain=unit((e.ends-now)/500);
    c.translate(tx,ty);c.scale(1,.48);c.globalAlpha*=remain;
    const radius=Math.abs(at(project,{x:e.target.x+e.radius*.707,y:e.target.y+e.radius*.707})[0]-tx);
    const arms=low?6:10;
    for(let n=1;n<=3;n++)circle(c,0,0,radius*n/3,pink+'68',1.1);
    for(let i=0;i<arms;i++){
      const a=i*TAU/arms;
      path(c,[[0,0],[Math.cos(a)*radius,Math.sin(a)*radius]],purple+'b0',.85);
    }
  }else if(style==='cardThread'&&e.kind==='target'&&elapsed<360){
    c.globalAlpha*=1-unit(elapsed/360);
    for(const offset of [-1,1]){
      c.beginPath();c.moveTo(ox,oy-35);c.bezierCurveTo((ox+tx)*.5,oy-62+offset*13,(ox+tx)*.5,ty+offset*13,tx,ty-24);
      c.strokeStyle=offset>0?pink:purple;c.lineWidth=2;c.stroke();
    }
  }else if(rank&&elapsed<540){
    c.globalAlpha*=1-progress;
    if(rank===2){
      c.save();c.translate(ox,oy-25);c.rotate(angle-1+progress*2.6);
      path(c,[[-20,2],[27,-1]],gold,3);
      c.beginPath();c.moveTo(23,0);c.quadraticCurveTo(39,-22,66,-3);c.quadraticCurveTo(43,-8,31,10);c.closePath();c.fillStyle=purple;c.fill();c.strokeStyle=pale;c.stroke();
      c.restore();
      crescentRibbon(c,ox,oy-20,angle,68+progress*22,Math.PI*1.12,purple,10,true,progress);
    }else if(rank===3){
      c.save();c.translate(tx,ty-40+progress*37);c.rotate(-.8+progress);
      path(c,[[0,-3],[0,24]],gold,4);
      path(c,[[-17,-14],[13,-16],[20,-9],[15,2],[-14,4],[-20,-4]],pale,1.3,'#68326c');
      path(c,[[-12,-5],[0,-11],[12,-5],[0,0],[-12,-5]],pink,1);
      c.restore();
      c.save();c.translate(tx,ty);c.scale(1,.44);circle(c,0,0,12+progress*45,pink,3);c.restore();
    }else{
      c.save();c.translate(ox,oy-37);c.rotate(angle);
      path(c,[[-15,4],[-20,-4],[-9,-6],[11,-5],[11,-2],[31,-2],[31,2],[5,2],[0,7]],pale,1.1,'#413450');
      c.restore();
      path(c,[[ox+Math.cos(angle)*25,oy-37+Math.sin(angle)*25],[tx,ty-29]],purple,2+5*(1-progress));
      path(c,[[ox,oy-37],[tx,ty-29]],pale,1.25);
    }
  }else if(style==='cardRain'&&elapsed<960){
    for(let i=0;i<(low?5:12);i++){
      const t=(elapsed-i*33)/410;
      if(t<0||t>1)continue;
      const a=i*2.399, radius=19+(i%5)*10;
      paintJesterCard(c,ox+Math.cos(a)*radius,oy+Math.sin(a)*radius*.48-(1-t)*95,.72,t*4+a,jesterCardSuits[i%4]);
    }
  }else if(elapsed<600){
    const radius=style==='cardWheel'?32:22;
    for(let i=0;i<(low?3:6);i++){
      const a=i*TAU/(low?3:6)+elapsed/400;
      paintJesterCard(c,ox+Math.cos(a)*radius,oy-32+Math.sin(a)*radius*.53,.7,a,circleSuit(i),true);
    }
  }
  for(const pulse of (e.pulses??[]).slice(-4)){
    const age=(now-pulse.at)/260;
    if(age<0||age>=1||pulse.support)continue;
    for(const pos of pulse.targets.slice(0,low?4:10)){
      const [x,y]=at(project,pos);
      c.save();c.globalAlpha*=1-age;
      for(let i=0;i<(low?2:5);i++){
        const a=i*2.399;
        fillOval(c,x+Math.cos(a)*(4+age*18),y-25+Math.sin(a)*(4+age*18),1.5,1,i%2?pink:pale);
      }
      c.restore();
    }
  }
  c.restore();
}

function circleSuit(index){return jesterCardSuits[index%4];}

export function paintJesterDecoy(c,x,y,time){
  const low=lowPowerEffects(c);
  c.save();c.globalAlpha*=.8*(1-time);
  c.translate(x,y);
  if(time<.38)paintHero(c,{id:'jester'},0,0,{scale:.73,reduced:true,detailEffects:false,shadow:false,marker:false});
  for(let i=0;i<(low?4:9);i++){
    const a=i*TAU/(low?4:9), r=5+20*time;
    paintJesterCard(c,Math.cos(a)*r,-8-i*6+Math.sin(a)*r*.3,.8,a+time*2,circleSuit(i),i%2===0);
  }
  c.restore();
}

export function paintJesterWard(c,x,y,time){
  const count=lowPowerEffects(c)?4:7;
  for(let i=0;i<count;i++){
    const angle=time/450+i*TAU/count, z=Math.sin(angle);
    paintJesterCard(c,x+Math.cos(angle)*27,y-24+z*12,.74+z*.11,angle,circleSuit(i),z<0);
  }
}
