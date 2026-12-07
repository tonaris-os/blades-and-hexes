const tables={
  greatsword:['sweep','run','sweep','leap','chop','sweep','brace','sweep','charge','brace'],
  samurai:['thrust','draw','run','sweep','draw','thrust','charge','backstep','sweep','draw'],
  knight:['throw','guard','pull','rally','chop','run','guard','sweep','rally','brace'],
  taoist:['invoke','seal','invoke','throw','seal','sweep','invoke','seal','brace','chant'],
  hexer:['curse','offer','curse','invoke','curse','offer','brace','curse','offer','chant'],
  mage:['invoke','sky','thrust','seal','thrust','invoke','chant','sky','brace','charge'],
  priest:['prayer','invoke','brace','sky','thrust','seal','prayer','rally','prayer','invoke'],
  alchemist:['throw','seal','brace','throw','throw','seal','drink','throw','charge','drink'],
  archer:['aim','aim','sky','aim','flurry','aim','backstep','aim','charge','flurry'],
  berserker:['leap','sky','flurry','throw','flurry','leap','rally','sweep','brace','chop'],
  ninja:['blink','throw','seal','flurry','blink','throw','backstep','thrust','charge','flurry'],
};
export const castChoreography=Object.freeze(Object.fromEntries(Object.entries(tables).map(([role,clips])=>[role,Object.freeze(clips)])));

const labels={
  sweep:'轉肩橫斬',run:'蹬地疾衝',leap:'蹲蓄跳劈',chop:'抬肩重擊',brace:'沉胯架勢',
  charge:'收勢蓄力',thrust:'弓步突刺',draw:'扶鞘拔刀',backstep:'蹬地撤步',
  throw:'轉肩投擲',guard:'沉胯舉盾',pull:'踏步甩鏈回拉',rally:'張胸戰吼',
  invoke:'引勢升手',seal:'沉肘定印',chant:'收手引氣',curse:'舉骨下咒',offer:'托缽前推',
  sky:'仰身朝天施放',prayer:'收手祈禱伸展',drink:'屈肘飲劑',aim:'開弓定瞄',
  flurry:'連擊換重心',blink:'壓身遁影',
};
export const castMotionName=clip=>labels[clip];

export function castMotionOf(role,skill){
  const slot=Number(skill?.id?.split('-').at(-1))-1;
  return castChoreography[role?.id??role]?.[slot];
}
