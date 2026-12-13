import { paintSeraphHalo, paintSeraphShield, paintSeraphWave, seraphLift } from './map-priest-fx.js';
import { paintProjectedArsenal, paintProjectionDomain, paintProjectionEcho, paintProjectionPetals } from './map-archer-fx.js';
import { paintTransmutationArc } from './map-alchemist-fx.js';
import { paintChakraArmor,paintChakraSlash,paintNinjaEcho } from './map-ninja-fx.js';
import { paintAstralCircles } from './map-mage-fx.js';
import { paintJesterCarnival,paintJesterEcho } from './map-jester-art.js';
import { additive,circle,crescentRibbon,diamond,energyTail,glow,ground,lowPowerEffects,path,TAU } from './map-vfx-drawing.js';
import { paintBloodSakura,paintShuraSigil } from './map-samurai-art.js';
import { offscreenSurface } from './map-render-viewport.js';

const frames={horse:0,bear:1,wings:2,bagua:3,sword:4,astrolabe:5};
const spiritFrames={hannya:2,'hannya-flare':3};
const avatarFrames={'warhorse':0,dullahan:1,'war-god':2,'truth-gate':3,'hex-idol':4,'wind-wings':5,'storm-bow':6,'storm-bow-drawn':7};
let art,spirits,avatars;

async function decodeAtlas(source,width,height){
  const image=new Image();
  image.src=source;
  await image.decode();
  if(image.naturalWidth!==width||image.naturalHeight!==height)
    throw new Error('Invalid rage awakening atlas dimensions');
  return image;
}

export async function loadRageArt(source='./world-rage-relics.webp',spiritSource='./world-rage-spirits.webp',avatarSource='./world-rage-avatars.webp'){
  [art,spirits,avatars]=await Promise.all([
    decodeAtlas(source,576,384),decodeAtlas(spiritSource,384,384),decodeAtlas(avatarSource,768,384),
  ]);
}

function sprite(ctx,name,x,y,width,height,{flip=false,rotation=0,alpha=1}={}){
  const avatar=Object.hasOwn(avatarFrames,name), spectral=Object.hasOwn(spiritFrames,name);
  const atlas=avatar?avatars:spectral?spirits:art,columns=avatar?4:spectral?2:3;
  const frame=(avatar?avatarFrames:spectral?spiritFrames:frames)[name];
  if(!atlas||frame===undefined)return false;
  const cellWidth=atlas.naturalWidth/columns,cellHeight=atlas.naturalHeight/2;
  ctx.save();ctx.translate(x,y);ctx.rotate(rotation);
  if(flip)ctx.scale(-1,1);
  ctx.globalAlpha*=alpha;
  ctx.imageSmoothingEnabled=true;
  ctx.drawImage(atlas,frame%columns*cellWidth,Math.floor(frame/columns)*cellHeight,cellWidth,cellHeight,
    -width/2,-height/2,width,height);
  ctx.restore();
  return true;
}

export function paintRageGround(ctx,form,x,y,time,reduced=false){
  if(!form)return;
  if(form.sprite==='storm-bow'){paintProjectionDomain(ctx,x,y,time,reduced,form.strength??1);return;}
  if(form.sprite==='shura'){
    ctx.save();ctx.globalAlpha*=form.strength??1;paintShuraSigil(ctx,x,y,time,reduced);ctx.restore();
    return;
  }
  const pulse=reduced?.5:.5+Math.sin(time/330)*.15;
  const alpha=Math.max(0,Math.min(1,form.strength??1));
  additive(ctx,c=>{
    c.globalAlpha*=alpha;
    ground(c,x,y,layer=>{
      glow(layer,0,0,41,form.color,.18+pulse*.08);
      circle(layer,0,0,20+pulse*3,form.color,1.35);
      circle(layer,0,0,28+pulse*3,form.color,.7);
      if(form.style==='wind'){
        layer.rotate(reduced?0:time/500);
        layer.strokeStyle=form.color;layer.lineWidth=1.8;
        for(let i=0;i<3;i++){
          layer.beginPath();layer.arc(0,0,24+i*4,i*1.72,i*1.72+1.22);layer.stroke();
        }
      }
      if(form.style==='miasma'){
        for(let i=0;i<4;i++){
          const angle=i*TAU/4+(reduced?0:time/1000);
          glow(layer,Math.cos(angle)*22,Math.sin(angle)*22,11,'#8b3ddb',.25);
        }
      }
    });
  });
}


