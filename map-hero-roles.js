// Ranges are measured in map tiles, before the isometric screen projection.
const roles = [
  { id: 'greatsword', name: '雙手劍戰士', distance: '近距離', range: 2.30, reach: '雙手大劍', attack: '日耳曼・大劍斜劈', power: 35, cooldown: 620, fx: 'slash', color: '#ffcc8b', hp: 1.17 },
  { id: 'samurai', name: '武士', distance: '近距離', range: 2.12, reach: '日本刀', attack: '古流太刀三連擊', power: 30, cooldown: 460, fx: 'iai', color: '#addbff' },
  { id: 'knight', name: '騎士', distance: '近距離', range: 1.95, reach: '劍與直立大盾', attack: '聖殿劍盾連擊', power: 24, cooldown: 475, fx: 'shield', color: '#f8d889', hp: 1.36, resistance: .78 },
  { id: 'taoist', name: '道士', distance: '中距離', range: 5.25, reach: '黃符與桃木劍', attack: '茅山・靈符飛射', power: 25, cooldown: 490, fx: 'talisman', color: '#ffd56a' },
  { id: 'hexer', name: '降頭師', distance: '遠距離', range: 8.25, reach: '頭骨與銅缽', attack: '巫毒・蝕魂咒彈', power: 28, cooldown: 605, fx: 'curse', color: '#eaa2ea' },
  { id: 'alchemist', name: '煉金術士', distance: '中距離', range: 5.90, reach: '煉金藥瓶', attack: '煉金・強酸投擲瓶', power: 30, cooldown: 585, fx: 'flask', color: '#82eaba' },
  { id: 'mage', name: '法師', distance: '遠距離', range: 8.85, reach: '元素法杖', attack: '奧術・冰霜魔彈', power: 31, cooldown: 590, fx: 'frost', color: '#9ee5ff', hp: .89 },
  { id: 'priest', name: '祭司', distance: '遠距離', range: 8, reach: '聖徽與香爐', attack: '聖光・懲戒光彈', power: 23, cooldown: 510, fx: 'sun', color: '#fff1ae', heal: true },
  { id: 'archer', name: '弓箭手', distance: '遠距離', range: 9.7, reach: '長弓與箭袋', attack: '長弓・穿雲箭', power: 26, cooldown: 440, fx: 'arrow', color: '#f6df95', hp: .95 },
  { id: 'berserker', name: '雙槌狂戰士', distance: '近距離', range: 2.1, reach: '左右雙戰槌', attack: '維京・雙錘連砸', power: 39, cooldown: 665, fx: 'hammers', color: '#ffad73', hp: 1.15 },
  { id: 'ninja', name: '忍者', distance: '近距離', range: 1.8, reach: '雙短刃', attack: '伊賀流・苦無連斬', power: 21, cooldown: 325, fx: 'twin', color: '#d2caff', hp: .94 },
];
// Each row has authored poses. These timings control the gait and how long an attack pose is held.
const timings = {
  greatsword: [82, 146, 54, 244], samurai: [63, 115, 25, 155], knight: [105, 152, 38, 175],
  taoist: [77, 127, 45, 187], hexer: [93, 146, 65, 234], alchemist: [66, 122, 62, 193],
  mage: [90, 132, 60, 223], priest: [91, 139, 49, 203], archer: [65, 114, 37, 162],
  berserker: [99, 158, 68, 249], ninja: [54, 83, 16, 115],
};
const strikes = {
  greatsword:[215,290,0],samurai:[125,180,0],knight:[160,195,0],taoist:[158,220,24],
  hexer:[209,225,17],alchemist:[178,215,30],mage:[213,220,21],priest:[178,205,17],
  archer:[160,165,14],berserker:[233,290,0],ninja:[88,136,0],
};
export const heroRoles = roles.map((role, row) => Object.freeze({ ...role, row, motion: timings[role.id], strike:strikes[role.id] }));
const byId = new Map(heroRoles.map(role => [role.id, role]));
export const defaultHeroRole = byId.get('knight');
export const getHeroRole = id => byId.get(id);
export const defaultCombatRole = { range: 1.95, attack: '普攻', power: 26, cooldown: 435, color: '#ffe2a0' };

