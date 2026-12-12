import assert from 'node:assert/strict';
import { createCombat,monsterMoves,strikeCovers } from './map-combat.js';
import { bossDangerWindows,bossMechanicTarget } from './map-boss-assist.js';
import { coreBossType } from './map-bosses.js';
import { ecologyHaste,rollEliteAffix } from './map-monster-ai.js';
import { MonsterTier } from './map-monster-tiers.js';
import { monsterAttributes } from './map-monster-stats.js';
import { createLootStore,normalizeLootSave } from './map-loot.js';

const { MAP_BOSS,ELITE,NORMAL }=MonsterTier;
const home={x:40,y:40};
const layout={getCell:(x,y)=>({terrain:'grass',height:0,blocked:x<1||y<1||x>78||y>78}),isSafeArea:()=>false};
const zone={id:'pantheon-005',width:80,height:80,seed:712,kind:'field',spawn:home,portals:[],arrivals:[]};
const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};
const enemy=(at,extra={})=>({id:'target-'+at.x+'-'+at.y,...at,tier:NORMAL,rank:'normal',family:'sentinel',name:'試驗個體',
  level:30,element:'土',attrs:{...monsterAttributes('sentinel',30,NORMAL),hp:3000},aggro:false,...extra});
function fixture(targets){
  const ally={id:'ally',hp:100000},at={x:38,y:40};
  const game=createCombat(zone,layout,0,null,null,undefined,undefined,null,{random:()=>.02,
    alliesAt:()=>[{player:ally,position:at,roleId:'knight'}],sandbox:{targets,ecology:true,rules:{invincible:true}}});
  game.update(0,at);
  return {game,ally,at,tick(time){game.update(time,at);},hit(mob,time,amount,effect){game.allyHit(ally,mob,amount,time,effect);}};
}
function encounter(map){
  const type=coreBossType(map,MAP_BOSS);
  const f=fixture([enemy(home,{id:type.id,name:type.name,rank:'boss',tier:MAP_BOSS,family:type.family,type})]);
  const [boss]=f.game.units;
  f.hit(boss,1,1);
  boss.nextAction=Infinity;
  boss.nextSkill=Infinity;
  f.tick(1);
  return {...f,boss};
}
const rolls=Array.from({length:20_000},(_,i)=>rollEliteAffix(712,'elite-'+i));
assert.ok(rolls.filter(Boolean).length>7700&&rolls.filter(Boolean).length<8300);
assert.equal(new Set(rolls).size,5);
assert.equal(ecologyHaste({affix:'swift'}),1.30);
assert.equal(ecologyHaste({fieldEcology:true,tier:NORMAL,hp:29,attrs:{hp:100,archetype:'skirmisher'}}),1.25);

{
  const {game,boss,hit,tick}=encounter('pantheon-005');
  boss.hp=boss.attrs.hp*.49;
  tick(100);
  const echoes=game.units.filter(mob=>mob.master===boss&&mob.bossMechanic==='illusion');
  assert.equal(echoes.length,2);
  for(const echo of echoes)hit(echo,130,1e5);
  assert.ok(boss.poiseBrokenUntil>130);
}
{
  const {boss,hit,tick,at}=encounter('pantheon-055');
  const full=boss.hp;
  hit(boss,10,100);
  const normal=full-boss.hp;
  tick(2402);
  assert.ok(boss.guardUntil>2402);
  const guarded=boss.hp;
  hit(boss,2500,100);
  assert.ok(guarded-boss.hp<normal*.45);
  at.x=42;
  tick(2550);
  hit(boss,2560,100);
  assert.equal(boss.guardUntil,0);
}
{
  const {game,boss,hit,tick}=encounter('pantheon-105');
  tick(2202);
  const totem=bossMechanicTarget(boss,game.units);
  assert.equal(totem.bossMechanic,'totem');
  boss.hp=boss.attrs.hp*.7;
  const before=boss.hp;
  tick(5203);
  assert.equal(boss.hp-before,boss.attrs.hp*.02);
  hit(totem,5290,1e6);
  assert.equal(boss.poiseBrokenUntil,8290);
  assert.equal(bossMechanicTarget(boss,game.units),boss);
}
{
  const {boss,game}=encounter('pantheon-155');
  const cast={mob:boss,move:monsterMoves.netherVortex,bar:'spell',origin:home,target:home,
    starts:0,hitAt:1800,ends:2600};
  assert.equal(bossDangerWindows([cast],[],1).length,1);
  assert.equal(strikeCovers(cast,home,.25),false);
  assert.equal(strikeCovers(cast,{x:44,y:40},.25),true);
  assert.equal(strikeCovers(cast,{x:48,y:40},.25),false);
  assert.ok(game.units.includes(boss));
}
{
  const {game,hit,tick}=fixture([enemy(home,{rank:'elite',tier:ELITE,affix:'molten'})]);
  const [mob]=game.units;
  hit(mob,100,1e6);
  const [warning]=bossDangerWindows(game.casts,game.hazards,110);
  assert.equal(warning.time,1300);
  assert.equal(warning.cast.kind,'moltenBurst');
  tick(1300);
  assert.ok(warning.cast.hit);
}
{
  const {game,tick}=fixture([enemy(home,{damageType:'magical',aggro:true}),
    enemy({x:39,y:41},{damageType:'physical',family:'wisp',aggro:true})]);
  for(const mob of game.units)mob.nextSkill=100000;
  tick(100);
  const [magic,physical]=game.units;
  assert.equal(magic.cast.kind,'rangedShot');
  assert.equal(magic.cast.move.elemental,true);
  assert.equal(physical.cast.move.elemental,false);
}
{
  const caster=enemy({x:44,y:40},{fieldEcology:true,damageType:'magical',family:'wisp',
    attrs:{...monsterAttributes('wisp',30,NORMAL,{archetype:'occult'}),hp:1200}});
  const construct=enemy(home,{fieldEcology:true,race:'construct'});
  const {game,hit,tick}=fixture([caster,construct]);
  const [support,front]=game.units;
  hit(support,1,1);
  hit(front,1,600);
  const injured=front.hp;
  tick(100);
  assert.equal(front.hp-injured,225);
  assert.equal(support.supportReady,10100);
  tick(200);
  assert.equal(front.hp-injured,225);
  game.skills.spreadTalentStatus(front,[['poison',{value:1,until:4500,weight:1,damage:100}],
    ['bleed',{value:1,until:4500,weight:1,damage:100}]],200);
  assert.equal(game.skills.status(front,'poison',200),0);
  assert.equal(game.skills.status(front,'bleed',200),0);
}
{
  const data=storage(), mob={id:'exp-elite-5-tengu',tier:ELITE};
  const target={...mob,region:zone.id};
  const opts={storageKey:'nemesis',random:()=>.99};
  const first=createLootStore(data,opts);
  assert.equal(normalizeLootSave({}).nemesis,null);
  assert.equal(first.deathDrop(zone.id,home,()=>true,null,target).status,'success');
  const reloaded=createLootStore(data,opts);
  assert.ok(reloaded.isNemesis(zone.id,mob));
  assert.ok(!reloaded.isNemesis('pantheon-006',mob));
  assert.equal(reloaded.claimNemesis(zone.id,mob).dust,4);
  assert.equal(reloaded.claimNemesis(zone.id,mob).status,'missing');
  assert.equal(createLootStore(data,opts).isNemesis(zone.id,mob),false);
}
console.log('Verified seeded affixes, elemental attack styles, molten warnings, three culture phases, abyss geometry, AUTO targets and persistent Nemesis rewards.');
