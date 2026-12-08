import { lootIcon } from './map-loot-art.js';
import { gearLabel } from './map-equipment-rules.js';
import { canBulkDepositMaterial,isWarehouseMaterial,lootItems,rarityInfo,warehouseBookOrScroll } from './map-loot-catalog.js';
import { lootStackKey } from './map-loot.js';
import { mountStorageExpansion } from './map-storage-ui.js';

const pageSize = 20;
const number = value => value.toLocaleString('zh-TW');
const modes={deposit:'存入',withdraw:'領取',legacy:'領取舊庫',migration:'領取暫存'};

export function mountWarehouse({ loot, refreshScene }) {
  const byId = id => document.getElementById('warehouse-' + id);
  const pane = document.getElementById('npc-warehouse');
  const title = byId('title'), wallet = byId('wallet'), slots = byId('slots'), fee = byId('fee');
  const search = byId('search'), shelf = byId('shelf'), pages = byId('pages');
  const previous = byId('previous'), next = byId('next'), pageNumber = byId('page');
  const selectedItem = byId('selected'), order = byId('order'), input = byId('quantity');
  const all = byId('all'), submit = byId('submit'), status = byId('status');
  const tabs = [...pane.querySelectorAll('[data-warehouse-mode]')];
  const categories=[...pane.querySelectorAll('[data-warehouse-category]')];
  const bulk=document.createElement('div');bulk.className='warehouse-bulk';
  const depositMaterials=document.createElement('button');
  depositMaterials.id='warehouse-deposit-materials';depositMaterials.type='button';
  depositMaterials.textContent='一鍵存入素材';
  depositMaterials.title='將背包素材存入倉庫，遠征通行證留在背包。';
  const bulkStatus=document.createElement('span');bulkStatus.setAttribute('role','status');
  bulk.append(depositMaterials,bulkStatus);
  search.parentElement.after(bulk);
  const expansion=mountStorageExpansion(byId('expansion'),loot,'warehouse',()=>{refresh();refreshScene();});
  let mode='deposit',category='all',selected='',items=[],page=0;

  const source = () => mode==='deposit'?loot.bag:mode==='legacy'?loot.legacyWarehouse:mode==='migration'?loot.migrationWarehouse:loot.warehouse;
  const selectedStack = () => items.find(item => lootStackKey(item) === selected);
  const price = () => mode==='withdraw'?loot.warehouseFee:0;

  function updateOrder() {
    const stack = selectedStack();
    order.hidden = !stack;
    if (!stack) return;
    selectedItem.textContent = lootItems[stack.id].name + ' ×' + number(stack.quantity);
    input.max = String(stack.quantity);
    const count = input.valueAsNumber;
    submit.textContent = modes[mode];
    submit.disabled = !Number.isSafeInteger(count) || count < 1 || count > stack.quantity;
    submit.title = loot.wallet < price() ? '潮紋幣不足' : '';
  }

  function refresh() {
    if (pane.hidden) return;
    wallet.textContent = number(loot.wallet);
    slots.textContent=number(loot.warehouse.length)+' / '+number(loot.warehouseSize)+' 格';
    depositMaterials.disabled=!loot.bag.some(stack=>canBulkDepositMaterial(stack.id));
    expansion.render();
    fee.textContent=mode==='deposit'?'存入免費':price()?'領取這一組需 '+number(price())+' 枚':'領取免費';
    fee.classList.toggle('warehouse-fee-short', loot.wallet < price());
    for(const tab of tabs){
      if(tab.dataset.warehouseMode==='legacy')tab.hidden=mode!=='legacy'&&!loot.legacyWarehouse.length;
      if(tab.dataset.warehouseMode==='migration')tab.hidden=mode!=='migration'&&!loot.migrationWarehouse.length;
      tab.setAttribute('aria-pressed',String(tab.dataset.warehouseMode===mode));
    }
    const term = search.value.trim().toLocaleLowerCase('zh-TW');
    for(const tab of categories)tab.setAttribute('aria-pressed',String(tab.dataset.warehouseCategory===category));
    items=source().filter(stack=>{
      const item=lootItems[stack.id];
      const match=category==='all'||(category==='book'?warehouseBookOrScroll(item):
        category==='material'?isWarehouseMaterial(item):category===item.kind);
      return match&&(!term||(gearLabel(stack)??item.name).toLocaleLowerCase('zh-TW').includes(term));
    });
    const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
    page = Math.min(page, pageCount - 1);
    const visible = items.slice(page * pageSize, (page + 1) * pageSize);
    if (!visible.some(item => lootStackKey(item) === selected)) {
      selected = visible.length ? lootStackKey(visible[0]) : '';
      input.value = '1';
    }

    shelf.setAttribute('aria-label', mode === 'deposit' ? '背包道具' : '倉庫道具');
    const buttons = visible.map(stack => {
      const item = lootItems[stack.id], rarity = rarityInfo[stack.rarity];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'shop-card';
      button.dataset.warehouseItem = lootStackKey(stack);
      button.style.setProperty('--shop-rarity', rarity.color);
      button.setAttribute('aria-pressed', String(button.dataset.warehouseItem === selected));
      const details = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent=gearLabel(stack)??item.name;
      const meta = document.createElement('small');
      meta.textContent = rarity.name + ' · Lv.' + stack.level + ' · ×' + number(stack.quantity);
      details.append(name, meta);
      button.append(lootIcon(item.id,stack),details);
      return button;
    });
    if (!buttons.length) {
      const empty = document.createElement('p');
      empty.className = 'shop-empty';
      empty.textContent = term ? '找不到符合的道具。' : mode === 'deposit' ? '背包裡沒有可寄放的道具。' : '倉庫目前沒有道具。';
      buttons.push(empty);
    }
    shelf.replaceChildren(...buttons);
    pages.hidden = pageCount < 2;
    previous.disabled = page === 0;
    next.disabled = page + 1 === pageCount;
    pageNumber.textContent = (page + 1) + ' / ' + pageCount;
    updateOrder();
  }

  for (const tab of tabs) tab.addEventListener('click', () => {
    if (tab.dataset.warehouseMode === mode) return;
    mode = tab.dataset.warehouseMode;
    search.value = '';
    status.textContent = '';
    page = 0;
    selected = '';
    refresh();
    shelf.scrollTop = 0;
  });
  for(const tab of categories)tab.addEventListener('click',()=>{
    category=tab.dataset.warehouseCategory;page=0;selected='';
    refresh();shelf.scrollTop=0;
  });
  search.addEventListener('input', () => {
    page = 0;
    refresh();
    shelf.scrollTop = 0;
  });
  previous.addEventListener('click', () => { page--; refresh(); shelf.scrollTop = 0; });
  next.addEventListener('click', () => { page++; refresh(); shelf.scrollTop = 0; });
  shelf.addEventListener('click', event => {
    const card = event.target.closest('[data-warehouse-item]');
    if (!card || card.dataset.warehouseItem === selected) return;
    shelf.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    selected = card.dataset.warehouseItem;
    card.setAttribute('aria-pressed', 'true');
    input.value = '1';
    status.textContent = '';
    updateOrder();
  });
  input.addEventListener('input', updateOrder);
  all.addEventListener('click', () => {
    const stack = selectedStack();
    if (!stack) return;
    input.value = String(stack.quantity);
    updateOrder();
  });
  depositMaterials.addEventListener('click',()=>{
    const result=loot.depositMaterials();
    const messages={empty:'背包沒有可批次存入的素材。',full:'倉庫空間不足，素材仍在背包。',storage:'存檔失敗，請重新開啟倉庫後再試。'};
    bulkStatus.textContent=result.status==='success'?
      '已存入 '+number(result.groups)+' 組，共 '+number(result.moved)+' 件素材。'+
        (result.remaining?'另有 '+number(result.remaining)+' 組因倉庫空間不足留在背包。':''):
      messages[result.status];
    refresh();
    refreshScene();
  });
  submit.addEventListener('click', () => {
    const stack = selectedStack();
    if (!stack) return;
    const quantity = input.valueAsNumber;
    const result = loot.transferWarehouse(mode, selected, quantity);
    const messages = {
      invalid: '請輸入正確的數量。', quantity: '道具數量已變更，請重新選擇。',
      full: '倉庫已滿。可以存入現有同組道具，或先領出一組。',
      weight: '背包負重不足。', equipped: '請先卸下裝備。', capacity: '背包格數或這組道具數量已達上限。', funds: '潮紋幣不足，需要 ' + number(price()) + ' 枚。',
      storage:'存檔失敗，這筆操作未完成。',duplicate:'目的地已有同一件裝備。',
    };
    status.textContent = result.status === 'success' ?
      '已' + modes[mode] + ' ' + lootItems[stack.id].name + ' ×' + number(quantity) +
        (result.fee ? '，扣除 ' + number(result.fee) + ' 枚潮紋幣。' : '。') :
      messages[result.status];
    input.value = '1';
    refresh();
    refreshScene();
  });

  return {
    show(region) {
      mode=loot.migrationWarehouse.length&&tabs.some(tab=>tab.dataset.warehouseMode==='migration')?'migration':'deposit';
      category='all';
      selected = '';
      page = 0;
      search.value = '';
      status.textContent = '';
      bulkStatus.textContent='';
      title.textContent=loot.accountWarehouse?'帳號共用倉庫':region.name+'・角色倉庫';
      pane.hidden = false;
      refresh();
      shelf.scrollTop = 0;
    },
    hide() { pane.hidden = true; },
    refresh,
  };
}

