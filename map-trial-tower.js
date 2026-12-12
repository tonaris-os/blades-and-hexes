import { getRegion } from './map-world.js';
import { createLayout } from './map-layout.js';
import { monsterAttributes } from './map-monster-stats.js';

export const trialFloors=100;
export const trialTimeMs=60_000;
export const trialDate=now=>new Date(now).toISOString().slice(0,10);
export const cleanTrialTower=raw=>({
  highestFloor:Number.isInteger(raw?.highestFloor)?Math.max(0,Math.min(trialFloors,raw.highestFloor)):0,
  sweptDate:typeof raw?.sweptDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw.sweptDate)?raw.sweptDate:'',
});
export function trialReward(floor){
  const items={enchant_dust:2+Math.floor(floor/5),research_hourglass:1};
  if(floor%10===0)items[floor%20===0?'enchant_ancient_ward':'tome_page_swift_art']=1;
  return {gold:50+floor*12,items};
}
export function trialSweepReward(floor){
  let gold=0,dust=0;
  for(let n=1;n<=floor;n++){const reward=trialReward(n);gold+=reward.gold;dust+=reward.items.enchant_dust;}
  return {gold,items:{enchant_dust:dust}};
}
export function trialArena(floor){
  const base=getRegion('core-abyss'),spawn={x:20,y:20};
  const level=Math.min(60,Math.max(1,Math.ceil(floor*.65)));
  const region={...base,id:'trial-tower',trial:true,name:'古文明無盡試煉塔 · 第 '+floor+' 層',area:'單人試煉',
    width:40,height:40,spawn,portals:[],arrivals:[],landmarks:[{...spawn,kind:'core',label:'試煉場中心'}],
    core:{...base.core,boss:null,zone:'COMBAT_ZONE',levels:[level,level]}};
  const layout=createLayout(region),boss=floor%10===0,elite=floor%5===0;
  const mechanism=boss?['shield','renew','chant'][(floor/10-1)%3]:null;
  const count=(boss?2:3)+Math.floor((floor-1)/40);
  const offsets=[[2,0],[0,-3],[-3,1],[2,3],[-3,-2]];
  const used=new Set(),targets=offsets.slice(0,count).map(([dx,dy],index)=>{
    const at={x:region.spawn.x+dx,y:region.spawn.y+dy};
    const free=(x,y)=>!layout.getCell(x,y).blocked&&!used.has(x+','+y)&&Math.hypot(x-region.spawn.x,y-region.spawn.y)>=2;
    for(let radius=0;radius<7&&!free(at.x,at.y);radius++){
      const point=offsets.map(([x,y])=>({x:region.spawn.x+Math.sign(x)*(Math.abs(x)+radius),y:region.spawn.y+Math.sign(y)*(Math.abs(y)+radius)}))
        .find(p=>free(p.x,p.y));
      if(point)Object.assign(at,point);
    }
    used.add(at.x+','+at.y);
    const guardian=boss&&index===0,champion=elite&&index===(boss?1:0);
    const sentinel=guardian||champion,tier=guardian?'MAP_BOSS':champion?'ELITE':'NORMAL';
    const family=sentinel?'sentinel':index%2?'wisp':'beast';
    const attrs=monsterAttributes(family,level,tier,{fieldTuning:false});
    attrs.hp=Math.round(attrs.hp*(1+(floor-1)*.012));
    const trialMechanic=guardian?mechanism:null;
    return {...at,id:'trial-'+floor+'-'+index,tier,rank:guardian?'boss':champion?'elite':'normal',level,attrs,family,aggro:true,
      name:guardian?({shield:'盾誓古王',renew:'永生祭司',chant:'虛空詠者'}[mechanism]):champion?'試煉精英':'試煉守衛',
      element:family==='wisp'?'靈':'物理',color:sentinel?'#dfb474':'#b792e6',trialMechanic,
      type:trialMechanic==='chant'?{moves:[{base:'dirge',name:'虛空詠唱',bar:'spell'}]}:undefined};
  });
  return {region,layout,targets,mechanism};
}
export function trialOutcome(player,units,now,deadline){
  if(!player?.hp)return 'defeated';
  if(now>=deadline)return 'timeout';
  return units.some(unit=>unit.hp)?null:'clear';
}
