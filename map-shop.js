import { lootItems } from './map-loot-catalog.js';
import { variantItemId } from './map-loot-variants.js';
import { harborSkillBooks } from './map-npc-system.js';

const shopNames = { merchant: '雜貨商店', healer: '藥草商店', smith: '鐵匠材料商店' };
const merchantSources = 'https://6sword.com/zh-TW/lc/data/npcs/';

function classic(id, town, npc, prices) {
  return { edition: '2026《天堂：經典版》公開價目', town, npc, prices, source: merchantSources + id };
}

const references = {
  coast: classic(136, '說話之島', '潘朵拉', { heal: 44, strong: 242, protect: 84, focus: 242 }),
  forest: classic(21, '伍德貝克', '艾米娜', { heal: 40, strong: 220, protect: 77, focus: 220 }),
  frost: classic(990501, '象牙塔', '帕羅', { heal: 40, strong: 220, protect: 77, focus: 220 }),
  desert: classic(1, '綠洲', '亞修', { heal: 40, strong: 220, protect: 77, focus: 220 }),
  mountain: classic(2, '火田民村', '傑克森', { heal: 44, protect: 77, focus: 242 }),
  swamp: classic(573, '伊娃王國', '巴克休', { heal: 40, strong: 220, protect: 77, focus: 220 }),
  volcanic: classic(262, '乙那高地', '蓓莉', { heal: 40, strong: 220, protect: 77, focus: 220 }),
  ruins: {
    edition: '2015《天堂》6.2C 商店實拍', town: '亞丁', npc: '羅傑',
    prices: { heal: 44, strong: 121, protect: 89 },
    source: 'https://play.youbefun.com/discuss/detail/711.html',
  },
  autumn: classic(15, '銀騎士村', '梅林', { heal: 44, strong: 242, protect: 84, focus: 242 }),
  jungle: classic(125, '古魯丁', '露西', { heal: 40, strong: 220, protect: 77, focus: 220 }),
  steppe: classic(52, '奇岩', '蘭道', { heal: 40, strong: 220, protect: 77, focus: 220 }),
  marsh: classic(283, '海音', '比特', { heal: 40, strong: 220, protect: 77, focus: 220 }),
};

const scrollDefault = classic(136, '說話之島', '潘朵拉', { return: 132, blink: 77 });
const oldScrollShop = (page, town, npc, prices) => ({
  edition: '《天堂》PC 舊版官方價目', town, npc, prices, source: 'https://tw.beanfun.com/lineage/' + page + '.aspx',
});
const scrollReferences = {
  autumn: oldScrollShop('area_04_17', '銀騎士村', '村莊道具屋', { return: 110, blink: 77 }),
  jungle: oldScrollShop('area_04_14', '古魯丁', '村莊道具屋', { return: 120, blink: 70 }),
  marsh: oldScrollShop('area_01_1', '海音', '海音村道具店', { return: 156, blink: 91 }),
};

const sourceItems = { return: '返回卷軸', blink: '瞬間移動卷軸', heal: '基礎治癒藥水', strong: '強力治癒藥水',
  protect: '解毒藥水', focus: '自我加速藥水' };
const localMaterials = {
  coast: ['carapace', 'mineral', 'scale', 'essence'],
  forest: ['pelt', 'fang', 'essence', 'mineral'],
  frost: ['mineral', 'scale', 'pelt', 'essence'],
  desert: ['mineral', 'carapace', 'fang', 'scale'],
  mountain: ['mineral', 'fang', 'essence', 'pelt'],
  swamp: ['carapace', 'essence', 'scale', 'fang'],
  volcanic: ['mineral', 'scale', 'essence', 'carapace'],
  ruins: ['mineral', 'essence', 'carapace', 'scale'],
  autumn: ['pelt', 'essence', 'mineral', 'fang'],
  jungle: ['fang', 'pelt', 'scale', 'essence'],
  steppe: ['pelt', 'fang', 'mineral', 'scale'],
  marsh: ['carapace', 'scale', 'mineral', 'essence'],
};

export function shopName(npc) {
  if(npc.harbor)return npc.id==='merchant'?'補給商店':'';
  return Object.hasOwn(shopNames, npc.id) ? shopNames[npc.id] : '';
}

export function shopOffers(npc, region, role) {
  if (region.kind !== 'settlement' || !shopName(npc)) return [];
  const district = region.district ?? 1;
  const level = 2 + (district - 1) * 4;
  const reference = references[region.theme] ?? references.coast;
  const materials = localMaterials[region.theme] ?? localMaterials.coast;
  const itemAt = (key, rarity) => lootItems[rarity ? variantItemId(district, level, rarity, key) : key];
  const local = (key, price, rarity) => ({
    item: itemAt(key, rarity), unitPrice: price + (rarity ? district - 1 : 0),
  });
  const fromReference = (key, referenceKey, rarity, benchmark = reference) => {
    const price = benchmark.prices[referenceKey];
    // The benchmark uses aden; normalize to the per-kill economy of the islands.
    return price ? {
      item: itemAt(key, rarity), unitPrice: Math.ceil(price / 10),
      reference: { edition: benchmark.edition, town: benchmark.town, npc: benchmark.npc,
        source: benchmark.source, item: sourceItems[referenceKey], unitPrice: price },
    } : null;
  };

  const [first, second, third, fourth] = materials;
  if (npc.id === 'smith') return [
    local(first, 6, 'common'), local(second, 8, 'common'),
    local(third, 11, 'uncommon'), local(fourth, 13, 'uncommon'),
  ];
  if (npc.id === 'merchant') {
    const scrollShop = scrollReferences[region.theme] ?? scrollDefault;
    if(region.id==='core-harbor')return [
      local('red_potion',15),local('mid_red_potion',34),local('blue_potion',15),local('mid_blue_potion',34),
      local('antidote',12),local('return_scroll',14),local('blink_scroll',8),local('bookmark_scroll',30),
      local('taoist_paper',9),local('archer_arrows',9),local('hexer_incense',9),
      local('swift_draught',28),local('brave_draught',65),local('ranger_biscuit',65),
      local('grand_heal_scroll',54),local('sanctuary_scroll',90),
      ...harborSkillBooks(role),
    ];
    return [
      fromReference('herb_bundle', 'heal'), fromReference('red_potion', 'strong'),
      fromReference('return_scroll', 'return', undefined, scrollShop),
      fromReference('blink_scroll', 'blink', undefined, scrollShop),
      local('bookmark_scroll', 30),
      local('taoist_paper',9),local('archer_arrows',9),local('hexer_incense',9),
      local('ward_scroll', 8), local(first, 7, 'common'), local(second, 8, 'common'), local(third, 9, 'uncommon'),
    ].filter(Boolean);
  }
  return [
    fromReference('tonic', 'heal', 'common'), fromReference('red_potion', 'strong'),
    fromReference('antidote', 'protect'), fromReference('blue_potion', 'focus'),
    local('elixir', 8, 'common'), local('balm', 10, 'uncommon'), local('seal', 11, 'uncommon'),
  ].filter(Boolean);
}

export const shopMaxQuantity = 99;