function paintHexRelics(ctx,x,y,time,reduced){
  additive(ctx,c=>{
    for(let i=0;i<5;i++){
      const a=i*TAU/5+(reduced?0:time/780),px=x+Math.cos(a)*58,py=y-65+Math.sin(a)*25;
      glow(c,px,py,10,i%2?'#b868ff':'#9bff4c',.70);
      c.save();c.translate(px,py);c.rotate(a);
      if(i%2){
        path(c,[[-5,0],[5,0]],'#f6ead1',1.65);
        for(const n of [-5,5])circle(c,n,0,1.5,'#fff5cb',.8);
      }else{
        diamond(c,0,0,3,'#d7ff77');
        path(c,[[-5,-2],[-2,1],[0,-1],[2,1],[5,-2]],'#99f763',.75);
      }
      c.restore();
    }
  });
}

export function knightMountPose(facing,action,time,reduced=false){
  const side=facing>16&&facing<48?-1:1;
  const walking=action==='walk';
  const bobY=reduced?0:walking?Math.sin(time/88)*2.9:Math.sin(time/550)*1.15;
  return {side,bobY,horseX:-5*side,horseY:-32+bobY,riderX:-16*side,riderY:-17+bobY};
}

function paintWarhorse(ctx,mount,foreground){
  ctx.save();
  ctx.translate(mount.horseX,mount.horseY);
  if(mount.side<0)ctx.scale(-1,1);
  if(foreground){
    // Near pommel, saddle skirt and chamfron use the original horse pixels.
    path(ctx,[[-30,-12],[-25,-16],[-18,-15],[-15,-10],[-8,-9],[1,-13],[9,-19],
      [16,-24],[29,-17],[46,-10],[52,7],[42,21],[25,24],[9,25],[-5,24],[-19,19],[-30,8]]);
    ctx.closePath();ctx.clip();
  }
  sprite(ctx,'warhorse',0,0,158,106,{alpha:foreground?.97:.94});
  ctx.restore();
}


const shuraFlames=[];
function flameTexture(index){
  if(shuraFlames[index])return shuraFlames[index];
  const canvas=offscreenSurface(54,118), c=canvas.getContext('2d');
  const scarlet=index===0, mirrored=index===1;
  const fade=c.createLinearGradient(0,112,0,5);
  fade.addColorStop(0,'#170b1f00');
  fade.addColorStop(.19,scarlet?'#8f143bdb':'#411771d7');
  fade.addColorStop(.5,scarlet?'#df315fbb':'#7839a8b0');
  fade.addColorStop(.83,scarlet?'#ff7b6540':'#bb70e849');
  fade.addColorStop(1,'#200c2800');
  if(mirrored){c.translate(54,0);c.scale(-1,1);}
  c.beginPath();c.moveTo(24,117);
  c.bezierCurveTo(-4,105,7,68,15,50);c.bezierCurveTo(26,30,27,21,22,3);
  c.bezierCurveTo(48,22,31,47,38,51);c.bezierCurveTo(44,47,48,42,49,28);
  c.bezierCurveTo(65,79,42,110,24,117);c.fillStyle=fade;c.fill();
  c.beginPath();c.moveTo(29,105);
  c.bezierCurveTo(18,91,23,74,31,61);c.bezierCurveTo(36,74,36,80,37,86);
  c.bezierCurveTo(41,79,44,73,45,63);c.bezierCurveTo(47,88,39,101,29,105);
  const hot=c.createLinearGradient(12,99,39,57);
  hot.addColorStop(0,'#912f7b00');hot.addColorStop(.65,scarlet?'#ffc0978c':'#e1a4ff83');hot.addColorStop(1,'#56173200');
  c.fillStyle=hot;c.fill();
  shuraFlames[index]=canvas;
  return canvas;
}
function paintShuraAura(c,x,y,time,reduced){
  const quiet=reduced||lowPowerEffects(c), count=quiet?3:7;
  for(let i=0;i<count;i++){
    const phase=(time/(1170+i*62)+i/count)%1;
    const lateral=(i-(count-1)/2)*(quiet?19:8.8);
    const rise=phase*28;
    const sway=quiet?0:Math.sin(time/450+i*1.3)*5;
    c.save();c.globalAlpha*=.57*Math.sin(Math.PI*phase);
    c.translate(x+lateral+sway,y-5-rise);
    c.rotate(lateral*.006);
    const w=26+(i%3)*7, h=62+(i%4)*11;
    c.drawImage(flameTexture(i%2),-w*.5,-h,w,h);
    c.restore();
  }
  if(!quiet){
    c.save();c.globalAlpha*=.46;
    paintBloodSakura(c,x,y-48,(time/1100)%1,7);
    c.restore();
  }
}

