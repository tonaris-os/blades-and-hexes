import { footprint,siegeStructures,villageBuildingMax,villageReserve,villageTerrain,villageUnitStats } from './map-village-rts.js';
import { resourceNodes,villageBuildings,villageCampaigns,villageCenter,villageFlag,villageSize,villageUnits } from './map-village-rts-data.js';
import { getHeroRole } from './map-hero-roles.js';
import { heroHeadingOf,heroMotionFrame,paintHero } from './map-hero-art.js';

const variants=[
  ['#90745a','#a98e6b','#3d3b2f','#84644b','#ae8860'],
  ['#837365','#aa947b','#554735','#784338','#ba7457'],
  ['#7f8584','#a3a7a2','#52565b','#4d6c79','#7893a4'],
  ['#928675','#baa68b','#504745','#594a77','#9280a2'],
];
const regionTints={shogun:['#88715e','#ad957e','#4e3833','#713d38','#b7735f'],
  roman:['#8e8069','#beb09b','#5e554a','#774c42','#b37c59'],
  obsidian:['#646b67','#8c8a79','#323b3d','#457775','#77afa1']};
const nodeTone={food:'#b26b72',wood:'#79a17d',gold:'#d6ab5d',stone:'#aab7bc'};
const isoX=25,isoY=12.5;
const hash=(x,y,seed=0)=>(Math.imul(x+seed,204231)^(Math.imul(y-seed,1013917)))>>>0;
function poly(c,points,fill,stroke){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.stroke();}
}
const oval=(c,x,y,rx,ry,fill)=>{
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fillStyle=fill;c.fill();
};
function flag(c,x,y,camp,time){
  const flutter=Math.sin(time/170)*4;
  c.fillStyle='#392a22';c.fillRect(x-1,y-46,3,46);
  poly(c,[[x+1,y-44],[x+23,y-42+flutter],[x+17,y-31],[x+1,y-34]],camp?'#a94f47':'#e0bd75');
  oval(c,x,y-47,3,3,'#e8cb92');
}
function tree(c,x,y,s,seed){
  c.save();c.translate(x,y);c.scale(s,s);oval(c,4,0,14,5,'#131b1b69');
  c.strokeStyle='#5c4c39';c.lineWidth=4;c.beginPath();c.moveTo(0,0);c.lineTo(-1,-31);c.moveTo(-1,-15);c.lineTo(9,-27);c.stroke();
  for(let i=0;i<10;i++){
    const angle=i*2.4+seed,x=Math.cos(angle)*(8+i%3*3),y=-29+Math.sin(angle)*9;
    oval(c,x,y,8+i%3,6+i%2,['#304938','#3a5a43','#577356','#6e865e'][(i+seed)%4]);
  }
  c.restore();
}
function resourceProp(c,node,x,y,time){
  const type=node.kind;
  if(type==='wood'){for(let i=0;i<7;i++)tree(c,x+(i%3-1)*14,y+Math.floor(i/3)*6-9,.77+(i%3)*.12,i);return;}
  oval(c,x,y,29,12,'#272d2bad');
  for(let i=0;i<8;i++){
    const a=i*2.4,x1=x+Math.cos(a)*(6+i*3),y1=y+Math.sin(a)*(4+i*.8),r=6+i%3*3;
    if(type==='food'){
      oval(c,x1,y1-4,r,5,'#4f7854');
      for(let n=0;n<4;n++)oval(c,x1+Math.sin(n*4)*r*.7,y1-4+Math.cos(n*4)*4,1.6,1.25,nodeTone.food);
    }else{
      poly(c,[[x1-r,y1],[x1-r*.62,y1-r],[x1+r*.18,y1-r*1.3],[x1+r,y1-r*.53],[x1+r*.7,y1+3]],
        i%2?'#6d7473':'#858584','#495352');
      if(type==='gold')for(let n=0;n<3;n++)oval(c,x1-r*.32+n*3,y1-r*.55-n%2*3,1.6,1.3,
        n===1&&Math.sin(time/260+i)>0?'#ffe0a3':'#bd9053');
    }
  }
}
function house(c,x,y,kind,palette,scale,time,active=true){
  const [stone,light,base,roof,highlight]=palette,def=villageBuildings[kind];
  c.save();c.translate(x,y);c.scale(scale,scale);
  const w=kind==='center'?46:kind==='workshop'?37:kind==='tower'?19:kind==='gate'?26:kind==='wall'?13:def.w*9+7;
  const h=kind==='center'?36:kind==='tower'?53:kind==='wall'||kind==='gate'?19:26;
  oval(c,5,9,w*1.24,w*.32,'#141c1bc0');
  if(kind==='farm'){
    poly(c,[[-34,-2],[0,-18],[34,-2],[0,15]],'#79664c','#ad975e');
    for(let i=0;i<6;i++){
      c.strokeStyle=i%2?'#9e9c57':'#c0a866';c.beginPath();c.moveTo(-23+i*6,-1-i*2);c.lineTo(-3+i*6,9-i*2);c.stroke();
    }
    c.restore();return;
  }
  poly(c,[[-w,0],[0,15],[w,-1],[0,-17]],base,'#2c2822');
  if(!active){
    for(let a=-w+4;a<w;a+=9)poly(c,[[a,2],[a+8,5],[a+10,-11],[a+1,-13]],'#92785f','#473d31');
    c.restore();return;
  }
  poly(c,[[-w,0],[0,14],[0,14-h],[-w,-h]],stone,'#292820');
  poly(c,[[0,14],[w,-1],[w,-h-1],[0,14-h]],light,'#332d24');
  for(let i=9;i<h;i+=7){
    c.strokeStyle='#372e2835';c.beginPath();c.moveTo(-w,-i);c.lineTo(0,14-i);c.lineTo(w,-1-i);c.stroke();
  }
  if(kind==='wall'||kind==='tower'||kind==='gate'){
    poly(c,[[-w,-h],[0,-h-15],[w,-h-1],[0,14-h]],base,'#272a28');
    for(let i=-w;i<w;i+=9){
      c.fillStyle=i<0?stone:light;
      c.fillRect(i,-h+Math.round((w-Math.abs(i))*.28)-5,6,9);
    }
    if(kind==='gate')poly(c,[[-13,4],[-13,-8],[-8,-15],[5,-11],[8,-3],[8,9]],'#2a2524','#aa8463');
  }else{
    const r=kind==='center'?22:kind==='mill'?20:15;
    poly(c,[[-w-5,-h],[0,16-h],[0,15-h-r],[-w-5,-h-r]],roof,'#352a25');
    poly(c,[[0,16-h],[w+6,-h],[0,-h-r-14],[0,15-h-r]],highlight,'#392e27');
    c.strokeStyle='#262b294d';
    for(let i=4;i<w;i+=6){c.beginPath();c.moveTo(i,-h+15-i*.31);c.lineTo(i*.7,-h-r+i*.27);c.stroke();}
    poly(c,[[4,12],[4,-5],[16,-10],[16,8]],base,'#4b3a2e');
  }
  if(kind!=='wall'){
    const glint=.6+Math.sin(time/240)*.18;
    c.globalAlpha=glint;oval(c,w*.52,2-h*.56,3,4,'#edca86');c.globalAlpha=1;
  }
  if(kind==='center'||kind==='barracks')flag(c,1,-h-4,false,time);
  if(kind==='blacksmith'){
    poly(c,[[6,3],[8,-11],[20,-15],[25,-7],[23,4]],'#39353a','#17151b');
    oval(c,17,-4,5.5,4.3,'#f28843');oval(c,17,-4,2.8,2.7,'#ffd383');
    for(let i=0;i<4;i++){const age=(time/900+i*.29)%1;oval(c,17+Math.sin(i+age*3)*6,-7-age*18,1,1,'#efaf62');}
  }
  c.restore();
}
function person(c,x,y,unit,enemy,selected,time,moving){
  const cls=villageUnits[unit.kind],heavy=cls.family==='siege',horse=cls.family==='cavalry';
  const yBob=moving?Math.sin(time/77+unit.id)*1.4:0,ink=enemy?'#cb7668':unit.kind==='villager'?'#d0aa72':'#77b0ae';
  oval(c,x,y+2,heavy?11:7,4,selected?'#edcc83':'#121b1a9e');
  c.save();c.translate(x,y+yBob);
  if(heavy){
    poly(c,[[-11,-6],[6,-12],[12,-7],[7,1],[-9,1]],enemy?'#764339':'#886747','#292721');
    c.strokeStyle='#bea47c';c.lineWidth=2.4;c.beginPath();c.moveTo(-8,-11);c.lineTo(7,-26);c.stroke();
    if(unit.kind==='ram'){poly(c,[[-10,-9],[0,-18],[12,-11],[2,-7]],'#8c6a4e','#312925');c.fillStyle=ink;c.fillRect(3,-8,10,3);}
    else oval(c,8,-26,5,3,ink);
    for(const wheel of [-6,7]){oval(c,wheel,0,4,4,'#41362f');oval(c,wheel,0,1,1,'#d4ad7d');}
  }else{
    if(horse){
      oval(c,0,-5,10,5,enemy?'#5a3d34':'#755b4a');
      poly(c,[[3,-5],[7,-15],[11,-13],[10,-4]],'#8a6953');
    }
    c.fillStyle='#282c2b';c.fillRect(-3,-7,2,7);c.fillRect(1,-6,2,6);
    poly(c,[[-5,-7],[-4,-16],[2,-18],[5,-7]],ink,'#272c2b');
    oval(c,0,-19,3.1,3.3,'#c6a58a');
    if(unit.kind!=='villager'){
      c.strokeStyle='#d7c9ad';c.lineWidth=1.5;c.beginPath();c.moveTo(4,-9);c.lineTo(cls.family==='ranged'?9:7,-22);c.stroke();
      if(cls.family==='infantry')oval(c,-4,-11,3,4,'#665a49');
    }else if(unit.cargo)oval(c,-5,-10,4,4,nodeTone[unit.carryKind??unit.job]??'#b69b6c');
  }
  c.restore();
}
function life(c,x,y,hp,max,width){
  c.fillStyle='#25171c';c.fillRect(x-width/2,y,width,4);
  c.fillStyle='#c96f5d';c.fillRect(x-width/2+1,y+1,(width-2)*Math.max(0,Math.min(1,hp/max)),2);
}
function fieldBluePrint(c,x,y,kind,allowed){
  const {w,h}=villageBuildings[kind];
  const dx=(w+h)*isoX/2,dy=(w+h)*isoY/2;
  poly(c,[[x-dx,y],[x,y-dy],[x+dx,y],[x,y+dy]],allowed?'#b0d88b40':'#bc5a594f',allowed?'#c6ed9e':'#e79b90');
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
  }
  reset(enemy){
    this.camera=enemy?{x:64,y:61}:{...villageCenter};this.motion.clear();
  }
  project(x,y){
    return [(x-y-this.camera.x+this.camera.y)*isoX,(x+y-this.camera.x-this.camera.y)*isoY];
  }
  fromCanvas(x,y){
    const X=(x-this.width/2)/this.zoom/isoX,Y=(y-this.height*.48)/this.zoom/isoY;
    return {x:Math.round(this.camera.x+(X+Y)/2),y:Math.round(this.camera.y+(Y-X)/2)};
  }
  pan(dx,dy){
    const x=dx/(isoX*this.zoom),y=dy/(isoY*this.zoom);
    this.camera.x=Math.min(119,Math.max(0,this.camera.x-(x+y)/2));
    this.camera.y=Math.min(119,Math.max(0,this.camera.y-(y-x)/2));
  }
  draw(state,{enemy,selected,preview,defeatAt,time,reduced}){
    const c=this.ctx,rect=this.canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio,1.75);
    this.width=rect.width;this.height=rect.height;
    const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    c.setTransform(dpr,0,0,dpr,0,0);
    c.fillStyle='#163237';c.fillRect(0,0,this.width,this.height);
    c.save();c.translate(this.width/2,this.height*.48);c.scale(this.zoom,this.zoom);
    const bw=this.width/(2*this.zoom)+90,bh=this.height/(2*this.zoom)+130;
    const radius=Math.ceil(this.width/(2*this.zoom*isoX)+this.height/(2*this.zoom*isoY))+4;
    for(let x=Math.max(0,Math.floor(this.camera.x-radius));x<Math.min(villageSize,this.camera.x+radius);x++)
      for(let y=Math.max(0,Math.floor(this.camera.y-radius));y<Math.min(villageSize,this.camera.y+radius);y++){
        const [sx,sy]=this.project(x,y);
        if(Math.abs(sx)>bw||Math.abs(sy)>bh)continue;
        const type=villageTerrain(x,y,enemy),n=hash(x,y,16)%8;
        const road=(Math.abs(y-61)<2||Math.abs(x-60)<2)&&(Math.abs(y-61)+Math.abs(x-60)<38);
        const tone=type==='water'?['#25474c','#294e52','#2d5054'][n%3]:type==='rock'?'#77796c':
          road?(n%2?'#746f54':'#777455'):enemy?['#534f45','#585548','#5a584b'][n%3]:['#4a604a','#4d624b','#4b6048'][n%3];
        poly(c,[[sx-isoX-1,sy],[sx,sy-isoY-1],[sx+isoX+1,sy],[sx,sy+isoY+1]],tone);
        if(type==='land'&&n<6){
          c.fillStyle=n%2?'#adb18a2b':'#253a342b';c.fillRect(sx+n*2-7,sy-3,3,1);c.fillRect(sx-n,sy+3,2,2);
        }
        if(type==='water'&&n===1){c.fillStyle='#58909245';c.fillRect(sx-9,sy,14,1);}
      }
    const rows=[],plot=(object,draw,hit)=>{const [x,y]=this.project(object.x,object.y);
      if(Math.abs(x)<=bw&&Math.abs(y)<=bh)rows.push({x,y,draw,hit});};
    const campaign=state.campaign;
    const palette=enemy&&campaign?regionTints[campaign.site]:variants[state.age];
    if(!enemy){
      for(const resource of resourceNodes)plot(resource,(x,y)=>{
        c.save();if(!villageReserve(state,resource))c.globalAlpha=.40;
        resourceProp(c,resource,x,y,time);c.restore();
      },{type:'resource',object:resource,radius:27});
      plot(villageFlag,(x,y)=>flag(c,x,y,false,time),{type:'flag',object:villageFlag,radius:19});
      for(const b of state.buildings)plot(b,(x,y)=>{
        if(selected.building===b.id)oval(c,x,y,25,9,'#d8bc7e99');
        house(c,x,y,b.kind,palette,1,time,!b.work);
        const max=villageBuildingMax(b,state.age);
        if(b.work||b.hp<max)life(c,x,y-(b.kind==='tower'?64:48),
          b.work?villageBuildings[b.kind].seconds-b.work:b.hp,b.work?villageBuildings[b.kind].seconds:max,38);
      },{type:'building',object:b,radius:21});
    }else if(campaign){
      const site=villageCampaigns[campaign.site];
      for(let y=39;y<=82;y++)if(y<59||y>63)plot({x:64,y},(x,sy)=>house(c,x,sy,'wall',palette,1,time));
      for(const [id,point] of Object.entries(siegeStructures)){
        const tower=id.startsWith('tower'),hp=tower?campaign.towers[Number(id.at(-1))]:campaign[id];
        plot(point,(x,y)=>{
          house(c,x,y,tower?'tower':id,palette,1,time,hp>0);
          if(hp)life(c,x,y-(tower?66:53),hp,tower?site.tower:site[id],45);
        },{type:'siege',object:{id,...point},radius:25});
      }
    }
    const allies=state.units.filter(u=>enemy?u.order==='expedition':u.order!=='expedition');
    const opponents=enemy?campaign?.guards??[]:[...(state.raid?.units??[]),...(state.wilds??[])];
    const visible=new Set([...allies,...opponents].map(unit=>unit.id));
    for(const id of this.motion.keys())if(!visible.has(id))this.motion.delete(id);
    for(const [units,hostile] of [[allies,false],[opponents,true]])for(const unit of units){
      const old=this.motion.get(unit.id)??{x:unit.x,y:unit.y},moving=Math.hypot(unit.x-old.x,unit.y-old.y)>.17;
      const lerp=reduced?1:.16,draw={x:old.x+(unit.x-old.x)*lerp,y:old.y+(unit.y-old.y)*lerp};
      this.motion.set(unit.id,draw);
      plot(draw,(x,y)=>{
        person(c,x,y,unit,hostile,selected.units.has(unit.id),time,moving);
        const trained=unit.kind!=='villager'&&villageUnits[unit.kind].building!=='enemy';
        const max=villageUnitStats(unit,unit.age??(hostile?campaign?villageCampaigns[campaign.site].age:0:state.age)).hp;
        if(trained||hostile||selected.units.has(unit.id)||unit.hp<max)life(c,x,y-30,unit.hp,max,21);
        if(trained||unit.monsterLevel){
          c.save();c.font='bold 9px sans-serif';c.textAlign='center';c.lineWidth=2.5;
          c.strokeStyle='#171622';c.fillStyle=(unit.level??1)>1?'#ffe0a0':'#d8e1f0';
          const label='Lv.'+(unit.monsterLevel??unit.level??1)+(unit.monsterLevel>=45?' 精英':trained&&unit.medal?' ★'.repeat(unit.medal):'');
          c.strokeText(label,x,y-34);c.fillText(label,x,y-34);c.restore();
        }
      },{type:hostile?'enemy':'unit',object:unit,radius:12});
    }
    for(const avatar of state.avatars??[])plot(avatar,(x,y)=>{
      oval(c,x,y+2,17,6,avatar.enemy?'#cf6260aa':'#e3c77ebb');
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
    rows.sort((a,b)=>a.y-b.y);
    for(const row of rows)row.draw(row.x,row.y);
    if(this.effectSecond!==state.time){this.effectSecond=state.time;this.effectAt=time;}
    const contacts=(state.impacts??[]).filter(entry=>entry.fort===enemy);
    if(contacts.length)impacts(c,contacts,(x,y)=>this.project(x,y),time-this.effectAt,reduced);
    this.hits=rows.filter(r=>r.hit);
    if(preview?.point){const [x,y]=this.project(preview.point.x,preview.point.y);fieldBluePrint(c,x,y,preview.kind,preview.allowed);}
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
    c.strokeStyle='#fff2ca';c.strokeRect((this.camera.x-8)*w,(this.camera.y-8)*h,16*w,16*h);
  }
  hit(x,y){
    const X=(x-this.width/2)/this.zoom,Y=(y-this.height*.48)/this.zoom;
    return this.hits.findLast(r=>Math.abs(r.x-X)<r.hit.radius&&Y-r.y<8&&Y-r.y>-(r.hit.type==='building'?58:r.hit.type==='resource'?39:25))?.hit;
  }
}
