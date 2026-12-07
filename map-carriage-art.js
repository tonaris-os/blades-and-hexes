const views=[[1,0],[Math.SQRT1_2,Math.SQRT1_2],[0,1],[Math.SQRT1_2,-Math.SQRT1_2],[0,-1]];
const sectors=[0,1,2,1,0,3,4,3], mirrored=new Set([3,4,5]);
const tau=Math.PI*2;
function polygon(c,points,fill,stroke='#292019',width=1){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function line(c,points,color,width=1){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function ellipse(c,x,y,rx,ry,fill){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=fill;c.fill();
}

export function paintCarriagePost(c,x,y){
  c.save();c.translate(x,y);
  ellipse(c,0,1,16,5,'#1b1a16a0');
  polygon(c,[[-2,0],[3,-1],[3,-35],[-2,-36]],'#775232');
  polygon(c,[[-19,-34],[-13,-41],[12,-42],[23,-37],[16,-28],[-15,-25]],'#594733');
  polygon(c,[[-17,-35],[-12,-39],[13,-40],[20,-36],[15,-30],[-14,-27]],'#89744b','#c0a669');
  line(c,[[-13,-37],[-6,-35],[15,-37]],'#bda16b65');
  c.fillStyle='#f5db9a';c.font='bold 10px sans-serif';c.textAlign='center';c.fillText('驛站',1,-30);
  c.restore();
}

export function paintCarriage(c,x,y,{facing=28,now=0,moving=false,alert=false,hp=1,damaged=false}={}){
  const index=(Math.round(facing/4)+8)%8,[forwardX,forwardY]=views[sectors[index]];
  const sign=mirrored.has(index)?-1:1;
  const locate=(ahead,side,raise=0)=>[ahead*forwardX-side*forwardY,(ahead*forwardY+side*forwardX)*.53-raise];
  const phase=moving?now*.018:0;
  const bounce=moving?Math.abs(Math.sin(phase))*1.7:0;
  c.save();c.translate(x,y);c.scale(sign,1);
  for(const [ahead,side,a,b] of [[-10,0,30,12],[37,-10,23,7],[37,10,23,7]]){
    const [px,py]=locate(ahead,side);
    ellipse(c,px,py,a,b,'#1c1a16a6');
  }
  if(alert){
    const diamond=[locate(-46,0),locate(-9,-31),locate(31,0),locate(-9,31)];
    polygon(c,diamond,'#891e2938','#ef725f',1.6);
  }
  const wagon=(raise=0)=>{
    const corner=(a,b,z)=>locate(a,b,z+raise);
    const front=corner(11,13,16),rear=corner(-31,13,16);
    polygon(c,[corner(-31,-13,7),corner(11,-13,7),corner(11,13,7),corner(-31,13,7)],'#503323');
    polygon(c,[front,rear,corner(-31,13,8),corner(11,13,8)],'#aa7042','#322319');
    polygon(c,[corner(11,-13,16),front,corner(11,13,8),corner(11,-13,8)],'#8b5d37');
    polygon(c,[corner(-31,-13,16),rear,corner(-31,13,8),corner(-31,-13,8)],'#875936');
    const canopy=[[-14,16],[-12,30],[-8,36],[0,38],[8,36],[12,30],[14,16]];
    const weather=['#978e6d','#cfbd8e','#d9cda7','#bcab84','#a89772','#867858'];
    for(let i=0;i<canopy.length-1;i++){
      const [s,z]=canopy[i],[t,h]=canopy[i+1];
      const seam=[corner(-31,s,z),corner(12,s,z),corner(12,t,h),corner(-31,t,h)];
      polygon(c,seam,damaged?'#695c50':weather[i],'#594d3b',.55);
    }
    for(const a of [-31,12]){
      const face=canopy.map(([s,z])=>corner(a,s,z));
      polygon(c,face,a>0?'#8d7955':'#9e8761','#564632',.8);
      polygon(c,[corner(a,-8,16),corner(a,-6,30),corner(a,6,30),corner(a,8,16)],'#463b2b','#b49f7a');
    }
    for(const a of [-25,-12,2,10]){
      line(c,canopy.map(([s,z])=>corner(a,s,z)),a===10?'#f2e2b1':'#6f614978',a===10?1.25:.85);
    }
    for(const side of [-14,14]){
      line(c,[corner(-30,side,13),corner(12,side,13)],'#e3b372',1.4);
      const [lx,ly]=corner(12,side,16);
      ellipse(c,lx,ly,2.7,3.9,'#4a3320');
      ellipse(c,lx,ly,1.65,2.7,'#ffdd83');
    }
    const seat=[corner(10,-11,13),corner(17,-11,13),corner(17,11,13),corner(10,11,13)];
    polygon(c,seat,'#996941');
    line(c,[corner(10,-10,9),corner(34,-6,12)],'#705238',2);
    line(c,[corner(10,10,9),corner(34,6,12)],'#705238',2);
  };
  function wheel(a,s){
    const [wx,wy]=locate(a,s,9.7+bounce*.25);
    c.save();c.translate(wx,wy);c.transform(Math.max(.20,forwardX),forwardY*.53,0,1,0,0);
    ellipse(c,0,0,10.9,11.6,'#24201b');
    ellipse(c,0,0,8.6,9.2,'#68492f');
    ellipse(c,0,0,6.9,7.4,'#3b2d22');
    c.rotate(moving?now*.015:0);
    for(let angle=0;angle<tau;angle+=tau/8){
      line(c,[[Math.cos(angle)*1.7,Math.sin(angle)*1.7],[Math.cos(angle)*8.4,Math.sin(angle)*8.4]],'#bd9668',1.2);
    }
    ellipse(c,0,0,2.3,2.3,'#caa472');
    c.restore();
  }
  function horse(side,i){
    const theme=i?['#a7805d','#6f5137','#4b3728']:['#564430','#3e3327','#2c2520'];
    const wave=phase+i*.85, bodyBob=moving?Math.sin(wave)*1.8:0;
    const body=(a,z,s=0)=>locate(38+a,side+s,z+bodyBob);
    line(c,[body(-12,18),body(-20,12),body(-23,9)],theme[2],2.8);
    for(let leg=0;leg<4;leg++){
      const fore=leg<2,root=fore?8:-9,lateral=leg%2?3:-3;
      const sweep=moving?Math.sin(wave+(fore?0:2.4)+(leg%2?Math.PI:0))*8:fore?1:-1;
      const flex=moving?Math.max(0,Math.sin(wave+leg*1.8))*6:0;
      line(c,[body(root,14,lateral),body(root+sweep*.42,9,lateral),body(root+sweep,2+flex,lateral)],theme[1],2.3);
      line(c,[body(root+sweep-1.2,2+flex,lateral),body(root+sweep+1.5,2+flex,lateral)],'#29221d',2.5);
    }
    polygon(c,[body(-14,16),body(-12,23),body(-4,24),body(5,24),body(9,22),body(13,18),body(9,14),body(-9,14)],theme[0]);
    polygon(c,[body(3,20),body(8,24),body(11,31),body(16,32),body(17,27),body(13,21),body(11,15)],theme[0]);
    polygon(c,[body(10,30),body(15,34),body(19,32),body(23,28),body(22,24),body(17,24),body(14,28)],theme[0]);
    polygon(c,[body(13,33),body(13,37),body(16,34),body(17,37),body(18,33)],theme[2]);
    line(c,[body(11,31),body(7,26),body(5,23),body(2,22)],theme[2],2.6);
    line(c,[body(19,28),body(21,25)],'#e3bc85',.8);
    const [ex,ey]=body(17,31);
    ellipse(c,ex,ey,.83,.65,'#edc591');
    line(c,[body(3,24),body(3,15)],'#d2a361',2.5);
    line(c,[body(12,23),body(7,19),body(3,18)],'#b19468',1.1);
    line(c,[locate(15,side*.55,15),body(20,27)],'#514033',.95);
    ellipse(c,...body(4,19),1.7,1.7,'#f0c477');
  }
  const parts=[{at:locate(-11,0),draw:()=>wagon(bounce)},...[-12,12].flatMap(side=>
    [-25,4].map(a=>({at:locate(a,side),draw:()=>wheel(a,side)}))),
    ...[-10,10].map((side,i)=>({at:locate(38,side),draw:()=>horse(side,i)}))];
  parts.sort((a,b)=>a.at[1]-b.at[1]);
  for(const part of parts)part.draw();
  c.restore();
  if(alert){
    c.save();c.translate(x,y);
    c.fillStyle='#352123';c.fillRect(-30,-57,60,6);
    c.fillStyle='#f47762';c.fillRect(-29,-56,58*Math.max(0,hp),4);
    c.restore();
  }
}

