import { additive,circle,crescentRibbon,diamond,energyTail,glow,ground,lowPowerEffects,path,TAU } from './map-vfx-drawing.js';
import { paintDemonKatana } from './map-gait-weapons.js';
import { paintBloodSakura,paintDemonSlash,samuraiScarlet,samuraiViolet } from './map-samurai-art.js';

const frames={horse:0,bear:1,wings:2,bagua:3,sword:4,astrolabe:5};
const spiritFrames={shura:0,'shura-strike':1,hannya:2,'hannya-flare':3};
const avatarFrames={'warhorse':0,dullahan:1,'war-god':2,'truth-gate':3,'hex-idol':4,'wind-wings':5,'storm-bow':6,'storm-bow-drawn':7};
let art,spirits,avatars,shura;

async function decodeAtlas(source,width,height){
  const image=new Image();
  image.src=source;
  await image.decode();
  if(image.naturalWidth!==width||image.naturalHeight!==height)
    throw new Error('Invalid rage awakening atlas dimensions');
  return image;
}

export async function loadRageArt(source='./world-rage-relics.webp',spiritSource='./world-rage-spirits.webp',avatarSource='./world-rage-avatars.webp',
  shuraSource=document.body?.dataset.samuraiShuraArt??'./world-samurai-shura.webp'){
  [art,spirits,avatars,shura]=await Promise.all([
    decodeAtlas(source,576,384),decodeAtlas(spiritSource,384,384),decodeAtlas(avatarSource,768,384),decodeAtlas(shuraSource,256,288),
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

function paintArsenal(ctx,x,y,flip,time,reduced,release,sweep){
  const side=flip?-1:1;
  for(let i=0;i<6;i++){
    const offset=i-2.5,spread=Math.abs(offset),hover=reduced?0:Math.sin(time/370+i)*3;
    const launched=release?sweep*(45+6*i):0;
    const px=x+offset*20+side*launched,py=y-90+spread*11+hover-launched*.31;
    if(release&&!reduced)additive(ctx,c=>energyTail(c,px,py,flip?Math.PI+.31:-.31,37,4,'#80c6ff',sweep));
    sprite(ctx,'sword',px,py,32,58,{flip,rotation:release?side*.70:offset*.27-.21,alpha:.79});
  }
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

function paintAlchemyOrbit(ctx,x,y,time,reduced){
  additive(ctx,c=>ground(c,x,y-54,ring=>{
    const spin=reduced?0:time/620;
    for(let i=0;i<2;i++){
      const radius=45+i*12;
      circle(ring,0,0,radius,i?'#d6a85f':'#66ffd1',1.55,spin+i*1.8,spin+2.9+i*1.8);
    }
    for(let i=0;i<5;i++){
      const angle=spin+i*TAU/5,px=Math.cos(angle)*53,py=Math.sin(angle)*48;
      glow(ring,px,py,12,i%2?'#74ffc5':'#f9d779',.67);
      circle(ring,px,py,4.5+(i%3),i%2?'#a7ffe6':'#ffe7a2',1.4);
    }
  }));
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

function paintShura(ctx,x,y,{flip,pulse,release,sweep,reduced}){
  if(!shura)return;
  ctx.save();ctx.translate(x,y-88+pulse*2);
  if(flip)ctx.scale(-1,1);
  ctx.globalAlpha*=.76;
  const strike=release?Math.sin(sweep*Math.PI)*.95:0;
  for(let i=0;i<4;i++){
    const side=i%2?1:-1, low=i>=2;
    const shoulder=[side*(low?32:36),low?12:-3];
    const swing=release?sweep*1.96-.57:0;
    const elbow=[side*(low?58:55)+strike*13,low?24:-17];
    const grip={x:side*(low?72:63)+strike*33,y:(low?10:-26)+swing*(low?22:17)+pulse*2};
    const angle=side>0?(low?.09:-.98)+swing:(low?3.06:-2.14)-swing;
    const limb=[shoulder,elbow,[grip.x,grip.y]];
    path(ctx,limb,'#21101f',low?14:17);
    path(ctx,limb,i%2?'#722940':'#4b1d38',low?9:12);
    path(ctx,[elbow,[grip.x,grip.y]],'#a64b4c',low?3:4.2);
    for(let r=0;r<3;r++){
      const ratio=.35+r*.2,px=elbow[0]+(grip.x-elbow[0])*ratio,py=elbow[1]+(grip.y-elbow[1])*ratio;
      path(ctx,[[px-2,py-3],[px+1.5,py+3]],'#d08b60',.9);
    }
    const length=low?51:57;
    const tip={x:grip.x+Math.cos(angle)*length,y:grip.y+Math.sin(angle)*length};
    paintDemonKatana(ctx,grip,tip,{trim:low?samuraiViolet:samuraiScarlet,metal:'#57243c'});
  }
  if(!reduced)paintBloodSakura(ctx,0,19,pulse*.2+.35,5);
  ctx.drawImage(shura,0,0,256,288,-55,-75,110,124);
  ctx.restore();
}

function paintShuraWaves(ctx,x,y,angle,phase,reduced){
  ctx.save();
  ctx.globalAlpha*=1-phase*.75;
  paintDemonSlash(ctx,x,y,angle,48,1.95,10,phase,reduced);
  ctx.globalAlpha*=.91;
  crescentRibbon(ctx,x+Math.sin(angle)*13,y-12,angle+.24,40,1.72,samuraiViolet,12,false,phase);
  crescentRibbon(ctx,x+Math.sin(angle)*13,y-12,angle+.24,40,1.72,'#ce6bf5',3,false,phase);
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
  if(form.sprite==='dullahan'){
    mount??=knightMountPose(facing,action,time,reduced);
    ctx.translate(x,y);ctx.scale(scale,scale);x=0;y=0;
  }
  if(layer==='back'){
    if(form.sprite==='shura')paintShura(ctx,x,y,{flip,pulse,release,sweep,reduced:reduced||lowPowerEffects(ctx)});
    if(form.sprite==='hannya')sprite(ctx,release?'hannya-flare':'hannya',x,y-84+pulse*3,88,92,{flip,alpha:.63+pulse*.09});
    if(form.sprite==='dullahan'){
      sprite(ctx,'dullahan',x+side*7,y-88+pulse*3,152,135,{flip,alpha:.67});
      paintWarhorse(ctx,mount,false);
    }
    if(form.sprite==='arsenal'){
      sprite(ctx,'war-god',x,y-70+pulse*2,151,139,{flip,alpha:.61});
      paintArsenal(ctx,x,y,flip,time,reduced,release,sweep);
    }
    if(form.sprite==='hex-idol')sprite(ctx,'hex-idol',x,y-76+pulse*2,151,138,{flip,alpha:.68});
    if(form.sprite==='storm-bow'){
      sprite(ctx,'wind-wings',x,y-67+pulse*2,161,119,{alpha:.67});
      sprite(ctx,armed&&frame<=4?'storm-bow-drawn':'storm-bow',x+side*34,y-62,91,113,{flip,alpha:.79});
    }
    if(form.sprite==='truth-gate')sprite(ctx,'truth-gate',x,y-73+pulse*2,142,145,{flip,alpha:.66});
    if(form.sprite==='bear')sprite(ctx,'bear',x,y-52,116,100,{flip,alpha:.58+pulse*.04});
    if(form.sprite==='wings'){
      sprite(ctx,'wings',x,y-75+pulse*3,116,80,{alpha:.47});
      sprite(ctx,'wings',x,y-56+pulse*2,135,94,{alpha:.72});
      sprite(ctx,'wings',x,y-38-pulse*2,102,84,{alpha:.56});
    }
    if(form.sprite==='bagua')sprite(ctx,'bagua',x,y-53,104,104,{rotation:reduced?0:time/6500,alpha:.48});
    if(form.sprite==='astrolabe')sprite(ctx,'astrolabe',x,y-75,103,103,{rotation:reduced?0:time/7000,alpha:.64});
    additive(ctx,c=>glow(c,x,y-38,36,form.color,.12));
  }
  if(layer==='front'){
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
    if(form.sprite==='hex-idol')paintHexRelics(ctx,x,y,time,reduced);
    if(form.sprite==='truth-gate')paintAlchemyOrbit(ctx,x,y,time,reduced);
    if(form.sprite==='storm-bow'&&release&&!reduced)additive(ctx,c=>{
      const px=x+side*(52+sweep*67),py=y-49-sweep*12,angle=flip?Math.PI+.18:-.18;
      c.globalAlpha*=1-.55*sweep;
      energyTail(c,px,py,angle,86,9,'#55f5bb',sweep);
      diamond(c,px+side*4,py,5.6,'#defff3');
      crescentRibbon(c,x+side*51,y-38,angle,32,1.77,'#9dffac',5,true,sweep);
    });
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
      if(event.kind==='inferno'){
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
