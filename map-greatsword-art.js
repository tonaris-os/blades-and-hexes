import { reforgedHeroPalette } from './map-hero-palette.js';
import { drawSprite,lowPowerEffects,path,TAU } from './map-vfx-drawing.js';
import { offscreenSurface } from './map-render-viewport.js';

const anchor={x:132,y:150},cache=new Map();
const outline='#171c26',bronze='#c2a477',icy='#b8f4ff',mint='#67f2c3';
const directions=Array.from({length:8},(_,index)=>{
  const angle=index*Math.PI/4;
  return {x:Math.cos(angle),y:Math.sin(angle)};
});
const headingOf=facing=>(Math.round(facing/8)+8)%8;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

function panel(c,points,fill,edge=outline,width=.9){
  path(c,points,edge,width,fill);
}
function shade(c,x1,y1,x2,y2,colors){
  const fill=c.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
  return fill;
}
function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function rivet(c,x,y,r=1.05){
  dot(c,x,y,r,'#ad9b83');dot(c,x-.23,y-.24,r*.42,'#f6e1ba');
}

export function greatswordFootPose(direction,phase,amp=1,ready=false){
  const {x,y}=directions[direction], orientation=y<-.12?-1:1;
  const spread=ready?11:8.2;
  return [-1,1].map(side=>{
    const stride=Math.sin(phase)*side*amp, lift=Math.max(0,Math.cos(phase)*side)*amp;
    const hipX=side*spread*orientation;
    const baseY=side*x*2;
    return {side,hipX,kneeX:hipX+x*stride*7,bootX:hipX+x*stride*14,
      bootY:baseY+y*stride*6-lift*7,kneeY:-17+(y*stride*6-lift*7)*.48,
      contactX:hipX+x*stride*14,contactY:baseY+y*stride*6};
  });
}

function paintLeg(c,foot,p,look,depth){
  const {hipX:k,kneeX:j,bootX:x,bootY:y,kneeY:b}=foot, toe=look.x*7;
  const fabric=shade(c,k-6,-28,x+6,y,[p.thread,p.cloth,p.dark]);
  panel(c,[[k-6,-31],[k+6,-30],[j+5,b-2],[x+4,y-7],[x-4,y-7],[j-6,b+1]],fabric);
  panel(c,[[k-5,-27],[k+2,-25],[j+.8,b-2],[j-3,b+1],[k-5,-21]],p.shade);
  panel(c,[[k-4,-25],[k+2,-22],[k+3,-20],[k-4,-21]],p.cloth,p.thread,.55);
  panel(c,[[j-3,b-1],[j+4,b-2],[j+3,b+2],[j-3,b+3]],p.metal,p.thread,.6);
  panel(c,[[x-4.6,y-9],[x+4.5,y-8],[x+5.4+toe,y-3.5],[x+5.4+toe,y+.3],[x-4.9+Math.min(0,toe*.4),y+.3]],'#242830');
  path(c,[[x-4+Math.min(0,toe*.4),y-1],[x+4+toe,y-1]],'#727981',1);
  path(c,[[x-3,y-6],[x+3,y-6],[x+4+toe*.45,y-4.3]],depth?p.edge:p.thread,.7);
  rivet(c,x-.7,y-5,.7);
}

function paintVest(c,p,look,spread){
  const {x,y}=look, back=y<-.28;
  const shell=shade(c,-spread,-54,spread,-34,[p.thread,p.cloth,p.dark]);
  panel(c,[[-spread,-55],[-9,-62],[8,-62],[spread,-55],[spread*.73,-47],[spread*.47,-32],[-spread*.53,-31],[-spread*.82,-43]],shell);
  panel(c,[[-7,-62],[-6,-69],[6,-69],[8,-61],[3,-57],[-5,-58]],p.dark,p.thread,.72);
  for(const sign of [-1,1]){
    const a=sign*spread*.79,d=sign*spread*.47;
    path(c,[[a,-51],[sign*spread*.61,-44],[d,-35]],'#8293a122',1);
  }
  if(back){
    panel(c,[[-6,-55],[6,-56],[7,-41],[2,-37],[-6,-41]],p.shade,'#9c886c',.7);
    path(c,[[-5,-45],[0,-51],[5,-45],[0,-42],[-5,-45]],p.trim,.75);
  }
  for(const sign of [-1,1]){
    const shoulder=sign*spread*.82,end=sign*spread*(back?.27:-.62);
    panel(c,[[shoulder-2,-58],[shoulder+2,-58],[end+2,-36],[end-2,-35]],sign<0?'#75513d':'#9a7252','#432f2c',.72);
    path(c,[[shoulder-1,-57],[end-1,-37]],'#b8916c',.7);
  }
  const buckle=x*3.4;
  panel(c,[[buckle-2.2,-48],[buckle+3,-46],[buckle+1.7,-42],[buckle-3.2,-44]],'#4d5058',bronze,.85);
  panel(c,[[-spread*.58,-34],[spread*.49,-34],[spread*.5,-30],[-spread*.58,-30]],'#342b2a',p.trim,.65);
  if(!back)panel(c,[[-2,-34],[3,-34],[3,-30],[-2,-30]],'#8b795e','#e2ce9d',.8);
}

