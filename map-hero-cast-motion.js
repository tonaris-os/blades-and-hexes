const tables={
  knight:['throw','guard','pull','rally','leap','run','guard','sweep','rally','brace'],
  taoist:['invoke','seal','invoke','throw','seal','sweep','invoke','seal','brace','chant'],
  hexer:['curse','offer','curse','invoke','curse','offer','brace','curse','offer','chant'],
  mage:['invoke','sky','thrust','seal','thrust','invoke','chant','sky','brace','charge'],
  priest:['prayer','invoke','brace','sky','thrust','seal','prayer','rally','prayer','invoke'],
  alchemist:['throw','seal','brace','throw','throw','seal','drink','throw','charge','drink'],
  archer:['aim','aim','sky','aim','flurry','aim','backstep','aim','charge','flurry'],
  ninja:['blink','throw','seal','blink','blink','leap','backstep','thrust','charge','flurry'],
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
