import { linkedCarriageStations,stationFare } from './map-carriage-stations.js';
import { departureAt,transportModes,vehicleRoutes } from './map-transport-routes.js';

const byId=id=>document.getElementById(id);
export const charterSurcharge=25;
const errors={locked:'先步行靠近目的地驛站，才能購票。',funds:'潮紋幣不足。',storage:'存檔失敗，車資未扣除。',
  road:'目前找不到可行駛的路線。',busy:'請靠近站點或登船口。',red:'港務守衛攔下了紅名旅客。可走陸橋或向野外走私船長買票。',
  permit:'前往高危地區需要 Lv.25 或遠征通行證。'};

export function mountCarriageUI({loot,world,ready,board,discount,rule,walk,visitVillage}){
  const dialog=byId('carriage-dialog'), stations=byId('carriage-stations'), button=byId('travel-board');
  const charter=byId('travel-charter'), status=byId('carriage-order');
  const village=byId('travel-village');
  let kind, origin, routes, selection, timer;

  function refreshQuote(){
    const route=selection;
    if(!route)return;
    const scheduled=kind==='ship';
    const fare=discount(route.fare);
    const locked=rule(route),wait=Math.ceil((departureAt(Date.now())-Date.now())/1000);
    byId('carriage-wallet').textContent=loot.wallet.toLocaleString('zh-TW')+' 枚潮紋幣';
    byId('carriage-fare').textContent=world(route.to).name+' · '+fare+' 枚潮紋幣';
    byId('carriage-lock-note').textContent=errors[locked]??(scheduled?'下一班 '+Math.max(0,wait)+' 秒後開航。':
      kind==='airship'?'起飛後可預約在中途浮空棧台離船。':'');
    button.textContent=scheduled?'買票登上甲板':kind==='carriage'?'付費搭乘馬車':'買票登船';
    button.disabled=Boolean(locked)||loot.wallet<fare;
    charter.hidden=!scheduled;
    charter.textContent='包船開航 · '+(fare+charterSurcharge)+' 枚';
    charter.disabled=Boolean(locked)||loot.wallet<fare+charterSurcharge;
  }
  function select(route){
    selection=route;status.textContent='';
    for(const entry of stations.querySelectorAll('button'))entry.setAttribute('aria-pressed',String(entry.dataset.station===route.to));
    refreshQuote();
  }
  function book(booking){
    if(!selection||!ready(kind)){status.textContent=errors.busy;return;}
    const result=board(selection,booking);
    if(result==='success'){dialog.close();return;}
    status.textContent=errors[result]??errors.busy;
    refreshQuote();
  }
  button.addEventListener('click',()=>book('scheduled'));
  charter.addEventListener('click',()=>book('charter'));
  byId('travel-walk').addEventListener('click',()=>{dialog.close();if(selection)walk(selection.to);});
  village?.addEventListener('click',()=>{dialog.close();visitVillage?.();});
  dialog.addEventListener('close',()=>clearInterval(timer));
  return {open(id,service,npc,recommended){
    if(dialog.open||!ready(service))return false;
    origin=id;kind=service;
    if(village)village.hidden=origin!=='core-harbor'||kind!=='carriage'||!visitVillage;
    routes=kind==='carriage'?linkedCarriageStations(origin).map(to=>({kind,from:origin,to,fare:stationFare(origin,to)})):
      vehicleRoutes(origin,kind);
    if(!routes.length)return false;
    byId('travel-agent').textContent=[npc.name,npc.title,npc.origin].filter(Boolean).join(' · ');
    byId('travel-walk').hidden=Boolean(world(origin).transit);
    byId('carriage-title').textContent=transportModes[kind].name;
    stations.replaceChildren(...routes.map(({to},index)=>{
      const route=routes[index], entry=document.createElement('button'), ordinal=document.createElement('b');
      const label=document.createElement('span'), restriction=document.createElement('small');
      entry.type='button';entry.dataset.station=to;ordinal.textContent=String(index+1).padStart(2,'0');
      label.textContent=world(to).name;restriction.textContent=rule(route)==='locked'?'未探索':discount(route.fare)+' 枚';
      entry.addEventListener('click',()=>select(route));entry.append(ordinal,label,restriction);
      return entry;
    }));
    select(routes.find(route=>route.to===recommended)??routes.find(route=>!rule(route))??routes[0]);
    dialog.showModal();
    clearInterval(timer);
    if(kind==='ship')timer=setInterval(refreshQuote,1000);
    return true;
  }};
}
