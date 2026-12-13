import { paintPriestCast, paintSeraphShield } from './map-priest-fx.js';
import { paintArcherCast, paintProjectionPetals } from './map-archer-fx.js';
import { paintAlchemyCast } from './map-alchemist-fx.js';
import { paintNinjaCast } from './map-ninja-fx.js';
import { paintAstralWall,paintMageCast } from './map-mage-fx.js';
import { paintJesterWard } from './map-jester-fx.js';
import { paintJesterCast } from './map-jester-fx.js';
import { paintKnightCast } from './map-knight-fx.js';
import { additive,circle,crescentRibbon,diamond,ease,energyTail,fillOval,glow,ground,lowPowerEffects,path,TAU,unit } from './map-vfx-drawing.js';
import { energyStroke } from './map-skill-impact-art.js';
import { energyTone } from './map-class-vfx-registry.js';
import { paintDemonSlash,paintSamuraiSkillSlash,paintShuraSigil,samuraiScarlet,samuraiViolet } from './map-samurai-art.js';

const core='#fff8e6', iceRim='#a8ebff', PI=Math.PI;
const lerp=(a,b,t)=>a+(b-a)*t;
const polar=(x,y,r,a)=>[x+Math.cos(a)*r,y+Math.sin(a)*r];
const bodiesInFlight=new Set(['dragon','fireArc','fireLine','phoenix','kunai','arrow','flask','ice','spear','orb','talisman','skull']);
const skyBodies=new Set(['rain','blizzard','meteor']);
const actorFields=new Set(['dome','ward','rage','orbit','bubbles','blink','decoy','smoke','whirl','shout','bell']);
const ticks=(effect,now,life)=>effect.pulses.filter(p=>!p.support&&now>=p.at&&now-p.at<life).slice(-4);

function outline(c,sides,x,y,r,tint,turn=0,width=1){
  path(c,Array.from({length:sides+1},(_,i)=>polar(x,y,r,turn+i*TAU/sides)),tint,width);
}

function cross(c,x,y,r,tint,width=1.2){
  path(c,[[x-r*.75,y],[x+r*.75,y]],tint,width);
  path(c,[[x,y-r],[x,y+r]],tint,width);
}

function ray(c,x,y,a,length,width,tint,fill){
  c.save();c.translate(x,y);c.rotate(a);
  path(c,[[-length,0],[3,-width*.45],[width*1.7,0],[3,width*.45]],tint,1.2,fill);
  c.restore();
}

function crescent(c,x,y,a,r,sweep,tint,lit,thickness=6){
  crescentRibbon(c,x,y,a,r,sweep,tint,Math.max(6,thickness*1.42),lit,a/TAU+.5);
}

function fracture(c,x,y,tint,r,seed,lit){
  const points=[];
  for(let i=0;i<6;i++)points.push([x+Math.sin(i*2.17+seed)*r*.31,y-r+i*r*.40]);
  path(c,points,tint,lit?1.6:4.5);
  for(const i of [1,3])path(c,[points[i],[points[i][0]+(i===1?1:-1)*r*.63,points[i][1]+r*.28]],tint,lit?.85:2.1);
}

function shield(c,x,y,w,h,tint,lit){
  c.save();c.translate(x,y);
  path(c,[[-w*.52,-h*.45],[0,-h*.58],[w*.52,-h*.45],[w*.45,h*.13],[0,h*.58],[-w*.45,h*.13]],
    tint,lit?1.6:1,lit?null:'#6a441e96');
  if(lit)cross(c,0,-h*.03,h*.23,core,1.3);
  c.restore();
}

function dome(c,x,y,r,tint,phase,lit){
  const line=nowAngle=>nowAngle+phase;
  c.save();
  if(!lit){
    const fill=c.createLinearGradient(x,y-r,x,y+2);
    fill.addColorStop(0,tint+'3c');fill.addColorStop(1,tint+'06');
    c.beginPath();c.arc(x,y,r,PI,TAU);c.closePath();
    c.fillStyle=fill;c.fill();
  }else{
    circle(c,x,y,r,tint,1.55,PI,TAU);
    c.save();c.beginPath();c.arc(x,y,r-1,PI,TAU);c.closePath();c.clip();
    for(let row=0;row<4;row++)for(let col=-3;col<=3;col++)
      outline(c,6,x+col*18+(row%2)*9,y-r+row*13,10,tint+'42',PI/6,.72);
    c.restore();
  }
  for(let i=0;i<3;i++){
    const a=line(i*TAU/3), side=Math.sin(a);
    shield(c,x+Math.cos(a)*r,y+side*14-14,11+15*Math.abs(side),27,tint,lit);
  }
  c.restore();
}

function crystal(c,x,y,r,tint,lit,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);
  path(c,[[0,-r],[r*.53,-r*.42],[r*.28,r*.28],[-r*.28,r*.28],[-r*.53,-r*.42]],
    tint,lit?1.45:.8,lit?null:tint+'8f');
  if(lit)path(c,[[0,-r],[r*.09,-r*.31],[0,r*.23]],core,.86);
  c.restore();
}

function arrow(c,x,y,a,tint,lit,spiral,trails=true){
  c.save();c.translate(x,y);c.rotate(a);
  ray(c,0,0,spiral?68:44,0,spiral?4.6:3.2,tint,lit?null:tint+'a6');
  if(lit){
    energyStroke(c,[[-65,0],[-25,0],[9,0]],tint,2.35);
    if(trails)for(const side of [-1,1]){
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-27,side*9,-62,side*4);
      c.strokeStyle=side>0?'#9be9aa':tint+'94';c.lineWidth=1;c.stroke();
    }
    if(spiral)for(let lane=0;lane<2;lane++)
      path(c,Array.from({length:15},(_,i)=>[-61+i*4.2,Math.sin(i*.85+lane*PI)*(1.7+i*.29)]),tint,1.1);
  }
  c.restore();
}

function fireWheel(c,x,y,a,t,lit){
  if(lit){
    glow(c,x,y,36,'#FF4500',.74);
    energyTail(c,x-8*Math.cos(a),y-8*Math.sin(a),a,64,8,'#FF4500',t*2);
  }
  c.save();c.translate(x,y);c.rotate(a+t*TAU*3.4);
  if(!lit)fillOval(c,0,0,18,18,'#9e241a');
  else{
    fillOval(c,0,0,17,17,'#FF5216');
    circle(c,0,0,16.2,'#FF8D26',5.6);
    circle(c,0,0,16.5,'#FFF1A3',2.15);
    for(let vane=0;vane<3;vane++){
      c.rotate(TAU/3);
      c.beginPath();c.moveTo(3,-3);
      c.bezierCurveTo(6,-13,12,-15,17,-7);
      c.quadraticCurveTo(11,-9,9,1);c.quadraticCurveTo(6,6,3,-3);
      c.fillStyle='#FFE794';c.fill();
      crescentRibbon(c,0,0,-.62,19,.69,'#FF5412',4.2,true,t);
    }
    fillOval(c,0,0,6.2,6.2,'#FFFFFF');
  }
  c.restore();
}

