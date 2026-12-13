// Only persisted copies of retired books are exchangeable.
const ids=new Set(['god_hunter','rage_blood','weakness','treasure','strength','renewal','iron_will',
  'divine_guard','blood_hunt','commander','alchemy','arcane_economy'].map(id=>'universal_passive_'+id));
export const retiredBookPowder=3;

export function retiredBookReplacement(item){
  if(!ids.has(item?.id)||item.uid!==undefined||!Number.isSafeInteger(item.quantity)||item.quantity<1)return null;
  return {id:'enchant_dust',rarity:'common',level:1,quantity:Math.min(Number.MAX_SAFE_INTEGER,item.quantity*retiredBookPowder)};
}

export function mergeRetiredBookPowder(items,powder){
  if(!powder)return items;
  const existing=items.find(item=>item.id==='enchant_dust'&&item.level===1&&item.rarity==='common');
  const merged=existing?Math.min(powder,Number.MAX_SAFE_INTEGER-existing.quantity):0;
  if(merged)existing.quantity+=merged;
  if(powder>merged)items.push({id:'enchant_dust',rarity:'common',level:1,quantity:powder-merged});
  return items;
}
