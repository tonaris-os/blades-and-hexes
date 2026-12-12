import { legendaryChoiceBox } from './map-handover-events.js';
import { lootItems } from './map-loot-catalog.js';

const number=n=>Math.round(n).toLocaleString('zh-TW');
const tabs={activity:'每日活躍',celebration:'七日遠征',power:'戰力里程碑'};
const element=(tag,text)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
};
const rewardText=reward=>[
  ...(reward.gold?[number(reward.gold)+' 潮紋幣']:[]),
  ...Object.entries(reward.items).map(([id,count])=>lootItems[id].name+' ×'+count),
].join(' · ');

export function mountHandoverEvents({loot,roleAt,beforeOpen,changed,available}){
  const dialog=document.getElementById('handover-events');
  const launch=document.getElementById('handover-open');
  const navigation=dialog.querySelector('nav'), list=dialog.querySelector('.handover-list');
  const summary=dialog.querySelector('.handover-summary'), status=dialog.querySelector('[role=status]');
  let group='activity',stamp='',timer;
  launch.hidden=!available;
  for(const [id,label] of Object.entries(tabs)){
    const tab=element('button',label);
    tab.type='button';tab.dataset.eventGroup=id;
    tab.addEventListener('click',()=>{group=id;status.textContent='';render(true);});
    navigation.append(tab);
  }

  function claim(row,day){
    const result=loot.claimHandover(group,row.id,day);
    status.textContent=result.status==='success'?'已領取 '+rewardText(result.reward)+(result.title?' · 稱號「'+result.title+'」':'')+'。':
      {already:'獎勵已領取。',expired:'每日活躍已刷新，請重新確認進度。',locked:'尚未達成領取條件。',storage:'無法儲存，請再試一次。'}[result.status]??'目前無法入帳。';
    if(result.status==='success')changed();
    render(true);
  }

  function choice(){
    const role=roleAt(), box=element('section'), select=element('select');
    select.setAttribute('aria-label','傳說裝備自選');
    for(const gear of loot.handoverGearChoices(role.id))select.add(new Option(gear.name,gear.id));
    const use=element('button','開啟傳說裝備自選箱');
    use.type='button';
    use.addEventListener('click',()=>{
      const selected=select.selectedOptions[0]?.text;
      const result=loot.redeemHandoverGear(role.id,select.value);
      status.textContent=result.status==='success'?'已獲得 '+selected+(result.overflow?'，請至倉庫暫存區領取。':'。'):'無法開箱，請確認背包中有自選箱。';
      if(result.status==='success')changed();
      render(true);
    });
    box.className='handover-choice';box.append(select,use);
    return box;
  }

  function render(force=false){
    if(!dialog.open)return;
    const view=loot.handover();
    const key=[group,loot.revision,view.state.daily.at,view.day].join('/');
    if(!force&&key===stamp)return;
    stamp=key;
    for(const tab of navigation.children)tab.setAttribute('aria-pressed',String(tab.dataset.eventGroup===group));
    summary.replaceChildren();
    if(group==='activity'){
      const points=view.state.daily.points;
      const progress=element('progress');
      progress.max=100;progress.value=points;progress.setAttribute('aria-label','每日活躍度');
      summary.append(element('b',points+' / 100 點'),progress,element('p','每日 08:00 重置。領取每日任務獎勵 +25、精英 +5、強化成功 +10、每 5 份村民收成 +1。'));
    }else if(group==='celebration'){
      summary.append(element('p','已解鎖第 '+view.day+' 天。每日 08:00 開放新目標。'));
      if(loot.countItem(legendaryChoiceBox)>0)summary.append(choice());
    }else summary.append(element('p','達成後可領取永久稱號與潮紋幣。'));
    list.replaceChildren(...view[group].map(row=>{
      const cell=element('article'), heading=element('strong',
        group==='activity'?row.id+' 點活躍寶箱':group==='celebration'?'第 '+row.id+' 天':number(row.id)+' CP · '+row.title);
      const button=element('button',row.claimed?'已領取':row.locked?'尚未開放':'領取獎勵');
      button.type='button';button.dataset.eventClaim=row.id;button.disabled=row.claimed||!row.ready;
      button.addEventListener('click',()=>claim(row,view.state.daily.at));
      cell.append(heading);
      if(row.goals)cell.append(element('p',row.goals.map(step=>step.label+' '+number(Math.min(step.done,step.count))+'／'+number(step.count)).join(' · ')));
      cell.append(element('p',rewardText(row.reward)),button);
      return cell;
    }));
  }

  function open(tab='activity'){
    if(!available)return;
    group=Object.hasOwn(tabs,tab)?tab:'activity';
    beforeOpen();status.textContent='';
    if(!dialog.open){
      dialog.showModal();
      timer=setInterval(render,1000);
    }
    render(true);
  }
  launch.addEventListener('click',()=>open());
  dialog.addEventListener('close',()=>clearInterval(timer));
  return {open,render};
}

