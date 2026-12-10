import { footprint,siegeStructures,villageBuildingMax,villageReserve,villageTerrain,villageUnitStats } from './map-village-rts.js';
import { resourceNodes,villageBuildings,villageCampaigns,villageCenter,villageFlag,villageSize,villageUnits } from './map-village-rts-data.js';
import { paintSceneShadow } from './map-scene-sprites.js';
import { paintFootprintOcclusion } from './map-post-processing.js';
import { getHeroRole } from './map-hero-roles.js';
import { heroHeadingOf,heroMotionFrame,paintHero } from './map-hero-art.js';
import { getPaintedMonsterFrame,paintedAnchor,paintedCellSize } from './map-monster-raster.js';

import { loadVillageArt,paintVillageSprite,villageArtCanvas } from './map-village-art-assets.js';
import { VillageGround,villageIsoX as isoX,villageIsoY as isoY } from './map-village-ground-art.js';

const nodeTone={food:'#b26b72',wood:'#79a17d',gold:'#d6ab5d',stone:'#aab7bc'};
const startingNodeReach=Math.max(...['berries','woods','gold','stone'].map(id=>{
  const {x,y}=resourceNodes.find(node=>node.id===id);
  return Math.abs(x-y-villageCenter.x+villageCenter.y)*isoX;
}));
export const villageMinZoom=.55,villageMaxZoom=1.85;
export const villageOverviewZoom=(width,portrait)=>portrait?Math.max(villageMinZoom,
  Math.min(1,(width-24)/(2*(startingNodeReach+42)))):1;
const hash=(x,y,seed=0)=>(Math.imul(x+seed,204231)^(Math.imul(y-seed,1013917)))>>>0;
const campaignShades={
  shogun:'sepia(0.28) saturate(1.2)',
  roman:'brightness(1.09) saturate(.84)',
  obsidian:'hue-rotate(25deg) saturate(.6) brightness(.88)',
};
const armorShades={militia:'saturate(.72)',scout:'sepia(.24) brightness(.95)',
  paladin:'saturate(1.4) brightness(1.18)',raider:'sepia(.58) saturate(1.65) hue-rotate(322deg)',
  demon:'sepia(.6) saturate(1.45) hue-rotate(289deg) brightness(.85)'};
const unitArt={militia:'soldier',sword:'soldier',spear:'spear',bow:'bow',crossbow:'crossbow',
  skirmisher:'spear',scout:'horse',knight:'horse',paladin:'horse',ram:'ram',onager:'onager',trebuchet:'trebuchet',
  raider:'soldier',demon:'soldier'};
