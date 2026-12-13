import { groundScale,lowPowerEffects } from './map-vfx-drawing.js';
import { paintDemonSlash } from './map-samurai-art.js';
import { isMeleeWeaponImpact } from './map-hit-feedback.js';

const PI=Math.PI, TAU=PI*2;
const unit=n=>Math.max(0,Math.min(1,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const fast=t=>1-(1-unit(t))**3;
const random=(seed,index)=>{
  let n=Math.imul((seed+index*17431)|0,0x45d9f3b);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
};

const looks={
  automail:{ink:'#24435c',edge:'#86cffa',light:'#f3fcff',radius:30,width:8,stop:28,weight:.8},
  blade:{ink:'#532d28',edge:'#f29f66',light:'#fff0cb',radius:43,width:11,stop:43,weight:1.12},
  iai:{ink:'#35133c',edge:'#c43765',light:'#ffa0a5',radius:36,width:6,stop:29,weight:.79},
  shield:{ink:'#574023',edge:'#efbf69',light:'#fff4be',radius:34,width:13,stop:41,weight:1.04},
  axe:{ink:'#571d20',edge:'#ef6640',light:'#fff0b6',radius:43,width:14,stop:47,weight:1.20},
  hammer:{ink:'#571f27',edge:'#ff7850',light:'#fff0b6',radius:39,width:16,stop:50,weight:1.24},
  twin:{ink:'#312842',edge:'#bb9bef',light:'#f5eaff',radius:27,width:6,stop:24,weight:.69},
  point:{ink:'#385342',edge:'#bbdf89',light:'#fbffd3',radius:24,width:4,stop:0,weight:.57},
  earth:{ink:'#624335',edge:'#e0a677',light:'#ffe1ac',radius:42,width:13,stop:48,weight:1.3},
  talisman:{ink:'#723126',edge:'#efb554',light:'#fff0ab',radius:31,width:7,stop:31,weight:.72},
};
const basic={greatsword:'blade',samurai:'iai',knight:'shield',berserker:'axe',ninja:'twin',archer:'point'};
const meleeSpecial={
  'greatsword-atk-5':'earth','archer-atk-5':'twin',
  'berserker-atk-4':'earth','berserker-atk-7':'earth',
  'taoist-cast-6':'talisman','alchemist-atk-3':'automail',
};
const ordinaryMelee=new Set(['greatsword','samurai','knight','berserker','ninja','archer']);
const magicThrow=new Set(['dragons','waves','boomerang','hammerReturn','chains','thunder','shuriken','arrowRain','pierce','rapidShot','frostBolt','forgeBurst']);
const motionTypes=new Set(['blade','iai','shield','hammer','axe','twin','talisman','automail']);

export function basicStrikeType(role) {return basic[role];}

export function skillStrikeType(role,skill) {
  if(!skill.power)return undefined;
  if(meleeSpecial[skill.id])return meleeSpecial[skill.id];
  if(!ordinaryMelee.has(role))return undefined;
  return role==='ninja'&&skill.style==='shuriken'?'point':basic[role];
}

const powerStrikesWithHold=new Set(['greatsword-atk-1','greatsword-atk-5','greatsword-atk-7','berserker-atk-1','berserker-atk-4','berserker-atk-7','knight-atk-3']);

const knightBasicStops=[14,24,16,40];

export function strikeContact(type,hit) {
  const look=looks[type];
  if(!look)return null;
  const total=hit.total??1,index=hit.index??0;
  const last=index===total-1;
  const heavyBasic=['greatsword','berserker'].includes(hit.role)&&hit.basicCombo===2;
  const samuraiBasic=hit.role==='samurai'&&hit.comboStep!=null;
  const knightBasic=hit.role==='knight'&&hit.comboStep!=null;
  const finisher=samuraiBasic||knightBasic?hit.comboStep===4:total>1&&last||heavyBasic;
  const canHold=hit.actor!==false&&!hit.magic&&!hit.sourceUnit;
  const plantedHeavy=['blade','axe','shield','earth'].includes(type)&&
    ['greatsword','berserker','knight'].includes(hit.role)&&
    (hit.basicCombo!=null||hit.heavy||powerStrikesWithHold.has(hit.skillId));
  let actorStop=0;
  if(canHold){
    if(knightBasic)actorStop=knightBasicStops[hit.comboStep-1];
    else if(samuraiBasic&&finisher||plantedHeavy)actorStop=40;
  }
  const cadence=finisher?1.34:total>=8?.69:total>2?.82:1;
  const intensity=look.weight*cadence*(hit.critical?1.28:1);
  const stop=actorStop||(hit.actor===false||total>=5&&!last?0:Math.min(65,Math.round(look.stop*cadence*(hit.critical?1.16:1))));
  return {type,index,finisher,intensity,stop,actorStop};
}

// Compress only the drawn pose around contact. World time still runs normally.
export function strikePoseTime(now,contact,actionStart) {
  if(!contact?.stop||contact.actionStart!==actionStart||now<contact.time)return now;
  const age=now-contact.time;
  if(age<contact.stop)return contact.time;
  const recovery=unit((age-contact.stop)/88);
  return now-contact.stop*(1-recovery);
}

export function comboSwingFrame(now,cast) {
  const skill=cast?.spec;
  const hits=skill?.hits??1;
  if(hits<2||!(['ghost','cleave','blast','sundering'].includes(skill.style)))return null;
  const interval=cast.hitInterval??112, elapsed=now-cast.releaseAt;
  const index=Math.floor(elapsed/interval);
  if(index<0||index>=hits-1)return null;
  const sequence=index%2?[5,6,7,6]:[3,4,5,6];
  return sequence[Math.min(3,Math.floor((elapsed-index*interval)/interval*4))];
}

function stroke(c,points,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();
  points.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));
  c.stroke();
}
function polygon(c,points,color){
  c.fillStyle=color;c.beginPath();
  points.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));
  c.closePath();c.fill();
}
function gradient(c,x,y,r,color,alpha='90'){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+alpha);g.addColorStop(.33,color+'37');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function ribbon(c,x,y,angle,r,span,look,reach,tilt,opacity){
  c.save();c.translate(x,y);c.rotate(tilt);c.globalCompositeOperation='lighter';
  const n=22,outer=[],inner=[],spine=[];
  const softness=lerp(.25,1,reach);
  for(let i=0;i<=n;i++){
    const f=i/n,b=angle-span*(1-f),taper=Math.sin(PI*f)**.63;
    const distance=r*lerp(.69,1.03,f);
    const width=look.width*taper*softness;
    const u=Math.cos(b),v=Math.sin(b)*.58;
    outer.push([u*distance,v*distance]);
    inner.push([u*(distance-width),v*(distance-width)]);
    if(i>n*.47&&i<n*.96)spine.push([u*(distance-.62),v*(distance-.62)]);
  }
  const start=outer[0],end=outer[n],g=c.createLinearGradient(start[0],start[1],end[0],end[1]);
  g.addColorStop(0,look.ink+'00');g.addColorStop(.22,look.ink+'82');g.addColorStop(.72,look.edge+'ca');g.addColorStop(1,look.light);
  c.globalAlpha*=opacity;
  polygon(c,[...outer,...inner.reverse()],g);
  const inset=outer.slice(7,21).map(([a,b])=>[a*.99,b*.99]);
  stroke(c,inset,look.edge,look.width*.21);
  stroke(c,spine,look.light,1.1);
  c.restore();
}

