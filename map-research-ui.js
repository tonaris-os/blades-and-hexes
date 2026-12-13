import { academyOnly,academyGate,academyAdvanced,passivesFor } from './map-hero-skills.js';
import { academyCost,passiveResearchLevel } from './map-academy.js';
import { visibleInterval } from './map-runtime-clock.js';
import { ResearchDomains,ResearchTechRegistry,researchValue,researchQuote,researchQueueCapacity,researchMaxLevel,researchHourglass } from './map-research.js';
import { lootItems } from './map-loot-catalog.js';

const get=id=>document.getElementById(id);
const create=(tag,label)=>{
  const node=document.createElement(tag);if(label)node.textContent=label;return node;
};
const number=value=>value.toLocaleString('zh-TW');
const countdown=ms=>{
  const remaining=Math.max(0,Math.ceil(ms/1000));
  return Math.floor(remaining/60)+' 分 '+String(remaining%60).padStart(2,'0')+' 秒';
};
const helpers={
  pack:'Lv.5 研究佇列擴充至 2 項。',
  auction:'Lv.1 解鎖野外拍賣行。',
  salvage:'Lv.1 解鎖白裝與綠裝過濾。在背包的自動拾取設定啟用。',
  meridian:'Lv.10 解鎖第 5 個心法槽。',
};
function effectText(tech,rank){
  if(tech.format==='switch'){
    return researchValue(tech,rank)?'已解鎖':'待解鎖';
  }
  const raw=researchValue(tech,rank);
  return '+'+(tech.format==='flat'?number(raw):Number((raw*100).toFixed(2))+'%');
}

