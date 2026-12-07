const origins = [
  ['星瀾海岸', '星瀾', '鹽晶', '浪脊', '潮紋', '貝母', '潮鹽', '露蜃'],
  ['青嵐林地', '青嵐', '森鐵', '棘衛', '橡葉', '樹脂', '螢蜜', '葉靈'],
  ['霜嶺雪原', '霜嶺', '凜銀', '雪鑄', '霜牙', '冰芯', '雪露', '寒枝'],
  ['金嶼沙海', '金嶼', '流金', '砂行', '日輪', '星砂', '石蓮', '辰光'],
  ['雲隙山川', '雲隙', '嶽鋼', '石雲', '山印', '岩髓', '雲茸', '岩息'],
  ['暮水沼澤', '暮水', '苔銅', '泥鱗', '幽潭', '沼珀', '蘆漿', '潮苔'],
  ['赤燼火山', '赤燼', '熔鋼', '火蜥', '焰紋', '燼石', '赤蕈', '爐灰'],
  ['斷碑荒墟', '斷碑', '古鐵', '舊軍', '銘文', '碑粉', '刻芽', '遺文'],
  ['朱葉群山', '朱葉', '楓紅', '棗皮', '夕羽', '楓珀', '木露', '秋楔'],
  ['翠雨密林', '翠雨', '雨銅', '藤縛', '翠翎', '碧核', '翠果', '雷木'],
  ['長風草原', '長風', '風鋼', '綸革', '牧雲', '風礦', '風穗', '鷹翮'],
  ['琉影水鄉', '琉影', '水紋', '蓮紋', '渡月', '河珠', '蓮露', '鏡浪'],
];

export const lootOrigins = origins.map(([name]) => name);

const grading = {
  common: '素製', uncommon: '精工', rare: '銘刻', epic: '秘鑄', legendary: '傳承',
};
const grades = Object.keys(grading);
const forms = [
  { key: 'mineral', label: '礦晶', source: 5, kind: 'material', icon: 9, detail: '具有天然切面的晶礦。' },
  { key: 'essence', label: '精華', source: 7, kind: 'material', icon: 21, detail: '從當地元素萃取而成的結晶。' },
  { key: 'pelt', label: '絨皮', source: 3, kind: 'material', icon: 10, detail: '纖維厚密，依野獸棲地呈現不同色澤。' },
  { key: 'fang', label: '尖牙', source: 4, kind: 'material', icon: 17, detail: '沿著生長紋可辨認出棲地。' },
  { key: 'carapace', label: '甲片', source: 2, kind: 'material', icon: 18, detail: '野生爬獸與潮獸脫落的硬殼。' },
  { key: 'scale', label: '鱗屑', source: 4, kind: 'material', icon: 20, detail: '保有當地元素色澤的鱗狀薄片。' },
  { key: 'tonic', label: '回生露', source: 6, kind: 'consumable', icon: 5, effect: 'heal' },
  { key: 'seal', label: '守護符', source: 7, kind: 'consumable', icon: 8, effect: 'ward' },
  { key: 'elixir', label: '凝神劑', source: 6, kind: 'consumable', icon: 6, effect: 'focus' },
  { key: 'balm', label: '回春膏', source: 5, kind: 'consumable', icon: 7, effect: 'regeneration' },
];
const preferences = {
  beast: ['pelt', 'fang', 'tonic', 'balm'],
  crawler: ['carapace', 'fang', 'seal', 'balm'],
  sentinel: ['mineral', 'essence', 'seal', 'elixir'],
  drake: ['scale', 'essence', 'tonic', 'seal'],
  wisp: ['essence', 'mineral', 'elixir', 'balm'],
};
const variants = { material: forms.filter(form => form.kind === 'material'),
  consumable: forms.filter(form => form.kind === 'consumable') };

export function variantItemId(origin, level, grade, key) {
  return 'isles-' + origin + '-' + level + '-' + grade + '-' + key;
}

export function generateLootItems() {
  const entries = [];
  for (const [index, origin] of origins.entries()) {
    const [place, mark] = origin;
    for (let level = 1; level <= 60; level++) {
      for (const [gradeIndex, rarity] of grades.entries()) {
        for (const form of forms) {
          const { key, label, source, kind, icon, effect } = form;
          // Reserve 17 starter entries for the original currency, supplies and materials.
          if (level === 1 && rarity === 'common' && (key === 'mineral' || (index < 5 && key === 'essence'))) continue;
          const id = variantItemId(index + 1, level, rarity, key);
          const name = mark + origin[source] + label + '・' + grading[rarity] + ' Lv.' + level;
          const potency = Math.floor((level - 1) / 5) + gradeIndex * 4;
          const seconds = 4 + Math.floor((level - 1) / 15) + gradeIndex;
          const effectData = {
            heal: { ratio: (25 + potency) / 100, detail: '立即恢復 ' + (25 + potency) + '% 最大生命。' },
            ward: { ratio: (16 + potency) / 100, seconds, detail: '在 ' + seconds + ' 秒內減少 ' + (16 + potency) + '% 所受傷害。' },
            focus: { milliseconds: 300 + potency * 24, detail: '縮短普攻與翻滾目前剩餘冷卻 ' + (300 + potency * 24) + ' 毫秒。' },
            regeneration: { ratio: (30 + potency) / 100, seconds, detail: '在 ' + seconds + ' 秒內持續回復，合計 ' + (30 + potency) + '% 最大生命。' },
          }[effect];
          entries.push([id, { id, name, kind, icon, effect, effectData,
            origin: index + 1, level, rarity, description: '來源風格為' + place + '。' + (form.detail ?? effectData?.detail) }]);
        }
      }
    }
  }
  return Object.fromEntries(entries);
}

export function rollVariant(items, kind, { district, level, rarity, family }, random) {
  const provenance = random() < .8 ? district : 1 + Math.floor(random() * origins.length);
  // A nearby level band lets the intermediate item levels appear even in dungeons
  // whose monster levels advance in two-level steps, including the first elite drops.
  const levelShift = random();
  const offset = levelShift < .02 ? -2 : levelShift < .08 ? -1 : levelShift > .92 ? 1 : 0;
  const itemLevel = Math.min(60, Math.max(1, level + offset));
  const options = variants[kind];
  const favorites = options.filter(form => preferences[family]?.includes(form.key));
  const pool = favorites.length && random() < .62 ? favorites : options;
  const form = pool[Math.floor(random() * pool.length)];
  return items[variantItemId(provenance, itemLevel, rarity, form.key)];
}