function aimAngle(project,from,to,fallback){
  const [x,y]=project(from.x,from.y),[tx,ty]=project(to.x,to.y);
  if(Math.hypot(tx-x,ty-y)>.1)return Math.atan2(ty-y,tx-x);
  if(!fallback)return 0;
  const [a,b]=project(from.x+fallback.x,from.y+fallback.y);
  return Math.atan2(b-y,a-x);
}

export function paintPhysicalSwing(c,action,project,now,hero){
  const type=action.strikeType==='earth'&&action.role==='greatsword'?'blade':action.strikeType;
  if(!motionTypes.has(type)||magicThrow.has(action.style))return false;
  const look=looks[action.strikeType], release=action.release??action.releaseAt;
  const elapsed=now-release, windup=release-(action.starts??action.time);
  const combo=type==='hammer'&&action.style==='blast'?(action.hits??1):1;
  const cadence=action.hitInterval??112, index=Math.max(0,Math.min(combo-1,Math.floor(elapsed/cadence)));
  const age=elapsed-index*cadence;
  const lead=Math.min(145,windup*.47);
  if(age<-lead||age>292)return true;
  const [ox,oy]=project(action.origin.x,action.origin.y);
  const [hx,hy]=hero?project(hero.x,hero.y):[ox,oy];
  const point=action.aimTarget??action.target;
  const a=aimAngle(project,action.origin,point,action.direction);
  const strength=action.style==='circular'?1.16:1;
  if(age<0){
    c.save();
    const q=unit(1+age/lead), x=hx-Math.cos(a)*11,y=hy-25-Math.sin(a)*7;
    c.globalAlpha=.17+q*.46;
    for(let i=0;i<5;i++){
      const b=a+i*TAU/5;
      stroke(c,[[x+Math.cos(b)*(18-q*8),y+Math.sin(b)*(12-q*5)],
        [x+Math.cos(b)*(22-q*8),y+Math.sin(b)*(15-q*5)]],look.edge,1.35);
    }
    if(q>.55)gradient(c,x,y,9,look.edge,'78');
    c.restore();return true;
  }
  const progress=unit(age/(type==='hammer'?166:144));
  const fade=unit(1-age/244), sweep=fast(progress);
  const along=7+11*sweep, side=type==='shield'?4:0;
  const x=hx+Math.cos(a)*along-Math.sin(a)*side,y=hy-22+Math.sin(a)*along*.57+Math.cos(a)*side;
  let angle=a+lerp(-1.28,1.25,sweep), span=type==='blade'?1.9:1.5;
  if(action.style==='circular'){angle+=progress*3.8;span=2.32;}
  if(type==='iai')angle=a+lerp(-.65,.78,sweep);
  if(type==='hammer')angle=a+lerp(-1.45,.62,sweep)*(index%2?-1:1);
  const scale=combo>1?(index===combo-1?1.21:.92):strength;
  if(type==='iai'){
    c.save();c.globalAlpha*=fade;
    paintDemonSlash(c,x,y,angle,look.radius*scale,span,8,sweep,lowPowerEffects(c));
    c.restore();
  }else ribbon(c,x,y,angle,look.radius*scale,span,look,sweep,0,fade*.93);
  if(type==='hammer'||type==='twin'){
    ribbon(c,x-4,y+4,angle+(type==='hammer'?.53:.94),look.radius*.83,1.27,look,sweep*.86,.22,fade*.72);
  }
  if(type==='shield'){
    c.save();c.translate(x,y);c.rotate(a);
    const face=12+15*sweep;
    c.globalAlpha*=fade*.73;
    const edge=[[face-7,-19],[face+3,-15],[face+6,-8],[face+6,8],[face+3,15],[face-7,19],[face-13,9],[face-13,-9]];
    polygon(c,edge,look.ink+'a9');
    stroke(c,[...edge,edge[0]],look.edge,2);
    stroke(c,[[face-1,-13],[face+2,0],[face-1,13]],look.light,1.45);
    for(let i=0;i<3;i++){
      const gap=(i-1)*7;
      stroke(c,[[face+7,gap],[face+20,gap]],look.light,.8+fade);
    }
    c.restore();
  }
  return true;
}

