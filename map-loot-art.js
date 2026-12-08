import { lootItems, rarityInfo,rareDropStyle } from './map-loot-catalog.js';
import { additive,glow } from './map-vfx-drawing.js';
import { gearLabel } from './map-equipment-rules.js';
import { paintGearIcon,paintRelicIcon } from './map-gear-icons.js';
import { paintSceneShadow,paintSceneSprite } from './map-scene-sprites.js';
import { tomeArtElement } from './map-tome-art.js';
import { paintManualBook } from './map-skill-manuals.js';
import { lootLandingMs } from './map-loot.js';

const columns = 6, rows = 4, tile = 96;
const tomeTint={rune:'hue-rotate(25deg)',talisman:'sepia(.45)',palm:'hue-rotate(94deg)',relic:'saturate(.55) brightness(1.1)'};
let atlas;

export async function loadLootArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== columns * tile || image.naturalHeight !== rows * tile)
    throw new Error('Unexpected loot atlas dimensions');
  atlas = image;
  document.documentElement.style.setProperty('--loot-art', 'url("' + source + '")');
}

export function lootIcon(id,stack) {
  const item=lootItems[id];
  if(item.kind==='equipment'){
    const icon=document.createElement('canvas');
    icon.width=icon.height=40;icon.className='loot-icon gear-item-icon';
    icon.setAttribute('aria-hidden','true');
    paintGearIcon(icon.getContext('2d'),id,0,0,40,stack);return icon;
  }
  if(item.tomeIcon)return tomeArtElement(item.tomeIcon,item.kind==='tomePage');
  if(item.kind==='manual'){
    const cover=document.createElement('canvas');
    cover.width=cover.height=32;
    cover.className='loot-icon manual-icon';
    cover.setAttribute('aria-hidden','true');
    paintManualBook(cover.getContext('2d'),item,0,0,32);
    return cover;
  }
  const icon = document.createElement('span'), index = item.icon;
  icon.className = 'loot-icon';
  const travel = lootItems[id].travel;
  if (travel) icon.dataset.scroll = travel;
  icon.setAttribute('aria-hidden', 'true');
  icon.style.backgroundPosition = (index % columns / (columns - 1) * 100) + '% ' +
    (Math.floor(index / columns) / (rows - 1) * 100) + '%';
  return icon;
}

export function paintGroundLoot(ctx,loot,widths,project,time,textScale=1){
  const [width,height]=widths;
  if(!atlas)return;
  for(const pile of loot){
    const [px,py]=project(pile.x,pile.y);
    if(px<-110||px>width+110||py<-65||py>height+55)continue;
    const age=Math.max(0,time-pile.fellAt),bounceAt=lootLandingMs*.68,t=Math.min(1,age/bounceAt);
    const [fromX,fromY]=pile.from?project(pile.from.x,pile.from.y):[px,py];
    for(const [index,item] of pile.items.entries()){
      const floorX=px+(index%4-(Math.min(4,pile.items.length)-1)/2)*24;
      const floorY=py+Math.floor(index/4)*19;
      const x=fromX+(floorX-fromX)*t;
      const floor=fromY+(floorY-fromY)*t;
      const lift=t<1?150*t*(1-t)+5*(1-t):age<lootLandingMs?8*Math.sin(Math.PI*(age-bounceAt)/(lootLandingMs-bounceAt)):0;
      const y=floor-lift;
      const entry=lootItems[item.id], mark=entry.icon, tone=rarityInfo[item.rarity].color;
      ctx.save();
      paintSceneShadow(ctx,x,floor+4,20,.78);
      const rare=rareDropStyle(item);
      if(rare&&t===1){
        lootBeam(ctx,x,floor,rare.rarity,rare.color,age);
        if(rare.trophy)collectionStar(ctx,x,floor-33,age);
      }
      else if(!rare&&t===1&&age<lootLandingMs)additive(ctx,c=>{
        c.globalAlpha*=.32*(lootLandingMs-age)/(lootLandingMs-bounceAt);
        c.fillStyle=tone;c.fillRect(x-.75,floor-22,1.5,22);
      });
      if(entry.kind==='equipment')paintGearIcon(ctx,item.id,x-12,y-12,24,item);
      else if(entry.tomeIcon){
        const cover=entry.kind==='tomePage'?'pages':entry.tomeIcon==='scroll'?'scroll':'manual';
        paintRelicIcon(ctx,cover,x-12,y-12,24,tomeTint[entry.tomeIcon]);
      }else if(entry.kind==='manual')paintRelicIcon(ctx,'manual',x-12,y-12,24);
      else if(entry.travel||mark===15)paintRelicIcon(ctx,'scroll',x-12,y-12,24);
      else if(entry.effect?.endsWith('_cache')||entry.effect==='quest_powder')paintSceneSprite(ctx,'chest',x,y+10,25,25);
      else ctx.drawImage(atlas,mark%columns*tile,Math.floor(mark/columns)*tile,tile,tile,x-12,y-12,24,24);
      ctx.font='700 '+10*textScale+'px "Microsoft JhengHei", sans-serif';
      ctx.textAlign='center';ctx.strokeStyle='#17170f';ctx.lineWidth=3*textScale;ctx.fillStyle=tone;
      const name=(gearLabel(item)??entry.name)+(item.quantity>1?' ×'+item.quantity:'');
      ctx.strokeText(name,x,floor+17,122);
      ctx.fillText(name,x,floor+17,122);
      if(rare?.trophy){
        const badge='[可登錄收藏]';
        ctx.fillStyle='#ffd691';ctx.strokeText(badge,x,floor+29,122);ctx.fillText(badge,x,floor+29,122);
      }
      ctx.restore();
    }
  }
}

