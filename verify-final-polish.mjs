import assert from 'node:assert/strict';
import {SaveManager} from './map-save.js';
import {createLootStore,lootStackKey,rollLoot} from './map-loot.js';
import {createHeroProgression,classicHeroXpAt} from './map-hero-progression.js';
import {getHeroRole,heroRoles} from './map-hero-roles.js';
import {researchEffects,researchQuote} from './map-research.js';
import {PlayerTradeSystem} from './map-player-trade.js';
import {createCombat} from './map-combat.js';
import {createBossRegistry} from './map-bosses.js';
import {getRegion,regions} from './map-world.js';
import {worldBossMapId,worldMapId} from './map-world-regions.js';
import {createLayout} from './map-layout.js';
import {findPath} from './map-path.js';
import {MonsterTier} from './map-monster-tiers.js';
import {VFXManager} from './map-vfx-manager.js';
import {combatAutoSlots} from './map-auto-combat.js';
import {createSkillLoadouts} from './map-skill-loadout.js';
import {cleanAudioSettings} from './map-audio-settings.js';
import {audioScoreFor,beatScore,musicLowpassHz} from './map-audio-score.js';
import {playEffect} from './map-audio-sfx.js';
import {advanceIdleRenderCredit,effectiveRenderFps,renderFrameDue,renderSettingsKey,mountRenderSettings} from './map-render-settings.js';
import {RenderBudget} from './map-render-viewport.js';
import {setLowPowerEffects,useAdditiveBlend} from './map-vfx-drawing.js';

for(const hz of [60,120]){
  for(const fps of [15,30,60]){
    let paints=0,last=-Infinity;
    for(let index=0;index<hz;index++){
      const time=index*1000/hz;
      if(renderFrameDue(time,last,fps)){paints++;last=time;}
    }
    assert.equal(paints,fps, hz+' Hz at '+fps+' FPS');
  }
}
{
  let paints=0,last=-Infinity,credit=0;
  for(let time=0;time<4000;time+=16){
    if(renderFrameDue(time,last,15,credit)){
      paints++;credit=advanceIdleRenderCredit(time-last,credit);last=time;
    }
  }
  assert.equal(paints,60);
  assert.equal(advanceIdleRenderCredit(45_000,1),0);
}
assert.equal(effectiveRenderFps(30,true,44_999,false),30);
assert.equal(effectiveRenderFps(60,true,45_000,false),15);
assert.equal(effectiveRenderFps(60,false,90_000,false),60);
assert.equal(effectiveRenderFps(60,true,0,false),60);
assert.equal(effectiveRenderFps(60,true,0,true),15);
const thermalBudget=new RenderBudget();
for(const fps of [30,15])for(let i=0;i<30;i++)thermalBudget.observe(4,(1000/fps)*fps/60);
assert.equal(thermalBudget.quality,2);
const blend={globalCompositeOperation:'source-over'};
setLowPowerEffects(blend,true);useAdditiveBlend(blend);
assert.equal(blend.globalCompositeOperation,'source-over');
setLowPowerEffects(blend,false);useAdditiveBlend(blend);
assert.equal(blend.globalCompositeOperation,'lighter');
{
  const memory=new Map(),storage={getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)};
  const fps=new EventTarget(),low=new EventTarget();
  let refreshes=0;
  const mobile=mountRenderSettings(fps,low,storage,{coarse:true,onChange(){refreshes++;}});
  assert.equal(mobile.fpsCap,30);
  assert.equal(mobile.lowPowerRender,true);
  fps.value='60';fps.dispatchEvent(new Event('change'));
  low.checked=false;low.dispatchEvent(new Event('change'));
  assert.equal(refreshes,2);
  assert.deepEqual(JSON.parse(memory.get(renderSettingsKey)),{fpsCap:60,lowPowerRender:false});
  const loaded=mountRenderSettings(new EventTarget(),new EventTarget(),storage,{coarse:true,onChange(){}});
  assert.equal(loaded.fpsCap,60);
  assert.equal(loaded.lowPowerRender,false);
  const desktop=mountRenderSettings(new EventTarget(),new EventTarget(),undefined,{coarse:false,onChange(){}});
  assert.equal(desktop.fpsCap,60);
  assert.equal(desktop.lowPowerRender,false);
}
console.log('Mobile FPS defaults, 60/120 Hz pacing, idle throttle, render budget and flat blending verified.');

