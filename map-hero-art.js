import { drawSprite } from './map-vfx-drawing.js';
import { paintMythicAura,paintMythicWings } from './map-hit-feedback.js';
import { getHeroPaletteCel,paintHeroGlints } from './map-hero-palette.js';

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
  const polymorph=!pet&&!fallen?appearance?.polymorph:null;
  const visualScale=scale*(polymorph?.scale??1);
  const size=(pet?1.44:.93)*visualScale;
  if(polymorph)paintMythicAura(ctx,x,y,visualScale,polymorph,time,reduced);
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
  const bob=fallen?0:(gait?.bob??0)*visualScale;
  ctx.translate((pose?.offsetX??0)+(hit?.x??0),(pose?.offsetY??0)+(hit?.y??0)-bob);
  ctx.globalAlpha*=opacity;
  if(polymorph)paintMythicWings(ctx,visualScale,polymorph.route,facing,time,reduced);
  if(source.mirror)ctx.scale(-1,1);
  ctx.imageSmoothingEnabled=true;
  const style=appearance??(weaponGlow?{main:{glow:weaponGlow}}:null);
  const palette=!pet&&!hit?.flash?getHeroPaletteCel(sheet,role,source.column,style):null;
  drawSprite(ctx,palette?.image??sheet,hit?.flash,palette?.image?0:source.column*width,palette?.image?0:row*height,width,height,
    -width*size/2,-anchor*size,width*size,height*size);
  if(palette&&!fallen&&!reduced)paintHeroGlints(ctx,palette,style,size,time);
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

