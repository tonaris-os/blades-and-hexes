import { capitalId,worldMapId } from './map-world-regions.js';

export const sanctuaryRecovery=6;
export const resurrectionSicknessMs=60_000;
export const resurrectionPenalty=.10;
export const sanctuaryPrayerFee=25;
export const exileZoneId=worldMapId(2);
export const outlawSanctuaryId=worldMapId(52);

const sites=Object.freeze({
  [capitalId]:{name:'潮汐港鎮・萬國大教堂',style:'cathedral',dx:13,dy:-20,wardenOffset:[-3,-2]},
  'core-bamboo':{name:'東亞板塊・河童渡口神社',style:'shrine',dx:10,dy:-12},
  'core-crypt':{name:'歐洲板塊・聖殿修道院',style:'abbey',dx:10,dy:-12},
  'core-lava':{name:'美洲板塊・太陽神殿營地',style:'sun-temple',dx:10,dy:-12},
  'core-abyss':{name:'古埃及板塊・阿努比斯聖堂',style:'anubis',dx:10,dy:-12},
  [exileZoneId]:{name:'墮落者荒野祭壇',style:'outcast',dx:11,dy:-11,outlaw:true,arrivalOnly:true},
  [outlawSanctuaryId]:{name:'黑市營地・惡人祭壇',style:'black-altar',dx:12,dy:-11,outlaw:true},
});

export function sanctuarySite(region){
  const site=sites[region?.id];
  if(!site)return null;
  const x=region.spawn.x+site.dx,y=region.spawn.y+site.dy;
  const access=Math.sign(region.spawn.y-y),[wx,wy]=site.wardenOffset??[-2,-1];
  return {...site,x,y,zoneId:region.id,entry:{x,y:y+5*access},
    building:{x:x+2,y:y-2},warden:{x:x+wx,y:y+wy},
    respawnPoint:{zoneId:region.id,x,y:y+1,churchName:site.name}};
}

export function insideSanctuary(site,x,y){
  return Boolean(site&&Math.abs(x-site.x)<=4.5&&Math.abs(y-site.y)<=4.5);
}

export function canonicalRespawnPoint(saved,world){
  const site=sanctuarySite(world(saved?.zoneId));
  return (site&&!site.arrivalOnly ? site : sanctuarySite(world(capitalId))).respawnPoint;
}

export function canonicalOutlawPoint(saved,world){
  const site=sanctuarySite(world(saved?.zoneId));
  return site?.outlaw&&!site.arrivalOnly?site.respawnPoint:null;
}

export function resolveSanctuaryRespawn(saved,alignment,world,outlawPoint){
  const point=canonicalRespawnPoint(saved,world);
  if(alignment<0&&!sanctuarySite(world(point.zoneId)).outlaw)
    return {...(canonicalOutlawPoint(outlawPoint,world)??sanctuarySite(world(exileZoneId)).respawnPoint),exiled:true};
  return {...point,exiled:false};
}

export function resurrectionVitals(profile){
  return {hp:Math.max(1,Math.round(profile.maxHp*.35)),mp:Math.round(profile.maxMp*.25)};
}

export function deathSource(actor){
  if(!actor?.name)return {name:'戰鬥傷害',kind:'unknown'};
  return actor.localRival||actor.kind==='player'?
    {name:actor.name,kind:'player',alignment:actor.alignment??0}:{name:actor.name,kind:actor.kind==='guard'?'guard':'monster'};
}

export function cleanDeathReport(input){
  if(!input||typeof input!=='object')return null;
  const trim=(value,length)=>typeof value==='string'?value.trim().slice(0,length):'';
  const killer=trim(input.killer,90);
  if(!killer)return null;
  const count=value=>Number.isSafeInteger(value)&&value>=0?Math.min(value,1_000_000_000):0;
  const alignment=Number.isInteger(input.alignment)?Math.max(-32768,Math.min(32767,input.alignment)):0;
  return {killer,kind:['monster','guard','player'].includes(input.kind)?input.kind:'unknown',
    killerAlignment:Number.isInteger(input.killerAlignment)?Math.max(-32768,Math.min(32767,input.killerAlignment)):0,
    xpLoss:count(input.xpLoss),alignment,alignmentChange:Number.isInteger(input.alignmentChange)?input.alignmentChange:0,
    drops:Array.isArray(input.drops)?input.drops.slice(0,3).flatMap(item=>{
      const name=trim(item?.name,110);
      return name?[{name,worn:item.worn===true}]:[];
    }):[]};
}
