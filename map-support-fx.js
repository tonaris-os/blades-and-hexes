import { paintChakraArmor,paintNinjaDecoy } from './map-ninja-fx.js';
import { paintJesterDecoy } from './map-jester-fx.js';
import { conditions } from './map-skill-conditions.js';
import { fillOval,glow,groundScale } from './map-vfx-drawing.js';
import { summonBodyScales } from './map-hero-roles.js';
import { paintSceneShadow } from './map-scene-sprites.js';

const TAU = Math.PI * 2;
const unit = value => Math.max(0, Math.min(1, value));
const easeOut = t => 1 - (1 - t) ** 3;
const bright = '#fff7e4';

const themes = {
  greatsword: ['#f8cb91', 'blade'], samurai: ['#ff9864', 'flame'],
  knight: ['#ffdf7a', 'shield'], taoist: ['#ffd87a', 'talisman'],
  hexer: ['#dda3ff', 'eye'], mage: ['#99e8ff', 'crystal'],
  priest: ['#ffe9a0', 'cross'], alchemist: ['#a5f198', 'flask'],
  archer: ['#b1e9ff', 'arrow'], berserker: ['#c4dbff', 'bolt'],
  ninja: ['#d4bfff', 'crescent'],
};

const marks=Object.fromEntries(Object.entries(conditions).map(([type,def])=>[type,[def.color,def.glyph]]));

function polygon(c, points, close = false) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const p of points.slice(1)) c.lineTo(...p);
  if (close) c.closePath();
}

function oval(c, x, y, rx, ry, a = 0, b = TAU) {
  c.beginPath();
  c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, a, b);
}

