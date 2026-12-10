export const MonsterTier=Object.freeze({
  NORMAL:'NORMAL',ELITE:'ELITE',MAP_BOSS:'MAP_BOSS',REGION_BOSS:'REGION_BOSS',WORLD_BOSS:'WORLD_BOSS',
});
const {NORMAL,ELITE,MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
const minute=60_000;
export const MonsterTierConfig=Object.freeze({
  [NORMAL]:{label:'一般怪',size:1,respawnMs:30_000,loot:'normal',color:'#eb635a',quota:10,bountyGold:60,bountyXp:150},
  [ELITE]:{label:'精英怪',size:1.2,respawnMs:4*minute,loot:'elite',color:'#66bcff',aura:'#b38a48',quota:3,bountyGold:140,bountyXp:420},
  [MAP_BOSS]:{label:'地圖首領',size:1.45,respawnMs:15*minute,loot:'small',color:'#c586ff',aura:'#aa69db',quota:1,bountyGold:260,bountyXp:850},
  [REGION_BOSS]:{label:'地區首領',size:1.75,respawnMs:30*minute,loot:'grand',color:'#ff685a',aura:'#b93758',quota:1,bountyGold:520,bountyXp:1800},
  [WORLD_BOSS]:{label:'世界首領',size:2.2,respawnMs:120*minute,loot:'world',color:'#af6eff',aura:'#a95cf6',quota:1,bountyGold:1200,bountyXp:4200},
});
const legacy={normal:NORMAL,elite:ELITE,small:MAP_BOSS,grand:REGION_BOSS,world:WORLD_BOSS,boss:MAP_BOSS};
export const monsterBodyMultipliers=Object.freeze({normal:1,elite:2,small:4,grand:8,world:16,world2:32,world3:64});
export const monsterHpMultipliers=Object.freeze({normal:1,elite:3.65,small:5.6,grand:10,world:19,world2:24,world3:29});
export const monsterKillXpMultiplier=2;
export const levelSuppressionGap=4;

export function suppressedLevelGap(heroLevel,mob){
  if(mob?.localRival||mob?.trainingDummy)return 0;
  const gap=(mob?.level??0)-heroLevel;
  return gap>=levelSuppressionGap?gap:0;
}
export const suppressedDamage=(gap)=>Math.max(.10,1-gap*.12);
export const monsterLevelAdvantage=(gap)=>1+gap*.10;

export function fieldDamageScale(mob,basic){
  const level=mob.level??1;
  const starter=.33-.008*Math.min(4,level-1);
  const midgame=.025*Math.max(0,1-Math.abs(level-13)/8);
  const scale=starter+midgame+.033*Math.min(8,Math.max(0,level-5))+.0028*Math.min(17,Math.max(0,level-13));
  const eliteWindow=monsterTier(mob)===ELITE?Math.min(1,Math.max(0,(30-level)/12)):0;
  return scale*(basic?1+.11*eliteWindow:1.24*(1+.23*eliteWindow));
}

export function limitSameLevelBurst(damage,mob,attackerLevel,basic){
  if(monsterTier(mob)!==NORMAL||Math.abs(attackerLevel-mob.level)>2)return damage;
  const softLimit=mob.attrs.hp*(basic?.11:.20);
  if(damage<=softLimit)return damage;
  return Math.min(mob.attrs.hp*.29,softLimit+(damage-softLimit)*.45);
}
export function monsterBodyGrade(tier,worldOrder=1){
  return tier===WORLD_BOSS&&worldOrder>1?'world'+worldOrder:MonsterTierConfig[tier]?.loot??(tier==='boss'?'small':tier);
}
export function monsterTier(mob){
  return Object.hasOwn(MonsterTierConfig,mob?.tier)?mob.tier:legacy[mob?.bossTier??mob?.rank]??NORMAL;
}
export const tierConfig=mob=>MonsterTierConfig[monsterTier(mob)];
export const avoidsTier=(mob,enabled)=>enabled&&[REGION_BOSS,WORLD_BOSS].includes(monsterTier(mob));
export const immovableMonster=mob=>[MAP_BOSS,REGION_BOSS,WORLD_BOSS].includes(monsterTier(mob));
export const bossLifeStealFactor=mob=>immovableMonster(mob) ? .40 : 1;
export const bossControlPoise=(duration,bonus=0)=>Math.round(Math.min(28,Math.max(8,Math.round(duration/70)))*(1+bonus));
export const bossFrenzy=mob=>immovableMonster(mob)&&mob.hp>0&&mob.hp<mob.attrs.hp*.40;
export const regionBossPoise=mob=>mob.attrs?.poise??Math.round(90+mob.level*4);
export const poiseBreakMs=3000;
export const poiseBreakDamage=1.35;

export class WorldBossContributions {
  #scores=new Map();
  #finisher=null;
  add(id,roleId,kind,amount){
    if(id==null||!['damage','damageTaken','healing'].includes(kind)||!Number.isFinite(amount)||amount<=0)return;
    let entry=this.#scores.get(id);
    if(!entry){entry={id,roleId,damage:0,damageTaken:0,healing:0};this.#scores.set(id,entry);}
    entry[kind]+=amount;
  }
  markFinisher(id){if(this.#scores.has(id))this.#finisher=id;}
  clear(){this.#scores.clear();this.#finisher=null;}
  ranking(){
    const rows=[...this.#scores.values()].map(entry=>({...entry,finisher:entry.id===this.#finisher,
      score:entry.damage+entry.damageTaken*.5+entry.healing*.5}));
    const total=rows.reduce((sum,row)=>sum+row.score,0);
    return rows.sort((a,b)=>b.score-a.score).map((row,index)=>{
      const share=row.score/total;
      // A healer or late arrival still gets a personal chest.
      const grade=share>=.30?'gold':share>=.10?'silver':'bronze';
      return {...row,share,rank:index+1,chest:'world_cache_'+grade};
    });
  }
}

