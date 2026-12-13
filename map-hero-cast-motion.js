const tables={
  taoist:['invoke','seal','invoke','throw','seal','sweep','invoke','seal','brace','chant'],
  hexer:['curse','offer','curse','invoke','curse','offer','brace','curse','offer','chant'],
  mage:['invoke','sky','thrust','seal','thrust','invoke','chant','sky','brace','charge'],
};
export const castChoreography=Object.freeze(Object.fromEntries(Object.entries(tables).map(([role,clips])=>[role,Object.freeze(clips)])));

const labels={
  rise:'反手昇龍斬',sweep:'轉肩橫斬',run:'蹬地疾衝',leap:'蹲蓄跳劈',chop:'抬肩重擊',brace:'沉胯架勢',
  charge:'收勢蓄力',thrust:'弓步突刺',draw:'扶鞘拔刀',backstep:'蹬地撤步',
  throw:'轉肩投擲',guard:'沉胯舉盾',pull:'踏步甩鏈回拉',rally:'張胸戰吼',
  invoke:'引勢升手',seal:'沉肘定印',chant:'收手引氣',curse:'舉骨下咒',offer:'托缽前推',
  sky:'仰身朝天施放',prayer:'收手祈禱伸展',drink:'屈肘飲劑',aim:'開弓定瞄',
  flurry:'連擊換重心',blink:'壓身遁影',
};
export const castMotionName=clip=>labels[clip];

const meleeBeats={
  'berserker-atk-1':['axeLeft','axeCross'],
  'berserker-atk-2':['axeLeft','axeRight','axeCross'],
  'berserker-atk-3':['axeRight','axeCross'],
  'berserker-atk-4':['axeCross'],
  'berserker-atk-6':['axeLeft','axeRight','axeLeft','axeRight','axeCross'],
  'berserker-atk-7':['axeCross'],
  'greatsword-atk-1':['sweep','rise','chop'],
  'greatsword-atk-2':['thrust','rise'],
  'greatsword-atk-3':['sweep','rise','sweep','rise'],
  'greatsword-atk-5':['chop'],
  'greatsword-atk-7':['sweep','rise','sweep','rise','sweep','rise','sweep','rise','chop'],
};

export function meleeCastPose(motion,time){
  const beats=meleeBeats[motion?.spec?.id];
  if(!beats)return null;
  const interval=motion.hitInterval;
  const index=Math.max(0,Math.min(beats.length-1,Math.floor((time-motion.releaseAt+interval*.45)/interval)));
  const contact=motion.releaseAt+index*interval;
  const frame=time<contact?Math.max(0,Math.min(3,Math.floor(4+(time-contact)*8/interval))):
    Math.min(7,4+Math.floor((time-contact)*8/interval));
  const leap=motion.clip==='leap'?180:beats.length===9&&index===beats.length-1?interval*.45:0;
  const airborne=leap>0&&time>contact-leap&&time<contact;
  const lift=airborne?Math.sin(Math.PI*(contact-time)/leap)*15:0;
  return {beat:beats[index],frame,lift};
}

export function castMotionOf(role,skill){
  const slot=Number(skill?.id?.split('-').at(-1))-1;
  if(skill?.id?.startsWith('knight-atk-'))return ['throw','pull','leap','run','sweep','sweep','sweep'][slot];
  if(skill?.id?.startsWith('knight-sup-'))return ['guard','guard','rally','rally','brace','run','brace'][slot];
  if(skill?.id?.startsWith('priest-atk-'))return ['sky','seal','thrust','invoke','seal','invoke','sky'][slot];
  if(skill?.id?.startsWith('priest-sup-'))return ['prayer','brace','rally','prayer','prayer','invoke','brace'][slot];
  if(skill?.id?.startsWith('archer-atk-'))return ['aim','aim','aim','aim','sweep','aim','sky'][slot];
  if(skill?.id?.startsWith('archer-sup-'))return ['backstep','charge','aim','guard','invoke','aim','backstep'][slot];
  if(skill?.id?.startsWith('alchemist-atk-'))return ['seal','invoke','run','throw','seal','seal','seal'][slot];
  if(skill?.id?.startsWith('alchemist-sup-'))return ['brace','charge','drink','seal','drink','invoke','brace'][slot];
  if(skill?.id?.startsWith('ninja-atk-'))return ['run','invoke','throw','blink','flurry','throw','run'][slot];
  if(skill?.id?.startsWith('ninja-sup-'))return ['backstep','charge','seal','invoke','seal','prayer','guard'][slot];
  if(skill?.id?.startsWith('mage-atk-'))return ['aim','sky','invoke','seal','invoke','flurry','sky'][slot];
  if(skill?.id?.startsWith('mage-sup-'))return ['brace','charge','invoke','run','seal','guard','seal'][slot];
  if(skill?.id?.startsWith('jester-atk-'))return ['throw','pull','sweep','aim','leap','flurry','sky'][slot];
  if(skill?.id?.startsWith('jester-sup-'))return ['backstep','charge','blink','invoke','prayer','seal','brace'][slot];
  if(skill?.id?.startsWith('berserker-atk-'))return ['chop','sweep','run','leap','chop','flurry','leap'][slot];
  if(skill?.id?.startsWith('berserker-sup-'))return ['brace','rally','run','rally','brace','brace','guard'][slot];
  if(skill?.id?.startsWith('greatsword-atk-'))return ['chop','thrust','sweep','rise','leap','chop','sweep'][slot];
  if(skill?.id?.startsWith('greatsword-sup-'))return ['brace','charge','run','rally','prayer','brace','brace'][slot];
  if(skill?.id?.startsWith('samurai-atk-'))return ["draw","blink","sweep","thrust","blink","draw","chop"][slot];
  if(skill?.id?.startsWith('samurai-sup-'))return ["guard","brace","charge","brace","chant","rally","guard"][slot];
  return castChoreography[role?.id??role]?.[slot];
}

const unit=value=>Math.max(0,Math.min(1,value));
export const strokeEase=value=>1-(1-unit(value))**3;
const smooth=value=>{const t=unit(value);return t*t*(3-2*t);};

export function heroActionAt(now,cast,strike){
  if(cast&&now>=cast.time&&now<cast.lock)return cast;
  if(strike&&now>=strike.time&&now<strike.ends)return strike;
  return null;
}

export function heroActionPhase(action,now){
  if(!action)return null;
  const start=action.time, end=action.lock??action.ends;
  if(now<start||now>=end)return null;
  const release=action.releaseAt;
  const activeUntil=action.activeUntil??release+(end-release)*(32/72);
  if(now<release){const t=unit((now-start)/Math.max(1,release-start));return {stage:'anticipation',t,prep:smooth(t),swing:0,settle:0};}
  if(now<activeUntil){const t=unit((now-release)/Math.max(1,activeUntil-release));return {stage:'active',t,prep:1,swing:strokeEase(t),settle:0};}
  const t=unit((now-activeUntil)/Math.max(1,end-activeUntil));
  return {stage:'recovery',t,prep:1,swing:1,settle:smooth((t-.24)/.76)};
}
