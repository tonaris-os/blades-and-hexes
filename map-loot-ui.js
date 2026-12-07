import { currencyId,lootItems,lootOrigins,rarityInfo } from './map-loot-catalog.js';
import { LootTableRegistry, lootQuantities, lootRankNames, lootRarities, lootStackKey, supplyRecipes } from './map-loot.js';
import { lootTiers } from './map-loot-table-registry.js';
import { potionFamily } from './map-auto-combat.js';
import { economyMessage } from './map-economy-ui.js';
import { soulbound,tradeCategory } from './map-player-trade.js';
import { gearLabel,scrollTint } from './map-equipment-rules.js';
import { equipmentSlots,equipStatus,slotsFor,handLocked } from './map-equipment-system.js';
import { equipmentComparison,equipmentNotes,equipmentRequirements } from './map-equipment-ui.js';
import { itemWeight } from './map-economy.js';
import { getHeroRole } from './map-hero-roles.js';
import { lootIcon } from './map-loot-art.js';
import { manualDropRate } from './map-skill-manuals.js';
import { mountBookmarkPane } from './map-bookmark-ui.js';

const byId = id => document.getElementById(id);
const kindLabels = { currency: '貨幣', consumable: '消耗品', material: '素材', manual:'技能書',tome:'通用典籍',tomePage:'典籍殘頁', equipment:'裝備' };
const asPercent=new Intl.NumberFormat('zh-Hant',{style:'percent',maximumFractionDigits:3});
const percent=chance=>asPercent.format(chance);
const range = ([min, max]) => min === max ? String(min) : min + '–' + max;


const catalogEntries = Object.values(lootItems);
const catalogPageSize = 18;

function catalogRarity(item) {
  return item.rarity ?? (item.kind === 'currency' || item.kind === 'consumable' ? 'common' : '');
}

function mountCatalog() {
  const grid = byId('loot-catalog-grid'), detail = byId('loot-catalog-detail');
  const query = byId('loot-catalog-search'), kind = byId('loot-catalog-kind');
  const grade = byId('loot-catalog-grade'), origin = byId('loot-catalog-origin'), level = byId('loot-catalog-level');
  const prev = byId('loot-catalog-prev'), next = byId('loot-catalog-next');
  const count = byId('loot-catalog-count'), indicator = byId('loot-catalog-page');
  let page = 0, selected = '';
  let results = catalogEntries;
  for (const [key, label] of Object.entries(kindLabels)) kind.add(new Option(label, key));
  for (const [key, info] of Object.entries(rarityInfo)) grade.add(new Option(info.name, key));
  for (const [index, name] of lootOrigins.entries()) origin.add(new Option(name, index + 1));
  origin.add(new Option('通用道具', 'general'));

  function showDetail() {
    detail.hidden = !selected;
    if (!selected) { detail.replaceChildren(); return; }
    const item = lootItems[selected], title = document.createElement('strong');
    const description = document.createElement('p');
    title.textContent = item.name;
    description.textContent=item.description+' · 單件重量 '+itemWeight(stack.id);
    detail.replaceChildren(title, description);
    if(soulbound(stack)){
      const bound=document.createElement('p');bound.textContent='靈魂綁定 · 可存入帳號共用倉庫';detail.append(bound);
    }else if(tradeCategory(stack)){
      const permission=document.createElement('p');permission.textContent=stack.favoriteLocked?'裝備已上鎖':'可交易';detail.append(permission);
    }
  }

  function render() {
    const pages = Math.max(1, Math.ceil(results.length / catalogPageSize));
    prev.disabled = page === 0;
    next.disabled = page >= pages - 1;
    count.textContent = '符合 ' + results.length.toLocaleString('zh-TW') + ' 件 ／ 全部 ' +
      catalogEntries.length.toLocaleString('zh-TW') + ' 件';
    indicator.textContent = (page + 1) + ' / ' + pages;
    const entries = results.slice(page * catalogPageSize, (page + 1) * catalogPageSize);
    const cards = entries.map(item => {
      const card = document.createElement('button'), body = document.createElement('span');
      const title = document.createElement('strong'), meta = document.createElement('small');
      const rarity = rarityInfo[catalogRarity(item)];
      card.type = 'button';
      card.className = 'loot-card';
      card.dataset.catalogItem = item.id;
      card.setAttribute('aria-pressed', String(item.id === selected));
      card.style.setProperty('--loot-rarity', rarity?.color ?? rarityInfo.common.color);
      title.textContent = item.name;
      const place = lootOrigins[item.origin - 1];
      meta.textContent = [kindLabels[item.kind], rarity?.name ?? '隨掉落而定', place].filter(Boolean).join(' · ');
      body.append(title, meta);
      card.append(lootIcon(item.id), body);
      return card;
    });
    if (!cards.length) {
      const empty = document.createElement('p');
      empty.className = 'loot-empty';
      empty.textContent = '沒有符合的道具。';
      cards.push(empty);
    }
    grid.replaceChildren(...cards);
    grid.scrollTop = 0;
    showDetail();
  }

  function filter() {
    const term = query.value.trim().normalize('NFKC').toLowerCase();
    const targetKind = kind.value, targetGrade = grade.value, targetOrigin = origin.value, targetLevel = Number(level.value);
    results = catalogEntries.filter(item =>
      (!targetKind || item.kind === targetKind) && (!targetGrade || catalogRarity(item) === targetGrade) &&
      (!targetOrigin || (targetOrigin === 'general' ? !item.origin : item.origin === Number(targetOrigin))) &&
      (!targetLevel || item.level === targetLevel) && (!term || item.name.toLowerCase().includes(term)));
    page = 0;
    selected = '';
    render();
  }

  query.addEventListener('input', filter);
  level.addEventListener('input', filter);
  for (const control of [kind, grade, origin]) control.addEventListener('change', filter);
  prev.addEventListener('click', () => { page--; selected = ''; render(); });
  next.addEventListener('click', () => { page++; selected = ''; render(); });
  grid.addEventListener('click', event => {
    const card = event.target.closest('[data-catalog-item]');
    if (!card) return;
    selected = card.dataset.catalogItem;
    for (const element of grid.querySelectorAll('[data-catalog-item]'))
      element.setAttribute('aria-pressed', String(element === card));
    showDetail();
  });
  return render;
}

