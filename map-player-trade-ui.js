import { visibleInterval } from './map-runtime-clock.js';
import { lootItems,rarityInfo } from './map-loot-catalog.js';
import { lootIcon } from './map-loot-art.js';
import { gearLabel,scrollTint } from './map-equipment-rules.js';
import { gearTemplate,armorLabels,slotsFor,tierOf } from './map-equipment-system.js';
import { equipmentComparison,equipmentNotes } from './map-equipment-ui.js';
import { getHeroRole,heroRoles } from './map-hero-roles.js';
import { PlayerTradeSystem,listingFee,marketAverage,matchesMarketFilter,maxListingPrice,
  directTradeRestriction,tradeCategories,tradeCategory,tradeKey,tradeRestriction } from './map-player-trade.js';

const byId=id=>document.getElementById(id);
const fmt=value=>Number(value).toLocaleString('zh-TW');
const title=item=>gearLabel(item)??lootItems[item.id].name;
const notices={storage:'存檔未完成。物品和金額保持原狀。',stale:'交易狀態已更新，請重新確認。',locked:'裝備已上鎖。',
  soulbound:'靈魂綁定的物品無法交易。',auctionOnly:'通用秘笈與典籍只能透過拍賣行轉售。',
  equipped:'請先卸下這件裝備。',weight:'背包負重不足。',capacity:'背包數量或金額超過上限。',
  duplicate:'此帳號已持有這件裝備。',full:'寄售欄位已滿。',funds:'潮紋幣不足。',quantity:'可用數量不足。',
  invalid:'請檢查數量、金額與交易內容。',empty:'目前沒有待領貨款。',waiting:'已確認，等待對方確認。'};
const timing=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});

function el(tag,value,className){
  const node=document.createElement(tag);
  if(value!==undefined)node.textContent=value;
  if(className)node.className=className;
  return node;
}
function button(text,action){
  const control=el('button',text);
  control.type='button';control.addEventListener('click',action);
  return control;
}
function label(text,control){
  const wrapper=el('label',text);wrapper.append(control);return wrapper;
}
function select(choices,initial){
  const input=el('select');
  input.replaceChildren(...choices.map(([value,name])=>new Option(name,value)));
  input.value=initial;
  return input;
}
function number(min,max,value){
  const field=el('input');
  Object.assign(field,{type:'number',min,max,value,step:1,inputMode:'numeric'});
  return field;
}
function itemRow(item,meta){
  const row=el('div',undefined,'trade-item');
  const text=el('span');
  const name=el('strong',title(item));
  name.style.color=scrollTint(item.id)??rarityInfo[item.rarity].color;
  text.append(name,el('small',meta));row.append(lootIcon(item.id,item),text);
  return row;
}
function roleRequirement(item){
  const gear=gearTemplate(item.id), role=gear?.role??lootItems[item.id].role;
  return getHeroRole(role)?.name??armorLabels[gear?.armorClass]??'全職業';
}