function glyph(c, shape, x, y, size, color) {
  c.save();
  c.translate(x, y); c.scale(size, size);
  c.lineWidth = 1.35 / size; c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = color; c.fillStyle = color;
  switch (shape) {
    case 'cross':
      polygon(c,[[-.19,-1],[.19,-1],[.19,-.46],[.72,-.46],[.72,-.10],[.19,-.1],[.19,.95],[-.19,.95],[-.19,-.1],[-.72,-.1],[-.72,-.46],[-.19,-.46]],true);c.stroke();break;
    case 'shield':
      c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(.7,-.96,.82,-.6);c.quadraticCurveTo(.9,.39,0,.97);
      c.quadraticCurveTo(-.9,.39,-.82,-.6);c.quadraticCurveTo(-.7,-.96,0,-1);c.stroke();
      polygon(c,[[0,-.67],[0,.56]]);c.stroke();break;
    case 'blade':
      polygon(c,[[.68,-1],[.23,.12],[-.22,.42],[-.12,-.14],[.68,-1]],true);c.stroke();
      polygon(c,[[-.65,.12],[.18,.77]]);c.stroke();polygon(c,[[-.18,.5],[-.55,1]]);c.stroke();break;
    case 'brokenBlade':
      polygon(c,[[-.78,.70],[-.38,.30],[-.17,.50],[-.54,.88],[-.78,.70]],true);c.stroke();
      polygon(c,[[-.50,.04],[-.07,.47],[.18,.24],[-.06,.08],[.20,-.07],[.60,-.89],[.09,-.53],[-.12,-.23],[-.50,.04]]);c.stroke();break;
    case 'flame':
      c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-.95,.8,-.98,.11,-.45,-.38);
      c.quadraticCurveTo(-.32,.02,-.06,.06);c.quadraticCurveTo(.2,-.43,.02,-1);
      c.bezierCurveTo(1.13,-.37,1.01,.81,0,1);c.stroke();break;
    case 'talisman':
      c.strokeRect(-.53,-.91,1.06,1.82);
      polygon(c,[[-.3,-.57],[.25,-.24],[-.28,.06],[.28,.38],[-.23,.62]]);c.stroke();break;
    case 'eye':
      c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(0,-1.26,1,0);c.quadraticCurveTo(0,1.26,-1,0);c.stroke();
      oval(c,0,0,.18,.31);c.fill();break;
    case 'crystal':
      polygon(c,[[0,-1],[.69,-.22],[0,1],[-.69,-.22]],true);c.stroke();
      polygon(c,[[0,-1],[.22,-.22],[0,1],[-.22,-.22],[0,-1]]);c.stroke();break;
    case 'flask':
      polygon(c,[[-.35,-1],[.35,-1],[.35,-.33],[.85,.66],[.58,.9],[-.58,.9],[-.85,.66],[-.35,-.33]],true);c.stroke();
      polygon(c,[[-.60,.40],[.60,.40]]);c.stroke();break;
    case 'arrow':
      polygon(c,[[-.72,.76],[.7,-.76],[.62,-.04],[.7,-.76],[0,-.70]]);c.stroke();
      polygon(c,[[-.77,.11],[-.91,.95],[-.1,.78]]);c.stroke();break;
    case 'bolt':
      polygon(c,[[.27,-1],[-.77,.14],[-.08,.08],[-.28,1],[.75,-.25],[.12,-.15]],true);c.stroke();break;
    case 'crescent':
      c.beginPath();c.moveTo(.34,-.92);c.quadraticCurveTo(-.65,0,.73,.67);c.bezierCurveTo(-1.22,1.38,-1.29,-.61,.34,-.92);c.stroke();break;
    case 'alert':
      polygon(c,[[0,-.84],[0,.21]]);c.stroke();oval(c,0,.70,.13,.13);c.fill();break;
    case 'broken':
      polygon(c,[[-.22,-.84],[-.85,0],[-.21,.83],[.04,.28],[-.22,.08],[.19,-.15],[.03,-.48],[.20,-.83],[.85,0],[.19,.84]]);c.stroke();break;
    case 'down':
      for (const j of [-.45,.27]) {polygon(c,[[-.74,j],[0,j+.58],[.74,j]]);c.stroke();}
      break;
    case 'hourglass':
      polygon(c,[[-.62,-.82],[.62,-.82],[-.57,.82],[.57,.82]],true);c.stroke();break;
    case 'star':
      polygon(c,[[0,-1],[.23,-.23],[1,0],[.23,.23],[0,1],[-.23,.23],[-1,0],[-.23,-.23]],true);c.stroke();break;
    case 'silence':
      polygon(c,[[-.84,.31],[-.3,.31],[.32,.75],[.32,-.75],[-.3,-.31],[-.84,-.31]],true);c.stroke();
      polygon(c,[[.52,-.43],[1,.45],[1,-.43],[.52,.45]]);c.stroke();break;
    case 'blind':
      c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(0,-1.28,1,0);c.quadraticCurveTo(0,1.28,-1,0);c.stroke();
      polygon(c,[[-.8,.84],[.84,-.84]]);c.stroke();break;
    case 'anchor':
      polygon(c,[[0,-.89],[0,.73],[-.64,.44],[-.91,.06]]);c.stroke();
      polygon(c,[[0,.73],[.64,.44],[.91,.06]]);c.stroke();
      polygon(c,[[-.49,-.37],[.49,-.37]]);c.stroke();break;
    case 'mend':
      polygon(c,[[-.93,-.22],[.93,-.22],[.93,.22],[-.93,.22]],true);c.stroke();
      polygon(c,[[-.71,.78],[.75,-.79]]);c.stroke();break;
    case 'drops':
      polygon(c,[[-.53,-.85],[-.11,-.12],[-.54,.24],[-.92,-.12]],true);c.stroke();
      polygon(c,[[.36,-.24],[.90,.49],[.36,.92],[-.14,.48]],true);c.stroke();break;
    case 'drop':
      c.beginPath();c.moveTo(0,-.95);c.bezierCurveTo(.46,-.42,.9,.14,.66,.62);
      c.quadraticCurveTo(0,1.25,-.66,.62);c.bezierCurveTo(-.9,.14,-.46,-.42,0,-.95);c.stroke();break;
  }
  c.restore();
}

function colorOf(entry) {
  if (entry.type==='mana') return entry.role==='hexer'?'#bf9dff':'#82ddff';
  if (entry.type==='heal'||entry.type==='renew'||entry.kind==='renew') return entry.role==='priest'?'#ffeda2':'#b7f6a1';
  return themes[entry.role]?.[0] ?? entry.color ?? '#f7d994';
}

