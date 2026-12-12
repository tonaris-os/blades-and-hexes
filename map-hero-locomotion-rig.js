import { paintEnchantEdge } from './map-economy-fx.js';
import { paintGaitWeapon } from './map-gait-weapons.js';

const TAU=Math.PI*2;
const sides=[-1,1];
const skin='#b48468', boot='#463b33', seam='#201b1a';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const vec=(x,f,z)=>({x,f,z});
const minus=(a,b)=>vec(a.x-b.x,a.f-b.f,a.z-b.z);
const add=(a,b)=>vec(a.x+b.x,a.f+b.f,a.z+b.z);
const times=(a,s)=>vec(a.x*s,a.f*s,a.z*s);
const magnitude=a=>Math.hypot(a.x,a.f,a.z);
const dot=(a,b)=>a.x*b.x+a.f*b.f+a.z*b.z;
const mid=(a,b)=>times(add(a,b),.5);

function armEnd(from,goal,length){
  const delta=minus(goal,from), distance=magnitude(delta);
  return distance>length?add(from,times(delta,length/distance)):goal;
}

function joint(a,b,upper,lower,guide){
  const delta=minus(b,a), distance=Math.max(.01,magnitude(delta)), direction=times(delta,1/distance);
  const along=clamp((upper*upper-lower*lower+distance*distance)/(2*distance),0,upper);
  const pole=minus(guide,times(direction,dot(direction,guide)));
  return add(add(a,times(direction,along)),times(pole,Math.sqrt(upper*upper-along*along)/Math.max(.01,magnitude(pole))));
}

function projection(index){
  const a=index*TAU/8, scale=Math.hypot(Math.cos(a),2*Math.sin(a));
  const fx=Math.cos(a)/scale, fd=2*Math.sin(a)/scale;
  return p=>{
    const depth=p.f*fd+p.x*fx;
    return {x:p.f*fx-p.x*fd,y:depth*.5-p.z,depth,z:p.z};
  };
}

export function solveHeroLocomotion(gait,offhandKind) {
  const {config,phase,bob,amp,index}=gait;
  const {width,height,style}=config, project=projection(index);
  const pelvis=36*height-config.stance*amp+bob;
  const upper=style==='fur'?21:19.5;
  const trunk=vec;
  const hips=vec(0,0,pelvis);
  const neck=trunk(0,.4,pelvis+26*height);
  const head=trunk(0,.2,pelvis+34*height);
  const feet=[],arms=[],items=[];
  for(const side of sides){
    const phaseSide=phase+(side===-1?0:Math.PI);
    const lift=Math.max(0,Math.sin(phaseSide))**1.2*config.footLift*amp;
    const stride=Math.cos(phaseSide)*config.stride*amp;
    const hip=vec(side*width*.23,0,pelvis);
    const foot=vec(side*width*.235,stride,4+lift);
    const knee=joint(hip,foot,upper,19,vec(side*.14,1,0));
    feet.push({side,hip,knee,foot,toe:add(foot,vec(0,5,-1))});

    const fittedGrip=config.weaponPose[side===-1?'left':'right'];
    const held=side===-1&&offhandKind?{...fittedGrip,type:offhandKind,forward:9,height:40}:fittedGrip;
    const rhythm=Math.sin(phaseSide), pendulum=held.swing*rhythm*amp;
    const reach=side*(width*.5+(held.type==='greatsword'?-.4:1.8));
    const shoulder=trunk(side*width*.46,0,pelvis+21.8*height);
    const reachF=held.forward+pendulum;
    const target=vec(reach,reachF,held.height-(config.stance*.66)*amp+bob);
    const hand=armEnd(shoulder,target,29.6*height);
    const elbow=joint(shoulder,hand,15.4*height,14.5*height,vec(side*.67,-.84,-.35));
    const arm={side,shoulder,elbow,hand,type:held.type};
    arms.push(arm);
    if(!held.type)continue;

    const wiggle=rhythm*held.wiggle*amp*Math.PI/180;
    let v=vec(side*.14,Math.sin(wiggle),-.94);
    let size=27, tail=0, extent=0, front=true;
    const view=TAU*index/8;
    const kind=held.type;
    if(kind==='greatsword'){
      size=51;
      v=vec(-.92,-.34,.31+Math.sin(wiggle));
    }else if(kind==='katana'||kind==='wakizashi'){
      size=kind==='katana'?44:28;
      v=kind==='katana'?vec(-side*.09,.85,.27):vec(-side*.16,-.84,.17);
    }else if(kind==='shield'){
      size=25;
      extent=10.8*Math.abs(Math.sin(view))+.7;
      front=Math.sin(view)>=0;
    }else if(kind==='hammer'){
      size=21;v=vec(side*.09,.90*Math.sin(wiggle),-.98*Math.cos(wiggle));
    }else if(kind==='kunai'){
      size=15;v=vec(side*.13,-.89,-.43+Math.sin(wiggle)*.4);
    }else if(kind==='bow'){
      size=27;v=vec(.98,.24,.10+Math.sin(wiggle));
    }else if(kind==='peach'){
      size=37;v=vec(-.81,.25,.58+Math.sin(wiggle));
    }else if(kind==='staff'){
      const plant=Math.max(0,(Math.cos(phase)-.90)*10)*amp;
      const idleClearance=2.8;
      const groundClearance=idleClearance+(1-plant)*4*amp-2.8*plant;
      v=vec(.02,.19*Math.sin(wiggle),1);size=38;
      tail=Math.max(0,hand.z-groundClearance);
    }else if(kind==='scepter'){
      size=25;tail=9;v=vec(-.08,Math.sin(wiggle),.97);
    }
    const grip=project(hand), tip=project(add(hand,times(v,size)));
    const depth=kind==='shield'?project(add(hand,vec(0,3.7,0))).depth:
      grip.depth+(tip.depth-grip.depth)*(kind==='greatsword'?.5:.28);
    items.push({kind,side,anchor:hand,grip,tip,tail,extent,front,wiggle,depth});
  }
  return {project,config,arms,feet,items,head,neck,hips,trunk,pelvis,phase,amp,index};
}