assert.equal(cleanAudioSettings().bgm,.35);
assert.equal(cleanAudioSettings({bgm:.46}).bgm,.46);
assert.ok(musicLowpassHz<450);
const instrumentCues=(play)=>{
  const tone=[],air=[];
  play({tone:(_bus,...args)=>tone.push(args),air:(_bus,...args)=>air.push(args)});
  return {tone,air};
};
for(const biome of ['harbor','bamboo','crypt','lava','abyss']){
  const score=audioScoreFor({core:{dress:biome}});
  const phrase=instrumentCues(voices=>{for(let i=0;i<32;i++)beatScore(voices,null,score,i,i*score.beat);});
  assert.ok(phrase.tone.some(row=>row[4]?.wave==='cello')&&phrase.tone.some(row=>row[4]?.wave==='horn'));
  assert.ok(phrase.tone.some(row=>row[4]?.wave==='gut')&&phrase.air.length>=4);
  assert.ok(phrase.tone.every(([at,,length])=>at+length<30*score.beat));
}
const steel=(options,random)=>instrumentCues(synth=>playEffect(synth,null,1,'iai',{...options,random}));
assert.ok(steel({},()=>0).air.every(row=>row[3].type==='bandpass'));
for(const [random,ratio] of [[()=>0,.82],[()=>.5,1],[()=>1,1.18]]){
  const {tone}=steel({impact:true},random);
  assert.ok(Math.abs(tone[0][1]-65*ratio)<1e-9);
  assert.ok(Math.abs(tone[0][4].to-22*ratio)<1e-9);
}
assert.ok(steel({impact:true,critical:true},()=>.5).tone.length>steel({impact:true},()=>.5).tone.length);
assert.equal(instrumentCues(synth=>playEffect(synth,null,1,'lootBook')).tone.filter(row=>row[4].wave==='gut').length,2);

let wall=1_800_000_000_000,roll=0;
const files=new Map(),storage={getItem:key=>files.get(key)??null,setItem:(key,value)=>files.set(key,value),removeItem:key=>files.delete(key)};
const clock=()=>wall, saves=new SaveManager(storage,{now:clock});
const role=getHeroRole('knight');
const coins='tide_coin';
const stack=(id,quantity)=>({id,quantity,rarity:'common',level:1});
for(const slot of [1,2]){
  const data={saveVersion:7,classId:role.id,characterName:'試航者'+slot,exp:Array.from({length:53},(_,i)=>Math.ceil((classicHeroXpAt(i+2)-classicHeroXpAt(i+1))*1.5)).reduce((a,b)=>a+b,0),gold:45_000,
    bagCapacity:120,inventoryItems:[stack('enchant_weapon',24)]};
  await saves.import(Buffer.from(JSON.stringify(data)).toString('base64'),slot);
}
const seller=saves.open(1),buyer=saves.open(2);
const openBag=session=>createLootStore(session.storage,{now:clock,random:()=>typeof roll==='function'?roll():roll,accountVault:session,smithContextAt:()=>true,researchContextAt:()=>true,gearLevelAt:()=>54,
  researchAt:()=>researchEffects(session.research.accountResearchLevels),tomeContextAt:()=>({safe:true,level:54})});