function meteor(c,x,y,tint,lit){
  c.save();c.translate(x,y);
  if(lit){
    // Layered curved flame strips run opposite the diagonal fall.
    for(let i=0;i<3;i++){
      const w=12+i*4,shoot=i*8;
      const tail=c.createLinearGradient(0,0,42+shoot,-105+shoot);
      tail.addColorStop(0,i===0?core:'#ffac62');tail.addColorStop(.46,i===0?'#ffad65a0':'#ff673c78');tail.addColorStop(1,'#ff552400');
      c.beginPath();c.moveTo(-w,4);c.quadraticCurveTo(7,-55,51+shoot,-113+shoot);
      c.quadraticCurveTo(13,-38,w,2);c.closePath();c.fillStyle=tail;c.fill();
    }
    glow(c,0,1,34,tint,.63);
    glow(c,-3,2,12,core,.76);
  }else path(c,[[-12,5],[-14,-7],[-3,-14],[10,-11],[13,1],[6,12],[-5,13]],tint,1.3,'#703625');
  c.restore();
}

function flask(c,x,y,a,tint,lit){
  c.save();c.translate(x,y);c.rotate(a);
  path(c,[[-3,-12],[3,-12],[3,-5],[8,3],[6,8],[-6,8],[-8,3],[-3,-5]],lit?core:tint,lit?1.15:.95,lit?null:tint+'9b');
  if(lit)path(c,[[-5,3],[5,3]],tint,.85);
  c.restore();
}

function eyeMask(c,x,y,r,tint,lit,lion){
  c.save();c.translate(x,y);c.scale(r,r);
  const points=lion?[[-28,-10],[-21,-19],[-12,-17],[0,-24],[14,-16],[23,-20],[30,-8],[22,13],[9,20],[-11,19],[-25,12]]:
    [[-29,-18],[-19,-12],[-12,-18],[0,-15],[12,-18],[20,-12],[29,-18],[22,12],[12,22],[-12,22],[-22,12]];
  path(c,points,tint,1.35,lit?null:lion?'#663a1be0':'#321c41e0');
  for(const s of [-1,1]){
    path(c,[[s*4,-3],[s*15,-7],[s*12,1]],lit?core:tint,1.05,lit?core:'#100e14');
    path(c,[[s*4,13],[s*10,3],[s*13,12]],tint,1.1,lit?core:'#1b0e15');
  }
  path(c,[[-13,13],[0,17],[13,13]],tint,1.05);
  c.restore();
}

function projectile(c,profile,x,y,a,t,pulse,lit,quality=2){
  const {body,tint,flavor}=profile;
  const wheel=body==='kunai'&&flavor==='fire', tone=energyTone(profile)??tint;
  const demon=profile.role==='samurai';
  if(lit&&!wheel&&body!=='fireArc'){
    const broad=body==='dragon'||body==='spear'||flavor==='fang';
    const length=broad?66:body==='arrow'||body==='rain'?49:34;
    if(body!=='rain'||quality>0||pulse%2===0)
      energyTail(c,x-4*Math.cos(a),y-4*Math.sin(a),a,length,broad?7:4.7,tone,t*1.6+pulse*.15);
    if(body!=='rain')glow(c,x,y,broad?27:21,tone,.48);
  }
  if(body==='arrow'||body==='rain'||body==='spear'){
    arrow(c,x,y,a,tint,lit,flavor==='spiral'||body==='spear',quality>0||body!=='rain');
  }else if(body==='flask'){
    if(lit)for(let i=0;i<4;i++){
      const [px,py]=polar(x,y,11+(i+1)*5,a+PI+(i%2?1:-1)*.27);
      circle(c,px,py,2.4+i%2,tint,1);
      if(i<2)glow(c,px,py,7,tint,.57);
    }
    flask(c,x,y,a+t*TAU*.84,tint,lit);
  }else if(body==='ice'||body==='blizzard'){
    crystal(c,x,y,12,tint,lit,a+PI/2);
    if(lit)path(c,[polar(x,y,25,a+PI),[x,y]],tint,1.1);
  }else if(body==='dragon'){
    c.save();c.translate(x,y);c.rotate(a);
    if(lit){
      for(let i=0;i<3;i++)
        path(c,Array.from({length:15},(_,j)=>[-73+j*5,Math.sin(j*.64+t*8+i*.4)*(7+i*2)]),i===0?core:tint,i===0?1.6:2.3);
    }
    path(c,[[-9,-7],[-13,-15],[-4,-8],[5,-9],[12,-5],[21,0],[12,3],[5,9],[-4,6]],tint,1.25,lit?null:'#347786af');
    if(lit)path(c,[[4,-3],[9,-1]],core,1.8);
    c.restore();
  }else if(body==='phoenix'){
    c.save();c.translate(x,y);c.rotate(a);
    const flap=Math.sin(t*19+pulse)*6;
    for(const s of [-1,1])path(c,[[11,0],[1,s*(10+flap)],[-19,s*(20+flap)],[-16,s*5],[-26,s*9],[-12,0]],tint,lit?1.7:1.1,lit?null:'#f65018a3');
    if(lit)path(c,[[-35,0],[-14,-1],[11,0]],core,1.2);
    c.restore();
  }else if(wheel){
    fireWheel(c,x,y,a,t,lit);
  }else if(body==='fireArc'){
    const radius=flavor==='fireCrescent'?56:31,width=flavor==='fireCrescent'?19:11;
    if(demon){if(!lit)paintDemonSlash(c,x-8,y,a,radius,1.9,width,t,quality===0);}
    else crescent(c,x-8,y,a,radius,1.9,tone,lit,width);
    if(lit)glow(c,x,y,29,tone,.48);
  }else if(body==='orb'){
    fillOval(c,x,y,lit?6.4:8.7,lit?5.4:7.4,lit?'#FFFFFF':tint,a);
  }else if(body==='talisman'||body==='skull'){
    if(body==='talisman'){
      c.save();c.translate(x,y);c.rotate(a);
      path(c,[[-13,-5],[12,-7],[15,-4],[11,6],[-12,8]],tint,1.1,lit?'#FFB736':'#ad5729');
      if(lit){
        path(c,[[-10,-4],[13,-5],[8,-1],[-10,0]],null,1,'#FFFFFF');
        path(c,[[-6,2],[-2,-4],[-1,5],[2,-2],[6,1]],'#9b311b',1.55);
      }
      c.restore();
    }else eyeMask(c,x,y,.34,tint,lit,false);
    if(lit)path(c,[polar(x,y,26,a+PI),[x,y]],tint,2);
  }else{
    ray(c,x,y,a,flavor==='fang'?62:flavor==='venom'?20:27,flavor==='fang'?7:4,tint,lit?null:demon?'#48123cc9':tint+'b0');
    if(demon&&!lit)paintDemonSlash(c,x-12,y,a,25,1.25,6,t,quality===0);
    if(lit)path(c,[polar(x,y,flavor==='fang'?72:40,a+PI),[x,y]],demon?samuraiScarlet:core,1.05);
  }
}

