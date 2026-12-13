import assert from 'node:assert/strict';
import {createBattleTalents} from './map-battle-talents.js';

function fixture(role,slot,roll=.99){
  const target={x:1,y:0,hp:1000,attrs:{hp:1000},name:'敵人',element:'無'},neighbor={...target,x:2};
  const player={hp:299,maxHp:1000,profile:{power:100,spellPower:100,dotPower:100}};
  const applied=[],cleanses=[],damage=[],deadlines=[];
  const skills={boons:()=>[],summons:[],supportMarks:()=>[['fracture',{value:.2,until:9000}]],
    spreadTalentStatus:(mob,marks,time)=>applied.push({mob,marks,time}),respond:(...args)=>cleanses.push(args),priestRecover(){},priestWard:(...args)=>cleanses.push(args),
    showKnightDeadline:(...args)=>deadlines.push(args)};
  const talents=createBattleTalents({player,roleAt:()=>({id:role}),rankAt:id=>id.endsWith('-'+slot)?1:0,
    gauge:{active:()=>false,add:()=>{}},skills:()=>skills,units:()=>[target,neighbor],pointAt:mob=>mob,
    canHit:mob=>mob.hp>0,blinkBehind:()=>null,hasShield:()=>false,
    hit:(...args)=>damage.push(args),show:()=>{},random:()=>roll});
  return {talents,target,neighbor,applied,cleanses,damage,deadlines};
}
{
  const f=fixture('archer',5,.24),hero={x:0,y:0};
  for(const time of [100,200])f.talents.onHit(f.target,100,{basic:true},f.target,time,hero);
  assert.equal(f.applied.length,2);
  const [type,poison]=f.applied[0].marks[0];
  assert.equal(type,'poison');
  assert.equal(poison.stackMode,'independent');
  assert.equal(poison.damage,12);
  assert.equal(poison.until,4100);
  poison.tick(f.target,poison.damage,1100,poison.color);
  assert.equal(f.damage[0][1],12);
  assert.equal(f.damage[0][4].condition,'poison');
  f.talents.onHit(f.target,100,{basic:true,proc:true},f.target,5000,hero);
  assert.equal(f.applied.length,2,'proc must not retrigger poison');
}
{
  const f=fixture('ninja',5,.24),hero={x:0,y:0};
  f.talents.onHit(f.target,100,{basic:true},f.target,100,hero);
  f.talents.onHit(f.target,100,{basic:true},f.target,210,hero);
  assert.equal(f.applied.length,2);
  for(const {marks} of f.applied){
    const [type,poison]=marks[0];
    assert.equal(type,'poison');
    assert.equal(poison.stackMode,'independent');
    assert.equal(poison.damage,10);
  }
  assert.equal(f.talents.dotBonus(f.target,200,'poison'),1.20);
  assert.equal(f.talents.dotBonus(f.target,200,'burn'),1.20);
  assert.equal(f.talents.dotBonus(f.target,200,'bleed'),1);
}
{
  const f=fixture('hexer',5),hero={x:0,y:0};
  f.talents.onHit(f.target,100,{basic:true},f.target,100,hero);
  assert.equal(f.applied.length,1);assert.equal(f.applied[0].mob,f.neighbor);
  assert.equal(f.applied[0].marks[0][0],'fracture');
  f.talents.onHit(f.target,100,{basic:true},f.target,200,hero);
  assert.equal(f.applied.length,1,'spread cooldown');
}
for(const role of ['knight','taoist','priest']){
  const f=fixture(role,7);
  f.talents.incoming(f.target,1,100,{x:0,y:0},false,false);
  assert.equal(f.cleanses.length,1,role+' cleanse');
  if(role==='knight'){
    assert.equal(f.deadlines.length,1);
    assert.equal(f.talents.deadline(100),6100);
    assert.equal(f.talents.deadline(6100),0);
  }
  f.talents.incoming(f.target,1,200,{x:0,y:0},false,false);
  assert.equal(f.cleanses.length,1,role+' cleanse cooldown');
}
console.log('Academy poison ticks, cooldowns, curse spread, and emergency cleanses verified.');
