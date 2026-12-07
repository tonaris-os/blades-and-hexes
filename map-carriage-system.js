import { carriageStationIds,stationId,walkableRoad } from './map-carriage-stations.js';
import { monsterAttributes } from './map-monsters.js';
import { canStep,findPath } from './map-path.js';
import { facingOf } from './map-monster-facing.js';

export const expressDuration=1200;
export const encounterChance=.25;
const durationPerTile=148;
const key=point=>point.x+','+point.y;
const near=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1]];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const identify=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);

function ambushSites(region,layout,point){
  if(layout.isSafeArea(point.x,point.y)||region.portals.some(gate=>distance(gate,point)<3))return [];
  const sites=[];
  for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
    const at={x:point.x+x,y:point.y+y}, gap=Math.hypot(x,y);
    if(gap<2||gap>4.7||layout.getCell(at.x,at.y).blocked||layout.isSafeArea(at.x,at.y)||
      region.portals.some(gate=>distance(gate,at)<1.5))continue;
    if(findPath(layout,point,at,(x,y)=>!layout.isSafeArea(x,y),100))sites.push(at);
  }
  return sites;
}

export function planCarriageRoute(from,to,world,layoutAt){
  const first=carriageStationIds.indexOf(from),last=carriageStationIds.indexOf(to);
  if(first===last||first<0||last<0)return null;
  const legs=[],direction=Math.sign(last-first);
  let entry;
  for(let i=first;;i+=direction){
    const region=world(carriageStationIds[i]), layout=layoutAt(region);
    const start=entry??layout.station?.pad;
    const exit=i===last?null:region.portals.find(portal=>portal.to===carriageStationIds[i+direction]);
    const end=i===last?layout.station?.pad:exit;
    if(!start||!end)return null;
    const path=walkableRoad(region,layout,start,end);
    if(!path)return null;
    legs.push({region,layout,start,path,exit});
    if(i===last)break;
    entry={x:exit.toX,y:exit.toY};
  }
  return legs;
}

function pickEncounter(legs,random){
  const candidates=[];
  for(const [legIndex,leg] of legs.entries()){
    if(leg.region.kind==='settlement')continue;
    for(let i=0;i<leg.path.length;i+=2){
      const point=leg.path[i];
      if(leg.layout.isSafeArea(point.x,point.y)||leg.region.portals.some(gate=>distance(gate,point)<3))continue;
      candidates.push({legIndex,tile:i,point,leg});
    }
  }
  if(!candidates.length)return null;
  const start=Math.floor(random()*candidates.length);
  for(let i=0;i<candidates.length;i++){
    const event=candidates[(start+i)%candidates.length],{region,layout}=event.leg;
    const sites=ambushSites(region,layout,event.point);
    if(sites.length>=5)return {...event,sites};
  }
  return null;
}

export function carriageLanding(layout,point,gates=[],blocked=[],allowed=()=>true){
  const tile={x:Math.round(point.x),y:Math.round(point.y)}, denied=new Set([...gates,...blocked].map(key));
  for(const [dx,dy] of near){
    const p={x:tile.x+dx,y:tile.y+dy};
    if(!denied.has(key(p))&&allowed(p)&&canStep(layout,tile.x,tile.y,p.x,p.y))return p;
  }
  if(!layout.getCell(tile.x,tile.y).blocked&&!denied.has(key(tile))&&allowed(tile))return tile;
  return null;
}