function shapeOf(entry) {
  if (entry.kind==='haste') return 'arrow';
  if (entry.kind==='crit') return 'eye';
  if (entry.kind==='dodge') return 'crescent';
  return themes[entry.role]?.[1] ?? 'star';
}

function halo(c,x,y,rx,ry,color,opacity,angle=0,fraction=1) {
  c.save();
  c.globalAlpha*=opacity;
  c.strokeStyle=color;c.lineWidth=1.18;
  oval(c,x,y,rx,ry,angle,angle+TAU*fraction);c.stroke();
  c.globalAlpha*=.42;c.lineWidth=2.8;
  oval(c,x,y,rx,ry,angle,angle+TAU*fraction);c.stroke();
  c.restore();
}

function trails(c,x,y,t,color,count,spread,height,descending=false) {
  c.lineCap='round';
  for(let i=0;i<count;i++){
    const a=i*2.39996,tick=unit(t*(1.23+i%4*.22)-i%5*.055);
    if(!tick||tick===1)continue;
    const progress=descending?1-tick:tick;
    const dx=Math.cos(a)*spread*(.32+progress*.68), dy=Math.sin(a)*6;
    const py=y+dy-progress*height*(.48+i%4*.17);
    const px=x+dx, w=1+i%3*.62;
    c.globalAlpha=(1-tick)*.85;c.strokeStyle=color;c.lineWidth=w;
    polygon(c,[[px-dx*.12,py+(descending?-8:8)],[px,py]]);c.stroke();
    c.globalAlpha=(1-tick)*.95;c.fillStyle=bright;c.fillRect(px-w/2,py-w/2,w,w);
  }
}

function measure(c,project,at,radius,portion=1) {
  const points=Array.from({length:49},(_,i)=>{
    const a=i/48*TAU*portion;
    return project(at.x+Math.cos(a)*radius,at.y+Math.sin(a)*radius);
  });
  polygon(c,points,portion===1);
}

export function paintSupportGround(c,effects,state,project,hero,now) {
  for(const e of effects){
    if(e.type==='mageField'&&now<e.until){
      c.save();c.globalAlpha*=.61*Math.min(1,(e.until-now)/550);
      c.strokeStyle='#ffdfa0';c.lineWidth=1.5;measure(c,project,e.at,e.radius);c.stroke();
      c.strokeStyle='#8fbfff';c.lineWidth=1;measure(c,project,e.at,e.radius*.78);c.stroke();
      c.restore();continue;
    }
    if(e.type!=='range'&&e.type!=='summon'&&e.type!=='dismiss')continue;
    const t=unit((now-e.time)/(e.until-e.time)), [x,y]=project(e.at.x,e.at.y);
    const color=e.type==='range'?marks[e.kind][0]:colorOf(e);
    c.save();c.strokeStyle=color;
    if(e.type==='range'){
      c.setLineDash([7,5]);c.lineWidth=1.25;c.globalAlpha=.57*(1-t);
      measure(c,project,e.at,e.radius);c.stroke();
      c.setLineDash([]);c.lineWidth=2;c.globalAlpha=.53*(1-t);
      measure(c,project,e.at,e.radius*(.12+.88*easeOut(t)));c.stroke();
    }else{
      const r=13+17*easeOut(t);
      halo(c,x,y,r,r*groundScale,color,.82*(1-t));
      halo(c,x,y,r*.72,r*.72*groundScale,color,.5*(1-t),t*3,.76);
      c.globalAlpha=(1-t)*.5;
      for(let i=0;i<4;i++){
        const a=i*TAU/4;
        glyph(c,'talisman',x+Math.cos(a)*r,y+Math.sin(a)*r*groundScale,3.6,color);
      }
    }
    c.restore();
  }
  if(!state.length)return;
  const [x,y]=project(hero.x,hero.y);
  const visible=state.filter(e=>e.type!=='summonPower');
  for(const [i,e] of visible.slice(0,4).entries()){
    const tint=colorOf(e), r=18+i*3;
    const remaining=unit((e.until-now)/(e.until-e.start));
    const fade=unit((e.until-now)/250);
    halo(c,x,y+1,r,r*groundScale,tint,.24*fade);
    halo(c,x,y+1,r,r*groundScale,tint,.80*fade,-Math.PI/2,remaining);
  }
}

