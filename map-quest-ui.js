import { ZoneSpawnRegistry } from './map-zone-spawn-registry.js';
import { questGroups } from './map-quest-system.js';
import { campaignChapters,numberedCampaign } from './map-campaign.js';

const get=id=>document.getElementById(id);
const number=new Intl.NumberFormat('zh-TW');
const taipei=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',weekday:'short',month:'numeric',day:'numeric',
  hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const element=(tag,text)=>{
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  return node;
};
const timeUntil=(at,group)=>taipei.format(at+(group==='weekly'?7:1)*86400000);
const outcomes={board:'請前往潮汐港鎮告示板接取。',place:'請到這張地圖接取奇遇。',expired:'委任已換榜，請查看本期目標。',
  weight:'請整理負重後再領取。',capacity:'背包或潮紋幣已滿，獎勵仍可領取。',
  locked:'任務條件未完成或已領取。',storage:'目前無法儲存，獎勵未結算。',materials:'背包中的素材不足。'};

export const guideScoutSpecies=ZoneSpawnRegistry['core-bamboo'].normal.find(species=>species.id.endsWith('-kappa')).id;
export const smartGuideKey='xuanchao-smart-guide-v1';
const handbookCards=[
  ['怎麼變強？','打怪掉技能書。萬國研究所可學職業被動，安全據點鐵匠可鍛造神話裝。','book'],
  ['怎麼賺錢與擴背包？','戰利品會自動入包。白綠裝可自動分解，存夠潮紋幣後每次最多擴充五格，也可在拍賣行出售別職業的技能書。','bag'],
  ['怎麼去其他古文明大陸？','同一板塊可搭馬車。跨海與跨空域時，從港口搭帆船或從飛船塔登船。','travel'],
  ['死亡會怎樣？','先找教堂神官綁定復活點。死亡會扣經驗，紅名還可能噴裝。','church'],
  ['怎麼召喚古代英靈？','用工具列的隨身英靈召喚，或到潮汐港鎮航路司派遣遠征隊。','ancient'],
  ['怎麼自動打王與省電掛機？','點擊首領或用 AUTO 確認開戰，角色會嘗試避開預警並使用允許的保命技能與藥水。開始掛機後可切換省電模式。','boss'],
];

