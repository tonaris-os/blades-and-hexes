import { TAU,additive,circle,diamond,energyTail,fillOval,glow,ground,lowPowerEffects,path,unit } from './map-vfx-drawing.js';

const gold='#ffe3a0', white='#fffcef', blue='#bbebff', green='#d9ffcf';
const point=(project,value)=>project(value.x,value.y);
const polar=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];

export const seraphLift=(time,reduced)=>4+(reduced?0:Math.sin(time/410)*2);

function star(c,x,y,size,color=white){
  path(c,[[x-size,y],[x+size,y]],color,.9);
  path(c,[[x,y-size],[x,y+size]],color,.9);
  diamond(c,x,y,size*.61,color);
}

function rosette(c,x,y,r,color,phase,reduced){
  ground(c,x,y,ring=>{
    circle(ring,0,0,r,color,1.5);
    circle(ring,0,0,r*.78,color,.75);
    const count=reduced?6:10;
    for(let i=0;i<count;i++){
      const a=i*TAU/count+phase;
      path(ring,[polar(r*.18,a),polar(r*.50,a-.19),polar(r*.92,a),polar(r*.50,a+.19),polar(r*.18,a)],
        color,1,i%2?'#e3a04024':'#fff1ad29');
    }
  });
}

export function paintSeraphWave(c,x,y,phase,reduced=false){
  reduced||=lowPowerEffects(c);
  c.save();c.globalAlpha*=1-phase*.85;
  const r=17+phase*76;
  rosette(c,x,y,r,gold,phase,reduced);
  if(!reduced){
    glow(c,x,y-11,r*.73,gold,.24);
    for(let i=0;i<8;i++){
      const a=i*2.399+phase*.5;
      star(c,x+Math.cos(a)*r*.81,y+Math.sin(a)*r*.38-12*phase,1.5+i%3*.72,white);
    }
  }
  c.restore();
}

export function paintSeraphShield(c,x,y,phase,reduced=false){
  const r=27+phase*15;
  c.save();
  c.translate(x,y-31);
  path(c,[[0,-r],[r*.76,-r*.55],[r*.65,r*.30],[0,r],[-r*.65,r*.30],[-r*.76,-r*.55],[0,-r]],blue,1.75,'#437f9b48');
  path(c,[[0,-r*.80],[r*.59,-r*.44],[r*.50,r*.24],[0,r*.78],[-r*.50,r*.24],[-r*.59,-r*.44],[0,-r*.80]],white,.75);
  star(c,0,-3,r*.38,gold);
  if(!reduced&&!lowPowerEffects(c))glow(c,0,0,r,blue,.24);
  c.restore();
}

export function paintSeraphHalo(c,x,y,time,reduced=false){
  reduced||=lowPowerEffects(c);
  c.save();c.translate(x,y-82);c.scale(1,.48);
  circle(c,0,0,23,gold,2.3);
  circle(c,0,0,20.5,white,1);
  for(let i=0;i<8;i++){
    const a=i*TAU/8+(reduced?0:time/4400);
    path(c,[polar(24,a),polar(i%2?27:32,a)],i%2?gold:white,1.35);
  }
  c.restore();
}

const bookHand=[12,10,12,-9,-12,-11,0,9];
export function paintCodexLight(c,heading,size,time,reading){
  const x=bookHand[heading]*size,y=(reading?-50:-44)*size,phase=time/700;
  if(heading===6)return;
  c.save();
  const alpha=c.globalAlpha;
  glow(c,x,y,8*size,gold,.32);
  for(let i=0;i<3;i++){
    const life=(phase+i*.37)%1;
    c.globalAlpha=alpha*(1-life)*.78;
    star(c,x+Math.sin(i+life*5)*4*size,y-life*18*size,(1.1+i*.32)*size);
  }
  c.restore();
}

function sunColumn(c,x,y,t,color,reduced){
  const width=8+t*15;
  c.save();c.globalAlpha*=1-t;
  if(!reduced)glow(c,x,y-46,32+t*16,color,.47);
  path(c,[[x-width*.48,y],[x-width,y-125],[x+width,y-125],[x+width*.48,y]],null,1,'#fff0b44d');
  path(c,[[x-width*.2,y],[x-width*.44,y-125],[x+width*.44,y-125],[x+width*.2,y]],null,1,white);
  star(c,x,y-8,8+t*6,color);
  c.restore();
}