function paintFace(c,look,p){
  const {x,y}=look,back=y<-.27,flat=Math.abs(y)<.38,face=x*2.7;
  const skin=shade(c,-7,-81,8,-66,['#f1c4a2','#bd8a74','#725252']);
  c.save();c.translate(x*2.2,0);
  if(!back){
    panel(c,[[-7,-82],[-4,-86],[4,-86],[8,-81],[8+face*.42,-76],[6+face,-72],[2+face,-67],[-3+face,-68],[-6,-73]],skin);
    if(!flat||x<0)path(c,[[face-5.1,-77],[face-2,-77.5],[face-1,-76.4]],'#332734',1.05);
    if(!flat||x>0)path(c,[[face+.8,-76.8],[face+4.5,-78]],'#322735',1.10);
    if(!flat||x<0)dot(c,face-3,-76.6,.86,icy);
    if(!flat||x>0)dot(c,face+2.65,-77,.88,icy);
    path(c,[[face,-73.7],[face+1.3,-72.7]],'#926858',.68);
    path(c,[[face+.6,-71],[face+3.1,-71.3]],'#60434b',.68);
  }else panel(c,[[-7,-81],[-3,-85],[5,-85],[8,-79],[5,-69],[-4,-69],[-6,-73]],'#7f593f');
  const hair=shade(c,-6,-91,8,-78,['#fff0a1','#c6954c','#70503e']);
  const sign=x<-.2?-1:1;
  c.scale(sign,1);
  panel(c,[[-9,-76],[-8,-82],[-11,-85],[-5,-86],[-6,-91],[-1,-89],[1,-94],[4,-90],[9,-90],
    [8,-87],[12,-86],[9,-81],[8,-77],[5,-80],[1,-80],[-2,-77],[-4,-81],[-7,-75]],hair,'#46343a',.8);
  panel(c,[[-7,-84],[-4,-88],[-2,-85],[1,-91],[4,-88],[8,-88],[4,-84],[-1,-82]],'#f3ce7e',null);
  path(c,[[-2,-84],[1,-88],[3,-86],[7,-87]],'#fff1bc',.85);
  path(c,[[-7,-79],[-5,-83],[-3,-82]],'#8a503c',.9);
  if(!back)rivet(c,-7,-74,.62);
  c.restore();
}

function paintShoulder(c,x,p,left){
  if(!left)return;
  const metal=shade(c,x-9,-61,x+9,-48,[p.edge,p.metal,p.dark]);
  panel(c,[[x-9,-58],[x-3,-64],[x+6,-62],[x+11,-57],[x+8,-50],[x+2,-47],[x-8,-51]],metal);
  panel(c,[[x-8,-52],[x+2,-49],[x+8,-52],[x+6,-47],[x+1,-45],[x-7,-48]],p.dark,p.edge,.7);
  path(c,[[x-7,-57],[x-2,-62],[x+6,-60],[x+9,-56]],p.trim,1.25);
  path(c,[[x-5,-59],[x-2,-62],[x+2,-61]],'#d4dbe1',.64);
  for(const [dx,y] of [[-6,-54],[1,-51],[7,-54]])rivet(c,x+dx,y);
}

