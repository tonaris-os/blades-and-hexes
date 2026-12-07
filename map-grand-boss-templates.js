const forge = [
  ['crab-reef', '礁庭巨皇', 'crab', '#b5e49b', '潮', '王礁崩潮', 'crownThorns', '碎岸震環', 'hammerfall'],
  ['crab-abyss', '深潮吞礁者', 'crab', '#75b5ff', '水', '沉礁噬浪', 'crownThorns', '深溝回湧', 'dirge'],
  ['warg-ember', '赤燼荒獵王', 'warg', '#ff9361', '火', '荒火狩獵', 'cinderRush', '灰燼奔流', 'frostBreath'],
  ['warg-moon', '月隕逐夜狼', 'warg', '#c8b5fa', '冥', '殘月突斬', 'cinderRush', '月隕獵環', 'hammerfall'],
  ['general-iron', '鐵城斷門將', 'general', '#dfaf82', '岩', '一擊斷關', 'hammerfall', '鐵樁裂陣', 'crownThorns'],
  ['general-gold', '鎏金墓誓王', 'general', '#ffe283', '砂', '墓門王震', 'hammerfall', '金砂封棺', 'dirge'],
  ['priest-censer', '鐘灰葬儀官', 'priest', '#e6adf6', '冥', '錯鐘引魂', 'dirge', '暮灰環葬', 'hammerfall'],
  ['priest-oracle', '雙輪噬夢先知', 'priest', '#82eadc', '夢', '夢墟雙輪', 'dirge', '裂夢流光', 'frostBreath'],
  ['drake-frost', '永霜裂冠龍', 'drake', '#c2ecff', '冰', '永霜龍瀑', 'frostBreath', '冰脊破川', 'crownThorns'],
  ['drake-tempest', '雷脊天墜龍', 'drake', '#b1bbff', '雷', '墜天雷息', 'frostBreath', '雷極裂地', 'cinderRush'],
];

export const grandBossTemplates = Object.fromEntries(forge.map((row, index) => {
  const [id, name, familyKey, color, element, firstName, firstBase, secondName, secondBase] = row;
  const wide = index % 2 === 0;
  return [id, { id, name, familyKey, color, element, sheet: 'boss-grand-' + id,
    size: 1.96 + (index % 3) * .07, weight: 1.46 + (index % 3) * .07,
    moves: [
      { name: firstName, base: firstBase, rangeScale: 1.12, areaScale: wide ? 1.23 : 1.12, windupScale: 1.16 },
      { name: secondName, base: secondBase, rangeScale: 1.11, areaScale: wide ? 1.09 : 1.23, windupScale: 1.23 },
    ],
  }];
}));

export const grandBossIds = Object.keys(grandBossTemplates);

export const worldBossTemplates = {
  ignis: { id:'ignis', name:'焚天炎龍・伊格尼斯', behavior:'flameDragon', familyKey:'drake', element:'火', color:'#ff8651', sheet:'boss-grand-drake-tempest', size:2.48, weight:1.13, level:55, moves:[] },
  leviathan: { id: 'leviathan', name: '玄潮深淵・骸骨龍王', behavior: 'abyssDragon', familyKey: 'drake', element: '淵', color: '#80e9ec',
    sheet: 'boss-world-leviathan', size: 2.48, weight: 1.13, worldOrder: 1, level: 48, moves: [
      { name: '九潮噬星', base: 'frostBreath', rangeScale: 1.28, areaScale: 1.35, windupScale: 1.25 },
      { name: '裂潮溺界', base: 'dirge', rangeScale: 1.32, areaScale: 1.4, windupScale: 1.35 },
    ] },
  colossus: { id: 'colossus', name: '地脈巨神・鎮岳', familyKey: 'general', element: '岩', color: '#ffcb7a',
    sheet: 'boss-world-colossus', size: 2.56, weight: 1.22, worldOrder: 2, level: 54, moves: [
      { name: '翻陸天震', base: 'hammerfall', rangeScale: 1.3, areaScale: 1.46, windupScale: 1.32 },
      { name: '斷嶽石陣', base: 'crownThorns', rangeScale: 1.34, areaScale: 1.38, windupScale: 1.25 },
    ] },
  astral: { id: 'astral', name: '夜輪星母・晦曜', familyKey: 'priest', element: '星', color: '#e9b4fb',
    sheet: 'boss-world-astral', size: 2.42, weight: 1.60, worldOrder: 3, level: 60, moves: [
      { name: '星輪封夜', base: 'dirge', rangeScale: 1.3, areaScale: 1.48, windupScale: 1.4 },
      { name: '暮星逐光', base: 'cinderRush', rangeScale: 1.39, areaScale: 1.41, windupScale: 1.35 },
    ] },
};
export const worldBossIds = Object.keys(worldBossTemplates).filter(id=>id!=='ignis');
export const rovingBossTemplates = { ...grandBossTemplates, ...worldBossTemplates };
export const rovingBossIds = [...grandBossIds, ...worldBossIds];

