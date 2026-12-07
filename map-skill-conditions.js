export const conditions = {
  weaken:{name:'虛弱', detail:'攻擊力降低', color:'#cbb0fa', glyph:'down'},
  fracture:{name:'破甲', detail:'護甲降低', color:'#ffbc82', glyph:'broken'},
  brokenGuard:{name:'破招易傷', detail:'承傷提高', color:'#ffcf75', glyph:'broken'},
  exposed:{name:'易傷', detail:'承傷提高', color:'#fab3ff', glyph:'broken'},
  slow:{name:'減速', detail:'移速降低', color:'#a8e6ff', glyph:'hourglass'},
  blind:{name:'致盲', detail:'使攻擊有機率落空', color:'#c1b4e8', glyph:'blind'},
  root:{name:'定身', detail:'禁止移動', color:'#9ed7ff', glyph:'anchor', control:'move'},
  disarm:{name:'繳械', detail:'禁止普攻', color:'#ff746e', glyph:'brokenBlade', control:'melee'},
  silence:{name:'沉默', detail:'禁止施法', color:'#e2aafa', glyph:'silence', control:'skill'},
  stagger:{name:'暈眩', detail:'禁止移動與攻擊', color:'#ffe892', glyph:'star', control:'all'},
  fear:{name:'恐懼', detail:'暫時無法移動及行動', color:'#df9bf5', glyph:'alert', control:'all'},
  confusion:{name:'混亂', detail:'暫時無法施法', color:'#f09edf', glyph:'silence', control:'skill'},
  petrify:{name:'石化', detail:'禁止移動與攻擊', color:'#ddd9c7', glyph:'crystal', control:'all'},
  poison:{name:'中毒', detail:'每秒扣血', color:'#bcf18b', glyph:'drop', dot:true},
  bleed:{name:'出血', detail:'每秒扣血', color:'#ff8b9a', glyph:'drops', dot:true},
  burn:{name:'灼燒', detail:'每秒扣血', color:'#fda378', glyph:'flame', dot:true},
  antiheal:{name:'禁療', detail:'所受治療降低', color:'#ff9cba', glyph:'mend'},
  taunt:{name:'嘲諷', detail:'強制敵人維持仇恨', color:'#ffbe6a', glyph:'alert'},
  backlash:{name:'過載', detail:'承傷提高', color:'#f4a397', glyph:'bolt'},
};

const effect=(type,duration,value=1)=>({type,duration,value});
const dot=(type,duration,factor)=>({type,duration,value:1,factor});

// Slots are stable skill IDs. Existing status definitions remain the default.
const additions = {
  'greatsword-cast-2':[effect('disarm',1200)],
  'greatsword-cast-5':[effect('fracture',5000,.22)],
  'samurai-cast-2':[effect('stagger',650)],
  'samurai-cast-3':[effect('fracture',4800,.24)],
  'samurai-cast-4':[dot('bleed',4000,.08)],
  'samurai-cast-5':[dot('bleed',3000,.12)],
  'knight-cast-1':[effect('disarm',1200)],
  'knight-cast-5':[effect('stagger',1250)],
  'taoist-cast-1':[effect('weaken',4500,.17)],
  'taoist-cast-4':[effect('silence',1800)],
  'taoist-cast-5':[effect('root',1250),{type:'stagger',duration:0}],
  'hexer-cast-1':[effect('antiheal',6500,.30)],
  'hexer-cast-2':[effect('antiheal',6000,.45)],
  'hexer-cast-6':[effect('blind',4500,.26)],
  'hexer-cast-9':[effect('silence',1700)],
  'mage-cast-2':[dot('burn',5000,.15)],
  'mage-cast-3':[effect('silence',1550)],
  'mage-cast-4':[effect('root',1750),{type:'stagger',duration:0}],
  'priest-cast-2':[effect('weaken',5000,.20)],
  'priest-cast-4':[effect('silence',1700)],
  'priest-cast-5':[effect('antiheal',5000,.28)],
  'alchemist-cast-1':[effect('fracture',6000,.25),{type:'exposed',duration:0}],
  'alchemist-cast-2':[effect('petrify',1150)],
  'alchemist-cast-8':[effect('root',1300),{type:'stagger',duration:0}],
  'archer-cast-1':[effect('fracture',4500,.18)],
  'archer-cast-2':[effect('root',1450),{type:'stagger',duration:0}],
  'archer-cast-4':[effect('blind',3600,.23)],
  'berserker-cast-2':[effect('stagger',800)],
  'berserker-cast-3':[effect('weaken',5000,.19)],
  'berserker-cast-4':[dot('bleed',4000,.17)],
  'ninja-cast-1':[effect('blind',3500,.22)],
  'ninja-cast-2':[effect('blind',4200,.30)],
  'ninja-cast-4':[dot('bleed',4500,.16)],
  'ninja-cast-8':[effect('antiheal',6500,.40)],
};

const costs = {
  'berserker-cast-3':effect('backlash',2600,.20),
};

const styleByDot={poison:'poison',bleed:'bleed',burn:'emberCoat'};
const colorsByDot={poison:'#b7eb7b',bleed:'#ff869b',burn:'#ff9a65'};

export function skillConditions(skill) {
  const entries=new Map();
  if(skill.debuff){
    const {type,value,duration,slow}=skill.debuff;
    entries.set(type,effect(type,duration,value));
    if(slow)entries.set('slow',effect('slow',duration,slow));
  }
  if(skill.dot){
    const type=skill.dotStyle?'burn':'poison';
    entries.set(type,{...dot(type,skill.dot.duration,skill.dot.factor),color:skill.dot.color});
  }
  if(skill.stagger)entries.set('stagger',effect('stagger',skill.stagger));
  if(skill.taunt)entries.set('taunt',effect('taunt',skill.taunt));
  for(const item of [...(additions[skill.id]??[]),...(skill.conditions??[])]){
    if(item.duration===0)entries.delete(item.type);
    else entries.set(item.type,{value:1,...item,rankScale:1+((skill.rank??1)-1)*.06});
  }
  return [...entries.values()].map(item=>conditions[item.type].dot?{
    ...item,style:styleByDot[item.type],color:item.color??colorsByDot[item.type],
  }:item);
}

const luckyConditions={
  'greatsword-cast-1':dot('bleed',3000,.10),
  'archer-cast-1':dot('bleed',3000,.10),
  'alchemist-cast-2':dot('burn',3000,.10),
  'ninja-cast-1':dot('poison',3000,.10),
};

export function skillLuckyCondition(skill){
  const item=luckyConditions[skill.id];
  return item&&{...item,chance:.04,style:styleByDot[item.type],color:colorsByDot[item.type]};
}

export function skillBacklash(skill) {return costs[skill.id];}

export function describeCondition(entry) {
  const def=conditions[entry.type], seconds=entry.duration/1000;
  if(def.dot)return def.name+' · 每秒扣血，'+seconds+' 秒';
  const amount=entry.value<1?' '+Math.round(entry.value*100)+'%':'';
  const description=def.detail+amount;
  return def.name+' · '+description+'，'+seconds+' 秒';
}