function paintAffliction(c,x,y,height,active,now){
  const primary=active.find(([kind])=>kind==='petrify'||kind==='root'||kind==='silence'||kind==='antiheal');
  if(!primary)return;
  const [kind,entry]=primary, color=conditions[kind].color;
  const scale=Math.max(.86,Math.min(1.65,height/57)), fade=unit((entry.until-now)/270);
  c.save();c.translate(x,y);c.scale(scale,scale);c.globalAlpha=.70*fade;
  c.lineWidth=1.1;c.strokeStyle=color;c.lineJoin='round';
  if(kind==='petrify'){
    c.fillStyle='#929a927b';
    for(const side of [-1,1]){
      const s=i=>i*side;
      polygon(c,[[s(9),1],[s(20),-9],[s(19),-28],[s(10),-43],[s(7),-31],[s(13),-21],[s(8),-15]],true);
      c.fill();c.stroke();
      polygon(c,[[s(17),-27],[s(13),-25],[s(15),-17],[s(10),-12]]);c.stroke();
    }
  }else if(kind==='root'){
    halo(c,0,1,20,6,color,.84);c.fillStyle='#8bd5fb55';
    for(const side of [-1,1]){
      polygon(c,[[side*7,2],[side*11,-13],[side*15,-17],[side*20,-5],[side*17,2]],true);c.fill();c.stroke();
    }
  }else if(kind==='silence'){
    for(const angle of [now/260,now/260+Math.PI])halo(c,0,-31,17,5,color,.78,angle,.31);
    glyph(c,'silence',15,-27,5,color);
  }else{
    halo(c,0,1,20,6,color,.75);
    glyph(c,'mend',20,-15,5.5,color);
  }
  c.restore();
}

export function paintSupportMarks(c,x,y,height,active,now,iconsOnly=false) {
  if(!iconsOnly)paintAffliction(c,x,y,height,active,now);
  const entries=active.filter(([kind])=>marks[kind]).sort(([a],[b])=>(b==='taunt')-(a==='taunt')).slice(0,4);
  for(const [i,[kind,entry]] of entries.entries()){
    const [color,shape]=marks[kind], px=x+(i-(entries.length-1)*.5)*15, py=y-height-9;
    c.save();c.globalAlpha=.94*unit((entry.until-now)/330);
    c.fillStyle='#1c1926';c.strokeStyle=color;c.lineWidth=1;
    polygon(c,[[px-6,py-4],[px-3,py-7],[px+3,py-7],[px+6,py-4],[px+6,py+4],[px+3,py+7],[px-3,py+7],[px-6,py+4]],true);
    c.fill();c.stroke();
    glyph(c,shape,px,py,3.85,color);
    if(entry.stacks>1){
      c.fillStyle='#fff5d5';c.font='bold 8px system-ui';c.textAlign='right';
      c.strokeStyle='#211726';c.lineWidth=2;c.strokeText(String(entry.stacks),px+8,py+6);
      c.fillText(String(entry.stacks),px+8,py+6);
    }
    if(entry.duration){
      const remaining=unit((entry.until-now)/entry.duration);
      c.strokeStyle=color;c.lineWidth=1;
      polygon(c,[[px-5,py+8],[px-5+10*remaining,py+8]]);c.stroke();
    }
    c.restore();
  }
}

export function paintProtection(c,x,y,now){
  const mint='#afffda';
  halo(c,x,y,24,8,mint,.48,now/460,.31);
  halo(c,x,y,24,8,mint,.48,Math.PI+now/460,.31);
  c.save();c.globalAlpha=.78;glyph(c,'shield',x+24,y-35,6,mint);c.restore();
}

