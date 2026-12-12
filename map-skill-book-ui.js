import { academyOnly,academyGate,academyAdvanced,passivesFor,skillsFor } from './map-hero-skills.js';
import { conditions as conditionDefinitions,describeCondition,skillCombo,skillCosts,skillConditions,skillLuckyCondition } from './map-skill-conditions.js';
import { counterDescription, counterFor } from './map-hero-afflictions.js';
import { loadoutPresets,tacticalSkillIndex,supportSkillStart } from './map-skill-loadout.js';
import { paintIcon } from './map-skill-ui.js';
import { manualList,paintManualBook } from './map-skill-manuals.js';
import { mountSkillPreview } from './map-skill-preview.js';
import { castMotionOf } from './map-hero-cast-motion.js';
import { actionTiming,skillManaCost } from './map-combat-mechanics.js';
import { bookForSkill,bookSources } from './map-skill-mastery.js';
import { universalPassives,universalPassiveById } from './map-universal-passives.js';

const byId=id=>document.getElementById(id);
const num=new Intl.NumberFormat('zh-TW');
const make=(tag,text)=>{
  const element=document.createElement(tag);
  if(text!==undefined)element.textContent=text;
  return element;
};
function iconFor(item){
  const canvas=make('canvas');
  canvas.width=canvas.height=32;canvas.setAttribute('aria-hidden','true');
  if(item.kind==='manual')paintManualBook(canvas.getContext('2d'),item,0,0,32);
  else paintIcon(canvas,item);
  return canvas;
}

