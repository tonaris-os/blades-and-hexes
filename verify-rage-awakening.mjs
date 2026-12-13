import assert from 'node:assert/strict';
import { createBattleTalents } from './map-battle-talents.js';
import { RageGauge,rageForms } from './map-rage-awakening.js';
import { createCombat } from './map-combat.js';
import { balanceArena,makeSandboxBuild } from './map-balance-sandbox.js';
import { getHeroRole,heroRoles } from './map-hero-roles.js';
import { skillsFor,passivesFor } from './map-hero-skills.js';
import { loadHuntPreferences } from './map-auto-combat.js';
import { hasReadiedShield } from './map-equipment-system.js';

const fill=(gauge,time)=>{for(let i=0;i<25;i++)gauge.add(time,'hit');};
const gauge=new RageGauge();
gauge.add(0,'hit');gauge.add(100,'critical');gauge.add(200,'received');
assert.equal(gauge.value,16);
gauge.advance(12_200);assert.equal(gauge.value,16);
gauge.advance(13_200);assert.equal(gauge.value,11);
assert.equal(gauge.activate(13_200),false);
fill(gauge,13_200);assert.equal(gauge.value,100);
assert.ok(gauge.activate(13_200));
assert.equal(gauge.value,0);
assert.equal(gauge.view(13_201,'knight').form.name,'幽靈戰馬騎乘');
assert.ok(gauge.active(28_199));
assert.ok(!gauge.active(28_200));
assert.equal(Object.keys(rageForms).length,12);
assert.ok(heroRoles.every(role=>rageForms[role.id]&&
  passivesFor(role).filter(skill=>!skill.innate).length===(['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role.id)?7:role.id==='hexer'?9:8)));
assert.equal(hasReadiedShield({offhand:{id:'gear_tide_buckler'}}),true);
assert.equal(hasReadiedShield({offhand:{id:'gear_tide_buckler',durability:0}}),false);
assert.equal(hasReadiedShield({offhand:{id:'gear_offhand_taoist'}}),false);

const storage=new Map();
const prefs=()=>loadHuntPreferences({getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)});
assert.equal(prefs().autoRage,true);
prefs().setAutoRage(false);
assert.equal(prefs().autoRage,false);

function fixture(id,{level=1,awake=false,die=false,shield=true,roll=.01,advanced=false}={}){
  const role=getHeroRole(id),hero={x:0,y:0};
  const target={x:6,y:0,hp:350,attrs:{hp:1000},rank:'normal',name:'白毛殭屍',element:'亡靈',facing:0};
  const north={...target,x:6,y:-2},south={...target,x:6,y:2};
  const player={hp:die?20:850,maxHp:1000,profile:{power:100,spellPower:100}};
  const near={...target,x:1,y:0};
  const hits=[],notices=[],statuses=[],heals=[],mana=[],strain=[],purifies=[],spreads=[],shortened=[];
  const state=new RageGauge(),pet={},retreats=[];
  if(awake){fill(state,0);state.activate(0);}
  const skills={maxMp:200,buff:()=>0,status:()=>0,shortenSamuraiAttacks:(...args)=>shortened.push(args),
    ninjaWard:(_at,time)=>talents.addWard(player.maxHp*.16,time,5000),
    magePanic:(_at,time)=>talents.addWard(player.maxHp*.18,time,5000),
    jesterWard:(at,time)=>talents.addWard(player.maxHp*.16,time,5000),
    samuraiWard:(at,time,fraction)=>{purifies.push([at,time,fraction]);talents.addWard(player.maxHp*fraction,time,5000);},ninjaCover:()=>1,boons:()=>[],summons:[pet],
    supportMarks:()=>[['poison',{until:5000,value:.2}],['exposed',{until:5000,value:.28}]],
    recoverTomeHealth:(_hero,_time,amount)=>heals.push(amount),restoreTomeMana:(_hero,_time,amount)=>mana.push(amount),
    easeStrain:amount=>strain.push(amount),applyTalentStatus:(...args)=>statuses.push(args),
    respond:(...args)=>purifies.push(args),priestRecover:(_at,_time,ratio)=>heals.push(ratio*player.maxHp),projectionRetreat:(...args)=>retreats.push(args),shortenAttacks:(...args)=>shortened.push(args),priestWard:(...args)=>purifies.push(args),showKnightDeadline:()=>{},showMartialResolve:(...args)=>purifies.push(args),spreadTalentStatus:(...args)=>spreads.push(args),knockbackTalent:()=>{}};
  let landed;
  const talents=createBattleTalents({player,roleAt:()=>role,rankAt:id=>Number(id.split('-').at(-1))<=4||advanced?level:0,gauge:state,skills:()=>skills,
    units:()=>[target,north,south,near],pointAt:mob=>mob,canHit:mob=>mob.hp>0,
    blinkBehind:at=>(landed={x:at.x+1,y:at.y}),hasShield:()=>shield,
    hit:(mob,amount,_time,_color,effect)=>hits.push({mob,amount,effect}),show:(...args)=>notices.push(args),random:()=>roll});
  const contact=(effect={basic:true},mob=target)=>talents.onHit(mob,100,effect,mob,100,hero);
  return {talents,player,hero,target,near,hits,notices,statuses,heals,mana,strain,purifies,spreads,pet,state,
    contact,shortened,retreats,get landed(){return landed;},advance:()=>talents.advance(3000,hero)};
}

{
  const f=fixture('samurai',{level:5,awake:true,advanced:true});
  f.contact({basic:true,critical:true,origin:f.hero},f.near);
  assert.deepEqual(f.heals,[10]);
  assert.equal(f.talents.offense(150).combo,.03);
  assert.equal(f.talents.offense(4200).combo,0);
  assert.equal(f.spreads[0][1][0][0],'bleed');
  f.talents.dodge(150);
  assert.deepEqual(f.shortened,[[150,500]]);
  f.player.hp=300;
  f.talents.incoming(f.near,120,160,f.hero,true,true);
  f.talents.incoming(f.near,120,170,f.hero,true,true);
  assert.equal(f.purifies.length,1);
  f.advance();
  assert.equal(f.hits.length,4);
  assert.ok(f.hits.some(hit=>hit.amount===25));
  assert.equal(f.state.value,7);
}
{
  const f=fixture('ninja',{awake:true});
  const stealth=f.talents.stealth(10);
  f.near.hp=290;
  const hit=f.talents.beforeHit(f.near,90,{basic:true,stealth},f.near,1600,f.hero);
  assert.ok(hit.effect.execute&&hit.effect.critical);
  assert.equal(f.talents.beforeHit(f.near,90,{basic:true,stealth},f.near,1650,f.hero).loss,90);
  assert.equal(f.talents.offense(1600).critical,.30);
  const stronger=fixture('ninja');
  stronger.near.hp=950;
  const backstab=stronger.talents.beforeHit(stronger.near,90,{basic:true,stealth:1},stronger.near,100,stronger.hero);
  assert.ok(Math.abs(backstab.loss-252)<1e-9);
  assert.equal(f.talents.evasion(1600),.22);
  assert.ok(!backstab.effect.execute);
}
{
  const f=fixture('taoist',{awake:true});
  f.contact({skillId:'taoist-cast-4',rune:true});
  f.contact({skillId:'taoist-cast-2',sourceUnit:f.pet});
  assert.deepEqual([f.mana,f.strain],[[2],[2]]);
  f.advance();assert.equal(f.hits.length,2);
  assert.equal(f.state.value,4);
}
{
  const f=fixture('berserker',{awake:true,advanced:true});
  f.player.hp=490;
  assert.equal(f.talents.offense(100).attack,.475);
  assert.equal(f.talents.offense(100).critical,.22499999999999998);
  assert.equal(f.talents.dotBonus(f.near,100,'bleed'),1.18);
  assert.equal(f.talents.dotBonus(f.near,100,'poison'),1);
  f.contact({basic:true,heavy:true,critical:true},f.near);f.advance();
  assert.deepEqual(f.statuses[0].slice(1),['fracture',100,.15,3800]);
  assert.equal(f.talents.bossPoise({...f.near,rank:'boss'},{basic:true}),.25);
  assert.ok(f.hits.length>=3);
  const rage=f.state.value;
  f.talents.death(f.near,f.near,3100,f.hero);
  assert.deepEqual(f.heals,[30]);
  assert.equal(f.state.value,rage+6);
  f.talents.gainRage(15,3100);
  assert.equal(f.state.value,rage+21);
}
{
  const f=fixture('greatsword',{awake:true});
  f.contact();f.advance();
  assert.equal(f.hits.length,6);
  assert.equal(f.hits.filter(hit=>hit.effect.magic).reduce((sum,hit)=>sum+hit.amount,0),69);
  assert.equal(f.talents.bossPoise({...f.target,rank:'boss'},{basic:true}),.30);
}
{
  const f=fixture('greatsword',{level:5,advanced:true});
  f.talents.castResolved(f.hero,10);
  assert.deepEqual(f.mana,[8]);
  assert.ok(Math.abs(f.talents.beforeHit(f.near,100,{basic:true},f.near,100,f.hero).loss-116)<1e-9);
  assert.equal(f.talents.beforeHit(f.near,100,{basic:true},f.near,110,f.hero).loss,100);
  f.talents.onHit(f.near,100,{basic:true,critical:true},f.near,100,f.hero);
  f.talents.onHit(f.near,100,{skillId:'greatsword-atk-2',critical:true},f.near,115,f.hero);
  f.advance();
  assert.deepEqual(f.hits.map(hit=>Math.round(hit.amount)).sort((a,b)=>a-b),[32,55]);
  f.player.hp=420;
  f.talents.incoming(f.near,120,3000,f.hero,true,true);
  f.talents.incoming(f.near,120,3500,f.hero,true,true);
  assert.deepEqual(f.purifies,[[f.hero,3000,.30]]);
}
{
  const f=fixture('knight',{awake:true});
  assert.equal(f.talents.incoming(f.near,120,160,f.hero,true,false),0);
  assert.equal(f.heals[0],25);
  assert.ok(f.talents.offense(160).move>=.30);
  f.advance();assert.equal(f.hits.length,1);
  const g=fixture('knight',{shield:false});
  assert.equal(g.talents.incoming(g.near,120,160,g.hero,true,true),120);
}
{
  const f=fixture('archer',{awake:true});
  assert.ok(f.talents.rangedCritical(f.hero,f.target));
  f.contact({basic:true,critical:true});f.advance();
  assert.equal(f.talents.offense(1000).move,.12);
  assert.equal(f.hits.length,5,'two passive split arrows and three awakening swords');
  assert.equal(f.state.value,7);
  const volley={};
  f.contact({skillId:'archer-atk-3',archerCast:volley,primary:true});
  f.contact({skillId:'archer-atk-3',archerCast:volley});
  f.advance();
  assert.equal(f.hits.length,8,'a multihit skill fires one awakening volley');
  assert.ok(Math.abs(f.talents.beforeHit(f.target,100,{basic:true,ranged:true,origin:f.hero},f.target,100,f.hero).loss-112)<1e-8);
  const g=fixture('archer',{advanced:true});
  g.player.hp=360;
  assert.equal(g.talents.incoming(g.near,30,200,g.hero,true,true),0);
  assert.equal(g.talents.wardAt(200),130);
  assert.equal(g.purifies[0][0].cleanse,'all');
  assert.equal(g.retreats[0][3],2.5);
  g.talents.dodge(220,g.hero);
  assert.deepEqual(g.shortened,[['archer',220,600]]);
}
{
  const f=fixture('hexer');
  assert.equal(f.talents.dotBonus(f.target,100),1.24);
  f.talents.death(f.target,f.target,100,f.hero);f.advance();
  assert.ok(f.hits.length>=2);
  assert.ok(f.spreads.length>=2);
}
{
  const f=fixture('alchemist',{awake:true,advanced:true});
  f.player.hp=340;
  assert.equal(f.talents.incoming(f.near,12,250,f.hero,true,true),0);
  assert.equal(f.talents.wardAt(251),168);
  assert.deepEqual(f.heals,[100]);
  assert.equal(f.purifies[0][0].cleanse,'all');
  assert.equal(f.talents.dotBonus(f.near,250,'bleed'),1.18);
  const alchemyCast={};
  f.contact({skillId:'alchemist-atk-1',alchemyCast,primary:true});
  f.contact({skillId:'alchemist-atk-1',alchemyCast});
  f.advance();
  assert.ok(alchemyCast.truthEcho&&f.hits.some(hit=>hit.amount===32));
  assert.ok(f.notices.some(([kind])=>kind==='transmute'));
}
{
  const f=fixture('mage',{awake:true});
  f.contact({skillId:'mage-atk-2',element:'冰',elementCombo:{used:false}});
  f.contact({skillId:'mage-atk-7',element:'火',elementCombo:{used:false}});
  assert.equal(f.talents.wardAt(200),60);
  assert.deepEqual(f.mana,[5]);
  f.advance();assert.ok(f.hits.length>=3);
}
{
  const f=fixture('priest',{awake:true,advanced:true});
  f.talents.support({category:'support',heal:.34},f.hero,[],180);
  f.talents.support({category:'attack',power:1},f.hero,[],210);
  f.contact({skillId:'priest-atk-1',critical:true,magic:true});
  f.contact({skillId:'priest-atk-1',critical:true,magic:true});
  f.advance();
  assert.equal(f.hits.length,2);
  assert.ok(f.notices.some(([kind])=>kind==='seraphPulse'));
  assert.deepEqual(f.mana,[6]);
  assert.deepEqual(f.heals,[30]);
  f.player.hp=360;
  assert.equal(f.talents.incoming(f.near,25,500,f.hero,true,false),0);
  assert.equal(f.talents.wardAt(500),155);
  assert.equal(f.purifies[0][0].cleanse,'all');
  assert.equal(f.heals.at(-1),150);
}

const {region,layout}=balanceArena(),hero=region.spawn,role=getHeroRole('greatsword');
const profile={...makeSandboxBuild(role,40,{rarity:'epic',enchant:8}).profile,critical:0,magicCritical:0};
const loadout=skillsFor(role);
function trial(auto){
  const meter=new RageGauge();
  const template={x:hero.x+1,y:hero.y,id:'rage-target',name:'測試木樁',family:'sentinel',rank:'normal',level:40,
    attrs:{hp:60_000,armor:0,magicArmor:0,alert:0}};
  const combat=createCombat(region,layout,0,null,null,role,{profile:()=>profile},()=>loadout,
    {rage:meter,autoRage:()=>auto,random:()=>.5,sandbox:{targets:[template],rules:{invincible:true}}});
  combat.update(0,hero);
  const target=combat.units[0];
  target.nextAction=target.nextSkill=Infinity;target.trainingDummy=true;
  return {combat,meter,target};
}
function plainHit(trial,time){
  trial.combat.attack(hero,time,trial.target);
  const strike=trial.combat.heroStrike;
  trial.combat.update(strike.hitAt,hero);
  return trial.combat.impacts.find(hit=>hit.time===strike.hitAt&&hit.confirmed);
}
const ordinary=trial(false);
const unbuffed=plainHit(ordinary,100);
assert.equal(ordinary.combat.rageView(500).value,4);
const burst=trial(false);fill(burst.meter,100);
assert.ok(burst.combat.awaken(hero,100));
const empowered=plainHit(burst,101);
assert.ok(Math.abs(empowered.actualAmount-unbuffed.actualAmount*1.3)<=1);
assert.ok(burst.combat.heroStrike.releaseAt-101<ordinary.combat.heroStrike.releaseAt-100);
assert.equal(burst.combat.rageView(15_100).remaining,0);
const automatic=trial(true);fill(automatic.meter,100);
automatic.combat.update(100,hero);
assert.equal(automatic.combat.rageView(100).remaining,15_000);
assert.equal(automatic.combat.rageView(100).value,0);
assert.ok(automatic.combat.skills.specAt(0).cooldown<ordinary.combat.skills.specAt(0).cooldown);
console.log('Combat gauge, 12 role triggers, guard, crit, teleport, protection, cooldown, preference and damage scaling verified.');

// Every class has working advanced triggers; scheduled hits are marked as procs.
for(const role of heroRoles){
  const f=fixture(role.id,{advanced:true});
  f.contact(role.id==='mage'?{skillId:'mage-atk-1',magic:true}:{basic:true,critical:true},['samurai','greatsword','berserker'].includes(role.id)?f.near:f.target);
  f.advance();
  if(role.id==='priest'){
    f.contact({skillId:'priest-atk-1',magic:true,critical:true});
    assert.deepEqual(f.mana,[6],role.id+' critical mana return');
  }else assert.ok(f.hits.some(hit=>hit.effect.proc),role.id+' advanced proc');
  f.player.hp=299;
  f.talents.incoming(f.near,1,3100,f.hero,false,false);
  if(['greatsword','berserker'].includes(role.id))assert.deepEqual(f.purifies,[[f.hero,3100,role.id==='berserker'?.16:.20]]);
  else assert.ok(f.talents.wardAt(3100)>0,role.id+' emergency ward');
}