export function paintSupportPet(c,x,y,boon,now,height=41) {
  if(!boon)return;
  const color=colorOf(boon);
  halo(c,x,y,15,5,color,.70+.14*Math.sin(now/145));
  c.save();c.globalAlpha=.86;
  glyph(c,'talisman',x,y-height,5,color);c.restore();
}

function guardAura(c,x,y,e,clock,color,fade){
  const motion=clock/440, width=25, height=59;
  if(e.role==='priest'||e.role==='alchemist'){
    const glaze=c.createLinearGradient(x-width,y-25,x+width,y-25);
    glaze.addColorStop(0,color);glaze.addColorStop(.28,'transparent');
    glaze.addColorStop(.72,'transparent');glaze.addColorStop(1,color);
    c.globalAlpha=.23*fade;c.fillStyle=glaze;
    c.beginPath();c.moveTo(x-width,y-6);
    c.bezierCurveTo(x-width-6,y-33,x-width+3,y-height+9,x,y-height);
    c.bezierCurveTo(x+width-3,y-height+9,x+width+6,y-33,x+width,y-6);
    c.quadraticCurveTo(x,y+9,x-width,y-6);c.fill();
    c.lineWidth=1.1;c.strokeStyle=color;c.globalAlpha=.53*fade;c.stroke();
    for(const side of [-1,1]){
      if(e.role==='priest'){
        c.beginPath();c.moveTo(x+side*7,y-9);c.quadraticCurveTo(x+side*19,y-37,x,y-height);c.stroke();
      }else glyph(c,'drop',x+side*(18+3*Math.sin(motion)),y-14-(clock*.032)%29,3.5,color);
    }
    return;
  }
  for(const side of [-1,1]){
    const sx=x+side*(21+Math.sin(motion)*2);
    c.globalAlpha=fade*(.5+.09*Math.sin(motion));
    glyph(c,shapeOf(e),sx,y-22+Math.cos(motion)*2,6.5,color);
    c.strokeStyle=color;c.lineWidth=1.25;
    if(e.role==='berserker'){
      polygon(c,[[sx,y-44],[sx+side*6,y-36],[sx+side*3,y-29],[sx+side*9,y-22],[sx+side*3,y-14],[sx,y-5]]);
    }else if(e.role==='mage'){
      polygon(c,[[sx-side*3,y-45],[sx+side*7,y-34],[sx+side*10,y-23],[sx+side*7,y-12],[sx-side*3,y-2]]);
    }else {
      polygon(c,[[sx-side*3,y-36],[sx+side*5,y-31],[sx+side*5,y-15],[sx,y-10]]);
    }
    c.stroke();
  }
}

function aura(c,x,y,e,now){
  const color=colorOf(e), fade=unit((e.until-now)/270);
  if(e.type==='summonPower'||e.style==='dome'||e.style==='emberCoat'&&e.role==='samurai')return;
  c.save();c.globalAlpha=fade;
  if(e.type==='guard'){
    guardAura(c,x,y,e,now,color,fade);
  }else if(e.type==='dodge'){
    for(const side of [-1,1]){
      c.globalAlpha=fade*.32;
      glyph(c,'crescent',x+side*22,y-20,8,color);
    }
  }else if(e.type!=='renew'){
    const a=now/210;
    c.globalAlpha=fade*.8;
    glyph(c,shapeOf({...e,kind:e.type}),x+Math.sin(a)*2,y-50+Math.cos(a)*1.5,5,color);
  }
  c.restore();
}