function poly(c,points,fill,stroke){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.stroke();}
}
const oval=(c,x,y,rx,ry,fill)=>{
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fillStyle=fill;c.fill();
};
function softStamp(size,stops){
  const canvas=villageArtCanvas(size,size),c=canvas.getContext('2d');
  const radius=size/2,gradient=c.createRadialGradient(radius,radius,0,radius,radius,radius);
  for(const [point,color] of stops)gradient.addColorStop(point,color);
  c.fillStyle=gradient;c.fillRect(0,0,size,size);return canvas;
}
let lightStamp,dustStamp;
const shadow=(c,x,y,w,h)=>paintSceneShadow(c,x,y,w,.90,h);
function firelight(c,x,y,scale,time,smoke=false){
  lightStamp??=softStamp(48,[[0,'#ffeebe'],[.16,'#fbc96ddf'],[.44,'#e5853444'],[1,'#b05b1700']]);
  const pulse=.78+Math.sin(time/177+x)*.15+Math.sin(time/66)*.06;
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.75*pulse;
  c.drawImage(lightStamp,x-14*scale,y-9*scale,28*scale,18*scale);
  c.drawImage(lightStamp,x-4*scale,y-11*scale,8*scale,11*scale);
  c.restore();
  if(smoke)dust(c,x,y-11*scale,scale,time,3,true);
}
function dust(c,x,y,scale,time,count,smoke=false){
  dustStamp??=softStamp(32,[[0,'#b7a08c9c'],[.45,'#a4997d55'],[1,'#8c806b00']]);
  c.save();const alpha=c.globalAlpha;
  for(let i=0;i<count;i++){
    const progress=(time/(smoke?2200:1050)+i/count)%1;
    const size=(7+progress*(smoke?19:12))*scale;
    c.globalAlpha=alpha*(1-progress)*.52;
    c.drawImage(dustStamp,x+Math.sin(progress*3.7+i)*13*scale-size/2,y-progress*27*scale-size/2,size,size);
  }
  c.restore();
}
function pennant(c,x,y,time,hostile=false){
  shadow(c,x+3,y,24,7);
  c.save();c.translate(x,y);
  c.rotate(Math.sin(time/252+x)*.035);
  paintVillageSprite(c,'pennant',0,0,47,{shade:hostile?'saturate(1.4)':'sepia(.22) brightness(1.11)'});
  c.restore();
}
function tree(c,x,y,size,type='oak',flip=false){
  shadow(c,x+size*.09,y-2,size*.78,size*.25);
  paintVillageSprite(c,type,x,y+size*.08,size,{flip});
}
function resourceProp(c,node,x,y,time,reduced,remaining){
  c.save();if(!remaining)c.globalAlpha=.58;
  if(node.kind==='wood'){
    const alternate=node.id==='cedar';
    tree(c,x-36,y-25,106,alternate?'cedar':'oak',true);
    tree(c,x+41,y-19,115,'cedar');
    tree(c,x+5,y-4,143,alternate?'cedar':'oak');
  }else if(node.kind==='food'){
    shadow(c,x,y,89,33);
    for(const [dx,dy,size] of [[35,-18,32],[-27,1,30],[10,13,23]])paintVillageSprite(c,'berries',x+dx,y+dy,size,{flip:dx<0});
    if(remaining){
      const timeAt=reduced?0:time/2350;
      for(let index=0;index<3;index++){
        const phase=timeAt+index*1.8+(node.id==='orchard'?1:0),dx=Math.sin(phase)*20+10*index-15;
        const dy=Math.cos(phase)*9-12+index*6;
        shadow(c,x+dx,y+dy,24,8);
        paintVillageSprite(c,index===1?'boar':'deer',x+dx,y+dy,36+index*2,{flip:Math.cos(phase)<0});
      }
    }
  }else{
    shadow(c,x+8,y-1,96,39);
    paintVillageSprite(c,node.kind,x,y+14,node.kind==='gold'?117:124);
    if(remaining&&node.kind==='gold'){
      const phase=(time/2150)%1;
      if(!reduced&&phase<.38){
        c.globalAlpha=(1-phase/.38)*.81;
        firelight(c,x+5,y-19,.55,time);
      }
    }
  }
  c.restore();
}
function structureStyle(b,age,campaign){
  const level=b.level??1,kind=b.kind;
  const name=kind==='center'?'center'+Math.min(3,Math.max(age,Math.floor((level-1)/3))):kind;
  const scale=kind==='center'?180:kind==='tower'?118:kind==='wall'?55:kind==='gate'?114:kind==='farm'?91:
      (villageBuildings[kind].w+villageBuildings[kind].h)*14+31;
  const size=scale*(1+Math.min(level-1,9)*.014+(kind==='center'?age*.025:0));
  const shade=campaignShades[campaign]??(level>=8?'sepia(.17) saturate(1.17) brightness(1.09)':level>=5?'saturate(.92) brightness(1.08)':'');
  return {name,size,shade};
}
function house(c,x,y,building,age,time,{campaign=null,reduced=false,preview=false,destroyed=false}={}){
  const kind=building.kind,{name,size,shade}=structureStyle(building,age,campaign);
  const underway=Boolean(building.work)||destroyed;
  const foot=y+size*(kind==='center'?.18:kind==='wall'?.12:.14);
  if(!preview){
    shadow(c,x+4,foot-5,size*.91,size*.27);
    if(['center','wall','gate','house','tower'].includes(kind))paintFootprintOcclusion(c,x,foot-5,size*.72);
  }
  if(underway){
    paintVillageSprite(c,'scaffold',x,foot,size*.78,{shade:destroyed?'brightness(.54) saturate(.55)':''});
    if(!reduced&&!destroyed)dust(c,x+8,foot-12,1,time,4);
    return;
  }
  paintVillageSprite(c,name,x,foot,size,{shade});
  if(preview)return;
  if(['center','blacksmith','mint'].includes(kind)){
    const height=kind==='center'?.18:.24;
    firelight(c,x+size*(kind==='center'?-.13:-.25),foot-size*height,size/125,time,!reduced&&kind!=='center');
    if(kind==='center'){
      const bx=x+size*.25,by=foot-2;
      shadow(c,bx,by,21,8);
      paintVillageSprite(c,'brazier',bx,by,30);
      firelight(c,bx,by-19,.74,time);
      paintVillageSprite(c,'cart',x-size*.41,foot-2,34);
    }
  }
  if((building.level>=4||age>=1)&&['center','barracks','tower','gate'].includes(kind))
    pennant(c,x+size*.33,foot-size*.46,time,Boolean(campaign));
  if(kind==='academy'){
    const ax=x+size*.35,ay=foot-8;
    shadow(c,ax,ay+2,23,9);
    c.save();c.translate(ax,ay-13);
    c.rotate(time/3600);
    paintVillageSprite(c,'armillary',0,13,26);
    c.restore();
  }
}
function workerSprite(unit,time,motion){
  if(unit.cargo)return 'carry';
  if(motion.moving)return time%410<205?'villager':'walkStep';
  if(!motion.working)return 'villager';
  const high=time%610<255;
  if(unit.job==='wood')return high?'axeUp':'axeDown';
  if(unit.job==='stone'||unit.job==='gold')return high?'pickUp':'pickDown';
  if(unit.job==='food')return 'forage';
  return high?'hammerUp':'hammerDown';
}
function person(c,x,y,unit,enemy,selected,time,motion,reduced){
  const family=villageUnits[unit.kind].family,civil=unit.kind==='villager';
  const mount=family==='cavalry',siege=family==='siege';
  const size=siege?70:mount?57:civil?56:47;
  const stamp=unit.id*93,phase=(time+stamp)/(mount?54:79);
  const bob=!reduced&&motion.moving?Math.abs(Math.sin(phase))*(mount?2.2:1.6):0;
  const attack=motion.attacking&&!reduced?Math.sin(motion.attackAge/420*Math.PI)*(siege?2.5:3.3)*motion.facing:0;
  const toolBob=civil&&motion.working&&!reduced?Math.sin(time/91)*1.1:0;
  const dx=attack+toolBob;
  shadow(c,x,y+2,siege?40:mount?32:22,siege?14:8);
  if(selected)oval(c,x,y+2,siege?18:12,siege?6:4,'#e6c98577');
  const name=civil?workerSprite(unit,reduced?0:time+stamp,motion):unitArt[unit.kind];
  const wild=unit.kind==='demon'?(unit.monsterLevel>=45?'tentacle':'salamander'):unit.kind==='raider'?'scout':null;
  const action=motion.attacking?'melee':motion.moving?'walk':'idle';
  const painted=wild&&getPaintedMonsterFrame(wild,{action,phase:motion.attacking?Math.min(.99,motion.attackAge/420):(time%550)/550});
  if(painted){
    c.save();c.translate(x+dx,y-bob);if(motion.facing<0)c.scale(-1,1);
    const height=unit.monsterLevel>=45?76:60;
    c.imageSmoothingEnabled=false;
    c.drawImage(painted.image,painted.sx,painted.sy,paintedCellSize,paintedCellSize,
      -height/2,-height*paintedAnchor/paintedCellSize,height,height);
    c.restore();
  }else paintVillageSprite(c,name,x+dx,y-bob,size,{flip:motion.facing<0,
    shade:armorShades[unit.kind]??(enemy?'sepia(.52) saturate(1.44) hue-rotate(330deg)':unit.medal>=3?'brightness(1.13) saturate(1.18)':'')});
  if(!reduced&&((civil&&motion.working&&['build','repair'].includes(unit.job))||(siege&&motion.moving)))
    dust(c,x-6*motion.facing,y,0.58,time,3);
  return size;
}
function life(c,x,y,hp,max,width){
  c.fillStyle='#25171c';c.fillRect(x-width/2,y,width,4);
  c.fillStyle='#c96f5d';c.fillRect(x-width/2+1,y+1,(width-2)*Math.max(0,Math.min(1,hp/max)),2);
}
function fieldBluePrint(c,project,{kind,point,allowed}){
  const {left,right,top,bottom}=footprint(kind,point.x,point.y);
  const fill=allowed?'#a4d69345':'#c45b4b64',line=allowed?'#deefb67e':'#efa090a4';
  for(let x=left;x<=right;x++)for(let y=top;y<=bottom;y++)
    poly(c,[project(x-.5,y-.5),project(x+.5,y-.5),project(x+.5,y+.5),project(x-.5,y+.5)],fill,line);
  const [x,y]=project(point.x,point.y);
  return {x,y};
}
function animateDefeat(c,x,y,age){
  const gravity=Math.max(0,age/1000);
  for(let i=0;i<26;i++){
    const phase=(i*.129+gravity*.8)%1,angle=i*2.39996,dx=Math.cos(angle)*phase*68;
    c.globalAlpha=(1-phase)*.85;
    oval(c,x+dx,y-6-phase*105+Math.sin(angle)*15,3+phase*13,5+phase*9,i%4?'#6b4e46':'#e38953');
  }
  c.globalAlpha=1;
}
function impacts(c,entries,project,elapsed,reduced){
  if(elapsed<0||elapsed>640)return;
  for(const entry of entries){
    const [x,y]=project(entry.from.x,entry.from.y),[X,Y]=project(entry.to.x,entry.to.y);
    const travel=['ranged','tower','trebuchet','onager','siege'].includes(entry.kind);
    const high=['trebuchet','onager','siege'].includes(entry.kind),t=Math.min(1,elapsed/(high?440:230));
    const startY=y-(entry.kind==='tower'?48:13);
    const color=entry.enemy?'#f3a696':'#fbe4ab';
    if(travel&&t<1&&!reduced){
      const px=x+(X-x)*t,py=startY+(Y-12-startY)*t-Math.sin(Math.PI*t)*(high?75:17);
      c.strokeStyle=color;c.lineWidth=high?2:1;c.beginPath();c.moveTo(px-(X-x)*.07,py);c.lineTo(px,py);c.stroke();
      oval(c,px,py,high?3.3:1.8,high?3.3:1.1,color);
    }else{
      const delta=travel?Math.max(0,elapsed-(high?440:230)):elapsed;
      c.globalAlpha=Math.max(0,1-delta/180)*.73;
      const size=(high?9:4)+delta*.023;
      poly(c,[[X-size,Y-13],[X,Y-13-size],[X+size,Y-13],[X,Y-13+size]],color);
      c.globalAlpha=1;
    }
  }
}

