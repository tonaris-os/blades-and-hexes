import { TAU,additive,circle,crescentRibbon,energyTail,glow,ground,lowPowerEffects,path,unit } from './map-vfx-drawing.js';

const blue='#8fd7ff', white='#edf8ff', gold='#ffc78c', red='#ff7483', petal='#ee90f8';
const point=(project,value)=>project(value.x,value.y);
const polar=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
const lerp=(a,b,t)=>a+(b-a)*t;
const tintPair=[blue,gold];

function sword(c,x,y,aim,size,color,angle=0){
  c.save();
  c.translate(x,y);c.rotate(aim);c.scale(size,size);
  path(c,[[-13,-3],[10,-2.7],[18,0],[10,2.7],[-13,3],[-13,-3]],color,1.25,'#304760');
  path(c,[[-13,0],[17,0]],white,.9);
  path(c,[[-10,-4],[-10,4]],color,2.2);
  path(c,[[-16,0],[-10,0]],gold,2.3);
  if(angle){
    const helix=[];
    for(let i=0;i<=12;i++)helix.push([-14+i*2.5,Math.sin(i*.8+angle)*3.8]);
    path(c,helix,color,.85);
  }
  c.restore();
}

export function paintProjectionDomain(c,x,y,time,reduced=false,strength=1){
  reduced||=lowPowerEffects(c);
  additive(c,layer=>{
    layer.globalAlpha*=strength;
    ground(layer,x,y,ring=>{
      const phase=reduced?0:time/3100;
      const teeth=[];
      for(let i=0;i<=48;i++)teeth.push(polar(i%4<2?41:34,i*TAU/48+phase));
      path(ring,teeth,'#e77d59',1.6,'#6f272b70');
      circle(ring,0,0,29,gold,1.25);
      circle(ring,0,0,46,'#f6a775',.8);
      for(let i=0;i<(reduced?6:12);i++){
        const a=phase+i*TAU/(reduced?6:12),t=polar(24,a),b=polar(30,a+.13);
        path(ring,[t,b,polar(33,a)],i%2?gold:red,1);
      }
    });
    if(!reduced)for(let i=0;i<10;i++){
      const age=(time/760+i*.334)%1, a=i*2.399;
      const px=x+Math.cos(a)*(28+(i%3)*5),py=y+Math.sin(a)*17;
      layer.save();layer.globalAlpha*=(1-age)*.72;
      path(layer,[[px-3,py-age*8],[px+1,py-5-age*17],[px+Math.sin(i+age*6)*5,py-17-age*15]],i%2?gold:red,1.75);
      layer.restore();
    }
  });
}

export function paintProjectedArsenal(c,x,y,time,angle,{phase=0,reduced=false}={}){
  reduced||=lowPowerEffects(c);
  const count=reduced?6:24;
  c.save();
  for(let i=0;i<count;i++){
    const layer=Math.floor(i/(reduced?3:8));
    const seat=(i%(reduced?3:8))/((reduced?3:8)-1);
    const a=seat*Math.PI+Math.PI,bob=reduced?0:Math.sin(time/460+i)*2.6;
    const slotX=x+Math.cos(a)*(30+layer*19),slotY=y-50+Math.sin(a)*(13+layer*14)+bob;
    const fly=phase*phase*(28+layer*5);
    const sx=slotX+Math.cos(angle)*fly,sy=slotY+Math.sin(angle)*fly;
    const color=tintPair[i%2];
    c.save();c.globalAlpha*=(.72-layer*.14)*(1-phase*.52);
    if(phase&&!reduced)energyTail(c,sx,sy,angle,24+phase*17,4,color,phase);
    sword(c,sx,sy,lerp(a+Math.PI*.6,angle,phase),.47+layer*.04,color);
    c.restore();
  }
  c.restore();
}

export function paintProjectionPetals(c,x,y,phase,reduced=false){
  reduced||=lowPowerEffects(c);
  c.save();
  c.translate(x,y-33);c.rotate(-.16);
  for(let i=6;i>=0;i--){
    const r=(12+i*4)*(1+phase*.26);
    c.save();
    c.rotate(i*.34);
    c.globalAlpha*=1-i*.052;
    const edges=[[-r*.62,0],[-r*.40,-r*.44],[0,-r],[r*.40,-r*.44],[r*.62,0],[r*.32,r*.33],[0,r*.17],[-r*.32,r*.33]];
    path(c,edges,petal,1.2,i%2?'#7f246804':'#88338524');
    if(!reduced)path(c,[[0,-r],[-r*.21,-r*.32],[0,r*.17],[r*.21,-r*.32],[0,-r]],'#ffd6ff',.65);
    c.restore();
  }
  c.restore();
}

function lattice(c,x,y,range,phase){
  ground(c,x,y,base=>{
    circle(base,0,0,range,blue,1.6);
    const nodes=Array.from({length:8},(_,i)=>polar(range,i*TAU/8+phase*.35));
    nodes.forEach((p,i)=>{
      path(base,[p,nodes[(i+3)%8]],blue,1.28);
      path(base,[[p[0]*.62,p[1]*.62],nodes[(i+1)%8]],white,.64);
    });
  });
}

