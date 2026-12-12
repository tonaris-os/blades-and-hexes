import { trialDate,trialFloors,trialReward,trialSweepReward } from './map-trial-tower.js';

export function mountTrialTower({loot,available,start,leave}){
  const byId=id=>document.getElementById(id);
  const panel=byId('trial-tower-dialog'),select=byId('trial-floor'),status=byId('trial-status'),sweep=byId('trial-sweep');
  if(!panel)return {open(){},update(){}};
  const readout=byId('trial-live');
  function paint(preferred){
    const {highestFloor,sweptDate}=loot.trialTower;
    select.replaceChildren(...Array.from({length:Math.min(trialFloors,highestFloor+1)},(_,i)=>
      new Option('第 '+(i+1)+' 層'+(i<highestFloor?' · 已通關':''),String(i+1))));
    select.value=String(Math.min(select.options.length,preferred||highestFloor+1));
    byId('trial-best').textContent='最高通關 '+highestFloor+' / '+trialFloors+' 層 · 每層 60 秒';
    sweep.disabled=!highestFloor||sweptDate===trialDate(loot.now());
    const reward=trialSweepReward(highestFloor);
    sweep.textContent=sweptDate===trialDate(loot.now())?'今日已掃蕩':'免費掃蕩 · '+reward.gold+' 潮紋幣／'+reward.items.enchant_dust+' 強化粉末';
    preview();
  }
  function preview(){
    const floor=Number(select.value),reward=trialReward(floor);
    byId('trial-reward').textContent=floor<=loot.trialTower.highestFloor?'此層首通獎勵已領取。':
      '首通獎勵 '+reward.gold+' 潮紋幣、'+reward.items.enchant_dust+' 強化粉末、秘術沙漏'+(floor%10?'':'與守關首領獎勵')+'。';
  }
  function open(message=''){
    if(!available())return;
    paint();status.textContent=message;
    if(!panel.open)panel.showModal();
  }
  byId('trial-open').addEventListener('click',()=>open());
  select.addEventListener('change',preview);
  byId('trial-start').addEventListener('click',()=>{
    status.textContent='';
    if(start(Number(select.value)))panel.close();
    else status.textContent='目前無法開始試煉。';
  });
  sweep.addEventListener('click',()=>{
    const result=loot.sweepTrialTower();
    paint(Number(select.value));
    status.textContent=result.status==='success'?'掃蕩獎勵已發放。':result.status==='already'?'今日已掃蕩。':'未能結算，請再試一次。';
  });
  byId('trial-exit').addEventListener('click',leave);
  return {open,update(floor,seconds,remaining){
    readout.hidden=!floor;
    if(floor){
      const label=byId('trial-live-text'),text='試煉 '+floor+' / '+trialFloors+' 層 · '+seconds+' 秒 · 剩餘 '+remaining;
      if(label.textContent!==text)label.textContent=text;
    }
  }};
}
