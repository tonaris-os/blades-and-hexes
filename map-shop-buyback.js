import { lootItems } from './map-loot-catalog.js';
import { shopName, shopOffers } from './map-shop.js';
import { regions } from './map-world.js';

// NPC-to-player buyback quotes, from Gamepot's 2026 Lineage Classic reference:
// https://lineageclassic.gamepot.org/en/item-selling-npc?_lc=1
// Missing figures use local game defaults. These are benchmarks for analogous
// categories, so for example the Ruby series informs the Isles' mineral trade.
const markets = {
  coast: { mineral: 295, heal: 18, ward: 35, focus: 100 },
  forest: { essence: 450, heal: 18, ward: 35, focus: 100 },
  desert: { mineral: 375, essence: 450, ward: 35, focus: 100 },
  mountain: { heal: 18, ward: 35 },
  swamp: { heal: 20, ward: 38, focus: 110 },
  autumn: { mineral: 325, essence: 450, ward: 35, focus: 100 },
  jungle: { mineral: 250, essence: 450, heal: 18, ward: 35, focus: 100 },
  steppe: { mineral: 287, essence: 412, ward: 35, focus: 100 },
  marsh: { essence: 450, heal: 18, ward: 35, focus: 100 },
};
const favoredMaterials = {
  coast: ['mineral', 'carapace'], forest: ['pelt', 'fang'], frost: ['mineral', 'scale'],
  desert: ['mineral', 'carapace'], mountain: ['mineral', 'fang'], swamp: ['carapace', 'essence'],
  volcanic: ['mineral', 'scale'], ruins: ['mineral', 'essence'], autumn: ['pelt', 'essence'],
  jungle: ['fang', 'pelt'], steppe: ['pelt', 'fang'], marsh: ['carapace', 'scale'],
};
const legacyMaterials = {
  boss_seal: 'seal', wisp_shard: 'mineral', wisp_essence: 'essence', beast_fur: 'pelt',
  beast_fang: 'fang', crawler_shell: 'carapace', crawler_shard: 'carapace', sentinel_shard: 'mineral',
  sentinel_core: 'mineral', drake_scale: 'scale', drake_core: 'essence',
};
const rarityFactors = { common: 1, uncommon: 1.25, rare: 1.6, epic: 2, legendary: 2.6 };
const retailFloors = new Map();
for (const region of regions) {
  if (region.kind !== 'settlement') continue;
  for (const id of ['merchant', 'healer', 'smith']) {
    for (const { item, unitPrice } of shopOffers({ id }, region)) {
      retailFloors.set(item.id, Math.min(retailFloors.get(item.id) ?? Infinity, unitPrice));
    }
  }
}

export function shopBuyback(npc, region, stack) {
  if (region.kind !== 'settlement' || !shopName(npc) || stack.id==='mythic_shard' || stack.favoriteLocked) return null;
  const item = Object.hasOwn(lootItems, stack.id) ? lootItems[stack.id] : null;
  if (!item || (item.kind !== 'material' && item.kind !== 'consumable')) return null;

  const isMaterial = item.kind === 'material';
  const material = legacyMaterials[item.id] ?? item.id.split('-').at(-1);
  if (npc.id === 'smith' && !isMaterial) return null;
  if (npc.id === 'healer' && isMaterial && material !== 'essence') return null;

  const market = markets[region.theme] ?? {};
  let base;
  if (isMaterial) {
    base = { mineral: Math.round((market.mineral ?? 250) / 50), essence: Math.round((market.essence ?? 420) / 70),
      pelt: 2, fang: 3, carapace: 3, scale: 4, seal: 12 }[material] ?? 2;
    if (npc.id === 'smith') base += (favoredMaterials[region.theme] ?? []).includes(material) ? 2 : 1;
  } else {
    base = { heal: Math.round((market.heal ?? 18) / 10), ward: Math.round((market.ward ?? 35) / 10) - 1,
      focus: Math.round((market.focus ?? 100) / 25), regeneration: 4 }[item.effect] ?? 2;
    if (item.id === 'red_potion') base += 2;
    if (npc.id === 'healer') base++;
  }
  const factor = rarityFactors[stack.rarity] ?? 1;
  const levelBonus = Math.floor((stack.level - 1) / 12);
  const appraisal = Math.max(1, Math.round((base + levelBonus) * factor));
  const retailPrice = retailFloors.get(item.id);
  // Cap the rate by the cheapest store selling this very item in the world.
  const unitPrice = retailPrice ? Math.min(appraisal, Math.max(1, Math.floor(retailPrice * .8))) : appraisal;
  return { item, unitPrice };
}
