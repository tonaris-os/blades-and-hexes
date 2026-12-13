// Ranges are measured in map tiles, before the isometric screen projection.
export const authoredHeroRows = 11;
export const jesterCardSuits = Object.freeze(['spade','heart','diamond','club']);
const roles = [
  { id: 'greatsword', name: '雙手劍戰士', shortName: '巨劍戰士', distance: '近距離', range: 2.30, reach: '脈晶破陣巨劍', attack: '脈晶重鋒・三段連斬', power: 35, cooldown: 620, fx: 'slash', color: '#a3edf1', hp: 1.17 },
  { id: 'samurai', name: '武士', distance: '近距離', range: 2.12, reach: '緋紅太刀與暗紫脇差', attack: '二天一流・雙刀亂舞連斬', power: 30, cooldown: 460, fx: 'iai', color: '#addbff' },
  { id: 'knight', name: '騎士', distance: '近距離', range: 1.95, reach: '騎士長劍與符文塔盾', attack: '聖殿劍盾・四式連擊', power: 24, cooldown: 475, fx: 'shield', color: '#f8d889', hp: 1.36, resistance: .78 },
  { id: 'taoist', name: '道士', distance: '中距離', range: 5.25, reach: '黃符與桃木劍', attack: '茅山・靈符飛射', power: 25, cooldown: 490, fx: 'talisman', color: '#ffd56a' },
  { id: 'hexer', name: '降頭師', distance: '遠距離', range: 8.25, reach: '頭骨與銅缽', attack: '巫毒・蝕魂咒彈', power: 28, cooldown: 605, fx: 'curse', color: '#eaa2ea' },
  { id: 'alchemist', name: '鋼之鍊金術師', shortName: '鍊金術士', distance: '中距離', range: 5.90, reach: '機械鎧鋼刃與爆裂燒瓶', attack: '鍊金・爆裂試劑瓶', power: 30, cooldown: 585, fx: 'flask', color: '#82eaba' },
  { id: 'mage', name: '法師', distance: '遠距離', range: 9.0, reach: '月牙紅寶石黃金法杖', attack: '一般攻擊魔法・貫穿光束', power: 31, cooldown: 590, fx: 'astralBeam', color: '#c8edff', hp: .89 },
  { id: 'priest', name: '晨星審判官・白金聖座', shortName: '審判祭司', distance: '遠距離', range: 8, reach: '黃金審判聖杖與白金聖典', attack: '聖光・懲戒光彈', power: 23, cooldown: 510, fx: 'sun', color: '#fff1ae', heal: true },
  { id: 'archer', name: '無限劍制・投影魔弓使', shortName: '投影弓使', distance: '遠距離', range: 9.7, reach: '漆黑長弓與投影劍矢', attack: '投影連射・破空劍矢', power: 26, cooldown: 440, fx: 'projectionArrow', color: '#a0dbff', hp: .95 },
  { id: 'berserker', name: '雙斧狂戰士', shortName: '雙斧狂戰', distance: '近距離', range: 2.1, reach: '左右雙戰斧', attack: '弒神・雙斧撕裂連斬', power: 39, cooldown: 665, fx: 'axes', color: '#ffad73', hp: 1.15 },
  { id: 'ninja', name: '忍者', distance: '近距離', range: 1.8, reach: '雙苦無與術式卷軸', attack: '暗部體術・雙苦無', power: 21, cooldown: 325, fx: 'twin', color: '#d2caff', hp: .94 },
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
export const samuraiBladeBeats=Object.freeze(['kesa','gyakufu','cross','jodan']);
export const greatswordBladeBeats=Object.freeze(['sweep','rise','chop']);

const strikes = {
  greatsword:[215,290,0],samurai:[125,180,0],knight:[160,195,0],taoist:[158,220,24],
  hexer:[209,225,17],alchemist:[178,215,30],mage:[0,220,0],priest:[178,205,17],
  archer:[160,165,14],berserker:[233,290,0],ninja:[88,136,0],jester:[115,170,23],
};

const bodyScales=Object.freeze({
  greatsword:1.12, berserker:1.12, knight:1.12,
  samurai:1, priest:1.02, taoist:1, hexer:.94,
  ninja:.92, archer:.95, alchemist:.93, mage:.94, jester:.94,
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