function paintShuraWaves(ctx,x,y,angle,phase,reduced){
  ctx.save();
  ctx.globalAlpha*=1-phase*.71;
  for(const [offset,radius,color,edge] of [[-.25,56,'#9d4edd','#edb8ff'],[.38,65,'#df3b59','#ff897d']]){
    const heading=angle+offset;
    crescentRibbon(ctx,x,y+offset*13,heading,radius,1.72,'#350d23',18,false,phase);
    crescentRibbon(ctx,x,y+offset*13,heading,radius-2,1.66,color,12,false,phase);
    crescentRibbon(ctx,x,y+offset*13,heading,radius,1.61,edge,4,false,phase);
  }
  if(!reduced)paintBloodSakura(ctx,x,y,phase,8);
  ctx.restore();
}

export function paintRageAdornment(ctx,form,x,y,time,{facing=8,reduced=false,layer='back',action='idle',frame=0,
  scale=1,mount}={}){
  if(!form)return;
  const intensity=Math.max(0,Math.min(1,form.strength??1));
  const flip=facing>16&&facing<48;
  const pulse=reduced?0:Math.sin(time/350);
  const armed=action==='attack'||action==='skill',side=flip?-1:1;
  const release=armed&&frame>=1&&frame<=4,sweep=release?Math.min(1,frame/4):0;
  ctx.save();ctx.globalAlpha*=intensity;
  if(form.sprite==='wings')y-=seraphLift(time,reduced||lowPowerEffects(ctx))*scale*intensity;
  if(form.sprite==='dullahan'){
    mount??=knightMountPose(facing,action,time,reduced);
    ctx.translate(x,y);ctx.scale(scale,scale);x=0;y=0;
  }
  if(layer==='back'){
    if(form.sprite==='carnival')paintJesterCarnival(ctx,x,y,time,reduced||lowPowerEffects(ctx));
    if(form.sprite==='shura')paintShuraAura(ctx,x,y,time,reduced);
    if(form.sprite==='hannya')paintChakraArmor(ctx,x,y,time,{reduced,full:true,alpha:.72});
    if(form.sprite==='dullahan'){
      sprite(ctx,'dullahan',x+side*7,y-88+pulse*3,152,135,{flip,alpha:.67});
      paintWarhorse(ctx,mount,false);
    }
    if(form.sprite==='arsenal'){
      sprite(ctx,'war-god',x,y-70+pulse*2,151,139,{flip,alpha:.61});
    }
    if(form.sprite==='hex-idol')sprite(ctx,'hex-idol',x,y-76+pulse*2,151,138,{flip,alpha:.68});
    if(form.sprite==='storm-bow'){
      const angle=facing*TAU/64;
      paintProjectedArsenal(ctx,x,y,time,angle,{phase:release?sweep:0,reduced});
    }
    if(form.sprite==='truth-gate'){
      const gateY=y-73+pulse*2;
      sprite(ctx,'truth-gate',x,gateY,142,145,{flip,alpha:.72});
      ctx.save();
      ctx.globalAlpha*=.75;
      path(ctx,[[x,gateY+31],[x,gateY+10],[x-3,gateY-7],[x,gateY-26]],'#dbbc9a',2);
      for(const side of [-1,1]){
        path(ctx,[[x,gateY+12],[x+side*10,gateY+8],[x+side*20,gateY-2],[x+side*27,gateY-17]],'#dbbc9a',1.2);
        path(ctx,[[x+side*10,gateY+8],[x+side*16,gateY-13],[x+side*13,gateY-24]],'#dbbc9a',1.1);
        path(ctx,[[x,gateY+21],[x+side*11,gateY+25],[x+side*21,gateY+27]],'#dbbc9a',1.2);
      }
      ctx.restore();
    }
    if(form.sprite==='bear')sprite(ctx,'bear',x,y-52,116,100,{flip,alpha:.58+pulse*.04});
    if(form.sprite==='wings'){
      const bloom=release?1+sweep*.13:1;
      sprite(ctx,'wings',x,y-75+pulse*3,116*bloom,80,{alpha:.52});
      sprite(ctx,'wings',x,y-56+pulse*2,135*bloom,94,{alpha:.76});
      sprite(ctx,'wings',x,y-38-pulse*2,102*bloom,84,{alpha:.62});
      if(!reduced&&!lowPowerEffects(ctx))additive(ctx,layer=>{
        for(const side of [-1,1])for(let i=0;i<3;i++){
          const phase=(time/640+i*.29)%1;
          const sx=x+side*(38+i*9+phase*14),sy=y-68+i*16-phase*22;
          glow(layer,sx,sy,10+i*2,i===1?'#fff9d5':'#ffc977',(1-phase)*.52);
          path(layer,[[sx,sy],[sx+side*5,sy-4],[sx+side*8,sy-14]],'#ffda8e',1.25);
        }
      });
    }
    if(form.sprite==='bagua')sprite(ctx,'bagua',x,y-53,104,104,{rotation:reduced?0:time/6500,alpha:.48});
    if(form.sprite==='astrolabe')paintAstralCircles(ctx,x,y-73,time,reduced);
    additive(ctx,c=>glow(c,x,y-38,36,form.color,.12));
  }
  if(layer==='front'){
    if(form.sprite==='wings')paintSeraphHalo(ctx,x,y,time,reduced);
    if(form.sprite==='hannya'&&release)paintChakraSlash(ctx,x,y,facing,sweep,reduced);
    if(form.sprite==='shura'&&release){
      const angle=facing*TAU/64;
      paintShuraWaves(ctx,x+Math.cos(angle)*29,y-61+Math.sin(angle)*12,angle,sweep,reduced||lowPowerEffects(ctx));
    }
    if(form.sprite==='dullahan'){
      paintWarhorse(ctx,mount,true);
      additive(ctx,c=>{
        for(const offset of [-43,-24,25,45]){
          const phase=reduced?.5:(time/300+Math.abs(offset)*.046)%1;
          const py=y+mount.bobY+4-13*phase, px=x+offset;
          glow(c,px,py,7+phase*8,'#30b9ff',(1-phase)*.67);
          glow(c,px,py+2,4,'#cefbff',(1-phase)*.61);
        }
        if(release&&!reduced)energyTail(c,x+side*(42+sweep*20),y-76,flip?Math.PI+.24:-.24,47,5,'#55bdff',sweep);
      });
    }
    if(form.sprite==='arsenal'&&release){
      const angle=facing*TAU/64;
      crescentRibbon(ctx,x+Math.cos(angle)*21,y-43,angle,54,1.98,'#5bb1e8',11,false,sweep);
      crescentRibbon(ctx,x+Math.cos(angle)*21,y-43,angle,57,1.87,'#e1faff',4,false,sweep);
    }
    if(form.sprite==='hex-idol')paintHexRelics(ctx,x,y,time,reduced);
    if(form.sprite==='truth-gate'){
      const phase=reduced?.35:(time%780)/780;
      for(const side of reduced?[1]:[-1,1]){
        const edge=x+side*(48+Math.sin(phase*TAU)*5);
        paintTransmutationArc(ctx,edge,y-48,phase,'#f66b7f',reduced);
      }
    }
    additive(ctx,c=>{
      const count=reduced?0:lowPowerEffects(c)?2:7;
      for(let i=0;i<count;i++){
        const phase=(time*.00045+i/count)%1;
        const px=x+Math.sin(i*2.4+time/900)*(12+i*1.7);
        const py=y-4-phase*76;
        const flame=form.style==='inferno'||form.style==='charge';
        glow(c,px,py,flame?6+(i%3)*2:2.8+(i%3),flame&&i%2===0&&form.style==='inferno'?'#ad233b':form.color,(1-phase)*.52);
      }
    });
  }
  ctx.restore();
}

