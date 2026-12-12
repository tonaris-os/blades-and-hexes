import { chargeEligible,chargeReadyAt } from './map-village-tactics.js';
import { eventDay } from './map-handover-events.js';
import { canAffordVillage,canPlaceVillageBuilding,createVillage,advanceVillage,hasVillageBuilding,villageBirthLevel,villageOrder,
  villagePopulation,villageTrainingSpace,villageSquads,villageUnitStats,villageSiegeProtection,rationSeconds,villageCenterLevel,villageBuildingUpgrade,
  villageMonsterRange,villageTerrain,villageFieldStrike,villageSafePoint,villageMilitaryPower,
  villageRaidsUnlocked,villageRaidCenterLevel,villageRaidUnlockText } from './map-village-rts.js';
import { ancientHeroes,ancientHero,ancientLevel,ancientMaxHp,ancientMedals,ancientCanArm } from './map-ancient-heroes.js';
import { soldierMedals } from './map-village-honor.js';
import { estimateEstate,estateTax } from './map-village-estate.js';
import { VillageScene,villageOverviewZoom } from './map-village-rts-art.js';
import { villageBuildingPortrait,villageWorkerPortrait } from './map-village-art-assets.js';
import { villageGuide } from './map-village-guide.js';
import { mountExpeditionPane } from './map-expedition-ui.js';
import { mountVillageCommunity } from './map-village-community-ui.js';
import { worldBlockId } from './map-world-regions.js';
import { armorClasses,armorLabels,eligibleVillageForge,equipmentBlueprint,equipmentPartName,
  equipmentSets,equipmentSlots,equipmentTiers,equipStatus,forgeCores,gearTemplate,mythicSetText } from './map-equipment-system.js';
import { gearLabel } from './map-equipment-rules.js';
import { lootItems,rarityInfo } from './map-loot-catalog.js';
import { resourceNames,resourceNodes,villageAges,villageBuildings,villageCampaigns,villageCaps,
  villageCenter,villageCultures,villageOfflineHours,villageSize,villageUnits } from './map-village-rts-data.js';

const messages={funds:'領地資源不足。',locked:'請確認時代、前置建築與生產佇列。',cap:'編制已滿。村民需增建民宅，軍隊需增建或升級同兵種軍事建築。',
  coins:'潮紋幣不足，無法募兵。',chargeCooldown:'全軍衝鋒冷卻中。',
  worker:'請先選擇村民，或指派一名可用村民。',place:'無法在這裡建造。請換到領地內的空地。',
  army:'請選擇境內軍隊。',siege:'遠征須至少 3 人，且至少一件攻城武器。',invalid:'目前無法執行這項命令。'};
const byId=id=>document.getElementById('village-'+id);
const number=n=>n.toLocaleString('zh-TW');
const names=cost=>Object.entries(cost).map(([id,n])=>resourceNames[id]+' '+number(n)).join(' · ');
const elapsed=n=>n>=60?Math.floor(n/60)+' 分 '+n%60+' 秒':n+' 秒';
function rebuildTime(remaining){
  if(remaining<60_000)return Math.ceil(remaining/1000)+' 秒';
  const minutes=Math.floor(remaining/60_000);
  return Math.floor(minutes/1440)+' 天 '+Math.floor(minutes%1440/60)+' 小時 '+minutes%60+' 分';
}
const journalTime=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const logLabels={resources:'資源刷新',wages:'薪水',tax:'居民稅收',mint:'鑄幣',market:'市場',visit:'訪客',siege:'戰報',honor:'授勳'};
const element=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
const military=u=>u.kind!=='villager'&&u.order!=='expedition';
const workerJobs={wood:'採集木頭',stone:'開採石頭',gold:'採集黃金',food:'狩獵／採集肉類',build:'建造／維修房屋',idle:'休息待命'};
const groupTitle={workers:'村民',build:'建造建築',military:'軍事與英雄',affairs:'領地事務'};
const branchLabels={infantry:'步兵',ranged:'弓兵',cavalry:'騎兵',siege:'攻城器'};
const primaryTabs={workers:'workers',build:'build',military:'train',affairs:'overview'};
const buildOrder=['house','lumber','mill','mint','barracks','academy','blacksmith','market','tower','wall','farm','mine','range','stable','workshop','gate'];
const emptySelection=()=>({building:1,units:new Set(),worker:null});