const terrainColors={
  stone:['#594d47','#ac9a80'], rockmass:['#554b46','#aa927a'], gravel:['#6c5844','#c8ac87'],
  sand:['#94734d','#edc490'], dirt:['#5c4736','#b08d63'], snow:['#62788b','#c0dae3'],
  water:['#315660','#93c9d3'], 'shallow-water':['#42666a','#a7d8d6'],
  swamp:['#4c5643','#9ea280'], lava:['#663828','#ed9456'],
};
function dustColors(terrain) {return terrainColors[terrain]??terrainColors.dirt;}

export function paintPhysicalGround(c,impacts,project,now,terrainAt){
  for(const hit of impacts.slice(-32)){
    const tag=hit.presentation;
    const ms=now-hit.time;
    if(!tag||ms<0||ms>870 || (tag.type!=='earth'&&tag.type!=='hammer'&&!tag.finisher&&!hit.critical))continue;
    const terrain=terrainAt?.(hit.x,hit.y), palette=dustColors(terrain), watery=terrain==='water'||terrain==='shallow-water';
    const [x,y]=project(hit.x,hit.y);
    const seed=Math.floor(hit.x*211+hit.y*113+tag.index*797);
    const age=ms/870, radius=(30+tag.intensity*19)*fast(ms/290);
    c.save();c.lineCap='round';c.lineJoin='round';
    c.globalAlpha=.41*(1-age);
    const core=c.createRadialGradient(x,y,0,x,y,Math.max(.1,radius));
    core.addColorStop(0,'#161311a5');core.addColorStop(1,'#1b181000');
    c.save();c.translate(x,y);c.scale(1,groundScale);c.translate(-x,-y);
    c.fillStyle=core;c.fillRect(x-radius,y-radius,radius*2,radius*2);
    c.restore();
    for(let i=0;i<8;i++){
      const a=i*TAU/8+random(seed,i)*.62, u=Math.cos(a),v=Math.sin(a)*groundScale;
      const r=radius*(.55+random(seed,i+17)*.50);
      if(!watery){
        const points=[[x+u*3,y+v*3],[x+u*r*.33+3,y+v*r*.33-2],[x+u*r*.57-4,y+v*r*.57+1],[x+u*r,y+v*r]];
        stroke(c,points,'#1a1514',1.9);
        stroke(c,points.map(([a,b])=>[a,b+1]),palette[1],.65);
      }
      const drift=radius*(.48+random(seed,i+44)*.67);
      const px=x+u*drift,py=y+v*drift, r2=2+i%4+age*3;
      const points=Array.from({length:6},(_,j)=>{const b=j*TAU/6;return [px+Math.cos(b)*r2,py+Math.sin(b)*r2*.7];});
      polygon(c,points,palette[i%2]);
    }
    if(ms<390){
      const q=ms/390,r=(24+tag.intensity*30)*fast(q)+1;
      c.globalAlpha=.66*(1-q);
      c.beginPath();c.ellipse(x,y,r,r*groundScale,0,0,TAU);c.strokeStyle=palette[1];c.lineWidth=2.4*(1-q)+.5;c.stroke();
      c.globalAlpha*=.46;
      c.beginPath();c.ellipse(x,y,r*.81,r*.81*groundScale,0,.81,5.43);c.lineWidth=4*(1-q)+.4;c.stroke();
    }
    c.restore();
  }
}