function restoration(c,x,y,e,t,color) {
  const q=easeOut(t), mana=e.type==='mana', gentle=e.type==='renew';
  c.globalAlpha=(1-t)*(gentle?.50:.86);
  if(!gentle){
    const width=(mana?25:32)*(1-.65*t), height=(mana?64:79)*(1-.42*t);
    const fill=c.createLinearGradient(0,y-height,0,y+3);
    fill.addColorStop(0,'transparent');fill.addColorStop(.42,color);fill.addColorStop(1,'transparent');
    c.fillStyle=fill;c.globalAlpha*=.39;
    polygon(c,[[x-width,y],[x-width*.45,y-height],[x+width*.45,y-height],[x+width,y]],true);c.fill();
    if(e.role==='priest'&&!mana){
      c.globalAlpha=(1-t)*.78;c.strokeStyle=color;c.lineWidth=1.45;
      for(const side of [-1,1]){
        for(let i=0;i<5;i++){
          const s=18+q*18-i*2.6;
          c.beginPath();c.moveTo(x+side*4,y-22-i*3);
          c.quadraticCurveTo(x+side*s*.75,y-28-i*4,x+side*s,y-47-i*2);
          c.stroke();
        }
      }
    }
  }
  c.globalAlpha=1;
  halo(c,x,y,13+q*(gentle?17:27),5+q*8,color,(1-t)*.8);
  trails(c,x,y,t,color,gentle?7:18,gentle?19:31,gentle?41:72,mana);
  if(!gentle){
    c.globalAlpha=.96*(1-t);glyph(c,mana?'drop':themes[e.role]?.[1]??'cross',x,y-58-8*q,9+q*5,bright);
  }
  if(mana&&e.amount&&t>.12){
    c.globalAlpha=unit(t*7)*unit((1-t)*3);
    c.font='bold 11px system-ui, sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#14212b';c.fillStyle='#d4faff';
    const label='MP +'+e.amount;
    c.strokeText(label,x+21,y-45-q*21);c.fillText(label,x+21,y-45-q*21);
  }
}