export function mountSkillBook({current,profileFor=()=>null,loadouts,learned,loot,upgrade,refresh,beforeOpen,impactMode,lowPower}){
  const dialog=byId('hero-skill-book'),title=byId('skill-book-title');
  const slots=byId('skill-book-slots'),list=byId('skill-book-list'),tabs=byId('skill-book-tabs');
  const feedback=byId('skill-book-feedback'), presets=byId('skill-presets');
  const tacticalControls=make('div');tacticalControls.className='skill-book-tactical';
  slots.after(tacticalControls);
  const pageControls=make('div');pageControls.className='skill-book-pages';
  pageControls.setAttribute('role','group');pageControls.setAttribute('aria-label','技能快捷頁');
  slots.before(pageControls);
  const canConfigureSupport=Boolean(byId('combat-support-grid'));
  for(const [id,name] of [['primary','第 1 頁・戰鬥'],['support','第 2 頁・輔助']]){
    const control=make('button',name);control.type='button';control.dataset.slotPage=id;
    pageControls.append(control);
  }
  for(const [id,name] of Object.entries(loadoutPresets)){
    const control=make('button',name);control.type='button';control.dataset.preset=id;presets.append(control);
  }
  const previewPanel=byId('skill-preview'), preview=mountSkillPreview(previewPanel,{impactMode,lowPower});
  dialog.addEventListener('close',preview.stop);
  let slot=0,passiveSlot=0,category='attack',slotPage='primary';
  const slotLabel=slot=>slot>=supportSkillStart?'第 2 頁第 '+(slot-supportSkillStart+1)+' 格':'快捷格 '+(slot+1);

  function universalRow(item,role){
    const state=loot.universalPassives,rank=state.ranks[item.id]??0,preset=loadouts.preset(role),equipped=state.presets[preset].indexOf(item.id);
    const line=make('li'),text=make('div'),actions=make('div');line.dataset.universalPassive=item.id;
    text.append(make('strong',item.name),make('span',rank?'　Lv.'+rank:'　未習得'),make('p',item.description),make('small','首領限定技能書 '+loot.countItem(item.book)+' 本 · 每次消耗 1 本'));
    const upgrade=make('button',rank?'升級':'學習');upgrade.type='button';upgrade.dataset.universalUpgrade=item.id;upgrade.disabled=rank===5||loot.countItem(item.book)<1;
    const equip=make('button',equipped>=0?'卸下第 '+(equipped+1)+' 格':'裝到第 '+(passiveSlot+1)+' 格');equip.type='button';equip.dataset.universalEquip=item.id;equip.disabled=!rank;
    actions.className='skill-book-actions';actions.append(upgrade,equip);line.append(iconFor({id:item.id,color:'#d4b76d',icon:'tome'}),text,actions);return line;
  }

  function skillRow(item,role,bar){
    const progress=loot.skillProgress(role.id,item.id);
    const line=make('li'),text=make('div'),name=make('strong',item.name),actions=make('div');
    line.dataset.skillId=item.id;
    const rank=progress.rank?'Lv.'+progress.rank:'未習得（需使用對應技能書學習）';
    line.dataset.learned=String(Boolean(progress.rank));
    text.append(name,make('span','　'+rank),make('p',item.description));
    const maxed=progress.rank===progress.max;
    const availableBooks=loot.bookCount(item.id);
    const book=bookForSkill(item.id), source=bookSources[book?.bookTier];
    const academy=academyOnly(role,item.id);
    const progressText=item.innate?'初始習得 · 自動生效':maxed?'已滿級':academy?(academyAdvanced(item.id)?'進階':'基礎')+'被動 · 研究院 Lv.'+academyGate(item.id)+' 解鎖 · '+(item.companion?'古文明符文石與地圖首領研究印記':academyAdvanced(item.id)?'精英、地圖與區域首領素材':'一般怪物素材')+'及潮紋幣':[
      progress.practiceCost?'熟練度 '+num.format(progress.practice)+' / '+num.format(progress.practiceCost)+' · 技能命中 +1／+2':null,
      progress.books?'同名書 '+availableBooks+' / '+progress.books:null,
      !progress.rank&&source?source+'／拍賣行':null,
    ].filter(Boolean).join(' · ');
    if(category!=='passive'){
      const conditions=skillConditions(item);
      const costs=skillCosts(item);
      for(const effect of conditions){
        const hint=make('small',describeCondition(effect));
        hint.className='skill-condition';text.append(hint);
      }
      const lucky=skillLuckyCondition(item);
      if(lucky){
        const hint=make('small',Math.round(lucky.chance*100)+'%＋精神加成觸發 '+describeCondition(lucky));
        hint.className='skill-condition';text.append(hint);
      }
      for(const cost of costs){
        const hint=make('small','施法代價 · '+describeCondition(cost));
        hint.className='skill-condition self-condition';text.append(hint);
      }
      const combo=skillCombo(item);
      if(combo){
        const hint=make('small',combo.label+' · 對'+conditionDefinitions[combo.condition].name+'目標造成 ×'+combo.multiplier+' 傷害');
        hint.className='skill-condition positive-condition';text.append(hint);
      }
      const counter=counterFor(item);
      if(counter){
        const hint=make('small',counterDescription(counter));
        hint.className='skill-condition positive-condition';text.append(hint);
      }
      const profile=profileFor(role), {windup,recovery}=actionTiming(item,castMotionOf(role,item),profile);
      text.append(make('small',skillManaCost(item,profile)+' MP　冷卻 '+(item.cooldown/1000)+' 秒　前搖 '+(windup/1000)+' 秒　收勢 '+(recovery/1000)+' 秒'));
      const index=bar.indexOf(item),support=slot>=supportSkillStart,manual=slot===tacticalSkillIndex;
      const equipped=manual?loadouts.tactical(role)===item:index===(support?slot-supportSkillStart:slot);
      const label=manual?(equipped?'手動格已配置':'裝到手動格'):
        equipped?slotLabel(slot):support?'裝到輔助第 '+(slot-supportSkillStart+1)+' 格':
        index>=0?'第 '+(index+1)+' 格':'裝到第 '+(slot+1)+' 格';
      const button=make('button',label);
      button.type='button';button.dataset.assignSkill=item.id;
      button.draggable=Boolean(progress.rank);
      button.addEventListener('dragstart',event=>event.dataTransfer.setData('text/plain',item.id));
      button.setAttribute('aria-label','裝備 '+item.name);
      button.disabled=!progress.rank||equipped||support&&item.category!=='support';
      const demo=make('button','試招');
      demo.type='button';demo.dataset.previewSkill=item.id;
      demo.setAttribute('aria-label','試招 '+item.name);
      actions.append(button,demo);
    }
    const info=make('small',progressText);info.className='skill-mastery-progress';
    text.append(info);
    if(!maxed&&!academy){
      const increase=make('button',progress.rank?'升級':'學習');
      increase.type='button';increase.dataset.upgradeSkill=item.id;
      increase.setAttribute('aria-label',(progress.rank?'升級 ':'學習 ')+item.name);
      increase.disabled=progress.practice<progress.practiceCost||availableBooks<progress.books;
      actions.append(increase);
    }
    actions.className='skill-book-actions';
    line.append(iconFor(item),text,actions);
    return line;
  }

  function show(){
    const role=current(),support=slotPage==='support',bar=support?loadouts.support(role):loadouts.get(role);
    const offset=support?supportSkillStart:0;
    title.textContent=role.name+'技能冊';
    for(const control of presets.querySelectorAll('button'))
      control.setAttribute('aria-pressed',String(control.dataset.preset===loadouts.preset(role)));
    pageControls.hidden=!canConfigureSupport||category==='passive';
    for(const control of pageControls.querySelectorAll('button'))
      control.setAttribute('aria-pressed',String(control.dataset.slotPage===slotPage));
    tacticalControls.hidden=category==='passive';
    if(!tacticalControls.hidden){
      if(support)showSupportControls(bar);
      else showTacticalControls(role);
    }
    slots.toggleAttribute('data-universal-slots',category==='passive');
    slots.setAttribute('aria-label',category==='passive'?'通用被動格':support?'第 2 頁輔助快捷格':'第 1 頁戰鬥快捷格');
    if(category==='passive'){
      const choices=loot.universalPassives.presets[loadouts.preset(role)];
      slots.replaceChildren(...choices.map((id,index)=>{const button=make('button',(index+1)+' · '+(universalPassiveById[id]?.name??'空白'));button.type='button';button.dataset.passiveSlot=String(index);button.setAttribute('aria-pressed',String(index===passiveSlot));return button;}));
    }else slots.replaceChildren(...bar.map((item,index)=>{
      const targetSlot=offset+index;
      const button=make('button');button.type='button';button.dataset.configureSlot=String(targetSlot+1);
      button.setAttribute('aria-label',slotLabel(targetSlot)+' '+(item?.name??'空白'));
      button.setAttribute('aria-pressed',String(targetSlot===slot));
      button.addEventListener('dragover',event=>event.preventDefault());
      button.addEventListener('drop',event=>{
        event.preventDefault();slot=targetSlot;assign(event.dataTransfer.getData('text/plain'));show();
      });
      button.append(make('small',String(index+1)));
      if(item)button.append(iconFor(item));
      button.append(make('span',item?.name??'空白'));
      return button;
    }));
    for(const button of tabs.querySelectorAll('button'))
      button.setAttribute('aria-pressed',String(button.dataset.skillCategory===category));
    const known=learned(role.id), bookPassives=manualList.filter(item=>known[item.id]||loot.bookCount(item.id));
    const rows=category==='passive'?[...passivesFor(role),...bookPassives]:skillsFor(role).filter(skill=>skill.category===category);
    if(category==='passive'){
      const heading=label=>{const li=make('li',label);li.className='skill-group';return li;};
      const innate=rows.filter(item=>item.innate);
      list.replaceChildren(...(innate.length?[heading('天生被動'),...innate.map(item=>skillRow(item,role,bar))]:[]),heading('基礎流派被動（1～4）'),...rows.filter(item=>!item.companion&&academyOnly(role,item.id)&&!academyAdvanced(item.id)).map(item=>skillRow(item,role,bar)),
        heading('進階奧義被動（5～8）'),...rows.filter(item=>!item.companion&&academyOnly(role,item.id)&&academyAdvanced(item.id)).map(item=>skillRow(item,role,bar)),
        ...(rows.some(item=>item.companion)?[heading('專屬召喚被動'),...rows.filter(item=>item.companion).map(item=>skillRow(item,role,bar))]:[]),
        heading('通用被動 · 最多裝備 '+loot.collection.passiveSlots+' 個'),...universalPassives.map(item=>universalRow(item,role)),
        ...bookPassives.map(item=>skillRow(item,role,bar)));
    }else list.replaceChildren(...rows.map(item=>skillRow(item,role,bar)));
    const attacks=skillsFor(role).filter(skill=>skill.category==='attack').length;
    const acquired=skillsFor(role).filter(skill=>loot.knowsSkill(role.id,skill.id)).length;
    byId('skill-book-count').textContent='已習得 '+acquired+' / '+skillsFor(role).length+' 主動技　·　'+attacks+' 攻擊 · '+(skillsFor(role).length-attacks)+' 輔助 · '+
      passivesFor(role).length+' 職業被動'+(bookPassives.length?' · '+bookPassives.length+' 素質心法':'');
  }

  function showTacticalControls(role){
    const chosen=loadouts.tactical(role);
    const pick=make('button',chosen?'手動戰術格 · '+chosen.name:'配置手動戰術格');
    pick.type='button';pick.dataset.configureTactical='';
    pick.setAttribute('aria-pressed',String(slot===tacticalSkillIndex));
    tacticalControls.replaceChildren(pick);
    if(chosen){
      const clear=make('button','卸下');clear.type='button';clear.dataset.clearTactical='';
      clear.setAttribute('aria-label','卸下手動戰術技能');tacticalControls.append(clear);
    }else{
      const known=skillsFor(role).filter(skill=>loot.knowsSkill(role.id,skill.id));
      const suggested=known.find(skill=>skillConditions(skill).some(effect=>effect.type==='silence'))??
        known.find(skill=>skill.heal||skill.buff?.type==='guard')??known.find(skill=>skill.execute)??known.find(skill=>skill.power);
      tacticalControls.append(make('small',suggested?'推薦 '+suggested.name+' · 僅手動施放':'可配置已習得的打斷、保命或爆發技能'));
    }
  }
  function showSupportControls(bar){
    const note=make('small','輔助格僅手動施放。可將已習得的輔助技能移到這裡。');
    tacticalControls.replaceChildren(note);
    if(bar[slot-supportSkillStart]){
      const clear=make('button','卸下');clear.type='button';clear.dataset.clearSupport='';
      clear.setAttribute('aria-label','卸下第 2 頁選取的輔助技能');tacticalControls.append(clear);
    }
  }
  function open(skillId,{tactical=false,supportSlot}={}){
    beforeOpen();
    const role=current(),skill=skillId&&skillsFor(role).find(entry=>entry.id===skillId);
    const empty=loadouts.get(role).findIndex(entry=>!entry);
    const support=canConfigureSupport&&Number.isInteger(supportSlot);
    slotPage=support?'support':'primary';
    slot=support?supportSkillStart+supportSlot:tactical?tacticalSkillIndex:skill&&empty>=0?empty:0;
    category=support?'support':skill?.category??(tactical?loadouts.tactical(role)?.category:null)??'attack';feedback.textContent='';
    show();
    if(!dialog.open)dialog.showModal();
    if(skill)list.querySelector('[data-skill-id="'+skill.id+'"]')?.scrollIntoView({block:'nearest'});
  }
  byId('hero-skill-open').addEventListener('click',()=>open());
  function assign(id){
    const role=current();
    const manual=slot===tacticalSkillIndex,support=slot>=supportSkillStart,supportIndex=slot-supportSkillStart;
    const changed=support?loadouts.setSupport(role,supportIndex,id):manual?loadouts.setTactical(role,id):loadouts.set(role,slot,id);
    if(changed){
      const skill=support?loadouts.support(role)[supportIndex]:manual?loadouts.tactical(role):loadouts.get(role)[slot];
      feedback.textContent=(manual?'手動戰術格':slotLabel(slot))+' 已換成 '+skill.name+'。';
      refresh();
    }
  }
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-preview-basic')){
      preview.showBasic(current());
      previewPanel.scrollIntoView({block:'nearest'});
      return;
    }
    if(button.dataset.previewSkill){
      const role=current(), id=button.dataset.previewSkill;
      preview.show(role,skillsFor(role).find(skill=>skill.id===id),Math.max(1,loot.skillProgress(role.id,id).rank));
      previewPanel.scrollIntoView({block:'nearest'});
      return;
    }
    if(button.dataset.universalUpgrade){
      const result=loot.upgradeUniversalPassive(button.dataset.universalUpgrade);feedback.textContent=result.status==='success'?'已提升至 Lv.'+result.rank:result.status==='combat'?'戰鬥中無法學習或升級通用被動。':'無法學習或升級。';refresh();
    }else if(button.dataset.passiveSlot!==undefined){
      passiveSlot=Number(button.dataset.passiveSlot);feedback.textContent='已選通用被動第 '+(passiveSlot+1)+' 格。';
    }else if(button.dataset.universalEquip){
      const id=button.dataset.universalEquip,preset=loadouts.preset(current()),equipped=loot.universalPassives.presets[preset].indexOf(id);
      const result=loot.equipUniversalPassive(preset,equipped>=0?equipped:passiveSlot,equipped>=0?null:id);
      feedback.textContent=result.status==='success'?'通用被動已更新。':result.status==='combat'?'戰鬥中無法更換通用被動。':'無法更換通用被動。';refresh();
    }else if(button.dataset.preset){
      if(!loot.canChangeUniversalPassives()){feedback.textContent='戰鬥中無法切換預設。';show();return;}
      if(loadouts.setPreset(current(),button.dataset.preset)){
        feedback.textContent='已切換至 '+loadoutPresets[button.dataset.preset]+'。';refresh();
      }
    }else if(button.dataset.slotPage){
      slotPage=button.dataset.slotPage;
      const support=slotPage==='support';
      slot=support?supportSkillStart:0;
      category=support?'support':'attack';
      feedback.textContent='';
    }else if(button.hasAttribute('data-clear-support')){
      if(loadouts.setSupport(current(),slot-supportSkillStart,null))refresh();
      feedback.textContent='已卸下'+slotLabel(slot)+'的輔助技能。';
    }else if(button.hasAttribute('data-configure-tactical')){
      slot=tacticalSkillIndex;feedback.textContent='選擇要保留手動施放的技能。';
    }else if(button.hasAttribute('data-clear-tactical')){
      if(loadouts.setTactical(current(),null))refresh();
      feedback.textContent='已卸下手動戰術技能。';
    }else if(button.dataset.configureSlot!==undefined){
      slot=Number(button.dataset.configureSlot)-1;
      if(category==='passive')category='attack';
      feedback.textContent='已選'+slotLabel(slot)+'。';
    }else if(button.dataset.skillCategory){
      category=button.dataset.skillCategory;
      if(category==='attack'&&slotPage==='support'){slotPage='primary';slot=0;}
      feedback.textContent='';
    }else if(button.dataset.assignSkill){
      assign(button.dataset.assignSkill);
    }else if(button.dataset.upgradeSkill){
      feedback.textContent=upgrade(button.dataset.upgradeSkill);
    }else return;
    show();
  });
  return {dialog,open};
}
