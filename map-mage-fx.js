import { circle,diamond,lowPowerEffects,path,TAU,unit } from './map-vfx-drawing.js';

const gold='#ffdfa0', pale='#f8fbff', blue='#92caff';

function polygon(cx,cy,r,sides,turn=0){
  return Array.from({length:sides+1},(_,i)=>[cx+Math.cos(i*TAU/sides+turn)*r,cy+Math.sin(i*TAU/sides+turn)*r]);
}

export function paintAstralCircles(c,x,y,time,reduced=false){
  const low=reduced||lowPowerEffects(c);
  c.save();
  const alpha=c.globalAlpha;
  for(const [i,r] of [43,32,22].entries()){
    const phase=low?i/3:time/(2900+i*920)*(i%2?-1:1);
    c.globalAlpha=alpha*(.68-i*.08);
    circle(c,x,y,r,i%2?blue:gold,1);
    path(c,polygon(x,y,r-4,6,phase),i%2?gold:blue,.85);
    for(let node=0;node<(low?4:12);node++){
      const a=phase+node*TAU/(low?4:12), dx=Math.cos(a),dy=Math.sin(a);
      path(c,[[x+dx*(r-2),y+dy*(r-2)],[x+dx*(r+3),y+dy*(r+3)]],node%2?blue:gold,.8);
    }
  }
  c.restore();
}

export function paintAstralMotes(c,time,size){
  c.save();c.scale(size,size);
  for(let i=0;i<4;i++){
    const phase=(time/1750+i*.25)%1, angle=i*2.39+time/900;
    c.globalAlpha=Math.sin(phase*Math.PI)*.55;
    diamond(c,Math.cos(angle)*(19+phase*12),-12-phase*65,1.05,i%2?gold:pale);
  }
  c.restore();
}

export function paintAstralWall(c,x,y,alpha=1){
  const low=lowPowerEffects(c);
  c.save();c.globalAlpha*=alpha;c.translate(x,y-36);c.scale(1,.90);
  path(c,polygon(0,0,34,6,Math.PI/6),blue,1.25,'#5488b539');
  const rows=low?1:2;
  for(let i=-rows;i<=rows;i++)for(let j=-1;j<=1;j++){
    if(Math.abs(i)+Math.abs(j)>2)continue;
    path(c,polygon(i*12,j*14+Math.abs(i%2)*7,8,6),'#ccf1ff',.85);
  }
  c.restore();
}

export function paintMageCast(c,e,line,project,now,quality){
  const {elapsed}=line, low=quality===0||lowPowerEffects(c);
  const [ox,oy]=project(e.origin.x,e.origin.y), angle=Math.atan2(e.target.y-e.origin.y,e.target.x-e.origin.x);
  const target=e.aimTarget??e.target, [tx,ty]=project(target.x,target.y);
  const [ex,ey]=project(e.target.x,e.target.y), pos=[ox,oy-39];
  const age=unit(elapsed/800);
  c.save();c.lineCap='round';c.lineJoin='round';
  if(e.style==='astralBeam'&&elapsed>=0&&elapsed<230){
    c.globalAlpha*=1-unit(elapsed/245);
    const end=[ex,ey-29];
    path(c,[pos,end],'#547ef4',9);
    path(c,[pos,end],blue,5);
    path(c,[pos,end],pale,2);
    circle(c,ox,oy-39,11+6*age,gold,1.2);
  }else if(e.style==='astralWall'&&elapsed>=0){
    paintAstralWall(c,ox,oy,.9*(1-age));
  }else if(e.style==='astralVolley'){
    const aim=Math.atan2(ty-oy,tx-ox), flight=e.flight??230, interval=e.hitInterval??112;
    for(let i=0;i<6;i++){
      const row=i<3?-1:1, n=i%3-1, theta=aim+row*Math.PI/2;
      const cx=ox+Math.cos(theta)*(22+n*13)-Math.cos(aim)*(17-n*6);
      const cy=oy-35+Math.sin(theta)*(12+n*7)-Math.sin(aim)*11+n*12;
      const color=[blue,'#ff9674',gold][i%3], dt=elapsed-i*interval;
      if(dt<0||dt<110){
        c.save();c.globalAlpha*=dt<0?.47:1-unit(dt/122);
        path(c,polygon(cx,cy,10,6,i*.4),color,1.05);
        if(!low)circle(c,cx,cy,13,color,.75);
        c.restore();
      }
      if(dt>=0&&dt<=flight){
        const p=unit(dt/Math.max(1,flight));
        const mx=cx+(tx-cx)*p,my=cy+(ty-30-cy)*p+row*Math.sin(p*Math.PI)*19;
        const tail=low?5:12;
        path(c,[[mx-Math.cos(aim)*tail,my-Math.sin(aim)*tail],[mx,my]],color,2.5);
        diamond(c,mx,my,low?2:3,pale);
      }
    }
  }else if(e.style==='chainbolt'){
    const hits=(e.pulses??[]).filter(p=>p.targets.length);
    for(const [i,pulse] of hits.entries()){
      if(now-pulse.at>235)continue;
      const before=i?hits[i-1].targets[0]:e.origin,[x,y]=project(before.x,before.y);
      const to=pulse.targets[0],[u,v]=project(to.x,to.y);
      const points=[[x,y-40],[(2*x+u)/3+7,(2*y+v)/3-33],[(x+2*u)/3-6,(y+2*v)/3-52],[u,v-33]];
      c.save();c.globalAlpha*=1-unit((now-pulse.at)/250);
      path(c,points,'#443029',6);path(c,points,gold,2.4);path(c,points,pale,.75);
      c.restore();
    }
  }else if(e.style==='astralGravity'||e.style==='astralLava'){
    const lava=e.style==='astralLava', phase=elapsed<0?line.warmup:age;
    c.globalAlpha*=elapsed<0?.6:1-age;
    if(lava&&elapsed>=0){
      for(let i=0;i<(low?3:7);i++){
        const offset=Math.sin(i*2.17)*41, high=18+Math.cos(i*1.19)**2*62;
        path(c,[[tx+offset-4,ty],[tx+offset-7,ty-high*.39],[tx+offset+3,ty-high],[tx+offset+7,ty-4]],'#f49769',.85,'#b525497c');
      }
    }else{
      for(let i=0;i<(low?3:6);i++){
        const r=(lava?25:35)*(1-phase*.79)+i*3.2;
        circle(c,tx,ty-10-i*3,r,i%2?e.color:blue,.9,angle+phase*5+i,angle+phase*5+i+3.8);
      }
      if(elapsed>=0)diamond(c,tx,ty-18,6+5*(1-age),pale);
    }
  }else if(e.style==='astralField'&&elapsed>=0&&elapsed<750){
    c.globalAlpha*=.65*(1-age);
    c.translate(ox,oy-33);c.scale(.62,.62);
    paintAstralCircles(c,0,0,now,low);
  }
  c.restore();
}
