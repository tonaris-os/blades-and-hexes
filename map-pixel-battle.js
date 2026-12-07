const cells=['edge','steel','wave','sigil','spirit','ember','ice','lightning','venom','holy','iron','earth',
  'smoke','arrow','chain','shadow','blood','water'];
const row=Object.fromEntries(cells.map((name,index)=>[name,index]));
const size=96, frameCount=10;
const clamp=value=>Math.max(0,Math.min(1,value));
let sheet;

const byAttack={
  greatsword:'edge',samurai:'steel',knight:'chain',taoist:'sigil',hexer:'venom',alchemist:'water',
  mage:'ice',priest:'holy',archer:'arrow',berserker:'iron',ninja:'shadow',
};
const bySkill={
  cleave:'edge',rush:'steel',circular:'edge',meteor:'ember',dragons:'water',lion:'wave',ghost:'shadow',waves:'wave',
  boomerang:'steel',dome:'holy',chains:'chain',shout:'iron',thunder:'lightning',summon:'spirit',spiritRing:'spirit',
  seals:'sigil',bone:'shadow',poison:'venom',bind:'shadow',hexburst:'venom',blizzard:'ice',chainbolt:'lightning',
  frostRing:'ice',heal:'holy',exorcism:'holy',blessing:'holy',judgment:'holy',acid:'water',spires:'earth',
  crystal:'earth',blast:'ember',pierce:'arrow',net:'chain',arrowRain:'arrow',bloodX:'blood',bleed:'blood',hammerReturn:'lightning',
  shuriken:'steel',smoke:'smoke',zombieHit:'spirit',sundering:'iron',bastion:'holy',emberCoat:'ember',
  sigilWard:'sigil',manaWell:'water',lifeSiphon:'shadow',holyNova:'holy',frostBolt:'ice',forgeBurst:'earth',rapidShot:'arrow',
};
const flying=new Set(['seals','pierce','dragons','waves','shuriken','boomerang','hammerReturn','rush','rapidShot','frostBolt','forgeBurst']);
const rooted=new Set(['dome','heal','blessing','crystal','smoke','bastion','manaWell']);
export async function loadPixelBattle(source){
  const image=new Image();
  image.src=source;
  await image.decode();
  if(image.naturalWidth!==size*frameCount||image.naturalHeight!==size*cells.length)throw Error('Unexpected 2D battle atlas dimensions');
  sheet=image;
}
function cel(c,name,x,y,phase,width,angle=0,alpha=1){
  if(!sheet||phase<0||phase>=1||row[name]===undefined)return;
  const frame=Math.min(frameCount-1,Math.floor(phase*frameCount));
  c.save();
  c.translate(x,y);c.rotate(angle);c.globalAlpha*=alpha;c.imageSmoothingEnabled=false;
  c.drawImage(sheet,frame*size,row[name]*size,size,size,-width/2,-width/2,width,width);
  c.restore();
}

export function paintPixelSkill(c,e,project,now,hero){
  const release=e.release??e.starts;
  const [ox,oy]=project(e.origin.x,e.origin.y);
  const [tx,ty]=project(e.target.x,e.target.y);
  const kind=bySkill[e.style];
  if(!kind)return;
  if(now<release){
    const time=clamp((now-e.starts)/Math.max(1,release-e.starts));
    cel(c,kind,ox,oy-28,time*.53,41+time*17,0,.52);
    return;
  }
  const delta=now-release,t=delta/680;
  const a=Math.atan2(ty-oy,tx-ox);
  if(flying.has(e.style)){
    const travel=clamp(delta/320);
    const x=ox+(tx-ox)*travel,y=oy+(ty-oy)*travel-22;
    if(delta<420)cel(c,kind,x,y,Math.max(.05,t),e.style==='waves'?59:43,a,.88);
    return;
  }
  const [x,y]=rooted.has(e.style)&&hero?project(hero.x,hero.y):[tx,ty];
  const width=e.radius?Math.min(104,56+e.radius*17):64;
  const repeat=delta>680&&rooted.has(e.style);
  cel(c,kind,x,y-(e.style==='spires'?14:10),repeat?(delta%860)/860:t,width,0,repeat?.36:.90);
}

export function paintPixelBasic(c,strike,project,now){
  if(!strike?.releaseAt || now<strike.releaseAt)return;
  const elapsed=now-strike.releaseAt;
  if(elapsed>=480)return;
  const type=byAttack[strike.role];
  const [x,y]=project(strike.origin.x,strike.origin.y), [a,b]=project(strike.target.x,strike.target.y);
  const along=clamp(elapsed/Math.max(130,strike.hitAt-strike.releaseAt));
  const direction=Math.atan2(b-y,a-x), flight=strike.flight>0;
  const px=flight?x+(a-x)*along:x+Math.cos(direction)*21;
  const py=flight?y+(b-y)*along-26:y+Math.sin(direction)*15-29;
  cel(c,type,px,py,elapsed/470,flight?41:54,direction,.86);
}

export function paintPixelHits(c,impacts,project,now){
  for(const hit of impacts){
    if(!hit.confirmed||hit.presentation)continue;
    const p=(now-hit.time)/560;
    if(p<0||p>=1)continue;
    const [x,y]=project(hit.x,hit.y);
    const style=bySkill[hit.style]??byAttack[hit.role]??'steel';
    const organic=['beast','drake'].includes(hit.family);
    const cut=['edge','steel','arrow','iron','blood'].includes(style);
    cel(c,style,x,y-21,p,hit.critical?71:55,0,.94);
    if(organic&&cut)cel(c,'blood',x+5,y-17,p,44,2.6,.75);
  }
}

