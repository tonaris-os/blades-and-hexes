import { additive,circle,crescentRibbon,energyTail,glow,ground,TAU } from './map-vfx-drawing.js';

const frames={horse:0,bear:1,wings:2,bagua:3,sword:4,astrolabe:5};
let art;

export async function loadRageArt(source='./world-rage-relics.webp'){
  const image=new Image();
  image.src=source;
  await image.decode();
  if(image.naturalWidth!==576||image.naturalHeight!==384)
    throw new Error('Invalid rage awakening atlas dimensions');
  art=image;
}

function sprite(ctx,name,x,y,width,height,{flip=false,rotation=0,alpha=1}={}){
  const frame=frames[name];
  if(!art||frame===undefined)return false;
  const cellWidth=art.naturalWidth/3,cellHeight=art.naturalHeight/2;
  ctx.save();ctx.translate(x,y);ctx.rotate(rotation);
  if(flip)ctx.scale(-1,1);
  ctx.globalAlpha*=alpha;
  ctx.imageSmoothingEnabled=true;
  ctx.drawImage(art,frame%3*cellWidth,Math.floor(frame/3)*cellHeight,cellWidth,cellHeight,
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

export function paintRageAdornment(ctx,form,x,y,time,{facing=8,reduced=false,layer='back'}={}){
  if(!form)return;
  const intensity=Math.max(0,Math.min(1,form.strength??1));
  const flip=facing>16&&facing<48;
  const pulse=reduced?0:Math.sin(time/350);
  ctx.save();ctx.globalAlpha*=intensity;
  if(layer==='back'){
    if(form.sprite==='horse')sprite(ctx,'horse',x,y-21,112,78,{flip,alpha:.82});
    if(form.sprite==='bear')sprite(ctx,'bear',x,y-52,116,100,{flip,alpha:.58+pulse*.04});
    if(form.sprite==='wings')sprite(ctx,'wings',x,y-57,125,94,{flip,alpha:.75});
    if(form.sprite==='bagua')sprite(ctx,'bagua',x,y-53,104,104,{rotation:reduced?0:time/6500,alpha:.48});
    if(form.sprite==='astrolabe')sprite(ctx,'astrolabe',x,y-92,55,55,{rotation:reduced?0:time/7000,alpha:.85});
    if(form.sprite==='sword'){
      for(let i=0;i<3;i++){
        const angle=i*TAU/3+(reduced?0:time/1250);
        const dx=Math.cos(angle)*33,dy=Math.sin(angle)*12;
        if(dy<=0)sprite(ctx,'sword',x+dx,y-43+dy,20,40,{rotation:angle+.35,alpha:.8});
      }
    }
  }
  if(layer==='front'){
    if(form.sprite==='sword'){
      for(let i=0;i<3;i++){
        const angle=i*TAU/3+(reduced?0:time/1250);
        const dx=Math.cos(angle)*33,dy=Math.sin(angle)*12;
        if(dy>0)sprite(ctx,'sword',x+dx,y-43+dy,20,40,{rotation:angle+.35,alpha:.8});
      }
    }
    additive(ctx,c=>{
      glow(c,x,y-38,36,form.color,.12);
      if(reduced)return;
      for(let i=0;i<7;i++){
        const phase=(time*.00045+i/7)%1;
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
      if(['cleave','blades','backstab','execute','inferno','talisman','wind','charge'].includes(event.kind)){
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