export function mountResearchLab({loot,available,read,onChanged,onOpen,roleAt,levelAt}){
  const dialog=get('research-lab'),tabs=get('research-tabs'),cards=get('research-techs');
  const queue=get('research-queue'),summary=get('research-queue-label'),status=get('research-status');
  let domain=ResearchDomains[0].id,page='technology',snapshot,stamp='',timer;
  const pages=get('research-pages'),passives=get('research-passives');
  for(const button of pages.children)button.addEventListener('click',()=>{
    page=button.dataset.researchPage;
    status.textContent='';
    render(true);
  });
  const timerFields=new Map();
  tabs.replaceChildren(...ResearchDomains.map(entry=>{
    const button=create('button',entry.name);
    button.dataset.researchDomain=entry.id;button.type='button';
    button.addEventListener('click',()=>{domain=entry.id;render(true);});
    return button;
  }));
  function act(action,id,method,level){
    if(!available())return;
    const result=loot.researchTransaction(action,id,method,level);
    const tech=ResearchTechRegistry[id];
    const messages={academy:'請在安全城鎮開啟萬國研究所。',queue:'研究佇列已滿。',busy:'這項科技已在研究中。',funds:'潮紋幣不足。',materials:'研究材料不足。',
      stale:'這項研究已更新，請重新確認。',storage:'帳號存檔無法更新。請重新開啟角色後再試。',max:'此科技已達最高等級。'};
    status.textContent=result.status==='success'?(action==='start'?'「'+tech.name+'」已加入佇列。':'「'+tech.name+'」研究完成。'):
      messages[result.status]??'研究目前無法更新。';
    if(result.status==='success')onChanged();
    render(true);
  }
  function renderPassives(){
    const role=roleAt(),level=levelAt();
    passives.replaceChildren(...passivesFor(role).map(skill=>{
      const card=create('article'), rank=loot.skillProgress(role.id,skill.id).rank;
      card.dataset.passiveResearch=skill.id;
      card.append(create('h3',skill.name+' · Lv.'+rank),create('p',skill.description));
      if(!academyOnly(role,skill.id))return card;
      const required=passiveResearchLevel(academyGate(skill.id));
      const cost=academyCost(rank+1,academyAdvanced(skill.id),skill.id);
      const gold=(rank+1)*(academyAdvanced(skill.id)?500:100);
      if(!cost){card.append(create('p','已達 Lv.5'));return card;}
      const materials=Object.entries(cost);
      const needs=create('ul');
      needs.append(create('li','角色 Lv.'+required),create('li',number(gold)+' 潮紋幣'));
      for(const [id,count] of materials){
        const owned=loot.countItem(id),line=create('li',lootItems[id].name+' '+owned+' / '+count);
        line.dataset.missing=String(owned<count);needs.append(line);
      }
      const button=create('button',rank?'研究 Lv.'+(rank+1):'學習被動');
      button.type='button';button.dataset.startPassive=skill.id;
      button.disabled=level<required||loot.wallet<gold||materials.some(([id,count])=>loot.countItem(id)<count);
      button.addEventListener('click',()=>{
        const result=loot.researchPassive(role.id,skill.id);
        status.textContent=result.status==='success'?'已研究 '+skill.name+' Lv.'+result.rank+'。':
          ({level:'角色等級不足。',materials:'研究材料不足。',funds:'潮紋幣不足。',academy:'請在安全城鎮開啟萬國研究所。'})[result.status]??'研究未完成。';
        if(result.status==='success')onChanged();
        render(true);
      });
      card.append(needs,button);return card;
    }));
  }
  function render(force=false){
    if(!dialog.open)return;
    const passive=page==='passive';
    get('research-technology').hidden=passive;passives.hidden=!passive;
    for(const button of pages.children)button.setAttribute('aria-pressed',String(button.dataset.researchPage===page));
    if(passive){if(force)renderPassives();return;}
    snapshot=read();
    if(!snapshot){
      status.textContent='此試玩入口需要帳號角色欄位才能研究。';return;
    }
    const {accountResearchLevels:levels,activeResearchQueue:projects}=snapshot;
    const key=[snapshot.revision,domain,loot.revision].join('/');
    if(force||stamp!==key){
      stamp=key;timerFields.clear();
      const capacity=researchQueueCapacity(levels);
      summary.textContent='研究佇列 '+projects.length+' / '+capacity;
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.researchDomain===domain));
      queue.replaceChildren(...projects.map(project=>{
        const item=create('article'), head=create('div'), title=create('strong',ResearchTechRegistry[project.id].name+' Lv.'+project.level);
        const clock=create('time'),bar=create('progress'), buttons=create('div');
        const quote=researchQuote(project.id,project.level);
        bar.max=project.readyAt-project.startedAt;bar.setAttribute('aria-label',title.textContent+'進度');
        clock.setAttribute('aria-label','研究剩餘時間');head.append(title,clock);
        const byGlass=create('button','使用秘術沙漏（'+loot.countItem(researchHourglass)+'）');
        const byCoin=create('button',number(quote.rushCoins)+' 潮紋幣完成');
        byGlass.type=byCoin.type='button';byGlass.dataset.researchRush='hourglass';byCoin.dataset.researchRush='coins';
        byGlass.disabled=!loot.countItem(researchHourglass);byCoin.disabled=loot.wallet<quote.rushCoins;
        byGlass.addEventListener('click',()=>act('accelerate',project.id,'hourglass',project.level));
        byCoin.addEventListener('click',()=>act('accelerate',project.id,'coins',project.level));
        buttons.className='research-accelerate';buttons.append(byGlass,byCoin);item.append(head,bar,buttons);
        timerFields.set(project.id,{clock,bar,project});return item;
      }));
      cards.replaceChildren(...Object.values(ResearchTechRegistry).filter(tech=>tech.domain===domain).map(tech=>{
        const rank=levels[tech.id]??0,quote=researchQuote(tech.id,rank+1);
        const project=projects.find(item=>item.id===tech.id);
        const card=create('article'),title=create('h3',tech.name),level=create('span','Lv.'+rank+' / '+researchMaxLevel);
        card.dataset.researchTech=tech.id;
        const head=create('header');head.append(title,level);
        const next=create('p',tech.label+'　'+effectText(tech,rank)+(quote?' → '+effectText(tech,rank+1):''));
        card.append(head,next);
        if(helpers[tech.id])card.append(create('small',helpers[tech.id]));
        if(!quote)return card;
        const cost=create('ul');
        const amounts=[['潮紋幣',loot.wallet,quote.coins],[lootItems[quote.material].name,loot.countItem(quote.material),quote.quantity],
          ['強化粉末',loot.countItem('enchant_dust'),quote.dust]];
        for(const [label,owned,count] of amounts){
          const line=create('li',label+' '+number(owned)+' / '+number(count));
          line.dataset.missing=String(owned<count);cost.append(line);
        }
        const footer=create('footer'),duration=create('small',countdown(quote.durationMs));
        const button=create('button',project?'研究中':'研究 Lv.'+quote.next);
        button.type='button';button.dataset.startResearch=tech.id;
        button.disabled=Boolean(project)||projects.length>=capacity||amounts.some(([,owned,count])=>owned<count);
        button.addEventListener('click',()=>act('start',tech.id));
        footer.append(duration,button);card.append(cost,footer);return card;
      }));
    }
    const now=loot.now();
    for(const {clock,bar,project} of timerFields.values()){
      clock.textContent=countdown(project.readyAt-now);
      bar.value=Math.max(0,Math.min(bar.max,now-project.startedAt));
    }
  }
  function open(techId){
    if(!available()||dialog.open)return false;
    page=techId==='passive'?'passive':'technology';
    if(ResearchTechRegistry[techId])domain=ResearchTechRegistry[techId].domain;
    onOpen();status.textContent='';stamp='';
    dialog.showModal();render(true);timer=visibleInterval(render,1000);return true;
  }
  dialog.addEventListener('close',()=>{timer?.();timer=undefined;timerFields.clear();});
  return {open,render};
}

