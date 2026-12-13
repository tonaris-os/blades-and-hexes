import { createCombat,positionAt } from './map-combat.js';
import { CombatTelemetry } from './map-combat-telemetry.js';
import { createLayout } from './map-layout.js';
import { getRegion } from './map-world.js';
import { armorClasses,armorTemplate,EquipmentGenerator,gearTemplate,handLocked } from './map-equipment-system.js';
import { getHeroRole,heroRoles } from './map-hero-roles.js';
import { heroProfile,heroXpAt,heroStatKeys,attributePointCost,startingAttributes,pointsPerLevel,statLayoutVersion,xpCurveVersion } from './map-hero-progression.js';
import { skillsFor } from './map-hero-skills.js';
import { coreBossType } from './map-bosses.js';
import { MonsterTier } from './map-monster-tiers.js';
import { worldBossMapId } from './map-world-regions.js';
import { monsterAttributes } from './map-monsters.js';
import { monsterBossAttributes } from './map-monster-stats.js';
import { findPath } from './map-path.js';
import { AutoPotionManager,combatAutoSlots } from './map-auto-combat.js';
import { lootItems } from './map-loot-catalog.js';

export const sandboxLevels=[1,20,35,50];
export const sandboxFits={
  epic:{rarity:'epic',enchant:6,name:'全套 +6 史詩'},
  legendary:{rarity:'legendary',enchant:10,name:'全套 +10 傳說'},
  mythic:{rarity:'mythic',enchant:15,name:'全套 +15 神話畢業'},
};
export const testScenarios={dummy:'標準木樁（0 防禦）',armored:'重甲首領木樁（高雙防）',
  pack:'10 隻群聚小怪',dragon:'世界首領・奧西里斯'};
const buildBooks={
  jester:['wind_forest','iga','shinkage','abbey'],
  greatsword:['tyr','germanic','fenrir','mjolnir'],samurai:['shinkage','iga','wind_forest','giant'],
  knight:['oath','testudo','titan','abbey'],berserker:['tyr','giant','fenrir','valhalla'],
  ninja:['iga','wind_forest','shinkage','tengu'],archer:['robin','elf','shinkage','wind_forest'],
  taoist:['sanqing','xiangxi','taishang','paracelsus'],hexer:['sanqing','lanna','ajan','taishang'],
  alchemist:['hermes','emerald','lanna','orrery'],mage:['solomon','hermes','emerald','orrery'],
  priest:['sanqing','amulet','abbey','paracelsus'],
};
// Reproducible solo test builds retain one attack, a role-defining mechanic and available recovery.
const skillChoices={
  jester:['atk-1','atk-2','atk-3','atk-4','atk-5','atk-6','sup-2'],
  greatsword:['atk-1','atk-2','atk-4','atk-5','atk-6','atk-7','sup-2'],samurai:['atk-1','atk-2','atk-4','atk-5','atk-6','sup-2','sup-5'],knight:['atk-1','sup-1','atk-5','atk-3','atk-6','atk-7','sup-5'],
  berserker:['atk-1','atk-3','atk-4','atk-5','atk-6','atk-7','sup-2'],ninja:['atk-1','atk-2','atk-3','atk-4','atk-5','atk-7','sup-4'],archer:['atk-1','atk-2','atk-3','atk-4','atk-5','atk-6','atk-7'],
  taoist:[0,2,3,4,5,7,9],hexer:[0,1,2,3,6,7,9],alchemist:['atk-1','atk-2','atk-3','atk-4','atk-5','atk-7','sup-6'],
  mage:['atk-1','atk-2','atk-3','atk-6','atk-7','sup-1','sup-3'],priest:['atk-1','atk-2','atk-3','atk-4','atk-6','atk-7','sup-5'],
};
const buildPriority={
  jester:['dex','agi','int','vit'],
  greatsword:['str','vit','agi','dex'],samurai:['agi','dex','str','vit'],knight:['vit','str','spi','dex'],
  berserker:['str','vit','dex','agi'],archer:['dex','agi','vit','int'],ninja:['agi','dex','str','int','vit'],
  taoist:['spi','int','dex','vit'],hexer:['spi','int','vit','dex'],mage:['int','dex','vit','spi'],
  priest:['spi','vit','int','dex'],alchemist:['dex','int','vit','spi'],
};
export const benchmarkBaseline=Object.freeze({level:40,rarity:'epic',enchant:8,tomeRank:3,seed:28741,
  stepMs:25,target:'深海骸骨冥王・奧西里斯',targetLevel:48,targetHp:145000,hpThreshold:60,mpThreshold:25,potionsEach:12});