const shades=new Map();
function shade(color,mul){
  const key=color+'/'+mul;
  let result=shades.get(key);
  if(!result){
    const value=parseInt(color.slice(1),16);
    const channels=[(value>>16)&255,(value>>8)&255,value&255];
    result='#'+channels.map(v=>Math.round(clamp(v*mul,0,255)).toString(16).padStart(2,'0')).join('');
    shades.set(key,result);
  }
  return result;
}
function polygon(c,p,fill,edge=seam,width=.75){
  c.beginPath();c.moveTo(p[0].x,p[0].y);
  for(let i=1;i<p.length;i++)c.lineTo(p[i].x,p[i].y);
  c.closePath();c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}
function stroke(c,a,b,color,width){
  c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
}
function fitted(c,a,b,w0,w1, color, metal=false){
  const heading=Math.atan2(b.y-a.y,b.x-a.x), n={x:-Math.sin(heading),y:Math.cos(heading)};
  const extension=(p,w,s)=>({x:p.x+n.x*w*s,y:p.y+n.y*w*s});
  const bevel=c.createLinearGradient(a.x+n.x*w0,a.y+n.y*w0,a.x-n.x*w0,a.y-n.y*w0);
  bevel.addColorStop(0,shade(color,.54));bevel.addColorStop(.38,shade(color,1.20));bevel.addColorStop(.66,color);bevel.addColorStop(1,shade(color,.62));
  polygon(c,[extension(a,w0,1),extension(b,w1,1),extension(b,w1,-1),extension(a,w0,-1)],bevel);
  if(metal){
    stroke(c,extension(a,w0*.42,-1),extension(b,w1*.42,-1),shade(color,1.48),.7);
    stroke(c,extension(b,w1*.89,1),extension(b,w1*.88,-1),shade(color,.75),.7);
  }
}

function faceDepth(points){return points.reduce((v,p)=>v+p.depth,0)/points.length;}

