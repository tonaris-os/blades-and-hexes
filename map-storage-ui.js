import { maxBagSlots,maxWarehouseSlots } from './map-storage-capacity.js';

export function mountStorageExpansion(container,loot,kind,refresh){
  if(!container)return {render(){}};
  const summary=container.querySelector('summary'), offers=container.querySelector('div'), status=container.querySelector('[role=status]');
  const title=kind==='bag'?'擴充背包':'擴充倉庫';
  function render(){
    const limit=kind==='bag'?loot.bagSlots.limit:loot.warehouseSize;
    const max=kind==='bag'?maxBagSlots:maxWarehouseSlots;
    summary.textContent=limit===max?title+' · 已達上限':title+'（+）';
    const choices=kind==='bag'?[1,5]:[10,50];
    if(max-limit>0&&max-limit<choices[0])choices.unshift(max-limit);
    const buttons=choices.flatMap(count=>{
      const quote=loot.expansionQuote(kind,count);
      if(!quote)return [];
      const button=document.createElement('button');
      button.type='button';button.dataset.expandSlots=String(count);
      button.textContent='＋'+count+' 格 · '+quote.cost.toLocaleString('zh-TW')+' 潮紋幣';
      button.disabled=loot.wallet<quote.cost;
      button.addEventListener('click',()=>{
        const result=loot.expandStorage(kind,count,limit);
        status.textContent=result.status==='success'?'已擴充至 '+result.limit.toLocaleString('zh-TW')+' 格。':
          ({funds:'潮紋幣不足。',stale:'容量已變更，請重新確認。',storage:'存檔失敗，金幣未扣除。'})[result.status]??'已達容量上限。';
        refresh();
      });
      return [button];
    });
    offers.replaceChildren(...buttons);
  }
  return {render};
}