function aimFor(effect,project){
  const target=effect.aimTarget??effect.target??effect.origin;
  const [ox,oy]=project(effect.origin.x,effect.origin.y);
  let [tx,ty]=project(target.x,target.y);
  if(tx===ox&&ty===oy&&effect.direction)[tx,ty]=project(effect.origin.x+effect.direction.x,effect.origin.y+effect.direction.y);
  return Math.atan2(ty-oy,tx-ox);
}

function originPath(effect,project,flight,lane,lift=0){
  const [ox,oy]=project(effect.origin.x,effect.origin.y);
  const aim=effect.aimTarget??effect.target??effect.origin;
  const target=aim.x===effect.origin.x&&aim.y===effect.origin.y&&effect.direction&&effect.range?
    {x:effect.origin.x+effect.direction.x*effect.range,y:effect.origin.y+effect.direction.y*effect.range}:aim;
  const [tx,ty]=project(target.x,target.y);
  const a=Math.atan2(ty-oy,tx-ox), arch=Math.sin(PI*flight);
  const y=lerp(oy,ty,flight)+Math.cos(a)*lane*arch*.55;
  return [lerp(ox,tx,flight)-Math.sin(a)*lane*arch,y-25-lift*arch,a,y];
}

export function skyStrikePoint(effect,index){
  const at=effect.aimTarget??effect.target??effect.origin;
  const scatter=[[0,0],[-.42,.34],[.43,-.31]][index%3];
  return {x:at.x+scatter[0],y:at.y+scatter[1]};
}

export function visitFlyingBodies(e,profile,line,project,visit){
  if(!bodiesInFlight.has(profile.body))return false;
  const {flavor,body}=profile;
  const count=flavor==='fire'||flavor==='threeBirds'||flavor==='waves'||flavor==='swift'?3:flavor==='shock'?5:1;
  const step=count===5?34:count>1?(e.hitInterval??112):0;
  const flight=Math.max(36,line.impact-line.release||(body==='flask'?228:140));
  for(let i=0;i<count;i++){
    const p=(line.elapsed-i*step)/flight;
    if(p<0||p>1.16)continue;
    const lane=count===1?0:count===9?(i%3-1)*14+(i%2?3:-3):(i-(count-1)/2)*15;
    visit(originPath(e,project,unit(p),lane,body==='flask'?44:0),p,i);
  }
  return true;
}

function impactPoints(e,now,life){
  if(e.basic)return [e.hitAt,e.followHit].filter(at=>at!=null&&now>=at&&now<at+life)
    .map(at=>({at,index:at===e.followHit?1:0,targets:[e.target]}));
  return ticks(e,now,life);
}

function links(c,points,tint,lit){
  const max=points.length-1;
  for(let j=0;j<max;j++){
    const [x,y]=points[j], [tx,ty]=points[j+1];
    const length=Math.hypot(tx-x,ty-y);
    const count=Math.max(2,Math.min(18,Math.floor(length/8)));
    for(let i=0;i<count;i++){
      const q=(i+.5)/count, angle=Math.atan2(ty-y,tx-x);
      c.beginPath();c.ellipse(lerp(x,tx,q),lerp(y,ty,q),4.2,i%2?2.8:1.8,angle,0,TAU);
      c.strokeStyle=lit?tint:'#55371f';c.lineWidth=lit?1.1:2.5;c.stroke();
    }
  }
}

function lightning(c,from,to,seed,tint,lit,broad=false){
  const [x,y]=from,[tx,ty]=to, a=Math.atan2(ty-y,tx-x), points=[[x,y]];
  for(let i=1;i<9;i++){
    const t=i/9,k=Math.sin(i*9.11+seed)*(broad?17:10)*Math.sin(t*PI);
    points.push([lerp(x,tx,t)-Math.sin(a)*k,lerp(y,ty,t)+Math.cos(a)*k]);
  }
  points.push([tx,ty]);
  path(c,points,lit?core:tint,lit?(broad?3.2:1.65):(broad?11:5.2));
  if(lit)for(const i of [2,4,6])
    path(c,[points[i],polar(...points[i],12,a+i*.81),polar(...points[i],25,a+i*.83)],tint,1.05);
}

function mist(c,x,y,r,tint,t){
  c.save();c.globalAlpha*=.58;
  for(let i=0;i<6;i++){
    const a=i*2.399+2*t;
    glow(c,x+Math.cos(a)*r*.79,y+Math.sin(a)*r*.26-t*10,r*.43+i%2*5,tint,.42);
  }
  c.restore();
}

function bell(c,x,y,t,tint,lit){
  c.save();c.translate(x,y);c.rotate(Math.sin(t*16)*.12*(1-t));
  c.beginPath();c.moveTo(-25,10);
  c.quadraticCurveTo(-15,4,-15,-11);c.quadraticCurveTo(-15,-30,0,-32);
  c.quadraticCurveTo(15,-30,15,-11);c.quadraticCurveTo(15,4,25,10);c.quadraticCurveTo(0,15,-25,10);
  c.strokeStyle=tint;c.lineWidth=lit?2.1:1.4;c.stroke();
  if(!lit){c.fillStyle='#cca36567';c.fill();}
  if(lit){circle(c,0,-35,3,core,1.4);path(c,[[0,11],[0,19]],core,1.4);diamond(c,0,20,4,tint);}
  c.restore();
}

function groundShape(c,kind,r,q,tint){
  const spin=q*1.9;
  circle(c,0,0,r,tint,1.15);
  if(kind==='ring'||kind==='wind'||kind==='water'||kind==='smoke'){
    for(let i=0;i<3;i++)circle(c,0,0,r*(.35+i*.22),tint+(kind==='water'?'ab':'96'),i===2?1.65:.8,spin+i,spin+i+TAU*.78);
  }else if(kind==='fault'||kind==='stone'){
    const n=kind==='fault'?8:6;
    for(let i=0;i<n;i++){
      const a=i*TAU/n+spin*.16;
      const points=[polar(0,0,r*.13,a),polar(0,0,r*.44,a+.11),polar(0,0,r*.67,a-.06),polar(0,0,r*.98,a+.02)];
      path(c,points,tint,i%2?1.4:2.2);
      path(c,[points[1],polar(0,0,r*.59,a+.34)],tint,.8);
    }
  }else if(kind==='star'){
    for(const shift of [0,PI])outline(c,3,0,0,r*.87,tint,shift-PI/2,1.05);
    circle(c,0,0,r*.57,tint,.9);
  }else if(kind==='rosette'){
    for(let i=0;i<8;i++){
      const a=i*TAU/8, center=polar(0,0,r*.45,a);
      circle(c,...center,r*.35,tint,.77);
    }
    cross(c,0,0,r*.52,tint,1);
  }else if(kind==='net'){
    for(let i=-3;i<=3;i++){
      const u=i/4, k=Math.sqrt(1-u*u)*r;
      path(c,[[u*r,-k],[u*r,k]],tint,.86);
      path(c,[[-k,u*r],[k,u*r]],tint,.86);
    }
  }else if(kind==='pool'){
    for(let i=0;i<7;i++){
      const [x,y]=polar(0,0,r*(.15+i%3*.20),spin+i*2.4);
      circle(c,x,y,2+q*5,tint+'c0',.82);
    }
  }else{
    outline(c,6,0,0,r*.85,tint,spin*.7,1.06);
    outline(c,6,0,0,r*.59,tint,spin*.7+PI/6,.8);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      diamond(c,...polar(0,0,r*.89,a),2.2,tint);
    }
  }
}