export const pickupFlightMs=240;
export function paintPickupFlights(ctx,flights,project,hero,time){
  const [heroX,heroY]=project(hero.x,hero.y);
  additive(ctx,c=>{
    for(const flight of flights){
      const t=Math.max(0,Math.min(1,(time-flight.at)/pickupFlightMs)),p=t*t;
      const [x,y]=project(flight.x,flight.y);
      const nowX=x+(heroX-x)*p,nowY=y+(heroY-25-y)*p-Math.sin(t*Math.PI)*16;
      const color=rarityInfo[flight.rarity].color;
      c.strokeStyle=color;c.globalAlpha=.65*(1-t);c.lineWidth=2;
      c.beginPath();c.moveTo(x+(nowX-x)*.72,y+(nowY-y)*.72);c.lineTo(nowX,nowY);c.stroke();
      glow(c,nowX,nowY,8,color,(1-t)*.65);
    }
  });
}

function collectionStar(ctx,x,y,age){
  additive(ctx,c=>{
    const size=8+Math.sin(age/140)*2;
    glow(c,x,y,18,'#d8873f',.39);
    c.fillStyle='#ffe0a4';c.beginPath();
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,r=i%2===0?size:size*.28;
      const sx=x+Math.cos(angle)*r,sy=y+Math.sin(angle)*r;
      if(i===0)c.moveTo(sx,sy);else c.lineTo(sx,sy);
    }
    c.closePath();c.fill();
  });
}

function lootBeam(ctx,x,y,rarity,color,time){
  const height=({rare:46,epic:66,legendary:86,mythic:108})[rarity];
  const pulse=.7+Math.sin(time/270)*.14;
  additive(ctx,c=>{
    c.globalAlpha*=pulse;
    const colors=rarity==='mythic'?['#dc8aff','#72ecff','#fff0a8']:[color];
    for(const [index,tone] of colors.entries()){
      const sx=x+(index-(colors.length-1)/2)*4, top=y-height+index*3;
      const line=c.createLinearGradient(sx,y,sx,top);
      line.addColorStop(0,tone);line.addColorStop(.28,tone+'a0');line.addColorStop(1,tone+'00');
      c.fillStyle=line;c.fillRect(sx-2.4,top,4.8,height);
      c.fillStyle='#fff1ce';c.globalAlpha*=.89;
      c.fillRect(sx-.57,y-height*.48,.95,height*.46);
    }
    glow(c,x,y-4,14,color,.27);
  });
}