export function balanceRandom(seed){
  let state=seed>>>0;
  return ()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
}
export function buildLoadout(role){
  const catalog=skillsFor(role);
  return skillChoices[role.id].map(index=>catalog.find(skill=>skill.id===role.id+'-'+
    (typeof index==='number'?'cast-'+(index+1):index)));
}
function allocate(role,level){
  const priority=buildPriority[role.id];
  const base=startingAttributes(role),attrs={...base};
  let remaining=(level-1)*pointsPerLevel;
  const weights=[5,3.6,2.6,2,1.7];
  while(remaining){
    const ordered=priority.map((id,index)=>({id,score:weights[index]/(1+(attrs[id]-base[id])*.024),cost:attributePointCost(attrs[id])}))
      .filter(entry=>entry.cost>0&&entry.cost<=remaining).sort((a,b)=>b.score/b.cost-a.score/a.cost);
    const next=ordered[0];if(!next)break;
    attrs[next.id]++;remaining-=next.cost;
  }
  return heroStatKeys.map(id=>attrs[id]-base[id]);
}

export function makeSandboxBuild(role,level,{rarity,enchant,tomeRank=3,seed=benchmarkBaseline.seed}){
  const random=balanceRandom(seed+role.row*127);
  const progression={statVersion:statLayoutVersion,xpCurveVersion,xp:heroXpAt(level),spent:allocate(role,level)};
  const tomeIds=buildBooks[role.id];
  const library={equippedTomeSlots:[...tomeIds],unlockedTomes:Object.fromEntries(tomeIds.map(id=>[id,tomeRank]))};
  const item=id=>id?{...EquipmentGenerator.generate(id,level,rarity,{random,role:role.id}),enchant}:null;
  const weapon=item('gear_weapon_'+role.id), armor=armorClasses[role.id];
  const equipment={weapon,head:item(armorTemplate(armor,'head').id),body:item(armorTemplate(armor,'body').id),
    feet:item(armorTemplate(armor,'feet').id),neck:item('gear_reef_pendant'),ring1:item('gear_tide_ring'),ring2:item('gear_tide_ring')};
  const offhand=role.id==='knight'?'gear_tide_buckler':'gear_offhand_'+role.id;
  if(!handLocked(equipment)&&gearTemplate(offhand))equipment.offhand=item(offhand);
  const profile=heroProfile(role,progression,{},undefined,library,equipment,35);
  return {role,level,progression,library,equipment,profile,loadout:buildLoadout(role)};
}

export function parseSandboxHash(hash){
  const match=/^#balance-sandbox(?:\/([a-z]+)\/(1|20|35|50)\/(epic|legendary|mythic)(\/world)?)?$/.exec(hash);
  if(!match)return null;
  return {role:getHeroRole(match[1])??getHeroRole('knight'),level:Number(match[2]??20),fit:match[3]??'epic',spawnWorld:Boolean(match[4])};
}

export function balanceArena(){
  const spawn={x:20,y:20}, base=getRegion('core-abyss');
  const region={...base,id:'balance-arena',name:'潮印實驗場',area:'開發者沙盒',width:40,height:40,
    spawn,portals:[],arrivals:[],landmarks:[{...spawn,kind:'core',label:'實驗場中心'}],
    core:{...base.core,boss:null,zone:'COMBAT_ZONE',levels:[1,60]}};
  return {region,layout:createLayout(region)};
}
const potion=(id,quantity)=>({id,quantity,rarity:'common',level:1});

export class BalanceSandboxManager {
  constructor(config){
    this.config=config;
    const {role,level,fit}=config;
    this.build=makeSandboxBuild(role,level,sandboxFits[fit]);
    this.arena=balanceArena();
    this.rules={invincible:false,infiniteMana:false,noCooldown:false};
    this.showTelemetry=false;
    const {progression,library,equipment,loadout}=this.build;
    const slots=Object.fromEntries(Object.entries(equipment).map(([id,item])=>[id,item.uid]));
    const items=Object.values(equipment);
    const memory=new Map([
      ['xuanchao-active-hero-v1',role.id],
      ['xuanchao-role-progress-v1-'+role.id,JSON.stringify(progression)],
      ['xuanchao-adventure-loot-v1',JSON.stringify({...library,wallet:0,automatic:false,
        bag:[...items,potion('red_potion',12),potion('blue_potion',12)],equipped:{[role.id]:slots},
        training:{[role.id]:Object.fromEntries(skillsFor(role).map(skill=>[skill.id,{rank:1}]))}})],
      ['xuanchao-skill-loadout-v1-'+role.id,JSON.stringify({active:'hunt',bars:{hunt:loadout.map(skill=>skill.id)}})],
      ['xuanchao-hunting-v1',JSON.stringify({range:'small',skills:loadout.map(skill=>skill.id),potions:{hp:60,mp:25}})],
    ]);
    this.storage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,String(value))};
  }

  options(now){
    this.telemetry=new CombatTelemetry(now);
    return {rules:this.rules,telemetry:this.telemetry};
  }

  spawn(kind,point,heading,combat,time){
    const angle=heading*Math.PI/32;
    const x=Math.cos(angle)-Math.sin(angle)*2,y=Math.cos(angle)+Math.sin(angle)*2;
    const length=Math.hypot(x,y)||1;
    const direction={x:x/length,y:y/length};
    const specs=makeTestTargets(kind,this.arena.layout,point,direction,this.config.level);
    if(!specs.length)return 0;
    this.telemetry.reset(time);
    combat.replaceTestTargets(specs,point,time);
    const selected=combat.nearest(point,14);
    if(selected)combat.select(selected);
    return specs.length;
  }
}