export function mountVillageRTS({session,loot,announce,enter,exit,sound,roleAt,zoneAt,stats,statsChanged,openQuests,materialGuide,lowPower=()=>false}){
  const dialog=byId('rts');
  if(!session||!dialog)return {open:()=>false,openBorder:()=>false,openHeroes:()=>false,openEstate:()=>false,openQuestTab:()=>false,canForge:()=>false,background(){},worldClock(){}};
  const canvas=byId('field'), scene=new VillageScene(canvas,byId('radar'));
  const builds=byId('contents'),notice=byId('notice'),drawer=byId('drawer'),blueprints=byId('blueprints');
  const cooldownLabel=byId('rebuild-cooldown');
  const collapseAlert=byId('defeat'),tabs=[...dialog.querySelectorAll('[data-village-tab]')];
  const workerPanel=byId('worker-panel'),workersToggle=byId('workers-toggle');
  const dock=[...dialog.querySelectorAll('[data-village-dock]')],tabBar=dialog.querySelector('.village-tabs');
  const closeDrawer=byId('collapse'),workerActions=byId('worker-actions'),recruitWorker=byId('train-villager');
  const guideButton=byId('next-step'),guideCopy=byId('next-copy'),navigation=dialog.querySelector('.village-navigation');
  const blueprintControls=new Map();
  const chargeButton=byId('charge'),followButton=byId('follow-marshal');
  let followMarshal=false;
  let guide=null,noticeTimer=0,adventureEntry=false;
  const workerControls=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const portrait=matchMedia('(max-width: 767px) and (orientation: portrait)');
  let village=structuredClone(session.data.villageRTS),selected=emptySelection(),tab='workers',enemy=false,site='shogun',placement=null,goal=false;
  let frame=0,lastTick=0,lastDraw=0,lastPersist=0,lossSeen=0,defeatAt=0,tradeMessage='',reported='';
  const chosenArmy=new Set();
  const homeArmy=()=>village.units.filter(military);
  const chosen=()=>homeArmy().filter(unit=>chosenArmy.has(unit.id));
  let savePending=false,catchingUp=false,catchupTimer=0,wageCharges=0,harvest=null;
  let forgeTier=1,forgeSet='',forgePart='';
  let culture='亞洲',heroChoice=ancientHeroes[0].id,heroSearch='',askingPrice=1500,guardSize=12,marketCheck=0;
  let battlefieldHero={...villageCenter},defense={},ancientDirty=false,offlineReplay=false,raidNotice=-1;
  let fieldHitAt=0,viewedReport=0;
  const reportDialog=byId('offline-report');
  const rebuildRemaining=(now=Date.now())=>session.data.villageRTS?0:Math.max(0,session.data.villageRebuildCooldownUntil-now);
  function renderRebuildCooldown(now){
    const left=rebuildRemaining(now),wasActive=!cooldownLabel.hidden;
    const text=left?'領地產權轉讓冷卻中，尚需等待 '+rebuildTime(left)+' 後方可重新建立村莊。':'';
    cooldownLabel.hidden=!left;
    if(cooldownLabel.textContent!==text)cooldownLabel.textContent=text;
    return wasActive!==(left>0);
  }
  function reloadVillage(){
    village=structuredClone(session.data.villageRTS);savePending=false;wageCharges=0;harvest=null;ancientDirty=false;
  }
  const canForge=()=>dialog.open&&community.view==='own'&&!community.war()&&!enemy;
  const community=mountVillageCommunity({session,loot,roleAt,stats,announce,sound,bridge:{
    beforeNetwork:()=>!wageCharges&&!harvest||persist(),
    state:()=>village,reload:reloadVillage,
    message:text=>{tradeMessage=text;},reset:()=>scene.reset(false),render,statsChanged,researchMilitary,
  }});

  function researchMilitary(family,name){
    update(Date.now());
    if(catchingUp||community.view!=='own'||community.war()||!persist())return;
    try{
      const result=session.researchVillageMilitary(family);
      if(result.status==='success'){village=session.data.villageRTS;loot.refresh();sound?.('click');}
      tradeMessage=result.status==='success'?'已完成 '+name+' Lv.'+result.level+'。':
        {funds:'木頭、石頭或潮紋幣不足。',materials:'軍事圖紙或素材不足。'}[result.status]??'目前無法研究。';
    }catch{tradeMessage='研究寫入失敗，請重試。';}
    render();
  }

  function persist(){
    if(!village)return true;
    try{
      if(wageCharges||village.residentTax||village.wageDebt&&loot.wallet>=village.wageDebt){
        const result=session.commitVillageFinance(village,0,wageCharges,ancientDirty?defense.ancient:undefined,harvest);
        if(result.status!=='success')return false;
        reloadVillage();loot.refresh();
      }else{
        session.commitVillage(village,ancientDirty?defense.ancient:undefined,harvest);
        if(harvest)loot.refresh();
      }
      harvest=null;ancientDirty=false;
      savePending=false;lastPersist=Date.now();return true;
    }
    catch{savePending=true;return false;}
  }
  function update(now,flush=false,opening=false){
    const before=community.ownWar();
    if(before&&(wageCharges||village?.residentTax)&&!persist())return false;
    const activity=community.pulse(now);
    if(now>=marketCheck){
      marketCheck=now+15_000;
      const account=session.villageDirectory();
      if(account.network.estateListings[session.villageOwner]&&now-account.network.estateListings[session.villageOwner].at>=90_000)
        estateCommand({kind:'estate-auto'},true);
    }
    if(!village)return activity;
    if(community.ownWar())return true;
    if(Math.floor(now/1000)-village.time>90)offlineReplay=true;
    if(!ancientDirty)defense.ancient=structuredClone(session.ancientOnExpedition?{hero:null}:session.ancient);
    const ancientBefore=JSON.stringify(defense.ancient);
    defense.offline=offlineReplay||document.hidden;
    defense.universalPassives=loot.universalPassiveEffects();
    defense.onHarvest=(quantity,seconds)=>{
      const day=eventDay(seconds*1000);
      if(quantity<=0||day!==eventDay(now))return;
      if(harvest?.at!==day)harvest={at:day,quantity:0};
      harvest.quantity+=quantity;
    };
    const changed=advanceVillage(village,now,60,debt=>{
      if(loot.wallet+(village.residentTax??0)-wageCharges<debt)return false;
      wageCharges+=debt;return true;
    },defense);
    ancientDirty=ancientDirty||ancientBefore!==JSON.stringify(defense.ancient);
    catchingUp=village.time<Math.floor(now/1000);
    if(!catchingUp)offlineReplay=false;
    if(catchingUp&&!document.hidden&&!catchupTimer)catchupTimer=setTimeout(()=>{
      catchupTimer=0;
      if(update(Date.now())&&dialog.open)render();
    },0);
    if(changed)savePending=true;
    if(!opening&&!dialog.open&&!document.hidden&&village.raidUnlockNoticePending){
      village.raidUnlockNoticePending=false;
      savePending=true;
      announce(villageRaidUnlockText);
    }
    if(village.losses>lossSeen&&dialog.open){
      lossSeen=village.losses;defeatAt=performance.now();enemy=false;scene.reset(false);
      selected=emptySelection();chosenArmy.clear();placement=null;goal=false;
      collapseAlert.hidden=false;sound?.('shattered');
    }
    if(!dialog.open&&village.lastEvent?.loss&&village.lastEvent.at!==reported){
      reported=village.lastEvent.at;announce(village.lastEvent.text);
    }
    if(village.raid&&village.nextRaid!==raidNotice&&!defense.offline){
      const message='村莊烽火｜怪物攻城軍團已抵達外圍。';
      raidNotice=village.nextRaid;
      if(dialog.open&&community.view==='own')tradeMessage=message;
      else announce(message);
      sound?.('boss');
    }
    if(dialog.open&&community.view==='own'&&!enemy&&village.time>fieldHitAt){
      fieldHitAt=village.time;
      const danger=village.raid?.units??(villageSafePoint(battlefieldHero)?[]:village.wilds);
      const attacking=danger.filter(unit=>unit.hp>0&&Math.hypot(unit.x-battlefieldHero.x,unit.y-battlefieldHero.y)<3);
      if(attacking.length){
        const damage=attacking.reduce((sum,u)=>sum+villageUnitStats(u).attack,0);
        battlefieldHero.hp=Math.max(0,battlefieldHero.hp-damage);
        if(!battlefieldHero.hp){
          battlefieldHero={...villageCenter,hp:Math.ceil(battlefieldHero.max*.4),max:battlefieldHero.max};
          tradeMessage='外圍怪物擊退你，已撤回城鎮中心。';
        }
      }else if(villageSafePoint(battlefieldHero))battlefieldHero.hp=Math.min(battlefieldHero.max,battlefieldHero.hp+4);
    }
    const reports=(village.defenseReports??[village.defenseReport]).filter(r=>r?.offline&&r.at>(village.reportSeen??0));
    if(reports.length&&!catchingUp&&!document.hidden&&
      reportDialog&&!document.querySelector('dialog[open]')){
      viewedReport=reports.at(-1).at;
      byId('report-text').textContent=reports.map(r=>journalTime.format(new Date(r.at*1000))+' · '+r.text).join('\n\n');
      reportDialog.showModal();
    }
    if(village.campaign===null&&enemy){enemy=false;scene.reset(false);}
    if(savePending&&(flush||!catchingUp&&(!dialog.open||village.lastEvent?.at===village.time||now-lastPersist>=5000)))
      if(!persist()&&dialog.open)tradeMessage='領地無法存檔。請稍後重試。';
    return changed||activity;
  }
  reportDialog?.addEventListener('close',()=>{
    if(!village||!viewedReport)return;
    village.reportSeen=viewedReport;persist();
  });
  function issue(order){
    update(Date.now());
    if(catchingUp){render();return false;}
    if(community.view!=='own'||community.war()){
      tradeMessage='訪問或攻城期間無法改動領地建設。';render();return false;
    }
    if((wageCharges||village.residentTax)&&!persist()){tradeMessage='薪水結算尚未儲存，請重試。';render();return false;}
    const recruit=order.type==='train'&&villageUnits[order.kind]?.coins;
    if(recruit){
      if(!persist()){tradeMessage='結算尚未儲存，請重試。';render();return false;}
      try{
        const status=session.recruitVillage(order);
        if(status==='success'){village=session.data.villageRTS;loot.refresh();tradeMessage='';sound?.('click');}
        else tradeMessage=messages[status]??messages.invalid;
        render();return status==='success';
      }catch{tradeMessage='招募寫入失敗，資源與潮紋幣已保留。';render();return false;}
    }
    const next=structuredClone(village),result=villageOrder(next,order);
    if(result==='success'){
      try{session.commitVillage(next);}
      catch{tradeMessage='存檔失敗，這項命令未扣款。';render();return false;}
      village=next;lastPersist=Date.now();savePending=false;tradeMessage='';sound?.('click');
    }else tradeMessage=messages[result]??messages.invalid;
    render();
    return result==='success';
  }
  function command(text,action,{disabled=false,pressed,id}={}){
    const button=element('button',text);
    button.type='button';button.disabled=disabled;
    if(pressed!==undefined)button.setAttribute('aria-pressed',String(pressed));
    if(id)button.id=id;
    button.addEventListener('click',action);
    return button;
  }
  function row(title,body,action){
    const item=element('article');item.className='village-row';
    const copy=element('div');copy.append(element('strong',title));
    if(body)copy.append(element('small',body));
    item.append(copy);if(action)item.append(action);
    builds.append(item);
  }
  function setTab(name){
    const sameGroup=drawer.dataset.group===groupFor(name),wasClosed=drawer.hidden;
    tab=name;tradeMessage='';drawer.hidden=false;
    builds.scrollTop=0;render();
    if(name==='build'&&guide?.kind)blueprintControls.get(guide.kind)?.button.scrollIntoView({block:'nearest',inline:'nearest'});
    if(wasClosed||!sameGroup)closeDrawer.focus({preventScroll:true});
  }
  function groupFor(name){
    return name==='workers'||name==='build'?name:tabs.find(button=>button.dataset.villageTab===name)?.dataset.villageGroup??'affairs';
  }
  function closePanel(restoreFocus=false){
    if(restoreFocus)dock.find(button=>button.dataset.villageDock===drawer.dataset.group&&!button.disabled)?.focus({preventScroll:true});
    drawer.hidden=true;tradeMessage='';
  }
  function selectOnly(u){
    selected.building=null;selected.units=new Set([u.id]);selected.worker=u.kind==='villager'?u.id:null;
  }
  function updateWorkerPanel(){
    const workers=village.units.filter(unit=>unit.kind==='villager');
    for(const [id,control] of workerControls)if(!workers.some(unit=>unit.id===id)){
      control.row.remove();workerControls.delete(id);
    }
    for(const [index,unit] of workers.entries()){
      let control=workerControls.get(unit.id);
      if(!control){
        const row=element('label'),portrait=element('canvas'),copy=element('span'),name=element('strong'),status=element('small');
        row.className='village-worker-card';
        portrait.width=56;portrait.height=56;portrait.setAttribute('aria-hidden','true');villageWorkerPortrait(portrait);
        copy.append(name,status);
        const select=element('select');
        select.id='village-worker-'+unit.id;
        select.append(...Object.entries(workerJobs).map(([key,label])=>new Option(label,key)));
        select.addEventListener('change',()=>issue({type:'job',kind:select.value,id:unit.id}));
        row.append(portrait,copy,select);workerPanel.append(row);
        control={row,name,status,select};workerControls.set(unit.id,control);
      }
      const name='村民 '+(index+1),label=name+' 工作';
      if(control.name.textContent!==name)control.name.textContent=name;
      if(control.select.getAttribute('aria-label')!==label)control.select.setAttribute('aria-label',label);
      const craft=unit.job==='build'||unit.job==='repair';
      const worksite=craft&&village.buildings.find(b=>b.id===unit.target);
      const working=unit.mode==='work'||Boolean(worksite&&Math.hypot(unit.x-worksite.x,unit.y-worksite.y)<=3.5);
      const status=(unit.job==='idle'?'待命':unit.mode==='back'?'搬運中':working?'工作中':craft&&!worksite?'待施工':'前往工作點')+
        (village.wageDebt?' · 欠薪怠工':' · 領薪正常');
      if(control.status.textContent!==status)control.status.textContent=status;
      control.row.dataset.unpaid=String(Boolean(village.wageDebt));
      control.select.toggleAttribute('data-newbie-spotlight',Boolean(guide?.workerJob)&&index===0&&!village.rebuild);
      const job=unit.job==='repair'?'build':unit.job;
      if(control.select.value!==job)control.select.value=job;
    }
    const empty=workerPanel.querySelector('.village-worker-empty');
    if(!workers.length&&!empty){
      const hint=element('p','到城鎮中心訓練村民後，即可在這裡指派工作。');
      hint.className='village-worker-empty';workerPanel.append(hint);
    }else if(workers.length)empty?.remove();
    const pop=villagePopulation(village),center=village.buildings.find(b=>b.kind==='center');
    const cost=villageUnits.villager.cost.food,limit=pop.villagers+pop.queuedVillagers>=villageCaps.villagers;
    const full=!villageTrainingSpace(pop,'villager');
    recruitWorker.textContent=village.rebuild?'安置首位村民':'訓練新村民 · 食物 '+cost;
    recruitWorker.disabled=!village.rebuild&&(village.resources.food<cost||limit||full||!center||center.queue.length>=8);
    recruitWorker.toggleAttribute('data-guide',guide?.stage==='workers');
    const pending=center?.queue.filter(q=>q.kind==='villager')??[];
    byId('train-status').textContent=pending.length?'訓練中 · '+elapsed(pending[0].work):
      village.rebuild?'':'食物 '+village.resources.food+'/'+cost+(limit?' · 名額已滿':full?' · 需增建民宅':'');
  }
  function overviewPane(){
    const center=village.buildings.find(b=>b.kind==='center'),next=villageAges[village.age+1];
    const [first,last]=villageMonsterRange(village);
    row(villageAges[village.age].name+' · 城鎮中心 Lv.'+villageCenterLevel(village),
      byId('population').textContent+' · 外圍怪物 Lv.'+first+'～'+last,
      command('建築升級',()=>{selected.building=center.id;setTab('build');}));
    const housing=villagePopulation(village);
    row('民宅與居民稅收','可住 '+housing.villagerLimit+' 名村民（最多 6） · 每日 08:00 收取 '+housing.dailyTax+' 潮紋幣 · 繁榮度 '+housing.prosperity+'（採集量最高 +'+housing.prosperity+'%）');
    territoryPowerRow();
    if(!villageRaidsUnlocked(village))
      row('領地守城','帝王時代且城鎮中心達 Lv.'+villageRaidCenterLevel+' 後解鎖怪物攻城。');
    else if(byId('arrival').textContent)row('後帝王時代守城',byId('arrival').textContent);
    if(openQuests)row('領地委任','每日 08:00 刷新，與港鎮懸賞告示板共用進度。',
      command('查看每日任務',()=>{persist();openQuests();},{id:'village-quest-board'}));
    if(next){
      const requirements=next.requires.map(id=>villageBuildings[id].name).join('、');
      const available=next.requires.every(kind=>village.buildings.some(b=>b.kind===kind&&!b.work));
      row('升級至'+next.name,names(next.cost)+' · '+requirements+' · '+elapsed(next.seconds),
        command('升級時代',()=>issue({type:'age'}),{id:'village-age-up',
          disabled:!available||!canAffordVillage(village,next.cost)||center.queue.some(q=>q.kind==='age')}));
    }
    builds.append(element('p','離線或冒險期間自動推進，單次最多 '+villageOfflineHours+' 小時。'));
  }
  function territoryPowerRow(){
    const power=villageMilitaryPower(village,(ancientDirty?defense.ancient:session.ancient)?.hero);
    row('領地總軍力 '+number(power.total),'古代英雄 '+number(power.ancient)+' · 駐軍 '+number(power.army)+' · 防禦工事 '+number(power.defenses));
  }
  function buildingPane(){
    const structure=village.buildings.find(b=>b.id===selected.building&&!b.work);
    if(structure){
      if(structure.kind==='center')territoryPowerRow();
      const upgrade=villageBuildingUpgrade(village,structure);
      row(villageBuildings[structure.kind].name+' · Lv.'+(structure.level??1),upgrade?
        names(upgrade.cost)+(upgrade.locked==='center'?' · 須先升級城鎮中心':upgrade.locked?' · 須達指定時代':''):'已達最高 Lv.10',
        command('強化耐久',()=>issue({type:'reinforce',id:structure.id}),
          {id:'village-upgrade-building',disabled:!upgrade||Boolean(upgrade.locked)||!canAffordVillage(village,upgrade.cost)}));
    }
    const unfinished=village.buildings.find(b=>b.id===selected.building&&b.work);
    if(unfinished)row('未完工 · '+villageBuildings[unfinished.kind].name,'剩餘 '+elapsed(unfinished.work),
      command('派村民續建',()=>issue({type:'resume',id:unfinished.id,
        worker:selected.worker??village.units.find(u=>u.kind==='villager'&&u.job!=='build')?.id})));
  }
  function updateBlueprints(){
    for(const kind of buildOrder){
      const def=villageBuildings[kind],locked=village.age<def.age;
      let control=blueprintControls.get(kind);
      if(!control){
        const button=command('',()=>beginPlacement(kind),{id:'village-build-'+kind});
        button.setAttribute('aria-label',def.name);
        const icon=element('canvas'),label=element('strong',def.name),cost=element('small');
        icon.width=72;icon.height=72;icon.setAttribute('aria-hidden','true');villageBuildingPortrait(icon,kind);
        button.append(icon,label,cost);blueprints.append(button);
        control={button,cost};blueprintControls.set(kind,control);
      }
      const {button,cost}=control;
      const text=locked?'須達'+villageAges[def.age].name:names(def.cost);
      if(cost.textContent!==text)cost.textContent=text;
      button.title=text;
      button.disabled=locked||!canAffordVillage(village,def.cost)||!village.units.some(u=>u.kind==='villager')||
        kind==='blacksmith'&&village.buildings.some(b=>b.kind===kind);
      button.toggleAttribute('data-guide',guide?.kind===kind);
    }
  }
  function beginPlacement(kind){
    if(!village||community.view!=='own'||community.war()||enemy)return;
    goal=false;closePanel();
    const center={x:Math.round(scene.camera.x),y:Math.round(scene.camera.y)};
    const point=[[3,3],[4,4],[1,5],[5,1],[-3,-3],[-3,0],[0,3],[3,0],[0,-3],[0,0]]
      .map(([x,y])=>({x:center.x+x,y:center.y+y}))
      .find(point=>canPlaceVillageBuilding(village,kind,point.x,point.y))??center;
    placement={kind,point};
    render();
  }
  function trainingPane(){
    const trainAt=village.buildings.filter(b=>!b.work&&['barracks','range','stable','workshop'].includes(b.kind));
    if(!trainAt.length){builds.append(element('p','落成兵營、射箭場、馬廄或攻城武器製造所後可招募。'));return;}
    const active=trainAt.find(b=>b.id===selected.building)??trainAt[0];
    const pop=villagePopulation(village);
    builds.append(element('p','軍隊 '+pop.army+'/'+pop.armyLimit+' · 全領地最多 '+villageCaps.army+' 單位'));
    const limits=element('div');limits.className='village-capacity-lines';
    for(const [family,row] of Object.entries(pop.troops)){
      const line=element('span',branchLabels[family]+' '+row.used+'/'+row.limit+(row.queued?'（訓練中 '+row.queued+'）':''));
      line.dataset.branch=family;limits.append(line);
    }
    builds.append(limits);
    const strip=element('div');strip.className='village-quick';
    for(const b of trainAt)strip.append(command(villageBuildings[b.kind].name+' '+b.id,()=>{selected.building=b.id;render();},
      {pressed:b.id===active.id}));
    builds.append(strip);
    for(const [kind,def] of Object.entries(villageUnits))if(def.building===active.kind){
      const level=villageBirthLevel(village,kind),stats=villageUnitStats({kind,level},village.age);
      row(def.name+' · Lv.'+level,'攻 '+stats.attack+' · 生命 '+stats.hp+' · 減傷 '+Math.round(stats.armor*100)+'% · '+
        names(def.cost)+' · '+def.coins+' 潮紋幣 · '+elapsed(def.seconds)+(def.age>village.age?' · '+villageAges[def.age].name:'')+
        (def.culture?' · '+villageCultures[def.culture]+' · '+def.specialty:'')+
        (def.counter?' · 剋制'+(def.counter==='ranged'?'遠攻':'騎兵'):def.buildingPower?' · 攻城專用':''),
        command('訓練',()=>issue({type:'train',id:active.id,kind}),{id:'village-train-'+kind,
          disabled:!villageTrainingSpace(pop,kind)||active.queue.length>=8||def.age>village.age||loot.wallet<def.coins||!canAffordVillage(village,def.cost)}));
    }
    builds.append(element('p','生產佇列 '+(active.queue.map(q=>villageUnits[q.kind].name+' '+elapsed(q.work)).join('、')||'空')));
  }
  function ordersPane(){
    const army=homeArmy(),ids=army.filter(u=>selected.units.has(u.id)).map(u=>u.id);
    row(village.resources.food>0?'飽食士氣':'軍糧短缺',
      '每人每 '+rationSeconds/60+' 分鐘消耗 1 份食物。飽食攻防 +10%，脫戰 6 秒後回血。斷糧攻擊 −15%，停止回血。');
    const strip=element('div');strip.className='village-quick';
    strip.append(command('選擇全軍',()=>{selected.units=new Set(army.map(u=>u.id));selected.worker=null;render();}));
    for(const [kind,label] of [['patrol','外圍巡邏'],['hold','原地固守'],['move','移至指定處']])
      strip.append(command(label,()=>{
        if(kind==='move'){goal=true;closePanel();tradeMessage='點選地面指派部隊目的地。';render();}
        else issue({type:'military',kind,ids});
      },{disabled:!ids.length,pressed:kind==='move'?goal:undefined}));
    const first=army.find(unit=>ids[0]===unit.id),upgrade=first&&villageUnits[first.kind].upgrade;
    if(upgrade&&villageUnits[upgrade].age<=village.age)
      strip.append(command('升格為'+villageUnits[upgrade].name,()=>issue({type:'upgrade',ids})));
    builds.append(strip);
    for(const squad of villageSquads(village))row('巡邏方陣 '+squad.id,
      '隊長 '+villageUnits[squad.leader.kind].name+' · '+squad.members.length+' 人',command('選取小隊',()=>{
        selected.units=new Set(squad.members.map(unit=>unit.id));selected.worker=null;render();
      }));
    const inspected=army.find(u=>selected.units.has(u.id))??army[0];
    if(inspected){
      const next=soldierMedals[inspected.medal??0];
      const loyalty=inspected.loyalty??70;
      row(villageUnits[inspected.kind].name+' #'+inspected.id,
        '忠誠 '+loyalty+'／100 · 軍功 '+(inspected.merit??0)+' · '+(soldierMedals[(inspected.medal??0)-1]?.name??'尚未授勳')+
          (next?' · 授勳需 '+next.merit+' 軍功及 '+next.coins+' 潮紋幣':''),
        command(next?.name??'已達最高勳章',()=>{
          try{
            if(!persist())return;
            const result=session.decorateVillage(inspected.id);
            if(result.status==='success'){reloadVillage();loot.refresh();}
            tradeMessage=result.status==='success'?'已授勳。':'軍功或潮紋幣不足。';
          }catch{tradeMessage='授勳寫入失敗。';}
          render();
        },{id:'village-medal',disabled:!next||(inspected.merit??0)<next.merit||loot.wallet<next.coins}));
      if(loot.countItem('quest_gold_medal'))row('遠征金星軍功勳章','授予此士兵可增加 30 軍功與 15 忠誠。',
        command('授予遠征勳章',()=>{
          try{
            if(!persist())return;
            const result=session.grantQuestMedal(inspected.id);
            if(result.status==='success'){reloadVillage();loot.refresh();}
            tradeMessage=result.status==='success'?'已授予遠征勳章。':'目前無法授予勳章。';
          }catch{tradeMessage='授予勳章寫入失敗。';}
          render();
        },{id:'village-quest-medal'}));
    }
    if(!army.length)builds.append(element('p','目前沒有可指揮的部隊。新兵會自動加入巡邏。'));
    const list=element('div');list.className='village-quick';
    for(const unit of army)list.append(command(villageUnits[unit.kind].name+' Lv.'+(unit.level??1)+' #'+unit.id,()=>{
      if(selected.units.has(unit.id))selected.units.delete(unit.id);else selected.units.add(unit.id);
      render();
    },{pressed:selected.units.has(unit.id)}));
    builds.append(list);
  }
  function campaignPane(){
    if(community.war()){community.siegePane(context());return;}
    if(village.campaign){
      const battle=village.campaign,data=villageCampaigns[battle.site],troops=village.units.filter(u=>battle.ids.includes(u.id));
      row(data.name,'遠征軍 '+troops.length+' 人 · 城門 '+battle.gate+'/'+data.gate+' · 箭塔 '+battle.towers.filter(Boolean).length+
        '/2 · 城鎮中心 '+battle.center+'/'+data.center,command(enemy?'回看領地':'觀看攻城',toggleBattle,{id:'village-watch-battle'}));
      for(const [id,label,hp] of [['gate','城門',battle.gate],['tower0','北箭塔',battle.towers[0]],
        ['tower1','南箭塔',battle.towers[1]],['center','敵軍城鎮中心',battle.center],['guards','守軍',battle.guards.length]]){
        row(label,'剩餘 '+hp,command('集中攻擊',()=>issue({type:'focus',kind:id}),{pressed:battle.focus===id,
          disabled:!hp||id!=='guards'&&(battle.gate>0&&id!=='gate'||id==='center'&&battle.towers.some(Boolean))}));
      }
    }else{
      const army=homeArmy(),choice=chosen();
      const strip=element('div');strip.className='village-quick';
      strip.append(command('編入全軍',()=>{for(const u of army)chosenArmy.add(u.id);render();}),
        command('清除編組',()=>{chosenArmy.clear();render();}));
      builds.append(element('p','軍事集結旗 · '+choice.length+'／50 人 · 攻城武器 '+choice.filter(u=>villageUnits[u.kind].family==='siege').length+' 件'),strip);
      const groups=new Map();
      for(const unit of army){
        if(!groups.has(unit.kind))groups.set(unit.kind,[]);
        groups.get(unit.kind).push(unit);
      }
      for(const [kind,units] of groups){
        const box=element('div');box.className='village-quick';
        for(const unit of units)box.append(command(villageUnits[kind].name+' '+unit.id,()=>{
          if(chosenArmy.has(unit.id))chosenArmy.delete(unit.id);else chosenArmy.add(unit.id);render();
        },{pressed:chosenArmy.has(unit.id)}));
        builds.append(box);
      }
      for(const [id,data] of Object.entries(villageCampaigns)){
        row(data.name,data.culture+' · '+villageAges[data.age].name+(village.victories.includes(id)?' · 已攻克':''),
          command('選擇目標',()=>{site=id;render();},{pressed:site===id}));
      }
      builds.append(command('出征 '+villageCampaigns[site].name,()=>{
        if(issue({type:'siege',kind:site,ids:choice.map(u=>u.id)})){toggleBattle();chosenArmy.clear();}
      },{id:'village-launch-campaign',disabled:choice.length<3||!choice.some(u=>villageUnits[u.kind].family==='siege')||
        village.age<villageCampaigns[site].age}));
    }
  }
  function rewardsPane(){
    const hunt=Object.entries(village.huntLoot??{});
    if(hunt.length)row('外圍狩獵素材',hunt.map(([id,count])=>lootItems[id].name+' ×'+count).join(' · '),
      command('領取素材',()=>{
        if(!persist())return;
        const result=loot.claimVillageHunt();
        if(result.status==='success'){reloadVillage();tradeMessage='已領取狩獵素材。';}
        else tradeMessage='背包空間不足或庫存已更新，素材仍保留。';
        render();
      },{id:'village-claim-hunt'}));
    if(!village.rewards.length)builds.append(element('p','目前沒有待領的遠征戰利品。'));
    for(const reward of village.rewards)row(villageCampaigns[reward.site]?.name??'怪物攻城防衛寶箱','稀有裝備箱 ×1 · 強化粉末 ×6',
      command('領回角色背包',()=>{
        update(Date.now());
        if(catchingUp){render();return;}
        if(!persist()){tradeMessage='領地無法存檔，獎勵仍在。';render();return;}
        const result=loot.claimVillageReward(reward.id);
        if(result.status==='success'){village=session.data.villageRTS;tradeMessage='戰利品已送入背包。';sound?.('quest');}
        else tradeMessage=result.status==='capacity'?'背包空間不足，領地仍保留獎勵。':'領取未完成，獎勵仍在。';
        render();
      },{id:'village-claim-'+reward.id}));
    const titles=village.victories.map(id=>villageCampaigns[id].title);
    if(titles.length)builds.append(element('p','領地榮譽 · '+titles.join('、')));
  }
  function financePane(){
    const debt=village.wageDebt;
    row('村民薪水 · 潮紋幣 '+number(loot.wallet),debt?'積欠 '+number(debt)+' 枚，採集與施工效率 30%。':
      '正常效率 100%。每日台北時間 08:00，每名村民計薪 20 枚。',
    command('補發薪水',()=>{update(Date.now(),true);render();},{disabled:!debt||loot.wallet<debt}));
    if(!hasVillageBuilding(village,'mint')){row('鑄幣廠','先在自己的村莊完工鑄幣廠。');return;}
    for(const quantity of [1,10])row('鑄造潮紋幣','原礦黃金 '+quantity*10+' → 潮紋幣 '+quantity*100,
      command('開始鑄幣',()=>{
        try{
          const result=session.commitVillageFinance(village,quantity,wageCharges,undefined,harvest);
          if(result.status==='success'){
            wageCharges=0;harvest=null;village=session.data.villageRTS;savePending=false;loot.refresh();
            tradeMessage='已鑄造 '+result.coins+' 枚潮紋幣。'+(result.paid?' 已補發 '+result.paid+' 枚薪水。':'');
          }else tradeMessage='原礦黃金或潮紋幣餘額不足。';
        }catch{tradeMessage='入帳未完成，材料已保留。';}
        render();
      },{id:'village-mint-'+quantity,disabled:village.resources.gold<quantity*10||Boolean(community.war())}));
  }
  function forgePane(){
    const smith=village.buildings.find(b=>b.kind==='blacksmith'&&!b.work&&b.hp>0),level=smith?(smith.level??1):0;
    row(level>=5?'神匠熔爐 · Lv.'+level:level?'村莊鐵匠舖 · Lv.'+level:'村莊鐵匠舖',
      level?'套裝鍛造使用怪物掉落的素材。':'請在「建造」選擇村莊鐵匠舖，派村民施工。');
    const upgrade=villageBuildingUpgrade(village,smith);
    if(upgrade){
      row('升級鐵匠舖',names(upgrade.cost)+(upgrade.locked==='center'?' · 須先升級城鎮中心':upgrade.locked?' · 須達指定時代':''),
        command('升至 Lv.'+(level+1),()=>issue({type:'reinforce',id:smith.id}),
          {id:'village-forge-upgrade',disabled:Boolean(upgrade.locked)||!canAffordVillage(village,upgrade.cost)}));
    }
    const role=roleAt().id;
    const sets=equipmentSets.filter(set=>set.tier===forgeTier&&(!set.role||set.role===role)&&set.armorClass===armorClasses[role]);
    const set=sets.find(item=>item.id===forgeSet)??sets[0];
    const parts=set.parts.map(gearTemplate).filter(item=>equipStatus(item,{},role,Infinity)==='success');
    const part=parts.find(item=>item.id===forgePart)??parts[0];
    function choice(id,label,options,selected,change){
      const field=document.createElement('select');
      field.id=id;field.setAttribute('aria-label',label);
      field.append(...options.map(([key,name])=>new Option(name,key)));
      field.value=String(selected);
      field.addEventListener('change',()=>{change(field.value);render();});
      row(label,'',field);
    }
    choice('village-forge-tier','裝備階級',equipmentTiers.map(t=>[t.tier,'T'+t.tier+' · '+t.name]),forgeTier,id=>{forgeTier=Number(id);forgeSet=forgePart='';});
    choice('village-forge-set','套裝',sets.map(s=>[s.id,s.name]),set.id,id=>{forgeSet=id;forgePart='';});
    choice('village-forge-part','部位',parts.map(item=>[item.id,equipmentSlots[item.slot]+' · '+equipmentPartName(item,forgeTier,role)]),
      part.id,id=>{forgePart=id;});
    const recipe=equipmentBlueprint(part.id,forgeTier);
    row(equipmentPartName(part,forgeTier,role),set.id+' · '+armorLabels[set.armorClass]+' · '+
      rarityInfo[recipe.rarity].name+' · Lv.'+recipe.requiredLevel+' 穿戴');
    if(set.route)for(const [amount,description] of Object.entries(mythicSetText[set.route]))row(amount+' 件共鳴',description);
    const list=element('ul');list.id='village-forge-materials';
    for(const {id,count} of recipe.materials){
      const owned=loot.countItem(id);
      const item=element('li',lootItems[id].name+' '+number(owned)+'／'+count+(forgeCores[id]?' · '+forgeCores[id].source:''));
      const guide=owned<count&&materialGuide?.(id,dialog);
      if(guide)item.append(guide);
      list.append(item);
    }
    builds.append(list);
    const valid=eligibleVillageForge(village,recipe);
    row('鍛造 · '+number(recipe.fee)+' 潮紋幣',valid?'背包須有足夠空間與負重。':
      '需要'+villageAges[recipe.forge.age].name+' · 鐵匠舖 Lv.'+recipe.forge.level,
    command('鍛造裝備',()=>{
      if(!canForge()||!persist())return;
      const result=loot.forgeEquipment(part.id,forgeTier);
      tradeMessage=result.status==='success'?'已鍛造 '+gearLabel(result.gear,role)+'。':
        {funds:'潮紋幣不足。',materials:'鍛造素材不足。',capacity:'背包格數不足。',weight:'背包負重不足。'}[result.status]??'鍛造未完成。';
      if(result.status==='success')sound?.('click');
      render();
    },{id:'village-forge-submit',disabled:!valid||!canForge()||loot.wallet<recipe.fee||recipe.materials.some(m=>loot.countItem(m.id)<m.count)}));
    if(level){
      row('銀質改造','月光銀礦 ×6 · 潮紋幣 120',command('改造主手武器',()=>{
        const result=loot.forgeSilverWeapon(role);
        tradeMessage=result.status==='success'?'已改造為銀質武器。':'請確認已裝備可改造的主手武器與所需素材。';
        if(result.status==='success')statsChanged();
        render();
      },{disabled:!canForge()||loot.wallet<120||loot.countItem('moonlit_silver_ore')<6}));
    }
    if(level===5)for(const item of loot.bag.filter(stack=>stack.uid&&!stack.setId&&stack.rarity==='legendary'&&stack.enchant>=15)){
      row('覺醒 '+gearLabel(item),'神話覺醒碎片 ×100',command('覺醒',()=>{
        const result=loot.awaken(item.uid,item.enchant);
        tradeMessage=result.status==='awakened'?'已覺醒為 +0 神話裝備。':'覺醒未完成。';
        if(result.status==='awakened')statsChanged();
        render();
      },{disabled:!canForge()||loot.countItem('mythic_shard')<100}));
    }
  }
  const context=()=>({row,command,builds});
  function logPane(){
    const status=villageSiegeProtection(village,Math.floor(Date.now()/1000));
    if(status==='truce')row('神聖休戰保護','保護至 '+journalTime.format(new Date(village.truceUntil*1000))+'（台北）。主動宣戰會提前解除。');
    else if(status==='novice')row('黑暗時代新手庇護','升到封建時代後，其他領地主人才可登記攻城。');
    const entries=(village.log??[]).slice().sort((a,b)=>a.at-b.at).reverse();
    if(!entries.length)row('領地日誌','資源刷新、發薪、鑄幣、交易、訪問與攻城紀錄會出現在這裡。');
    for(const entry of entries)row(logLabels[entry.kind]+' · '+journalTime.format(new Date(entry.at*1000)),entry.text);
  }
  function estateCommand(action,quiet=false){
    try{
      if(village&&!persist())return false;
      const result=session.villageNetworkCommand(action,village);
      if(result.status==='success'){
        reloadVillage();loot.refresh();community.refresh();
        const receipt=result.receipt;
        tradeMessage=receipt?(receipt.seller===session.villageOwner?'領地已售出，實收 '+number(receipt.price-receipt.tax)+' 潮紋幣。已開始 5 天重建冷卻。':
          '產權已轉移，已接收村莊。'):'產權掛牌已更新。';
        if(receipt&&!dialog.open)announce(tradeMessage);
      }else if(!quiet)tradeMessage=({owned:'帳號已有領地，或掛牌已成交。',funds:'潮紋幣不足。',locked:'攻城與遠征結束後才能交割。',
        escrow:'請先下架村莊市場的寄售品。',cooldown:'領地產權轉讓冷卻中，期滿後可購買領地。',
        invalid:'請輸入有效價格。'})[result.status]??'交易未完成。';
      if(!quiet||result.status==='success')render();
      return result.status==='success';
    }catch{if(!quiet){tradeMessage='帳號資料已更新，請重試。';render();}return false;}
  }
  function estatePane(){
    const {network,actors}=session.villageDirectory(),who=session.villageOwner,listing=network.estateListings[who];
    const rebuildLocked=rebuildRemaining()>0;
    const atGate=Boolean(community.gateZone&&community.gateZone===zoneAt?.());
    if(village){
      const input=element('input');input.type='number';input.min='1';input.max='1000000000';input.value=String(listing?.price??askingPrice);
      input.setAttribute('aria-label','領地出售價格');input.id='village-estate-price';
      input.addEventListener('input',()=>{askingPrice=input.valueAsNumber;});
      row('出售完整村莊','參考估值 '+number(estimateEstate(village))+' · 成交扣 5% 稅 · 古代英雄留在帳號。',input);
      row(listing?'掛牌 '+number(listing.price)+' 潮紋幣':'尚未掛牌',listing?'預計實收 '+number(listing.price-estateTax(listing.price)):'自訂價格由其他帳號或商隊收購。',
        command(listing?'調整開價':'掛牌出售',()=>estateCommand({kind:'estate-list',price:askingPrice}),{id:'village-estate-list'}));
      if(listing)row('寄售中','可在成交前取消。',command('撤銷掛牌',()=>estateCommand({kind:'estate-cancel'})));
    }else row('帳號目前無領地',rebuildLocked?'流浪期間仍可拜訪其他領地與使用友好市場。':
      atGate?'可從黑暗時代建立新村莊，或購買已發展領地。':'請到低等野外的領地邊境守衛開墾，也可購買已發展領地。',
      command('開墾新村莊',()=>{
        try{
          session.syncVillageFromNetwork();
          if(session.data.villageRTS){reloadVillage();render();return;}
          if(!atGate||rebuildRemaining()>0){render();return;}
          session.commitVillage(createVillage());reloadVillage();closePanel();render();
        }catch{tradeMessage='村莊資料已更新，請重試。';render();}
      },{id:'village-found',disabled:rebuildLocked||!atGate}));
    for(const actor of actors.filter(actor=>actor.id!==who&&actor.village&&network.estateListings[actor.id])){
      const {price}=network.estateListings[actor.id];
      row(actor.name+' · 城鎮中心 Lv.'+villageCenterLevel(actor.village),
        villageAges[actor.village.age].name+' · '+actor.village.buildings.length+' 座建築 · '+number(price)+' 潮紋幣',
        command('購買領地',()=>estateCommand({kind:'estate-buy',to:actor.id}),
          {id:'village-estate-buy-'+actor.id,disabled:Boolean(village)||rebuildLocked||loot.wallet<price}));
    }
    for(const sale of network.estateSales.filter(r=>r.seller===who||r.buyer===who).slice(-5).reverse())
      row(sale.seller===who?'已出售領地':'已收購領地',journalTime.format(new Date(sale.at))+' · 成交 '+number(sale.price)+
        ' · 交易稅 '+number(sale.tax)+' 潮紋幣');
  }
  function heroesPane(){
    const {hero,readyAt,reason}=session.ancient;
    const def=ancientHero(hero?.id);
    const assign=(kind,options={})=>{
      try{
        session.syncVillageFromNetwork();
        const result=session.ancientCommand({kind,...options});
        if(result.status==='success'){reloadVillage();loot.refresh();}
        tradeMessage=result.status==='success'?'古代英雄狀態已更新。':'召喚、授勳或賞賜條件不足。';
      }catch{tradeMessage='英雄存檔已更新，請重試。';}
      render();
    };
    if(def){
      row(def.name+' · Lv.'+ancientLevel(hero),def.position+' · '+def.skill+' · '+def.auraName+' 光環 · 生命 '+hero.hp+'/'+ancientMaxHp(hero)+
        ' · 忠誠 '+hero.loyalty+' · 軍功 '+hero.merit+' · '+(ancientMedals[hero.medal-1]??'無勳章'));
      if(session.ancientOnExpedition){row('遠征中','遠征期間暫離野外跟隨與駐村職務。');return;}
      row(hero.duty==='guard'?'駐村指揮':'野外跟隨','野外僅協助打一般怪與精英怪。離線時可接管村莊防禦。',
        command(hero.duty==='guard'?'改為野外跟隨':'改為駐村指揮',()=>assign('duty',{duty:hero.duty==='guard'?'follow':'guard',guardSize:hero.guardSize})));
      const slider=element('input');slider.type='range';slider.min='0';slider.max='20';slider.value=String(hero.guardSize);
      slider.setAttribute('aria-label','古代英雄親衛人數');slider.addEventListener('change',()=>{guardSize=slider.valueAsNumber;assign('duty',{duty:hero.duty,guardSize});});
      row('親衛軍團 '+hero.guardSize+'／20','駐守時親衛隨英雄集結。',slider);
      const weapons=session.sharedStorage.items.filter(item=>ancientCanArm(hero,item));
      const arms=element('select');arms.setAttribute('aria-label','古代英雄主手武器');
      arms.append(new Option('使用原配武器',''),...weapons.map(item=>new Option(gearLabel(item,def.role),item.uid)));
      arms.value=hero.armament?.uid??'';
      arms.addEventListener('change',()=>assign('arm',{uid:arms.value}));
      row('古代英雄武備',hero.armament?'共用倉庫武器 · 基礎攻擊 +'+hero.armament.power+' · 領取武器後解除加成。':
        '可從共用倉庫選用符合英雄職業與等級的主手武器。',arms);
      row('賞賜','85 潮紋幣 · 忠誠 +12',command('賞賜',()=>assign('gift'),{disabled:loot.wallet<85}));
      row('英雄授勳',hero.medal>=3?'已滿階':'需 '+(6+hero.medal*5)+' 軍功與 '+(90+hero.medal*80)+' 潮紋幣。',
        command('授勳',()=>assign('medal'),{disabled:hero.medal>=3||hero.merit<6+hero.medal*5||loot.wallet<90+hero.medal*80}));
      return;
    }
    const left=Math.max(0,readyAt-Date.now());
    if(left)row(reason==='desertion'?'英雄叛逃':'英雄陣亡','冷卻至 '+journalTime.format(new Date(readyAt))+'（台北），剩餘 '+Math.ceil(left/3600000)+' 小時。');
    const cultures=[...new Set(ancientHeroes.map(entry=>entry.civilization))];
    const select=element('select');select.setAttribute('aria-label','古代英雄文明');
    select.append(...cultures.map(name=>new Option(name,name)));select.value=culture;
    select.addEventListener('change',()=>{culture=select.value;heroSearch='';render();});
    const search=element('input');search.type='search';search.value=heroSearch;search.placeholder='搜尋姓名';
    search.setAttribute('aria-label','古代英雄姓名');search.addEventListener('change',()=>{heroSearch=search.value.trim();render();});
    row('古代英雄 · 200 位','四大文明各 50 位，本帳號可召喚一名。',select);builds.append(search);
    const found=ancientHeroes.filter(entry=>entry.civilization===culture&&entry.name.includes(heroSearch));
    const chooser=element('select');chooser.setAttribute('aria-label','古代英雄名錄');
    chooser.append(...found.map(entry=>new Option(entry.name,entry.id)));
    if(found.some(entry=>entry.id===heroChoice))chooser.value=heroChoice;
    chooser.addEventListener('change',()=>{heroChoice=chooser.value;render();});builds.append(chooser);
    const candidate=found.find(entry=>entry.id===chooser.value);
    if(candidate)row(candidate.name,candidate.position+' · '+candidate.skill+' · '+candidate.auraName+' 光環 '+Math.round(candidate.aura*100)+'%',
      command('召喚此英雄',()=>assign('summon',{id:candidate.id}),{id:'village-ancient-summon',disabled:Boolean(left)}));
  }
  const panes={overview:overviewPane,build:buildingPane,train:trainingPane,army:ordersPane,war:campaignPane,
    expedition:()=>mountExpeditionPane(builds,{session,loot,refresh(){loot.refresh();render();}}),
    rewards:rewardsPane,log:logPane,diplomacy:()=>community.roster(context()),market:()=>community.market(context()),
    academy:()=>community.academy(context()),finance:financePane,forge:forgePane,estate:estatePane,heroes:heroesPane};
  const feedback=notice.parentElement,clearButton=byId('clear');
  let lastNotice='';
  function renderNotice(panelOpen){
    if(panelOpen&&feedback.parentElement!==drawer)tabBar.before(feedback);
    if(!panelOpen&&feedback.parentElement===drawer)drawer.before(feedback);
    clearButton.hidden=!placement&&!goal;
    const text=catchingUp?'正在結算領地離線進度…':tradeMessage;
    if(text===lastNotice)return;
    lastNotice=text;notice.textContent=text;
    clearTimeout(noticeTimer);
    if(!panelOpen&&text&&!placement&&!goal&&!catchingUp)
      noticeTimer=setTimeout(()=>{notice.textContent='';},text===villageRaidUnlockText?7000:3700);
  }
  function render(){
    if(!dialog.open)return;
    dialog.dataset.relicCivilization=worldBlockId(community.displayedZone??zoneAt?.());
    renderRebuildCooldown(Date.now());
    const model=community.presentation(village),own=Boolean(village&&community.view==='own'&&!community.war()),manageable=own&&!enemy;
    const war=community.view==='war'?community.war():null;
    const ownedWar=war&&community.ownWar();
    const side=ownedWar?.sides[ownedWar.attacker===session.villageOwner?'attack':'defend'];
    const localBattle=own&&(village.raid||village.campaign);
    const chargeContext=side??(localBattle?village:null);
    const now=Math.floor(Date.now()/1000);
    const cooldown=chargeContext?Math.max(0,chargeReadyAt(chargeContext)-now):0;
    const troops=side?.army??(localBattle?village.units.filter(u=>village.campaign?village.campaign.ids.includes(u.id):u.order!=='expedition'):[]);
    chargeButton.hidden=!chargeContext;
    chargeButton.disabled=Boolean(cooldown)||Boolean(war&&(war.at>now||!side?.hero.hp))||!troops.some(u=>u.hp>0&&chargeEligible(u));
    chargeButton.textContent=cooldown?'衝鋒 · '+cooldown+' 秒':'全軍衝鋒';
    followButton.hidden=!war&&!localBattle;
    if(followButton.hidden)setMarshalFollow(false);
    const place=community.view,open=!drawer.hidden,group=groupFor(tab),pop=model?villagePopulation(model):null;
    const healthMode=place==='roster'||place==='visit'||place==='war';
    guide=manageable?villageGuide(village,loot.wallet):null;
    const step=placement?'點選空地建造'+villageBuildings[placement.kind].name:
      guide?'下一步 · '+guide.text:'';
    guideButton.hidden=!step;
    if(guideCopy.textContent!==step)guideCopy.textContent=step;
    guideButton.title=step;
    guideButton.dataset.stage=guide?.stage??'';
    guideButton.setAttribute('aria-disabled',String(!guide?.tab||Boolean(placement)));
    const guideGroup=guide?.tab&&!placement?groupFor(guide.tab):null;
    for(const button of dock){
      const key=button.dataset.villageDock;
      button.disabled=key==='workers'||key==='build'?!manageable:key==='military'&&healthMode;
      button.toggleAttribute('data-guide',key===guideGroup);
      button.setAttribute('aria-expanded',String(open&&group===key));
    }
    const workerCount='村民 ('+(pop?.villagers??0)+'/'+(pop?.villagerLimit??1)+')';
    if(workersToggle.textContent!==workerCount)workersToggle.textContent=workerCount;
    byId('leave').textContent=adventureEntry?'返回冒險':community.gateZone?'返回野外入口':'回潮汐港鎮';
    byId('map-title').textContent=place==='roster'?'領地邊境入口':place==='visit'?'訪問其他村莊':
      place==='war'&&community.war()?'正式攻城結界':enemy&&village?.campaign?villageCampaigns[village.campaign.site].name:
        model?'古文明專屬領地':tab==='heroes'?'古代英雄':'領地產權交易';
    for(const id of Object.keys(resourceNames)){
      const value=model?number(model.resources[id]):'–',node=byId(id);
      if(node.textContent!==value){node.textContent=value;node.title=value;}
    }
    byId('age').textContent=model?villageAges[model.age].name+' · 城鎮中心 Lv.'+villageCenterLevel(model)+(village?.wageDebt&&own?' · 欠薪':''):'';
    const protection=model?villageSiegeProtection(model,Math.floor(Date.now()/1000)):null;
    byId('protection').textContent=protection==='truce'?'神聖休戰保護':protection==='novice'?'新手庇護':'';
    byId('morale').textContent=pop?.army?(model.resources.food>0?'飽食士氣':'軍糧短缺'):'';
    byId('morale').dataset.danger=String(Boolean(pop?.army&&!model.resources.food));
    byId('population').textContent=pop?'村民 '+pop.villagers+'/'+pop.villagerLimit+' · 軍隊 '+pop.army+'/'+pop.armyLimit:
      rebuildRemaining()>0?'無領地流浪狀態':'本帳號無領地';
    byId('arrival').textContent=own&&village.raid?'敵軍入侵 · '+village.raid.units.length+' 名':
      own&&villageRaidsUnlocked(village)&&village.nextRaid?'下次來襲 '+elapsed(Math.max(0,village.nextRaid-village.time)):'';
    byId('arrival').dataset.danger=String(Boolean(own&&village.raid));
    byId('battle').hidden=!own||!village?.campaign;
    byId('battle').textContent=enemy?'返回領地視角':'觀看攻城前線';
    if(own&&village.raidUnlockNoticePending){
      village.raidUnlockNoticePending=false;savePending=true;tradeMessage=villageRaidUnlockText;
    }
    renderNotice(open);
    navigation.hidden=!model||place==='roster';
    if(!open)return;
    drawer.dataset.group=group;
    byId('panel-title').textContent=groupTitle[group];
    const hasWorkers=tab==='workers'&&manageable,hasBlueprints=tab==='build'&&manageable;
    workerPanel.hidden=workerActions.hidden=!hasWorkers;
    blueprints.hidden=!hasBlueprints;
    for(const button of tabs){
      const name=button.dataset.villageTab;
      const available=button.dataset.villageGroup===group&&
        (healthMode?name==='diplomacy'||place==='roster'&&name==='estate':name==='heroes'||name==='estate'||Boolean(village));
      button.hidden=!available;
      button.setAttribute('aria-pressed',String(name===tab));
      button.toggleAttribute('data-guide',name===guide?.tab);
    }
    tabBar.hidden=tabs.filter(button=>!button.hidden).length<2;
    if(hasWorkers){
      builds.hidden=true;updateWorkerPanel();return;
    }
    if(hasBlueprints)updateBlueprints();
    builds.hidden=false;
    const anchor=document.activeElement?.id,scroll=builds.scrollTop;
    builds.replaceChildren();
    if(place==='roster'){
      community.roster(context());
      row('自己的領地','回到領地或查看產權。',command(village?'進入自己的領地':'查看領地產權',()=>{
        community.returnOwn();
        if(village){closePanel();render();}else setTab('estate');
      }));
    }else if(place==='visit'||place==='war')community.pane(context());
    else if(village)(panes[tab]??overviewPane)();
    else if(tab==='heroes')heroesPane();
    else estatePane();
    if(hasBlueprints&&!builds.children.length)builds.hidden=true;
    builds.scrollTop=scroll;
    if(anchor&&document.activeElement===document.body)document.getElementById(anchor)?.focus({preventScroll:true});
  }
  function toggleBattle(){
    if(!village.campaign)return;
    enemy=!enemy;scene.reset(enemy);placement=null;goal=false;closePanel();render();
  }
  function onPoint(x,y){
    const hit=scene.hit(x,y),point=scene.fromCanvas(x,y);
    if(community.view!=='own'){community.setPoint(point,hit);return;}
    if(!village)return;
    if(placement&&!enemy){
      if(issue({type:'build',kind:placement.kind,...point,worker:selected.worker})){placement=null;tradeMessage='已指派村民施工。';render();}
      return;
    }
    if(goal&&!enemy){
      if(issue({type:'military',kind:'move',to:point,ids:[...selected.units]})){goal=false;render();}
      return;
    }
    if(hit?.type==='flag'){setTab('war');return;}
    if(hit?.type==='siege'){issue({type:'focus',kind:hit.object.id});return;}
    if(!enemy&&hit?.type==='enemy'){
      if(villageFieldStrike(village,hit.object.id,battlefieldHero,stats()?.physicalPower??30)){
        savePending=true;tradeMessage='已攻擊外圍怪物。';render();
      }else{tradeMessage='先點擊怪物附近空地前往，再點擊怪物攻擊。';render();}
      return;
    }
    if(hit?.type==='resource'&&!enemy){
      if(selected.worker)issue({type:'job',kind:hit.object.kind,id:selected.worker,node:hit.object.id});
      else{tradeMessage=hit.object.name+' · 可在「村民」選單指派工作。';render();}
      return;
    }
    if(hit?.type==='unit'){
      selectOnly(hit.object);setTab(hit.object.kind==='villager'?'workers':'army');return;
    }
    if(hit?.type==='building'){
      if(hit.object.kind==='farm'&&!hit.object.work&&selected.worker){
        issue({type:'job',kind:'food',id:selected.worker,farm:hit.object.id});return;
      }
      selected.building=hit.object.id;
      if(!hit.object.work)selected.worker=null;
      setTab(hit.object.kind==='center'?'workers':hit.object.kind==='blacksmith'?'forge':hit.object.kind==='academy'?'academy':
        ['barracks','range','stable','workshop'].includes(hit.object.kind)?'train':'build');
    }else if(!enemy&&villageTerrain(point.x,point.y)==='land')Object.assign(battlefieldHero,point);
  }
  function canvasPoint(event){
    const rect=canvas.getBoundingClientRect();
    return {x:event.clientX-rect.left,y:event.clientY-rect.top};
  }
  const pointers=new Map();
  let cameraGesture=false;
  const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function updatePreview(at){if(placement)placement.point=scene.fromCanvas(at.x,at.y);}
  canvas.addEventListener('contextmenu',event=>event.preventDefault());
  canvas.addEventListener('pointerdown',event=>{
    const touch=event.pointerType==='touch',rightDrag=!touch&&[1,2].includes(event.button);
    if(!touch&&event.button!==0&&!rightDrag)return;
    if(rightDrag)event.preventDefault();
    const point=canvasPoint(event);
    if(!pointers.size)cameraGesture=rightDrag;
    pointers.set(event.pointerId,{start:point,last:point,pan:touch||rightDrag});
    if(pointers.size>1)cameraGesture=true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    const at=canvasPoint(event),active=pointers.get(event.pointerId);
    if(!active){updatePreview(at);return;}
    const previous=active.last;active.last=at;
    if(pointers.size>1){
      const peer=[...pointers.entries()].find(([id])=>id!==event.pointerId)?.[1];
      const before=midpoint(previous,peer.last),after=midpoint(at,peer.last);
      setMarshalFollow(false);
      scene.pan(after.x-before.x,after.y-before.y);
      const distance=gap(previous,peer.last);
      if(distance>8)scene.setZoom(scene.zoom*gap(at,peer.last)/distance,after);
    }else{
      const wasDrag=cameraGesture;
      if(gap(at,active.start)>7)cameraGesture=true;
      if(cameraGesture&&active.pan){
        const from=wasDrag?previous:active.start;
        setMarshalFollow(false);
        scene.pan(at.x-from.x,at.y-from.y);
      }
    }
    updatePreview(at);
  });
  function finishPointer(event,allowTap=false){
    if(!pointers.delete(event.pointerId))return;
    if(allowTap&&!pointers.size&&!cameraGesture){const at=canvasPoint(event);onPoint(at.x,at.y);}
    if(!pointers.size)cameraGesture=false;
  }
  canvas.addEventListener('pointerup',event=>finishPointer(event,event.button===0));
  canvas.addEventListener('pointercancel',event=>finishPointer(event));
  canvas.addEventListener('lostpointercapture',event=>finishPointer(event));
  const mapCenter=()=>enemy?{x:64,y:61}:community.presentation(village)?.buildings?.find(b=>b.kind==='center')??villageCenter;
  function resetView(){
    scene.reset(enemy,mapCenter());
    scene.setZoom(villageOverviewZoom(canvas.clientWidth,portrait.matches));
  }
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1);
    const at=canvasPoint(event);
    scene.setZoom(scene.zoom*Math.exp(-.0018*delta),at);updatePreview(at);
  },{passive:false});
  byId('radar').addEventListener('click',event=>{
    const rect=event.currentTarget.getBoundingClientRect();
    scene.centerOn({x:(event.clientX-rect.left)/rect.width*villageSize,y:(event.clientY-rect.top)/rect.height*villageSize});
  });
  byId('near').addEventListener('click',()=>scene.setZoom(scene.zoom+.15));
  byId('far').addEventListener('click',()=>scene.setZoom(scene.zoom-.15));
  byId('center').addEventListener('click',()=>{setMarshalFollow(false);scene.centerOn(mapCenter());});
  byId('battle').addEventListener('click',toggleBattle);
  closeDrawer.addEventListener('click',()=>{closePanel(true);render();});
  function cancelMapOrder(){placement=null;goal=false;tradeMessage='';}
  for(const button of dock)button.addEventListener('click',()=>{
    const group=button.dataset.villageDock;
    if(!drawer.hidden&&drawer.dataset.group===group){closePanel(true);render();return;}
    cancelMapOrder();
    const next=group==='military'&&!village?'heroes':
      group==='affairs'&&community.view!=='own'?'diplomacy':group==='affairs'&&!village?'estate':primaryTabs[group];
    setTab(next);
  });
  guideButton.addEventListener('click',()=>{
    if(!guide?.tab||placement)return;
    setTab(guide.tab);
  });
  recruitWorker.addEventListener('click',()=>{
    if(!village)return;
    if(village.rebuild){issue({type:'rebuild'});return;}
    const center=village.buildings.find(b=>b.kind==='center');
    if(center)issue({type:'train',kind:'villager',id:center.id});
  });
  clearButton.addEventListener('click',()=>{cancelMapOrder();render();});
  function setMarshalFollow(value){
    followMarshal=value;
    followButton.setAttribute('aria-pressed',String(value));
    followButton.textContent=value?'解除名將視角':'鎖定名將視角';
  }
  followButton.addEventListener('click',()=>setMarshalFollow(!followMarshal));
  chargeButton.addEventListener('click',()=>{
    if(community.view==='war')community.commandCharge();
    else issue({type:'charge'});
  });
  byId('defeat-ok').addEventListener('click',()=>{collapseAlert.hidden=true;scene.camera={...villageCenter};});
  for(const button of tabs)button.addEventListener('click',()=>{
    if(button.dataset.villageTab==='log'&&community.view==='own')selected.building=village?.buildings.find(b=>b.kind==='center')?.id;
    if(button.dataset.villageTab==='estate'&&community.view==='roster')community.returnOwn();
    setTab(button.dataset.villageTab);
  });
  byId('leave').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('cancel',event=>{
    if(drawer.hidden&&!placement&&!goal)return;
    event.preventDefault();cancelMapOrder();closePanel(true);render();
  });
  dialog.addEventListener('close',()=>{
    cancelAnimationFrame(frame);frame=0;pointers.clear();cameraGesture=false;setMarshalFollow(false);
    clearTimeout(noticeTimer);lastNotice='';closePanel();
    adventureEntry=false;community.clear();update(Date.now());persist();exit?.();
  });
  function loop(time){
    if(!dialog.open)return;
    if(time-lastTick>500){
      lastTick=time;
      const now=Date.now(),activity=update(now),cooldownChanged=renderRebuildCooldown(now);
      if((activity||cooldownChanged)&&!document.activeElement?.matches('#village-contents select,#village-contents input'))render();
    }
    if(time-lastDraw>30){
      lastDraw=time;
      const preview=village&&placement?.point?{...placement,allowed:canPlaceVillageBuilding(village,placement.kind,placement.point.x,placement.point.y)}:null;
      const model=community.presentation(village);
      if(model){
        const hero=session.ancient.hero,def=ancientHero(hero?.id);
        const marching=enemy&&community.view==='own';
        const local=community.view==='own';
        const leading=marching?model.units.find(u=>model.campaign?.ids.includes(u.id)&&u.hp>0):null;
        const playerView=marching&&leading?{...battlefieldHero,x:Math.max(1,leading.x-1.35),y:leading.y+1.7,
          moving:true,heading:[leading.facingX??1,leading.facingY??0]}:battlefieldHero;
        const avatars=local?[
          {...playerView,role:roleAt().id,ours:true},
          ...(def&&hero.duty==='guard'&&hero.hp>0&&(!marching||defense.siegeAnchor)?[
            {...(marching?defense.siegeAnchor:defense.anchor??villageCenter),role:def.role,name:def.name,
              ancient:true,ours:true,hp:hero.hp,max:ancientMaxHp(hero),
              cast:marching?defense.siegeCast:(defense.nextHeroAttack??0)-3}]:[])]:model.avatars;
        if(followMarshal){
          const focus=avatars?.find(a=>a.ours&&a.ancient&&a.hp>0)??avatars?.find(a=>a.ours&&a.hp!==0);
          if(focus)scene.centerOn({x:scene.camera.x+(focus.x-scene.camera.x)*.16,
            y:scene.camera.y+(focus.y-scene.camera.y)*.16});
        }
        const economical=lowPower();
        scene.draw({...model,avatars},{enemy:marching,selected,preview,defeatAt,time,
          reduced:reduced.matches||economical,lowPower:economical});
      }
    }
    frame=requestAnimationFrame(loop);
  }
  return {
    canForge,
    open({adventure=false}={}){
      if(dialog.open)return true;
      if(session.syncVillageFromNetwork())reloadVillage();
      update(Date.now(),false,true);
      if(adventure&&!village)return false;
      adventureEntry=adventure;
      community.clear();community.refresh();
      const hp=stats()?.maxHp??150;
      selected=emptySelection();enemy=false;cancelMapOrder();tab=village?'overview':'estate';
      drawer.hidden=Boolean(village);
      battlefieldHero={...villageCenter,hp,max:hp};
      dialog.showModal();resetView();enter?.();
      if(village?.losses>lossSeen){lossSeen=village.losses;collapseAlert.hidden=false;defeatAt=performance.now();}
      render();cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);
      return true;
    },
    openHeroes(){if(!this.open())return false;community.returnOwn();setTab('heroes');return true;},
    openEstate(){if(!this.open())return false;community.returnOwn();setTab('estate');return true;},
    openQuestTab(tab){if(!this.open())return false;community.returnOwn();setTab(village?tab:'estate');return true;},
    questReward(){reloadVillage();render();},
    openBorder(zone){
      if(!this.open())return false;
      community.openAt(zone);
      if(community.war())community.openWar();
      setTab('diplomacy');
      return true;
    },
    worldClock(){if(!dialog.open)community.pulse(Date.now());},
    background(flush=false){update(Date.now(),flush);},
  };
}
