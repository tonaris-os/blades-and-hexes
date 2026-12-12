import { jesterCardSuits } from './map-hero-roles.js';
import { circle,energyTail,fillOval,lowPowerEffects,path,TAU,unit } from './map-vfx-drawing.js';

const gold='#eac178', rose='#fa87bc', lilac='#bc8dff', ink='#241933';
const symbols={spade:'♠',heart:'♥',diamond:'♦',club:'♣'};

export function paintJesterCard(c,x,y,size,angle,suit='diamond',back=false){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  const color=['heart','diamond'].includes(suit)?'#b92864':'#4c2576';
  path(c,[[-5,-8],[4.5,-8],[5.5,-6.7],[5.5,7],[-4.5,8],[-5.5,6],[-5.5,-7]],gold,.65,back?'#632953':'#fff0df');
  path(c,[[-3.9,-6.2],[3.9,-6.2],[3.9,6.2],[-3.9,6.2],[-3.9,-6.2]],back?'#f4a5cf':'#dcadbc',.48);
  c.fillStyle=back?'#fce0ad':color;c.font='bold 9px serif';c.textAlign='center';c.textBaseline='middle';
  c.fillText(back?'♦':symbols[suit]??'♦',0,.6);
  c.restore();
}

export function paintJesterWheel(c,x,y,size,time,reduced=false,number,spirit=true){
  c.save();c.translate(x,y);c.scale(size,size);
  const turn=reduced?0:time*.003*(number?2:1);
  if(spirit){
    const tilt=reduced?0:Math.sin(time/170)*2;
    path(c,[[0,-10],[-6,-14],[-10,-22],[-16,-18],[-13,-11],[-7,-7]],gold,1,'#732c66');
    path(c,[[1,-9],[5,-15],[10,-21+tilt],[17,-18+tilt],[12,-10],[8,-5]],gold,1,'#383268');
    fillOval(c,-16,-18,2.3,2.3,gold);fillOval(c,17,-18+tilt,2,2,gold);
  }
  fillOval(c,0,1,13,12,'#1b1128');
  circle(c,0,0,12,gold,1.6);
  for(let i=0;i<8;i++){
    const a=turn+i*TAU/8;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,10.6,a,a+TAU/8-.055);c.closePath();
    c.fillStyle=['#602957','#342359','#9b3b6a','#51366f'][i%4];c.fill();
    fillOval(c,Math.cos(a+.3)*9,Math.sin(a+.3)*9,.6,.6,gold);
  }
  if(spirit&&!number){
    fillOval(c,0,1,7.6,7.3,'#f0c9b8');
    fillOval(c,-2.8,-.8,1,1.6,ink);fillOval(c,2.8,-.8,1,1.6,ink);
    c.beginPath();c.moveTo(-5,2);c.quadraticCurveTo(0,5,5,2);c.quadraticCurveTo(0,10,-5,2);
    c.fillStyle=ink;c.fill();
    path(c,[[-3.3,3.4],[0,4.5],[3.3,3.4]],'#fff1d7',.85);
  }else{
    fillOval(c,0,0,6,6,ink);
    if(number){c.textAlign='center';c.textBaseline='middle';c.font='bold 8px sans-serif';c.fillStyle='#fff1d7';c.fillText(String(number),0,.6);}
    else path(c,[[0,-4],[3,0],[0,4],[-3,0],[0,-4]],rose,.8);
  }
  path(c,[[-2,-13],[2,-13],[0,-8]],gold,.5,'#ffbdd6');
  c.restore();
}

export function paintJesterCarnival(c,x,y,time,reduced=false){
  const t=reduced?0:time/800;
  c.save();c.globalAlpha*=.68;
  paintJesterWheel(c,x,y-112,2.15,time,reduced,undefined);
  for(let i=0;i<(reduced?4:8);i++){
    const a=t+i*TAU/(reduced?4:8), px=x+Math.cos(a)*63,py=y-64+Math.sin(a)*31;
    c.beginPath();c.moveTo(x,y-106);c.quadraticCurveTo(x+Math.sin(a)*50,y-22,px,py);
    c.strokeStyle=i%2?'#f08be8':'#b182ff';c.lineWidth=.85;c.stroke();
    paintJesterCard(c,px,py,1.33,a+.3,jesterCardSuits[i%4],Math.cos(a)<0);
  }
  c.restore();
}

export function paintJesterEcho(c,ox,oy,x,y,age,flight=230){
  const t=unit(age/flight), angle=Math.atan2(y-oy,x-ox);
  const curve=Math.sin(t*Math.PI)*15;
  const px=ox+(x-ox)*t-Math.sin(angle)*curve, py=oy+(y-oy)*t-28+Math.cos(angle)*curve;
  if(age>=flight){
    const f=unit((age-flight)/210);
    for(let i=0;i<(lowPowerEffects(c)?3:7);i++){
      const a=i*2.399;fillOval(c,x+Math.cos(a)*f*24,y-28+Math.sin(a)*f*18,1.5,.9,i%2?lilac:rose);
    }
    return;
  }
  if(!lowPowerEffects(c))energyTail(c,px,py,angle,29,3,rose,t);
  paintJesterCard(c,px,py,.83,angle+.3+t*2,'spade');
}
