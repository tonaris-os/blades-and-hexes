import { defenseReduction,dodgeFromAgility } from './map-combat-mechanics.js';
import { basicStrikeType } from './map-strike-effects.js';
import { suppressedLevelGap } from './map-monster-tiers.js';
import { greatswordBladeBeats,samuraiBladeBeats,jesterCardSuits } from './map-hero-roles.js';

export const automailRange=3;
export const basicComboResetMs=2200;
const samuraiComboNames=['八相袈裟斬','逆風上撩斬','二天十字剪斬','雙刀齊劈殘心'];
const samuraiCombo=samuraiBladeBeats.map((bladeBeat,i)=>({bladeBeat,name:samuraiComboNames[i],
  clip:i===3?'chop':'draw',strikeType:'iai',contact:.37,follow:i===2?.49:0}));
const basicCombos={samurai:samuraiCombo,knight:[
  {bladeBeat:'shieldCut',name:'盾護中線・長劍橫斬',clip:'sweep',strikeType:'blade',contact:.39},
  {bladeBeat:'shieldBash',name:'塔盾破勢・盾牌重擊',clip:'guard',strikeType:'shield',contact:.41,bonusPoise:24},
  {bladeBeat:'shieldThrust',name:'盾隙突刺・聖銀貫穿',clip:'thrust',strikeType:'blade',contact:.36},
  {bladeBeat:'shieldChop',name:'盾壓鎮場・重牙劈地',clip:'chop',strikeType:'blade',contact:.43},
]};

export function nextBasicComboStep(role,strike,time){
  const sequence=basicCombos[role];
  if(!sequence)return null;
  if(strike?.role!==role||time-strike.ends>basicComboResetMs)return 1;
  return strike.comboStep%sequence.length+1;
}

export function buildBasicStrike(role,profile,origin,target,time,haste=0,side=0,instant=false){
  const [baseWindup,baseRecovery,speed]=role.strike??[155,195,0];
  const distance=Math.hypot(origin.x-target.x,origin.y-target.y);
  const automail=role.id==='alchemist'&&distance<=automailRange;
  const heavyBlade=['greatsword','berserker'].includes(role.id), beat=side%3;
  const windup=(automail?130:baseWindup)+(heavyBlade?[-22,-8,30][beat]:0);
  const recovery=(automail?220:baseRecovery)+(heavyBlade?[-14,-10,24][beat]:0);
  const pace=1/(1+(profile.passives.haste??0)+(profile.attackSpeed??0)+haste);
  const sequence=basicCombos[role.id];
  if(sequence){
    const comboStep=side%sequence.length+1;
    const {bladeBeat,name,clip,strikeType,contact,follow,bonusPoise}=sequence[comboStep-1];
    const duration=Math.max(180,(baseWindup+baseRecovery)*pace);
    const releaseAt=time+duration*.25, activeUntil=time+duration*.55;
    return {origin:{...origin},target:{x:target.x,y:target.y},time,releaseAt,activeUntil,
      hitAt:time+duration*contact,followHit:follow?time+duration*follow:null,
      ends:time+duration,flight:0,role:role.id,fx:role.fx,color:role.color,strikeType,
      basic:true,side,comboStep,name,bladeBeat,clip,bonusPoise};
  }
  const flight=automail?0:Math.round(distance*speed);
  const releaseAt=instant?time:time+windup*pace, hitAt=releaseAt+flight;
  const followHit=automail?hitAt+Math.round(105*pace):null;
  return {origin:{...origin},target:{x:target.x,y:target.y},time,releaseAt,hitAt,followHit,
    ends:Math.max((followHit??hitAt)+95,releaseAt+recovery*pace),flight,role:role.id,fx:automail?'automail':role.fx,
    color:role.color,strikeType:automail?'automail':basicStrikeType(role.id),basic:true,side,automail,
    ...(automail?{clip:'sweep',hits:2,hitInterval:followHit-hitAt}:{}),
    ...(role.id==='jester'?{suit:jesterCardSuits[side%jesterCardSuits.length]}:{}),
    ...(heavyBlade?{bladeBeat:(role.id==='berserker'?['axeLeft','axeRight','axeCross']:greatswordBladeBeats)[beat],clip:beat===2?'chop':'sweep'}:{})};
}

export function basicStrikeWeight(strike){
  return strike.followHit==null?1:.5;
}

export function basicContactDetails(strike,followup){
  const split=strike.followHit!=null;
  return {strikeType:strike.strikeType,basicCombo:strike.side,comboStep:strike.comboStep,role:strike.role,
    index:split?Number(followup):undefined,total:split?2:undefined,bonusPoise:strike.bonusPoise,
    actionStart:strike.time,actor:!strike.flight,
    heavy:strike.comboStep===4||['greatsword','berserker'].includes(strike.role)&&strike.side===2};
}

export function physicalHitChance(profile,target,melee=false,{accuracy=0,evasion=0}={}){
  const boss=target.rank==='boss'||['small','grand','world','world2','world3'].includes(target.bodyTier);
  const rankPenalty=boss?.065:target.rank==='elite'?.035:0;
  const higherLevel=Math.max(0,(target.level??1)-(profile.level??1)-2);
  const dodge=target.profile?.evasion??target.evasion??target.attrs?.evasion??dodgeFromAgility(target.attrs?.agi??0);
  const aim=(profile.accuracyBonus??.06)+(melee?(profile.meleeAccuracyBonus??0):0);
  return Math.min(1,Math.max(.05,.93+aim-accuracy-Math.min(.75,Math.max(0,dodge-evasion))-rankPenalty-higherLevel*.009));
}

export function heroHitChance(profile,target,physical,melee=false,penalties){
  const chance=physical?physicalHitChance(profile,target,melee,penalties):1-(penalties?.accuracy??0);
  return Math.max(.05,chance-suppressedLevelGap(profile.level,target)*.10);
}

export function attackCritical(profile,bonus=0,random=Math.random,throwing=false){
  const magic=profile.attackType==='magic'&&!throwing;
  if(magic&&!profile.magicCritical&&!bonus)return false;
  const rate=magic?profile.magicCritical:(throwing?profile.throwCritical??profile.critical:profile.critical)??0;
  return random()<Math.min(.8,rate+bonus);
}

export function attackCritMultiplier(profile,magic){
  return (magic?profile.criticalDamage:profile.physicalCriticalDamage??profile.criticalDamage)??1.55;
}

export function basicDamage(profile,armor,{crit=0,critDamage=0,fracture=0,exposed=0,power=0,random=Math.random,throwing=false,physical=false,basePower=profile.power,target,defenseFactor=1}={}){
  const magic=profile.attackType==='magic'&&!physical;
  const critical=attackCritical(profile,crit,random,throwing);
  const penetration=(profile.passives.penetration??0)+(magic?(profile.tomes?.magicPenetration??0)+(profile.passives.magicPenetration??0):0);
  const reduction=defenseReduction(armor,profile.level,{fracture,penetration,defenseFactor,target,armorBreak:magic?0:profile.armorBreak});
  const loss=Math.max(1,Math.round((basePower+(profile.passives.basicPower??0))*(1-reduction)*(1+exposed)*(1+power)*(critical?attackCritMultiplier(profile,magic&&!throwing)+critDamage:1)));
  return {loss,critical,magic};
}

