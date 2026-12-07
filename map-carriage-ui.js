import { carriageStationIds,stationFare } from './map-carriage-stations.js';

const byId=id=>document.getElementById(id);
const errors={locked:'先步行靠近目的地驛站，才能搭乘快車。',funds:'潮紋幣不足。',
  storage:'存檔失敗。車資保持原狀。',road:'目前沒有可通行的商隊道路。',busy:'目前無法上車。'};

export function mountCarriageUI({loot,world,ready,start,fare=stationFare}){
  const dialog=byId('carriage-dialog'), stations=byId('carriage-stations'), express=byId('carriage-express');
  const caravan=byId('carriage-free'), status=byId('carriage-order'), note=byId('carriage-fare');
  let origin, target;
  function render(){
    const known=new Set(loot.unlockedStations), fee=fare(origin,target);
    const destination=world(target);
    byId('carriage-wallet').textContent=loot.wallet.toLocaleString('zh-TW')+' 枚潮紋幣';
    stations.replaceChildren(...carriageStationIds.map((id,index)=>{
      const button=document.createElement('button'), ordinal=document.createElement('b'), text=document.createElement('span'), state=document.createElement('small');
      button.type='button';button.dataset.station=id;button.setAttribute('aria-pressed',String(target===id));
      button.disabled=id===origin;ordinal.textContent=String(index+1).padStart(2,'0');
      text.textContent=world(id).name;state.textContent=id===origin?'本站':known.has(id)?'已解鎖':'未探索';
      button.addEventListener('click',()=>{target=id;status.textContent='';render();stations.querySelector('[aria-pressed=true]')?.focus();});
      button.append(ordinal,text,state);
      return button;
    }));
    note.textContent=destination.name+' · 快車 '+fee+' 枚 · 巡迴免費';
    express.disabled=!known.has(target)||loot.wallet<fee;caravan.disabled=false;
    byId('carriage-lock-note').textContent=known.has(target)?'':'此站可免費搭乘抵達。下車後步行靠近站牌，可解鎖快車。';
  }
  function book(mode){
    if(!ready())return;
    const answer=start(origin,target,mode);
    if(answer==='success'){dialog.close();return;}
    status.textContent=errors[answer]??errors.busy;
    render();
  }
  express.addEventListener('click',()=>book('express'));
  caravan.addEventListener('click',()=>book('free'));
  return {open(id){
    if(dialog.open||!ready())return false;
    origin=id;
    const index=carriageStationIds.indexOf(id);
    target=carriageStationIds[index+1]??carriageStationIds[index-1];
    status.textContent='';render();dialog.showModal();return true;
  }};
}

