import { charging } from './map-village-tactics.js';
import { activeVillageSiege,cleanVillageNetwork,commodityName,defensiveVillageSiege,joinedVillageSiege,relations,
  siegeFormation,siegeRegistrationOpen,villageCommodities,villageMarketOffers,villageRelation } from './map-village-network.js';
import { academyCost,academyMaterials,militaryTechnology } from './map-village-economy.js';
import { hasVillageBuilding,villageMilitaryPower,villageMorale,villageResearchQuote,villageSiegeProtection,villageUnitStats } from './map-village-rts.js';
import { accountKey } from './map-save.js';
import { lootItems } from './map-loot-catalog.js';
import { passivesFor,skillsFor,academyGate,academyAdvanced } from './map-hero-skills.js';
import { worldNumber } from './map-world-regions.js';

const byId=id=>document.getElementById(id);
const number=n=>Math.floor(n).toLocaleString('zh-TW');
const seconds=n=>Math.floor(n/1000);
const timer=n=>String(Math.floor(n/60)).padStart(2,'0')+'：'+String(n%60).padStart(2,'0');
const titleFor=n=>String(worldNumber(n)??0).padStart(3,'0');
const truceText=v=>'休戰保護至 '+new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',
  month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(v.truceUntil*1000))+'（台北）';
const labels={gate:'請在對手所屬地圖的入口守衛處宣戰；雙方須為敵對且目前可開戰。',army:'請先在領地訓練至少一名軍隊單位。',
  materials:'素材不足。',coins:'潮紋幣不足。',capacity:'背包或庫存空間不足。',locked:'領地目前正在備戰或攻城。',
  market:'請使用已完工市場，並確認庫存及數量。',invalid:'目前無法執行。',
  chargeCooldown:'全軍衝鋒冷卻中。',
  'night-truce':'夜間休戰中。入口守衛於台北時間 12:00～24:00 受理宣戰。',
  truce:'入口守衛已拒絕宣戰：對方的神聖休戰保護仍有效。',novice:'入口守衛已拒絕宣戰：對方仍受黑暗時代新手庇護。'};

