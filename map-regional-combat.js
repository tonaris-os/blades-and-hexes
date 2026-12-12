import { anomalyFor,blessingMs,canOpenRift,regionalBlessings,regionalDay,regionalDistance,regionalMonster,
  regionalPoint,riftOpenMs } from './map-region-events.js';

export function createRegionalCombat(region,layout,session,{now,wall,random,loot,emit,safe,clear,spawn,damage}){
  const sites=session?layout.regionalSites??[]:[];
  const hazards=[],pylons=new Map();
  let next=now+12_000,day=null,anomaly=null,serial=0;
  const gateAt=point=>region.portals.some(portal=>regionalDistance(portal,point)<.6);
  const ready=(prop,time)=>(pylons.get(prop.id)??0)<=time;
  const visibleSites=time=>sites.filter(prop=>!prop.wonder&&
    (prop.kind==='pylon'?ready(prop,time):!loot?.regionalClaimed?.(prop.id)));
  const blessing=time=>session?.blessing?.until>time?session.blessing:null;
  function current(){
    if(!session)return null;
    const stamp=wall(),today=regionalDay(stamp);
    if(day!==today){day=today;anomaly=anomalyFor(region,stamp);}
    return anomaly;
  }
  function rift(time){
    const gate=session?.rifts.get(region.id);
    if(gate?.until>time)return gate;
    if(gate)session.rifts.delete(region.id);
    return null;
  }
  function onKill(mob,point,time){
    if(!current()||rift(time)||safe(point)||!canOpenRift(mob,random))return;
    const tile={x:Math.round(point.x),y:Math.round(point.y)};
    const at=!layout.getCell(tile.x,tile.y).blocked&&!safe(tile)&&!gateAt(tile)?tile:
      regionalPoint(region,layout,point,1,3,random);
    if(!at)return;
    session.rifts.set(region.id,{...at,kind:'rift',id:'rift-'+region.id,name:'黃金秘境裂隙',until:time+riftOpenMs});
    emit('rift','黃金秘境裂隙已開啟 · 60 秒內進入');
  }
  function discharge(prop,time,credited){
    if(!sites.includes(prop)||prop.kind!=='pylon'||!ready(prop,time))return false;
    pylons.set(prop.id,time+28_000);
    const burst={...prop,radius:3.5,kind:'pylon',impact:time,until:time+800,applied:true};
    hazards.push(burst);damage(burst,time,credited);
    return true;
  }
  function strike(time,covers,credited=true){
    for(const prop of sites)if(prop.kind==='pylon'&&ready(prop,time)&&covers(prop))discharge(prop,time,credited);
  }
  function update(hero,time){
    if(!session)return;
    const modifier=current();
    if(time>=next){
      next=time+(modifier?.id==='magma'?9500:12_000);
      if(!safe(hero)&&['storm','magma'].includes(modifier?.id)){
        const near=regionalPoint(region,layout,hero,0,4,random);
        if(near)hazards.push({...near,radius:modifier.id==='storm'?2.05:1.8,kind:modifier.id,
          impact:time+1150,until:time+1930,applied:false});
      }
    }
    for(let i=hazards.length-1;i>=0;i--){
      const hazard=hazards[i];
      if(!hazard.applied&&time>=hazard.impact){hazard.applied=true;damage(hazard,time,false);}
      if(time>=hazard.until)hazards.splice(i,1);
    }
    const boon=blessing(time);
    if(boon?.id==='thunder'&&time>=boon.pulseAt){
      boon.pulseAt=time+3000;
      if(!safe(hero)){
        const pulse={...hero,radius:4.4,kind:'ward',impact:time,until:time+580,applied:true};
        if(damage(pulse,time,true))hazards.push(pulse);
      }
    }
  }
  function interact(prop,hero,time,hitPylon){
    if(!sites.includes(prop)||safe(hero)||regionalDistance(hero,prop)>2.05||!clear(hero,prop))return {status:'range'};
    if(prop.kind==='pylon')return {status:ready(prop,time)?hitPylon(prop):'cooldown'};
    if(prop.kind!=='chest'&&prop.kind!=='shrine')return {status:'blocked'};
    if(loot?.regionalClaimed?.(prop.id))return {status:'claimed'};
    const spot=prop.kind==='chest'&&random()<.40?regionalPoint(region,layout,prop,1,2,random):null;
    const [min,max]=region.core.levels,level=Math.round((min+max)/2);
    const result=loot?.claimRegionalProp?.(prop.id,region.id,{x:prop.x,y:prop.y},level,prop.kind==='chest'&&!spot)??{status:'blocked'};
    if(result.status!=='success')return result;
    if(spot){
      spawn(regionalMonster(spot,level,'guardian','seal-guardian-'+(++serial)),time);
      emit('guardian','封印解開 · 守護靈精英現身');
    }else if(prop.kind==='shrine'){
      const boon=regionalBlessings[Math.min(regionalBlessings.length-1,Math.floor(random()*regionalBlessings.length))];
      session.blessing={...boon,until:time+blessingMs,pulseAt:time+3000};
      emit('shrine',boon.name+' · '+boon.description+' · 180 秒');
    }else emit('chest','石棺開啟 · 潮紋幣與強化粉末灑落');
    return result;
  }
  return {current,blessing,visibleSites,hazards,rift,onKill,strike,discharge,interact,update,
    consumeRift(time){if(rift(time))session.rifts.delete(region.id);}};
}
