const turn=Math.PI*2;
const octant=turn/8;
const clamp=(number,min,max)=>Math.min(max,Math.max(min,number));

function polar(radius,angle){
  return [Math.cos(angle)*radius,Math.sin(angle)*radius];
}

function circle(radius){
  const path=new Path2D();
  path.arc(0,0,radius,0,turn);
  return path;
}

function polygon(sides,outer,inner=outer,offset=0){
  const path=new Path2D();
  for(let point=0;point<sides;point++)path.lineTo(...polar(point%2?inner:outer,offset+turn*point/sides));
  path.closePath();
  return path;
}

function makeSeal(){
  const rings=[68,77,88,98,102].map(circle);
  const geometry=new Path2D();
  geometry.addPath(polygon(8,91,91,octant/2));
  geometry.addPath(polygon(16,78,65));
  geometry.addPath(polygon(4,69,69,octant));
  geometry.addPath(polygon(4,69));
  const marks=new Path2D(), runes=new Path2D();
  for(let index=0;index<80;index++){
    const angle=turn*index/80;
    marks.moveTo(...polar(index%5===0?92:95,angle));
    marks.lineTo(...polar(98,angle));
  }
  for(let index=0;index<8;index++){
    const angle=octant*index;
    // Each talisman has an etched spine, directional branches and a seal above it.
    const [x,y]=polar(83,angle);
    const write=(across,up)=>[x-Math.sin(angle)*across+Math.cos(angle)*up,
      y+Math.cos(angle)*across+Math.sin(angle)*up];
    const line=points=>{
      runes.moveTo(...write(...points[0]));
      for(const point of points.slice(1))runes.lineTo(...write(...point));
    };
    line([[0,-4],[0,3],[3,4]]);
    line([[-3,2],[0,3],[2,1]]);
    line([[-2,-2],[0,-1],[index%2?3:2,-1],[2,-3]]);
  }
  const sockets=new Path2D();
  for(let index=0;index<8;index++){
    const angle=octant*index;
    sockets.moveTo(...polar(106,angle));
    sockets.lineTo(...polar(101,angle+.037));
    sockets.lineTo(...polar(96,angle));
    sockets.lineTo(...polar(101,angle-.037));
    sockets.closePath();
  }
  return {rings,geometry,marks,runes,sockets};
}

function paintSeal(ctx,seal,x,y,radius,time){
  const pulse=.89+.11*Math.sin(time*.00068);
  ctx.save();ctx.translate(x,y);ctx.scale(radius/100,radius/100);
  const tint=ctx.createLinearGradient(-100,70,100,-42);
  tint.addColorStop(0,'#96ccd9');tint.addColorStop(.38,'#bea39a');
  tint.addColorStop(.70,'#c896ee');tint.addColorStop(1,'#ffcb88');
  ctx.rotate(time/48_000*turn);
  ctx.strokeStyle=tint;
  const stroke=(path,opacity,width)=>{
    ctx.globalAlpha=opacity*pulse;
    ctx.lineWidth=width;
    ctx.stroke(path);
  };
  stroke(seal.rings[4],.09,2.8);
  stroke(seal.rings[3],.55,.47);
  stroke(seal.rings[4],.33,.38);
  stroke(seal.marks,.62,.44);
  stroke(seal.sockets,.7,.64);
  stroke(seal.runes,.63,.54);
  ctx.rotate(-time/26_000*turn);
  stroke(seal.rings[2],.44,.53);
  stroke(seal.rings[1],.32,.42);
  stroke(seal.rings[0],.22,.45);
  stroke(seal.geometry,.34,.52);
  ctx.restore();
}

function lightDot(color){
  const sprite=document.createElement('canvas');
  sprite.width=sprite.height=32;
  const ctx=sprite.getContext('2d'),halo=ctx.createRadialGradient(16,16,0,16,16,16);
  halo.addColorStop(0,'#fff9ea');
  halo.addColorStop(.14,color);
  halo.addColorStop(.33,color+'80');
  halo.addColorStop(1,color+'00');
  ctx.fillStyle=halo;
  ctx.fillRect(0,0,32,32);
  return sprite;
}