function streaks(c,x,y,a,age,hit,look){
  const {intensity,index}=hit.presentation;
  const seed=Math.floor(hit.x*73+hit.y*182+index*999);
  const n=hit.presentation.finisher?23:Math.ceil(12*intensity);
  for(let i=0;i<n;i++){
    const u=random(seed,i),v=random(seed,i+141),w=random(seed,i+193);
    const dir=a+(u-.5)*2.35+(i%6===0?PI*.83:0);
    const distance=(12+v*55)*intensity;
    const d=fast(age/470)*distance;
    const my=age*.031+(w-.34)*(10+age*.044);
    const px=x+Math.cos(dir)*d,py=y+Math.sin(dir)*d*.67-my+age*age*.000088;
    const k=1-unit(age/(260+w*210));
    if(k<=0)continue;
    const size=(2+w*7)*k;
    c.globalAlpha=.92*k;
    stroke(c,[[px-Math.cos(dir)*size,py-Math.sin(dir)*size*.54],[px,py]],i%5===0?look.light:look.edge,1+w*1.6);
    if(i%3===0)polygon(c,[[px,py-1.4],[px+2,py],[px-.5,py+2]],look.light);
  }
}
function debris(c,x,y,a,age,hit){
  const hard=hit.family==='sentinel'||hit.family==='crawler';
  const material=hard?['#756157','#dfbc83']:['#678d9e','#bbe1da'];
  const seed=Math.floor(hit.x*131+hit.y*19+hit.presentation.index*931);
  const n=hit.presentation.finisher?12:7;
  for(let i=0;i<n;i++){
    const u=random(seed,i),v=random(seed,i+51),m=random(seed,i+123);
    const end=360+u*145;
    if(age>end)continue;
    const t=age/end, dir=a+(u-.5)*2.9;
    const d=(14+v*37)*fast(t)*hit.presentation.intensity;
    const px=x+Math.cos(dir)*d, py=y+Math.sin(dir)*d*.65-12*Math.sin(PI*t)+t*t*(12+m*16);
    const r=(hard?4:2)+m*3;
    c.globalAlpha=(1-t)*.89;
    polygon(c,[[px-r,py-1],[px+m*r,py-r*.8],[px+r,py+1.7],[px-.6,py+r*.61]],material[i%2]);
  }
}