function arm(c,from,hand,left,p){
  const [x,y]=from,[hx,hy]=hand;
  const ex=mix(x,hx,.52)+(x<hx?-3:3),ey=mix(y,hy,.5)+3.5;
  const skin=shade(c,x-4,y,x+6,y+10,['#cf9f81','#a57965','#795955']);
  panel(c,[[x-3.8,y-1.6],[x+4.2,y],[ex+3.8,ey],[hx+2.5,hy+3],[hx-3.7,hy+1.4],[ex-3.8,ey+2],[x-4.7,y+4]],skin);
  panel(c,[[ex-3.2,ey+1],[ex+3.4,ey-1],[hx+3.2,hy+1],[hx-3,hy+2]],p.metal,'#aab7bc',.66);
  path(c,[[ex-2,ey+1],[hx+.8,hy-1]],left?'#a59779':'#b8d5da',.85);
  paintShoulder(c,x,p,left);
}

function sword(c,grip,angle,p,active){
  const [x,y]=grip;
  const slope=Math.sin(angle);
  const foreshorten=slope>.3?Math.min(1,(12-y)/(84*slope+8)):1;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(foreshorten,1);
  const metal=shade(c,0,-12,6,12,['#8798a5','#34434f','#273640','#b8ced5']);
  // The hooked tip, offset fullers and staggered crystal inlays define the shardblade silhouette.
  panel(c,[[8,-9],[20,-13],[64,-12],[73,-8],[80,-11],[84,-3],[77,8],[68,10],[20,9],[9,6]],metal,outline,1.7);
  panel(c,[[14,6],[23,5],[69,5],[78,-3],[84,-3],[77,8],[68,10],[20,9]],'#ccdde2','#93bac4',.65);
  panel(c,[[31,-9],[61,-9],[66,-7],[57,-4],[31,-5]],'#24343f','#657782',.72);
  panel(c,[[67,-8],[74,-6],[69,-2],[63,-4]],'#151f2b','#87949d',.7);
  path(c,[[34,-6],[55,-6],[61,-8]],'#91c7cf',.73);
  if(active)path(c,[[17,6],[26,7],[68,7],[79,-3]],p.glow,1.38);
  panel(c,[[7,-13],[11,-13],[13,-8],[11,8],[6,13],[2,9],[6,2],[3,-10]],'#495963',bronze,.9);
  panel(c,[[-15,-2],[-10,-3],[5,-3],[5,4],[-12,4],[-16,2]],'#574437','#a8957e',.7);
  for(let k=-11;k<4;k+=3)path(c,[[k,-2],[k-1,3]],'#b69a73',.75);
  for(const [n,dx,dy,col] of [[4.1,19,-4,mint],[3.5,25,1.6,icy]]){
    panel(c,[[dx-n,dy],[dx,dy-n*.71],[dx+n,dy],[dx,dy+n*.71]],'#182725','#a8b7a7',1.0);
    panel(c,[[dx-n*.71,dy],[dx,dy-n*.53],[dx+n*.71,dy],[dx,dy+n*.53]],col,null);
    path(c,[[dx-1.4,dy],[dx,dy-1.25],[dx+1.64,dy]],'#f5fff8',.72);
  }
  c.restore();
}
function hand(c,point,p){
  const [x,y]=point;
  panel(c,[[x-3.5,y-2.7],[x+.6,y-3.6],[x+3.4,y-.2],[x+2.1,y+2.8],[x-2.6,y+3.1]],'#302c35',p.edge,.72);
}