export function paintClassGround(c,e,profile,project,now){
  if(['silverWall','lifeWall','shadowBind','shieldQuake','fang'].includes(profile.flavor))return;
  const elapsed=now-(e.release??e.releaseAt), windup=(e.release??e.releaseAt)-(e.starts??e.time);
  const end=e.trapDuration?Math.max(1,e.ends-(e.release??e.releaseAt)):profile.ground==='pool'?1700:900;
  if(elapsed<-windup||elapsed>=end)return;
  const field=e.kind==='pool'||e.kind==='target'&&['fracture','column','lightning'].includes(profile.body);
  const at=e.meleeRadius?(e.contactOrigin??e.aimTarget??e.target):field?(e.aimTarget??e.target):e.origin;
  const [x,y]=project(at.x,at.y);
  if(e.basic&&e.role==='greatsword'&&e.bladeBeat==='chop'&&now>=e.hitAt&&now<e.hitAt+320){
    const [px,py]=project(e.target.x,e.target.y), t=unit((now-e.hitAt)/320);
    ground(c,px,py,ctx=>{
      ctx.globalAlpha*=.66*(1-t);
      circle(ctx,0,0,9+33*ease(t),'#91e8f4',2.25*(1-t));
      circle(ctx,0,0,5+20*ease(t),'#ffe7b3',1.2*(1-t));
    });
  }
  const reach=e.meleeRadius??e.radius;
  const edge=reach?project(at.x+reach*Math.SQRT1_2,at.y+reach*Math.SQRT1_2):null;
  const base=edge?Math.max(21,Math.min(154,Math.abs(edge[0]-x))):(e.basic?22:38);
  const q=elapsed<0?unit(1+elapsed/Math.max(1,windup)):ease(elapsed/Math.min(560,end));
  const fade=elapsed<0?.22+.40*q:e.trapDuration?.36+.30*unit((end-elapsed)/650):.76*(1-elapsed/end);
  const radius=base*(elapsed<0?.53+.43*q:.76+q*.28);
  if(e.meleeRadius){
    const segments=lowPowerEffects(c)?16:32, points=[];
    const expansion=elapsed<0?.85+.15*q:.88+.12*q;
    for(let i=0;i<=segments;i++){
      const theta=i*TAU/segments, length=e.meleeRadius*expansion;
      points.push(project(at.x+Math.cos(theta)*length,at.y+Math.sin(theta)*length));
    }
    c.save();c.globalAlpha*=fade*.72;
    path(c,points,profile.tint,elapsed<0?1.1:2.2);
    c.restore();
  }
  ground(c,x,y,ctx=>{
    ctx.globalAlpha*=fade;
    if(['pool','fault','smoke'].includes(profile.ground))glow(ctx,0,0,radius,profile.tint,profile.ground==='pool'?.32:.17);
    additive(ctx,layer=>groundShape(layer,profile.ground,radius,q,profile.tint));
    if(profile.body==='dual')additive(ctx,layer=>groundShape(layer,'hex',radius*.87,-q,'#ff946b'));
  });
}