export class VillageScene{
  constructor(canvas,minimap){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.mini=minimap.getContext('2d');this.miniCanvas=minimap;
    this.camera={...villageCenter};this.zoom=1;this.motion=new Map();this.hits=[];
    this.effectSecond=null;this.effectAt=0;
    this.ground=new VillageGround();
  }
  reset(enemy,center=villageCenter){
    this.centerOn(enemy?{x:64,y:61}:center);this.motion.clear();
  }
  centerOn({x,y}){
    this.camera={x:Math.min(villageSize-1,Math.max(0,x)),y:Math.min(villageSize-1,Math.max(0,y))};
  }
  project(x,y){
    return [(x-y-this.camera.x+this.camera.y)*isoX,(x+y-this.camera.x-this.camera.y)*isoY];
  }
  worldAt(x,y){
    const X=(x-this.width/2)/this.zoom/isoX,Y=(y-this.height*.48)/this.zoom/isoY;
    return {x:this.camera.x+(X+Y)/2,y:this.camera.y+(Y-X)/2};
  }
  fromCanvas(x,y){
    const point=this.worldAt(x,y);
    return {x:Math.round(point.x),y:Math.round(point.y)};
  }
  pan(dx,dy){
    const x=dx/(isoX*this.zoom),y=dy/(isoY*this.zoom);
    this.centerOn({x:this.camera.x-(x+y)/2,y:this.camera.y-(y-x)/2});
  }
  setZoom(value,anchor){
    const before=anchor&&Number.isFinite(this.width)?this.worldAt(anchor.x,anchor.y):null;
    this.zoom=Math.max(villageMinZoom,Math.min(villageMaxZoom,value));
    if(before){
      const after=this.worldAt(anchor.x,anchor.y);
      this.centerOn({x:this.camera.x+before.x-after.x,y:this.camera.y+before.y-after.y});
    }
    return this.zoom;
  }
  draw(state,{enemy,selected,preview,defeatAt,time,reduced}){
    if(!this.canvas.dataset.art){
      this.canvas.dataset.art='loading';
      loadVillageArt().then(()=>{this.canvas.dataset.art='ready';},()=>{this.canvas.dataset.art='unavailable';});
    }
    const c=this.ctx,rect=this.canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio,1.75);
    this.width=rect.width;this.height=rect.height;
    const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    c.setTransform(dpr,0,0,dpr,0,0);
    c.fillStyle='#202a21';c.fillRect(0,0,this.width,this.height);
    c.save();c.translate(this.width/2,this.height*.48);c.scale(this.zoom,this.zoom);
    const bw=this.width/(2*this.zoom)+105,bh=this.height/(2*this.zoom)+210;
    this.ground.draw(c,this,enemy);
    const rows=[],plot=(object,draw,hit)=>{const [x,y]=this.project(object.x,object.y);
      if(Math.abs(x)<=bw&&Math.abs(y)<=bh)rows.push({x,y,draw,hit,depth:object.x+object.y});};
    const campaign=state.campaign;
    const age=enemy&&campaign?villageCampaigns[campaign.site].age:state.age;
    const artTime=reduced?0:time;
    const project=(x,y)=>this.project(x,y);
    const stamp=preview?.point?fieldBluePrint(c,project,preview):null;
    const radius=Math.ceil(bw/isoX+bh/isoY)/2, seed=state.seed??0;
    for(let x=Math.max(2,Math.floor((this.camera.x-radius)/3)*3);x<Math.min(villageSize-1,this.camera.x+radius);x+=3)
      for(let y=Math.max(2,Math.floor((this.camera.y-radius)/3)*3);y<Math.min(villageSize-1,this.camera.y+radius);y+=3){
        const n=hash(x,y,seed), offsetX=(n%3)*.6,offsetY=(n%5)*.26;
        const outskirts=Math.hypot(x-villageCenter.x,y-villageCenter.y)>12;
        if(n%5>=2||(n%5===0&&!outskirts)||villageTerrain(x,y,enemy)!=='land'||Math.abs(x-60)<2||Math.abs(y-60)<2
          ||state.buildings.some(b=>Math.abs(b.x-x)<3&&Math.abs(b.y-y)<3)
          ||resourceNodes.some(node=>Math.hypot(node.x-x,node.y-y)<3))continue;
        plot({x:x+offsetX,y:y+offsetY},(sx,sy)=>{
          if(n%5===0)tree(c,sx,sy,73+n%37,n%7<3?'oak':'cedar',n%2>0);
          else paintVillageSprite(c,n%3?'flowers':'berries',sx,sy,13+n%18,{flip:n%2>0});
        });
      }
    if(!enemy){
      for(const resource of resourceNodes)plot(resource,(x,y)=>{
        resourceProp(c,resource,x,y,artTime,reduced,villageReserve(state,resource));
      },{type:'resource',object:resource,radius:resource.kind==='wood'?52:42,height:resource.kind==='wood'?107:60});
      plot(villageFlag,(x,y)=>pennant(c,x,y,artTime),{type:'flag',object:villageFlag,radius:17,height:43});
      for(const b of state.buildings)plot(b,(x,y)=>{
        const {size}=structureStyle(b,age);
        if(selected.building===b.id)oval(c,x,y,Math.min(size*.38,49),Math.min(size*.14,15),'#d8bc7e87');
        house(c,x,y,b,age,artTime,{reduced});
        const max=villageBuildingMax(b,state.age);
        if(b.work||b.hp<max)life(c,x,y-size*(b.work?.61:.78),
          b.work?villageBuildings[b.kind].seconds-b.work:b.hp,b.work?villageBuildings[b.kind].seconds:max,38);
      },{type:'building',object:b,radius:structureStyle(b,age).size*.40,height:structureStyle(b,age).size*.70});
    }else if(campaign){
      const site=villageCampaigns[campaign.site];
      for(let y=39;y<=82;y++)if(y<59||y>63)plot({x:64,y},(x,sy)=>house(c,x,sy,{kind:'wall'},age,artTime,{campaign:campaign.site,reduced}));
      for(const [id,point] of Object.entries(siegeStructures)){
        const tower=id.startsWith('tower'),hp=tower?campaign.towers[Number(id.at(-1))]:campaign[id];
        const built={kind:tower?'tower':id};
        const {size}=structureStyle(built,age,campaign.site);
        plot(point,(x,y)=>{
          house(c,x,y,built,age,artTime,{campaign:campaign.site,reduced,destroyed:!hp});
          if(hp)life(c,x,y-size*.76,hp,tower?site.tower:site[id],45);
        },{type:'siege',object:{id,...point},radius:size*.40,height:size*.72});
      }
    }
    if(this.effectSecond!==state.time){this.effectSecond=state.time;this.effectAt=time;}
    const contacts=(state.impacts??[]).filter(entry=>entry.fort===enemy);
    const allies=state.units.filter(u=>enemy?u.order==='expedition':u.order!=='expedition');
    const opponents=enemy?campaign?.guards??[]:[...(state.raid?.units??[]),...(state.wilds??[])];
    const visible=new Set([...allies,...opponents].map(unit=>unit.id));
    for(const id of this.motion.keys())if(!visible.has(id))this.motion.delete(id);
    for(const [units,hostile] of [[allies,false],[opponents,true]])for(const unit of units){
      const old=this.motion.get(unit.id)??{x:unit.x,y:unit.y,facing:1};
      const dx=unit.x-old.x,dy=unit.y-old.y,moving=Math.hypot(dx,dy)>.17;
      const lerp=reduced?1:.16,draw={x:old.x+dx*lerp,y:old.y+dy*lerp,
        facing:Math.abs(dx-dy)>.12?Math.sign(dx-dy):old.facing};
      this.motion.set(unit.id,draw);
      const craft=['build','repair'].includes(unit.job)&&state.buildings.find(b=>b.id===unit.target);
      const working=unit.mode==='work'||Boolean(craft&&Math.hypot(unit.x-craft.x,unit.y-craft.y)<=3.5&&!moving);
      const attackAge=time-this.effectAt,attacking=attackAge<420&&contacts.some(({from})=>Math.hypot(unit.x-from.x,unit.y-from.y)<.25);
      plot(draw,(x,y)=>{
        const size=person(c,x,y,unit,hostile,selected.units.has(unit.id),artTime,{...draw,moving,working,attacking,attackAge},reduced);
        const trained=unit.kind!=='villager'&&villageUnits[unit.kind].building!=='enemy';
        const max=villageUnitStats(unit,unit.age??(hostile?campaign?villageCampaigns[campaign.site].age:0:state.age)).hp;
        const labelY=y-size*.94-4;
        if(trained||hostile||selected.units.has(unit.id)||unit.hp<max)life(c,x,labelY,unit.hp,max,21);
        if(trained||unit.monsterLevel){
          c.save();c.font='bold 9px sans-serif';c.textAlign='center';c.lineWidth=2.5;
          c.strokeStyle='#171622';c.fillStyle=(unit.level??1)>1?'#ffe0a0':'#d8e1f0';
          const label='Lv.'+(unit.monsterLevel??unit.level??1)+(unit.monsterLevel>=45?' 精英':trained&&unit.medal?' ★'.repeat(unit.medal):'');
          c.strokeText(label,x,labelY-3);c.fillText(label,x,labelY-3);c.restore();
        }
      },{type:hostile?'enemy':'unit',object:unit,radius:15,height:43});
    }
    for(const avatar of state.avatars??[])plot(avatar,(x,y)=>{
      shadow(c,x,y+3,41,14);
      const casting=avatar.cast>=state.time-1;
      const action=casting?'skill':avatar.moving?'walk':'idle',morph=avatar.appearance?.polymorph;
      const facing=avatar.heading?heroHeadingOf(...avatar.heading):8;
      const cycle=casting?420*(1-(morph?.castHaste??0)):620/(1+(morph?.moveSpeed??0));
      const frame=action==='idle'||reduced?0:heroMotionFrame(action,casting?time%420:time,cycle);
      paintHero(c,getHeroRole(avatar.role),x,y,{scale:.78,action,facing,time,reduced,appearance:avatar.appearance,
        frame,marker:false,fallen:avatar.hp<=0});
      life(c,x,y-66,avatar.hp,avatar.max??avatar.hp,43);
      if(avatar.name){
        c.save();c.font='bold 10px sans-serif';c.textAlign='center';c.fillStyle='#ffecaa';
        c.fillText(avatar.name,x,y-72);c.restore();
      }
    });
    rows.sort((a,b)=>a.depth-b.depth);
    for(const row of rows)row.draw(row.x,row.y);
    if(contacts.length)impacts(c,contacts,project,time-this.effectAt,reduced);
    this.hits=rows.filter(r=>r.hit);
    if(stamp){
      c.save();c.globalAlpha=.53;
      house(c,stamp.x,stamp.y,{kind:preview.kind},age,artTime,{preview:true,reduced});
      c.restore();
    }
    if(defeatAt&&time-defeatAt<4300&&!enemy)animateDefeat(c,...this.project(villageCenter.x,villageCenter.y),time-defeatAt);
    c.restore();
    this.map(state,enemy,allies,opponents);
  }
  map(state,enemy,allies,opponents){
    const c=this.mini,w=this.miniCanvas.width/villageSize,h=this.miniCanvas.height/villageSize;
    c.fillStyle=enemy?'#514838':'#344d42';c.fillRect(0,0,w*villageSize,h*villageSize);
    if(enemy){c.fillStyle='#b78270';for(const b of Object.values(siegeStructures))c.fillRect(b.x*w,b.y*h,4,4);}
    else{
      c.fillStyle='#427079';c.fillRect(0,25*h,29*w,78*h);
      for(const node of resourceNodes){c.fillStyle=nodeTone[node.kind];c.fillRect(node.x*w,node.y*h,3,3);}
      c.fillStyle='#d6b884';for(const b of state.buildings)c.fillRect(b.x*w,b.y*h,3,3);
    }
    c.fillStyle='#abd4be';for(const u of allies)c.fillRect(u.x*w,u.y*h,2,2);
    c.fillStyle='#ea8d83';for(const u of opponents)c.fillRect(u.x*w,u.y*h,2,2);
    const corners=[[0,0],[this.width,0],[this.width,this.height],[0,this.height]].map(([x,y])=>this.worldAt(x,y));
    c.save();c.beginPath();c.rect(0,0,this.miniCanvas.width,this.miniCanvas.height);c.clip();
    c.strokeStyle='#fff2ca';c.beginPath();
    for(const [index,point] of corners.entries())if(index)c.lineTo(point.x*w,point.y*h);else c.moveTo(point.x*w,point.y*h);
    c.closePath();c.stroke();c.restore();
  }
  hit(x,y){
    const X=(x-this.width/2)/this.zoom,Y=(y-this.height*.48)/this.zoom;
    return this.hits.findLast(r=>Math.abs(r.x-X)<r.hit.radius&&Y-r.y<12&&Y-r.y>-(r.hit.height??25))?.hit;
  }
}