export function mountLootPane({
  loot, combatAt, profileAt, roleAt, openReset, useTravelScroll, useAdventureSupply, learnManual, learnTome, openRewardBox, getBookmarkPoint, bookmarkMapName, walkToBookmark, beforeOpen, refreshScene, onEquipment=()=>{},useCombatPotion=()=>false,onPickup=()=>{},
}) {
  const dialog = byId('loot-dialog'), bag = byId('loot-bag'), rates = byId('loot-rates');
  const catalog = byId('loot-catalog'), bookmarks = byId('loot-bookmarks'), craft=byId('loot-craft');
  const recipes=byId('loot-recipes'), craftFeedback=byId('loot-craft-feedback');
  const memory = mountBookmarkPane({ loot, getPoint: getBookmarkPoint, mapName: bookmarkMapName,
    walkTo: entry=>{dialog.close();walkToBookmark(entry);}, refreshScene });
  const grid = byId('loot-inventory-grid'), detail = byId('loot-detail');
  const feedback = byId('loot-bag-feedback');
  const wallet = byId('loot-wallet'), walletDialog = byId('loot-wallet-dialog'), auto = byId('loot-auto-collect');
  const manual = byId('loot-pickup'), notice = byId('loot-notice');
  const filters=byId('loot-filters'), minGrade=filters.querySelector('[data-filter=minRarity]');
  const weightWarning=byId('hero-weight-warning');
  for(const [id,def] of Object.entries(rarityInfo))minGrade.add(new Option(def.name+'以上',id));
  const level = byId('loot-rate-level'), world = byId('loot-rate-world');
  let selected='',seenRevision=-1,toastUntil=0,previousMap='',nextPickup=0;

  function toast(text) {
    notice.textContent = text;
    notice.hidden = false;
    toastUntil = performance.now() + 3000;
  }

  function readout(items) {
    const results = new Map();
    for (const item of items) results.set(item.id, (results.get(item.id) ?? 0) + item.quantity);
    return [...results].map(([id, count]) => lootItems[id].name + ' +' + count).join('、');
  }

  function showRates() {
    const container = byId('loot-rate-cards');
    const openRanks = new Set([...container.querySelectorAll('details[open]')].map(card => card.dataset.rank));
    const firstRender = !container.childElementCount;
    const fragments = lootTiers.map(tier => {
      const card = document.createElement('details'), title = document.createElement('summary');
      const numbers=document.createElement('p'),rarity=document.createElement('p'),gearRates=document.createElement('p');
      const table=LootTableRegistry.chance(tier,Math.max(1,Math.min(60,Number(level.value)||1)));
      const bounds = lootQuantities(tier, level.value, world.value);
      const bookRate=percent(manualDropRate({bodyTier:tier,type:{worldOrder:world.value}}));
      title.textContent = lootRankNames[tier];
      card.dataset.rank = tier;
      numbers.className = 'loot-rate-numbers';
      numbers.textContent = '潮紋幣 '+percent(table.coin)+'（' + range(bounds.coins) + '）' +
        '　素材 ' + percent(table.material) + '（' + range(bounds.material) + '）' +
        '　消耗品 ' + percent(table.supplies) + '（' + range(bounds.consumable) + '）' +
        '　素質書 '+bookRate+'　職業書 '+percent(table.books);
      rarity.textContent = lootRarities.map((key, i) =>
        rarityInfo[key].name+' '+percent(table.quality[i]/10000)).join('　');
      gearRates.textContent='裝備 '+percent(table.gear)+' · 普通武防卷 '+percent(table.scroll)+' · 祝福武防卷 '+
        percent(table.blessed)+' · 防爆符 '+percent(table.protection)+' · 覺醒碎片 '+percent(table.mythic)+'。裝備命中後的品質機率如下。';
      card.open = firstRender ? tier === 'normal' : openRanks.has(tier);
      card.append(title,numbers,gearRates,rarity);
      return card;
    });
    container.replaceChildren(...fragments);
  }

  let compareSlot=null;
  function showItem() {
    const stack = loot.bag.find(entry => lootStackKey(entry) === selected);
    if (!stack) {
      detail.hidden = true;
      detail.replaceChildren();
      return;
    }
    const item = lootItems[stack.id], rarity = rarityInfo[stack.rarity];
    detail.hidden = false;
    const title = document.createElement('strong');
    title.textContent=(gearLabel(stack)??item.name)+'　'+rarity.name+'　×'+stack.quantity;
    title.style.color = scrollTint(stack.id)??rarity.color;
    const description = document.createElement('p');
    description.textContent = item.description;
    detail.replaceChildren(title, description);
    if(item.kind==='material'||item.kind==='tomePage')return;
    if(item.kind==='equipment'){
      const role=roleAt(), owner=loot.gearOwner(stack.uid), worn=loot.gear(role);
      const choices=slotsFor(item), wornSlot=choices.find(slot=>worn[slot]?.uid===stack.uid);
      const selectedCompare=choices.includes(compareSlot)?compareSlot:wornSlot??choices.find(slot=>!worn[slot])??choices[0];
      const applies=equipStatus(item,stack,role,profileAt().level);
      const locked=selectedCompare==='offhand'&&handLocked(worn);
      const restriction=owner&&owner!==role?'此裝備正由其他職業穿戴。':applies==='class'?
        '此職業無法穿戴這件裝備。':applies==='level'?'角色等級不足。':locked?'雙手武器使用中，副手已鎖定。':'';
      const requirements=document.createElement('p');
      requirements.textContent=equipmentRequirements(stack)+(item.role?' · '+getHeroRole(item.role).name:'')+
        (restriction?' · '+restriction:'');
      if(choices.length>1){
        const field=document.createElement('label'), selection=document.createElement('select');
        field.className='gear-compare-select';field.textContent='比對欄位 ';
        selection.dataset.gearCompare='true';
        selection.setAttribute('aria-label','比對欄位');
        selection.replaceChildren(...choices.map(slot=>new Option(equipmentSlots[slot],slot)));
        selection.value=selectedCompare;
        field.append(selection);
        detail.append(field);
      }
      detail.append(requirements,equipmentComparison(stack,worn[selectedCompare],selectedCompare),...equipmentNotes(stack));
      const wornHere=owner===role&&wornSlot===selectedCompare;
      const action=document.createElement('button');
      action.type='button';action.dataset.action=wornHere?'unequip':'equip';action.dataset.slot=selectedCompare;
      action.textContent=wornHere?'卸下':'穿戴';
      action.disabled=!wornHere&&Boolean(restriction);
      detail.append(action);return;
    }
    const action = document.createElement('button');
    action.type = 'button';
    action.dataset.action = 'use';
    action.textContent = item.kind==='tome'?'收錄':item.kind==='manual'?'使用技能書':item.effect==='respec'?'前往洗點':'使用';
    detail.append(action);
  }

  function showBag() {
    walletDialog.textContent = loot.wallet.toLocaleString('zh-TW');
    const {used,limit,state}=loot.load;
    const weight=byId('loot-potion-load');
    weight.textContent='背包負重 '+used.toLocaleString('zh-TW',{maximumFractionDigits:2})+' / '+limit+
      ' · '+(100*used/limit).toFixed(1)+'%';
    weight.dataset.weight=state;
    const slots=loot.bagSlots;
    byId('loot-bag-slots').textContent='背包格數 '+slots.used+' / '+slots.limit;
    const salvage=filters.querySelector('[data-filter=salvage]');
    salvage.closest('label').hidden=!loot.researchBonuses.autoSalvage;
    auto.checked=loot.automatic;
    const prefs=loot.filters;
    for(const control of filters.querySelectorAll('[data-filter]')){
      const value=prefs[control.dataset.filter];
      if(control.type==='checkbox')control.checked=value;else control.value=value;
    }
    const worn=loot.gear(roleAt());
    byId('loot-equipped').replaceChildren(...Object.entries(equipmentSlots).map(([slot,name])=>{
      const item=worn[slot], slotNode=document.createElement(item?'button':'span');
      slotNode.textContent=name+' · '+(item?gearLabel(item):slot==='offhand'&&handLocked(worn)?'雙手鎖定':'空');
      if(item){slotNode.type='button';slotNode.onclick=()=>{selected=item.uid;compareSlot=slot;showBag();};}
      return slotNode;
    }));
    const category={equipment:0,tome:1,manual:2,consumable:3,material:4,tomePage:5};
    const ordered = [...loot.bag].sort((a, b) => category[lootItems[a.id].kind] - category[lootItems[b.id].kind] ||
      lootRarities.indexOf(b.rarity) - lootRarities.indexOf(a.rarity) || a.id.localeCompare(b.id));
    const cards = ordered.map(stack => {
      const item = lootItems[stack.id], key = lootStackKey(stack);
      const card = document.createElement('button'), labels = document.createElement('span');
      const name = document.createElement('strong'), subtype = document.createElement('small');
      card.type = 'button';
      card.className = 'loot-card';
      card.dataset.item = key;
      card.setAttribute('aria-pressed', String(selected === key));
      card.style.setProperty('--loot-rarity', scrollTint(stack.id)??rarityInfo[stack.rarity].color);
      name.textContent=gearLabel(stack)??item.name;
      subtype.textContent = rarityInfo[stack.rarity].name + ' · ' + kindLabels[item.kind] + ' ×' + stack.quantity;
      labels.append(name, subtype);
      card.append(lootIcon(item.id,stack), labels);
      if(!stack.uid)return card;
      const shell=document.createElement('div'),favorite=document.createElement('button');
      shell.className='loot-lock-card';
      favorite.type='button';favorite.dataset.favorite=stack.uid;
      favorite.setAttribute('aria-label',(stack.favoriteLocked?'解除鎖定 ':'鎖定 ')+gearLabel(stack));
      favorite.setAttribute('aria-pressed',String(Boolean(stack.favoriteLocked)));
      favorite.title=stack.favoriteLocked?'已上鎖':'保護裝備';favorite.textContent=stack.favoriteLocked?'🔒':'🔓';
      shell.append(card,favorite);return shell;
    });
    if (!cards.length) {
      const empty = document.createElement('p');
      empty.className = 'loot-empty';
      empty.textContent = '背包是空的。打倒怪物後，撿起地上的戰利品。';
      cards.push(empty);
    }
    grid.replaceChildren(...cards);
    showItem();
  }

  function showCraft(){
    const bonus=profileAt().craftBonus;
    byId('loot-craft-chance').textContent='靈巧提供 '+percent(bonus)+' 的機率多製成 1 份';
    recipes.replaceChildren(...Object.keys(supplyRecipes).filter(id=>!id.startsWith('high_')).map(id=>{
      const card=document.createElement('article'), title=document.createElement('strong');
      const ingredients=document.createElement('p'), button=document.createElement('button');
      const stock=loot.craftStock(id);
      card.className='loot-detail';
      title.textContent=lootItems[id].name;
      ingredients.textContent=stock.map(item=>item.name+' '+item.owned+' / '+item.needed).join(' · ');
      button.type='button';button.dataset.recipe=id;button.textContent='調製 '+lootItems[id].name;
      button.disabled=stock.some(item=>item.owned<item.needed)||combatAt()?.player.hp===0||id==='forget_potion'&&roleAt()!=='alchemist';
      if(id==='forget_potion')ingredients.textContent+=' · 煉金術士專用配方';
      card.append(title,ingredients,button);
      return card;
    }));
  }

  recipes.addEventListener('click',event=>{
    const id=event.target.closest('[data-recipe]')?.dataset.recipe;
    if(!id||combatAt()?.player.hp===0)return;
    const result=loot.craftSupply(id,profileAt().craftBonus,roleAt());
    craftFeedback.textContent=result.status==='success'?'製成 '+lootItems[id].name+' ×'+result.quantity:
      ({materials:'材料不足。',capacity:'背包堆疊已滿。',weight:'藥水負重不足。',storage:'無法儲存調製結果。'}[result.status]??'目前無法調製。');
    showCraft();
    refreshScene();
  });

  const showCatalog = mountCatalog();
  function changePane(key) {
    bag.hidden = key !== 'bag';
    rates.hidden = key !== 'rates';
    catalog.hidden = key !== 'catalog';
    bookmarks.hidden = key !== 'bookmarks';
    craft.hidden = key !== 'craft';
    for (const tab of dialog.querySelectorAll('button[data-loot-pane]'))
      tab.setAttribute('aria-pressed', String(tab.dataset.lootPane === key));
    if (key === 'rates') showRates();
    else if (key === 'catalog') showCatalog();
    else if (key === 'bookmarks') memory.show();
    else if (key === 'craft') showCraft();
    else showBag();
  }

  function open(pane) {
    beforeOpen();
    feedback.textContent = '';
    craftFeedback.textContent='';
    const combat = combatAt(), mob = combat?.selected;
    level.value = mob?.level ?? combat?.player.level ?? 1;
    world.value = mob?.type?.worldOrder ?? 1;
    changePane(pane);
    dialog.showModal();
  }

  byId('loot-open').addEventListener('click', () => open('bag'));
  byId('bookmark-open').addEventListener('click', () => open('bookmarks'));
  dialog.addEventListener('click', event => {
    const tab = event.target.closest('button[data-loot-pane]');
    if (tab) changePane(tab.dataset.lootPane);
  });
  grid.addEventListener('click', event => {
    const favorite=event.target.closest('button[data-favorite]');
    if(favorite){
      const uid=favorite.dataset.favorite,result=loot.setFavorite(uid);
      showBag();
      [...grid.querySelectorAll('[data-favorite]')].find(control=>control.dataset.favorite===uid)?.focus({preventScroll:true});
      feedback.textContent=result.status==='success'?(result.locked?'已上鎖。':'已解除鎖定。'):economyMessage(result);
      return;
    }
    const button = event.target.closest('button[data-item]');
    if (!button) return;
    selected = button.dataset.item;
    compareSlot=null;
    feedback.textContent = '';
    for (const card of grid.querySelectorAll('button[data-item]'))
      card.setAttribute('aria-pressed', String(card === button));
    showItem();
    const stack=loot.bag.find(item=>lootStackKey(item)===selected);
    if(stack&&lootItems[stack.id].kind==='equipment')detail.scrollIntoView({block:'start'});
  });
  detail.addEventListener('change',event=>{
    if(!event.target.dataset.gearCompare)return;
    compareSlot=event.target.value;showItem();
    detail.querySelector('[data-gear-compare]')?.focus({preventScroll:true});
  });
  detail.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const stack = loot.bag.find(entry => lootStackKey(entry) === selected);
    const item = stack && lootItems[stack.id];
    if(item?.kind==='equipment'){
      const result=loot.equip(roleAt(),stack.uid,button.dataset.action==='equip',button.dataset.slot);
      feedback.textContent=result.status==='success'?(button.dataset.action==='equip'?(result.clearedOffhand?'已穿戴，副手已卸下。':'已穿戴。'):'已卸下。'):economyMessage(result);
      if(result.status==='success')onEquipment();
      showBag();refreshScene();return;
    }
    if(item?.kind==='tome'){
      feedback.textContent=learnTome(item);
      showBag();refreshScene();return;
    }
    if(item?.kind==='manual'){
      feedback.textContent=learnManual(item,lootStackKey(stack));
      showBag();
      refreshScene();
      return;
    }
    if(item?.effect==='carriage_gift'){
      const reward=loot.openCarriageGift();
      feedback.textContent=reward.status==='success'?'獲得 '+lootItems[reward.id].name+' ×'+reward.quantity+'。':
        reward.status==='weight'?'背包負重不足，謝禮袋已保留。':economyMessage(reward);
      if(reward.status==='success')openRewardBox?.();
      showBag();refreshScene();return;
    }
    if(item?.effect==='world_cache'){
      const result=loot.openWorldChest(lootStackKey(stack));
      feedback.textContent=result.status==='success'?'獲得 '+result.coins+' 潮紋幣及 '+result.shards+' 神話覺醒碎片。':
        result.status==='weight'?'背包負重不足，寶箱已保留。':economyMessage(result);
      if(result.status==='success')openRewardBox?.();
      showBag();refreshScene();return;
    }
    if(item?.effect==='epic_cache'){
      const result=loot.openEpicCache(roleAt());
      feedback.textContent=result.status==='success'?'已取得 '+gearLabel(result.gear)+'。':
        result.status==='weight'?'背包負重不足。':economyMessage(result);
      if(result.status==='success')openRewardBox?.();
      showBag();refreshScene();return;
    }
    if(item?.effect==='respec'){dialog.close();openReset();return;}
    if(item?.effect==='sailor_cache'){
      const result=loot.openSailorCache();
      feedback.textContent=result.status==='success'?'已取得 '+lootItems[result.id].name+' ×'+result.quantity+'。':economyMessage(result);
      if(result.status==='success')openRewardBox?.();
      showBag();refreshScene();return;
    }
    if (item?.travel) {
      feedback.textContent = useTravelScroll(selected, item);
      if (!feedback.textContent) dialog.close();
      return;
    }
    if(item?.effect==='swiftness'||item?.effect==='adventure'){
      feedback.textContent=useAdventureSupply?.(selected,item)??'目前無法使用。';
      showBag();refreshScene();
      return;
    }
    const family=potionFamily(item),time=performance.now();
    const consumed=family?useCombatPotion(family,time,selected):loot.consume(selected,supply=>combatAt()?.useSupply(supply,time)??false);
    if(!consumed) {
      feedback.textContent = '目前無法使用。請確認生命或技能冷卻狀態。';
      return;
    }
    feedback.textContent = '';
    showBag();
    refreshScene();
  });
  auto.addEventListener('change',()=>{loot.setAutomatic(auto.checked);refreshScene();});
  filters.addEventListener('change',event=>{
    const input=event.target;
    if(input.dataset.filter)loot.setFilters({[input.dataset.filter]:input.type==='checkbox'?input.checked:input.value});
    refreshScene();
  });
  level.addEventListener('input', showRates);
  world.addEventListener('change', showRates);

  function collect(region, hero, id = null, automatic = false) {
    if(combatAt()?.player.hp===0)return false;
    const items = loot.collect(region, hero, id, automatic);
    if (!items.length) return false;
    toast('拾取 ' + readout(items));
    onPickup(items);
    refreshScene();
    return true;
  }

  function tick(time, region, hero) {
    const combat = combatAt();
    if (region !== previousMap) {
      previousMap=region;nextPickup=0;
      notice.hidden=true;
    }
    if(time>=nextPickup||seenRevision!==loot.revision){
      nextPickup=time+120;
      if(combat?.player.hp&&loot.automatic)collect(region,hero,null,true);
      manual.hidden=!combat?.player.hp||!loot.canPick(region,hero);
      const load=loot.load.state;
      if(weightWarning.dataset.weight!==load){
        weightWarning.dataset.weight=load;weightWarning.hidden=load==='normal';
        weightWarning.textContent=load==='overloaded'?'超重 ≥83% · 移速 −30% · 停止自然回復，無法攻擊或施法':
          load==='heavy'?'負重 ≥50% · 移速 −8% · 停止自然回血回魔':'';
      }
    }
    if (time >= toastUntil) notice.hidden = true;
    if (seenRevision === loot.revision) return;
    seenRevision = loot.revision;
    wallet.textContent = loot.wallet.toLocaleString('zh-TW');
    if (dialog.open && !bag.hidden) showBag();
    else if (dialog.open && !bookmarks.hidden) memory.refresh();
    else if(dialog.open&&!craft.hidden)showCraft();
  }

  return { dialog, collect, tick, manual };
}

