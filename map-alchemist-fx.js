import { TAU,additive,circle,crescentRibbon,diamond,energyTail,fillOval,glow,ground,lowPowerEffects,path,unit } from './map-vfx-drawing.js';

const blue='#8cddff', white='#edfaff', red='#fa6380';
const point=(project,t)=>project(t.x,t.y);
const vertex=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];

function transmutation(c,x,y,r,angle,color=blue){
  ground(c,x,y,ring=>{
    circle(ring,0,0,r,color,1.5);
    circle(ring,0,0,r*.85,color,.65);
    const hex=Array.from({length:7},(_,i)=>vertex(r*.79,angle+i*TAU/6));
    path(ring,hex,color,1.1);
    path(ring,[hex[0],hex[2],hex[4],hex[0]],color,.75);
    for(let i=0;i<6;i++)diamond(ring,...vertex(r*.92,angle+i*TAU/6),2,white);
  });
}

export function paintTransmutationArc(c,x,y,phase,color=blue,reduced=false){
  const size=1+phase*.28;
  for(let i=0;i<(reduced?1:3);i++){
    const mirror=i===0?1:-1;
    const crack=[[x+mirror*(11+i*3)*size,y-44-i*7],[x-mirror*5*size,y-29-i*5],
      [x+mirror*9*size,y-27-i*3],[x-mirror*7*size,y-9],[x,y]];
    path(c,crack,color,2.6);
    path(c,crack,white,.75);
  }
  if(!reduced)glow(c,x,y-15,28,color,.5);
}

const trace = (c,x,y,tint,phase,count) => {
  for(let i=0;i<count;i++){
    const a=i*2.4, reach=(8+i*4)*phase;
    diamond(c,x+Math.cos(a)*reach,y+Math.sin(a)*reach*.54-18*Math.sin(phase*Math.PI)+i%2*3,1.4+i%3*.7,tint);
  }
};

function spire(c,x,y,phase,size=1){
  const h=(10+57*Math.sin(Math.min(.9,phase*1.3)*Math.PI))*size;
  path(c,[[x-14*size,y],[x-8*size,y-h*.58],[x+3,y-h],[x+12*size,y-h*.48],[x+17*size,y],[x-14*size,y]],'#b4d6df',1.2,'#354858');
  path(c,[[x-6*size,y],[x+3,y-h],[x+7*size,y-h*.4],[x+5,y]],'#83c1d6',1,'#648497');
}

function cannon(c,x,y,angle,t){
  c.save();
  c.translate(x,y-24);c.rotate(angle);
  path(c,[[-24,10],[-22,-13],[-15,-18],[-8,-12],[5,-12],[13,-20],[13,-10],[24,-5],[27,3],[17,8],[-2,8],[-5,17],[-24,10]],blue,1.1,'#3d4d64');
  path(c,[[-13,-7],[0,-9],[8,-6],[-5,-2]],null,0,'#94e6ff');
  path(c,[[0,5],[18,5],[24,2]],'#9fc7d2',1.2);
  path(c,[[0,6],[6,10],[9,6]],'#c9e0e5',1);
  if(t>.82)diamond(c,27,1,7,white);
  c.restore();
}