export function paintSupportEffects(c,effects,state,project,hero,now,positionAt) {
  const [hx,hy]=project(hero.x,hero.y);
  for(const e of state){
    if(e.id==='ninja-sup-7')paintChakraArmor(c,hx,hy,now,{alpha:.62});
    else aura(c,hx,hy,e,now);
  }
  for(const e of effects){
    if(e.type==='range')continue;
    const t=unit((now-e.time)/(e.until-e.time));
    if(t>=1||now<e.time)continue;
    if(e.mob&&!e.mob.hp)continue;
    const at=e.mob?positionAt(e.mob,now):e.at;
    const [x,y]=project(at.x,at.y), color=colorOf(e);
    c.save();c.lineJoin='round';c.lineCap='round';
    switch(e.type){
      case 'ninjaDecoy':paintNinjaDecoy(c,x,y,t);break;
      case 'jesterDecoy':paintJesterDecoy(c,x,y,t);break;
      case 'heal': case 'mana': case 'renew':
        restoration(c,hx,hy,e,t,color);break;
      case 'buff': {
        if(e.style==='dome')break;
        const px=e.kind==='summonPower'?x:hx, py=e.kind==='summonPower'?y:hy;
        halo(c,px,py,13+easeOut(t)*25,4+easeOut(t)*10,color,(1-t)*.8);
        trails(c,px,py,t,color,e.kind==='dodge'?8:15,33,60);
        c.globalAlpha=(1-t)**1.35;
        glyph(c,shapeOf(e),px,py-36-easeOut(t)*19,8+easeOut(t)*9,bright);
        break;
      }
      case 'guardHit': {
        const [sx,sy]=project(e.source.x,e.source.y);
        const a=Math.atan2(sy-y,sx-x), px=x+Math.cos(a)*24, py=y-25+Math.sin(a)*12;
        const q=easeOut(t);
        c.translate(px,py);c.rotate(a*.32);
        c.globalAlpha=1-t;c.strokeStyle=color;c.lineWidth=2.4;
        oval(c,0,0,5+q*23,4+q*28,-1.24,1.24);c.stroke();
        c.lineWidth=1;c.strokeStyle=bright;
        oval(c,-3,0,3+q*14,4+q*20,-1.12,1.12);c.stroke();
        c.rotate(-a*.32);glyph(c,'shield',0,-4,9+q*4,bright);
        trails(c,0,10,t,color,12,26,36);
        c.globalAlpha=unit((1-t)*2);c.font='bold 10px system-ui, sans-serif';c.textAlign='center';
        c.fillStyle=bright;c.strokeStyle='#1b1713';c.lineWidth=3;
        const label='減傷 '+e.amount;
        c.strokeText(label,0,-20-q*12);c.fillText(label,0,-20-q*12);
        break;
      }
      case 'dodgeHit': {
        const [sx,sy]=project(e.source.x,e.source.y), a=Math.atan2(sy-y,sx-x);
        c.globalAlpha=(1-t)*.9;
        glyph(c,'crescent',x-Math.cos(a)*easeOut(t)*22,y-24-Math.sin(a)*12,11,color);
        trails(c,x,y,t,color,8,28,30);break;
      }
      case 'cleanse': case 'immunity': {
        const mint=e.type==='cleanse'?'#beffe0':'#a9edf8', q=easeOut(t);
        halo(c,hx,hy,12+q*31,4+q*10,mint,(1-t)*.84);
        trails(c,hx,hy,t,mint,e.type==='cleanse'?18:8,32,61);
        c.globalAlpha=(1-t)*.93;
        glyph(c,e.type==='cleanse'?'star':'shield',hx+20,hy-38-q*16,10,mint);
        if(e.blocked){
          c.font='bold 11px system-ui, sans-serif';c.textAlign='left';
          c.fillStyle=mint;c.strokeStyle='#19272c';c.lineWidth=3;
          c.strokeText('免疫',hx+29,hy-34-q*16);c.fillText('免疫',hx+29,hy-34-q*16);
        }
        break;
      }
      case 'resist': {
        c.globalAlpha=(1-t)*.85;
        glyph(c,'shield',x+26,y-42-easeOut(t)*9,6,'#d5d9e3');
        c.font='bold 11px system-ui, sans-serif';c.textAlign='left';c.fillStyle='#ece9ee';
        c.strokeStyle='#26222b';c.lineWidth=3;
        c.strokeText('抗控制',x+34,y-39-easeOut(t)*9);c.fillText('抗控制',x+34,y-39-easeOut(t)*9);
        break;
      }
      case 'backlash': {
        c.globalAlpha=(1-t)*.9;
        glyph(c,'bolt',hx,hy-53,12,'#ffad8e');
        halo(c,hx,hy,14+easeOut(t)*13,5+easeOut(t)*4,'#ff775d',(1-t)*.8);
        trails(c,hx,hy,t,'#ff775d',13,29,56);break;
      }
      case 'mark': {
        const [markColor,shape]=marks[e.kind], q=easeOut(t);
        halo(c,x,y,10+q*19,4+q*6,markColor,(1-t)*.76);
        c.globalAlpha=(1-t)*.86;
        glyph(c,shape,x,y-47-q*10,7+q*6,markColor);
        if(e.kind==='taunt'){
          const [sx,sy]=project(e.source.x,e.source.y);
          const a=Math.atan2(sy-y,sx-x);
          c.translate(x,y-17);c.rotate(a);c.strokeStyle=markColor;c.lineWidth=2;
          for(let i=0;i<3;i++){
            const offset=19+i*7+q*9;
            polygon(c,[[offset-5,-5],[offset,0],[offset-5,5]]);c.stroke();
          }
        }
        break;
      }
      case 'summon': case 'dismiss':
        trails(c,x,y,t,color,e.type==='summon'?16:9,29,62,e.type==='dismiss');
        c.globalAlpha=(1-t)*.93;glyph(c,'talisman',x,y-36-t*28,9,color);break;
      case 'fade': {
        const px=e.kind==='summonPower'?x:hx,py=e.kind==='summonPower'?y:hy;
        halo(c,px,py,13+easeOut(t)*11,5+easeOut(t)*4,color,(1-t)*.63);
        trails(c,px,py,t,color,5,16,39);break;
      }
    }
    c.restore();
  }
}


export const summonArtKind=pet=>pet.kuman?'kuman':pet.visualKind??(pet.familiar?'familiar':'jiangshi');

export function summonLabelHeight(kind,lift=0){
  const head={jiangshi:100,kuman:80,imp:70,familiar:63}[kind]??70;
  return head*summonBodyScales[kind]+lift;
}

