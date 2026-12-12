import { jesterCardSuits } from './map-hero-roles.js';
import { circle,energyTail,fillOval,lowPowerEffects,path,TAU,unit } from './map-vfx-drawing.js';

const gold='#eac178', rose='#fa87bc', lilac='#bc8dff', ink='#241933';
const symbols={spade:'♠',heart:'♥',diamond:'♦',club:'♣'};
const headings=[1,.73,.10,-.62,-1,-.73,-.10,.62];
const outfits=[null,['#241832','#763650'],['#322032','#864b5c'],['#352149','#884367'],
  ['#422749','#a2476f'],['#512854','#a7557f'],['#4f255b','#ba6097']];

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

export function paintJester(c,{facing=8,action='idle',frame=0,size=1,time=0,reduced=false,gait,appearance,roulette,effects=true,readyStance=false}={}){
  const direction=(Math.round(facing/8)+8)%8, lateral=headings[direction], rear=direction>=5;
  const side=Math.abs(lateral), forward=Math.sin(direction*TAU/8);
  const walking=action==='walk';
  const motion=gait?.phase??frame*TAU/6;
  const stride=walking?Math.sin(motion)*(gait?.amp??1):0;
  const casting=action==='attack'||action==='skill', release=casting?Math.sin(Math.min(1,frame/7)*Math.PI):0;
  const wind=reduced?0:Math.sin(time/184);
  const trim=appearance?.mythicLight?.primary??appearance?.body?.trim??gold;
  c.save();c.scale(size,size);c.lineJoin='round';c.lineCap='round';
  const leg=sign=>{
    const phase=sign*stride;
    const x=sign*(4+side*2), toe=x+lateral*(5+phase*8), lift=Math.max(0,phase)*7;
    const ankle=-4+phase*forward*4-lift;
    const knee=x+lateral*(2+phase*4);
    path(c,[[x-3.5,-32],[x+3.5,-32],[knee+3,-19],[toe+2,ankle],[toe-3.3,ankle+1],[knee-3,-18]],'#292035',.8,sign===1?'#572956':'#3d305e');
    for(let y=-18;y<ankle-2;y+=4)path(c,[[knee+(toe-knee)*(y+19)/Math.max(2,ankle+19)-2,y],[knee+(toe-knee)*(y+19)/Math.max(2,ankle+19)+2,y+1]],'#a35987',.7);
    path(c,[[toe-3,ankle-4],[toe+2,ankle-3],[toe+lateral*6,ankle],[toe+lateral*8,ankle-1],[toe+lateral*5,ankle+4],[toe-3,ankle+3]],'#b47b71',.8,'#24192f');
    fillOval(c,toe+lateral*7,ankle-1,1.4,1.4,trim);
  };
  const far=(lateral+forward*.35)>0?-1:1;
  leg(far);
  for(const sign of [-1,1]){
    const x=sign*7, tail=x-lateral*(3+Math.abs(stride)*4)+wind*2;
    path(c,[[x-6,-51],[x+4,-53],[tail+5,-28],[tail+1,-18+sign*stride*3],[tail-4,-23],[x-8,-40]],'#be775a',.78,sign===1?'#5b2350':'#3c234f');
    for(let n=0;n<3;n++){
      const yy=-40+n*5,xx=x+(tail-x)*n/3;
      path(c,[[xx,yy-2],[xx+2,yy],[xx,yy+3],[xx-2,yy]],trim,.45,sign===1?'#d06084':'#89447e');
    }
  }
  leg(-far);
  const torso=lateral*(readyStance?3:2.2), waist=-44;
  const arm=(sign)=>{
    const shoulder=torso+sign*(10+side*2);
    const wrist=shoulder+lateral*(6+release*10+stride*sign*6)+sign*3;
    const wy=-45-(sign===-1?release*11:release*13)+sign*stride*3;
    path(c,[[shoulder,-66],[shoulder+sign*4,-64],[wrist+2,wy-3],[wrist-2,wy+2],[shoulder-sign*4,-58]],'#362141',.8,sign===1?'#7f345e':'#49305e');
    path(c,[[wrist-3,wy-5],[wrist+3,wy-2],[wrist-1,wy+1]],trim,1,'#432537');
    fillOval(c,wrist,wy,2.1,2.3,'#efc5b5');
    if(sign===-1||casting)paintJesterCard(c,wrist+lateral*3,wy-2,.57+release*.22,lateral*.85,jesterCardSuits[frame%4],rear);
  };
  arm(far);
  const [cloth,metal]=outfits[appearance?.body?.tier]??outfits[1];
  const coat=c.createLinearGradient(-14,-67,14,-46);
  coat.addColorStop(0,appearance?.body?.cloth??cloth);coat.addColorStop(.43,appearance?.body?.metal??metal);coat.addColorStop(1,'#38234f');
  path(c,[[torso-11,-66],[torso-6,-71],[torso+7,-71],[torso+12,-63],[8,waist],[-8,waist]],trim,.83,coat);
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    const xx=torso*.5+(col-1)*5+(row%2)*1.5, yy=-62+row*5;
    path(c,[[xx,yy-3],[xx+2.5,yy],[xx,yy+3],[xx-2.5,yy]],'#e08b8955',.37,(row+col)%2?'#a64361':'#4e2a63');
  }
  path(c,[[-8,waist-1],[8,waist-3],[9,waist],[0,waist+2],[-8,waist+2]],'#bb844f',.65,'#291d36');
  fillOval(c,torso,-45,2,1.4,trim);
  arm(-far);
  for(let n=-1;n<=1;n++){
    const off=n*(3.2+side*1.3);
    path(c,[[torso+off-3,-72],[torso+off+3,-72],[torso+off,-66]],trim,.7,n%2?'#50235e':'#963754');
    fillOval(c,torso+off,-66,1.2,1.3,trim);
  }
  const head=torso+lateral*.8;
  fillOval(c,head,-81,8-side*1.1,9,'#be8290');
  if(!rear){
    path(c,[[head-7,-85],[head+6,-86],[head+7+lateral*2,-81],[head+4,-75],[head,-72],[head-5,-75],[head-7,-80]],'#a26374',.63,'#f4d2c5');
    for(const sign of [-1,1]){
      if(side>.86&&sign===-Math.sign(lateral))continue;
      const ex=head+lateral*2.7+sign*2.7;
      path(c,[[ex-1.8,-82],[ex+.7,-82.5],[ex+1.6,-81.7]],'#3d2845',.85);
      fillOval(c,ex,-81,1,.7,'#6c284c');
      const mx=ex-.2,my=-78.6;
      if(sign>0){
        const star=Array.from({length:10},(_,i)=>{const a=i*TAU/10-Math.PI/2,r=i%2?.65:1.55;return [mx+Math.cos(a)*r,my+Math.sin(a)*r];});
        path(c,star,'#d49842',.35,'#f6c467');
      }else{
        c.beginPath();c.moveTo(mx,my-1.7);c.bezierCurveTo(mx+3,my+1,mx-1,my+3,mx-1,my+.8);c.closePath();
        c.fillStyle='#ab3979';c.fill();
      }
    }
  }
  const hair=c.createLinearGradient(head-5,-97,head+8,-77);
  hair.addColorStop(0,'#422453');hair.addColorStop(.55,'#793261');hair.addColorStop(1,'#b84874');
  path(c,[[head-7,-77],[head-9,-85],[head-6,-93],[head+.5,-95],[head+8,-92],[head+9,-86],[head+7,-79],[head+5,-84],[head+1,-87],[head-2,-83],[head-4,-85]],'#4d2947',.7,hair);
  if(rear)path(c,[[head-7,-83],[head+6,-88],[head+7,-78],[head+1,-73],[head-6,-78]],'#652854',.88,hair);
  path(c,[[head-6,-89],[head-2,-93],[head+5,-91],[head+7,-87]],'#cd6f93',.85);
  if(effects){
    const wheelX=-(side>.2?Math.sign(lateral):1)*28, wheelY=-72+wind*2.6;
    paintJesterWheel(c,wheelX,wheelY,.66+release*.09,time,reduced,roulette);
    if(!reduced)for(let n=0;n<3;n++)fillOval(c,wheelX+Math.cos(n*2+time/222)*12,wheelY+Math.sin(n*2+time/222)*12,.9,.9,n%2?lilac:rose);
  }
  c.restore();
}

export function paintJesterPortrait(c,x,y,size){
  c.save();c.beginPath();c.rect(x,y,size,size);c.clip();c.translate(x+size*.5,y+size*2.06);
  paintJester(c,{facing:16,size:size/53,reduced:true,effects:false});c.restore();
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