const bag=openBag(seller);
const progression=createHeroProgression(seller.storage,undefined,undefined,{
  researchFor:()=>bag.researchBonuses,gearFor:id=>bag.gear(id),tomesFor:()=>bag.tomeLibrary,
});
const registry=createBossRegistry(storage,{now:clock,random:()=>.33,worldRegions:regions});
let sequence=0;
function begin(id,spec=role){
  const zone=getRegion(id),layout=createLayout(zone);
  const ally={id:'practice-partner',hp:1000};let at=zone.spawn;
  const game=createCombat(zone,layout,0,registry,bag,spec,progression,null,{
    random:()=>.1,alliesAt:()=>[{player:ally,position:at,roleId:spec.id,loot:bag}],
  });
  game.update(0,at);
  return {zone,game,ally,go(point,time){at=point;game.update(time,at);}};
}
function settleGround(zone){
  wall+=1100;
  const found=[];
  for(const drop of bag.ground(zone.id))found.push(...bag.collect(zone.id,drop).items);
  assert.equal(bag.ground(zone.id).length,0);
  assert.ok(found.some(item=>item.id===coins));
  return found;
}
const beach=begin('core-bamboo');
const {zone,game,ally}=beach;
const boars=game.units.filter(unit=>unit.family==='beast'&&unit.tier===MonsterTier.NORMAL);
assert.ok(boars.length>=3);
for(const unit of boars.slice(0,3)){
  beach.go(unit,100+sequence);
  game.allyHit(ally,unit,unit.hp,105+sequence);
  assert.equal(unit.hp,0);
  settleGround(zone);
  sequence+=100;
}
const recipe=researchQuote('temper',1);
assert.ok(bag.countItem(recipe.material)>=recipe.quantity);
assert.ok(bag.countItem('enchant_dust')>=recipe.dust);
const archive=begin(worldMapId(50));
const guardian=archive.game.units.find(unit=>unit.tier===MonsterTier.REGION_BOSS);
archive.go(guardian.approach??guardian,10);
archive.game.allyHit(archive.ally,guardian,guardian.hp,100);
settleGround(archive.zone);
assert.ok(bag.countItem('tome_tyr')>=1);
assert.equal(bag.learnTome('tyr').status,'success');assert.equal(bag.equipTome(0,'tyr').status,'success');
const before=progression.profile(role);
assert.equal(bag.researchTransaction('start','temper').status,'success');
wall+=recipe.durationMs+1;
const researched=progression.profile(role);
assert.equal(researched.physicalPower,Math.round(before.physicalPower*1.02));
assert.equal(openBag(buyer).researchBonuses.attack,.02);

for(const [id,tier] of [['core-bamboo',MonsterTier.ELITE],[worldMapId(5),MonsterTier.MAP_BOSS]]){
  const encounter=begin(id),unit=encounter.game.units.find(mob=>mob.hp&&mob.tier===tier);
  assert.ok(unit);
  encounter.go(unit.approach??unit,10);
  encounter.game.allyHit(encounter.ally,unit,unit.hp,100);
  assert.equal(unit.hp,0);
  settleGround(encounter.zone);
}
const deep=begin(worldBossMapId);
const boss=deep.game.units.find(unit=>unit.tier===MonsterTier.WORLD_BOSS);
deep.go(boss.approach,10);
deep.game.allyHit(deep.ally,boss,Math.floor(boss.hp*.35),20);
deep.go(boss.approach,190);assert.equal(boss.phase,2);
deep.game.allyHit(deep.ally,boss,Math.floor(boss.attrs.hp*.38),210);
deep.go(boss.approach,230);assert.equal(boss.phase,3);
const targetRoll=(rarity,sample)=>{
  const value=rarity==='mythic'?.99999:.72;
  const index=Array.from({length:32},(_,i)=>i+1).find(rollAt=>{
    let calls=0;
    return rollLoot(sample,()=>++calls===rollAt?value:0,worldBossMapId,role.id)
      .some(item=>item.rarity===rarity&&item.id==='gear_weapon_knight');
  });
  assert.ok(index);
  let calls=0;
  return ()=>++calls===index?value:0;
};
roll=targetRoll('legendary',boss);
deep.game.allyHit(deep.ally,boss,boss.hp,250);
const legendary=settleGround(deep.zone).find(item=>item.uid&&item.rarity==='legendary');
assert.ok(legendary);
assert.equal(legendary.requiredLevel<=54,true);
const chest=bag.bag.find(item=>item.id==='world_cache_gold');
assert.ok(chest);
const sample={tier:MonsterTier.WORLD_BOSS,rank:'boss',family:'drake',level:chest.level,hp:0};
roll=targetRoll('mythic',sample);
bag.drop(sample,deep.zone.id,boss,role.id);
const souled=settleGround(deep.zone).find(item=>item.uid&&item.rarity==='mythic');
assert.ok(souled);
roll=0;
const chestBag=openBag(seller);
const ownedGear=chestBag.bag.filter(item=>item.uid).length;
const opened=chestBag.openWorldChest(lootStackKey(chest));
assert.equal(opened.status,'success');
assert.equal(chestBag.bag.filter(item=>item.uid).length,ownedGear);
assert.ok(chestBag.countItem('mythic_shard')>=12);
const offer=new PlayerTradeSystem(chestBag,{now:clock});
assert.equal(offer.list(souled.uid,1,800).status,'soulbound');
for(let level=0;level<20;level++)assert.deepEqual(chestBag.enchant(legendary.uid,'standard',false,level),{status:'success',level:level+1});
const listing=offer.list(legendary.uid,1,900);
assert.equal(listing.status,'success');
const receiving=openBag(buyer), marketplace=new PlayerTradeSystem(receiving,{now:clock});
assert.equal(marketplace.buy(listing.listing.id).status,'success');
assert.equal(offer.claim().amount,900);
assert.equal(receiving.equip(role.id,legendary.uid).status,'success');
const restarted=new SaveManager(storage,{now:clock}).open(2);
const restored=openBag(restarted);
const item=restored.gear(role.id).weapon;
assert.equal(item.uuid,legendary.uuid);
assert.deepEqual(item.affixes,legendary.affixes);
assert.equal(item.enchant,20);
const grown=createHeroProgression(restarted.storage,undefined,undefined,{
  gearFor:id=>restored.gear(id),researchFor:()=>restored.researchBonuses,
});
for(const hero of heroRoles){
  const profile=grown.profile(hero),again=grown.profile(hero);
  assert.deepEqual(profile,again);
  for(const value of [...Object.values(profile.attributes),...Object.values(profile).filter(v=>typeof v==='number')])
    assert.ok(Number.isFinite(value));
}
assert.ok(grown.profile(role).physicalPower>researched.physicalPower);
console.log('Ground kills → materials, dust, tome → account research → five ranks and three world-boss phases → rare world gear drops → +20 → auction, equip and persisted identity and affixes.');

