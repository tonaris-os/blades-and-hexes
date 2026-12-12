// Ranges are measured in map tiles, before the isometric screen projection.
export const authoredHeroRows = 11;
export const jesterCardSuits = Object.freeze(['spade','heart','diamond','club']);
const roles = [
  { id: 'greatsword', name: '雙手劍戰士', distance: '近距離', range: 2.30, reach: '脈晶破陣巨劍', attack: '脈晶重鋒・三段連斬', power: 35, cooldown: 620, fx: 'slash', color: '#a3edf1', hp: 1.17 },
  { id: 'samurai', name: '武士', distance: '近距離', range: 2.12, reach: '緋紅太刀與暗紫脇差', attack: '二天一流・雙刀亂舞連斬', power: 30, cooldown: 460, fx: 'iai', color: '#addbff' },
  { id: 'knight', name: '騎士', distance: '近距離', range: 1.95, reach: '騎士長劍與符文塔盾', attack: '聖殿劍盾連擊', power: 24, cooldown: 475, fx: 'shield', color: '#f8d889', hp: 1.36, resistance: .78 },
  { id: 'taoist', name: '道士', distance: '中距離', range: 5.25, reach: '黃符與桃木劍', attack: '茅山・靈符飛射', power: 25, cooldown: 490, fx: 'talisman', color: '#ffd56a' },
  { id: 'hexer', name: '降頭師', distance: '遠距離', range: 8.25, reach: '頭骨與銅缽', attack: '巫毒・蝕魂咒彈', power: 28, cooldown: 605, fx: 'curse', color: '#eaa2ea' },
  { id: 'alchemist', name: '煉金術士', distance: '中距離', range: 5.90, reach: '煉金藥瓶', attack: '煉金・強酸投擲瓶', power: 30, cooldown: 585, fx: 'flask', color: '#82eaba' },
  { id: 'mage', name: '法師', distance: '遠距離', range: 8.85, reach: '元素法杖', attack: '奧術・冰霜魔彈', power: 31, cooldown: 590, fx: 'frost', color: '#9ee5ff', hp: .89 },
  { id: 'priest', name: '祭司', distance: '遠距離', range: 8, reach: '聖徽與香爐', attack: '聖光・懲戒光彈', power: 23, cooldown: 510, fx: 'sun', color: '#fff1ae', heal: true },
  { id: 'archer', name: '弓箭手', distance: '遠距離', range: 9.7, reach: '長弓與箭袋', attack: '長弓・穿雲箭', power: 26, cooldown: 440, fx: 'arrow', color: '#f6df95', hp: .95 },
  { id: 'berserker', name: '雙斧狂戰士', distance: '近距離', range: 2.1, reach: '左右雙戰斧', attack: '弒神・雙斧撕裂連斬', power: 39, cooldown: 665, fx: 'axes', color: '#ffad73', hp: 1.15 },
  { id: 'ninja', name: '忍者', distance: '近距離', range: 1.8, reach: '雙短刃', attack: '伊賀流・苦無連斬', power: 21, cooldown: 325, fx: 'twin', color: '#d2caff', hp: .94 },
  { id: 'jester', name: '道化師', distance: '中遠距離', range: 6.8, reach: '魔術撲克與念氣輪盤', attack: '死神撲克・飛牌連擲', power: 31, cooldown: 480, fx: 'cards', color: '#f189e9' },
];
// Each row has authored poses. These timings control the gait and how long an attack pose is held.
const timings = {
  greatsword: [82, 146, 54, 244], samurai: [63, 115, 25, 155], knight: [105, 152, 38, 175],
  taoist: [77, 127, 45, 187], hexer: [93, 146, 65, 234], alchemist: [66, 122, 62, 193],
  mage: [90, 132, 60, 223], priest: [91, 139, 49, 203], archer: [65, 114, 37, 162],
  berserker: [99, 158, 68, 249], ninja: [54, 83, 16, 115],
  jester: [61, 101, 30, 139],
};
export const samuraiBladeBeats=Object.freeze(['right','left','cross']);
export const greatswordBladeBeats=Object.freeze(['sweep','rise','chop']);

const strikes = {
  greatsword:[215,290,0],samurai:[125,180,0],knight:[160,195,0],taoist:[158,220,24],
  hexer:[209,225,17],alchemist:[178,215,30],mage:[213,220,21],priest:[178,205,17],
  archer:[160,165,14],berserker:[233,290,0],ninja:[88,136,0],jester:[115,170,23],
};

const bodyScales=Object.freeze({
  greatsword:1.15, berserker:1.15, knight:1.14,
  samurai:1.02, priest:1.02, taoist:1.02, hexer:1,
  ninja:.92, archer:.94, alchemist:.94, mage:.93, jester:.96,
});

export const heroBodyScale=role=>bodyScales[role?.id??role]??1;

export const summonBodyScales=Object.freeze({
  jiangshi:.95, ancient:.95, kuman:.60, imp:.58, familiar:.65,
});

export function heroLabelHeight(role,scale=1){
  return (role?.id==='mage'?89:79)*heroBodyScale(role)*scale;
}

export const heroRoles = roles.map((role, row) => Object.freeze({ ...role, row, bodyScale:heroBodyScale(role), motion: timings[role.id], strike:strikes[role.id] }));
const byId = new Map(heroRoles.map(role => [role.id, role]));
export const defaultHeroRole = byId.get('knight');
export const getHeroRole = id => byId.get(id);
export const defaultCombatRole = { range: 1.95, attack: '普攻', power: 26, cooldown: 435, color: '#ffe2a0' };