export function mountPlayerTrade({loot,roleAt,prepare,onChange,sound}){
  const system=new PlayerTradeSystem(loot), auction=byId('auction-dialog'), direct=byId('direct-trade');
  const auctionBody=byId('auction-body'), status=byId('auction-feedback'), directStatus=byId('direct-feedback');
  const filters={category:'',role:'',rarity:'',enchant:''};
  let tab='browse', selected='', key='', amount=1, price='', pricing='unit', session=null;

  function outcome(target,response,onSuccess){
    target.textContent=response.status==='success'?onSuccess(response):notices[response.status]??'目前無法完成交易。';
    if(response.status==='success')onChange();
  }
  function preview(item){
    if(!item.uid)return el('p',lootItems[item.id].description);
    const box=el('section',undefined,'trade-preview');
    const gear=gearTemplate(item.id), worn=loot.gear(roleAt()), slots=slotsFor(gear);
    const slot=slots.find(id=>!worn[id])??slots[0];
    box.append(el('p','穿戴限制 · '+roleRequirement(item)),
      equipmentComparison(item,worn[slot],slot,'市場裝備',roleAt()),...equipmentNotes(item));
    return box;
  }
  function browse(market){
    const bar=el('div',undefined,'trade-filters');
    const data=[['category','分類',[['','全部'],...Object.entries(tradeCategories)]],['role','職業',
      [['','全部職業'],...heroRoles.map(role=>[role.id,role.name])]],['rarity','稀有度',[['','全部'],...Object.entries(rarityInfo).map(([id,entry])=>[id,entry.name])]],
      ['enchant','強化',[['','不限'],...Array.from({length:21},(_,index)=>[String(index),'+'+index])]]];
    for(const [id,name,options] of data){
      const field=select(options,filters[id]);field.id='market-filter-'+id;
      field.addEventListener('change',()=>{
        filters[id]=field.value;selected='';renderAuction();byId(field.id)?.focus({preventScroll:true});
      });
      bar.append(label(name,field));
    }
    auctionBody.append(bar);
    const offers=market.offers.filter(row=>row.seller!==loot.tradeOwner&&matchesMarketFilter(row.item,filters));
    if(!offers.length){auctionBody.append(el('p','目前沒有符合條件的商品。','trade-empty'));return;}
    const list=el('div',undefined,'trade-list');
    for(const offer of offers){
      const pick=button('',()=>{selected=offer.id;renderAuction();byId('trade-inspection')?.scrollIntoView({block:'nearest'});});
      pick.dataset.marketOffer=offer.id;pick.setAttribute('aria-pressed',String(selected===offer.id));
      pick.append(itemRow(offer.item,rarityInfo[offer.item.rarity].name+' · '+offer.name+(offer.sim?'（模擬）':'')+' · ×'+offer.item.quantity),el('b',fmt(offer.total)+' 枚'));
      list.append(pick);
    }
    auctionBody.append(list);
    const offer=offers.find(row=>row.id===selected);
    if(!offer)return;
    const detail=el('section',undefined,'trade-order');detail.id='trade-inspection';
    const buy=button('直購 · '+fmt(offer.total)+' 枚',()=>{
      const response=system.buy(offer.id);
      outcome(status,response,()=> '已購得 '+title(offer.item)+' ×'+offer.item.quantity+'。');
      if(response.status==='success'||response.status==='stale')selected='';
      renderAuction();
    });
    buy.id='auction-buy';buy.disabled=offer.total>loot.wallet;
    detail.append(el('h3',title(offer.item)),preview(offer.item),
      el('p','整批 ×'+offer.item.quantity+' · 每件 '+fmt(offer.total/offer.item.quantity)+' 枚'),buy);
    if(buy.disabled)detail.append(el('small','潮紋幣不足'));
    auctionBody.append(detail);
  }

  function listings(market){
    const stock=loot.bag.filter(item=>!tradeRestriction(item)&&!(item.uid&&loot.gearOwner(item.uid)));
    const stack=stock.find(item=>tradeKey(item)===key);
    const selector=select([['','選擇物品'],...stock.map(item=>[tradeKey(item),title(item)+' ×'+item.quantity])],stack?key:'');
    selector.id='auction-item';
    selector.addEventListener('change',()=>{key=selector.value;amount=1;price='';renderAuction();});
    auctionBody.append(label('背包中的可交易物品',selector));
    if(stack){
      const form=el('form',undefined,'trade-order'), controls=el('div',undefined,'trade-filters');
      const quantity=number(1,stack.quantity,amount), value=number(1,maxListingPrice,price);
      quantity.id='auction-quantity';value.id='auction-price';quantity.required=true;value.required=true;
      const mode=select([['unit','單價'],['total','總價']],pricing);
      mode.id='auction-pricing';
      const summary=el('p',undefined,'trade-quote');
      const submit=el('button','確認上架');submit.type='submit';submit.id='auction-list';
      const total=()=>pricing==='unit'?Number(value.value)*Number(quantity.value):Number(value.value);
      const average=marketAverage(stack,market);
      function quote(){
        amount=quantity.valueAsNumber;price=value.value;
        const sale=total(),valid=Number.isSafeInteger(sale)&&sale>0&&sale<=maxListingPrice&&quantity.validity.valid&&value.validity.valid;
        const rate=loot.guildEffects?.auction??.05;
        const fee=valid?listingFee(sale,rate):0;
        summary.textContent='市場參考均價 '+fmt(average)+' 枚／件'+(valid?' · 總價 '+fmt(sale)+' 枚 · 手續費 '+fmt(fee)+' 枚':' · 手續費 '+rate*100+'%（進位至整枚）');
        submit.disabled=!valid||fee>loot.wallet;
      }
      controls.append(label('數量',quantity),label('計價方式',mode),label('金額',value));
      form.append(controls,summary,submit);auctionBody.append(form);
      mode.addEventListener('change',()=>{pricing=mode.value;quote();});
      form.addEventListener('input',quote);
      form.addEventListener('submit',event=>{
        event.preventDefault();
        const response=system.list(key,Number(quantity.value),total());
        outcome(status,response,row=>'已寄售，扣除 '+fmt(row.fee)+' 枚手續費。');
        if(response.status==='success'){key='';price='';amount=1;}
        renderAuction();
      });
      quote();
    }
    const own=market.offers.filter(row=>row.seller===loot.tradeOwner);
    auctionBody.append(el('h3','寄售中 · '+own.length+'／24'));
    if(!own.length){auctionBody.append(el('p','目前沒有寄售品。','trade-empty'));return;}
    for(const row of own){
      const card=el('div',undefined,'trade-record');
      const cancel=button('下架取回',()=>{
        outcome(status,system.cancel(row.id),()=> '已取回 '+title(row.item)+'。');
        renderAuction();
      });
      cancel.dataset.cancelListing=row.id;
      card.append(itemRow(row.item,'×'+row.item.quantity+' · '+fmt(row.total)+' 枚'),cancel);auctionBody.append(card);
    }
  }

  function history(market){
    const records=market.history.filter(row=>row.seller===loot.tradeOwner||row.buyer===loot.tradeOwner);
    const unclaimed=records.filter(row=>row.seller===loot.tradeOwner&&!row.claimed).reduce((sum,row)=>sum+row.total,0);
    const claim=button('領取貨款 · '+fmt(unclaimed)+' 枚',()=>{
      const response=system.claim();
      outcome(status,response,row=>'已領取 '+fmt(row.amount)+' 枚潮紋幣。');
      if(response.status==='success')sound('coins');
      renderAuction();
    });
    claim.id='auction-claim';claim.disabled=!unclaimed;auctionBody.append(claim);
    if(!records.length)auctionBody.append(el('p','目前沒有成交紀錄。','trade-empty'));
    for(const row of records){
      const sold=row.seller===loot.tradeOwner;
      const card=el('div',undefined,'trade-record');
      card.append(itemRow(row.item,fmt(row.total)+' 枚 · ×'+row.item.quantity+' · '+timing.format(row.paid)),
        el('span',sold?'售給 '+row.buyerName+' · '+(row.claimed?'已領款':'待領款'):'購自 '+row.name+(row.sim?'（模擬）':'')));
      auctionBody.append(card);
    }
  }

  function renderAuction(){
    byId('auction-wallet').textContent=fmt(loot.wallet)+' 枚潮紋幣';
    const market=loot.tradeMarket;
    for(const control of auction.querySelectorAll('[data-auction-tab]'))
      control.setAttribute('aria-pressed',String(control.dataset.auctionTab===tab));
    auctionBody.replaceChildren();
    ({browse,list:listings,history})[tab](market);
  }

  function packet(side,extra={}){
    const {tradeId,revision}=session.view;
    return {tradeId,revision,side,...extra};
  }
  const chooser=byId('direct-item'), tradeGold=byId('direct-gold'), tradeAmount=byId('direct-amount');
  function rowsOf(offer){return offer.items.map(({key,quantity})=>({key,quantity}));}

  function perform(method,side,changes,success){
    const response=session[method](packet(side,changes));
    outcome(directStatus,response,()=>success);
    renderDirect();
    return response;
  }
  function renderDirect(){
    const {offers,phase}=session.view;
    const edit=phase==='open', compared=phase==='locked', [self,other]=offers;
    const ready=compared&&offers.every(row=>row.locked);
    for(const [side,offer] of offers.entries()){
      const pane=byId(side===0?'direct-you':'direct-peer');
      pane.dataset.locked=String(compared||phase==='complete');
      pane.querySelector('.direct-state').textContent=offer.confirmed?'已最終確認':offer.locked?'已鎖定':compared?'待鎖定':'調整報價';
      const grid=pane.querySelector('.direct-grid');
      grid.replaceChildren(...Array.from({length:8},(_,index)=>{
        const row=offer.items[index];
        const cell=el('div',undefined,'direct-cell');
        if(!row){cell.setAttribute('aria-label','空白物品槽');cell.textContent='—';return cell;}
        cell.append(itemRow(row.item,'×'+row.quantity));
        if(row.item.uid){
          const tier=tierOf(row.item), info=el('details');
          info.append(el('summary','裝備細節'),el('p',rarityInfo[row.item.rarity].name+' · T'+tier.tier+' · Lv.'+tier.requiredLevel),
            el('p',roleRequirement(row.item)),...equipmentNotes(row.item));
          cell.append(info);
        }
        if(edit&&side===0){
          const remove=button('移除',()=>perform('onTradeItemUpdate',0,{items:rowsOf(self).filter(item=>item.key!==row.key),gold:self.gold},'已移除物品。'));
          remove.setAttribute('aria-label','移除 '+title(row.item));cell.append(remove);
        }
        return cell;
      }));
    }
    const peer=loot.tradeMarket.peer;
    const options=loot.bag.filter(item=>!directTradeRestriction(item)&&(!item.uid||!loot.gearOwner(item.uid)));
    const before=chooser.value;
    chooser.replaceChildren(new Option('選擇背包物品',''),...options.map(item=>new Option(title(item)+' ×'+item.quantity,tradeKey(item))));
    if(options.some(item=>tradeKey(item)===before))chooser.value=before;
    tradeAmount.max=options.find(item=>tradeKey(item)===chooser.value)?.quantity??1;
    tradeGold.value=self.gold;
    tradeGold.max=loot.wallet;
    for(const field of [chooser,tradeGold,tradeAmount,byId('direct-add'),byId('direct-gold-apply')])field.disabled=!edit;
    byId('direct-peer-gold').textContent=fmt(other.gold)+' 枚';
    byId('direct-wallet').textContent='持有 '+fmt(loot.wallet)+' 枚';
    byId('direct-lock').disabled=!['open','locked'].includes(phase)||self.locked;
    byId('direct-confirm').disabled=!ready||self.confirmed;
    byId('direct-peer-lock').disabled=!['open','locked'].includes(phase)||other.locked;
    byId('direct-peer-confirm').disabled=!ready||other.confirmed;
    byId('direct-peer-offer').disabled=!edit||!peer.bag.length&&!peer.wallet;
    byId('direct-frozen').hidden=!compared;
  }

  function editGold(){
    const {offers}=session.view;
    const gold=tradeGold.valueAsNumber;
    if(gold===offers[0].gold)return true;
    return perform('onTradeItemUpdate',0,{items:rowsOf(offers[0]),gold},'已更新金額。').status==='success';
  }
  chooser.addEventListener('change',()=>{
    tradeAmount.value=1;
    tradeAmount.max=loot.bag.find(item=>tradeKey(item)===chooser.value)?.quantity??1;
  });
  byId('direct-add').addEventListener('click',()=>{
    if(!chooser.value)return;
    const {offers}=session.view;
    const items=rowsOf(offers[0]).filter(row=>row.key!==chooser.value);
    items.push({key:chooser.value,quantity:tradeAmount.valueAsNumber});
    perform('onTradeItemUpdate',0,{items,gold:tradeGold.valueAsNumber},'已放入物品。');
  });
  byId('direct-gold-apply').addEventListener('click',editGold);
  byId('direct-peer-offer').addEventListener('click',()=>{
    if(!editGold())return;
    const peer=loot.tradeMarket.peer;
    const offer=peer.bag[0];
    perform('onTradeItemUpdate',1,{items:offer?[{key:tradeKey(offer),quantity:1}]:[],gold:Math.min(25,peer.wallet)},'林灣旅人已提出報價。');
  });
  byId('direct-lock').addEventListener('click',()=>{
    if(session.view.phase==='open'&&!editGold())return;
    perform('onTradeLock',0,{},'我方已鎖定，雙方報價已凍結。');
  });
  byId('direct-peer-lock').addEventListener('click',()=>{
    if(session.view.phase==='open'&&!editGold())return;
    perform('onTradeLock',1,{},'對方已鎖定，雙方報價已凍結。');
  });
  for(const [id,side] of [['direct-confirm',0],['direct-peer-confirm',1]]){
    byId(id).addEventListener('click',()=>{
      const response=perform('onTradeConfirm',side,{},'交易完成，物品與潮紋幣已入帳。');
      if(response.status==='success')sound('coins');
    });
  }

  auction.querySelector('.trade-tabs').addEventListener('click',event=>{
    const control=event.target.closest('[data-auction-tab]');
    if(!control)return;
    tab=control.dataset.auctionTab;selected='';status.textContent='';renderAuction();
  });
  function tick(){
    if(document.hidden||direct.open)return;
    const result=system.tick();
    if(auction.open&&result.status==='success'&&tab!=='list'){
      const focused=document.activeElement;
      if(tab==='browse'&&(selected||auctionBody.contains(focused)))return;
      renderAuction();
    }
  }
  if(loot.tradeAvailable)visibleInterval(tick,2000);
  auction.addEventListener('close',onChange);
  byId('auction-direct-test').addEventListener('click',()=>{
    if(direct.open)return;
    session=system.direct();session.onTradeRequest();
    directStatus.textContent='';renderDirect();direct.showModal();
  });
  direct.addEventListener('close',()=>{session?.cancel();if(auction.open)renderAuction();});

  return {
    open(){
      if(!loot.tradeAvailable||auction.open)return false;
      prepare();
      const tick=system.tick();
      status.textContent=tick.status==='storage'?notices.storage:'';
      tab='browse';selected='';renderAuction();auction.showModal();
      return true;
    },
  };
}

