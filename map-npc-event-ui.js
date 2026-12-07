import { harborQuest,marketOffers } from './map-npc-system.js';
import { lootItems } from './map-loot-catalog.js';
import { lootIcon } from './map-loot-art.js';

const messages={claimed:'這項委託已完成。',potion:'背包裡需要一瓶生命藥水。',materials:'需要 2 份止血草，青苔淺灘的怪物會掉落。',
  expired:'對方已經離開。',funds:'潮紋幣不足。',weight:'背包負重不足。',soldOut:'本次限量商品已售完。',storage:'存檔失敗，交易未完成。'};
function item(tag,text){
  const element=document.createElement(tag);
  element.textContent=text;
  return element;
}
export function mountNpcEvents({loot,validAt,onChanged}){
  const pane=document.getElementById('npc-event'), title=document.getElementById('npc-event-title');
  const readout=document.getElementById('npc-event-expires'), content=document.getElementById('npc-event-content');
  const feedback=document.getElementById('npc-event-feedback');
  let person=null,where=null,lastSecond=-1;
  function button(label,fn){
    const control=item('button',label);
    control.type='button';
    control.addEventListener('click',fn);
    return control;
  }
  function act(operation,success){
    if(!person||!validAt(person)){
      feedback.textContent=messages.expired;
      return;
    }
    const result=operation();
    feedback.textContent=result.status==='success'?success(result):messages[result.status]??'目前無法操作。';
    if(result.status==='success')onChanged(person.kind==='scout'||result.step==='done');
    render();
  }
  function render(){
    content.replaceChildren();
    if(person.kind==='blackmarket'){
      title.textContent=npc.name+'的黑市補給';
      for(const offer of marketOffers){
        const remaining=loot.marketRemaining(person,offer.id);
        const row=item('div','');row.className='npc-service-row';
        const desc=item('div','');
        desc.append(item('strong',lootItems[offer.id].name),
          item('small',offer.price+' 枚 · 參考價 '+offer.regular+' 枚 · 剩餘 '+remaining));
        const buy=button('購買',()=>act(()=>loot.buyBlackMarket(where,person,offer.id),()=> '已取得 '+lootItems[offer.id].name+'。'));
        buy.dataset.marketItem=offer.id;
        buy.disabled=!remaining||loot.wallet<offer.price;
        row.append(lootIcon(offer.id),desc,buy);content.append(row);
      }
    }else if(person.kind==='scout'){
      title.textContent='緊急救援';
      const potion=loot.redWater();
      const aid=button('救治遠征軍',()=>act(()=>loot.rescueScout(where,person),result=>
        '救援完成 · '+result.gold+' 潮紋幣 · '+result.xp+' 經驗 · '+lootItems[result.page].name));
      aid.id='npc-rescue';
      aid.disabled=!potion||loot.hasRescued(person.id);
      content.append(item('p',loot.hasRescued(person.id)?'遠征軍已得到救治。':
        potion?'將使用 1 瓶 '+lootItems[potion.id].name+'。':'交付 1 瓶任意生命藥水即可救治。'),aid);
    }else{
      title.textContent=harborQuest.title;
      const step=loot.npcQuest;
      const action=button(step==='done'?'已完成':step==='active'?'交付止血草':'接下委託',()=>act(()=>loot.harborErrand(),
        result=>result.step==='active'?'已接下委託。擊敗青苔淺灘的怪物，取得 2 份止血草。':
          '已交付 · '+harborQuest.gold+' 潮紋幣 · '+harborQuest.xp+' 經驗。'));
      action.id='npc-harbor-quest';
      action.disabled=step==='done'||step==='active'&&loot.countItem(harborQuest.item)<harborQuest.quantity;
      content.append(item('p',step==='done'?'港鎮已收到你的草藥。':
        '從青苔淺灘帶回止血草 '+Math.min(loot.countItem(harborQuest.item),harborQuest.quantity)+'／'+harborQuest.quantity+'。'),action);
    }
  }
  return {
    show(npc,region){
      person=npc.kind==='blackmarket'||npc.kind==='scout'||npc.id==='healer'&&npc.harbor?npc:null;
      where=region;pane.hidden=!person;feedback.textContent='';readout.textContent='';lastSecond=-1;
      if(person)render();
    },
    hide(){person=null;pane.hidden=true;},
    tick(now){
      if(!person?.expires)return;
      const seconds=Math.max(0,Math.ceil((person.expires-now)/1000));
      if(seconds===lastSecond)return;
      lastSecond=seconds;
      readout.textContent=seconds?'停留時間 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'已離開';
      if(seconds===0)for(const button of content.querySelectorAll('button'))button.disabled=true;
    },
  };
}

