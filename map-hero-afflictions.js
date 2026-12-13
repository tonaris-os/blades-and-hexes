import { conditions,conditionType,hardControl } from './map-skill-conditions.js';
import { activeCondition,activeConditions,advanceConditions,canApplyCondition,storeCondition,statusDiminishing,statusFamily,statusHitChance,controlStreakAt,recordControlStreak } from './map-combat-mechanics.js';

const groups={
  control:['root','disarm','silence','stagger','petrify','fear','confusion'],
  wounds:['poison','bleed','burn'],
  mobility:['root','slow'],
  steadfast:['root','stagger'],
  ironBody:['root','stagger','silence'],
  ward:['root','silence'],
  slowOnly:['slow'],
};
const includes=(group,type)=>group==='all'||groups[group]?.includes(type);

const counters = {
  'priest-sup-1':{cleanse:'all',cleanseLimit:1},
  'priest-sup-5':{cleanse:'all',emergency:true},
  'priest-sup-7':{ward:'ironBody',duration:6000,knockback:true},
  'taoist-cast-10':{cleanse:'wounds'},
  'taoist-cast-9':{ward:'control',duration:2500},
  'knight-sup-1':{ward:'control',duration:3500},
  'knight-sup-5':{cleanse:'all'},
  'knight-sup-6':{cleanse:'slowOnly',ward:'slowOnly',duration:7000},
  'knight-sup-7':{ward:'ironBody',duration:6000,knockback:true},
  'samurai-sup-5':{cleanse:'all'},
  'samurai-sup-7':{ward:'control',duration:5000},
  'greatsword-sup-5':{cleanse:'all'},
  'greatsword-sup-7':{ward:'steadfast',duration:6000},
  'berserker-sup-5':{cleanse:'all'},
  'berserker-sup-7':{ward:'ironBody',duration:6000,knockback:true},
  'jester-sup-5':{cleanse:'all'},
  'jester-sup-7':{ward:'steadfast',duration:6000},
  'mage-sup-3':{cleanse:'all'},
  'ninja-sup-1':{cleanse:'mobility'},
  'ninja-sup-4':{cleanse:'all'},
  'ninja-sup-7':{ward:'ironBody',duration:6000},
  'alchemist-sup-5':{cleanse:'all'},
  'alchemist-sup-7':{ward:'ironBody',duration:6000,knockback:true},
  'archer-sup-5':{cleanse:'all'},
  'archer-sup-7':{ward:'mobility',duration:6000},
};

export const counterFor=skill=>counters[skill?.id];

export function counterDescription(counter){
  const category={all:'可淨化的負面狀態',control:'定身、繳械、沉默、暈眩、石化、恐懼與混亂',
    wounds:'中毒、出血與灼燒',mobility:'定身與減速',steadfast:'暈眩與定身',ironBody:'暈眩、定身與沉默',ward:'定身與沉默',slowOnly:'減速'};
  return [
    counter.cleanse?'解除'+(counter.cleanseLimit?counter.cleanseLimit+' 項':'')+category[counter.cleanse]:'',
    counter.ward?'免疫'+category[counter.ward]+' '+counter.duration/1000+' 秒':'',
    counter.knockback?'同時免疫擊退':'',
    counter.emergency?'受控制時可立即施放':'',
  ].filter(Boolean).join('。')+'。';
}

const attacks={
  pool:[{type:'poison',duration:4000,factor:.20}],
  pounce:[{type:'bleed',duration:4000,factor:.18}],
  spike:[{type:'slow',duration:3000,value:.26}],
  quake:[{type:'stagger',duration:850}],
  breath:[{type:'burn',duration:4000,factor:.23}],
  frostBreath:[{type:'root',duration:1300}],
  hammerfall:[{type:'stagger',duration:1050}],
  dirge:[{type:'silence',duration:1500},{type:'antiheal',duration:4500,value:.30}],
  crownThorns:[{type:'bleed',duration:4000,factor:.22}],
  cinderRush:[{type:'burn',duration:4000,factor:.22}],
};

export const attackAfflictions=kind=>attacks[kind]??[];