export function paintRageEvents(ctx,events,project,time,reduced=false){
  if(!events?.length)return;
  additive(ctx,c=>{
    let budget=reduced?12:24;
    for(let i=events.length-1;i>=0&&budget>0;i--){
      const event=events[i],age=time-event.time;
      if(age<0||age>850)continue;
      budget--;
      const [x,y]=project(event.target.x,event.target.y);
      const [ox,oy]=project(event.origin.x,event.origin.y);
      const t=age/850, alpha=(1-t)**1.6;
      c.save();c.globalAlpha*=alpha;
      const color=event.color??'#ffd79a';
      const angle=Math.atan2(y-oy,x-ox);
      if(event.kind==='jesterEcho'){
        const target=event.mob?.hp?project(event.mob.x,event.mob.y):[x,y];
        paintJesterEcho(c,ox,oy,...target,age,event.flight);
      }else if(event.kind==='seraphPulse'){
        paintSeraphWave(c,x,y,t,reduced);
      }else if(event.kind==='seraphWard'){
        paintSeraphShield(c,x,y,t,reduced);
      }else if(event.kind==='projectionEcho'){
        const target=event.mob?.hp?project(event.mob.x,event.mob.y):[x,y];
        paintProjectionEcho(c,ox,oy,...target,age,event.flight,reduced||lowPowerEffects(c));
      }else if(event.kind==='projectionPetals'){
        paintProjectionPetals(c,x,y,t,reduced||lowPowerEffects(c));
      }else if(event.kind==='transmute'){
        paintTransmutationArc(c,x,y,t,'#8cddff',reduced||lowPowerEffects(c));
      }else if(event.kind==='ninjaEcho'){
        paintNinjaEcho(c,x,y,event.time,t);
      }else if(event.kind==='astral'){
        const route=[[ox,oy-31],[ox+(x-ox)*.46,oy+(y-oy)*.46-52],[x,y-31]];
        path(c,route,'#91bdff',2.8*(1-t)+.5);
        path(c,route,'#fff0b7',.85);
        diamond(c,x,y-32,4+3*t,'#fff9dc');
      }else if(event.kind==='inferno'){
        const travel=Math.min(1,age/210);
        paintShuraWaves(c,ox+(x-ox)*travel,oy+(y-oy)*travel-29,angle,t,reduced||lowPowerEffects(c));
      }else if(['cleave','blades','backstab','execute','talisman','wind','charge'].includes(event.kind)){
        const travel=Math.min(1,age/180),px=ox+(x-ox)*travel,py=oy+(y-oy)*travel-28;
        energyTail(c,px,py,angle,31,5,color,age/850);
        if(event.kind==='talisman'&&travel<1){
          c.save();c.translate(px,py);c.rotate(angle);
          c.fillStyle='#ffdfa0';c.fillRect(-7,-4,14,8);
          c.fillStyle='#b9492c';c.fillRect(-2,-3,2,6);c.fillRect(-4,-1,7,2);
          c.restore();
        }
        if(age>90)crescentRibbon(c,x,y-30,angle,event.kind==='execute'?38:24,Math.PI*.95,color,7,true,t);
      }else if(['thunder','fire','ice','alchemy','holy','seraph','miasma','quake','awaken','fracture'].includes(event.kind)){
        ground(c,x,y,layer=>{
          glow(layer,0,0,28+34*t,color,.28);
          circle(layer,0,0,8+36*t,color,2.5*(1-t)+.5);
        });
        glow(c,x,y-25,24+15*t,color,.46);
        if(event.kind==='thunder'||event.kind==='holy'||event.kind==='seraph'){
          c.save();c.globalAlpha*=1-Math.min(.9,age/380);
          if(event.kind==='thunder'){
            for(const [tone,width] of [[color,7],['#f4fbff',2]]){
              c.beginPath();c.moveTo(x+13,y-86);c.lineTo(x-8,y-58);c.lineTo(x+7,y-55);
              c.lineTo(x-12,y-27);c.lineTo(x,y-8);c.strokeStyle=tone;c.lineWidth=width;c.stroke();
            }
          }else{
            const beam=c.createLinearGradient(x-13,y,x+13,y);
            beam.addColorStop(0,'#ffdb8a00');beam.addColorStop(.5,'#fff9d8');beam.addColorStop(1,'#ffdb8a00');
            c.fillStyle=beam;c.fillRect(x-13,y-92,26,82);
          }
          c.restore();
        }
        if(event.kind==='fire')glow(c,x,y-28-t*29,25+14*t,'#ff7137',.65);
        if(event.kind==='ice'){
          c.strokeStyle='#b3f0ff';c.lineWidth=2;
          for(let i=0;i<5;i++){
            const theta=i*TAU/5;
            c.beginPath();c.moveTo(x,y-7);c.lineTo(x+Math.cos(theta)*24*t,y-7+Math.sin(theta)*12*t);c.stroke();
          }
        }
        if(!reduced)for(let i=0;i<8;i++){
          const a=i*TAU/8+time/550,r=9+t*32;
          glow(c,x+Math.cos(a)*r,y-20+Math.sin(a)*r*.55-t*22,3,color,.65);
        }
      }
      c.restore();
    }
  });
}
