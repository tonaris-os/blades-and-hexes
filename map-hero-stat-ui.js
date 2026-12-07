import { heroStatKeys, heroStatInfo, heroXpAt, heroXpForNext, maxHeroLevel, statResetRules } from './map-hero-progression.js';

import { poiseLimit } from './map-combat-mechanics.js';

const number=new Intl.NumberFormat('zh-TW');
const fmt=value=>number.format(value);
const percent=new Intl.NumberFormat('zh-TW',{style:'percent',maximumFractionDigits:2});
function heroXpLabel(profile) {
  return profile.next ? '經驗 '+fmt(profile.current)+' / '+fmt(profile.next) : '已達上限 Lv.'+maxHeroLevel;
}

export function showStartingStats(list, profile) {
  list.replaceChildren(...heroStatKeys.map(key=>{
    const cell=document.createElement('div'),label=document.createElement('dt'),figure=document.createElement('dd');
    label.textContent=heroStatInfo[key][0];
    figure.textContent=profile.base[key];
    cell.append(label,figure);
    return cell;
  }));
}

export function mountHeroStats({ current, progress, onSpend, beforeOpen, resources=()=>({coins:0,potions:0}) }) {
  const byId=id=>document.getElementById(id);
  const dialog=byId('hero-stats'), button=byId('hero-stats-open'), badge=byId('hero-stat-badge');
  const heading=byId('hero-stats-title'), points=byId('hero-stat-points'), xp=byId('hero-stat-xp');
  const progressBar=byId('hero-stat-bar'), stats=byId('hero-stat-attributes'), derived=byId('hero-stat-derived');
  const curve=byId('hero-xp-curve');
  const milestones=byId('hero-stat-milestones'), reset=byId('hero-stat-reset');
  const resetDetails=byId('hero-reset-details'), resetFeedback=byId('hero-reset-feedback');
  const hudLevel=byId('hero-xp-level'), hudXp=byId('combat-xp'), hudPercent=byId('hero-xp-percent'), hudBar=byId('combat-xp-bar');

  for(let level=1;level<=maxHeroLevel;level++){
    const row=curve.insertRow();
    for(const value of [level,heroXpAt(level),heroXpForNext(level)||'—']) row.insertCell().textContent=typeof value==='number'?fmt(value):value;
  }

  const rows = heroStatKeys.map(key=>{
    const [name, effect]=heroStatInfo[key];
    const item=document.createElement('li'), description=document.createElement('div'), attr=document.createElement('strong'),
      text=document.createElement('small'), total=document.createElement('output'), add=document.createElement('button');
    attr.textContent=name; text.textContent=effect;
    const label=name.split(' ')[0];
    add.type='button'; add.textContent='+1'; add.setAttribute('aria-label',label+'加1');
    total.setAttribute('aria-label',label);
    description.append(attr,text);
    item.append(description,total,add); stats.append(item);
    add.addEventListener('click',()=>{
      if(!progress.spend(current(),key))return;
      onSpend();
      render();
    });
    return {key,total,add};
  });

  function render() {
    const role=current(), profile=progress.profile(role);
    heading.textContent=role.name+'　Lv.'+profile.level;
    points.textContent='可分配 '+profile.remaining+' AP ／ '+profile.earned+' AP';
    xp.textContent=heroXpLabel(profile)+'　累計 '+fmt(profile.xp);
    progressBar.max=profile.next||1;
    progressBar.value=profile.next?profile.current:1;
    rows.forEach(({key,total,add},i)=>{
      const added=profile.spent[i];
      const fromBooks=profile.bookStats[key]??0;
      total.textContent=fmt(profile.attributes[key])+(added?' (+'+added+')':'')+(fromBooks?'　書 +'+fromBooks:'');
      const cost=profile.allocationCost[key];
      add.disabled=!cost||profile.remaining<cost;
      add.textContent=cost?'+1 · '+cost+' AP':'已滿';
    });
    const values=[
      ['生命上限',profile.maxHp],
      ['法力上限',profile.maxMp],
      ['普攻傷害',profile.power],
      ['技能強度',profile.spellPower],
      ['物理防禦',profile.armor.toFixed(1)],
      ['魔法防禦',profile.magicArmor.toFixed(1)],
      ['法力回復',profile.manaRegen.toFixed(1)+'／秒'],
      ['站立回血',profile.healthRegen.toFixed(1)+'／秒'],
      ['坐下回血',profile.restingHealthRegen.toFixed(1)+'／秒'],
      ['普攻冷卻',(profile.cooldown/1000).toFixed(2)+' 秒'],
      ['物理命中加成','+'+percent.format(profile.accuracyBonus)],
      ['閃避率',percent.format(profile.evasion)],
      ['物理暴擊率',percent.format(profile.critical)],
      ['移動速度',percent.format(profile.moveSpeed)],
      ['前搖縮短',percent.format(profile.castHaste)],
      ['持續傷害倍率',percent.format(profile.dotMultiplier)],
      ['治療倍率',percent.format(profile.support)],
      ['韌性',fmt(poiseLimit(role,profile))],
      ['反噬抵抗上限',fmt(profile.karmaLimit)],
      ['元素抗性',percent.format(profile.elementalResistance)],
      ['狀態抗性',percent.format(profile.statusResistance)],
      ['異常持續時間縮短',percent.format(profile.vitalityReduction)],
      ['異常命中加成','+'+percent.format(profile.statusHitBonus)],
      ['毒火傷害基礎',profile.dotPower],
      ['製作額外產量機率',percent.format(profile.craftBonus)],
      ['負重上限',profile.weaponLoadLimit],
    ];
    if(profile.attackType!=='magic')values.push(['物理破甲值',profile.armorBreak.toFixed(1)]);
    if(profile.guardBonus)values.push(['近身格擋加成','+'+percent.format(profile.guardBonus)]);
    if(profile.parryWindow)values.push(['彈反窗口',profile.parryWindow+' 毫秒']);
    if(role.id==='taoist'||role.id==='hexer')values.push(['召喚物繼承',percent.format(profile.summonInheritance)]);
    if(role.id==='alchemist')values.push(['藥瓶基礎威力',profile.thrownPower],['道具冷卻縮短',percent.format(profile.supplyHaste)]);
    if(role.id==='knight')values.push(['守護光環加成','+'+percent.format(profile.auraPower)]);
    if(profile.attackType!=='magic')values.push(['物理暴擊傷害',percent.format(profile.physicalCriticalDamage)]);
    if(profile.magicCritical)values.push(['魔法暴擊率',percent.format(profile.magicCritical)]);
    if(profile.tomes.cooldown)values.push(['技能冷卻縮短',percent.format(profile.tomes.cooldown)]);
    if(role.id==='ninja')values.push(['忍術倍率',percent.format(profile.ninjutsuPower)]);
    derived.replaceChildren(...values.map(([name,value])=>{
      const dl=document.createElement('div'), term=document.createElement('dt'), definition=document.createElement('dd');
      term.textContent=name; definition.textContent=value;
      dl.append(term,definition);
      return dl;
    }));
    const roleRewards=[];
    if(['taoist','hexer'].includes(role.id))roleRewards.push('基礎 SPI 每 30 點增加 1 個使魔名額（已解鎖 +'+profile.summonBonus+'）');
    if(['mage','taoist'].includes(role.id))roleRewards.push('基礎 DEX 每 30 點再縮短 10% 前搖（已解鎖 '+percent.format(profile.castMilestones*.10)+'）');
    if(['knight','berserker'].includes(role.id))roleRewards.push('基礎 VIT 每 30 點增加 1 層霸體護盾（已解鎖 '+profile.poiseShieldMax+' 層）');
    milestones.textContent=roleRewards.join('。');
    milestones.hidden=!roleRewards.length;
    const free=profile.level<statResetRules.freeBefore, spent=profile.earned-profile.remaining;
    const {coins,potions}=resources();
    resetDetails.textContent='可退回 '+spent+' AP。'+(free?'Lv.30 前可免費洗點。':
      '可用 '+fmt(statResetRules.coins)+' 潮紋幣或 1 瓶忘卻藥水。持有 '+fmt(coins)+' 幣、'+potions+' 瓶。');
    for(const control of reset.querySelectorAll('[data-reset-method]')){
      const method=control.dataset.resetMethod;
      control.hidden=free!==(method==='free');
      control.disabled=!spent||(method==='coins'&&coins<statResetRules.coins)||(method==='potion'&&!potions);
    }
    refreshStatus(profile);
  }

  function refreshStatus(profile=progress.profile(current())) {
    const label=profile.remaining?'素質 +'+profile.remaining:'素質';
    if(button.getAttribute('aria-label')!==label){
      button.title=label;button.setAttribute('aria-label',label);
      badge.hidden=!profile.remaining;badge.textContent='+'+profile.remaining;
    }
    if(hudLevel.textContent!=='Lv.'+profile.level) hudLevel.textContent='Lv.'+profile.level;
    const xpText=heroXpLabel(profile);
    if(hudXp.textContent!==xpText) hudXp.textContent=xpText;
    const max=profile.next||1, current=profile.next?profile.current:1;
    if(hudBar.max!==max) hudBar.max=max;
    if(hudBar.value!==current) hudBar.value=current;
    const text=percent.format(Math.floor(current*10000/max)/10000);
    if(hudPercent.textContent!==text) hudPercent.textContent=text;
  }

  reset.addEventListener('click',event=>{
    const method=event.target.closest('[data-reset-method]')?.dataset.resetMethod;
    if(!method)return;
    const result=progress.reset(current(),method);
    resetFeedback.textContent=result.status==='success'?'已退回 '+result.refunded+' AP。':
      ({funds:'潮紋幣不足。',potion:'背包沒有忘卻藥水。',storage:'無法儲存這次洗點。',stale:'角色資料已更新，請確認配點。'}[result.status]??'目前無法洗點。');
    if(result.status==='success')onSpend();
    render();
  });
  function open(openReset=false){
    beforeOpen();
    reset.open=openReset;
    resetFeedback.textContent='';
    render();
    if(!dialog.open)dialog.showModal();
  }
  button.addEventListener('click',()=>open());
  return {dialog,refreshStatus,open};
}

