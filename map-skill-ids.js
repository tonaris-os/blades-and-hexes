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
const aliases=Object.freeze({...oldSamurai,...oldGreatsword,...oldBerserker});
export const currentSkillId=id=>Object.hasOwn(aliases,id)?aliases[id]:id;

export function currentSkillItem(item){
  if(typeof item?.id!=='string'||!item.id.startsWith('skillbook_'))return item;
  const id='skillbook_'+currentSkillId(item.id.slice('skillbook_'.length));
  return id===item.id?item:{...item,id};
}
