import { sharedCarriageBlock,walkableRoad } from './map-carriage-stations.js';
import { routeThroughPortals } from './map-zone-manager.js';
import { monsterAttributes } from './map-monsters.js';
import { canStep,findPath } from './map-path.js';
import { facingOf } from './map-monster-facing.js';
import { departureAt,transportModes,travelDeck,vehicleRoutes } from './map-transport-routes.js';

export const encounterChance=transportModes.carriage.chance;

export function vehicleMotion(ride,now){
  if(!ride?.deck||!now)return {bob:0,wake:0,travel:0};
  const air=ride.kind==='airship',moving=ride.mode==='ride';
  const phase=(now-ride.motionOrigin)/(air?675:525);
  const amplitude=moving?(air?2.1:3.1):1.1;
  return {bob:amplitude*(Math.sin(phase)*.8+Math.sin(phase*.61+.7)*.2),
    wake:moving&&!air?1:0,travel:ride.progress*ride.duration};
}
const durationPerTile=92;
const layoverDuration=3000;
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
  if(from===to||!sharedCarriageBlock(from,to))return null;
  const route=routeThroughPortals(from,to,world,gate=>gate.mode!=='landbridge');
  if(!route)return null;
  const legs=[];
  let entry;
  for(const {from:id,gate:exit} of [...route,{from:to,gate:null}]){
    const region=world(id), layout=layoutAt(region);
    const start=entry??layout.station?.pad;
    const end=exit??layout.station?.pad;
    if(!start||!end)return null;
    const path=walkableRoad(region,layout,start,end);
    if(!path)return null;
    legs.push({region,layout,start,path,exit});
    if(exit)entry={x:exit.toX,y:exit.toY};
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
  get onBoard(){return ['ride','waiting','layover'].includes(this.current?.mode);}
  get escort(){return ['ambush','reward'].includes(this.current?.mode)?this.current:null;}
  get ally(){
    const ride=this.escort;
    return ride?.mode==='ambush'&&ride.cart.hp>0?{position:ride.position,player:ride.cart,escort:true}:null;
  }
  start(from,to,now,pets=[]){
    if(this.active)return null;
    const legs=planCarriageRoute(from,to,this.world,this.layoutAt);
    if(!legs)return null;
    const event=this.random()<encounterChance?pickEncounter(legs,this.random):null;
    const id=identify();
    this.current={id,kind:'carriage',mode:'ride',legs,legIndex:0,offset:0,position:legs[0].start,anchor:legs[0].start,started:now,
      facing:12,odometer:0,event,pets,goal:legs.at(-1).region,cart:null,step:null,progress:0};
    return this.current;
  }
  startVehicle(from,to,kind,booking,now,epoch,pets=[]){
    const route=vehicleRoutes(from,kind).find(item=>item.to===to);
    if(this.active||!route)return null;
    const deck=travelDeck(kind),config=transportModes[kind];
    const wait=kind==='ship'&&booking==='scheduled'?departureAt(epoch)-epoch:750;
    const hasEvent=this.random()<config.chance;
    this.current={id:identify(),kind,route,mode:'waiting',pets,goal:this.world(to),deck,origin:this.world(from),
      progress:0,elapsed:0,motionOrigin:now,started:now+wait,anchor:deck.spawn,position:deck.spawn,facing:12,
      duration:route.stop?config.duration:Math.round(config.duration*(kind==='smuggler'?1:.58)),
      encounterAt:hasEvent?(this.random()<.5?.33:.69):1.1,stopped:false,cart:null};
    return this.current;
  }
  requestLanding(){
    const ride=this.current;
    if(!ride||ride.kind==='carriage'||!this.onBoard)return false;
    ride.leaveAtStop=!ride.leaveAtStop;
    return true;
  }
  cancel(){const ride=this.current;this.current=null;return ride;}
  update(now,heroLevel=1){
    const ride=this.current;
    if(!ride)return null;
    if(ride.kind!=='carriage')return this.updateVehicle(ride,now,heroLevel);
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
      ride.progress=(ride.legIndex+(ride.offset+fraction)/Math.max(1,leg.path.length))/ride.legs.length;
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
  updateVehicle(ride,now,level){
    if(ride.mode==='waiting'){
      if(now<ride.started)return null;
      ride.mode='ride';ride.started=now;return {type:'depart',ride};
    }
    if(ride.mode==='layover'){
      if(ride.leaveAtStop)return {type:'dock',ride:this.cancel(),region:this.world(ride.route.stop)};
      if(now<ride.started)return null;
      ride.mode='ride';ride.started=now;
    }
    if(ride.mode!=='ride')return null;
    const progress=Math.min(1,(ride.elapsed+Math.max(0,now-ride.started))/ride.duration);
    const checkpoint=!ride.stopped&&ride.route.stop?.length?0.5:2;
    if(progress>=ride.encounterAt&&ride.encounterAt<checkpoint){
      ride.progress=ride.encounterAt;ride.elapsed=ride.progress*ride.duration;
      ride.encounterAt=2;ride.mode='ambush';
      return this.makeVehicleAmbush(ride,level);
    }
    if(progress>=checkpoint){
      ride.progress=checkpoint;ride.elapsed=ride.progress*ride.duration;
      ride.stopped=true;ride.mode='layover';ride.started=now+layoverDuration;
      return {type:'layover',ride,region:this.world(ride.route.stop)};
    }
    ride.progress=progress;
    if(progress===1)return {type:'dock',ride:this.cancel(),region:ride.goal};
    return null;
  }
  makeVehicleAmbush(ride,level){
    const sky=ride.kind==='airship',undead=!sky&&ride.route.endsAtCrypt;
    const roster=sky?[['石像鬼翼衛','sentinel','岩','spike'],['天狗突襲者','sentinel','風','pounce'],['羽蛇飛龍','drake','火','dragonClaw']]:
      [[undead?'幽靈海盜':'深海登船獸',undead?'sentinel':'crawler',undead?'亡靈':'潮','pounce'],['深海精英・幕浪使','wisp','潮','pool']];
    level=Math.min(70,Math.max(1,level));
    ride.cart=this.escortVehicle(ride,level);
    const start=Math.floor(this.random()*roster.length);
    const origins=[[-3,-1],[3,1],[2,-2]];
    const specs=Array.from({length:sky?3:2},(_,index)=>{
      const [name,family,element,move]=roster[(start+index)%roster.length];
      const [dx,dy]=origins[index];
      return {x:ride.anchor.x+dx,y:ride.anchor.y+dy,id:ride.id+'-raider-'+index,name,family,element,level,
        rank:'elite',attrs:monsterAttributes(family,level,'elite'),escortBandit:true,escortGroup:ride.id,
        type:{moves:[{base:move,name:name+'・突襲',bar:'physical'}]},color:sky?'#f3d592':'#99e4ef',aggro:false};
    });
    return {type:'ambush',ride,specs};
  }
  escortVehicle(ride,level){
    const maxHp=270+level*13;
    return {id:'escort-'+ride.id,hp:maxHp,maxHp,profile:{armor:3+level*.25,magicArmor:4+level*.30}};
  }
  makeAmbush(ride,leg,event,heroLevel){
    const [lo,hi]=leg.region.core.levels;
    const level=Math.min(hi,Math.max(lo,heroLevel));
    ride.cart=this.escortVehicle(ride,level);
    const raised=['europe','abyss'].includes(leg.region.legacyBlock??leg.region.block);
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
    if(ride.kind==='carriage')ride.escorted=true;
    else if(award(ride.id,ride.kind)!=='success'){ride.mode='reward';return {type:'pending',ride};}
    ride.escorted=true;
    ride.mode='ride';ride.started=now;ride.cart=null;
    return {type:'victory',ride};
  }
}

