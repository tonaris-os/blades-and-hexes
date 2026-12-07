import { paintEnchantEdge } from './map-economy-fx.js';
import { drawSprite } from './map-vfx-drawing.js';
import { paintMythicAura } from './map-hit-feedback.js';
import { paintArmorLayer } from './map-paperdoll-art.js';

let original, summoned;
const fullTurn = Math.PI * 2;
export const heroDirections = 64;

export function heroHeadingOf(dx, dy, fallback = 8) {
  if (Math.hypot(dx, dy) < .0001) return fallback;
  const angle = Math.atan2((dy - dx) * .5, dx + dy);
  return (Math.round(angle / fullTurn * heroDirections) + heroDirections) % heroDirections;
}

async function decodeArt(source, columns, rows, width, height) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== columns * width || image.naturalHeight !== rows * height) {
    throw new Error('Unexpected character atlas dimensions');
  }
  return image;
}

export async function loadHeroArt(source, roleCount) {
  original = await decodeArt(source, 6, roleCount, 144, 112);
}

export async function loadSummonArt(source) {
  summoned = await decodeArt(source, 20, 4, 104, 96);
}

export const heroAtlas=()=>original;

const cycles = { idle: 3, walk: 6, attack: 5, skill: 6 };
const summonRow = [0, 1, 2, 3];
const offsets = { idle: 0, walk: 3, attack: 9, skill: 14 };

function originalFrame(facing, action, frame) {
  const back = facing > 32;
  const mirror = facing > 16 && facing < 48;
  const swing = action === 'attack' ? frame >= 1 && frame <= 3 : action === 'skill' && frame >= 2 && frame <= 4;
  const walking = action === 'walk' && (frame === 1 || frame === 2 || frame === 4 || frame === 5);
  return { column: (back ? 3 : 0) + (swing ? 2 : walking ? 1 : 0), mirror };
}