export function mountVillageCommunity({session,loot,roleAt,stats,announce,sound,bridge}){
  const home=()=>session.villageOwner;
  let directory={network:cleanVillageNetwork(),actors:[]},guest=null,view='own',gateZone=null,lastNotice=0;
  try{directory=session.villageDirectory();lastNotice=directory.network.notices.at(-1)?.id??0;}catch{/* Account UI can retry later. */}
  let lastRead=0,lastStep=0,lastGuest=0,warTarget=null,chosen=null,skillId=null,commodity='academy_rune';
  let count=1,price=100,selectedHeroX=65,selectedHeroY=64;
  const actors=()=>directory.actors;
  const actor=id=>actors().find(row=>row.id===id);
  const ownWar=()=>activeVillageSiege(directory.network,home());
  const war=()=>ownWar()??(view==='war'?joinedVillageSiege(directory.network,home()):null);
  const relation=id=>villageRelation(directory.network,home(),id);
  const target=()=>actor(chosen)??actors().find(row=>row.id!==home());
  const banner=byId('territory-beacon');
  let beaconTimer=0;
  function beacon(text){
    if(!banner)return;
    banner.textContent=text;banner.hidden=false;
    if(banner.showPopover&&!banner.matches(':popover-open'))banner.showPopover();
    clearTimeout(beaconTimer);
    beaconTimer=setTimeout(()=>{banner.hidePopover?.();banner.hidden=true;},10000);
    sound?.('siegeBeacon');
  }
  addEventListener('storage',event=>{if(event.key===accountKey)refresh();});
  const pending=directory.network.notices.findLast(row=>row.target===home()&&seconds(Date.now())-row.at<=120);
  if(pending)beacon(pending.text);
  function refresh(now=Date.now()){
    lastRead=now;
    try{
      if(session.syncVillageFromNetwork()){bridge.reload();loot.refresh();}
      directory=session.villageDirectory();
    }catch{return;}
    for(const notice of directory.network.notices.filter(row=>row.id>lastNotice)){
      if(notice.target===home())beacon(notice.text);
      else if(!notice.target)announce(notice.text);
    }
    lastNotice=Math.max(lastNotice,directory.network.notices.at(-1)?.id??0);
  }
  function run(action,{quiet=false}={}){
    try{
      if(!bridge.beforeNetwork())return null;
      const result=session.villageNetworkCommand(action,bridge.state());
      if(result.status==='success'){
        bridge.reload();loot.refresh();refresh();
        if(!quiet)bridge.message(result.protected?'對方已轉為敵對。未開戰時建築受到領地結界保護。':'操作已完成。');
        return result;
      }
      if(!quiet)bridge.message(labels[result.status]??'目前無法完成。');
    }catch{if(!quiet)bridge.message('無法寫入領地帳本，請重新登入後重試。');}
    return null;
  }
  function pulse(now){
    const before=war();
    if(now-lastRead>=((before||guest)?3000:15000))refresh(now);
    if(!before&&seconds(now)-directory.network.caravanBought>=45&&directory.network.listings.some(row=>
      row.seller===home()&&seconds(now)-(row.at??seconds(now))>=45)&&now-lastStep>=12000){
      lastStep=now;run({kind:'caravan'},{quiet:true});
    }
    const current=war();
    if(current&&seconds(now)>current.tick&&now-lastStep>=2500){
      lastStep=now;run({kind:'tick'},{quiet:true});
    }
    if(view==='visit'&&guest&&now-lastGuest>=1800){
      lastGuest=now;
      const host=actor(guest.id),foes=host?.village?.units.filter(u=>u.kind!=='villager'&&u.order!=='expedition')??[];
      const towers=host?.village?.buildings.filter(b=>b.kind==='tower'&&!b.work)??[];
      if(relation(guest.id)==='hostile'&&(foes.length||towers.length)){
        const gap=(u)=>Math.hypot(u.x-selectedHeroX,u.y-selectedHeroY);
        const aiming=foes.filter(u=>gap(u)<21),firing=towers.filter(u=>gap(u)<villageRange);
        const using=aiming.length?aiming:foes.slice(0,5);
        guest.hp=Math.max(0,guest.hp-(using.reduce((sum,u)=>sum+villageUnitStats(u).attack,0)*.28*
          villageMorale(host.village.resources.food>0).attack+firing.length*11));
        if(!guest.hp)bridge.message('敵對守軍集火擊退你。請返回野外入口。');
      }
    }
    const visible=war(),text=clockText(visible,now);
    for(const id of ['village-siege-clock','territory-siege-hud']){
      const label=byId(id);
      if(label){label.hidden=!visible;label.textContent=text;}
    }
    const declaration=byId('village-declare');
    if(declaration){
      const closed=!siegeRegistrationOpen(now);
      declaration.disabled=closed||declaration.dataset.preconditions==='blocked';
      const notice=byId('village-siege-registration-hours');
      if(notice)notice.textContent=closed?labels['night-truce']:'宣戰登記開放中（台北時間 12:00～24:00）。';
    }
    return Boolean(current||guest);
  }
  const villageRange=12;
  function clockText(value,now){
    if(!value)return '';
    const delta=seconds(now);
    return delta<value.at?'攻城準備 '+timer(value.at-delta):'正式攻城 '+timer(Math.max(0,value.end-delta));
  }
  function openAt(zone){
    gateZone=zone;view='roster';guest=null;refresh();
    chosen=actors().find(row=>row.id!==home()&&row.zone===zone&&row.village)?.id??null;
  }
  function clear(){
    if(joinedVillageSiege(directory.network,home()))run({kind:'leave-defense'},{quiet:true});
    view='own';guest=null;gateZone=null;
  }
  function leaveDefense(){
    run({kind:'leave-defense'},{quiet:true});
    view='roster';guest=null;bridge.reset();bridge.render();
  }
  function visit(host){
    if(!host?.village)return;
    if(defensiveVillageSiege(directory.network,home(),host.id)){
      if(gateZone!==host.zone){bridge.message('請前往 '+titleFor(host.zone)+' 號入口加入協防。');bridge.render();return;}
      if(run({kind:'join-defense',to:host.id})?.war?.result===null){
        view='war';guest=null;bridge.reset();bridge.message('已加入 '+host.name+' 的協防。');bridge.render();
      }
      return;
    }
    if(activeVillageSiege(directory.network,host.id)){
      bridge.message('領地目前正在攻城，協防入口供守方盟友使用。');bridge.render();return;
    }
    run({kind:'visit',to:host.id,move:'enter'},{quiet:true});
    selectedHeroX=65;selectedHeroY=64;
    const profile=stats();
    guest={id:host.id,hp:profile?.maxHp??450,max:profile?.maxHp??450,appearance:actor(home())?.appearance};lastGuest=0;
    view='visit';bridge.reset();bridge.message('已進入 '+host.name+' 的領地。');
    pulse(Date.now());bridge.render();
  }
  function rowOptions(list,selected,update,label){
    const input=document.createElement('select');input.setAttribute('aria-label',label);
    input.append(...list.map(([id,name])=>new Option(name,id)));
    if(selected!=null)input.value=selected;
    input.addEventListener('change',()=>{update(input.value);bridge.render();});
    return input;
  }
  function amountField(label,value,update,max){
    const input=document.createElement('input');
    input.type='number';input.value=String(value);input.min='1';input.max=String(max);input.inputMode='numeric';
    input.setAttribute('aria-label',label);
    input.addEventListener('input',()=>{update(input.valueAsNumber);});
    return input;
  }
  function market({row,command,builds},seller){
    const self=home(),owner=actor(seller??self);
    const canList=hasVillageBuilding(bridge.state(),'market');
    const canBuy=canList||hasVillageBuilding(owner?.village,'market')&&relation(owner.id)!=='hostile';
    if(!canBuy){row('村莊市場','先興建自己的市場，或拜訪同盟／中立領地的市場。');return;}
    const form=document.createElement('div');form.className='village-quick';
    form.append(amountField('交易數量',count,n=>count=n,1000));
    if(canList&&view!=='visit'){
      const commodities=villageCommodities.filter(id=>lootItems[id]?.kind!=='collection'||loot.countItem(id)>0);
      if(!commodities.includes(commodity))commodity=commodities[0];
      form.append(rowOptions(commodities.map(id=>[id,commodityName(id)]),commodity,id=>commodity=id,'寄售品項'),
        amountField('每份潮紋幣',price,n=>price=n,1e6),
        command('上架寄售',()=>{run({kind:'list',item:commodity,count,price});bridge.render();}));
    }
    builds.append(form);
    for(const offer of villageMarketOffers(directory.network,Date.now())){
      const name=offer.name??actor(offer.seller)?.name??'其他領地';
      row(commodityName(offer.kind),name+' · '+number(offer.count)+' 份 · 每份 '+number(offer.price)+' 潮紋幣',offer.seller===self?
        command('下架',()=>{run({kind:'cancel',id:offer.id});bridge.render();}):
        command('購買',()=>{run({kind:'buy',id:offer.id,count,market:seller??self});bridge.render();}));
    }
  }
  function roster(context){
    const {row,command,builds}=context,me=home(),host=target();
    const rows=actors().filter(row=>row.id!==me&&row.village);
    if(!rows.length){row('領地名冊','目前沒有已開墾的其他領地。');return;}
    builds.append(rowOptions(rows.map(row=>[row.id,titleFor(row.zone)+' · '+row.name]),host?.id,
      id=>chosen=id,'選擇領地'));
    if(!host)return;
    const defense=defensiveVillageSiege(directory.network,home(),host.id);
    row(host.name,titleFor(host.zone)+' 號野外入口 · '+relations[relation(host.id)],
      command(defense?'進入村莊協防':'進入村莊',()=>visit(host),{id:'village-visit-target'}));
    builds.append(rowOptions(Object.entries(relations),relation(host.id),id=>run({kind:'relation',to:host.id,relation:id}),'外交關係'));
    const protection=villageSiegeProtection(host.village,seconds(Date.now()));
    const own=bridge.state();
    const yours=villageMilitaryPower(own,session.ancient.hero), theirs=villageMilitaryPower(host.village,host.ancientHero);
    const assessment=document.createElement('p');
    assessment.className='siege-power-assessment';
    const difference=yours.total<theirs.total;
    assessment.classList.toggle('power-warning',difference);
    assessment.textContent='對方領地總軍力 '+number(theirs.total)+' · 我方 '+number(yours.total)+
      (difference?' · 我方低於目標軍力':'');
    row('攻城軍力評估','古代英雄 '+number(theirs.ancient)+' · 駐軍 '+number(theirs.army)+' · 防禦工事 '+number(theirs.defenses));
    builds.append(assessment);
    const details=protection==='truce'?truceText(host.village):protection==='novice'?'黑暗時代新手庇護。升至封建時代後開放宣戰。':
      '請在 '+titleFor(host.zone)+' 號守衛處登記，備戰 30 秒後開啟結界。'+
        (own?.truceUntil>seconds(Date.now())?' 成功宣戰會解除自己的休戰保護。':'');
    const blocked=gateZone!==host.zone||relation(host.id)!=='hostile'||Boolean(war()||protection||activeVillageSiege(directory.network,host.id));
    const open=siegeRegistrationOpen(Date.now());
    const declaration=command('登記宣戰',()=>{
      if(run({kind:'declare',to:host.id})){view='war';bridge.reset();}
      bridge.render();
    },{id:'village-declare',disabled:blocked||!open});
    declaration.dataset.preconditions=blocked?'blocked':'ready';
    row('正式攻城登記',details,declaration);
    const hours=document.createElement('p');
    hours.id='village-siege-registration-hours';
    hours.textContent=open?'宣戰登記開放中（台北時間 12:00～24:00）。':labels['night-truce'];
    builds.append(hours);
  }
  function visitPane(context){
    const {row,command}=context,host=actor(guest?.id);
    if(!host){row('領地訪問','對方的村莊目前無法讀取。');return;}
    const status=relation(host.id);
    row(host.name+' · '+relations[status],'角色生命 '+number(guest.hp)+'／'+number(guest.max)+(status==='hostile'?' · 守軍集火中':''),
      command('返回訪問名冊',()=>{view='roster';guest=null;bridge.reset();bridge.render();}));
    if(status==='ally')row('協同守城',host.village.raid?'盟軍正在遭受入侵。':'目前沒有入侵軍。',
      command('協助攻擊入侵者',()=>{run({kind:'visit',to:host.id,move:'assist'});bridge.render();},
        {disabled:!host.village.raid||!guest.hp}));
    else row('攻擊訪問目標',warTarget?warTarget.name:'可點選村民、守軍或建築。攻擊中立領地會立刻轉為敵對。',
      command('發動攻擊',()=>{
        if(guest.hp)run({kind:'visit',to:host.id,move:'attack',target:warTarget?.id,targetType:warTarget?.kind});
        bridge.render();
      },{disabled:!guest.hp}));
    if(status!=='hostile')market(context,host.id);
  }
  function siegePane({row,command,builds}){
    const battle=war();
    if(!battle){row('正式攻城戰','在野外領地守衛登記宣戰。');return;}
    const attacker=actor(battle.attacker),defender=actor(battle.defender),side=battle.attacker===home()?'attack':'defend';
    const ours=battle.sides[side],enemy=battle.sides[side==='attack'?'defend':'attack'];
    const allied=battle.attacker!==home()&&battle.defender!==home();
    const hero=allied?battle.allies[home()].hero:ours.hero;
    const before=Date.now()/1000<battle.at;
    row(attacker?.name+' 對 '+defender?.name,clockText(battle,Date.now())+' · 守方城鎮中心 '+number(battle.sides.defend.center),
      allied?command('退出協防',leaveDefense):
        command('前往攻城結界',()=>{view='war';bridge.reset();bridge.render();},{id:'village-formal-front'}));
    row(allied?'協防盟軍':'聯軍與 RPG 角色','我方軍隊 '+ours.army.filter(u=>u.hp>0).length+'／50 · RPG 生命 '+number(hero.hp)+' · MP '+number(hero.mp)+
      ' · 對方軍隊 '+enemy.army.filter(u=>u.hp>0).length+' · 點擊地面移動 RPG 角色。');
    row('軍糧','我方 '+number(ours.resources?.food??0)+' · 對方 '+number(enemy.resources?.food??0));
    row('攻城目標','城門 '+number(battle.sides.defend.gate)+' · 箭塔 '+number(battle.sides.defend.tower),
      command(ours.target==='army'?'命令部隊攻城':'集中打擊敵軍',()=>{
        run({kind:'focus',target:ours.target==='army'?'structure':'army'});bridge.render();
      },{disabled:before||side==='defend'}));
    const available=skillsFor(roleAt()).filter(skill=>loot.knowsSkill(roleAt().id,skill.id));
    const skill=available.find(s=>s.id===skillId)??available[0];
    if(skill){
      builds.append(rowOptions(available.map(item=>[item.id,item.name]),skill.id,id=>skillId=id,'攻城角色技能'),
        command('施放 '+skill.name,()=>{
          run({kind:'cast',skill:skill.id,support:skill.category!=='attack'});bridge.render();
        },{disabled:before||hero.hp<=0||hero.mp<Math.max(1,Math.ceil(skill.mana??12))||
          hero.ready>Date.now()/1000,id:'village-siege-cast'}));
    }
  }
  function academy({row,command}){
    const village=bridge.state();
    if(!hasVillageBuilding(village,'academy')){row('村莊研究院','先在自己的領地完工研究院。');return;}
    row('軍事科技','完訓的新兵繼承當下等級。既有部隊維持原有等級。');
    for(const [family,tech] of Object.entries(militaryTechnology)){
      const {level,cost}=villageResearchQuote(village,family);
      const enough=cost&&village.resources.wood>=cost.wood&&village.resources.stone>=cost.stone&&loot.wallet>=cost.coins&&
        Object.entries(cost.items).every(([id,n])=>loot.countItem(id)>=n);
      const requirements=cost?'木頭 '+number(cost.wood)+' · 石頭 '+number(cost.stone)+' · 潮紋幣 '+number(cost.coins)+' · '+
        Object.entries(cost.items).map(([id,n])=>lootItems[id].name+' '+loot.countItem(id)+'／'+n).join(' · '):'已達 Lv.10';
      row(tech.name+' · Lv.'+level,requirements,command(cost?'研究 Lv.'+(level+1):'已滿級',()=>{
        bridge.researchMilitary(family,tech.name);
      },{disabled:!enough,id:'village-tech-'+family}));
    }
    row('職業被動','研究院 Lv.1–3 開放基礎，Lv.4–8 開放進階。');
    const academyLevel=village.buildings.find(b=>b.kind==='academy'&&b.hp>0&&b.work<=0)?.level??1;
    const role=roleAt();
    for(const skill of passivesFor(role).filter(item=>!item.innate)){
      const gate=academyGate(skill.id),advanced=academyAdvanced(skill.id);
      if(skill.companion)row('專屬召喚被動',skill.description);
      if(skill.id.endsWith('-1')||skill.id.endsWith('-5'))row(advanced?'進階奧義被動（5～8）':'基礎流派被動（1～4）',advanced?'精英、地圖首領、區域首領掉落素材':'一般怪物掉落研究素材');
      const rank=loot.skillProgress(role.id,skill.id).rank,cost=academyCost(rank+1,advanced,skill.id),gold=(rank+1)*(advanced?500:100);
      const material=cost?'研究院 Lv.'+gate+' · 潮紋幣 '+number(loot.wallet)+'／'+number(gold)+' · '+Object.entries(cost).map(([id,n])=>commodityName(id)+' '+loot.countItem(id)+'／'+n).join(' · '):'已達 Lv.5';
      row(skill.name+' · '+(rank?'Lv.'+rank:'未學會'),material,command(rank?'升級':'研究',()=>{
        const result=loot.researchVillagePassive(role.id,skill.id);
        bridge.message(result.status==='success'?'已研究 '+skill.name+' Lv.'+result.rank+'。':labels[result.status]??'研究未完成。');
        if(result.status==='success')bridge.statsChanged();
        bridge.render();
      },{disabled:!cost||academyLevel<gate||loot.wallet<gold||Object.entries(cost).some(([id,n])=>loot.countItem(id)<n),id:'village-academy-'+skill.id}));
    }
    row('研究素材產地','一般：001–050 符文石 · 051–100 樹心 · 101–150 黑曜結晶 · 151–200 深淵魔核；進階：精英、地圖首領及區域首領。');
  }
  function manaHero(unit,side,x,y){
    return {...unit,x,y,enemy:side,role:unit.role??'knight'};
  }
  function presentation(village){
    const battle=war();
    if(view==='war'&&battle){
      const target=actor(battle.defender)?.village??village;
      if(!target)return null;
      const march=Math.min(1,Math.max(0,(seconds(Date.now())-battle.at)/35));
      const attacking=battle.sides.attack,defending=battle.sides.defend;
      const defenderArmy=new Map(defending.army.map(unit=>[unit.id,unit]));
      const units=target.units.filter(unit=>!defenderArmy.has(unit.id)||defenderArmy.get(unit.id).hp>0).map(unit=>{
        const soldier=defenderArmy.get(unit.id);
        return soldier?{...unit,hp:soldier.hp,x:unit.x-(soldier.chargeAdvance??0),
          charging:charging(defending,battle.tick)}:unit;
      });
      const inbound=attacking.army.filter(u=>u.hp>0).map((u,i)=>({...u,id:10_000_000+u.id,
        ...siegeFormation('attack',battle.tick,battle.at,i,u,u.chargeAdvance??0),
        charging:charging(attacking,battle.tick),order:'hold',age:attacking.age??0}));
      const buildings=target.buildings.filter(b=>!(b.kind==='gate'&&!defending.gate||b.kind==='tower'&&!defending.tower))
        .map(b=>b.kind==='center'?{...b,hp:defending.center}:b);
      const allied=Object.values(battle.allies??{}).filter(row=>row.present&&battle.tick-(row.seen??battle.tick)<=20);
      const ours=battle.attacker===home();
      const defendersOurs=battle.defender===home();
      const avatar=(army,enemy,ours,x,y)=>({...manaHero(army.hero,enemy,army.hero.x??x,army.hero.y??y),ours});
      const marshal=(army,enemy,ours,leader)=>{
        if(!(army.marshal?.hp>0))return [];
        const troop=army.army.find(u=>u.hp>0);
        const x=enemy?(inbound.find(u=>u.hp>0)?.x??leader.x)+1.5:
          (units.find(u=>u.id===troop?.id)?.x??leader.x)-1.5;
        return [{...manaHero(army.marshal,enemy,x,leader.y+1.8),ours,ancient:true,moving:Boolean(troop),max:army.marshal.hp}];
      };
      const attackHero=avatar(attacking,true,ours,42+march*16,62);
      const defendHero=avatar(defending,false,defendersOurs,66,62);
      return {...target,resources:{...target.resources,food:defending.resources?.food??target.resources.food},
        time:battle.tick,units,buildings,raid:{kind:'siege',units:inbound},impacts:battle.impacts??[],avatars:[
        attackHero,defendHero,...marshal(attacking,true,ours,attackHero),...marshal(defending,false,defendersOurs,defendHero),
        ...allied.map(({hero})=>({...manaHero(hero,false,hero.x,hero.y),ours:battle.allies[home()]?.hero===hero})),
      ]};
    }
    if(view==='visit'&&guest){
      const host=actor(guest.id)?.village;
      if(!host)return village;
      const danger=relation(guest.id)==='hostile',engage=Math.min(.83,(Date.now()-lastGuest)/2800+.40);
      const units=host.units.map(u=>danger&&u.kind!=='villager'&&u.order!=='expedition'?
        {...u,x:u.x+(selectedHeroX-u.x)*engage,y:u.y+(selectedHeroY-u.y)*engage}:u);
      return {...host,units,avatars:[manaHero({...guest,role:roleAt().id},false,selectedHeroX,selectedHeroY)]};
    }
    return village;
  }
  return {openAt,clear,pulse,refresh,roster,academy,siegePane,market,presentation,war,ownWar,
    commandCharge(){run({kind:'charge'});bridge.render();},
    get view(){return view;},get guest(){return guest;},get gateZone(){return gateZone;},
    get displayedZone(){
      const owner=view==='war'?war()?.defender:view==='visit'?guest?.id:view==='own'?home():null;
      return actor(owner)?.zone??gateZone;
    },
    openWar(){view='war';bridge.reset();bridge.render();},
    returnOwn(){view='own';guest=null;bridge.reset();bridge.render();},
    setPoint(point,hit){
      if(view==='war'&&war()){run({kind:'move',x:point.x,y:point.y},{quiet:true});return;}
      if(view!=='visit'||!guest?.hp)return;
      if(hit?.type==='unit'||hit?.type==='building'){
        warTarget={kind:hit.type,id:hit.object.id,name:hit.object.kind};
      }else{
        selectedHeroX=Math.max(3,Math.min(116,point.x));selectedHeroY=Math.max(3,Math.min(116,point.y));
      }
      bridge.render();
    },
    pane(context){if(view==='visit')visitPane(context);else if(view==='war')siegePane(context);else roster(context);},
  };
}
