import { collectionGroups,collectionRewardLabels,formatCollectionStat,monsterTrophies } from './map-collection-system.js';
import { MonsterTierConfig } from './map-monster-tiers.js';
import { worldNumber } from './map-world-regions.js';
import { lootIcon } from './map-loot-art.js';

const total=Object.keys(monsterTrophies).length;
const findGroup=id=>collectionGroups.find(group=>group.ids.includes(id));
const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});

export function mountCollectionBook({loot,zoneAt,mapName,navigate,onRegister,beforeOpen}){
  const byId=id=>document.getElementById(id);
  const dialog=byId('collection-book'),trigger=byId('collection-open'),groups=byId('collection-groups'),
    progress=byId('collection-progress'),status=byId('collection-message'),detail=byId('collection-detail'),
    search=byId('collection-search'),filter=byId('collection-filter'),stats=byId('collection-stats');
  let selected=null,openGroups=new Set([collectionGroups[0].id]);
  const percent=()=>Math.floor(loot.collection.ids.length*100/total)+'%';
  function updateBadge(){
    trigger.querySelector('span').textContent=percent();
    trigger.setAttribute('aria-description','已完成 '+percent());
  }

  function renderDetails(){
    const trophy=monsterTrophies[selected];
    detail.hidden=!trophy;
    if(!trophy)return;
    const {id,name,monster,tier,maps,stat,amount}=trophy;
    const have=loot.countItem(id),known=loot.collection.ids.includes(id);
    const title=node('h3',name);
    const source=node('p','掉落來源　'+monster+' · '+MonsterTierConfig[tier].label);
    const benefit=node('p',formatCollectionStat(stat,amount)+' · 帳號永久加成');
    const mapList=node('select');
    mapList.id='collection-map';
    mapList.setAttribute('aria-label','選擇信物出沒地圖');
    mapList.replaceChildren(...maps.map(zone=>new Option(mapName(zone),zone)));
    const here=zoneAt(),number=worldNumber(here)??1;
    mapList.value=maps.includes(here)?here:maps.reduce((nearest,zone)=>
      Math.abs(worldNumber(zone)-number)<Math.abs(worldNumber(nearest)-number)?zone:nearest,maps[0]);
    const travel=node('button','一鍵自動導航前往刷取');
    travel.type='button';travel.id='collection-travel';
    travel.addEventListener('click',()=>{if(navigate(trophy,mapList.value)!==false)dialog.close();});
    const register=node('button',known?'已登錄 · 背包剩 '+have+' 件':'登錄收藏（持有 '+have+' 件）');
    register.id='collection-register';register.type='button';register.disabled=known||!have;
    register.addEventListener('click',()=>{
      const before=loot.collection;
      const result=loot.registerCollection(id);
      if(result.status!=='success'){
        status.textContent={known:'這項信物已登錄，物品已保留。',missing:'背包內沒有這件信物。',storage:'登錄未完成，請重新載入後再試。'}[result.status]??'目前無法登錄。';
        render();return;
      }
      const rewards=collectionGroups.filter(group=>group.reward&&loot.collection.completed.includes(group.id)&&!before.completed.includes(group.id));
      const cap=loot.collection.levelCap>before.levelCap?' 神格破界，等級上限提升至 Lv.'+loot.collection.levelCap+'。':'';
      status.textContent='已登錄 '+name+'。'+rewards.filter(group=>!group.reward.startsWith('cap')).map(group=>collectionRewardLabels[group.reward]+'。').join(' ')+cap;
      onRegister(trophy);render();
    });
    detail.replaceChildren(title,source,benefit,mapList,node('small','共 '+maps.length+' 張出沒地圖'),travel,register);
  }

  function render(){
    updateBadge();
    const done=new Set(loot.collection.ids);
    progress.textContent='收藏完成 '+done.size+'／'+total+'（'+percent()+'） · 等級上限 Lv.'+loot.collection.levelCap;
    stats.replaceChildren(...Object.entries(loot.collection.stats).map(([key,value])=>node('li',formatCollectionStat(key,value))));
    if(!stats.childElementCount)stats.append(node('li','登錄信物後會顯示全帳號永久加成。'));
    if(loot.collection.mastery)stats.append(node('li',collectionRewardLabels.mastery));
    if(loot.collection.bagBonus)stats.append(node('li',collectionRewardLabels.bag));
    if(loot.collection.passiveSlots>4)stats.append(node('li',collectionRewardLabels.passive));
    const keyword=search.value.trim().toLocaleLowerCase('zh-TW');
    const panels=collectionGroups.flatMap(group=>{
      const available=group.ids.filter(id=>{
        const trophy=monsterTrophies[id];
        return (filter.value!=='missing'||!done.has(id))&&(filter.value!=='ready'||!done.has(id)&&loot.countItem(id)>0)&&
          (!keyword||[trophy.name,trophy.monster,group.name,...trophy.maps.map(mapName)].some(text=>text.toLocaleLowerCase('zh-TW').includes(keyword)));
      });
      if(!available.length)return [];
      const panel=node('details'),heading=node('summary',group.name+'　'+group.ids.filter(id=>done.has(id)).length+'/'+group.ids.length);
      panel.open=Boolean(keyword)||filter.value==='ready'||openGroups.has(group.id);
      panel.addEventListener('toggle',()=>{if(panel.open)openGroups.add(group.id);else openGroups.delete(group.id);});
      panel.append(heading);
      if(group.reward)panel.append(node('p','套組獎勵　'+collectionRewardLabels[group.reward]));
      const list=node('div');list.className='collection-trophies';
      for(const id of available){
        const trophy=monsterTrophies[id],known=done.has(id),have=loot.countItem(id);
        const button=node('button');button.type='button';button.dataset.trophy=id;
        button.setAttribute('aria-pressed',String(id===selected));button.toggleAttribute('data-registered',known);
        button.append(lootIcon(id),node('span',trophy.name),node('small',known?'已登錄':have?'可登錄 ×'+have:'未登錄'));
        button.addEventListener('click',()=>{
          selected=id;
          for(const row of list.closest('#collection-groups').querySelectorAll('[data-trophy]'))row.setAttribute('aria-pressed',String(row===button));
          renderDetails();
          detail.scrollIntoView({block:'nearest'});
        });
        list.append(button);
      }
      panel.append(list);return [panel];
    });
    groups.replaceChildren(...(panels.length?panels:[node('p','目前沒有符合條件的收藏。')]));
    renderDetails();
  }

  function open(id){
    beforeOpen();
    selected=Object.hasOwn(monsterTrophies,id)?id:null;
    filter.value='all';search.value='';status.textContent='';
    if(selected)openGroups.add(findGroup(selected).id);
    render();
    if(!dialog.open)dialog.showModal();
  }
  trigger.addEventListener('click',()=>open());
  search.addEventListener('input',render);filter.addEventListener('change',render);
  updateBadge();
  return {open,updateBadge};
}