function projectile(c,x,y,angle,t,color,feather,reduced){
  if(!reduced)energyTail(c,x,y,angle,feather?23:43,5,color,t);
  c.save();c.translate(x,y);c.rotate(angle);
  if(feather){
    path(c,[[-12,1],[-6,-4],[3,-4],[11,0],[2,2],[-2,5],[-12,1]],color,1,white);
    path(c,[[-9,1],[10,0]],gold,1);
  }else{
    path(c,[[-24,0],[10,0]],white,2);
    path(c,[[4,-5],[17,0],[4,5],[1,0]],gold,1,white);
    const spiral=Array.from({length:16},(_,i)=>[-20+i*2,Math.sin(i*.83-t*TAU)*4.8]);
    path(c,spiral,blue,1.1);
  }
  c.restore();
}

export function paintPriestCast(c,e,line,project,now,quality,actor){
  const reduced=quality===0||lowPowerEffects(c);
  const style=e.style,origin=e.origin,target=e.aimTarget??e.target??origin;
  const [x,y]=point(project,actor??origin),[tx,ty]=point(project,target);
  const age=now-line.impact,interval=e.hitInterval??112;
  const tint=e.color??gold;
  if(now<line.release){
    const warm=line.warmup,r=13+18*warm;
    if(style==='seraphJudgment'||style==='seraphFinal'||style==='seraphConsecrate')rosette(c,tx,ty,r,tint,warm,reduced);
    else if(!reduced)glow(c,x,y-42,r,tint,warm*.45);
    return;
  }
  c.save();c.lineJoin='round';c.lineCap='round';
  if(style==='seraphLance'||style==='seraphFeathers'){
    for(let i=0;i<(e.hits??1);i++){
      const elapsed=now-line.release-i*interval;
      const t=elapsed/Math.max(80,e.flight??0);
      if(t<0||t>1.5)continue;
      const [ox,oy]=point(project,origin);
      const q=unit(t),px=ox+(tx-ox)*q,py=oy-45+(ty-oy+25)*q-Math.sin(q*Math.PI)*(i%3)*6;
      if(t<=1)projectile(c,px,py,Math.atan2(ty-oy+25,tx-ox),q,tint,style==='seraphFeathers',reduced);
      else star(c,tx,ty-19,(1.5-t)*14,white);
    }
  }else if(style==='seraphJudgment'||style==='seraphFinal'){
    const waves=style==='seraphFinal'?4:1;
    for(let i=0;i<waves;i++){
      const t=(age-i*interval)/335;
      if(t<0||t>=1)continue;
      const a=i*2.399,reach=i?16+i*3:0;
      const px=tx+Math.cos(a)*reach,py=ty+Math.sin(a)*reach*.5;
      rosette(c,px,py,21+t*20,gold,t,reduced);
      sunColumn(c,px,py,t,tint,reduced);
    }
  }else if(style==='seraphBell'){
    const t=unit(age/560);
    if(t<1){
      const px=x+Math.sin(t*TAU)*4,py=y-51;
      c.globalAlpha*=1-t;
      path(c,[[px-21,py+12],[px-13,py+5],[px-10,py-14],[px,py-22],[px+10,py-14],[px+13,py+5],[px+21,py+12],[px-21,py+12]],gold,1.4,'#c78b4eb8');
      fillOval(c,px,py+13,20,4,white);
      diamond(c,px+Math.sin(t*10)*5,py+17,5,gold);
      paintSeraphWave(c,x,y,t,reduced);
    }
  }else if(style==='seraphConsecrate'||style==='seraphPulse'){
    const divider=style==='seraphPulse'?560:670,phase=unit(age/divider);
    if(phase<1){
      rosette(c,tx,ty,26+phase*30,tint,phase,reduced);
      paintSeraphWave(c,tx,ty,phase*.66,reduced);
      if(!reduced)glow(c,tx,ty-18,25,gold,.40*(1-phase));
    }
  }else if(age<700){
    const t=unit(age/700);
    c.globalAlpha*=1-t*.8;
    if(style==='seraphShield'||style==='seraphMiracle')paintSeraphShield(c,x,y,t,reduced);
    else{
      rosette(c,x,y,20+23*t,tint,t,reduced);
      for(let i=0;i<(reduced?3:7);i++){
        const a=i*2.399,r=i%3*7+9;
        star(c,x+Math.cos(a)*r,y-28+Math.sin(a)*r*.4-t*37,2.1+i%3*.8,style==='seraphHeal'?green:white);
      }
    }
  }
  c.restore();
}