export function paintClassBody(c,e,profile,line,project,actor,now,lit,quality=2,pose){
  if(profile.role==='priest'&&e.style?.startsWith('seraph')){
    if(!lit)paintPriestCast(c,e,line,project,now,quality,actor);
    return;
  }
  if(profile.role==='archer'&&(e.style?.startsWith('projection')||e.fx==='projectionArrow')){
    if(!lit)paintArcherCast(c,e,line,project,now,quality,actor);
    return;
  }
  if(profile.role==='alchemist'&&(e.style?.startsWith('alchemy')||e.fx==='automail')){
    if(!lit)paintAlchemyCast(c,e,line,project,now,quality);
    return;
  }
  if(profile.role==='ninja'&&e.style?.startsWith('chakra')){
    if(!lit)paintNinjaCast(c,e,line,project,now,quality);
    return;
  }
  if(profile.role==='mage'&&(e.style?.startsWith('astral')||e.fx==='astralBeam'||e.style==='chainbolt')){
    if(!lit)paintMageCast(c,e.fx==='astralBeam'?{...e,style:e.fx}:e,line,project,now,quality);
    return;
  }
  if(profile.role==='jester'){if(!lit)paintJesterCast(c,e,line,project,now,quality);return;}
  if(profile.role==='knight'&&['silverWall','lifeWall','shadowBind','shieldQuake','fang','silverThrow','ironRush','silverCross','silverStorm'].includes(profile.flavor)){
    if(!lit)paintKnightCast(c,e,profile,line,project,now,quality===0);
    return;
  }
  const {body,tint,flavor}=profile;
  const {elapsed,release,impact}=line;
  const {x:ax,y:ay}=e.contactOrigin??actor??e.origin;
  const [x,y]=project(ax,ay);
  const target=e.aimTarget??e.target??e.origin;
  const [tx,ty]=project(target.x,target.y);
  const a=aimFor(e,project);
  const greatswordBeat=profile.role==='greatsword'&&(e.bladeBeat??({crystalChop:'chop',crystalThrust:'thrust',crystalSpin:'sweep',crystalRise:'rise',crystalPressure:'chop'}[flavor]));
  const age=unit(elapsed/780), q=ease(age);
  c.save();c.lineJoin='round';c.lineCap='round';
  if(elapsed<0){
    if(lit){
      const end=polar(x,y-26,profile.body==='flask'?13:20,a);
      glow(c,...end,7+line.warmup*19,tint,.19+line.warmup*.4);
      if(profile.body==='arrow')ray(c,...end,a,13+line.warmup*12,2.4,tint);
    }
    c.restore();return;
  }
  if(bodiesInFlight.has(body)){
    visitFlyingBodies(e,profile,line,project,([px,py,d],p,i)=>{
      c.save();c.globalAlpha*=p>1?unit((1.16-p)/.16):.97;
      projectile(c,profile,px,py,d,unit(p),i,lit,quality);
      c.restore();
    });
  }else if(skyBodies.has(body)){
    c.globalAlpha*=.93;
    const count=body==='meteor'?3:body==='rain'?24:12;
    for(let i=0;i<count;i++){
      if(quality===0&&(body==='rain'||body==='blizzard')&&i%2)continue;
      const targetIndex=body==='meteor'?i:Math.floor(i/4), interval=e.hitInterval??112;
      const a0=i*2.399, r=body==='meteor'?i*9:9+(i%5)*6;
      const meteorAt=body==='meteor'?skyStrikePoint(e,i):null;
      const [sx,sy]=meteorAt?project(meteorAt.x,meteorAt.y):[tx+Math.cos(a0)*r,ty+Math.sin(a0)*r*.5];
      const deadline=impact+targetIndex*interval+(body==='meteor'?0:(i%4)*17);
      const p=unit(1+(now-deadline)/230);
      if(p<=0||now-deadline>145)continue;
      const py=sy-(1-p)*(body==='meteor'?178:116),px=sx+(1-p)*(body==='meteor'?75:26);
      c.save();c.globalAlpha*=unit((deadline+145-now)/115);
      if(body==='meteor')meteor(c,px,py,tint,lit);
      else if(lit||quality||body!=='rain')projectile(c,profile,px,py,1.82,p,i,lit,quality);
      c.restore();
    }
    if(body==='blizzard'&&lit&&now>impact-160){
      const frost=unit((now-impact+160)/160)*(1-unit((now-impact-245)/500));
      c.save();c.globalAlpha*=frost*.69;
      const radius=46+7*Math.sin(elapsed/225);
      outline(c,6,tx,ty-37,radius,iceRim,PI/6,2.1);
      outline(c,6,tx,ty-37,radius*.8,tint+'8e',PI/6,1);
      for(let i=0;i<6;i++){
        const [px,py]=polar(tx,ty-38,radius,i*TAU/6+PI/6);
        crystal(c,px,py,9,tint,true,i*TAU/6);
      }
      c.restore();
    }
  }else if(body==='shieldThrow'||body==='hammerReturn'){
    const count=body==='shieldThrow'?1:5, span=540;
    for(let i=0;i<count;i++){
      const p=(elapsed-i*112)/span;
      if(p<0||p>1)continue;
      const far=Math.sin(p*PI), bend=Math.sin(p*TAU)*30;
      const [ox,oy]=project(e.origin.x,e.origin.y);
      const px=lerp(ox,tx,far)-Math.sin(a)*bend,py=lerp(oy,ty,far)+Math.cos(a)*bend*.57-22;
      if(lit)energyTail(c,px,py,a+(p>.5?PI:0),45,7,tint,p);
      if(body==='shieldThrow'){c.save();c.translate(px,py);c.rotate(p*TAU*2.5);shield(c,0,0,18,25,tint,lit);c.restore();}
      else {c.save();c.translate(px,py);c.rotate(p*TAU*1.6+i);path(c,[[-13,-10],[13,-10],[14,0],[4,3],[3,17],[-3,17],[-4,3],[-14,0]],tint,1.3,lit?null:'#575287d9');c.restore();}
      if(lit)for(let j=1;j<=5;j++){
        const b=Math.max(0,p-j*.028), f=Math.sin(b*PI), side=Math.sin(b*TAU)*30;
        glow(c,lerp(ox,tx,f)-Math.sin(a)*side,lerp(oy,ty,f)+Math.cos(a)*side*.57-22,7,tint,.52-j*.073);
      }
    }
  }else if(body==='chains'){
    const pulse=e.pulses[0];
    if(pulse){
      const t=unit((now-pulse.at)/420);
      const pull=t<.30?1:Math.max(0,1-(t-.30)/.70);
      for(const at of pulse.targets.slice(0,10)){
        const [ex,ey]=project(at.x,at.y),px=lerp(x,ex,pull),py=lerp(y,ey,pull)-15;
        links(c,[[x,y-23],[px,py]],tint,lit);
        path(c,[[px-5,py-3],[px+4,py-3],[px+6,py+2],[px+2,py+5],[px,py+2]],tint,lit?1:2.3);
      }
    }
  }else if(body==='lightning'){
    for(const pulse of impactPoints(e,now,238)){
      c.save();c.globalAlpha*=1-unit((now-pulse.at)/238);
      const struck=pulse.targets.slice(0,5).map(point=>project(point.x,point.y));
      if(flavor==='chain'&&struck.length){
        lightning(c,[x,y-32],[struck[0][0],struck[0][1]-21],pulse.index,tint,lit);
        for(let i=1;i<struck.length;i++)
          lightning(c,[struck[i-1][0],struck[i-1][1]-21],[struck[i][0],struck[i][1]-21],i+now*.02,tint,lit);
      }else for(const [px,py] of struck)
        lightning(c,flavor==='lance'?[x,y-27]:[px+Math.sin(pulse.index)*18,py-155],[px,py-5],pulse.index*3.6,tint,lit,flavor==='lance');
      c.restore();
    }
  }else if(body==='decoy'||body==='smoke'||body==='blink'||body==='ghost'){
    const [ox,oy]=project(e.origin.x,e.origin.y);
    c.globalAlpha*=1-age;
    if(flavor==='archerStep'&&elapsed<270){
      const p=ease(elapsed/250);
      arrow(c,x+Math.cos(a)*(17+61*p),y-24+Math.sin(a)*55*p,a,tint,lit,false);
    }
    if(!lit){
      mist(c,ox,oy-11,body==='decoy'?35:26,tint,age);
      if(body==='decoy'){
        path(c,[[ox-7,oy-31],[ox+7,oy-34],[ox+10,oy+1],[ox-8,oy+2]],'#6e4b39',1.2,'#8f624a');
        path(c,[[ox-3,oy-24],[ox-4,oy-8],[ox+2,oy-3]],'#503328',1.2);
      }
      if(flavor==='oni')eyeMask(c,lerp(ox,tx,q),lerp(oy,ty,q)-49,.89,tint,false,false);
    }else{
      if(body!=='decoy'&&body!=='smoke'){
        for(const pulse of impactPoints(e,now,235))for(const point of pulse.targets){
          const [px,py]=project(point.x,point.y);
          const side=pulse.index%2?1:-1;
          c.save();c.globalAlpha*=1-unit((now-pulse.at)/245);
          const slash=flavor==='oni'?'#ff416c':'#B026FF';
          crescentRibbon(c,px-15,py-28,a+side*.82,33,1.30,slash,10,true,unit((now-pulse.at)/245));
          if(flavor!=='oni')crescentRibbon(c,px-10,py-32,a-side*.91,28,1.13,slash,7,true);
          c.restore();
        }
      }
      if(body==='decoy')path(c,[[ox-7,oy-31],[ox+6,oy-33],[ox+10,oy+1]],tint,1.1);
    }
  }else if(body==='lion'){
    if(elapsed<210&&lit)energyTail(c,tx,ty-25,a,Math.min(170,Math.hypot(tx-x,ty-y)+26),7,'#72DFFF',age);
    for(const pulse of impactPoints(e,now,386))for(const point of pulse.targets){
      const [px,py]=project(point.x,point.y), phase=unit((now-pulse.at)/386);
      c.save();c.globalAlpha*=1-phase;
      eyeMask(c,px,py-30,.63+ease(phase)*.49,tint,lit,true);
      if(lit)glow(c,px,py-29,22,tint,.42);
      c.restore();
    }
  }else if(body==='blade'||body==='dash'||body==='ring'||body==='fracture'||body==='hammer'||body==='slam'||body==='whirl'){
    const hammer=body==='hammer'||body==='slam'||body==='whirl', twoHands=hammer||flavor==='eighteen';
    const sam=profile.role==='samurai', knight=profile.role==='knight';
    const r=profile.role==='greatsword'?52:hammer?41:knight?27:30;
    const span=profile.role==='greatsword'?PI*5/6:sam?PI*.78:hammer?PI*.86:PI*.58;
    const follow=e.basic&&e.followHit&&now>=e.followHit-45;
    const bodyElapsed=follow?Math.max(0,now-(e.followHit-45)):elapsed-(twoHands?Math.floor(elapsed/112)*112:0);
    const side=(e.basic?e.side??0:Math.floor(elapsed/112))%2?1:-1;
    if(bodyElapsed<280&&elapsed<(twoHands?Math.max(180,(e.hits??1)*112):320)){
      const phase=pose?pose.swing*.72+pose.settle*.28:unit(bodyElapsed/250);
      c.save();c.globalAlpha*=pose?Math.min(1,pose.swing*4)*(1-pose.settle):1-phase;
      const angle=body==='fracture'?(flavor==='vertical'?PI*.53:a+PI*.37):a+(hammer?side*.60:(sam&&e.basic?side*.48:0));
      const radius=r*(.86+phase*.32);
      if(sam){
        if(!lit&&!e.basic&&!['fangMelee','fireMelee','shuraSpin','duetMelee','shuraSeal'].includes(flavor)){
          paintDemonSlash(c,x,y-24,angle,radius,span,9,phase,quality===0);
          if(flavor==='returnBlade')paintDemonSlash(c,x,y-24,a-.8,r,span,7,phase,true);
        }
      }else if(profile.role==='berserker'){
        const beat=e.basic?e.bladeBeat:null;
        const cross=beat==='axeCross'||flavor==='axeCross'||flavor==='axeJudgment'||flavor==='axeFrost';
        const heading=a+(beat==='axeLeft'?-.52:.45);
        const inner=flavor==='axeFrost'?'#478bb2':'#8d2e25';
        const edge=flavor==='axeFrost'?'#c0eafe':'#ffd496';
        if(lit){
          glow(c,x+Math.cos(heading)*24,y-24,20,edge,.38);
        }else{
          const sweep=flavor==='axeChain'?2.93:2.16;
          crescentRibbon(c,x,y-21,heading,42+phase*11,sweep,inner,13,false,phase);
          crescentRibbon(c,x,y-21,heading,42+phase*11,sweep,edge,2.3,true,phase);
          if(cross){
            crescentRibbon(c,x,y-20,a-.54,40+phase*12,2.2,tint,10,false,phase);
            crescentRibbon(c,x,y-20,a-.54,40+phase*12,2.2,'#ffedb1',1.7,true,phase);
          }
        }
      }else if(greatswordBeat){
        const reverse=greatswordBeat==='rise',down=greatswordBeat==='chop',thrust=greatswordBeat==='thrust';
        const heading=a+(reverse?.65:down?-.92:-.82)+(reverse?-1.65:down?1.95:1.74)*(pose?.swing??1);
        c.save();c.translate(x,y-(down?15:26));c.scale(1,down?1.30:reverse?1.05:.77);
        if(thrust){
          if(!lit)energyStroke(c,[[0,0],[Math.cos(a)*radius,Math.sin(a)*radius]],'#d4f9ed',6);
          else glow(c,Math.cos(a)*radius*.72,Math.sin(a)*radius*.72,16,tint,.4);
        }else{
          const breadth=down?radius*.74:reverse?radius*.91:radius, sweep=down?1.84:reverse?2.16:2.68;
          if(!lit){
            crescentRibbon(c,0,0,heading,breadth,sweep,'#21435f',down?17:14,false,phase);
            crescentRibbon(c,0,0,heading,breadth,sweep,'#7ce6f5',down?13:11,false,phase);
            crescentRibbon(c,0,0,heading+.05,breadth,sweep*.96,'#fff1c6',down?3.3:2.35,true,phase);
          }else glow(c,Math.cos(heading)*breadth*.56,Math.sin(heading)*breadth*.56,down?26:17,tint,.5);
        }
        c.restore();
      }else if(knight&&e.basic&&!lit){
        if(e.bladeBeat==='shieldLead'&&!follow)crescent(c,x,y-28,a,21,1.45,'#9ac6eb',false,9);
        else if(follow)energyStroke(c,[[x,y-24],polar(x,y-24,46,a)],'#c4edff',4);
        else crescent(c,x,y-26,a-.7+(pose?.swing??1)*1.38,32,1.8,'#d6e3ef',false,8);
      }else crescent(c,x+side*(hammer?7:0),y-(body==='slam'?10:24),angle,radius,span,tint,lit,hammer?11:9);
      if(follow&&knight&&lit)energyStroke(c,[[x,y-25],[x+Math.cos(a)*55,y-25+Math.sin(a)*55]],'#fff3bb',5);
      if(sam&&!e.basic&&lit&&phase>.45)glow(c,x+Math.cos(a)*18,y-27,11+phase*5,samuraiViolet,.56);
      if((body==='dash'||flavor==='iai')&&lit)energyTail(c,x+Math.cos(a)*36,y-20,a,68,9,tint,phase);
      if(body==='whirl'&&lit){
        for(let i=0;i<3;i++)crescent(c,x,y-15-i*8,now/100+i*2.1,34+i*5,2.3,tint,true,5);
      }
      c.restore();
    }
    for(const pulse of impactPoints(e,now,320))for(const point of pulse.targets.slice(0,6)){
      const [px,py]=project(point.x,point.y),t=unit((now-pulse.at)/320);
      c.save();c.globalAlpha*=1-t;
      if(profile.role==='berserker'&&!e.basic){
        const [ox,oy]=project(pulse.contactOrigin?.x??ax,pulse.contactOrigin?.y??ay);
        if(lit)glow(c,px,py-15,14+t*16,tint,.46);
        else if(flavor==='axeChain'&&point===pulse.targets[0]){
          for(let i=0;i<2;i++){
            const heading=t*1.25+i*PI+pulse.index*.9;
            crescentRibbon(c,ox,oy-16,heading,35+ease(t)*14,2.75,'#e7663f',9,false,t);
            for(let link=0;link<(quality===0?3:6);link++){
              const [lx,ly]=polar(ox,oy-16,32+ease(t)*14,heading+link*.34);
              outline(c,4,lx,ly,3,'#ffd182',heading+link*.34,1.1);
            }
          }
        }else if(flavor==='axeFrost'||flavor==='axeJudgment'){
          const color=flavor==='axeFrost'?'#9be4ff':'#ff8c45';
          if(point===pulse.targets[0])ground(c,ox,oy,ctx=>circle(ctx,0,0,14+ease(t)*41,color,2.1));
          const shards=quality===0?3:7;
          for(let i=0;i<shards;i++){
            const [sx,sy]=polar(px,py-4,10+ease(t)*22,i*TAU/shards);
            if(flavor==='axeFrost')crystal(c,sx,sy,10*(1-t),color,false,i*.6);
            else diamond(c,sx,sy-t*22,2.5,color);
          }
          if(flavor==='axeFrost')lightning(c,[px+9,py-70],[px,py-6],pulse.at,'#ffdb98',false);
        }else if(flavor==='axeDrain'){
          path(c,[[px,py-20],[(px+ox)*.5,Math.min(py,oy)-27],[ox,oy-26]],'#f96f78',2.6);
          diamond(c,lerp(px,ox,t),lerp(py-20,oy-26,t),3,'#ffb1a0');
        }else if(flavor==='axeCross'){
          const angles=pulse.index===1?[-.84,.84]:[-.84];
          c.save();c.translate(px,py-25);c.rotate(a*.28);
          for(const angle of angles){
            const reach=22+ease(t)*10;
            const slash=[polar(0,0,reach,angle+PI),[0,0],polar(0,0,reach,angle)];
            energyStroke(c,slash,'#8c2728',9.4*(1-t)+2);
            path(c,slash,'#fff0c9',1.55);
          }
          c.restore();
        }else if(flavor==='axeFlurry'){
          const heading=Math.atan2(py-oy,px-ox)+(pulse.index%2?.60:-.54);
          crescentRibbon(c,ox,oy-22,heading,32+13*t,2.14,pulse.index%2?'#ffca78':'#aa382d',10,true,t);
        }
      }else if(flavor==='crystalGlyph'){
        const mark=[
          [[-18,-42],[3,-24],[21,-14]],
          [[16,-44],[1,-26],[-20,-14]],
          [[-23,-36],[-22,-10],[-5,-8],[23,-11],[23,-36]],
        ][pulse.index];
        if(mark&&!lit){
          const points=mark.map(([dx,dy])=>[px+dx,py+dy]);
          energyStroke(c,points,'#52cde9',6.5);
          path(c,points,'#fff0c4',1.45);
        }else if(lit)glow(c,px,py-24,19,tint,.38);
      }else if(flavor==='crystalOrbit'){
        if(pulse.index===8){
          if(!lit){
            energyStroke(c,[[px-5,py-112],[px+1,py-68],[px,py-7]],'#65dff7',15*(1-t)+3);
            path(c,[[px-3,py-112],[px+1,py-57],[px,py-4]],'#fff2c9',2.4);
            ground(c,px,py,ctx=>circle(ctx,0,0,17+ease(t)*36,tint,1.8));
            for(let mote=0;mote<(lowPowerEffects(c)?2:6);mote++){
              const [sx,sy]=polar(px,py-8,8+ease(t)*24,mote*TAU/6);
              diamond(c,sx,sy-t*42,2.2,mote%2?tint:'#fff2c9');
            }
          }else glow(c,px,py-40,36+ease(t)*14,tint,.56);
        }else{
          const [ox,oy]=project(pulse.contactOrigin?.x??ax,pulse.contactOrigin?.y??ay);
          const heading=Math.atan2(py-oy,px-ox)+(pulse.index%2?-.47:.47);
          if(!lit){
            crescentRibbon(c,ox,oy-24,heading,32+ease(t)*12,2.28,'#56cce9',12,false,t);
            crescentRibbon(c,ox,oy-24,heading,32+ease(t)*12,2.28,'#ffedbf',2.5,true,t);
          }else glow(c,px,py-22,14,tint,.38);
        }
      }else if(flavor==='crystalSpin'&&!lit){
        const [ox,oy]=project(pulse.contactOrigin?.x??ax,pulse.contactOrigin?.y??ay);
        if(point===pulse.targets[0])for(let sweep=0;sweep<2;sweep++){
          const heading=pulse.index*1.24+sweep*PI+ease(t);
          crescentRibbon(c,ox,oy-17,heading,37+ease(t)*11,2.6,sweep?tint:'#fff1c6',sweep?9:3,false,t);
        }
      }else if(flavor==='eight'){
        const heading=a+pulse.index*PI*.75;
        const [sx,sy]=polar(px,py-25,13,heading+PI);
        if(!lit){
          paintSamuraiSkillSlash(c,sx,sy,heading,28+13*ease(t),pulse.index%2?'left':'right',t,quality===0||lowPowerEffects(c));
          if(pulse.index===7)for(let i=0;i<4;i++)paintSamuraiSkillSlash(c,px,py-25,a+i*TAU/4,18+13*ease(t),i%2?'left':'right',t,true);
        }else if(pulse.index===7)glow(c,px,py-25,23+18*ease(t),samuraiScarlet,.62*(1-t));
      }else if(['fangMelee','fireMelee','shuraSpin','duetMelee','shuraSeal'].includes(flavor)&&!lit){
        const [ox,oy]=project(pulse.contactOrigin?.x??ax,pulse.contactOrigin?.y??ay);
        const heading=Math.atan2(py-oy,px-ox);
        if(flavor==='fangMelee'){
          const reach=Math.min(53,Math.hypot(py-oy,px-ox)+6);
          const tip=polar(ox,oy-25,reach,heading);
          energyStroke(c,[[ox,oy-25],tip],'#5b2457',7);
          path(c,[[ox,oy-25],tip],'#ff7586',2.1);
        }else if(flavor==='shuraSpin'||flavor==='shuraSeal'){
          if(flavor==='shuraSeal')paintShuraSigil(c,ox,oy,now,quality===0,.88+t*.24);
          for(const arc of [0,1,2])paintSamuraiSkillSlash(c,ox,oy-23,heading+arc*TAU/3+pulse.index*.43,
            29+ease(t)*11,arc%2?'left':'right',t,true);
        }else paintSamuraiSkillSlash(c,ox,oy-24,heading,flavor==='fireMelee'?39+ease(t)*6:33+ease(t)*5,
          flavor==='fireMelee'?'cross':pulse.index?'right':'left',t,quality===0||lowPowerEffects(c));
      }else if(body==='fracture'||flavor==='shieldQuake'){
        fracture(c,px,py-23,tint,28,pulse.index,lit);
        c.save();c.translate(px,py-23);c.rotate(PI*.50);fracture(c,0,0,tint,23,1,lit);c.restore();
      }else if(lit)glow(c,px,py-13,11+ease(t)*(hammer?32:17),tint,hammer?.58:.44);
      c.restore();
    }
  }else if(body==='spires'||body==='crystal'){
    const events=impactPoints(e,now,535);
    if(flavor==='purpleCrystal')for(const pulse of events){const points=pulse.targets.slice(0,5).map(point=>project(point.x,point.y));for(let i=1;i<points.length;i++)lightning(c,[points[i-1][0],points[i-1][1]-24],[points[i][0],points[i][1]-24],i+now*.02,tint,lit);}
    const count=body==='spires'?3:Math.max(1,Math.min(4,events.length));
    for(let i=0;i<count;i++){
      const deadline=body==='spires'?impact+i*58:events[i]?.at??impact;
      const ms=now-deadline;
      if(ms<0||ms>520)continue;
      const t=unit(ms/520), g=ease(ms/125)*(1-ease((ms-290)/230));
      const point=body==='spires'?originPath(e,project,(i+1)/3,0):[tx+(i%2?1:-1)*(i+1)*8,ty+Math.sin(i*2.1)*6-25];
      c.save();c.globalAlpha*=1-t;
      crystal(c,point[0],point[1]+23,(body==='spires'?39+i*7:36+i*8)*g,tint,lit,(i%2?1:-1)*.15);
      if(lit&&ms>120)glow(c,point[0],point[1]+10,12+t*18,tint,.44);
      c.restore();
    }
  }else if(body==='column'||body==='dual'){
    const events=impactPoints(e,now,650);
    const event=e.kind==='self'?{at:release,targets:[{x:ax,y:ay}]}:null;
    for(const pulse of event?[event]:events)for(const point of pulse.targets.slice(0,6)){
      const [px,py]=project(point.x,point.y),t=unit((now-pulse.at)/650);
      if(t>=1)continue;
      c.save();c.globalAlpha*=1-t;
      if(body==='dual'){
        const color=pulse.index%2?'#ff8b5d':'#adeeff';
        if(lit)glow(c,px,py-22,35,color,.48);
        for(let i=0;i<8;i++)crystal(c,...polar(px,py-24,18+ease(t)*27,i*TAU/8),7,color,lit,i);
      }else{
        const w=flavor==='judgment'?26:flavor==='exorcism'?19:12, color=lit?core:tint;
        const g=c.createLinearGradient(0,py-133,0,py+3);
        g.addColorStop(0,'transparent');g.addColorStop(.56,color+'93');g.addColorStop(1,color);
        path(c,[[px-w,py-126],[px+w,py-126],[px+w*.43,py],[px-w*.43,py]],null,1,g);
        if(lit){
          energyStroke(c,[[px-w*.20,py-92],[px,py-41],[px,py-5]],tint,w*.25);
          glow(c,px,py-16,w*1.8,tint,.51);cross(c,px,py-41-t*16,10,core);
          for(let i=0;i<7;i++){const a0=i*2.399+t*3;diamond(c,px+Math.cos(a0)*24,py-14-t*(62+i%3*9),2.2,tint);}
        }
      }
      c.restore();
    }
  }else if(body==='dome'){
    c.globalAlpha*=Math.min(1,(1-age)*2.1);
    dome(c,x,y-3,50,tint,elapsed/440,lit);
  }else if(body==='bell'){
    c.globalAlpha*=1-age;bell(c,x,y-55,age,tint,lit);
  }else if(body==='drain'){
    c.globalAlpha*=1-age;
    path(c,[[tx,ty-20],[(x+tx)/2+9,Math.min(y,ty)-55],[x,y-22]],tint,lit?2.25:5.6);
    if(lit)glow(c,lerp(tx,x,q),lerp(ty,y,q)-27,13,tint,.56);
  }else if(actorFields.has(body)||body==='net'){
    c.globalAlpha*=1-age;
    if(flavor==='parry'){
      crescent(c,x+Math.cos(a)*10,y-28,a,19+q*12,1.56,tint,lit,6);
      if(lit)glow(c,x+Math.cos(a)*26,y-29,18,tint,.64);
    }else if(body==='ward'&&!lit){
      for(const side of [-1,1])shield(c,x+side*19,y-23,15,30,tint,lit);
    }else if(lit){
      if(body==='shout')for(let i=0;i<3;i++)crescent(c,x,y-29-i*4,a,14+q*23+i*5,1.56,tint,true,4);
      else if(body==='ward')for(const side of [-1,1])shield(c,x+side*(19+q*5),y-24,17,31,tint,true);
      else for(let i=0;i<8;i++){
        const a0=i*TAU/8+age*(body==='orbit'?5:2);
        const px=x+Math.cos(a0)*(body==='orbit'?34-15*q:21+q*8),py=y-17+Math.sin(a0)*10-q*34;
        if(body==='bubbles')circle(c,px,py,2.1+i%3,tint,.9);
        else diamond(c,px,py,2.8+i%2,tint);
      }
    }
  }
  c.restore();
}