function paintPaperdoll(ctx,appearance,facing,size,pass,action,frame,role,column,time,reduced){
  if(!appearance)return;
  const direction=((Math.round(facing/8)%8)+8)%8;
  const back=direction>=5||direction===4;
  // Each heading has its own hand anchor and depth relative to the body.
  const hand=[[-12,-38,false],[-12,-39,false],[-11,-40,false],[-10,-41,true],
    [-9,-42,true],[-10,-41,true],[-11,-40,false],[-12,-39,false]][direction];
  ctx.save();ctx.scale(size,size);
  paintArmorLayer(ctx,appearance,role.id,direction,column,pass,time,reduced);
  const off=appearance.offhand;
  if(off&&hand[2]===(pass==='back')){
    ctx.save();ctx.translate(hand[0],hand[1]);
    ctx.fillStyle=off.metal;ctx.strokeStyle=off.trim;ctx.lineWidth=1;
    ctx.beginPath();
    if(off.kind==='crossbow'){
      ctx.moveTo(-5,-3);ctx.lineTo(5,-3);ctx.lineTo(3,1);ctx.lineTo(1,1);ctx.lineTo(1,6);ctx.lineTo(-1,6);ctx.lineTo(-1,1);ctx.lineTo(-3,1);ctx.closePath();
    }else if(off.kind==='mirror'){
      ctx.ellipse(0,0,5,6,0,0,fullTurn);
    }else if(off.kind==='shield'){
      ctx.moveTo(-5,-7);ctx.lineTo(5,-7);ctx.lineTo(5,2);ctx.lineTo(0,8);ctx.lineTo(-5,2);ctx.closePath();
    }else{
      ctx.moveTo(-4,-4);ctx.lineTo(4,-4);ctx.lineTo(3,4);ctx.lineTo(-3,4);ctx.closePath();
    }
    ctx.fill();ctx.stroke();ctx.restore();
  }
  if(pass==='front'){
    const head=appearance.head,body=appearance.body,feet=appearance.feet;
    // Greatsword's source cel is taller than the other ten roles.
    const headY=role.id==='greatsword'?-69:-63;
    if(head&&!head.vocation){
      ctx.fillStyle=head.metal;ctx.strokeStyle=head.trim;ctx.lineWidth=.8;
      ctx.beginPath();ctx.ellipse(0,headY,5,3,0,Math.PI,fullTurn);ctx.lineTo(5,headY+1);ctx.lineTo(-5,headY+1);ctx.closePath();ctx.fill();ctx.stroke();
    }
    if(body&&!body.vocation){
      ctx.fillStyle=body.armorClass==='ROBE'?body.cloth:body.metal;
      ctx.strokeStyle=body.trim;ctx.lineWidth=.8;
      ctx.beginPath();ctx.moveTo(-6,-51);ctx.lineTo(5,-51);ctx.lineTo(7,-46);ctx.lineTo(4,-36);
      ctx.lineTo(-5,-36);ctx.lineTo(-7,-45);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle=body.cloth;ctx.lineWidth=1.3;
      ctx.beginPath();ctx.moveTo(-5,-47);ctx.lineTo(0,back?-44:-42);ctx.lineTo(5,-47);ctx.stroke();
    }
    if(feet&&!feet.vocation){
      const stride=action==='walk'&&(frame===1||frame===2||frame===4||frame===5)?2:0;
      ctx.fillStyle=feet.metal;ctx.strokeStyle=feet.trim;ctx.lineWidth=.7;
      for(const [x,y] of [[-5,-4-stride],[5,-4+stride]]){
        ctx.beginPath();ctx.ellipse(x,y,3.5,2,0,0,fullTurn);ctx.fill();ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function paintHero(ctx, role, x, y, { facing = 8, action = 'idle', frame = 0, scale = 1, fallen = false, marker = true, shadow = true, pose, hit, emerge=1, gait, opacity=1, weaponGlow, appearance, time=0, reduced=false } = {}) {
  const pet = role.id === 'jiangshi';
  const sheet=pet?summoned:original;
  if(!sheet)return;
  if(action==='walk'&&gait?.walkFrame!==undefined)frame=gait.walkFrame;
  // Keep the authored head, body and equipment together as one cel.
  const source=pet?{column:offsets[action]+frame,mirror:false}:originalFrame(facing,action,frame);
  const row=pet?summonRow[Math.floor(facing/16)]:role.row;
  const width=pet?104:144, height=pet?96:112;
  const anchor=pet?81:100;
  const size = (pet ? 1.44 : .93) * scale;
  if(!pet&&!fallen&&appearance?.aura)paintMythicAura(ctx,x,y,scale,appearance.aura,time,reduced);
  ctx.save();
  ctx.translate(x, y);
  if(shadow){
    ctx.fillStyle='#1317156f';
    ctx.beginPath();ctx.ellipse(0,1,13*scale,4*scale,0,0,fullTurn);ctx.fill();
  }
  if (marker && !fallen) {
    const angle = facing * fullTurn / heroDirections, dx = Math.cos(angle), dy = Math.sin(angle);
    const radius = 13 * scale;
    ctx.beginPath();
    ctx.moveTo(dx * (radius + 5 * scale), dy * (radius + 5 * scale));
    ctx.lineTo(dx * radius - dy * 2.5 * scale, dy * radius + dx * 2.5 * scale);
    ctx.lineTo(dx * radius + dy * 2.5 * scale, dy * radius - dx * 2.5 * scale);
    ctx.closePath();
    ctx.fillStyle = (role.color ?? '#eed888') + 'b5';
    ctx.fill();
  }
  if (fallen) {
    ctx.translate(0, -9);
    ctx.globalAlpha *= .64;
  }
  if(emerge<1){
    ctx.beginPath();ctx.rect(-100,-120,200,122);ctx.clip();
    ctx.translate(0,Math.max(0,1-emerge)*61*scale);
  }
  const bob=fallen?0:(gait?.bob??0)*scale;
  ctx.translate((pose?.offsetX??0)+(hit?.x??0),(pose?.offsetY??0)+(hit?.y??0)-bob);
  ctx.globalAlpha*=opacity;
  if(source.mirror)ctx.scale(-1,1);
  ctx.imageSmoothingEnabled=true;
  if(!pet&&!hit?.flash)paintPaperdoll(ctx,appearance,facing,size,'back',action,frame,role,source.column,time,reduced);
  drawSprite(ctx,sheet,hit?.flash,source.column*width,row*height,width,height,
    -width*size/2,-anchor*size,width*size,height*size);
  if(!pet&&!hit?.flash)paintPaperdoll(ctx,appearance,facing,size,'front',action,frame,role,source.column,time,reduced);
  const glow=appearance?.main?.glow??weaponGlow;
  if(glow&&!fallen&&!pet){
    const swing=action==='attack'?Math.min(1,frame/6):0;
    const hand={x:(12+4*swing)*size,y:(-34+swing*5)*size};
    const tip={x:hand.x+(8+swing*10)*size,y:hand.y+((role.range??1)>4?-15:10-23*swing)*size};
    paintEnchantEdge(ctx,hand,tip,glow);
  }
  ctx.restore();
}

export function paintHeroPortrait(canvas,role) {
  if(!original)return;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.imageSmoothingEnabled=true;
  const size=Math.min(canvas.width,canvas.height);
  ctx.drawImage(original,49,role.row*112+17,49,49,(canvas.width-size)/2,(canvas.height-size)/2,size,size);
}

export function heroActionFrame(now,start,release,end) {
  if(now<release) return Math.min(3,Math.floor(Math.max(0,now-start)/Math.max(1,release-start)*4));
  return 4+Math.min(3,Math.floor((now-release)/Math.max(1,end-release)*4));
}

export function heroMotionFrame(action, elapsed, duration) {
  const count = cycles[action];
  const phase = Math.max(0, elapsed) / duration;
  if (action === 'idle' || action === 'walk') return Math.floor((phase % 1) * count);
  return Math.min(count - 1, Math.floor(phase * count));
}

