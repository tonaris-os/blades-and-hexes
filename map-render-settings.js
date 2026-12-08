export const renderSettingsKey='xuanchao-render-settings-v1';
export const idleRenderDelayMs=45_000;
export const lowPowerDprLimit=1.25;

export function mountRenderSettings(fps,lowPower,storage,{coarse,onChange}){
  let stored;
  try{stored=JSON.parse(storage?.getItem(renderSettingsKey)??'null');}catch{ /* Use device defaults. */ }
  let fpsCap=stored?.fpsCap===30||stored?.fpsCap===60?stored.fpsCap:coarse?30:60;
  let lowPowerRender=typeof stored?.lowPowerRender==='boolean'?stored.lowPowerRender:coarse;
  fps.value=String(fpsCap);
  lowPower.checked=lowPowerRender;
  function save(){
    try{storage?.setItem(renderSettingsKey,JSON.stringify({fpsCap,lowPowerRender}));}catch{ /* Keep session settings. */ }
    onChange();
  }
  fps.addEventListener('change',()=>{
    fpsCap=fps.value==='30'?30:60;
    save();
  });
  lowPower.addEventListener('change',()=>{
    lowPowerRender=lowPower.checked;
    save();
  });
  return {get fpsCap(){return fpsCap;},get lowPowerRender(){return lowPowerRender;}};
}

export function effectiveRenderFps(configured,automatic,inactiveMs,powerIdle){
  return powerIdle||automatic&&inactiveMs>=idleRenderDelayMs?15:configured;
}

export function renderFrameDue(now,lastRenderFrame,fps,credit=0){
  return now-lastRenderFrame+credit>=1000/fps-1.5;
}

export function advanceIdleRenderCredit(elapsed,credit){
  const interval=1000/15, drift=elapsed+credit-interval;
  // Carry sub-frame quantization without catching up missed renders after a stall.
  return Number.isFinite(drift)&&drift<interval?drift:0;
}

