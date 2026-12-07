import {
  tomeCivilizations,universalTomes,getTome,tomeMaxRank,tomeRanks,tomeUpgradeCosts,
  tomeEffectLabels,tomeEffectValue,tomeBonuses,tomeDropRates,tomeTiers,
} from './map-universal-tomes.js';
import { tomeArtElement } from './map-tome-art.js';

const byId=id=>document.getElementById(id);
const num=value=>value.toLocaleString('zh-TW');
const element=(tag,value,className)=>{
  const node=document.createElement(tag);
  if(value)node.textContent=value;
  if(className)node.className=className;
  return node;
};
const action=(label,callback)=>{
  const button=element('button',label);
  button.type='button';
  button.addEventListener('click',callback);
  return button;
};

const tomeFeedback={
  invalid:'找不到這本典籍。',known:'已收錄，重複典籍會轉為同名殘頁。',
  missing:'背包中沒有這本典籍，或尚未收錄。',unsafe:'請回到安全區裝卸典籍。',
  locked:'尚未解鎖此秘典槽。',stale:'典籍資料已更新，請重新選擇。',
  max:'已達大師圓滿。',funds:'潮紋幣不足。',pages:'同名典籍殘頁不足。',
  storage:'目前無法儲存，請重試。',
};

export function mountTomeLibrary({loot,profileAt,safeAt,beforeOpen,refresh}){
  const dialog=byId('tome-library'), tabs=byId('tome-tabs'), slots=byId('tome-slots');
  const shelf=byId('tome-shelf'), detail=byId('tome-detail'), feedback=byId('tome-feedback');
  const resonance=byId('tome-resonance'), stateLabel=byId('tome-state');
  const states=Object.entries(tomeCivilizations), tabButtons=new Map();
  let civilization='norse',selected='tyr';
  for(const [id,entry] of states){
    const button=action(entry.name,()=>{
      civilization=id;selected=universalTomes.find(tome=>tome.civilization===id).id;
      feedback.textContent='';draw();
    });
    button.dataset.tomeGroup=id;
    tabButtons.set(id,button);
    tabs.append(button);
  }

  function complete(result,message,selector){
    feedback.textContent=result.status==='success'?message:(tomeFeedback[result.status]??'目前無法操作。');
    if(result.status==='success')refresh();
    draw();
    if(selector)dialog.querySelector(selector)?.focus({preventScroll:true});
  }

  function equip(slot,id){
    complete(loot.equipTome(slot,id),id?'已裝備 '+getTome(id).name+'。':'已卸下典籍。','[data-tome-slot="'+slot+'"]');
  }

  function drawSlots(library,level,safe){
    slots.dataset.slots=loot.tomeRequirements.length;
    slots.replaceChildren(...loot.tomeRequirements.map((requirement,index)=>{
      const id=library.equippedTomeSlots[index], tome=getTome(id), locked=level<requirement;
      const selectedKnown=Object.hasOwn(library.unlockedTomes,selected);
      const button=action('',()=>{
        if(!safe)return;
        if(id===selected||id&&!selectedKnown)equip(index,null);
        else if(selectedKnown)equip(index,selected);
      });
      button.dataset.tomeSlot=index;
      button.className='tome-slot';
      button.disabled=locked||!safe;
      if(tome)button.append(tomeArtElement(tome.icon));
      button.append(element('small','秘典槽 '+(index+1)),
        element('span',locked?'Lv.'+requirement+' 解鎖':tome?.name??'空欄位'));
      if(id&&safe){
        button.draggable=true;
        button.addEventListener('dragstart',event=>event.dataTransfer.setData('application/x-xuanchao-tome',id));
      }
      if(!locked&&safe){
        button.addEventListener('dragover',event=>{if(event.dataTransfer.types.includes('application/x-xuanchao-tome'))event.preventDefault();});
        button.addEventListener('drop',event=>{
          event.preventDefault();
          const dropped=event.dataTransfer.getData('application/x-xuanchao-tome');
          if(!getTome(dropped)||!Object.hasOwn(library.unlockedTomes,dropped))return;
          selected=dropped;civilization=getTome(dropped).civilization;equip(index,dropped);
        });
      }
      return button;
    }));
  }

  function drawDetails(tome,library,safe){
    const rank=library.unlockedTomes[tome.id]??0;
    const top=element('header',null,'tome-detail-heading');
    top.append(tomeArtElement(tome.icon),element('h3',tome.name),element('small',rank?'Lv.'+rank+' '+tomeRanks[rank]:'尚未收錄'));
    const growth=element('div',null,'tome-growth');
    const table=element('table');
    const header=element('tr');
    header.append(element('th','效果'));
    for(let stage=1;stage<=tomeMaxRank;stage++){
      const th=element('th','Lv.'+stage);
      th.scope='col';
      if(stage===rank)th.dataset.current='true';
      header.append(th);
    }
    const head=element('thead');head.append(header);
    const body=element('tbody');
    for(const [key,value] of Object.entries(tome.effects)){
      const tr=element('tr'), label=element('th',tomeEffectLabels[key]);
      label.scope='row';tr.append(label);
      for(let stage=1;stage<=tomeMaxRank;stage++){
        const valueCell=element('td',tomeEffectValue(key,value,stage));
        if(stage===rank)valueCell.dataset.current='true';
        tr.append(valueCell);
      }
      body.append(tr);
    }
    table.append(head,body);growth.append(table);
    detail.replaceChildren(top,growth);
    if(!rank){
      const bookCount=loot.countItem(tome.book);
      detail.append(element('p',bookCount?'背包持有 '+bookCount+' 本，可在背包使用收錄。':'由普通怪、菁英怪與首領掉落，可在背包使用收錄。'));
      return;
    }
    const cost=tomeUpgradeCosts[rank], controls=element('div',null,'tome-controls');
    const equipped=library.equippedTomeSlots.indexOf(tome.id);
    if(cost){
      const pages=loot.countItem(tome.page);
      controls.append(element('p','殘頁 '+num(pages)+'／'+num(cost.pages)+' · 潮紋幣 '+num(loot.wallet)+'／'+num(cost.gold)));
      const upgrade=action('升至 Lv.'+(rank+1),()=>complete(loot.upgradeTome(tome.id,rank),'已提升至 Lv.'+(rank+1)+'。','#tome-upgrade'));
      upgrade.id='tome-upgrade';
      upgrade.disabled=pages<cost.pages||loot.wallet<cost.gold;
      controls.append(upgrade);
    }else controls.append(element('p','已達大師圓滿。'));
    if(equipped>=0){
      const remove=action('卸下',()=>equip(equipped,null));
      remove.disabled=!safe;controls.append(remove);
    }
    detail.append(controls);
  }

  function draw(){
    const library=loot.tomeLibrary, level=profileAt().level, safe=safeAt();
    const { counts }=tomeBonuses(library,level,loot.tomeRequirements.length>4);
    stateLabel.textContent='收錄 '+Object.keys(library.unlockedTomes).length+'／30 · '+(safe?'可裝卸秘典':'安全區可裝卸秘典');
    for(const [id,button] of tabButtons)button.setAttribute('aria-pressed',String(id===civilization));
    drawSlots(library,level,safe);
    const active=states.filter(([id])=>counts[id]>=2).map(([id,entry])=>
      entry.label+' +'+(counts[id]>=4?15:5)+'%（'+counts[id]+' 本）');
    resonance.textContent=active.length?'文明共鳴　'+active.join(' · '):
      '文明共鳴　同系 2 本主屬性 +5%，4 本以上 +15%';
    shelf.replaceChildren(...universalTomes.filter(tome=>tome.civilization===civilization).map(tome=>{
      const rank=library.unlockedTomes[tome.id], equipped=library.equippedTomeSlots.includes(tome.id);
      const choice=action('',()=>{
        selected=tome.id;feedback.textContent='';draw();
        shelf.querySelector('[data-tome-id="'+tome.id+'"]')?.focus({preventScroll:true});
      });
      choice.dataset.tomeId=tome.id;choice.dataset.known=String(Boolean(rank));
      choice.setAttribute('aria-pressed',String(tome.id===selected));
      choice.append(tomeArtElement(tome.icon),element('span',tome.name),element('small',rank?'Lv.'+rank+(equipped?' · 裝備中':''):'未收錄'));
      choice.draggable=Boolean(rank&&safe);
      if(rank&&safe)choice.addEventListener('dragstart',event=>event.dataTransfer.setData('application/x-xuanchao-tome',tome.id));
      return choice;
    }));
    drawDetails(getTome(selected),library,safe);
  }

  byId('tome-drop-rates').textContent=Object.entries(tomeDropRates).map(([tier,rate])=>
    tomeTiers[tier]+' '+new Intl.NumberFormat('zh-TW',{style:'percent',maximumFractionDigits:1}).format(rate)).join(' · ');
  byId('tome-open').addEventListener('click',()=>{
    beforeOpen();feedback.textContent='';draw();dialog.showModal();
  });
  dialog.addEventListener('close',refresh);
  return {dialog};
}

