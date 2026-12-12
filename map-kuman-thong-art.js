import { heroHeadingOf } from './map-hero-art.js';
import { summonBodyScales } from './map-hero-roles.js';
import { paintSceneShadow } from './map-scene-sprites.js';
import { additive,fillOval,glow } from './map-vfx-drawing.js';

const cellW=128,cellH=144;
const bodyScale=summonBodyScales.kuman*(.38/.60);
const palms=[
  [[68,65],[90,62]],[[73,54],[105,49]],
  [[42,54],[106,53]],[[94,41],[113,42]],
];
const jade='#39ff88',emerald='#10b981',core='#d9ffe5';
let atlas;

export async function loadKumanArt(source){
  const image=new Image();
  image.src=source;
  await image.decode();
  if(image.naturalWidth!==cellW*2||image.naturalHeight!==cellH*2)throw Error('Unexpected Kuman Thong atlas dimensions');
  atlas=image;
}

function spiritOval(c,x,y,rx,ry,color,alpha){
  const opacity=c.globalAlpha;
  c.globalAlpha=opacity*alpha;
  fillOval(c,x,y,rx,ry,color);
  c.globalAlpha=opacity;
}

function flame(c,x,y,size,time,phase){
  const tilt=Math.sin(time*.013+phase)*size*.42;
  c.fillStyle=emerald;
  c.beginPath();
  c.moveTo(x+tilt,y-size*1.45);
  c.bezierCurveTo(x+size*.14,y-size*.47,x+size,y-size*.12,x+size*.69,y+size*.54);
  c.bezierCurveTo(x+size*.3,y+size*1.1,x-size*.84,y+size*.73,x-size*.66,y+size*.1);
  c.quadraticCurveTo(x-size*.48,y-size*.38,x+tilt,y-size*1.45);
  c.fill();
  spiritOval(c,x,y+size*.16,size*.57,size*.61,jade,.92);
  spiritOval(c,x+size*.11,y+size*.29,size*.24,size*.32,core,.95);
}

export function paintKuman(c,pet,x,y,now,{lowPower=false,reduced=false}={}){
  if(!atlas)return;
  const age=now-pet.attackAt;
  const casting=age>=0&&age<390;
  const aim=casting?(pet.castAim??pet.aim):pet.aim;
  const heading=heroHeadingOf(aim.x,aim.y);
  const rear=heading>34&&heading<62,mirror=heading>16&&heading<48;
  const cell=Number(rear)*2+Number(casting);
  const phase=pet.orbit*1.65;
  const wave=reduced?0:Math.sin(now/260+phase)*2.6;
  const lift=5+wave+(pet.moving?2:0);
  const opacity=Math.min(.86,.32+Math.max(0,now-pet.born)*.0026);
  paintSceneShadow(c,x,y+1,40*summonBodyScales.kuman,.62,12*summonBodyScales.kuman);
  spiritOval(c,x,y+1,13,4,emerald,.17);
  spiritOval(c,x,y+1,8,2.5,jade,.13);
  c.save();
  c.translate(x,y-lift);
  if(mirror)c.scale(-1,1);
  c.globalAlpha*=opacity;
  c.drawImage(atlas,Number(casting)*cellW,Number(rear)*cellH,cellW,cellH,-64*bodyScale,-134*bodyScale,cellW*bodyScale,cellH*bodyScale);
  c.restore();
  const charge=casting?1+.60*Math.sin(Math.PI*age/390):1;
  for(const [index,[px,py]] of palms[cell].entries()){
    const handX=x+(px-64)*bodyScale*(mirror?-1:1);
    const handY=y-lift+(py-134)*bodyScale;
    const size=(2.6+.30*Math.sin(now/93+phase+index))*charge;
    if(!lowPower){
      additive(c,ctx=>glow(ctx,handX,handY,size*3.9,emerald,.25));
      if(pet.moving&&!reduced){
        const tail=mirror?1:-1;
        spiritOval(c,handX+tail*3.4,handY+1.8,2.8,1.5,jade,.24);
        spiritOval(c,handX+tail*6,handY+2.4,1.6,.8,jade,.14);
      }
    }
    flame(c,handX,handY,size,reduced?0:now,phase+index);
  }
}

export function paintKumanProjectile(c,shot,project,now,lowPower){
  if(now<shot.starts||now>=shot.ends)return;
  const age=(now-shot.starts)/(shot.ends-shot.starts);
  const [ox,oy]=project(shot.origin.x,shot.origin.y),[tx,ty]=project(shot.target.x,shot.target.y);
  const fromX=ox+Math.sign(tx-ox)*8,fromY=oy-35;
  const px=t=>fromX+(tx-fromX)*t;
  const py=t=>fromY+(ty-25-fromY)*t-12*4*t*(1-t);
  const x=px(age),y=py(age);
  if(!lowPower)additive(c,ctx=>glow(ctx,x,y,17,emerald,.31));
  for(let i=lowPower?3:6;i>=1;i--){
    const t=Math.max(0,age-i*.027);
    spiritOval(c,px(t),py(t),5-i*.55,2.5-i*.24,i%2?emerald:jade,.49-i*.056);
  }
  flame(c,x,y,4.1,now,0);
  spiritOval(c,x,y,2.2,1.8,core,.96);
}