export function mountSmartGuide({storage,complete,objective,navigate,arrival}){
  const bar=get('smart-guide'), action=get('smart-guide-action'), toggle=get('smart-guide-toggle');
  if(!bar)return null;
  const handbook=get('adventure-guide'), prompt=get('arrival-guide');
  let raw;
  try{raw=JSON.parse(storage?.getItem(smartGuideKey)??'null');}catch{ /* Use defaults. */ }
  const state={book:raw?.book??(complete?'done':''),seenMerchant:raw?.seenMerchant===true,church:raw?.church??complete,
    scouts:Math.min(5,Math.max(0,Number(raw?.scouts??(complete?5:0))||0)),
    offered:Array.isArray(raw?.offered)?raw.offered.filter(id=>typeof id==='string'):[],collapsed:false};
  let command=null,arrivalPoint=null,signature='',litControl=null,panelFocus=null;
  function save(){
    try{storage?.setItem(smartGuideKey,JSON.stringify(state));}catch{ /* Keep this session's guide usable. */ }
  }
  function refresh(){
    const target=objective(state);
    command=target?.id;
    const key=JSON.stringify([target,state.collapsed]);
    if(key===signature){spotlight();return;}
    signature=key;
    bar.hidden=!target;
    bar.closest('.game').toggleAttribute('data-smart-guide',Boolean(target));
    action.hidden=state.collapsed;
    action.textContent=target?'▶ '+target.text:'';
    action.title=target?.text??'';
    toggle.textContent=state.collapsed?'+':'−';
    toggle.setAttribute('aria-expanded',String(!state.collapsed));
    spotlight();
  }
  function spotlight(){
    const selectors={book:'#npc-shop [data-guide-book]',church:'#sanctuary-bind',bag:'#bag-expansion summary',learn:'#hero-skill-book [data-upgrade-skill]',equip:'#hero-skill-book [data-assign-skill]',
      scouts:'#combat-auto',funds:'#combat-auto'};
    const active=panelFocus??command;
    const controls=selectors[active]?[...document.querySelectorAll(selectors[active])]:[];
    const control=active==='equip'||active==='learn'?
      controls.find(node=>(node.dataset.assignSkill??node.dataset.upgradeSkill)===state.book&&!node.disabled):
      controls.find(node=>node.id!=='combat-auto'||node.getAttribute('aria-pressed')!=='true');
    if(control===litControl)return;
    litControl?.removeAttribute('data-newbie-spotlight');
    control?.setAttribute('data-newbie-spotlight','');litControl=control;
  }
  action.addEventListener('click',()=>{if(command)navigate(command);});
  toggle.addEventListener('click',()=>{state.collapsed=!state.collapsed;refresh();});
  get('adventure-guide-open').hidden=false;
  get('adventure-guide-open').addEventListener('click',()=>{if(!handbook.open)handbook.showModal();});
  get('adventure-guide-cards').replaceChildren(...handbookCards.map(([heading,copy,id],index)=>{
    const card=element('article'), icon=element('span',['✧','◈','⛵','✚','⚑','⚔'][index]);
    icon.setAttribute('aria-hidden','true');
    const button=element('button','帶我去體驗');button.type='button';button.dataset.experience=id;
    button.addEventListener('click',()=>{handbook.close();navigate(id);});
    card.append(icon,element('h3',heading),element('p',copy),button);
    return card;
  }));
  for(const button of prompt.querySelectorAll('[data-arrival-bind]'))button.addEventListener('click',()=>{
    const point=arrivalPoint;
    arrivalPoint=null;prompt.close();
    if(point)arrival(point,button.dataset.arrivalBind==='yes');
  });
  prompt.addEventListener('cancel',()=>{
    const point=arrivalPoint;arrivalPoint=null;
    if(point)queueMicrotask(()=>arrival(point,false));
  });
  return {refresh,spotlight,focus(id,dialog){
    if(!dialog.open)return;
    panelFocus=id;spotlight();
    dialog.addEventListener('close',()=>{panelFocus=null;spotlight();},{once:true});
  },get firstBook(){return state.book;},get finished(){return Boolean(state.book&&state.church&&state.scouts>=5);},progress(event){
    if(event.type==='book'&&!state.book)state.book=event.skillId;
    else if(event.type==='merchant'&&!state.seenMerchant)state.seenMerchant=true;
    else if(event.type==='sanctuary'&&!state.church)state.church=true;
    else if(event.type==='kill'&&event.zone==='core-bamboo'&&event.tier==='NORMAL'&&event.species===guideScoutSpecies&&state.scouts<5)state.scouts++;
    else return;
    save();refresh();
  }, get scoutsDone(){return state.scouts>=5;},offer(site){
    if(!site||state.offered.includes(site.zoneId)||document.querySelector('dialog[open]'))return false;
    state.offered.push(site.zoneId);save();arrivalPoint=site;
    get('arrival-guide-message').textContent='已抵達新前哨。要現在走到【'+site.churchName+'】綁定復活點嗎？';
    prompt.showModal();return true;
  }};
}

