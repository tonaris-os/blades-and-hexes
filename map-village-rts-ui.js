import { canAffordVillage,canPlaceVillageBuilding,createVillage,advanceVillage,hasVillageBuilding,villageBirthLevel,villageOrder,
  villagePopulation,villageSquads,villageUnitStats,villageSiegeProtection,rationSeconds } from './map-village-rts.js';
import { VillageScene } from './map-village-rts-art.js';
import { mountVillageCommunity } from './map-village-community-ui.js';
import { armorClasses,armorLabels,blacksmithAgeByLevel,blacksmithUpgradeCost,eligibleVillageForge,equipmentBlueprint,equipmentPartName,
  equipmentSets,equipmentSlots,equipmentTiers,equipStatus,forgeCores,gearTemplate,mythicSetText } from './map-equipment-system.js';
import { gearLabel } from './map-equipment-rules.js';
import { lootItems,rarityInfo } from './map-loot-catalog.js';
import { resourceNames,resourceNodes,villageAges,villageBuildings,villageCampaigns,villageCaps,
  villageCenter,villageOfflineHours,villageUnits } from './map-village-rts-data.js';

const messages={funds:'領地資源不足。',locked:'請確認時代、前置建築與生產佇列。',cap:'住屋容量或此分隊的人數已達上限。',
  coins:'潮紋幣不足，無法募兵。',
  worker:'請先選擇村民，或指派一名可用村民。',place:'無法在這裡建造。請換到領地內的空地。',
  army:'請選擇境內軍隊。',siege:'遠征須至少 3 人，且至少一件攻城武器。',invalid:'目前無法執行這項命令。'};
const byId=id=>document.getElementById('village-'+id);
const number=n=>n.toLocaleString('zh-TW');
const names=cost=>Object.entries(cost).map(([id,n])=>resourceNames[id]+' '+number(n)).join(' · ');
const elapsed=n=>n>=60?Math.floor(n/60)+' 分 '+n%60+' 秒':n+' 秒';
const journalTime=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const logLabels={resources:'資源刷新',wages:'薪水',mint:'鑄幣',market:'市場',visit:'訪客',siege:'戰報'};
const element=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
const military=u=>u.kind!=='villager'&&u.order!=='expedition';
const emptySelection=()=>({building:1,units:new Set(),worker:null});

