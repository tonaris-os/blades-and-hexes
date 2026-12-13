// Old character saves, learnable books, and equipment affixes shared these IDs.
const attacks=[5,6,4,3,1,2], supports={7:2,8:1,10:5};
const oldSamurai=Object.freeze({
  ...Object.fromEntries(attacks.map((slot,index)=>['samurai-cast-'+(index+1),'samurai-atk-'+slot])),
  'samurai-cast-9':'samurai-atk-7',
  ...Object.fromEntries(Object.entries(supports).map(([index,slot])=>['samurai-cast-'+index,'samurai-sup-'+slot])),
  ...Object.fromEntries([1,2,3,4,5,6,7,1].map((slot,index)=>['samurai-passive-'+(index+1),'samurai-pas-'+slot])),
});

const oldGreatsword=Object.freeze({
  ...Object.fromEntries(['atk-1','atk-2','atk-3','atk-5','atk-4','atk-6','sup-1','atk-7','sup-2','sup-5']
    .map((slot,index)=>['greatsword-cast-'+(index+1),'greatsword-'+slot])),
  ...Object.fromEntries([1,4,3,2,5,6,7,2].map((slot,index)=>['greatsword-passive-'+(index+1),'greatsword-pas-'+slot])),
});
const oldBerserker=Object.freeze({
  ...Object.fromEntries(['atk-1','atk-4','atk-6','atk-7','atk-3','atk-4','sup-2','atk-2','sup-1','atk-5']
    .map((slot,index)=>['berserker-cast-'+(index+1),'berserker-'+slot])),
  ...Object.fromEntries([1,2,3,4,5,5,7,6].map((slot,index)=>['berserker-passive-'+(index+1),'berserker-pas-'+slot])),
});
const oldMage=Object.freeze({
  ...Object.fromEntries(['atk-2','atk-7','atk-3','sup-5','atk-1','atk-1','sup-3','atk-6','sup-1','sup-2']
    .map((slot,index)=>['mage-cast-'+(index+1),'mage-'+slot])),
  ...Object.fromEntries([1,2,3,4,5,5,7,6].map((slot,index)=>['mage-passive-'+(index+1),'mage-pas-'+slot])),
});
const oldNinja=Object.freeze({
  ...Object.fromEntries(['atk-1','atk-2','sup-1','atk-5','atk-1','atk-6','sup-5','atk-6','sup-2','atk-4']
    .map((slot,index)=>['ninja-cast-'+(index+1),'ninja-'+slot])),
  ...Object.fromEntries([1,2,3,4,6,5,7,2].map((slot,index)=>['ninja-passive-'+(index+1),'ninja-pas-'+slot])),
});
const oldAlchemist=Object.freeze({
  ...Object.fromEntries(['atk-4','atk-1','sup-1','atk-2','atk-4','atk-5','sup-3','atk-6','sup-2','sup-5']
    .map((slot,index)=>['alchemist-cast-'+(index+1),'alchemist-'+slot])),
  ...Object.fromEntries([1,2,3,4,1,5,7,6].map((slot,index)=>['alchemist-passive-'+(index+1),'alchemist-pas-'+slot])),
});
const oldArcher=Object.freeze({
  ...Object.fromEntries(['atk-1','atk-4','atk-7','atk-7','atk-3','atk-2','sup-1','atk-6','sup-2','sup-3']
    .map((slot,index)=>['archer-cast-'+(index+1),'archer-'+slot])),
  ...Object.fromEntries([1,2,4,6,3,4,2,5].map((slot,index)=>['archer-passive-'+(index+1),'archer-pas-'+slot])),
});
const oldPriest=Object.freeze({
  ...Object.fromEntries(['sup-1','atk-2','sup-2','atk-1','atk-3','atk-4','sup-4','sup-3','sup-5','atk-5']
    .map((slot,index)=>['priest-cast-'+(index+1),'priest-'+slot])),
  ...Object.fromEntries([1,2,4,2,5,1,7,6].map((slot,index)=>['priest-passive-'+(index+1),'priest-pas-'+slot])),
  // Legacy skill slots, mastery records, and book IDs share this mapping.
  ...Object.fromEntries(['atk-1','sup-1','atk-2','sup-3','atk-3','atk-4','sup-2','atk-7','sup-4','sup-5']
    .map((slot,index)=>['knight-cast-'+(index+1),'knight-'+slot])),
  ...Object.fromEntries([1,3,4,6,5,2,7,6].map((slot,index)=>['knight-passive-'+(index+1),'knight-pas-'+slot])),
});
const aliases=Object.freeze({...oldSamurai,...oldGreatsword,...oldBerserker,...oldMage,...oldNinja,...oldAlchemist,...oldArcher,...oldPriest});
export const currentSkillId=id=>Object.hasOwn(aliases,id)?aliases[id]:id;

export function currentSkillItem(item){
  if(typeof item?.id!=='string'||!item.id.startsWith('skillbook_'))return item;
  const id='skillbook_'+currentSkillId(item.id.slice('skillbook_'.length));
  return id===item.id?item:{...item,id};
}