function atmosphere(){
  let seed=513019;
  const random=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const fire=['#ff784d','#f24330','#ffb062'].map(lightDot);
  const spirits=['#9be4bc','#9066d0','#6da899'].map(lightDot);
  return [false,true].map(spirit=>Array.from({length:spirit?28:40},(_,index)=>({
    spirit,phase:random(),life:(spirit?8800:6700)+random()*(spirit?6300:5200),
    offset:random()-.5,bend:random()*turn,height:random(),size:.45+random()**2*2.2,
    sprite:(spirit?spirits:fire)[index%3],
  })));
}

function paintAtmosphere(ctx,banks,width,height,time){
  const compact=width<560;
  for(const group of banks){
    for(let index=0;index<(compact?Math.ceil(group.length*.65):group.length);index++){
      const part=group[index];
      const progress=(part.phase+time/part.life)%1;
      const alpha=Math.sin(progress*Math.PI)**1.65;
      const phase=part.bend+progress*(part.spirit?turn*1.2:1.8);
      const drift=Math.sin(phase)*(part.spirit?.056:.014);
      const x=width*((part.spirit?.98-.58*progress:.02+.58*progress)+part.offset*.54+drift);
      const y=height*(1.02-progress*(.75+part.height*.27)+part.offset*.06)+
        (part.spirit?Math.cos(phase)*9:0);
      const size=part.size*(part.spirit?6.4:3.5);
      if(part.spirit&&part.size>1.15){
        ctx.globalAlpha=alpha*.38;
        ctx.drawImage(part.sprite,x-size*.19+Math.sin(phase)*2,y-size*.14,size*.74,size*1.22);
        ctx.globalAlpha=alpha*.18;
        ctx.drawImage(part.sprite,x-size*.02,y+size*.22,size*.52,size*.92);
      }
      ctx.globalAlpha=alpha*(part.spirit?.68:.76);
      ctx.drawImage(part.sprite,x-size/2,y-size/2,size,size);
      if(!part.spirit&&part.size>1.4){
        ctx.globalAlpha=alpha*.48;
        ctx.strokeStyle='#ef5c40';
        ctx.lineWidth=.85;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1.2*part.size,y+2.2*part.size);ctx.stroke();
      }
    }
  }
}

export function mountTitleEffects(screen){
  const canvas=screen.querySelector('.title-effects');
  const logo=screen.querySelector('.title-heading');
  const art=screen.querySelector('.title-art');
  art.src=document.body.dataset.titleArt??'./title-crossed-greatswords.webp';
  const ctx=canvas?.getContext('2d');
  if(!ctx)return {setActive(){}};

  const seal=makeSeal(), banks=atmosphere();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let active=false,frame=0,elapsed=0,previous=null,paintedAt=-Infinity;
  let width=0,height=0,center=0,ratio=1;

  function size(){
    if(!active||document.hidden)return;
    const bounds=screen.getBoundingClientRect();
    if(!bounds.width||!bounds.height)return;
    width=bounds.width;height=bounds.height;
    const logoBounds=logo.getBoundingClientRect();
    center=clamp(logoBounds.top-bounds.top+logoBounds.height*.43,height*.22,height*.66);
    ratio=Math.min(window.devicePixelRatio||1,1.7);
    canvas.width=Math.round(width*ratio);
    canvas.height=Math.round(height*ratio);
    paint(reduced.matches?0:elapsed);
  }

  function paint(time){
    if(!width||!height)return;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation='lighter';
    const radius=Math.min(width*.405,height*.42,center*.88,(height-center)*.88,347);
    paintSeal(ctx,seal,width*.5,center,radius,time);
    paintAtmosphere(ctx,banks,width,height,time);
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=1;
  }

  function animate(now){
    frame=0;
    if(!active||document.hidden||reduced.matches)return;
    elapsed+=previous===null?0:Math.min(50,now-previous);
    previous=now;
    // Skip every other refresh on 60 Hz displays without slowing the artwork.
    if(now-paintedAt>=1000/32){
      paint(elapsed);
      paintedAt=now;
    }
    frame=requestAnimationFrame(animate);
  }

  function schedule(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;previous=null;
    if(!active||document.hidden)return;
    size();
    if(!reduced.matches)frame=requestAnimationFrame(animate);
  }

  const observer=new ResizeObserver(size);
  observer.observe(screen);
  observer.observe(logo);
  reduced.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);

  return {setActive(value){active=value;schedule();}};
}