function layersBetween(rig,parts,upper,lower,colors,{belt=false, robe=false}={}){
  const {project,trunk,config,phase,amp}=rig;
  const segments=8;
  const ring=([base,w,d],angle,lower)=>{
    const flutter=robe&&lower?Math.sin(phase+angle)*amp*2.7:0;
    return project(trunk(Math.cos(angle)*w,Math.sin(angle)*d+flutter,base+(robe&&lower?flutter*.6:0)));
  };
  for(let i=0;i<segments;i++){
    const a=TAU*(i-.5)/segments,b=a+TAU/segments;
    const quad=[ring(upper,a),ring(upper,b),ring(lower,b,true),ring(lower,a,true)];
    const facing=(a+b)/2;
    const metal=config.style==='plate';
    const tone=colors[i%colors.length];
    const illumination=.80+.27*Math.cos(facing+rig.index*TAU/8-.6)+.05*(i%2);
    const center=faceDepth(quad);
    parts.push({depth:center,draw(c){
      const fade=c.createLinearGradient(quad[0].x,quad[0].y,quad[2].x,quad[2].y);
      fade.addColorStop(0,shade(tone,illumination*1.18));fade.addColorStop(.3,shade(tone,illumination));fade.addColorStop(1,shade(tone,illumination*.68));
      polygon(c,quad,fade,shade(tone,.46),.65);
      if(belt)stroke(c,quad[2],quad[3],shade(config.kit[2],.83),1.05);
      else if(metal||config.style==='lamellar'){
        const steps=config.style==='lamellar'?4:2;
        for(let k=1;k<=steps;k++){
          const t=k/(steps+1);
          const on=(a,b)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
          stroke(c,on(quad[0],quad[3]),on(quad[1],quad[2]),shade(tone,illumination*1.24),.55);
        }
      }else if(robe){
        stroke(c,quad[3],quad[2],shade(config.kit[2],.72),.63);
        stroke(c,{x:(quad[0].x+quad[1].x)/2,y:(quad[0].y+quad[1].y)/2},
          {x:(quad[2].x+quad[3].x)/2,y:(quad[2].y+quad[3].y)/2},shade(tone,illumination*1.18),.58);
      }
    }});
  }
}

// Art crops are head-only. All sleeves, weapons, armour, footing and occlusion are owned by the rig.
const headRegions=[
  [[65,22,13,17],[65,21,15,17]],[[66,24,14,17],[66,23,15,18]],
  [[64,24,15,16],[66,23,15,17]],[[65,24,15,17],[65,23,15,17]],
  [[64,25,16,17],[65,22,16,18]],[[65,22,16,19],[66,23,16,18]],
  [[66,22,15,22],[65,22,16,21]],[[66,22,15,18],[66,23,16,17]],
  [[66,22,15,20],[64,22,17,20]],[[67,21,17,19],[67,23,17,19]],
  [[67,21,17,19],[65,21,17,19]],
];

function drawHead(c,p,role,index,source,trim){
  const a=index*TAU/8, behind=index>=5, flip=Math.cos(a)<-.05;
  const crop=headRegions[role.row]?.[behind?1:0];
  const k=role.id==='berserker'?1.13:role.id==='knight'?1.07:1;
  c.save();c.translate(p.x,p.y);
  c.scale(flip?-1:1,1);
  const w=15.1*k,h=17.2*k;
  if(crop&&source){
    const [x,y,sw,sh]=crop;
    c.beginPath();c.ellipse(0,-.35,w*.51,h*.51,0,0,TAU);c.clip();
    c.drawImage(source,(behind?432:0)+x,role.row*112+y,sw,sh,-w/2,-h/2,w,h);
  }else{
    polygon(c,[{x:-6,y:-6},{x:-3,y:-8},{x:4,y:-7},{x:6,y:-3},{x:3,y:6},{x:-4,y:5}],trim);
    if(!behind)stroke(c,{x:3,y:-1},{x:5,y:0},'#d5c4ad',1);
  }
  c.restore();
}

