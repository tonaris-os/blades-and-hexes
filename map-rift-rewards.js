export const riftScrollId=floor=>'rift_scroll_'+floor;
export const riftScrolls=Object.fromEntries(Array.from({length:504},(_,index)=>{
  const floor=index+1,id=riftScrollId(floor);
  return [id,{id,name:'裂隙 '+floor+'F 卷軸',kind:'consumable',travel:'rift',floor,icon:15,level:1,rarity:'rare',
    color:'#ba9dfa',description:'傳送至對應裂隙樓層。仍須擊敗前一段守門者。'}];
}));

export function riftRewards(region,monster,random){
  if(!region?.rift)return [];
  const {floor,boss}=region.rift;
  const gate=boss&&monster.rank==='boss';
  if(!gate&&random()>=.035)return [];
  const item=riftScrolls[riftScrollId(Math.min(504,gate?floor+1:floor))];
  const rewards=[{id:item.id,rarity:item.rarity,level:item.level,quantity:1}];
  if(gate)rewards.push({id:random()<.5?'enchant_weapon_blessed':'enchant_armor_blessed',rarity:'rare',level:1,quantity:1});
  return rewards;
}