export function mountQuestJournal({enabled,loot,catalog,beforeOpen,navigate,locate,worldName,board,afterClaim,guildEntry=()=>null,openGuild=()=>{}}){
  const dialog=get('quest-journal'), tracker=get('quest-tracker'), button=get('quest-open');
  if(!enabled||!dialog||!tracker||!button)return {open(){},refresh(){},entry(){return null;},notice(){},confirmBoss(){return false;},clearSpotlight(){}};
  const sections=dialog.querySelector('nav'), pane=get('quest-rows'), clock=get('quest-cycle'), message=get('quest-message');
  const titles=get('quest-titles'), action=get('quest-tracker-action'), shrink=get('quest-tracker-toggle');
  const boss=get('quest-boss-confirm'), toast=get('quest-auto-toast');
  let spotlightObserver,spotlightPanel,toastTimer;
  let tab='main', collapsed=false, trackerKey='', puzzle=[], active=null, previousModel='';
  const buttons={};
  let reviewChapter=null, legacyOpen=false, lastCampaignNext=null;
  const mapNumber=value=>String(value).padStart(3,'0');
  const totalMaps=numberedCampaign.length;

  function open(group=tab,key=null){
    if(group==='guild'){openGuild();return;}
    if(!Object.hasOwn(questGroups,group))return;
    tab=group;puzzle=[];message.textContent='';previousModel='';reviewChapter=null;
    if(group==='main'&&key){
      const quest=numberedCampaign.find(quest=>'main/'+quest.id===key);
      if(quest)reviewChapter=quest.chapter;
      else legacyOpen=true;
    }
    beforeOpen();
    if(!dialog.open)dialog.showModal();
    refresh(true);
    if(key)pane.querySelector('[data-quest="'+key+'"]')?.scrollIntoView({block:'nearest'});
  }
  for(const [id,label] of Object.entries(questGroups)){
    const control=element('button',label);control.type='button';
    control.dataset.questTab=id;
    control.addEventListener('click',()=>open(id));buttons[id]=control;sections.append(control);
  }
  button.hidden=false;button.addEventListener('click',()=>open('main'));

  function entry(key){
    if(key.startsWith('guild/'))return guildEntry(key);
    const group=key.split('/')[0], model=loot.quests(group);
    const quest=model?.rows.find(row=>row.key===key&&row.accepted);
    return quest?{quest,period:model.current[group]?.at,step:quest.steps.find(row=>row.done<row.count)}:null;
  }
  function notice(text){
    if(!toast)return;
    clearTimeout(toastTimer);toast.textContent=text;toast.hidden=false;
    toast.showPopover();
    toastTimer=setTimeout(()=>{toast.hidePopover();toast.hidden=true;},4200);
  }
  function clearSpotlight(){
    spotlightObserver?.disconnect();
    spotlightPanel?.querySelectorAll('[data-quest-spotlight]').forEach(node=>node.removeAttribute('data-quest-spotlight'));
    spotlightPanel=null;
  }
  function spotlight(panel,selector){
    clearSpotlight();
    if(!panel?.open||!selector)return;
    spotlightPanel=panel;
    const mark=()=>{
      const target=[...panel.querySelectorAll(selector)].find(node=>node.getClientRects().length);
      panel.querySelectorAll('[data-quest-spotlight]').forEach(node=>{if(node!==target)node.removeAttribute('data-quest-spotlight');});
      target?.setAttribute('data-quest-spotlight','');
    };
    spotlightObserver=new MutationObserver(mark);
    spotlightObserver.observe(panel,{childList:true,subtree:true});
    panel.addEventListener('close',()=>{if(spotlightPanel===panel&&!panel.open)clearSpotlight();},{once:true});
    mark();
  }
  function confirmBoss(name,choose){
    if(!boss||boss.open)return false;
    get('quest-boss-message').textContent='已鎖定 '+name+'。是否開啟全自動打王模式？';
    boss.returnValue='cancel';
    boss.addEventListener('close',()=>choose(boss.returnValue==='engage'),{once:true});
    boss.showModal();
    return true;
  }
  function describe(step){
    return step.event==='material'?'繳交 '+(catalog[step.match.item]?.name??step.match.item):step.label;
  }
  function rewards(reward){
    return [number.format(reward.xp)+' XP',number.format(reward.gold)+' 潮紋幣',
      ...Object.entries(reward.items).map(([id,count])=>(catalog[id]?.name??id)+' ×'+count),
      ...(reward.title?['稱號「'+reward.title+'」']:[])].join(' · ');
  }
  function render(model){
    const {rows,current,context}=model;
    for(const [key,control] of Object.entries(buttons))control.setAttribute('aria-pressed',String(key===tab));
    clock.textContent=tab==='daily'||tab==='weekly'?'台北時間 '+timeUntil(current[tab].at,tab)+' 重置'+
      (tab==='daily'&&!context.board?' · 接取地點為潮汐港鎮告示板':''):
      tab==='side'?'探索地圖以發現地方奇遇。':'遠征章節依序解鎖。';
    titles.hidden=!model.titles.length;titles.querySelector('p').textContent=model.titles.join('、');
    let display=rows;
    if(tab==='side')display=[...rows].sort((a,b)=>Number(b.zone===context.zone)-Number(a.zone===context.zone)||
      Number(a.claimed)-Number(b.claimed)||Number(b.accepted)-Number(a.accepted));
    function cardFor(quest){
      const card=element('article');card.dataset.quest=quest.key;
      const heading=element('h3',quest.title), flag=element('small',quest.skipped?'舊角色已銜接':quest.claimed?'已領取':
        quest.ready?'可領取':quest.locked?'未解鎖'+(quest.min?' · Lv.'+quest.min:''):
          quest.accepted?'進行中':'可接取');
      flag.className='quest-flag';heading.append(flag);
      const story=element('p',quest.story);story.className='quest-story';
      const progress=element('progress');
      const total=quest.steps.reduce((sum,step)=>sum+step.count,0);
      progress.max=total;progress.value=quest.steps.reduce((sum,step)=>sum+step.done,0);
      progress.setAttribute('aria-label',quest.title+'進度');
      const goals=element('ul');
      for(const step of quest.steps){
        const row=element('li',describe(step)+' '+step.done+'/'+step.count);
        if(step.done===step.count)row.dataset.done='true';
        goals.append(row);
      }
      const reward=element('p',rewards(quest.reward));reward.className='quest-reward';
      const controls=element('div');controls.className='quest-controls';
      function command(label,fn,disabled=false){
        const control=element('button',label);control.type='button';control.disabled=disabled;
        control.addEventListener('click',fn);controls.append(control);
      }
      const step=quest.steps.find(step=>step.done<step.count);
      const period=current[tab]?.at;
      function submit(kind){
        const result=loot.questAction(kind,quest.key,period);
        message.textContent=result.status==='success'?(kind==='claim'?'已領取獎勵。':kind==='track'?'已切換追蹤。':'已接取委任。'):
          outcomes[result.status]??'目前無法更新此任務。';
        if(result.reward)afterClaim(result.reward);
        refresh(true);
      }
      if(!quest.locked&&!quest.claimed){
        if(!quest.accepted){
          if(tab==='daily'&&!context.board)command('前往告示板',()=>board());
          else if(tab==='side'&&quest.zone&&context.zone!==quest.zone)
            command('前往 '+(worldName(quest.zone)??'奇遇地圖'),()=>navigate({route:{zone:quest.zone}},quest));
          else command('接取任務',()=>submit('accept'));
        }else if(quest.ready)command('領取獎勵',()=>submit('claim'));
        else if(step){
          command(current.tracked===quest.key?'追蹤中':'追蹤',()=>submit('track'),current.tracked===quest.key);
          command('自動前往',()=>navigate(step,quest));
          if(step.route.landmark&&locate(step)){
            if(step.event==='puzzle'){
              for(const [id,label] of [['dawn','晨星'],['sun','正午'],['dusk','日落']]){
                command(label,()=>{
                  const order=['dawn','sun','dusk'];
                  if(id!==order[puzzle.length]){puzzle=[];message.textContent='石環回到原位，請依碑文順序重試。';return;}
                  puzzle.push(id);
                  message.textContent='石環已對齊 '+puzzle.length+'／3。';
                  if(puzzle.length===3){
                    puzzle=[];
                    if(loot.recordQuest({type:'puzzle',id:quest.id}))refresh(true);
                  }
                });
              }
            }else command('拓印古碑',()=>{
              if(locate(step)&&loot.recordQuest({type:'survey',id:quest.id}))refresh(true);
            });
          }
        }
      }
      if(quest.guide&&quest.accepted)command(quest.guide.label,()=>navigate(quest.guide,{group:'main'}));
      card.append(heading,story,progress,goals,reward,controls);
      return card;
    }

    if(tab!=='main'){pane.replaceChildren(...display.map(cardFor));return;}
    const currentMap=Math.min(totalMaps,current.campaign.next);
    const currentChapter=numberedCampaign[currentMap-1].chapter;
    const selected=campaignChapters[Math.min(reviewChapter??currentChapter,currentChapter)-1];
    const chapterTitle=chapter=>'第 '+chapter.number+' 章・'+chapter.title;
    const overall=element('section');overall.className='campaign-summary';
    const activeTitle=current.campaign.next>totalMaps?'全圖遠征完成':
      chapterTitle(campaignChapters[currentChapter-1])+'（地圖 '+mapNumber(currentMap)+' / '+totalMaps+'）';
    const heading=element('h3',activeTitle);
    const progress=element('progress');progress.max=totalMaps;progress.value=current.campaign.next-1;
    progress.setAttribute('aria-label','200 張探索地圖總進度');
    const chooser=element('label','章節回顧');
    const select=element('select');select.id='quest-campaign-chapter';
    select.append(new Option('目前章節','current'));
    for(const chapter of campaignChapters.filter(chapter=>chapter.last<current.campaign.next)){
      select.append(new Option(chapterTitle(chapter),String(chapter.number)));
    }
    const canReview=selected.last<current.campaign.next;
    select.value=reviewChapter!==null&&canReview?String(selected.number):'current';
    select.addEventListener('change',()=>{reviewChapter=select.value==='current'?null:Number(select.value);refresh(true);});
    chooser.append(select);
    overall.append(heading,progress,chooser);

    const chapterStatus=element('div');chapterStatus.className='campaign-chapter-status';
    const done=Math.max(0,Math.min(10,current.campaign.next-selected.first));
    const summary=element('span',selected.land+'・'+selected.arc+' · '+done+' / 10');
    const chapters=element('progress');chapters.max=10;chapters.value=done;
    chapters.setAttribute('aria-label',chapterTitle(selected)+'進度');
    chapterStatus.append(summary,chapters);
    const legacy=element('details');legacy.className='campaign-legacy';legacy.open=legacyOpen;
    legacy.addEventListener('toggle',()=>{legacyOpen=legacy.open;});
    legacy.append(element('summary','原遠征委任'),...display.filter(quest=>!quest.number).map(cardFor));
    const missions=display.filter(quest=>quest.chapter===selected.number);
    if(reviewChapter===null&&current.campaign.next<=totalMaps){
      const active=missions.find(quest=>quest.accepted);
      if(active){
        missions.splice(missions.indexOf(active),1);
        missions.unshift(active);
      }
    }
    pane.replaceChildren(overall,chapterStatus,...missions.map(cardFor),legacy);
  }
  function refresh(force=false){
    const main=loot.quests('main');
    if(!main)return;
    const next=main.current.campaign.next;
    const completed=lastCampaignNext!==null&&next>lastCampaignNext?numberedCampaign[next-2]:null;
    lastCampaignNext=next;
    if(completed){
      notice('遠征完成 · '+completed.title+' · 獎勵已發放');
      afterClaim(completed.reward);
    }
    const group=main.current.tracked?.split('/')[0];
    const tracked=group==='main'?main:group?loot.quests(group):null;
    const selected=tracked?.rows.find(row=>row.key===main.current.tracked&&row.accepted);
    const trackedGuild=loot.guildTracked;
    const guild=trackedGuild?guildEntry('guild/'+trackedGuild):null;
    const quest=guild?.quest??selected??main.rows.find(row=>row.number&&row.accepted)??main.rows.find(row=>row.accepted);
    const step=quest?.steps.find(row=>row.done<row.count);
    active=quest?{quest,step}:null;
    tracker.hidden=false;
    tracker.dataset.collapsed=String(collapsed);
    const label=quest?'['+(quest.group==='main'?'主線':quest.group==='guild'?'公會':questGroups[quest.group])+'] '+
      (quest.number?mapNumber(quest.number)+' ':'')+
      (step?describe(step)+' ('+step.done+'/'+step.count+')':'領取 '+quest.title):'任務日誌';
    if(trackerKey!==label){
      trackerKey=label;action.textContent=label;action.title=label;
    }
    if(!dialog.open)return;
    const model=tab==='main'?main:loot.quests(tab);
    const key=JSON.stringify([tab,model.current.tracked,model.current[tab]?.at,model.context.zone,model.context.board,
      model.rows.map(row=>[row.key,row.locked,row.accepted,row.claimed,row.steps.map(step=>step.done)])]);
    if(force||key!==previousModel){previousModel=key;render(model);}
  }
  shrink.addEventListener('click',()=>{
    collapsed=!collapsed;shrink.textContent=collapsed?'+':'−';
    shrink.setAttribute('aria-expanded',String(!collapsed));
    shrink.setAttribute('aria-label',collapsed?'展開任務追蹤':'收合任務追蹤');refresh();
  });
  action.addEventListener('click',()=>{
    if(active?.step)navigate(active.step,active.quest);
    else open(active?.quest.group??'main',active?.quest.key);
  });
  return {open,refresh,entry,notice,confirmBoss,spotlight,clearSpotlight,objective:key=>entry(key)?.step??null};
}
