import { canAffordVillage,canPlaceVillageBuilding,createVillage,advanceVillage,villageOrder,villagePopulation } from './map-village-rts.js';
import { VillageScene } from './map-village-rts-art.js';
import { resourceNames,resourceNodes,villageAges,villageBuildings,villageCampaigns,villageCaps,
  villageCenter,villageOfflineHours,villageUnits } from './map-village-rts-data.js';

const messages={funds:'領地資源不足。',locked:'請確認時代、前置建築與生產佇列。',cap:'住屋容量或此分隊的人數已達上限。',
  worker:'請先選擇村民，或指派一名可用村民。',place:'無法在這裡建造。請換到領地內的空地。',
  army:'請選擇境內軍隊。',siege:'遠征須至少 3 人，且至少一件攻城武器。',invalid:'目前無法執行這項命令。'};
const byId=id=>document.getElementById('village-'+id);
const number=n=>n.toLocaleString('zh-TW');
const names=cost=>Object.entries(cost).map(([id,n])=>resourceNames[id]+' '+number(n)).join(' · ');
const elapsed=n=>n>=60?Math.floor(n/60)+' 分 '+n%60+' 秒':n+' 秒';
const element=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
const military=u=>u.kind!=='villager'&&u.order!=='expedition';
const emptySelection=()=>({building:1,units:new Set(),worker:null});

export function mountVillageRTS({session,loot,announce,enter,exit,sound}){
  const dialog=byId('rts');
  if(!session||!dialog)return {open:()=>false,background(){}};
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
  let savePending=false,catchingUp=false,catchupTimer=0;

  function persist(){
    if(!village)return true;
    try{session.commitVillage(village);savePending=false;lastPersist=Date.now();return true;}
    catch{savePending=true;return false;}
  }
  function update(now,flush=false){
    if(!village)return;
    const changed=advanceVillage(village,now,60);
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
    return changed;
  }
  function issue(order){
    update(Date.now());
    if(catchingUp){render();return false;}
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
    for(const [kind,def] of Object.entries(villageBuildings))if(kind!=='center'){
      const locked=village.age<def.age;
      row(def.name,names(def.cost)+' · '+elapsed(def.seconds)+(def.housing?' · 住屋 +'+def.housing:locked?' · '+villageAges[def.age].name:''),
        command(placement?.kind===kind?'放置中':'選擇地點',()=>{
          enemy=false;goal=false;placement={kind,point:null};tradeMessage='點選綠色空地放置'+def.name+'。';
          drawer.dataset.collapsed='true';byId('collapse').setAttribute('aria-expanded','false');render();
        },{id:'village-build-'+kind,pressed:placement?.kind===kind,disabled:locked||!canAffordVillage(village,def.cost)}));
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
      row(def.name,names(def.cost)+' · '+elapsed(def.seconds)+(def.age>village.age?' · '+villageAges[def.age].name:'')+
        (def.counter?' · 剋制'+(def.counter==='ranged'?'遠攻':'騎兵'):def.buildingPower?' · 攻城專用':''),
        command('訓練',()=>issue({type:'train',id:active.id,kind}),{id:'village-train-'+kind,
          disabled:def.age>village.age||!canAffordVillage(village,def.cost)}));
    }
    builds.append(element('p','生產佇列 '+(active.queue.map(q=>villageUnits[q.kind].name+' '+elapsed(q.work)).join('、')||'空')));
  }
  function ordersPane(){
    const army=homeArmy(),ids=army.filter(u=>selected.units.has(u.id)).map(u=>u.id);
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
    if(!army.length)builds.append(element('p','目前沒有可指揮的部隊。新兵會自動加入巡邏。'));
    const list=element('div');list.className='village-quick';
    for(const unit of army)list.append(command(villageUnits[unit.kind].name+' '+unit.id,()=>{
      if(selected.units.has(unit.id))selected.units.delete(unit.id);else selected.units.add(unit.id);
      render();
    },{pressed:selected.units.has(unit.id)}));
    builds.append(list);
  }
  function campaignPane(){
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
    for(const reward of village.rewards)row(villageCampaigns[reward.site].name,'稀有裝備箱 ×1 · 通用典籍殘頁 ×2',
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
  const panes={workers:resourcesPane,build:buildingPane,train:trainingPane,army:ordersPane,war:campaignPane,rewards:rewardsPane};

  function render(){
    if(!village||!dialog.open)return;
    const pop=villagePopulation(village);
    for(const id of Object.keys(resourceNames))byId(id).textContent=number(village.resources[id]);
    byId('age').textContent=villageAges[village.age].name;
    byId('population').textContent='村民 '+pop.villagers+'/6 · 軍隊 '+pop.army+'/50 · 住屋 '+(pop.villagers+pop.army)+'/'+pop.housing;
    byId('map-title').textContent=enemy&&village.campaign?villageCampaigns[village.campaign.site].name:'古文明專屬領地';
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
      panes[tab]();builds.scrollTop=scroll;
      if(anchor&&document.activeElement===document.body)document.getElementById(anchor)?.focus({preventScroll:true});
    }
  }
  function toggleBattle(){
    if(!village.campaign)return;
    enemy=!enemy;scene.reset(enemy);placement=null;goal=false;render();
  }
  function onPoint(x,y){
    const hit=scene.hit(x,y),point=scene.fromCanvas(x,y);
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
      setTab(hit.object.kind==='center'?'workers':['barracks','range','stable','workshop'].includes(hit.object.kind)?'train':'build');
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
  for(const button of tabs)button.addEventListener('click',()=>setTab(button.dataset.villageTab));
  byId('leave').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    cancelAnimationFrame(frame);frame=0;gesture=null;
    update(Date.now());persist();exit?.();
  });
  function loop(time){
    if(!dialog.open)return;
    if(time-lastTick>500){lastTick=time;if(update(Date.now()))render();}
    if(time-lastDraw>30){
      lastDraw=time;
      const preview=placement?.point?{...placement,allowed:canPlaceVillageBuilding(village,placement.kind,placement.point.x,placement.point.y)}:null;
      scene.draw(village,{enemy,selected,preview,defeatAt,time,reduced:reduced.matches});
    }
    frame=requestAnimationFrame(loop);
  }
  return {
    open(){
      if(dialog.open)return true;
      if(!village){village=createVillage();if(!persist()){village=null;return false;}}
      update(Date.now());
      selected=emptySelection();enemy=false;placement=null;goal=false;tab='workers';tradeMessage='';
      scene.reset(false);dialog.showModal();enter?.();
      byId('offline').textContent='離線或冒險期間自動推進，單次最多 '+villageOfflineHours+' 小時。';
      if(village.losses>lossSeen){lossSeen=village.losses;collapseAlert.hidden=false;defeatAt=performance.now();}
      render();cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);
      return true;
    },
    background(flush=false){update(Date.now(),flush);},
  };
}
