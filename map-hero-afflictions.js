import { conditions } from './map-skill-conditions.js';
import { preferStatus, statusDiminishing, statusFamily, statusHitChance } from './map-combat-mechanics.js';

const groups={
  control:['root','disarm','silence','stagger','petrify','fear','confusion'],
  wounds:['poison','bleed','burn'],
  mobility:['root','slow'],
  ward:['root','silence'],
};
const includes=(group,type)=>group==='all'||groups[group]?.includes(type);

const counters = {
  'priest-cast-9':{cleanse:'all',ward:'control',duration:2500,emergency:true},
  'taoist-cast-10':{cleanse:'wounds'},
  'taoist-cast-9':{ward:'control',duration:2500},
  'knight-cast-2':{ward:'control',duration:3000},
  'knight-cast-7':{ward:'control',duration:2200},
  'samurai-cast-10':{cleanse:'all'},
  'mage-cast-9':{ward:'ward',duration:3000},
  'ninja-cast-3':{cleanse:'mobility',ward:'mobility',duration:1300},
  'alchemist-cast-10':{cleanse:'wounds'},
};

export const counterFor=skill=>counters[skill?.id];

export function counterDescription(counter){
  const category={all:'可淨化的負面狀態',control:'定身、繳械、沉默、暈眩、石化、恐懼與混亂',
    wounds:'中毒、出血與灼燒',mobility:'定身與減速',ward:'定身與沉默'};
  return [
    counter.cleanse?'解除'+category[counter.cleanse]:'',
    counter.ward?'免疫'+category[counter.ward]+' '+counter.duration/1000+' 秒':'',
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

export function createAfflictions(passives,resistance=()=>0,{resistChance=()=>0,bonusResistance=()=>0,spirit=()=>0,controlReduction=()=>0,random=Math.random}={}){
  const effects=new Map(), wards=new Map(), history=new Map();

  function value(type,time){
    const entry=effects.get(type);
    return entry?.until>time?entry.value:0;
  }

  function can(action,time){
    return !value('petrify',time)&&!value('stagger',time)&&!value('fear',time)&&
      !(action==='move'&&value('root',time))&&
      !(action==='melee'&&value('disarm',time))&&
      !(action==='skill'&&(value('silence',time)||value('confusion',time)));
  }

  function active(time){return [...effects].filter(([,entry])=>entry.until>time);}
  function protectedBy(time){return [...wards].filter(([,until])=>until>time);}
  function wouldCleanse(group,time){return group&&active(time).some(([type])=>includes(group,type));}

  function apply(item,time,damage,{forced=false,sourceSpi,baseHit=.90,source,controlResist=0,controlDuration=0,dotMultiplier=1}={}){
    const {type}=item, def=conditions[type];
    if(!forced&&protectedBy(time).some(([group])=>includes(group,type)))return 'immune';
    const family=statusFamily(type,def), factor=statusDiminishing(history,family,time);
    const baseChance=sourceSpi===undefined?resistChance():1-statusHitChance(baseHit,sourceSpi,spirit())+bonusResistance();
    const chance=Math.min(1,baseChance+(def.control?controlResist:0));
    if(!forced&&(factor===0||chance>0&&random()<chance))return 'immune';
    const reduction=def.control?(passives().controlResist??0):def.dot?(passives().dotResist??0):0;
    const combined=1-(1-reduction)*(1-resistance());
    const duration=Math.round(item.duration*(forced?1:factor)*(1-Math.min(.65,combined))*(def.control?(1-controlDuration)*(1-controlReduction()):1));
    const until=time+duration, previous=effects.get(type), running=previous?.until>time;
    const amount=def.dot?Math.max(1,Math.round(damage*item.factor*dotMultiplier)):0;
    const power=item.value??1;
    const next={value:power,damage:amount,weight:item.weight??0};
    if(!preferStatus(running?previous:null,next))return 'kept';
    const tied=running&&previous.damage===amount&&previous.value===power&&previous.weight===next.weight;
    effects.set(type,{...next,source,duration,until:tied?Math.max(previous.until,until):until,
      next:running?previous.next:time+1000});
    statusDiminishing(history,family,time,until);
    return 'applied';
  }

  function respond(counter,time){
    const cleared=[];
    for(const [type] of active(time)){
      if(counter.cleanse&&includes(counter.cleanse,type)){effects.delete(type);cleared.push(type);}
    }
    if(counter.ward)wards.set(counter.ward,Math.max(time+counter.duration,wards.get(counter.ward)??0));
    return cleared;
  }

  function advance(time,damage){
    for(const [type,entry] of effects){
      while(entry.damage&&entry.next<=time&&entry.next<=entry.until){
        if(damage(type,entry.damage,entry.source)===false)return;
        entry.next+=1000;
      }
      if(entry.until<=time)effects.delete(type);
    }
    for(const [group,until] of wards)if(until<=time)wards.delete(group);
  }

  return {value,can,active,protectedBy,wouldCleanse,apply,respond,advance,
    clearProtection(){wards.clear();},
    clear(){effects.clear();wards.clear();history.clear();}};
}