export function paintClassSustain(c,entry,profile,x,y,facing,now){
  const kind=profile.persist;
  if(!kind)return;
  c.save();c.globalAlpha*=unit((entry.until-now)/210);
  if(kind==='seraphShield'){
    paintSeraphShield(c,x,y,lowPowerEffects(c)?0:(1+Math.sin(now/440))*.13);
  }else if(kind==='projectionPetals'){
    paintProjectionPetals(c,x,y,lowPowerEffects(c)?0:(1+Math.sin(now/330))*.13);
  }else if(kind==='astralWall'){
    paintAstralWall(c,x,y,.68);
  }else if(kind==='cards'){
    paintJesterWard(c,x,y,now);
  }else if(kind==='dome'){
    dome(c,x,y-3,49,profile.tint,now/410,false);
    additive(c,ctx=>dome(ctx,x,y-3,49,profile.tint,now/410,true));
  }else if(kind==='sakura'){
    additive(c,ctx=>{
      for(let i=0;i<10;i++){
        const t=(now/1350+i/10)%1,angle=now/395+i*2.399;
        const px=x+Math.cos(angle)*(17+t*26),py=y-12-t*36+Math.sin(angle)*8;
        const size=2.4+(i%3)*.55;
        ctx.save();ctx.translate(px,py);ctx.rotate(angle);
        ctx.globalAlpha*=Math.sin(t*PI)*.82;
        fillOval(ctx,0,0,size*1.65,size,'#fa729c');
        fillOval(ctx,-size*.4,-size*.35,size*.60,size*.35,'#ffd5df');
        ctx.restore();
      }
    });
  }else if(kind==='fireSword'){
    const a=facing*TAU/64, h=x+Math.cos(a)*24,v=y-23+Math.sin(a)*8;
    additive(c,ctx=>{
      for(let i=0;i<5;i++){
        const t=(now/620+i/5)%1;
        const px=h+Math.cos(a)*(7+i*3)+Math.sin(i*2+now/92)*2.5;
        const py=v-i*3-t*8;
        glow(ctx,px,py,5+(1-t)*5,profile.tint,.54);
        path(ctx,[[px-2,py+4],[px+1,py-4],[px+3,py+1]],i%2?core:profile.tint,1.1);
      }
    });
  }else if(kind==='blood'){
    mist(c,x,y-22,25,'#88272c',.6);
    additive(c,ctx=>fracture(ctx,x,y-24,profile.tint,16,now/310,true));
  }else if(kind==='stealth'){
    mist(c,x,y-19,20,'#73619f',.58);
  }else{
    additive(c,ctx=>{
      for(let i=0;i<6;i++){
        const a=i*TAU/6+now/280,r=24;
        const px=x+Math.cos(a)*r,py=y-23+Math.sin(a)*11-i%2*7;
        if(kind==='arcane')outline(ctx,6,px,py,4,profile.tint,a,.85);
        else if(kind==='holy')cross(ctx,px,py,4,profile.tint);
        else if(kind==='bubbles'||kind==='membrane')circle(ctx,px,py,3+i%2,profile.tint,.96);
        else path(ctx,[[px-4,py+2],[px,py-1],[px+4,py-2]],profile.tint,1.2);
      }
    });
  }
  c.restore();
}