export class CarriageSystem {
  constructor({world,layoutAt,random=Math.random}){
    Object.assign(this,{world,layoutAt,random,current:null});
  }
  get riding(){return this.current?.mode==='ride';}
  get active(){return Boolean(this.current);}
  get onBoard(){return this.riding||this.current?.mode==='express';}
  get escort(){return ['ambush','reward'].includes(this.current?.mode)?this.current:null;}
  get ally(){
    const ride=this.escort;
    return ride?.mode==='ambush'&&ride.cart.hp>0?{position:ride.position,player:ride.cart,escort:true}:null;
  }
  beginExpress(from,to,now){
    if(this.active||!stationId(from)||!stationId(to)||from===to)return null;
    const region=this.world(to),layout=this.layoutAt(region);
    if(!layout.station)return null;
    this.current={mode:'express',region,layout,at:layout.station.approach,begin:now,until:now+expressDuration};
    return this.current;
  }
  start(from,to,now,pets=[]){
    if(this.active)return null;
    const legs=planCarriageRoute(from,to,this.world,this.layoutAt);
    if(!legs)return null;
    const event=this.random()<encounterChance?pickEncounter(legs,this.random):null;
    const id=identify();
    this.current={id,mode:'ride',legs,legIndex:0,offset:0,position:legs[0].start,anchor:legs[0].start,started:now,
      facing:12,odometer:0,event,pets,goal:legs.at(-1).region,cart:null,step:null};
    return this.current;
  }
  cancel(){const ride=this.current;this.current=null;return ride;}
  update(now,heroLevel=1){
    const ride=this.current;
    if(!ride)return null;
    if(ride.mode==='express')return now>=ride.until?{type:'express',ride:this.cancel()}:null;
    if(ride.mode!=='ride')return null;
    const leg=ride.legs[ride.legIndex];
    for(let i=0;i<20;i++){
      if(!ride.step){
        const next=leg.path[ride.offset];
        if(!next){
          if(!leg.exit)return {type:'arrive',ride:this.cancel(),at:leg.layout.station.approach};
          const ahead=ride.legs[++ride.legIndex];
          Object.assign(ride,{offset:0,position:ahead.start,anchor:ahead.start,started:now});
          return {type:'cross',ride,leg:ahead,at:ahead.start};
        }
        const length=distance(ride.anchor,next);
        ride.step={from:ride.anchor,next,length,end:ride.started+durationPerTile*length};
        ride.facing=facingOf(next.x-ride.anchor.x,next.y-ride.anchor.y,ride.facing);
      }
      const {from,next,end,length}=ride.step, fraction=Math.min(1,Math.max(0,(now-ride.started)/(end-ride.started)));
      ride.position={x:from.x+(next.x-from.x)*fraction,y:from.y+(next.y-from.y)*fraction};
      if(fraction<1)return null;
      ride.anchor=next;ride.started=end;ride.odometer+=length;ride.step=null;
      const reached=ride.offset++;
      if(ride.event?.legIndex===ride.legIndex&&ride.event.tile===reached){
        const event=ride.event;
        ride.event=null;ride.mode='ambush';
        return this.makeAmbush(ride,leg,event,heroLevel);
      }
    }
    return null;
  }
  makeAmbush(ride,leg,event,heroLevel){
    const [lo,hi]=leg.region.core.levels;
    const level=Math.min(60,hi,Math.max(lo,heroLevel));
    const maxHp=270+level*13;
    ride.cart={id:'escort-'+ride.id,hp:maxHp,maxHp,profile:{armor:3+level*.25,magicArmor:4+level*.30}};
    const raised=leg.region.id!=='core-bamboo';
    const count=3+Math.floor(this.random()*3), sites=event.sites.slice(), specs=[];
    for(let i=0;i<count;i++){
      const point=sites.splice(Math.min(sites.length-1,Math.floor(this.random()*sites.length)),1)[0];
      const family=raised?(i%3===0?'wisp':'sentinel'):'beast';
      const attrs=monsterAttributes(family,level,'normal');
      specs.push({...point,id:ride.id+'-bandit-'+i,escortBandit:true,escortGroup:ride.id,
        name:raised?'亡靈伏兵':'荒野劫匪',family,level,rank:'normal',attrs,
        type:raised?{sheet:'boss-general',size:.86,melee:'朽刃劈砍'}:{size:.94,melee:'伏路短斬',
          moves:[{base:'pounce',name:'疾步突砍',rangeScale:1,areaScale:1,windupScale:1}]},
        element:raised?'亡靈':'土',color:raised?'#d6abe1':'#f0b370',aggro:false});
    }
    return {type:'ambush',ride,leg,specs};
  }
  resolve({alive,playerAlive,award,now}){
    const ride=this.escort;
    if(!ride)return null;
    if(!playerAlive||!ride.cart.hp)return {type:'failure',ride:this.cancel()};
    if(alive)return null;
    if(award(ride.id)!=='success'){ride.mode='reward';return {type:'pending',ride};}
    ride.mode='ride';ride.started=now;ride.cart=null;
    return {type:'victory',ride};
  }
}

