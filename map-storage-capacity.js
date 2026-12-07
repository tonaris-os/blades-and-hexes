export const baseBagSlots=25;
export const maxBagSlots=200;
export const baseWarehouseSlots=100;
export const maxWarehouseSlots=1500;

const bagPrices=[[50,500],[80,2000],[120,8000],[160,25000],[200,60000]];
const warehousePrices=[[300,100],[700,500],[1100,1500],[1500,4000]];

export function cleanCapacity(value,base,max){
  return Number.isSafeInteger(value)?Math.max(base,Math.min(max,value)):base;
}

export function storageExpansion(kind,current,count){
  const bag=kind==='bag';
  if(!bag&&kind!=='warehouse')return null;
  const base=bag?baseBagSlots:baseWarehouseSlots;
  const max=bag?maxBagSlots:maxWarehouseSlots;
  if(!Number.isSafeInteger(current)||current<base||!Number.isSafeInteger(count)||count<1||
    count>(bag?5:50)||current+count>max)return null;
  const prices=bag?bagPrices:warehousePrices;
  let cost=0;
  for(let slot=current+1;slot<=current+count;slot++)cost+=prices.find(([end])=>slot<=end)[1];
  return {limit:current+count,count,cost};
}