export function makeTestTargets(kind,layout,point,direction,level,{benchmark=false}={}){
  if(!Object.hasOwn(testScenarios,kind))return [];
  const pack=kind==='pack',dragon=kind==='dragon',armored=kind==='armored';
  const lead=pack?3.5:dragon?4.6:2.1;
  const forward={x:point.x+direction.x*lead,y:point.y+direction.y*lead};
  const sites=[];
  for(let y=-5;y<=5;y++)for(let x=-5;x<=5;x++){
    const candidate={x:Math.round(forward.x)+x,y:Math.round(forward.y)+y};
    const gap=Math.hypot(candidate.x-point.x,candidate.y-point.y);
    if(gap<1.05||gap>10||layout.getCell(candidate.x,candidate.y).blocked||
      (candidate.x-point.x)*direction.x+(candidate.y-point.y)*direction.y<.65)continue;
    sites.push(candidate);
  }
  sites.sort((a,b)=>Math.hypot(a.x-forward.x,a.y-forward.y)-Math.hypot(b.x-forward.x,b.y-forward.y));
  const reachable=sites.filter(site=>findPath(layout,point,site,()=>true,320));
  const dragonType=coreBossType(worldBossMapId,MonsterTier.WORLD_BOSS);
  return reachable.slice(0,pack?10:1).map((at,index)=>{
    const family=dragon?'drake':pack?'beast':'sentinel';
    const difficulty=dragon?'world':armored?'small':'normal';
    const actualLevel=dragon?(benchmark?benchmarkBaseline.targetLevel:dragonType.level):level;
    const attrs=dragon?monsterBossAttributes(dragonType,actualLevel,difficulty):monsterAttributes(family,actualLevel,difficulty);
    if(!pack&&!dragon){
      attrs.hp=100000000;
      attrs.armor=armored?220:0;
      attrs.magicArmor=armored?190:0;
      attrs.evasion=0;attrs.statusSpirit=0;attrs.debuffReduction=0;
    }
    if(dragon){
      if(benchmark)attrs.hp=benchmarkBaseline.targetHp;
    }
    return {...at,id:'balance-'+kind+'-'+index,rank:dragon||armored?'boss':'normal',level:actualLevel,attrs,family,
      trainingDummy:!pack&&!dragon,group:pack?'training-pack':null,
      name:dragon?dragonType.name:pack?'群聚小怪 '+(index+1):armored?'重甲首領木樁':'標準木樁',
      bossTier:dragon?'world':armored?'small':undefined,bodyTier:difficulty,
      type:dragon?{...dragonType,family}:undefined,element:dragon?'亡靈':pack?'土':'木',
      color:dragon?dragonType.color:'#e3b78c',aggro:pack};
  });
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const around=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];