export function paintSpiritFamiliar(c,pet,x,y,now,kind,{lowPower=false,reduced=false}={}){
  const imp=kind==='imp', size=summonBodyScales[kind];
  if(!size)return;
  const age=now-pet.attackAt, charge=age>=0&&age<370?Math.sin(age*Math.PI/370):0;
  const phase=reduced?0:now/330;
  paintSceneShadow(c,x,y+1,24*size,.64,8*size);
  c.save();c.translate(x,y);c.scale(size,size);
  const opacity=Math.min(1,.45+Math.max(0,now-pet.born)*.002);
  c.globalAlpha*=opacity;
  c.translate(0,-20-Math.sin(phase)*3-charge*3);
  if(!lowPower&&!reduced)glow(c,0,0,31,imp?'#9a5de0':'#65d9ec',.45);
  function facet(points,color,edge){
    polygon(c,points,true);c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=1;c.stroke();}
  }
  if(imp){
    const flap=Math.sin(phase*2.1)*4+charge*7, side=pet.aim?Math.sign(pet.aim.x+pet.aim.y)||1:1;
    for(const wing of [-1,1]){
      c.save();c.scale(wing,1);
      facet([[2,0],[9,-8],[22,-16-flap],[22,-5],[17,-6],[15,2],[10,0],[5,6]],'#432555','#b778d8');
      facet([[7,-4],[21,-14-flap],[16,-4],[11,0]],'#734582');
      c.restore();
    }
    c.save();c.scale(side,1);
    facet([[-7,-2],[-3,-7],[5,-7],[8,-2],[5,6],[0,11],[-5,6]],'#654276','#30243e');
    facet([[-9,-11],[-11,-21],[-4,-16],[4,-17],[12,-21],[10,-11],[8,-5],[4,-3],[3,1],[-4,0],[-5,-4],[-9,-5]],'#e4d7c7','#392c49');
    facet([[-9,-10],[-5,-9],[-1,-11],[0,-8],[-2,-7],[-7,-7]],'#544360');
    facet([[1,-10],[7,-10],[9,-12],[8,-7],[3,-7]],'#513754');
    fillOval(c,-4,-9,1,1.15,'#edacff');fillOval(c,5,-9,1,1.15,'#edacff');
    c.strokeStyle='#7f6980';c.lineWidth=.85;c.beginPath();c.moveTo(-3,-2);c.lineTo(-3,-4);c.lineTo(3,-4);c.lineTo(3,-2);c.stroke();
    c.restore();
    for(let i=0;i<(lowPower||reduced?1:3);i++){
      const flicker=Math.sin(phase*2+i*2.1);
      const fx=(i-1)*10, fy=6+flicker*4;
      facet([[fx-2,fy+3],[fx-1,fy-2],[fx+flicker*2,fy-5],[fx+2,fy-1],[fx+1,fy+3]],'#bc7afa');
    }
  }else{
    for(const [i,tilt] of [-.47,.58].entries()){
      c.save();c.rotate(tilt+Math.sin(phase*.53+i*Math.PI)*.4);
      c.strokeStyle=i?'#a9b9f0':'#9eeadd';c.lineWidth=1;
      c.beginPath();c.ellipse(0,0,24-i*3,8+i*3,0,0,TAU);c.stroke();
      for(let j=0;j<(lowPower||reduced?3:6);j++){
        const angle=j*TAU/6+(i?-1:1)*phase*.43;
        const dx=Math.cos(angle)*(24-i*3),dy=Math.sin(angle)*(8+i*3);
        facet([[dx-1.6,dy],[dx,dy-1.8],[dx+1.6,dy],[dx,dy+1.8]],i?'#bfcffe':'#a5ffed');
      }
      c.restore();
    }
    facet([[0,-21],[10,-9],[9,7],[0,18],[-9,7],[-10,-9]],'#4977a6','#a0f3f1');
    facet([[0,-21],[5,-8],[0,18],[-3,1]],'#bbf8f5');
    facet([[0,-21],[10,-9],[9,7],[0,18],[5,-8]],'#64bdde');
    facet([[-8,2],[0,-5],[9,2],[0,11]],'#9ee5ed');
    fillOval(c,0,1,2+charge*1.5,3.1,'#e9fffc');
  }
  c.restore();
}