export function mountVillageRTS({session,loot,announce,enter,exit,sound,roleAt,stats,statsChanged}){
  const dialog=byId('rts');
  if(!session||!dialog)return {open:()=>false,openBorder:()=>false,canForge:()=>false,background(){},worldClock(){}};
  const canvas=byId('field'), scene=new VillageScene(canvas,byId('radar'));
  const builds=byId('contents'),summary=byId('selection'),notice=byId('notice'),drawer=byId('drawer');
  const collapseAlert=byId('defeat'),tabs=[...dialog.querySelectorAll('[data-village-tab]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let village=session.data.villageRTS,selected=emptySelection(),tab='workers',enemy=false,site='shogun',placement=null,goal=false;
  let frame=0,lastTick=0,lastDraw=0,lastPersist=0,lossSeen=0,defeatAt=0,gesture=null,tradeMessage='',reported='';
  const chosenArmy=new Set();
  const worker=()=>village.units.find(u=>u.id===selected.worker&&u.kind==='villager');
  const homeArmy=()=>village.units.filter(military);
  const chosen=()=>homeArmy().filter(unit=>chosenArmy.has(unit.id));
  let savePending=false,catchingUp=false,catchupTimer=0,wageCharges=0;
  let forgeTier=1,forgeSet='',forgePart='';
  const canForge=()=>dialog.open&&community.view==='own'&&!community.war()&&!enemy;
  const community=mountVillageCommunity({session,loot,roleAt,stats,announce,sound,bridge:{
    beforeNetwork:()=>!wageCharges||persist(),
    state:()=>village,reload:()=>{village=session.data.villageRTS;savePending=false;wageCharges=0;},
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
      if(wageCharges||village.wageDebt&&loot.wallet>=village.wageDebt){
        const result=session.commitVillageFinance(village,0,wageCharges);
        if(result.status!=='success')return false;
        wageCharges=0;village=session.data.villageRTS;loot.refresh();
      }else session.commitVillage(village);
      savePending=false;lastPersist=Date.now();return true;
    }
    catch{savePending=true;return false;}
  }
  function update(now,flush=false){
    if(!village)return;
    const before=community.ownWar();
    if(before&&wageCharges&&!persist())return false;
    const activity=community.pulse(now);
    if(community.ownWar())return true;
    const changed=advanceVillage(village,now,60,debt=>{
      if(loot.wallet-wageCharges<debt)return false;
      wageCharges+=debt;return true;
    });
    catchingUp=village.time<Math.floor(now/1000);
    if(catchingUp&&!document.hidden&&!catchupTimer)catchupTimer=setTimeout(()=>{
      catchupTimer=0;
      if(update(Date.now())&&dialog.open)render();
    },0);
    if(changed)savePending=true;
    if(village.losses>lossSeen&&dialog.open){
      lossSeen=village.losses;defeatAt=performance.now();enemy=false;scene.reset(false);
      selected=emptySelection();chosenArmy.clear();placement=null;goal=false;
      collapseAlert.hidden=false;sound?.('shattered');
    }
    if(!dialog.open&&village.lastEvent?.loss&&village.lastEvent.at!==reported){
      reported=village.lastEvent.at;announce(village.lastEvent.text);
    }
    if(village.campaign===null&&enemy){enemy=false;scene.reset(false);}
    if(savePending&&(flush||!catchingUp&&(!dialog.open||village.lastEvent?.at===village.time||now-lastPersist>=5000)))
      if(!persist()&&dialog.open)tradeMessage='領地無法存檔。請稍後重試。';
    return changed||activity;
  }
  function issue(order){
    update(Date.now());
    if(catchingUp){render();return false;}
    if(community.view!=='own'||community.war()){
      tradeMessage='訪問或攻城期間無法改動領地建設。';render();return false;
    }
    if(wageCharges&&!persist()){tradeMessage='薪水結算尚未儲存，請重試。';render();return false;}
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
    tab=name;tradeMessage='';drawer.dataset.collapsed='false';byId('collapse').setAttribute('aria-expanded','true');
    builds.scrollTop=0;render();
  }
  function selectOnly(u){
    selected.building=null;selected.units=new Set([u.id]);selected.worker=u.kind==='villager'?u.id:null;
  }
  function resourcesPane(){
    const workers=village.units.filter(u=>u.kind==='villager');
    const strip=element('div');strip.className='village-quick';
    for(const [index,u] of workers.entries()){
      const task=resourceNames[u.job]??(u.job==='build'?'施工':'待命');
      strip.append(command('村民 '+(index+1)+' · '+task,()=>{selectOnly(u);render();},{pressed:selected.worker===u.id}));
    }
    builds.append(strip);
    const tasks={wood:'採集木頭',stone:'開採石頭',gold:'開採黃金',food:'狩獵／採集肉類',build:'建造／維修房屋',idle:'休息待命'};
    workers.forEach((u,index)=>{
      const wrapper=element('label','村民 '+(index+1));wrapper.className='village-worker-menu';
      const select=document.createElement('select');select.id='village-worker-'+u.id;select.setAttribute('aria-label','村民 '+(index+1)+' 工作');
      select.append(...Object.entries(tasks).map(([key,name])=>new Option(name,key)));
      select.value=u.job==='repair'?'build':u.job;
      select.addEventListener('change',()=>issue({type:'job',kind:select.value,id:u.id}));wrapper.append(select);builds.append(wrapper);
    });
    if(workers.some(u=>u.job==='build'||u.job==='repair'))
      builds.append(element('p','建造優先。沒有工程時，每消耗 1 木材與 1 石頭可修復 6 點耐久。'));
    if(village.rebuild){
      row('重建領地','城鎮中心可安置一名起始村民。',command('安置首位村民',()=>issue({type:'rebuild'}),{id:'village-resettle'}));
      return;
    }
    const targets=element('div');targets.className='village-quick';
    for(const [id,label] of Object.entries(resourceNames))targets.append(command('指派'+label,()=>{
      issue({type:'job',kind:id,id:selected.worker??'all'});
    },{id:'village-job-'+id,disabled:!workers.length}));
    builds.append(targets);
    if(!selected.worker&&workers.length)builds.append(element('p','選取單一村民可分工。未單選時會指派全體村民。'));
    if(!workers.length)builds.append(element('p','到城鎮中心訓練村民以恢復採集。'));
    const center=village.buildings.find(b=>b.kind==='center'),next=villageAges[village.age+1],pop=villagePopulation(village);
    row('訓練村民','食物 40 · 16 秒',command('訓練',()=>issue({type:'train',kind:'villager',id:center.id}),
      {id:'village-train-villager',disabled:village.resources.food<40||pop.villagers+pop.queuedVillagers>=villageCaps.villagers||
        pop.villagers+pop.army+pop.queuedVillagers+pop.queuedArmy>=pop.housing}));
    if(next){
      const requirements=next.requires.map(id=>villageBuildings[id].name).join('、');
      const available=next.requires.every(kind=>village.buildings.some(b=>b.kind===kind&&!b.work));
      row('升級至'+next.name,names(next.cost)+' · '+requirements+' · '+elapsed(next.seconds),
        command('升級時代',()=>issue({type:'age'}),{id:'village-age-up',
          disabled:!available||!canAffordVillage(village,next.cost)||center.queue.some(q=>q.kind==='age')}));
    }
  }
  function buildingPane(){
    const structure=village.buildings.find(b=>b.id===selected.building&&!b.work);
    if(structure&&structure.kind!=='blacksmith'&&village.age>=1&&(structure.level??1)<3){
      const cost=villageBuildings[structure.kind].cost;
      row('升級 '+villageBuildings[structure.kind].name,names({wood:(cost.wood??30)*2,stone:(cost.stone??20)*2}),
        command('強化耐久',()=>issue({type:'reinforce',id:structure.id})));
    }
    for(const [kind,def] of Object.entries(villageBuildings))if(kind!=='center'){
      const locked=village.age<def.age;
      row(def.name,names(def.cost)+' · '+elapsed(def.seconds)+(def.housing?' · 住屋 +'+def.housing:locked?' · '+villageAges[def.age].name:''),
        command(placement?.kind===kind?'放置中':'選擇地點',()=>{
          enemy=false;goal=false;placement={kind,point:null};tradeMessage='點選綠色空地放置'+def.name+'。';
          drawer.dataset.collapsed='true';byId('collapse').setAttribute('aria-expanded','false');render();
        },{id:'village-build-'+kind,pressed:placement?.kind===kind,disabled:locked||!canAffordVillage(village,def.cost)||
          kind==='blacksmith'&&village.buildings.some(b=>b.kind===kind)}));
    }
    const unfinished=village.buildings.find(b=>b.id===selected.building&&b.work);
    if(unfinished)row('未完工 · '+villageBuildings[unfinished.kind].name,'剩餘 '+elapsed(unfinished.work),
      command('派村民續建',()=>issue({type:'resume',id:unfinished.id,
        worker:selected.worker??village.units.find(u=>u.kind==='villager'&&u.job!=='build')?.id})));
  }
  function trainingPane(){
    const trainAt=village.buildings.filter(b=>!b.work&&['barracks','range','stable','workshop'].includes(b.kind));
    if(!trainAt.length){builds.append(element('p','落成兵營、射箭場、馬廄或攻城武器製造所後可招募。'));return;}
    const active=trainAt.find(b=>b.id===selected.building)??trainAt[0];
    const strip=element('div');strip.className='village-quick';
    for(const b of trainAt)strip.append(command(villageBuildings[b.kind].name+' '+b.id,()=>{selected.building=b.id;render();},
      {pressed:b.id===active.id}));
    builds.append(strip);
    for(const [kind,def] of Object.entries(villageUnits))if(def.building===active.kind){
      const level=villageBirthLevel(village,kind),stats=villageUnitStats({kind,level},village.age);
      row(def.name+' · Lv.'+level,'攻 '+stats.attack+' · 生命 '+stats.hp+' · 減傷 '+Math.round(stats.armor*100)+'% · '+
        names(def.cost)+' · '+def.coins+' 潮紋幣 · '+elapsed(def.seconds)+(def.age>village.age?' · '+villageAges[def.age].name:'')+
        (def.counter?' · 剋制'+(def.counter==='ranged'?'遠攻':'騎兵'):def.buildingPower?' · 攻城專用':''),
        command('訓練',()=>issue({type:'train',id:active.id,kind}),{id:'village-train-'+kind,
          disabled:def.age>village.age||loot.wallet<def.coins||!canAffordVillage(village,def.cost)}));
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
        if(kind==='move'){goal=true;tradeMessage='點選地面指派部隊目的地。';drawer.dataset.collapsed='true';
          byId('collapse').setAttribute('aria-expanded','false');render();}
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
    if(!village.rewards.length)builds.append(element('p','目前沒有待領的遠征戰利品。'));
    for(const reward of village.rewards)row(villageCampaigns[reward.site].name,'稀有裝備箱 ×1 · 強化粉末 ×6',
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
          const result=session.commitVillageFinance(village,quantity,wageCharges);
          if(result.status==='success'){
            wageCharges=0;village=session.data.villageRTS;savePending=false;loot.refresh();
            tradeMessage='已鑄造 '+result.coins+' 枚潮紋幣。'+(result.paid?' 已補發 '+result.paid+' 枚薪水。':'');
          }else tradeMessage='原礦黃金或潮紋幣餘額不足。';
        }catch{tradeMessage='入帳未完成，材料已保留。';}
        render();
      },{id:'village-mint-'+quantity,disabled:village.resources.gold<quantity*10||Boolean(community.war())}));
  }
  function forgePane(){
    const smith=village.buildings.find(b=>b.kind==='blacksmith'&&!b.work&&b.hp>0),level=smith?(smith.level??1):0;
    row(level===5?'神匠熔爐 · Lv.5':level?'村莊鐵匠舖 · Lv.'+level:'村莊鐵匠舖',
      level?'套裝鍛造使用怪物掉落的素材。':'請在「建造」選擇村莊鐵匠舖，派村民施工。');
    const upgrade=blacksmithUpgradeCost(level);
    if(upgrade){
      const age=blacksmithAgeByLevel[level+1];
      row('升級鐵匠舖',villageAges[age].name+' · '+names(upgrade),
        command('升至 Lv.'+(level+1),()=>issue({type:'reinforce',id:smith.id}),
          {id:'village-forge-upgrade',disabled:village.age<age||!canAffordVillage(village,upgrade)}));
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
    for(const {id,count} of recipe.materials)list.append(element('li',lootItems[id].name+' '+number(loot.countItem(id))+'／'+count+
      (forgeCores[id]?' · '+forgeCores[id].source:'')));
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
  const panes={workers:resourcesPane,build:buildingPane,train:trainingPane,army:ordersPane,war:campaignPane,rewards:rewardsPane,log:logPane,
    diplomacy:()=>community.roster(context()),market:()=>community.market(context()),academy:()=>community.academy(context()),finance:financePane,forge:forgePane};

  function render(){
    if(!village||!dialog.open)return;
    const model=community.presentation(village),pop=villagePopulation(model);
    for(const id of Object.keys(resourceNames))byId(id).textContent=number(model.resources[id]);
    byId('age').textContent=villageAges[model.age].name+(village.wageDebt&&community.view==='own'?' · 欠薪':'');
    const protection=villageSiegeProtection(model,Math.floor(Date.now()/1000));
    byId('protection').textContent=protection==='truce'?'神聖休戰保護':protection==='novice'?'新手庇護':'';
    byId('morale').textContent=pop.army?(model.resources.food>0?'飽食士氣':'軍糧短缺'):'';
    byId('morale').dataset.danger=String(Boolean(pop.army&&!model.resources.food));
    byId('population').textContent='村民 '+pop.villagers+'/6 · 軍隊 '+pop.army+'/50 · 住屋 '+(pop.villagers+pop.army)+'/'+pop.housing;
    byId('map-title').textContent=community.view==='roster'?'領地邊境入口':community.view==='visit'?'訪問其他村莊':
      community.view==='war'&&community.war()?'正式攻城結界':enemy&&village.campaign?villageCampaigns[village.campaign.site].name:'古文明專屬領地';
    byId('leave').textContent=community.gateZone?'返回野外入口':'回潮汐港鎮';
    byId('arrival').textContent=village.raid?'敵軍入侵 · '+village.raid.units.length+' 名':
      village.buildings.length>=3?'下次巡界 '+elapsed(Math.max(0,village.nextRaid-village.time)):'興建三座設施後，留意領地邊界。';
    byId('arrival').dataset.danger=String(Boolean(village.raid));
    byId('battle').hidden=!village.campaign;byId('battle').textContent=enemy?'返回領地視角':'觀看攻城前線';
    notice.textContent=catchingUp?'正在結算領地離線進度…':
      tradeMessage||village.lastEvent?.text||'先選取村民採集木材，再興建第一棟居住房屋。';
    const b=village.buildings.find(b=>b.id===selected.building),u=worker();
    summary.textContent=placement?'放置 '+villageBuildings[placement.kind].name:
      u?'村民 '+u.id+' · '+(resourceNames[u.job]??(u.job==='build'?'施工':'待命')):
      b?villageBuildings[b.kind].name+' · '+(b.work?'施工 '+elapsed(b.work):'耐久 '+b.hp)+
        (b.queue.length?' · '+(b.queue[0].kind==='age'?'時代升級':villageUnits[b.queue[0].kind].name)+' '+elapsed(b.queue[0].work):''):
        '已選 '+selected.units.size+' 名部隊';
    for(const button of tabs)button.setAttribute('aria-pressed',String(button.dataset.villageTab===tab));
    const anchor=document.activeElement?.id,scroll=builds.scrollTop;
    builds.replaceChildren();
    if(drawer.dataset.collapsed!=='true'){
      if(community.view!=='own'){
        community.pane(context());
        if(community.view==='roster')row('自己的領地','返回個人村莊經營與指揮。',command('進入自己的領地',community.returnOwn));
      }else panes[tab]();
      builds.scrollTop=scroll;
      if(anchor&&document.activeElement===document.body)document.getElementById(anchor)?.focus({preventScroll:true});
    }
  }
  function toggleBattle(){
    if(!village.campaign)return;
    enemy=!enemy;scene.reset(enemy);placement=null;goal=false;render();
  }
  function onPoint(x,y){
    const hit=scene.hit(x,y),point=scene.fromCanvas(x,y);
    if(community.view!=='own'){community.setPoint(point,hit);return;}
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
    if(hit?.type==='resource'&&!enemy){
      issue({type:'job',kind:hit.object.kind,id:selected.worker??'all',node:hit.object.id});return;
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
    }
  }
  function canvasPoint(event){
    const rect=canvas.getBoundingClientRect();
    return {x:event.clientX-rect.left,y:event.clientY-rect.top};
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const point=canvasPoint(event);
    gesture={id:event.pointerId,start:point,last:point,moved:false};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    const at=canvasPoint(event);
    if(gesture?.id===event.pointerId){
      if(Math.hypot(at.x-gesture.start.x,at.y-gesture.start.y)>7)gesture.moved=true;
      if(gesture.moved)scene.pan(at.x-gesture.last.x,at.y-gesture.last.y);
      gesture.last=at;
    }
    if(placement)placement.point=scene.fromCanvas(at.x,at.y);
  });
  canvas.addEventListener('pointerup',event=>{
    if(gesture?.id!==event.pointerId)return;
    if(!gesture.moved){const at=canvasPoint(event);onPoint(at.x,at.y);}
    gesture=null;
  });
  canvas.addEventListener('pointercancel',()=>{gesture=null;});
  const zoom=value=>{scene.zoom=Math.min(1.65,Math.max(.65,scene.zoom+value));};
  canvas.addEventListener('wheel',event=>{event.preventDefault();zoom(event.deltaY>0?-.12:.12);},{passive:false});
  byId('radar').addEventListener('click',event=>{
    const rect=event.currentTarget.getBoundingClientRect();
    scene.camera={x:(event.clientX-rect.left)/rect.width*120,y:(event.clientY-rect.top)/rect.height*120};
  });
  byId('near').addEventListener('click',()=>zoom(.15));byId('far').addEventListener('click',()=>zoom(-.15));
  byId('center').addEventListener('click',()=>scene.reset(enemy));
  byId('battle').addEventListener('click',toggleBattle);
  byId('collapse').addEventListener('click',()=>{
    const open=drawer.dataset.collapsed==='true';
    drawer.dataset.collapsed=String(!open);byId('collapse').setAttribute('aria-expanded',String(open));render();
  });
  byId('clear').addEventListener('click',()=>{placement=null;goal=false;tradeMessage='';render();});
  byId('defeat-ok').addEventListener('click',()=>{collapseAlert.hidden=true;scene.camera={...villageCenter};});
  for(const button of tabs)button.addEventListener('click',()=>{
    if(button.dataset.villageTab==='log'&&community.view==='own')selected.building=village.buildings.find(b=>b.kind==='center')?.id;
    setTab(button.dataset.villageTab);
  });
  byId('leave').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    cancelAnimationFrame(frame);frame=0;gesture=null;
    community.clear();update(Date.now());persist();exit?.();
  });
  function loop(time){
    if(!dialog.open)return;
    if(time-lastTick>500){
      lastTick=time;
      if(update(Date.now())&&!document.activeElement?.matches('#village-contents select,#village-contents input'))render();
    }
    if(time-lastDraw>30){
      lastDraw=time;
      const preview=placement?.point?{...placement,allowed:canPlaceVillageBuilding(village,placement.kind,placement.point.x,placement.point.y)}:null;
      scene.draw(community.presentation(village),{enemy:enemy&&community.view==='own',selected,preview,defeatAt,time,reduced:reduced.matches});
    }
    frame=requestAnimationFrame(loop);
  }
  return {
    canForge,
    open(){
      if(dialog.open)return true;
      if(!village){village=createVillage();if(!persist()){village=null;return false;}}
      update(Date.now());
      community.clear();community.refresh();
      selected=emptySelection();enemy=false;placement=null;goal=false;tab='workers';tradeMessage='';
      scene.reset(false);dialog.showModal();enter?.();
      byId('offline').textContent='離線或冒險期間自動推進，單次最多 '+villageOfflineHours+' 小時。';
      if(village.losses>lossSeen){lossSeen=village.losses;collapseAlert.hidden=false;defeatAt=performance.now();}
      render();cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);
      return true;
    },
    openBorder(zone){
      if(!this.open())return false;
      community.openAt(zone);
      if(community.war())community.openWar();
      else setTab('diplomacy');
      return true;
    },
    worldClock(){if(!dialog.open)community.pulse(Date.now());},
    background(flush=false){update(Date.now(),flush);},
  };
}
