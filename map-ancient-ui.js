import { ancientHeroes,ancientHero,ancientLevel,ancientMaxHp,ancientCanArm } from './map-ancient-heroes.js';
import { gearTemplate } from './map-equipment-system.js';

export function mountAncientDialog({session,loot,available,onOpen,onChanged}){
  const dialog=document.getElementById('ancient-dialog'), contents=document.getElementById('ancient-contents');
  const status=document.getElementById('ancient-status');
  const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;contents.append(el);return el;};
  function command(action){
    if(!available())return;
    try{
      const result=session.ancientCommand(action);
      status.textContent=result.status==='success'?'英靈狀態已更新。':
        ({locked:'英靈正在遠征。',funds:'潮紋幣不足。',cooldown:'英靈契約尚在冷卻。'})[result.status]??'尚未符合操作條件。';
      if(result.status==='success'){loot.refresh();onChanged();render();}
    }catch(error){status.textContent=error.message;}
  }
  function render(){
    contents.replaceChildren();
    const {hero,readyAt}=session.ancient;
    if(!hero){
      const select=add('select','');select.setAttribute('aria-label','選擇古代英靈');
      const groups=new Map();
      for(const guide of ancientHeroes){
        const name=guide.civilization;
        if(!groups.has(name)){const group=document.createElement('optgroup');group.label=name;groups.set(name,group);select.append(group);}
        groups.get(name).append(new Option(guide.name+' · '+guide.position,guide.id));
      }
      const summon=add('button','召喚古代英靈');
      summon.disabled=readyAt>loot.now();
      if(summon.disabled)add('p','契約冷卻至 '+new Date(readyAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}));
      summon.addEventListener('click',()=>command({kind:'summon',id:select.value}));
      return;
    }
    const guide=ancientHero(hero.id);
    add('h3',guide.name+' · Lv.'+ancientLevel(hero));
    add('p',guide.position+' · '+guide.skill+' · 生命 '+hero.hp+' / '+ancientMaxHp(hero)+' · 忠誠 '+hero.loyalty+' · 軍功 '+hero.merit);
    if(session.ancientOnExpedition){add('p','目前正由航路司派遣遠征。');return;}
    add('p','野外隨行，協助討伐一般怪及精英怪。');
    const select=add('select','');select.setAttribute('aria-label','英靈武器');
    select.append(new Option('卸下武器',''));
    for(const item of session.sharedStorage.items.filter(item=>ancientCanArm(hero,item)))
      select.append(new Option(gearTemplate(item.id).name+' +'+(item.enchant??0),item.uid));
    select.value=hero.weaponUid??'';
    add('button','更新武器').addEventListener('click',()=>command({kind:'arm',uid:select.value||null}));
    add('button','賞賜 · 85 潮紋幣').addEventListener('click',()=>command({kind:'gift'}));
    const award=add('button','授予遠征金星軍功勳章');
    award.disabled=!loot.countItem('quest_gold_medal');
    award.addEventListener('click',()=>command({kind:'award'}));
    add('button','晉升英靈勳階').addEventListener('click',()=>command({kind:'medal'}));
  }
  return {open(){
    if(!session||!available())return false;
    if(dialog.open)return true;
    onOpen();status.textContent='';render();dialog.showModal();return true;
  }};
}