function inkScar(c,x,y,height,side,color,width){
  stroke(c,[[x-height,y-height*.58*side],[x+height*.19,y+height*.10*side],[x+height,y+height*.61*side]],color,width);
}

export function paintPhysicalHits(c,impacts,project,now,impactMode='full'){
  for(const hit of impacts.slice(-34)){
    if(!hit.presentation)continue;
    const age=now-hit.time;
    if(age<0||age>530)continue;
    const {type,finisher,intensity,index}=hit.presentation, look=looks[type];
    const [x,y]=project(hit.x,hit.y), yy=y-(hit.height??28);
    const a=hit.origin?aimAngle(project,hit.origin,hit):0;
    const r=17+intensity*10;
    c.save();c.lineCap='round';c.lineJoin='round';
    if(age<132){
      const q=age/132; c.globalAlpha=(1-q)*.94;
      gradient(c,x,yy,r*(.72+q),look.edge,finisher?'c0':'8d');
      c.save();c.translate(x,yy);c.rotate(a+(type==='earth'?PI/2:0));
      polygon(c,[[-r*.84,0],[-r*.35,-2],[-2,-r*.40],[1,-4],[r*.91,-1],[4,2],[1,r*.45],[-3,4]],look.light);
      if(type==='shield')for(let i=1;i<4;i++)stroke(c,[[i*5,-r*.32],[i*8,0],[i*5,r*.29]],look.edge,1.9-q);
      c.restore();
    }
    if(hit.style==='bloodX'&&age<234){
      const q=age/234,h=23+intensity*10;
      c.globalAlpha=.96*(1-q);
      const outer=impactMode==='full'?'#9e5023':'#bc9b67';
      for(const side of [-1,1]){
        inkScar(c,x,yy,h,side,outer,7-4*q);
        inkScar(c,x,yy,h,side,look.light,1.25);
      }
    }
    if((finisher||hit.critical)&&age<103){
      const q=age/103;
      c.globalAlpha=.83*(1-q);
      for(let i=0;i<6;i++){
        const b=a+i*TAU/6+index*.16,u=Math.cos(b),v=Math.sin(b)*.68;
        const d=(18+i%3*6)*intensity*(.82+q*.35);
        const points=[[x+u*5,yy+v*5],[x+u*d*.51+2,yy+v*d*.47-5],[x+u*d*.73-3,yy+v*d*.64+4],[x+u*d,yy+v*d]];
        stroke(c,points,'#231816',5-2*q);
        stroke(c,points,type==='hammer'?'#f06445':look.edge,1.30);
      }
    }
    if(type==='iai'||type==='twin'){
      const sign=index%2?1:-1, q=unit(age/215);
      if(q<1){
        c.globalAlpha=(1-q)*.90;
        const h=r*(.73+q*.25);
        stroke(c,[[x-h,yy+h*.55*sign],[x+2,yy-3],[x+h,yy-h*.55*sign]],look.ink,5.5*(1-q)+1);
        stroke(c,[[x-h,yy+h*.55*sign],[x+h,yy-h*.55*sign]],look.light,1.7*(1-q)+.4);
      }
    }
    streaks(c,x,yy,a,age,hit,look);
    if(!isMeleeWeaponImpact(hit))debris(c,x,yy,a,age,hit);
    c.restore();
  }
}
