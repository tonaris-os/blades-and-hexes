import { mountStorageExpansion } from './map-storage-ui.js';
import { currencyId,lootItems,lootOrigins,rarityInfo,lootDropCue,lootStackLimit,lootStackSlots } from './map-loot-catalog.js';
import { LootTableRegistry, lootQuantities, lootRankNames, lootRarities, lootStackKey } from './map-loot.js';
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
import { mountBookmarkPane } from './map-bookmark-ui.js';

const byId = id => document.getElementById(id);
const kindLabels = { currency: '貨幣', consumable: '消耗品', material: '素材', manual:'技能書',tome:'通用典籍',tomePage:'典籍殘頁',collection:'收藏信物', equipment:'裝備' };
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
  loot, combatAt, profileAt, roleAt, openReset, openHandover, useTravelScroll, useAdventureSupply, learnManual, learnTome, openRewardBox, getBookmarkPoint, bookmarkMapName, walkToBookmark, beforeOpen, refreshScene, onEquipment=()=>{},openCollection=()=>{},timeAt=()=>performance.now(),useCombatPotion=()=>false,onPickup=()=>{},
}) {
  const dialog = byId('loot-dialog'), bag = byId('loot-bag'), rates = byId('loot-rates');
  const catalog=byId('loot-catalog'),bookmarks=byId('loot-bookmarks');
  for(const selector of ['#loot-pickup','#loot-auto-collect','#loot-craft','[data-loot-pane=craft]'])document.querySelector(selector)?.remove();
  const memory = mountBookmarkPane({ loot, getPoint: getBookmarkPoint, mapName: bookmarkMapName,
    walkTo: entry=>{dialog.close();walkToBookmark(entry);}, refreshScene });
  const grid = byId('loot-inventory-grid'), detail = byId('loot-detail');
  const feedback = byId('loot-bag-feedback');
  const wallet=byId('loot-wallet'),walletDialog=byId('loot-wallet-dialog'),notice=byId('loot-notice');
  const fullWarning=byId('loot-full-warning'),migration=byId('loot-migration-note'),pickupFeed=byId('loot-pickup-feed');
  const expansion=mountStorageExpansion(byId('bag-expansion'),loot,'bag',()=>{showBag();refreshScene();});
  const filters=byId('loot-filters'), minGrade=filters.querySelector('[data-filter=minRarity]');
  const weightWarning=byId('hero-weight-warning');
  for(const id of ['common','uncommon','rare'])minGrade.add(new Option(rarityInfo[id].name+'以上',id));
  const level = byId('loot-rate-level'), world = byId('loot-rate-world');
  let selected='',seenRevision=-1,toastUntil=0,previousMap='',nextPickup=0,fullUntil=0,nextFullWarning=0;

  function toast(text) {
    notice.textContent = text;
    notice.hidden = false;
    toastUntil = timeAt() + 3000;
  }

  function showPickup(items,time){
    const found=new Map();
    for(const item of items){
      const rare=lootRarities.indexOf(item.rarity)>=lootRarities.indexOf('rare')||Boolean(lootDropCue(item));
      const name=gearLabel(item,roleAt())??lootItems[item.id].name;
      const entry=found.get(name)??{quantity:0,rare:false,coin:item.id===currencyId};
      entry.quantity+=item.quantity;entry.rare||=rare;found.set(name,entry);
    }
    const rows=[...found].sort(([,a],[,b])=>Number(b.rare)-Number(a.rare)||Number(b.coin)-Number(a.coin));
    const limit=4;
    if(rows.length>limit)rows.splice(limit-1,rows.length,['其他戰利品',{quantity:rows.slice(limit-1).reduce((n,[,row])=>n+row.quantity,0)}]);
    while(pickupFeed.childElementCount+rows.length>limit)pickupFeed.firstElementChild.remove();
    for(const [name,{quantity,rare}] of rows){
      const line=document.createElement('p');
      line.textContent='+ '+name+' ×'+quantity.toLocaleString('zh-TW');
      line.title=line.textContent;
      line.dataset.expires=String(time+2800);
      line.toggleAttribute('data-rare',Boolean(rare));
      pickupFeed.append(line);
    }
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
      title.textContent = lootRankNames[tier];
      card.dataset.rank = tier;
      numbers.className = 'loot-rate-numbers';
      numbers.textContent = '潮紋幣 '+percent(table.coin)+'（' + range(bounds.coins) + '）' +
        '　素材 ' + percent(table.material) + '（' + range(bounds.material) + '）' +
        '　消耗品 ' + percent(table.supplies) + '（' + range(bounds.consumable) + '）' +
        '　共用書籍／典籍 '+percent(table.tome)+'　職業書 '+percent(table.books);
      rarity.textContent = lootRarities.map((key, i) =>
        rarityInfo[key].name+' '+percent(table.quality[i]/10000)).join('　');
      gearRates.textContent='裝備 '+percent(table.gear)+' · 普通武防卷 '+percent(table.scroll)+' · 祝福武防卷 '+
        percent(table.blessed)+' · 防爆符 '+percent(table.protection)+' · 覺醒碎片 '+percent(table.mythic)+
        (table.gear?'。裝備命中後的品質機率如下。':'。');
      card.open = firstRender ? tier === 'normal' : openRanks.has(tier);
      card.append(title,numbers,gearRates);
      if(table.gear)card.append(rarity);
      return card;
    });
    container.replaceChildren(...fragments);
  }

  let compareSlot=null, selectedPile=0;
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
    const slotLimit=lootStackLimit(stack.id);
    selectedPile=Math.min(selectedPile,lootStackSlots(stack)-1);
    const slotQuantity=selectedPile?stack.quantity-slotLimit*selectedPile:stack.quantity;
    title.textContent=(gearLabel(stack,roleAt())??item.name)+'　'+rarity.name+'　×'+Math.min(slotLimit,slotQuantity);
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
      detail.append(requirements,equipmentComparison(stack,worn[selectedCompare],selectedCompare,'背包選擇',role),...equipmentNotes(stack,worn));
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
    action.textContent = item.kind==='collection'?'開啟收藏冊':item.kind==='tome'?'收錄':item.kind==='manual'?'使用技能書':item.effect==='respec'?'前往洗點':'使用';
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
    expansion.render();
    if(migration){
      migration.hidden=!loot.migrationWarehouse.length;
      migration.textContent='舊版背包有 '+loot.migrationWarehouse.length+' 格道具已安全移至沈萬三・金庫的遷移暫存。';
    }
    const salvage=filters.querySelector('[data-filter=salvage]');
    if(salvage)salvage.closest('label').hidden=false;
    const prefs=loot.filters;
    for(const control of filters.querySelectorAll('[data-filter]')){
      const value=prefs[control.dataset.filter];
      if(control.type==='checkbox')control.checked=value;else control.value=value;
    }
    const role=roleAt(),worn=loot.gear(role);
    byId('loot-equipped').replaceChildren(...Object.entries(equipmentSlots).map(([slot,name])=>{
      const item=worn[slot], slotNode=document.createElement(item?'button':'span');
      slotNode.textContent=name+' · '+(item?gearLabel(item,role):slot==='offhand'&&handLocked(worn)?'雙手鎖定':'空');
      if(item){slotNode.type='button';slotNode.onclick=()=>{selected=item.uid;compareSlot=slot;showBag();};}
      return slotNode;
    }));
    const category={equipment:0,tome:1,manual:2,collection:3,consumable:4,material:5,tomePage:6};
    const ordered = [...loot.bag].sort((a, b) => category[lootItems[a.id].kind] - category[lootItems[b.id].kind] ||
      lootRarities.indexOf(b.rarity) - lootRarities.indexOf(a.rarity) || a.id.localeCompare(b.id));
    const stacks=ordered.flatMap(stack=>Array.from({length:lootStackSlots(stack)},(_,pile)=>({stack,pile})));
    const cards = stacks.map(({stack,pile}) => {
      const item = lootItems[stack.id], key = lootStackKey(stack);
      const card = document.createElement('button'), labels = document.createElement('span');
      const name = document.createElement('strong'), subtype = document.createElement('small');
      card.type = 'button';
      card.className = 'loot-card';
      card.dataset.item = key;
      card.dataset.pile=String(pile);
      card.setAttribute('aria-pressed', String(selected===key&&selectedPile===pile));
      card.style.setProperty('--loot-rarity', scrollTint(stack.id)??rarityInfo[stack.rarity].color);
      name.textContent=gearLabel(stack,role)??item.name;
      const slotLimit=lootStackLimit(stack.id);
      const quantity=Math.min(slotLimit,pile?stack.quantity-pile*slotLimit:stack.quantity);
      const collectionBadge=item.kind==='collection'?(loot.collection.ids.includes(item.id)?' · 已登錄':' · [可登錄收藏]'):'';
      subtype.textContent = rarityInfo[stack.rarity].name + ' · ' + kindLabels[item.kind] + ' ×' + quantity+collectionBadge;
      labels.append(name, subtype);
      card.append(lootIcon(item.id,stack), labels);
      if(!stack.uid)return card;
      const shell=document.createElement('div'),favorite=document.createElement('button');
      shell.className='loot-lock-card';
      favorite.type='button';favorite.dataset.favorite=stack.uid;
      favorite.setAttribute('aria-label',(stack.favoriteLocked?'解除鎖定 ':'鎖定 ')+gearLabel(stack,role));
      favorite.setAttribute('aria-pressed',String(Boolean(stack.favoriteLocked)));
      favorite.title=stack.favoriteLocked?'已上鎖':'保護裝備';favorite.textContent=stack.favoriteLocked?'🔒':'🔓';
      shell.append(card,favorite);return shell;
    });
    if (!cards.length) {
      const empty = document.createElement('p');
      empty.className = 'loot-empty';
      empty.textContent = '背包是空的。打倒怪物後，附近的戰利品會自動拾取。';
      cards.push(empty);
    }
    grid.replaceChildren(...cards);
    showItem();
  }

  const showCatalog = mountCatalog();
  function changePane(key) {
    bag.hidden = key !== 'bag';
    rates.hidden = key !== 'rates';
    catalog.hidden = key !== 'catalog';
    bookmarks.hidden = key !== 'bookmarks';
    for (const tab of dialog.querySelectorAll('button[data-loot-pane]'))
      tab.setAttribute('aria-pressed', String(tab.dataset.lootPane === key));
    if (key === 'rates') showRates();
    else if (key === 'catalog') showCatalog();
    else if (key === 'bookmarks') memory.show();
    else showBag();
  }

  function open(pane) {
    beforeOpen();
    feedback.textContent = '';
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
    selectedPile=Number(button.dataset.pile)||0;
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
    if(item?.kind==='collection'){dialog.close();openCollection(item.id);return;}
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
    if(item?.effect==='quest_powder'){
      const result=loot.openQuestPowderCache(lootStackKey(stack));
      feedback.textContent=result.status==='success'?'已取得 '+result.quantity+' 份強化粉末。':economyMessage(result);
      showBag();refreshScene();return;
    }
    if(item?.effect==='quest_ward'){
      const result=loot.combineQuestWard();
      feedback.textContent=result.status==='success'?'已合成一張防爆保護符。':result.status==='materials'?'需要 5 片防爆符碎片。':'目前無法放入防爆保護符。';
      showBag();refreshScene();return;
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
    if(['epic_cache','village_cache'].includes(item?.effect)){
      const result=item.effect==='village_cache'?loot.openVillageCache(roleAt(),item.id):loot.openEpicCache(roleAt());
      feedback.textContent=result.status==='success'?'已取得 '+gearLabel(result.gear,roleAt())+'。':
        result.status==='weight'?'背包負重不足。':economyMessage(result);
      if(result.status==='success')openRewardBox?.();
      showBag();refreshScene();return;
    }
    if(item?.effect==='handover_choice'){dialog.close();openHandover?.();return;}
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
    const family=potionFamily(item),time=timeAt();
    const consumed=family?useCombatPotion(family,time,selected):loot.consume(selected,supply=>combatAt()?.useSupply(supply,time)??false);
    if(!consumed) {
      feedback.textContent = '目前無法使用。請確認生命或技能冷卻狀態。';
      return;
    }
    feedback.textContent = '';
    showBag();
    refreshScene();
  });
  filters.addEventListener('change',event=>{
    const input=event.target;
    if(input.dataset.filter)loot.setFilters({[input.dataset.filter]:input.type==='checkbox'?input.checked:input.value});
    refreshScene();
  });
  level.addEventListener('input', showRates);
  world.addEventListener('change', showRates);

  function tick(time,region,hero,alive) {
    if (region !== previousMap) {
      const first=!previousMap;
      previousMap=region;nextPickup=fullUntil=nextFullWarning=0;
      notice.hidden=true;pickupFeed.replaceChildren();
      if(first&&loot.migrationWarehouse.length)toast('舊版背包多出的道具已移至沈萬三・金庫的遷移暫存。');
    }
    if(time>=nextPickup||seenRevision!==loot.revision){
      nextPickup=time+120;
      if(alive){
        const {items,flights,full}=loot.collect(region,hero);
        if(items.length){showPickup(items,time);onPickup(items,flights);refreshScene();}
        if(full&&time>=nextFullWarning){
          fullUntil=time+3000;nextFullWarning=time+6500;
          if(fullWarning)fullWarning.textContent='背包空間已滿！請用回城卷軸存倉或分解裝備';
        }
      }
      const load=loot.load.state;
      if(weightWarning.dataset.weight!==load){
        weightWarning.dataset.weight=load;weightWarning.hidden=load==='normal';
        weightWarning.textContent=load==='overloaded'?'超重 ≥83% · 移速 −30% · 停止自然回復，無法攻擊或施法':
          load==='heavy'?'負重 ≥50% · 移速 −8% · 停止自然回血回魔':'';
      }
    }
    if(fullWarning)fullWarning.hidden=time>=fullUntil;
    while(pickupFeed.firstElementChild&&time>=Number(pickupFeed.firstElementChild.dataset.expires))pickupFeed.firstElementChild.remove();
    if (time >= toastUntil) notice.hidden = true;
    if (seenRevision === loot.revision) return;
    seenRevision = loot.revision;
    wallet.textContent = loot.wallet.toLocaleString('zh-TW');
    if (dialog.open && !bag.hidden) showBag();
    else if (dialog.open && !bookmarks.hidden) memory.refresh();
  }

  return {dialog,tick,inspect(uid){selected=uid;selectedPile=0;compareSlot=null;open('bag');}};
}