export function paintProjectionEcho(c,x,y,tx,ty,age,flight,reduced){
  const p=unit(age/(flight??150)), arc=Math.sin(p*Math.PI)*10;
  const px=lerp(x,tx,p),py=lerp(y-47,ty-23,p)-arc;
  c.save();c.globalAlpha*=p<1?.9:Math.max(0,1-(age-(flight??150))/205);
  if(p<1){
    if(!reduced)energyTail(c,px,py,Math.atan2(ty-y,tx-x),24,4,blue,p);
    sword(c,px,py,Math.atan2(ty-y+24,tx-x),.72,blue);
  }else crescentRibbon(c,tx,ty-17,-.5,13+p*10,1.65,gold,4,true,p);
  c.restore();
}

export function paintArcherCast(c,e,line,project,now,quality,actor){
  const reduced=quality===0||lowPowerEffects(c);
  const style=e.style??e.fx;
  const isBowShot=['projectionArrow','projectionSpiral','projectionHound','projectionMeteor','projectionNet','projectionFrost'].includes(style);
  const origin=e.contactOrigin??e.origin,target=e.trackingTarget??e.aimTarget??e.target??origin;
  const [x,y]=point(project,origin),[tx,ty]=point(project,target);
  const [hx,hy]=point(project,actor??origin);
  const aim=Math.atan2(ty-y,tx-x),interval=e.hitInterval??112,tint=e.color??blue;
  const fired=now-line.release;
  c.save();c.lineCap='round';c.lineJoin='round';
  if(fired<0){
    const warm=line.warmup;
    if(isBowShot){
      const px=hx+Math.cos(aim)*(9+warm*5),py=hy-32+Math.sin(aim)*6;
      c.globalAlpha*=.40+.60*warm;
      if(!reduced)glow(c,px,py,15,tint,.62);
      sword(c,px,py,aim,.31+warm*.52,tint,reduced?0:1+warm*7);
    }else if(style==='projectionRain'){
      paintProjectionDomain(c,tx,ty,now,reduced,warm*.73);
      paintProjectedArsenal(c,hx,hy,now,aim,{reduced});
    }
  }else if(isBowShot){
    const flight=Math.max(70,e.flight??0);
    for(let i=0;i<(e.hits??1);i++){
      const age=fired-i*interval;
      if(age<0||age>flight+190)continue;
      const t=unit(age/flight),curve=style==='projectionHound'?Math.sin(Math.PI*t)*(i?24:-24):0;
      const ox=x+Math.cos(aim)*12,oy=y-29+Math.sin(aim)*6;
      const end=style==='projectionSpiral'?point(project,e.target):[tx,ty];
      const px=lerp(ox,end[0],t)-Math.sin(aim)*curve,py=lerp(oy,end[1]-18,t)+Math.cos(aim)*curve;
      c.save();
      c.globalAlpha*=age<flight?1:1-(age-flight)/190;
      if(age<=flight){
        if(!reduced)energyTail(c,px,py,aim,style==='projectionSpiral'?46:29,5,tint,t);
        sword(c,px,py,aim,style==='projectionSpiral'?1.07:.76,i%2?gold:tint,reduced?0:1+age/30);
      }else if(style==='projectionNet')lattice(c,tx,ty,31+(age-flight)*.04,t);
      else if(style==='projectionFrost'){
        const q=(age-flight)/190;
        lattice(c,tx,ty,23+q*23,q);
        for(let k=0;k<(reduced?3:8);k++){
          const a=k*TAU/8,px=tx+Math.cos(a)*26*q,py=ty+Math.sin(a)*12*q;
          sword(c,px,py-13,a-.9,.52,blue);
        }
      }else crescentRibbon(c,tx,ty-17,aim,22,1.64,tint,5,true,t);
      c.restore();
    }
  }else if(style==='projectionRain'){
    const age=now-line.impact;
    if(age<1150)paintProjectionDomain(c,tx,ty,now,reduced,1-unit((age-680)/470));
    for(let wave=0;wave<7;wave++){
      const t=unit((age-wave*interval+200)/200);
      if(!t||age-wave*interval>175)continue;
      for(let i=0;i<(reduced?2:6);i++){
        const a=(wave*1.43+i*2.399),r=9+(i+wave%2)*5;
        const px=tx+Math.cos(a)*r-(1-t)*(22+i*2),py=ty+Math.sin(a)*r*.5-(1-t)*125;
        c.save();c.globalAlpha*=t===1?1-unit((age-wave*interval)/175):.35+t*.65;
        if(!reduced)energyTail(c,px,py,1.24,27,4,i%2?blue:gold,t);
        sword(c,px,py,1.25,.66,i%2?blue:gold);
        c.restore();
      }
    }
  }else if(style==='projectionTwin'){
    const hit=Math.max(0,Math.floor((now-line.impact)/interval)),p=unit((now-line.impact-hit*interval)/interval);
    if(hit<3){
      const a=aim+(hit%2?-.62:.63);
      crescentRibbon(c,tx,ty-18,a,32+p*9,1.78,hit%2?blue:gold,8,true,p);
      crescentRibbon(c,tx,ty-18,a,33+p*9,1.74,white,2.2,true,p);
    }
  }else if(fired<650){
    const phase=unit(fired/650);
    c.globalAlpha*=1-phase*.86;
    if(style==='projectionPetals')paintProjectionPetals(c,hx,hy,phase,reduced);
    else{
      lattice(c,hx,hy,19+phase*17,phase);
      if(!reduced)glow(c,hx,hy-20,24,tint,.38);
      if(style==='projectionEscape')energyTail(c,x,y-19,aim,29,6,blue,phase);
    }
  }
  c.restore();
}
