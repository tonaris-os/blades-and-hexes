import { questGroups } from './map-quest-system.js';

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
const outcomes={board:'請前往港鎮告示板或領地城鎮中心接取。',place:'請到這張地圖接取奇遇。',expired:'委任已換榜，請查看本期目標。',
  village:'先建立自己的領地，才能收取軍糧。',weight:'請整理負重後再領取。',capacity:'背包或潮紋幣已滿，獎勵仍可領取。',
  locked:'任務條件未完成或已領取。',storage:'目前無法儲存，獎勵未結算。',materials:'背包中的素材不足。'};

export function mountQuestJournal({enabled,loot,catalog,beforeOpen,navigate,locate,worldName,board,afterClaim}){
  const dialog=get('quest-journal'), tracker=get('quest-tracker'), button=get('quest-open');
  if(!enabled||!dialog||!tracker||!button)return {open(){},refresh(){},objective(){return null;}};
  const sections=dialog.querySelector('nav'), pane=get('quest-rows'), clock=get('quest-cycle'), message=get('quest-message');
  const titles=get('quest-titles'), action=get('quest-tracker-action'), shrink=get('quest-tracker-toggle');
  let tab='main', collapsed=false, trackerKey='', puzzle=[], active=null, previousModel='';
  const buttons={};

  function open(group=tab){
    if(!Object.hasOwn(questGroups,group))return;
    tab=group;puzzle=[];message.textContent='';previousModel='';
    beforeOpen();
    if(!dialog.open)dialog.showModal();
    refresh(true);
  }
  for(const [id,label] of Object.entries(questGroups)){
    const control=element('button',label);control.type='button';
    control.dataset.questTab=id;
    control.addEventListener('click',()=>open(id));buttons[id]=control;sections.append(control);
  }
  button.hidden=false;button.addEventListener('click',()=>open('main'));

  function objective(key){
    const group=key.split('/')[0];
    const quest=loot.quests(group)?.rows.find(row=>row.key===key&&row.accepted);
    return quest?.steps.find(step=>step.done<step.count)??null;
  }
  function describe(step){
    return step.event==='material'?'繳交 '+(catalog[step.match.item]?.name??step.match.item):step.label;
  }
  function rewards(reward){
    return [number.format(reward.xp)+' XP',number.format(reward.gold)+' 潮紋幣',
      ...Object.entries(reward.items).map(([id,count])=>(catalog[id]?.name??id)+' ×'+count),
      ...(reward.food?['領地肉類 +'+reward.food,'駐軍忠誠 +'+reward.loyalty]:[]),...(reward.title?['稱號「'+reward.title+'」']:[])].join(' · ');
  }
  function render(model){
    const {rows,current,context}=model;
    for(const [key,control] of Object.entries(buttons))control.setAttribute('aria-pressed',String(key===tab));
    clock.textContent=tab==='daily'||tab==='weekly'?'台北時間 '+timeUntil(current[tab].at,tab)+' 重置'+
      (tab==='daily'&&!context.board?' · 接取地點為港鎮告示板或領地城鎮中心':''):
      tab==='side'?'探索地圖以發現地方奇遇。':'遠征章節依序解鎖。';
    titles.hidden=!model.titles.length;titles.querySelector('p').textContent=model.titles.join('、');
    let display=rows;
    if(tab==='side')display=[...rows].sort((a,b)=>Number(b.zone===context.zone)-Number(a.zone===context.zone)||
      Number(a.claimed)-Number(b.claimed)||Number(b.accepted)-Number(a.accepted));
    pane.replaceChildren(...display.map(quest=>{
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
          command('前往執行',()=>navigate(step,quest));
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
      card.append(heading,story,progress,goals,reward,controls);
      return card;
    }));
  }
  function refresh(force=false){
    const main=loot.quests('main');
    if(!main)return;
    const group=main.current.tracked?.split('/')[0];
    const selected=group&&loot.quests(group)?.rows.find(row=>row.key===main.current.tracked&&row.accepted);
    const quest=selected??main.rows.find(row=>row.accepted);
    const step=quest?.steps.find(row=>row.done<row.count);
    active=quest?{quest,step}:null;
    tracker.hidden=false;
    tracker.dataset.collapsed=String(collapsed);
    const label=quest?'['+(quest.group==='main'?'主線':questGroups[quest.group])+'] '+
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
    else open(active?.quest.group??'main');
  });
  return {open,refresh,objective};
}