const taoist=getHeroRole('taoist'), stress=begin('core-crypt',taoist);
const loadout=createSkillLoadouts().get(taoist);
const stressLayout=createLayout(stress.zone);
const start=stress.game.units.find(unit=>unit.tier===MonsterTier.NORMAL&&findPath(stressLayout,stress.zone.spawn,unit));
const at=[[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy])=>({x:start.x+dx,y:start.y+dy}))
  .find(point=>!stressLayout.getCell(point.x,point.y).blocked);
assert.ok(at,'The respawn test must stand beside the spawn tile');
const vfx=new VFXManager();

for(let time=100;time<=30*60_000;time+=100){
  wall+=100;
  if(!stress.game.player.hp)stress.game.player.hp=stress.game.player.maxHp;
  stress.go(at,time);
  const selected=stress.game.huntTarget(at,time,unit=>unit.tier===MonsterTier.NORMAL,at,Infinity);
  if(selected&&Math.hypot(selected.x-at.x,selected.y-at.y)<9){
    if(time%300===0){
      const slots=combatAutoSlots(stress.game,loadout,taoist,time,selected,true);
      if(!slots.some(slot=>!stress.game.castSkill(slot,at,time,true).error))stress.game.attack(at,time,selected);
    }
  }
  if(time%3000===0&&start.hp)stress.game.allyHit(stress.ally,start,start.hp,time);
  vfx.sync(stress.game.skills.visuals,stress.game.impacts,stress.game.skills.supportEffects,time,stress.game.heroStrike);
  if(time%500===0)bag.collect(stress.zone.id,at);
  assert.equal(stress.game.loadedChunks,0,'Core ecology does not retain unused hunt chunks');
  assert.ok(stress.game.casts.length<120&&stress.game.impacts.length<180&&bag.ground(stress.zone.id).length<1500);
}
const kills=stress.game.units.reduce((count,mob)=>count+mob.lootLife,0);
assert.ok(kills>10);
for(const pool of [vfx.particles,vfx.floating,vfx.afterimages,vfx.contacts]){
  pool.each(Infinity);assert.equal(pool.size,0);
}
console.log('30 simulated combat minutes,',kills,'respawning kills, bounded drop/effect arrays, zero unused core chunks, and all pooled effects reclaimed.');