const attackAngles={
  sweep:[-1.36,-1.18,-.92,-.56,.36,.76,.70,.38],
  rise:[.79,.63,.83,1.03,-.40,-1.11,-1.28,-.80],
  chop:[-.81,-1.09,-1.52,-1.69,.93,1.13,.72,.40],
  thrust:[-.81,-.76,-.57,-.36,-.12,-.12,-.20,-.44],
  brace:[-.75,-.57,-.29,-.13,-.14,-.33,-.61,-.76],
};
const reachFrames=[-5,-6,-4,2,11,9,5,0];
function cel(direction,action,frame,beat,ready,p,amplitude=1){
  const key=[direction,action,frame,beat,ready,amplitude,...Object.values(p)].join('|');
  if(cache.has(key))return cache.get(key);
  const surface=offscreenSurface(264,173),c=surface.getContext('2d');
  c.translate(anchor.x,anchor.y);
  const look=directions[direction], side=look.x<-.25?-1:1, left=look.y<-.12?1:-1;
  const walking=action==='walk', rushing=action==='rush', fighting=action==='skill'||action==='attack';
  const phase=walking||rushing?frame*TAU/12:0;
  const stepPhase=fighting?reachFrames[frame]*.075:phase;
  const feet=greatswordFootPose(direction,stepPhase,walking?amplitude:rushing?.93:fighting?.39:0,ready||fighting);
  feet.sort((a,b)=>a.contactY-b.contactY).forEach((foot,i)=>paintLeg(c,foot,p,look,Boolean(i)));
  const spread=14+Math.abs(look.y)*3;
  const tilt=walking?Math.cos(phase)*1.1:rushing?look.x*5:fighting?look.x*reachFrames[frame]*.46:0;
  const sink=fighting?(beat==='chop'&&frame>=4?4:frame<4?3:1):ready?2:0;
  c.translate(tilt,sink);
  const lifted=walking?Math.sin(phase)*.10:rushing?Math.cos(phase)*.10:0;
  const stored=!ready&&!fighting&&!rushing;
  const fore=beat==='chop'&&frame<4?-14:beat==='rise'&&frame<4?7:0;
  const reach=fighting?reachFrames[frame]:rushing?8:2;
  let angle=stored?-.82+lifted:rushing?-.58+lifted:
    fighting?(attackAngles[beat]??attackAngles.sweep)[frame]+look.y*.27:-1+look.y*.19;
  if(side<0)angle=Math.PI-angle;
  const grip=stored?[side*(look.y<-.27?-4:-14),look.y<-.27?-31:-36]:[side*(9+reach*.74),-40+fore+(fighting?look.y*reach*.31:0)];
  const other=[grip[0]-Math.cos(angle)*10,grip[1]-Math.sin(angle)*10];
  const start1=[-spread*.95,-53],start2=[spread*.95,-53];
  const farIsLeft=left===-1;
  const gripOnFar=side<0?grip:other,gripOnNear=side<0?other:grip;
  const farHand=stored?[start1[0]+side*3,-32+Math.sin(phase)*3]:gripOnFar;
  const nearHand=stored?[start2[0]+side*4,-32-Math.sin(phase)*3]:gripOnNear;
  if(stored&&look.y>=-.27)sword(c,grip,angle,p,false);
  arm(c,start1,farHand,farIsLeft,p);
  if(!stored&&look.y<-.27)sword(c,grip,angle,p,fighting);
  paintVest(c,p,look,spread);
  paintFace(c,look,p);
  if(stored&&look.y<-.27)sword(c,grip,angle,p,false);
  arm(c,start2,nearHand,!farIsLeft,p);
  if(!stored&&look.y>=-.27)sword(c,grip,angle,p,fighting);
  if(!stored)hand(c,farHand,p);
  hand(c,nearHand,p);
  if(cache.size>=128)cache.delete(cache.keys().next().value);
  cache.set(key,surface);
  return surface;
}

export function paintTacticalGreatsword(c,{facing,action,frame,size,time,reduced,appearance,rage,flash,gait,bladeBeat,castClip,
  releasePose,readyStance=false,chargeStride,effects=true}){
  const direction=headingOf(facing);
  const phase=gait?.phase??frame*TAU/6;
  const rush=action==='skill'&&chargeStride!==undefined&&chargeStride<1;
  const pose=rush?'rush':action;
  const moving=action==='walk'||rush;
  const step=rush?Math.floor(chargeStride*8):Math.round(phase/TAU*12);
  const index=moving?((step%12)+12)%12:action==='idle'?0:clamp(Math.round(releasePose??frame),0,7);
  const beat=bladeBeat??({leap:'chop',chop:'chop',rise:'rise',thrust:'thrust',run:'thrust',brace:'brace',charge:'brace'}[castClip]??'sweep');
  const p=reforgedHeroPalette('greatsword',appearance,rage);
  const amplitude=action==='walk'&&gait?Math.round(clamp(gait.amp??1,0,1)*3)/3:1;
  const sprite=cel(direction,pose,index,beat,readyStance,p,amplitude);
  drawSprite(c,sprite,flash,0,0,sprite.width,sprite.height,-anchor.x*size,-anchor.y*size,sprite.width*size,sprite.height*size);
  if(effects&&!reduced&&!lowPowerEffects(c)&&rage){
    const drift=time/650%1;
    c.save();c.globalAlpha*=(1-drift)*.7;
    dot(c,(10+drift*12)*directions[direction].x*size,(-72-drift*12)*size,1.4*size,p.glow);
    c.restore();
  }
}

export function paintTacticalPortrait(c,x,y,size){
  const sprite=cel(1,'idle',0,'sweep',false,reforgedHeroPalette('greatsword'));
  c.drawImage(sprite,anchor.x-25,anchor.y-101,50,50,x,y,size,size);
}
