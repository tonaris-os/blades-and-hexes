import { monsterTier,tierConfig,MonsterTier,suppressedLevelGap,suppressedDamage,monsterLevelAdvantage } from './map-monster-tiers.js';
import { monsterElements,monsterTraitLabels } from './map-monster-ecology.js';
import { isUnholyMonster,monsterArchetypes,monsterFrostWeakness,monsterStatKeys } from './map-monster-stats.js';

export const portraitMedia='(max-width: 767px) and (orientation: portrait)';
export const portraitBattleZoom=1.3;
export const portraitBattleText=.8/portraitBattleZoom;

export function deckGesture(dx,dy){
  if(Math.abs(dx)>=22&&Math.abs(dx)>Math.abs(dy)*1.25)return 'page';
  if(dy<=-20&&-dy>Math.abs(dx)*1.25)return 'auto';
  return null;
}

const scoutStatNames={str:'力量',vit:'體質',agi:'敏捷',dex:'靈巧',int:'智力',spi:'精神'};
const scoutNumber=new Intl.NumberFormat('zh-TW');
const scoutPercent=new Intl.NumberFormat('zh-TW',{style:'percent',maximumFractionDigits:2});
export function mountTargetBar(root,{drops=()=>[],navigate,threat=()=>null}={}){
  const button=root.querySelector('#combat-target-toggle');
  if(!button)return null;
  const hp=root.querySelector('#combat-target-hp'), name=root.querySelector('#combat-target-name');
  const warning=root.querySelector('#combat-level-warning'), broken=root.querySelector('#combat-poise-break');
  const traits=root.querySelector('#combat-target-traits');
  const aggro=document.createElement('div'),aggroText=document.createElement('span'),aggroTrack=document.createElement('meter');
  aggro.id='combat-target-threat';aggro.hidden=true;aggroTrack.min=0;aggroTrack.max=130;
  aggroTrack.setAttribute('aria-label','玩家仇恨百分比');aggro.append(aggroText,aggroTrack);button.after(aggro);
  function updateThreat(target){
    const state=target&&monsterTier(target)!==MonsterTier.NORMAL?threat(target):null;
    aggro.hidden=!state;
    if(!state)return;
    const percent=Math.round(state.ratio*100),danger=state.locked?'locked':state.ratio>=.85?'warning':'safe';
    const caption=state.locked?'首領鎖定中':danger==='warning'?'OT 警戒':'安全';
    const text=state.name+' · '+caption+' '+percent+'%'+(state.taunted?' · 嘲諷':'');
    aggro.dataset.state=danger;
    if(aggroText.textContent!==text)aggroText.textContent=text;
    aggroTrack.value=Math.min(130,percent);
  }
  const details=root.querySelector('#combat-target-details'), stats=root.querySelector('#combat-target-stats');
  const weakness=root.querySelector('#combat-scout-weakness'), list=root.querySelector('#combat-scout-drops');
  const attributes=root.querySelector('#combat-scout-attributes');
  const rows=monsterStatKeys.map(key=>{
    const row=document.createElement('label'), value=document.createElement('b'), bar=document.createElement('meter');
    const name=scoutStatNames[key]+' '+key.toUpperCase();
    row.append(name,value,bar);bar.setAttribute('aria-label',name);attributes.append(row);
    return {key,value,bar};
  });
  let current,hold,blockedClick,paintedAttrs,lootFor,meta;
  function paint(){
    if(!current||details.hidden)return;
    const {attrs}=current, archetype=monsterArchetypes[attrs.archetype];
    stats.textContent=[tierConfig(current).label,archetype?.label,monsterTraitLabels(current).join('・'),
      '生命 '+scoutNumber.format(current.hp)+' / '+scoutNumber.format(attrs.hp),
      current.phase>1?'階段 '+current.phase:'',meta].filter(Boolean).join(' · ');
    if(paintedAttrs!==attrs){
      paintedAttrs=attrs;
      const ceiling=Math.max(1,...rows.map(({key})=>attrs[key]??0));
      for(const {key,value,bar} of rows){
        const stat=attrs[key]??0;
        value.textContent=scoutNumber.format(stat);bar.max=ceiling;bar.value=stat;
      }
      const frost=monsterFrostWeakness(current);
      weakness.textContent=[archetype?.weakness,
        current.race==='construct'?'免疫流血與中毒，優先使用法術。':'',
        ['beast','humanoid'].includes(current.race)?'流血傷害與物理破甲效果 ×1.25。':'',
        frost>1?'冰系傷害 +'+scoutPercent.format(frost-1)+'。':'',
        isUnholyMonster(current)?'適用銀質武器、神聖武器及驅魔增傷。':'',
        [MonsterTier.MAP_BOSS,MonsterTier.REGION_BOSS,MonsterTier.WORLD_BOSS].includes(monsterTier(current))?
          '藍條可用暈眩或石化打斷，紫條須用沉默，紅條請走位閃避。':''].filter(Boolean).join(' ')||'未發現明顯屬性弱點。';
    }
    if(lootFor!==current){
      lootFor=current;
      const entries=drops(current);
      list.replaceChildren(...(entries.length?entries:[['此目標無一般戰利品']]).map(([name,rate])=>{
        const item=document.createElement('li');
        item.append(name);
        if(rate!=null){
          const odds=document.createElement('span');odds.textContent=scoutPercent.format(rate);item.append(odds);
        }
        return item;
      }));
      details.scrollTop=0;
    }
  }
  function show(open){
    details.hidden=!open;
    button.setAttribute('aria-expanded',String(open));
    if(open)paint();
  }
  function cancel(){
    clearTimeout(hold?.timer);
    hold=null;
  }
  button.addEventListener('pointerdown',event=>{
    if(event.button!==0||root.hidden)return;
    cancel();
    blockedClick=false;
    const start={id:event.pointerId,x:event.clientX,y:event.clientY};
    button.setPointerCapture(event.pointerId);
    hold={...start,timer:setTimeout(()=>{blockedClick=true;show(details.hidden);},440)};
  });
  button.addEventListener('pointermove',event=>{
    if(hold?.id===event.pointerId&&Math.hypot(event.clientX-hold.x,event.clientY-hold.y)>10){blockedClick=true;cancel();}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,cancel);
  button.addEventListener('contextmenu',event=>event.preventDefault());
  button.addEventListener('click',event=>{
    const suppress=blockedClick&&event.detail!==0;
    blockedClick=false;
    if(!suppress)show(details.hidden);
  });
  root.querySelector('#combat-scout-close').addEventListener('click',()=>{show(false);button.focus();});
  const route=root.querySelector('#combat-scout-route');
  if(route){
    route.hidden=!navigate;
    route.addEventListener('click',()=>{if(current&&!current.rampagePlayer&&navigate){show(false);navigate(current);}});
  }
  document.addEventListener('pointerdown',event=>{if(!root.contains(event.target)&&!details.hidden)show(false);});
  addEventListener('keydown',event=>{if(event.key==='Escape'&&!details.hidden){show(false);button.focus();}});
  addEventListener('blur',cancel);
  return (target,detail,heroLevel,breakSeconds=0)=>{
    if(broken){broken.hidden=!breakSeconds;broken.textContent=breakSeconds?'破韌 +35% · '+breakSeconds+' 秒':'';}
    const targetChanged=target!==current;
    if(targetChanged){current=target;paintedAttrs=null;lootFor=null;cancel();show(false);}
    root.hidden=!target;updateThreat(target);
    if(route)route.hidden=!navigate||Boolean(target?.rampagePlayer);
    if(!target)return;
    const gap=suppressedLevelGap(heroLevel,target);
    warning.hidden=!gap;
    const penalty=gap?'強敵越級 +'+gap+' 級 · 命中 −'+gap*10+' 百分點 · 傷害 −'+Math.round((1-suppressedDamage(gap))*100)+'% · 敵方傷害與暴擊率 +'+Math.round((monsterLevelAdvantage(gap)-1)*100)+'%':'';
    warning.title=penalty;
    warning.setAttribute('aria-label',penalty);
    meta=[detail,penalty].filter(Boolean).join(' · ');
    name.textContent='Lv.'+target.level+' '+target.name+(target.rampagePlayer?' ｜ 旅人':target.race?'':' ｜ '+target.element+'屬性');
    if(targetChanged)name.title=target.name;
    if(traits&&targetChanged){
      const labels=monsterTraitLabels(target);
      traits.hidden=!target.race;
      const elemental=document.createElement('span');
      if(target.elementId){
        elemental.className='monster-element';
        elemental.style.setProperty('--monster-element-color',monsterElements[target.elementId]?.color??'inherit');
        elemental.textContent=labels[1];
      }
      traits.replaceChildren('['+(labels[0]??'')+'・',elemental,'・'+labels.slice(2).join('・')+']');
    }
    hp.value=target.hp/target.attrs.hp;
    paint();
  };
}

export function mountPortraitHud(game,{useSupply,modeChanged,paintSkill,changed}){
  const media=matchMedia(portraitMedia);
  const byId=id=>document.getElementById(id);
  const deck=byId('combat-deck'),drawer=byId('hud-drawer');
  if(!deck||!drawer)return {matches:false,swipe(){},supplies(){}};
  const drawerToggle=byId('hud-drawer-toggle'), collapse=byId('combat-deck-collapse'), page=byId('combat-deck-page');
  const attack=byId('combat-attack'), swapTarget=byId('combat-target-switch');
  const supportGrid=byId('combat-support-grid'),openSupplies=byId('combat-open-supplies');
  const secondPage=supportGrid?'support':'supplies';
  const potions=game.querySelector('.combat-potions'), auto=byId('combat-auto');
  const drawers=['trial-open','atlas-toggle','route-exit','adventure-guide-open','quest-open','handover-open','bounty-open','gear-open','collection-open','tome-open','bookmark-open',
    'grand-roster','guild-open','research-open','auction-open','ancient-heroes-open','hud-settings-open','combat-rest','local-rival','capital-overview','worker-roster'];
  if(!game.closest('.workspace').hidden)drawers.push('balance-version');
  const moves=drawers.flatMap(id=>{
    const element=byId(id);
    if(!element)return [];
    const node=id==='route-exit'?element.closest('details'):element;
    return [{node,into:drawer}];
  });
  const powerIdle=byId('power-idle-open');
  if(powerIdle)moves.push({node:powerIdle,into:potions});
  moves.push({node:auto,into:potions});
  for(const move of moves){
    move.anchor=document.createComment('HUD position');
    move.node.before(move.anchor);
  }
  function showDrawer(open){
    drawer.hidden=!open;
    drawerToggle.setAttribute('aria-expanded',String(open));
  }
  function showPage(next){
    deck.dataset.page=next;
    page.textContent=next==='skills'?'1/2':'2/2';
    const label=next==='skills'?(supportGrid?'切換至第 2 頁輔助技能':'顯示補給快捷格'):
      next==='supplies'&&supportGrid?'返回第 2 頁輔助技能':'切換至第 1 頁技能';
    page.setAttribute('aria-label',label);
    page.title=label;
    changed();
  }
  function swipe(dx){
    if(!media.matches)return;
    if(dx>0)showPage('skills');
    else if(deck.dataset.page==='skills')showPage(secondPage);
  }
  function updateLayout(){
    game.toggleAttribute('data-portrait',media.matches);
    if(!media.matches&&supportGrid){
      if(deck.hasAttribute('data-collapsed'))toggleCollapse();
      if(deck.dataset.page==='supplies')showPage('support');
    }
    const character=byId('hero-stats-open'), label=media.matches?'角色':'素質';
    character.title=label;
    character.setAttribute('aria-label',label);
    if(media.matches)attack.setAttribute('aria-description','點按普攻，長按切換鎖定目標。');
    else attack.removeAttribute('aria-description');
    for(const {node,into,anchor} of moves){
      if(media.matches)into.append(node);
      else anchor.after(node);
    }
    showDrawer(false);
    modeChanged();
  }
  media.addEventListener('change',updateLayout);
  drawerToggle.addEventListener('click',()=>showDrawer(drawer.hidden));
  document.addEventListener('pointerdown',event=>{
    if(!drawer.hidden&&!drawer.contains(event.target)&&!drawerToggle.contains(event.target))showDrawer(false);
  });
  drawer.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(button&&!['combat-rest','balance-version'].includes(button.id))showDrawer(false);
  });
  addEventListener('keydown',event=>{
    if(event.key==='Escape')showDrawer(false);
  });
  function toggleCollapse(){
    const closed=deck.toggleAttribute('data-collapsed');
    collapse.textContent=closed?'‹':'›';
    collapse.setAttribute('aria-expanded',String(!closed));
    collapse.setAttribute('aria-label',closed?'展開技能格':'收合技能格');
    const tactical=byId('manual-tactical-slot');
    if(tactical)tactical.hidden=closed;
    page.hidden=closed;
    changed();
  }
  function togglePage(){
    const current=deck.dataset.page;
    showPage(current==='skills'?secondPage:current==='supplies'&&supportGrid?'support':'skills');
  }
  openSupplies?.addEventListener('click',()=>showPage('supplies'));
  for(const [control,activate] of [[page,togglePage],[collapse,toggleCollapse]]){
    control.addEventListener('pointerup',event=>{
      if(event.pointerType==='touch'&&event.button===0)activate();
    });
    control.addEventListener('click',event=>{
      if(event.detail===0||event.pointerType!=='touch'&&!event.sourceCapabilities?.firesTouchEvents)activate();
    });
  }

  const supplyButtons=[...deck.querySelectorAll('[data-combat-supply]')];
  for(const button of supplyButtons)button.addEventListener('click',()=>useSupply(button.dataset.combatSupply));
  let gesture,suppressClick=false;
  function clearGesture(){
    clearTimeout(gesture?.timer);
    gesture=null;
  }
  deck.addEventListener('pointerdown',event=>{
    if(!media.matches||event.button!==0||gesture)return;
    suppressClick=false;
    if(event.target.closest('[data-skill-slot]:enabled,[data-tactical-skill],[data-support-skill-slot]'))return;
    const pressed=event.target.closest('button');
    const start={id:event.pointerId,x:event.clientX,y:event.clientY,pressed};
    gesture=start;
    event.target.setPointerCapture(event.pointerId);
    if(pressed===attack)start.timer=setTimeout(()=>{
      start.used=true;suppressClick=true;swapTarget.click();
    },480);
  });
  deck.addEventListener('pointermove',event=>{
    if(gesture?.id!==event.pointerId||gesture.used)return;
    const x=event.clientX-gesture.x,y=event.clientY-gesture.y;
    if(Math.hypot(x,y)<8)return;
    clearTimeout(gesture.timer);
  });
  deck.addEventListener('pointerup',event=>{
    if(gesture?.id!==event.pointerId)return;
    const x=event.clientX-gesture.x,y=event.clientY-gesture.y;
    if(!gesture.used&&deckGesture(x,y)==='page'){suppressClick=true;swipe(x);}
    else if(event.pointerType==='touch'&&openSupplies&&gesture.pressed===openSupplies&&Math.hypot(x,y)<8){
      suppressClick=true;
      showPage('supplies');
    }
    clearGesture();
  });
  for(const type of ['pointercancel','lostpointercapture'])deck.addEventListener(type,event=>{
    if(gesture?.id===event.pointerId)clearGesture();
  });
  addEventListener('blur',clearGesture);
  deck.addEventListener('click',event=>{
    if(suppressClick&&event.detail!==0){
      suppressClick=false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },true);
  attack.addEventListener('keydown',event=>{
    if(media.matches&&event.shiftKey&&event.key==='Enter'){
      event.preventDefault();
      if(!event.repeat)swapTarget.click();
    }
  });
  updateLayout();
  return {
    get matches(){return media.matches;},
    get showingSupport(){return deck.dataset.page==='support'&&!deck.hasAttribute('data-collapsed');},
    get showingSupplies(){return media.matches&&deck.dataset.page==='supplies'&&!deck.hasAttribute('data-collapsed');},
    swipe,
    supplies(state){
      if(!media.matches||deck.dataset.page!=='supplies')return;
      for(const button of supplyButtons){
        const {disabled,label,count,skill}=state[button.dataset.combatSupply];
        button.disabled=disabled;
        const name=button.querySelector('span');
        if(label&&name.textContent!==label)name.textContent=label;
        if(count!==undefined)button.dataset.count=String(count);
        if(label&&button.dataset.combatSupply==='buff'){
          const icon=button.querySelector('canvas');
          if(icon.dataset.skill!==skill?.id){
            if(skill)paintSkill(icon,skill);
            else if(icon.dataset.skill)icon.getContext('2d').clearRect(0,0,32,32);
            icon.dataset.skill=skill?.id??'';
          }
          button.title=label;
          button.setAttribute('aria-label','長冷卻增益：'+label);
        }
      }
    },
  };
}
