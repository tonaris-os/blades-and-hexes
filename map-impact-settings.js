export const impactSettingsKey='xuanchao-melee-impact-v1';

export function cleanImpactMode(value){
  return value==='off'||value==='sparks'?value:'full';
}

export function mountImpactSettings(input,storage,onChange){
  let value='full';
  try{value=cleanImpactMode(storage?.getItem(impactSettingsKey));}catch{ /* Use the default for this session. */ }
  if(input){
    input.value=value;
    input.addEventListener('change',()=>{
      value=cleanImpactMode(input.value);
      onChange(value);
      try{storage?.setItem(impactSettingsKey,value);}catch{ /* Keep the change for this session. */ }
    });
  }
  return {get value(){return value;}};
}
