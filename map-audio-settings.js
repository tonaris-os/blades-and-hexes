export const audioSettingsKey='xuanchao-audio-v1';
const volume=(value,fallback)=>typeof value==='number'&&Number.isFinite(value)?Math.min(1,Math.max(0,value)):fallback;
export function cleanAudioSettings(raw){
  return {bgm:volume(raw?.bgm,.35),sfx:volume(raw?.sfx,.73),bgmMuted:raw?.bgmMuted===true,sfxMuted:raw?.sfxMuted===true};
}
export function loadAudioSettings(storage){
  try{return cleanAudioSettings(JSON.parse(storage?.getItem(audioSettingsKey)??'null'));}
  catch{return cleanAudioSettings();}
}
export function mountAudioSettings(audio,storage){
  let state=loadAudioSettings(storage);
  audio.setSettings(state);
  const status=document.getElementById('audio-settings-status');
  const save=()=>{
    try{storage?.setItem(audioSettingsKey,JSON.stringify(state));status.textContent='';}
    catch{status.textContent='本次音量已套用，存檔未成功。';}
  };
  for(const kind of ['bgm','sfx']){
    const input=document.getElementById('audio-'+kind),muted=document.getElementById('audio-'+kind+'-mute');
    const readout=document.getElementById('audio-'+kind+'-value'),key=kind+'Muted';
    input.value=String(Math.round(state[kind]*100));readout.value=input.value+'%';
    muted.checked=state[key];
    input.addEventListener('input',()=>{
      state={...state,[kind]:Number(input.value)/100};
      readout.value=input.value+'%';audio.setSettings(state);
    });
    input.addEventListener('change',save);
    muted.addEventListener('change',()=>{state={...state,[key]:muted.checked};audio.setSettings(state);save();});
  }
}

