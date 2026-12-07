import { lootIcon } from './map-loot-art.js';
import { rarityInfo } from './map-loot-catalog.js';
import { lootStackKey } from './map-loot.js';
import { shopMaxQuantity, shopName, shopOffers } from './map-shop.js';
import { shopBuyback } from './map-shop-buyback.js';

const number = new Intl.NumberFormat('zh-TW');
const fmt = n => number.format(n);

export function mountShop({ loot, refreshScene,roleAt }) {
  const root = document.getElementById('npc-shop');
  const [title, wallet, shelf, description, comparison, quantity, sellAll, order, amountLabel, total, submit, status] =
    ['title', 'wallet', 'shelf', 'description', 'comparison', 'quantity', 'all', 'order', 'total-label', 'total', 'buy', 'status']
      .map(name => document.getElementById('npc-shop-' + name));
  const tabs = [...root.querySelectorAll('[data-trade-mode]')];
  let offers = [], selected = null, shop = null, mode = 'buy', listedRevision = -1;

  function updateQuote() {
    wallet.textContent = fmt(loot.wallet);
    if (!selected) return '';
    const count = quantity.valueAsNumber;
    const valid = quantity.validity.valid && Number.isInteger(count);
    const price = selected.unitPrice * count;
    total.textContent = valid ? fmt(price) : '—';
    submit.disabled = !valid || (mode === 'buy' && price > loot.wallet);
    if (!valid) return '請輸入 1 到 ' + quantity.max + ' 件。';
    return mode === 'buy' && price > loot.wallet ? '潮紋幣不足。' : '';
  }

  function selectOffer(offer, desiredCount = 1) {
    selected = offer ?? null;
    const isSale = mode === 'sell';
    order.hidden = !selected;
    description.hidden = !selected;
    comparison.hidden = true;
    if (!selected) {
      status.textContent = updateQuote();
      return;
    }
    quantity.max = String(isSale ? Math.min(shopMaxQuantity, offer.stack.quantity) : shopMaxQuantity);
    quantity.value = String(Math.min(Number(quantity.max), Math.max(1, desiredCount)));
    sellAll.hidden = !isSale || Number(quantity.max) < 2;
    if (isSale) sellAll.textContent = offer.stack.quantity > shopMaxQuantity ? '最多 99' : '全部';
    description.textContent = isSale ? '持有 ' + fmt(offer.stack.quantity) + ' 件 · 每件收入 ' + fmt(offer.unitPrice) + ' 枚潮紋幣' :
      offer.item.effectData?.detail ?? offer.item.description;

    if (isSale) {
      let best = { name: shop.npc.name, unitPrice: offer.unitPrice };
      for (const resident of shop.people) {
        const quote = shopBuyback(resident, shop.region, offer.stack);
        if (quote && quote.unitPrice > best.unitPrice) best = { name: resident.name, unitPrice: quote.unitPrice };
      }
      comparison.hidden = false;
      comparison.textContent = best.unitPrice === offer.unitPrice ? '這是本鎮最高收購價' :
        '本鎮最高 ' + best.name + ' · ' + fmt(best.unitPrice) + ' 枚／件';
    }

    for (const card of shelf.querySelectorAll('[data-offer]'))
      card.setAttribute('aria-pressed', String(card.dataset.offer === offer.key));
    status.textContent = updateQuote();
  }

  function drawShelf(wanted = '', desiredCount = 1) {
    const isSale = mode === 'sell';
    listedRevision = loot.revision;
    offers = isSale ? loot.bag.flatMap(stack => {
      const quote = shopBuyback(shop.npc, shop.region, stack);
      return quote ? [{ ...quote, stack, key: lootStackKey(stack) }] : [];
    }) : shopOffers(shop.npc,shop.region,roleAt?.()).map(offer => ({ ...offer, key: offer.item.id }));

    amountLabel.textContent = isSale ? '可得 ' : '合計 ';
    submit.textContent = isSale ? '售出' : '購買';
    shelf.setAttribute('aria-label', isSale ? '商人願意收購的背包道具' : '販售商品');
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.tradeMode === mode));

    const cards = offers.map(({ item, key, unitPrice, stack }) => {
      const card = document.createElement('button'), labels = document.createElement('span');
      const name = document.createElement('strong'), cost = document.createElement('small');
      const rarity = rarityInfo[stack?.rarity ?? item.rarity ?? 'common'];
      card.type = 'button';
      card.className = 'shop-card';
      card.dataset.offer = key;
      if(!isSale&&item.kind==='manual')card.dataset.guideBook='';
      card.style.setProperty('--shop-rarity', rarity.color);
      name.textContent = item.name;
      cost.textContent = rarity.name + ' · ' + fmt(unitPrice) + ' 枚／件' +
        (stack ? ' · 持有 ' + fmt(stack.quantity) : '');
      labels.append(name, cost);
      card.append(lootIcon(item.id), labels);
      return card;
    });
    if (!cards.length) {
      const empty = document.createElement('p');
      empty.className = 'shop-empty';
      empty.textContent = loot.bag.length ? '這位商人目前沒有收購你手上的道具。' :
        '背包是空的。撿起戰利品後再來交易。';
      cards.push(empty);
    }
    shelf.replaceChildren(...cards);
    const keep = offers.find(row => row.key === wanted);
    selectOffer(keep ?? offers[0], keep ? desiredCount : 1);
  }

  function refresh() {
    if (root.hidden) return;
    if (mode === 'sell' && listedRevision !== loot.revision)
      drawShelf(selected?.key, quantity.valueAsNumber || 1);
    else updateQuote();
  }

  function hide() {
    root.hidden = true;
    shop = null;
    selected = null;
    offers = [];
  }

  function show(npc, region, people) {
    const name = shopName(npc);
    if (region.kind !== 'settlement' || !name) { hide(); return; }
    shop = { npc, region, people };
    mode = 'buy';
    title.textContent = name;
    root.hidden = false;
    drawShelf();
  }

  for (const tab of tabs) tab.addEventListener('click', () => {
    if (!shop || mode === tab.dataset.tradeMode) return;
    mode = tab.dataset.tradeMode;
    drawShelf();
  });
  shelf.addEventListener('click', event => {
    const card = event.target.closest('[data-offer]');
    const offer = card && offers.find(row => row.key === card.dataset.offer);
    if (shop && offer) selectOffer(offer);
  });
  quantity.addEventListener('input', () => { status.textContent = updateQuote(); });
  sellAll.addEventListener('click', () => {
    quantity.value = quantity.max;
    status.textContent = updateQuote();
  });
  submit.addEventListener('click', () => {
    if (!shop || !selected || !quantity.validity.valid) return;
    const count = quantity.valueAsNumber, deal = selected;
    if (mode === 'sell') {
      const result = loot.sell(shop.npc, shop.region, deal.key, count);
      drawShelf(deal.key);
      status.textContent = result.status === 'success' ?
        '已售出 ' + deal.item.name + ' ×' + fmt(count) + '，收到 ' + fmt(result.proceeds) + ' 枚潮紋幣。' :
        result.status === 'quantity' ? '背包數量已變更，請確認後再售出。' : '無法完成出售。';
    } else {
      const result = loot.purchase(deal,count,{npc:shop.npc,region:shop.region,role:roleAt?.()});
      status.textContent = result === 'success' ? '已購買 ' + deal.item.name + ' ×' + fmt(count) :
        result === 'funds' ? '潮紋幣不足。' : result==='weight'?'背包負重不足。':result==='capacity'?'背包格數已滿。':'無法完成購買。';
      updateQuote();
    }
    refreshScene();
  });

  return { show, hide, refresh };
}