export function createAfflictions(passives,resistance=()=>0,{resistChance=()=>0,bonusResistance=()=>0,spirit=()=>0,temporaryResistance=()=>0,immuneTo=()=>false,random=Math.random}={}){
  const effects=new Map(), wards=new Map(), history=new Map(),controlHistory=new Map();

  function value(type,time){
    return activeCondition(effects,conditionType(type),time)?.value??0;
  }

  function can(action,time){
    return !value('petrify',time)&&!value('stagger',time)&&!value('fear',time)&&
      !(action==='move'&&value('root',time))&&
      !(action==='melee'&&value('disarm',time))&&
      !(action==='skill'&&(value('silence',time)||value('confusion',time)));
  }

  function active(time){return activeConditions(effects,time);}
  function protectedBy(time){return [...wards].filter(([,until])=>until>time);}
  function controlImmunities(time){return [...controlHistory].flatMap(([type,entry])=>entry.immuneUntil>time?[[type,entry.immuneUntil]]:[]);}
  function wouldCleanse(group,time){return group&&active(time).some(([type])=>includes(group,type));}

  function apply(item,time,damage,{forced=false,cost=false,sourceSpi,baseHit=.90,source,controlResist=0,controlDuration=0,dotMultiplier=1}={}){
    const type=conditionType(item.type),def=conditions[type];
    if(!Object.hasOwn(conditions,type)||!Number.isFinite(item.duration)||item.duration<=0)return 'invalid';
    if(immuneTo(type,time)||!forced&&protectedBy(time).some(([group])=>includes(group,type)))return 'immune';
    const streak=!forced&&!cost&&hardControl(type)?controlStreakAt(controlHistory,type,time):null;
    if(streak?.immuneUntil>time)return 'immune';
    const family=cost||streak?null:statusFamily(type,def);
    const factor=streak?(streak.hits.length?.5:1):statusDiminishing(history,family,time);
    const baseChance=sourceSpi===undefined?resistChance():1-statusHitChance(baseHit,sourceSpi,spirit())+bonusResistance();
    const chance=Math.min(1,baseChance+temporaryResistance(time)+(def.control?controlResist:0));
    if(!forced&&(factor===0||chance>0&&random()<chance))return 'immune';
    const reduction=def.control?(passives().controlResist??0):def.dot?(passives().dotResist??0):0;
    const combined=1-(1-reduction)*(1-resistance());
    const duration=cost?item.duration:Math.round(item.duration*(forced?1:factor)*(1-Math.min(.65,combined))*(def.control?(1-controlDuration):1));
    if(duration<=0)return 'immune';
    const amount=def.dot?Math.max(1,Math.round(damage*(item.factor??1)*dotMultiplier)):0;
    const next={value:Math.max(0,Math.min(1,item.value??1)),damage:amount,weight:item.weight??0,
      stackMode:item.stackMode,maxStacks:item.maxStacks,source,cost,label:item.label,duration,until:time+duration};
    if(streak&&!recordControlStreak(controlHistory,type,time,streak.hits)){
      effects.delete(type);
      return 'immune';
    }
    if(!canApplyCondition(effects,type,next,time))return 'kept';
    const until=storeCondition(effects,type,next,time);
    statusDiminishing(history,family,time,until);
    return 'applied';
  }

  function respond(counter,time){
    const cleared=[];
    for(const [type] of active(time)){
      if(counter.cleanse&&includes(counter.cleanse,type)){
        effects.delete(type);cleared.push(type);
        if(cleared.length>=counter.cleanseLimit)break;
      }
    }
    if(counter.ward)wards.set(counter.ward,Math.max(time+counter.duration,wards.get(counter.ward)??0));
    return cleared;
  }

  function advance(time,damage){
    advanceConditions(effects,time,(type,entry)=>damage(type,entry.damage,entry.source));
    for(const [group,until] of wards)if(until<=time)wards.delete(group);
  }

  const maps=[effects,wards,history,controlHistory];
  return {value,can,active,protectedBy,controlImmunities,wouldCleanse,apply,respond,advance,
    travelState:()=>maps.map(map=>new Map(map)),
    enterFromTravel(state){maps.forEach((map,index)=>{map.clear();for(const [key,value] of state[index])map.set(key,value);});},
    clearProtection(){wards.clear();},
    clear(){effects.clear();wards.clear();history.clear();controlHistory.clear();}};
}