function duel(role,durationMs){
  const build=makeSandboxBuild(role,benchmarkBaseline.level,benchmarkBaseline);
  const {region,layout}=balanceArena(), origin=region.spawn;
  const telemetry=new CombatTelemetry(0);
  const targets=makeTestTargets('dragon',layout,origin,{x:1,y:0},build.level,{benchmark:true});
  const rules={};
  const combat=createCombat(region,layout,0,null,null,role,{profile:()=>build.profile},()=>build.loadout,{
    random:balanceRandom(benchmarkBaseline.seed),sandbox:{targets,rules,telemetry},
  });
  const potions={hp:benchmarkBaseline.potionsEach,mp:benchmarkBaseline.potionsEach};
  const autoPotion=new AutoPotionManager({preferences:{potions:{hp:benchmarkBaseline.hpThreshold,mp:benchmarkBaseline.mpThreshold}},
    use(kind,time){
      if(!potions[kind])return false;
      const item=lootItems[kind==='hp'?'red_potion':'blue_potion'];
      if(!combat.drinkFromBag(kind,item,position,time))return false;
      potions[kind]--;return true;
    }});
  let position={...origin}, step=null,time=0,nextAction=0;
  combat.update(0,position);
  const boss=combat.units.find(unit=>unit.id===targets[0].id);
  function walk(now,target){
    const at=positionAt(target,now);
    const destinations=around.map(([x,y])=>({x:Math.round(at.x)+x,y:Math.round(at.y)+y}))
      .filter(cell=>!layout.getCell(cell.x,cell.y).blocked).sort((a,b)=>gap(position,a)-gap(position,b));
    for(const destination of destinations){
      const path=findPath(layout,position,destination,()=>true,350);
      if(!path?.length)continue;
      const to=path[0], slow=combat.skills.afflictions.value('slow',now), speed=combat.player.profile.moveSpeed;
      step={from:position,to,began:now,ends:now+Math.round(115*gap(position,to)/((1-slow)*speed))};break;
    }
  }
  function advance(){
    time=Math.min(durationMs,time+benchmarkBaseline.stepMs);
    if(step&&time>=step.ends){position=step.to;step=null;}
    const at=atTime();
    combat.update(time,at);
    if(!boss.hp||!combat.player.hp)return true;
    const {player,skills}=combat;
    const afflictions=skills.afflictions, pending=skills.casting?skills.motion?.spec:null;
    if(step&&!step.forced&&!afflictions.can('move',time))step=null;
    const dash=skills.takeMove(time);
    if(dash&&(dash.forced||afflictions.can('move',time))){
      const to={x:Math.round(dash.x),y:Math.round(dash.y)};
      if(gap(to,at)>.2&&!layout.getCell(to.x,to.y).blocked){
        const delay=dash.duration??(['blink','draw','backstep'].includes(dash.mode)?1:Math.max(115,gap(to,at)*50));
        step={from:at,to,began:time,ends:time+delay,forced:dash.forced};
      }
    }
    if(!step&&time>=nextAction){
      nextAction=time+210;
      combat.select(boss);
      const fighting=gap(boss,at)<=12;
      const slots=combatAutoSlots(combat,build.loadout,role,time,boss,fighting);
      const cast=slots.some(slot=>!combat.castSkill(slot,at,time,{permit:()=>true,fighting}).error);
      if(!cast&&time>=(skills.motion?.lock??0)&&time>=player.attackReady&&afflictions.can('melee',time)){
        const approach=combat.attack(at,time,boss);
        if(approach&&afflictions.can('move',time))walk(time,approach);
      }
    }
    autoPotion.tick({hp:player.hp,maxHp:player.maxHp,mp:skills.mp,maxMp:skills.maxMp,now:time,
      skipHp:Boolean(pending?.heal||pending?.renew),skipMp:Boolean(pending?.mana)});
    return time>=durationMs;
  }
  function atTime(){
    if(!step)return position;
    const part=Math.max(0,Math.min(1,(time-step.began)/(step.ends-step.began)));
    return {x:step.from.x+(step.to.x-step.from.x)*part,y:step.from.y+(step.to.y-step.from.y)*part};
  }
  return {
    role,build,combat,boss,telemetry,advance,get time(){return time;},get position(){return atTime();},get moving(){return Boolean(step);},
    result(){
      const stats=telemetry.snapshot(time,combat,durationMs);
      return {role:role.id,name:role.name,outcome:stats.died?'defeat':boss.hp?'timeout':'victory',...stats,
        remainingBossHp:boss.hp,hpPotions:benchmarkBaseline.potionsEach-potions.hp,mpPotions:benchmarkBaseline.potionsEach-potions.mp,
        testedStats:build.profile.baseAttributes,loadout:build.loadout.map(skill=>skill.id),tomes:build.library.equippedTomeSlots.slice()};
    },
  };
}

export class ElevenClassBenchmarkRunner {
  constructor(seconds=60){
    this.seconds=Math.min(300,Math.max(5,Math.round(Number(seconds)||60)));
    this.results=[];this.index=0;this.complete=false;this.totalElapsed=0;
    this.current=duel(heroRoles[0],this.seconds*1000);
  }

  step(){
    if(this.complete)return;
    const previous=this.current.time;
    const finished=this.current.advance();
    this.totalElapsed+=this.current.time-previous;
    if(!finished)return;
    this.results.push(this.current.result());
    this.index++;
    if(this.index===heroRoles.length)this.complete=true;
    else this.current=duel(heroRoles[this.index],this.seconds*1000);
  }

  report(){
    if(!this.complete)return null;
    const meanDps=this.results.reduce((sum,row)=>sum+row.averageDps,0)/this.results.length;
    const rows=this.results.map(row=>({...row,warnings:[
      ...(row.averageDps>meanDps*1.25?['high']:row.averageDps<meanDps*.75?['low']:[]),
      ...(row.mpEmpty?['mana']:[]),
    ]}));
    return {schema:1,baseline:{...benchmarkBaseline,seconds:this.seconds},meanDps,rows};
  }
}