export function paintHeroLocomotion(c,role,gait,{source,weaponGlow,appearance}={}){
  const rig=solveHeroLocomotion(gait,appearance?.offhand?.kind);
  const {project,pelvis,config,index,head,neck,arms,feet,items}=rig;
  const [main,cloth,trim]=appearance?.body?[appearance.body.metal,appearance.body.cloth,appearance.body.trim]:config.kit;
  const shoe=appearance?.feet?.metal??boot;
  const armour=config.style==='plate'||config.style==='lamellar';
  const fabric=config.style==='robe'||config.style==='apron';
  const parts=[];
  const segment=(a,b,wa,wb,color,metal=false,bias=0)=>{
    const pa=project(a),pb=project(b);
    parts.push({depth:faceDepth([pa,pb])+bias,draw(c){fitted(c,pa,pb,wa,wb,color,metal);}});
  };
  for(const {hip,knee,foot,toe} of feet){
    segment(hip,knee,4.65,3.8,armour?shade(main,.87):shade(cloth,1.2),armour);
    segment(knee,foot,3.6,2.65,appearance?.feet?shoe:armour?main:boot,armour);
    segment(add(foot,vec(0,-2,-1)),toe,3,2.6,shoe,false,.25);
  }
  if(fabric||config.style==='lamellar'||role.id==='greatsword'||role.id==='knight')
    layersBetween(rig,parts,[pelvis+1,config.width*.35,5.5],[pelvis-(fabric?24:12),config.width*(fabric?.52:.44),fabric?7:5.1],
      fabric?[cloth,main,cloth,main]:[cloth,shade(cloth,1.12)],{robe:true});
  layersBetween(rig,parts,[pelvis+3,config.width*.36,5.8],[pelvis-2,config.width*.37,5.9],['#4b382b'],{belt:true});
  layersBetween(rig,parts,[pelvis+22,config.width*.42,6.7],[pelvis+3,config.width*.34,5.5],
    armour?[main,main,cloth,main]:[main,shade(main,1.02),cloth,main],{});
  const chest=rig.trunk(0,6.6,pelvis+17);
  const waist=rig.trunk(0,5.9,pelvis+4);
  const neckline=project(neck);
  segment(add(neck,vec(0,0,-3)),head,3.7,3.4,neckColor(config),false,-.12);
  for(const {shoulder,elbow,hand,type} of arms){
    const upper=config.style==='fur'?skin:main;
    segment(shoulder,elbow,armour?4.75:4.0,3.15,upper,armour);
    segment(elbow,hand,3.1,2.45,armour?shade(main,.9):config.style==='fur'?skin:trim,armour);
    segment(add(hand,vec(0,-.75,-1)),add(hand,vec(0,.75,1)),2.15,2.3,armour?shade(main,1.12):skin,false,type ? .06 : 0);
  }
  // Buckles, front cloth seams and individual equipment are depth sorted with their supporting surface.
  if(index<4||index===4){
    const a=project(chest),b=project(waist);
    parts.push({depth:faceDepth([a,b])+.20,draw(c){
      if(fabric){
        stroke(c,a,b,shade(trim,1.06),1.15);
        stroke(c,{x:a.x+2,y:a.y+2},{x:b.x+2,y:b.y-2},shade(cloth,.62),.9);
      }else stroke(c,a,b,shade(main,1.32),.72);
      c.fillStyle=trim;c.fillRect(b.x-1.9,b.y-1.1,3.8,2.2);
    }});
  }
  if(role.id==='archer'||role.id==='alchemist'){
    const origin=rig.trunk(role.id==='archer'?7:-8,role.id==='archer'?-6:3,pelvis+3);
    const end=add(origin,role.id==='archer'?vec(4,-3,27):vec(-1,0,-8));
    segment(origin,end,role.id==='archer'?3:3.4,2.5,'#674b36',false,.20);
    if(role.id==='archer')for(let k=0;k<3;k++){
      segment(add(end,vec(k-1,-1,-2)),add(end,vec(k*.65+1,-2,7+k*2)),.65,.45,'#cab899',false,.28);
    }
  }
  const t=project(head);
  parts.push({depth:Math.max(t.depth,neckline.depth)+.37,draw(c){
    drawHead(c,t,role,index,source,trim);
    const helmet=appearance?.head;
    if(helmet){
      const {x,y}=t;
      polygon(c,[{x:x-8,y:y+1},{x:x-8,y:y-5},{x:x-4,y:y-10},{x:x+4,y:y-10},{x:x+8,y:y-5},{x:x+8,y:y+1}],
        shade(helmet.metal,.93),helmet.trim,.67);
      if(index>=5)stroke(c,{x:x-6,y:y-1},{x:x+6,y:y-1},helmet.trim,.85);
      else stroke(c,{x:x-5,y:y},{x:x+6,y:y},shade(helmet.metal,.55),1.1);
    }
  }});
  for(const item of items)parts.push({depth:item.depth+.16,draw(c){
    const mainSide=['archer','samurai'].includes(role.id)?-1:1;
    const primary=item.side===mainSide;
    const finish=primary?appearance?.main:appearance?.offhand;
    paintGaitWeapon(c,item,finish);
    const glow=finish?.glow??(primary?weaponGlow:null);
    if(!glow)return;
    const compact=['flask','skull','book','bowl','mirror','shield','crossbow','talisman'].includes(item.kind);
    const end=compact?{x:item.grip.x,y:item.grip.y+(item.kind==='shield'?12:-6)}:item.tip;
    paintEnchantEdge(c,item.grip,end,glow);
  }});
  parts.sort((a,b)=>a.depth-b.depth);
  c.lineJoin='round';c.lineCap='round';
  for(const part of parts)part.draw(c);
}

function neckColor(config){
  return ['plate','wrap','lamellar'].includes(config.style)?shade(config.kit[0],.86):skin;
}

