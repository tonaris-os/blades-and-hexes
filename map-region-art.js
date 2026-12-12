export function paintRegionProp(c,x,y,prop,time,lowPower){
  c.save();c.translate(x,y);
  const color=prop.color??'#ffe393',phase=lowPower?0:time/240;
  oval(c,0,2,prop.kind==='rift'?23:19,6,'#15162280');
  if(prop.kind==='rift'){
    const alpha=.7+.23*Math.sin(phase);
    oval(c,0,-31,19,29,'#583431',color,2.5);
    c.globalAlpha=alpha;
    oval(c,0,-31,14,26,'#e4ae4d8c','#ffecaf',1.5);
    oval(c,0,-33,7+Math.sin(phase)*2,21,'#f9d78294','#fff1b7',.8);
    for(let i=0;i<(lowPower?3:9);i++){
      const a=i*2.39996+phase*.5;
      oval(c,Math.cos(a)*21,-31+Math.sin(a)*28,1.6,1.6,'#fff1c7');
    }
  }else if(prop.kind==='pylon'){
    const tint=prop.element==='ember'?'#ff935c':color;
    shape(c,[[-17,0],[0,-8],[17,0],[0,7]],'#22373e','#6c7876');
    shape(c,[[-10,-21],[0,-39],[12,-25],[8,-8],[-5,-6]],'#344967',tint);
    shape(c,[[0,-38],[1,-7],[12,-25]],tint,'#ddffff');
    oval(c,0,-21,5.5,5.5,'#f5ffff7b');
  }else if(prop.kind==='shrine'){
    shape(c,[[-20,0],[0,-7],[20,0],[0,9]],'#4c5543','#b7c092');
    shape(c,[[-12,-3],[-8,-29],[10,-31],[13,-9],[2,-1]],'#55635b','#90a67c');
    shape(c,[[-13,-26],[0,-35],[13,-29],[0,-19]],'#243d37',color);
    oval(c,0,-31,4,4+Math.sin(phase)*.7,color);
  }else{
    shape(c,[[-17,-12],[-2,-4],[19,-10],[19,0],[-1,7],[-17,-2]],'#5a4334','#a8844d');
    shape(c,[[-17,-12],[-7,-24],[19,-16],[19,-10],[-2,-4]],'#786451',color);
    shape(c,[[-8,-16],[12,-10],[12,-7],[-8,-13]],'#c29958');
    oval(c,3,-8,3,2.3,'#f8d89d');
  }
  c.restore();
}
function shape(c,points,fill,stroke){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  c.fillStyle=fill;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=1.4;c.stroke();}
}
function oval(c,x,y,rx,ry,fill,stroke,w=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
}
const colors={storm:'#a3d6ff',magma:'#fc8852',pylon:'#b1f0ff',ward:'#fff1a6'};
export function paintRegionalHazards(c,hazards,project,time,lowPower){
  for(const hazard of hazards){
    const {kind,radius,impact,until}=hazard;
    const [x,y]=project(hazard.x,hazard.y),color=hazard.element==='ember'?'#ffc283':colors[kind];
    if(until<=time||!color)continue;
    c.save();
    c.globalAlpha=time<impact?.67:.77*Math.max(0,(until-time)/(until-impact));
    const ring=[];
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      ring.push(project(hazard.x+radius*Math.cos(a),hazard.y+radius*Math.sin(a)));
    }
    shape(c,ring,color+'24',color);
    if(time<impact){
      c.setLineDash(lowPower?[]:[4,3]);c.lineDashOffset=-time/80;
      c.strokeStyle=color;c.lineWidth=2.4;c.stroke();
    }else{
      const particles=lowPower?4:10;
      for(let i=0;i<particles;i++){
        const a=i*2.39996,p=(time-impact)/(until-impact),r=radius*(.35+p*.62);
        const [px,py]=project(hazard.x+Math.cos(a)*r,hazard.y+Math.sin(a)*r);
        if(kind==='storm'||kind==='ward'){
          c.beginPath();c.moveTo(px+(i%2?6:-7),py-60);
          c.lineTo(px+4,py-37);c.lineTo(px-3,py-23);c.lineTo(px,py);
          c.lineWidth=i%3===0?2.2:1;c.strokeStyle=color;c.stroke();
        }else oval(c,px,py-14*Math.sin(Math.PI*p),2.6,1.9,color);
      }
      oval(c,x,y,9,4,color+'88');
    }
    c.restore();
  }
}
export function paintRegionalMist(c,hero,region,project,time,lowPower){
  if(lowPower)return;
  const {width,height}=region;
  if(Math.min(hero.x,hero.y,width-1-hero.x,height-1-hero.y)>15)return;
  c.save();
  const alongX=Math.min(hero.x,width-1-hero.x)<Math.min(hero.y,height-1-hero.y);
  const edge=alongX?(hero.x<width/2?2:width-3):(hero.y<height/2?2:height-3);
  for(let i=0;i<9;i++){
    const drift=Math.sin(time/1200+i)*1.8,d=(i-4)*3;
    const [x,y]=alongX?project(edge+drift,hero.y+d):project(hero.x+d,edge+drift);
    oval(c,x,y-5-i%3*3,36,7,'#57aa8580');
  }
  c.restore();
}