export function paintAlchemyCast(c,e,line,project,now,quality){
  const reduced=quality===0||lowPowerEffects(c);
  const style=e.fx==='automail'?'alchemyBlade':e.style;
  const origin=e.contactOrigin??e.origin, target=e.aimTarget??e.target??origin;
  const [x,y]=point(project,origin),[tx,ty]=point(project,target);
  const aim=Math.atan2(ty-y,tx-x);
  const interval=e.hitInterval??112, index=Math.min((e.hits??1)-1,Math.max(0,Math.floor((now-line.impact)/interval)));
  const phase=unit((now-line.impact-index*interval)/360);
  const tint=e.color??blue;
  c.save();
  c.lineCap='round';c.lineJoin='round';
  if(now<line.release){
    const hx=x+Math.cos(aim)*9,hy=y-35+Math.sin(aim)*4;
    const warming=line.warmup;
    c.globalAlpha*=.4+warming*.6;
    if(style!=='alchemyBlade'){
      transmutation(c,x,y,11+24*warming,warming,tint);
      if(warming>.38)additive(c,layer=>paintTransmutationArc(layer,hx,hy-5,1-warming,tint,reduced));
    }
  }else if(style==='alchemyBlade'){
    if(phase<1){
      c.globalAlpha*=(1-phase);
      const angle=aim+(index%2?-.68:.70);
      crescentRibbon(c,tx,ty-20,angle,28+12*phase,Math.PI*.83,blue,7,true,phase);
      crescentRibbon(c,tx,ty-21,angle,29+12*phase,Math.PI*.69,white,2,true,phase);
    }
  }else if(style==='alchemyAcid'||style==='alchemyCannon'){
    const flight=e.flight??0;
    for(let i=0;i<(e.hits??1);i++){
      const age=now-line.release-i*interval;
      if(age<0||age>=flight)continue;
      const t=age/Math.max(1,flight);
      const px=x+(tx-x)*t,py=y+(ty-y)*t-21-Math.sin(t*Math.PI)*(style==='alchemyAcid'?26:13);
      energyTail(c,px,py,aim,style==='alchemyAcid'?17:27,5,tint,t);
      if(style==='alchemyCannon')path(c,[[px-6,py],[px-3,py-5],[px+5,py-6],[px+8,py+2],[px+2,py+7]],white,1,'#607b9b');
      else{
        c.save();c.translate(px,py);c.rotate(t*TAU);
        path(c,[[-3,-7],[3,-7],[3,-3],[7,2],[5,7],[-5,7],[-7,2],[-3,-3]],white,1.1,'#468d57');
        c.restore();
      }
    }
    if(style==='alchemyCannon'&&now<line.impact+2*interval+120)cannon(c,x,y,aim,phase);
    if(now>=line.impact&&phase<1){
      c.globalAlpha*=1-phase;
      transmutation(c,tx,ty,(style==='alchemyAcid'?33:25)+16*phase,phase,tint);
      trace(c,tx,ty,tint,phase,reduced?4:12);
    }
  }else if(phase<1){
    c.globalAlpha*=1-phase;
    if(style==='alchemySpire'){
      for(let i=0;i<3;i++){
        const t=unit((now-line.impact-i*interval)/370);
        if(!t||t===1)continue;
        const distance=(i+1)/3;
        const px=x+(tx-x)*distance,py=y+(ty-y)*distance;
        transmutation(c,px,py,18,t,blue);spire(c,px,py,t);
      }
    }else{
      transmutation(c,tx,ty,25+23*phase,now/660,tint);
      if(style==='alchemyFire'){
        for(let i=0;i<(reduced?2:4);i++){
          const a=phase*TAU+i*2.4;
          path(c,[[tx+Math.cos(a)*16,ty],[tx-Math.sin(a)*18,ty-26],[tx+Math.sin(a)*12,ty-48],[tx+Math.cos(a)*5,ty-77]],
            i%2?'#fff1b5':'#f87d45',i%2?2:5);
        }
      }else if(style==='alchemyTar'){
        ground(c,tx,ty,layer=>{
          fillOval(layer,0,0,31+16*phase,29+16*phase,'#291e3cbd');
          circle(layer,0,0,15+21*phase,tint,2,phase*2,TAU);
        });
      }else if(style==='alchemyWall'||style==='alchemyCarbon'||style==='alchemyArmor'){
        for(const dx of [-1,0,1])spire(c,x+dx*21,y-2,phase,style==='alchemyWall'?.9:.52);
      }else if(style==='alchemyNova'||style==='alchemyCircuit'){
        additive(c,layer=>paintTransmutationArc(layer,tx,ty,phase,index%2?red:blue,reduced));
        if(style==='alchemyNova')transmutation(c,tx,ty,48+20*phase,-phase,red);
      }
      trace(c,tx,ty,tint,phase,reduced?3:9);
    }
  }
  c.restore();
}
