export const tomeCivilizations=Object.freeze({
  norse:{name:'北歐與日耳曼戰記',attribute:'str',label:'力量',color:'#e9a079',icon:'rune'},
  wild:{name:'大和與荒野密卷',attribute:'agi',label:'敏捷',color:'#b8d69a',icon:'scroll'},
  arcane:{name:'歐洲奧術與煉金手札',attribute:'int',label:'智力',color:'#9cbbff',icon:'leather'},
  spirit:{name:'東方道藏與南洋巫典',attribute:'spi',label:'精神',color:'#dfbc78',icon:'talisman'},
  temple:{name:'聖殿騎士與羅馬盾陣',attribute:'vit',label:'體質',color:'#f4dfa4',icon:'relic'},
  secrets:{name:'通用秘技',color:'#bddbf8',icon:'leather'},
});
const entries={
  norse:[
    ['tyr','提爾斷鋼戰記',{str:2,armorBreak:1.6}],
    ['giant','巨人殺手盧恩',{physicalCritDamage:.06}],
    ['fenrir','芬里爾嗜血銘文',{lifeSteal:.012}],
    ['germanic','日耳曼破甲劍譜',{markedDamage:.045}],
    ['mjolnir','妙爾尼爾重錘頌',{basicDamage:.075,attackSpeed:-.016}],
    ['valhalla','瓦爾哈拉英靈怒',{lowHpDamage:.065}],
  ],
  wild:[
    ['wind_forest','風林火山・疾行卷',{agi:2,moveSpeed:.012}],
    ['robin','羅賓漢百步穿楊錄',{dex:2,accuracy:.012,range:.20}],
    ['iga','伊賀流・無影忍法帖',{attackSpeed:.038}],
    ['shinkage','柳生新陰流・心眼抄',{allCritical:.016}],
    ['tengu','天狗踏空密傳',{evasion:.025,dodgeMana:2}],
    ['elf','精靈遊俠獵風手札',{distantDamage:.05}],
  ],
  arcane:[
    ['solomon','所羅門大鑰匙',{int:2,maxMp:14}],
    ['hermes','赫密士瞬詠手稿',{castHaste:.035}],
    ['emerald','翠玉錄・元素解構',{magicPenetration:.044}],
    ['orrery','星象儀與時間之輪',{cooldown:.034}],
    ['paracelsus','帕拉塞爾蘇斯靈泉筆記',{manaRegen:.8,freeManaSkill:.075}],
    ['equivalence','賢者之石・等價法典',{freeCast:.035}],
  ],
  spirit:[
    ['sanqing','茅山三清通靈籙',{spi:2,healing:.043}],
    ['lanna','蘭納五毒貝葉經',{dotDamage:.085},'palm'],
    ['ajan','阿贊黑巫・蝕魂咒典',{statusChance:.025,statusDuration:.045},'palm'],
    ['xiangxi','湘西趕屍秘傳・御靈策',{summonPower:.055}],
    ['taishang','太上鎮魂安神咒',{karmaLimit:14}],
    ['amulet','佛牌與白巫淨化經',{cleanseHeal:.022},'palm'],
  ],
  temple:[
    ['oath','聖殿騎士不屈誓約',{vit:2,maxHp:22}],
    ['testudo','羅馬龜甲盾陣操典',{armor:2.8,magicArmor:2.8}],
    ['titan','泰坦磐石聖詠',{poise:12}],
    ['baptism','聖徒抗魔洗禮書',{debuffReduction:.055}],
    ['thorn_cross','荊棘十字反震聖印',{reflect:.034}],
    ['abbey','修道院草藥長生錄',{combatRegen:1.4,potion:.044}],
  ],
};
const secrets=[
  ['swift_art','加速術','small',{mode:'speed',mana:12,cooldown:35000,duration:12000,power:.20,
    description:'施放後短時間提高攻速與移速 20%。共用第一段加速。'}],
  ['adamant_art','沉著秘技','small',{mode:'resolve',mana:14,cooldown:38000,duration:5000,power:0,
    description:'解除並短時間免疫定身、暈眩、石化及其他行動控制。'}],
  ['greater_heal_art','高級治癒術','grand',{mode:'heal',mana:24,cooldown:26000,duration:0,power:.32,
    description:'立即回復最大生命的 32%，受治療加成與禁療影響。'}],
  ['ward_art','大靈盾術','grand',{mode:'ward',mana:22,cooldown:36000,duration:7000,power:.42,
    description:'7 秒內減少 42% 所受傷害。'}],
  ['divine_aegis','萬神庇護','world',{mode:'aegis',mana:36,cooldown:60000,duration:9000,power:.55,
    description:'解除行動控制並獲得 9 秒控制免疫，期間所受傷害降低 55%。'}],
];
const volume=(id,name,civilization,icon,effects,extra={})=>
  Object.freeze({id,name,civilization,icon,effects:Object.freeze(effects),book:'tome_'+id,page:'tome_page_'+id,...extra});
export const universalTomes=Object.freeze(Object.entries(entries).flatMap(([civilization,books])=>
  books.map(([id,name,effects,icon=tomeCivilizations[civilization].icon])=>volume(id,name,civilization,icon,effects))));
export const universalSecrets=Object.freeze(secrets.map(([id,name,dropTier,spell])=>
  volume(id,name,'secrets',tomeCivilizations.secrets.icon,{}, {dropTier,spell:Object.freeze(spell)})));
export const allTomes=Object.freeze([...universalTomes,...universalSecrets]);
export const UniversalTomeRegistry=Object.freeze(Object.fromEntries(allTomes.map(tome=>[tome.id,tome])));
export const getTome=id=>Object.hasOwn(UniversalTomeRegistry,id)?UniversalTomeRegistry[id]:undefined;
export const tomeMaxRank=5;
export const tomeRanks=['','初窺門徑','漸入佳境','登堂入室','融會貫通','大師圓滿'];
export const tomeSlotLevels=Object.freeze([1,1,20,35]);
export const tomeUpgradeCosts=Object.freeze([null,{pages:1,gold:180},{pages:2,gold:450},{pages:3,gold:1050},{pages:5,gold:2400}]);
export const tomeDropRates=Object.freeze({
  normal:Object.freeze([0,0]),elite:Object.freeze([0,0]),small:Object.freeze([.015,.03]),
  grand:Object.freeze([.06,.10]),world:Object.freeze([.18,.30]),
});
export const tomeTiers=Object.freeze({normal:'一般怪',elite:'精英怪',small:'地圖首領',grand:'地區首領',world:'世界首領'});
export const secretRarity={small:'rare',grand:'epic',world:'legendary'};

export const tomeLootItems=Object.fromEntries(allTomes.flatMap(tome=>{
  const shared={tomeId:tome.id,tomeIcon:tome.icon,level:1,icon:22};
  const book={...shared,id:tome.book,name:tome.name,kind:'tome',rarity:secretRarity[tome.dropTier]??'rare',weight:.15,
    description:tome.spell?'學習後可裝入秘典欄，在通用秘技頁施放。'+tome.spell.description:
      '首領掉落。使用可永久收錄。再次取得時，每本轉成一張同名典籍殘頁。'};
  const page={...shared,id:tome.page,name:tome.name+'・殘頁',kind:'tomePage',rarity:'common',weight:.01,
    description:'在萬國典籍閣與潮紋幣一同消耗，提升這本典籍的境界。'};
  return [[book.id,book],[page.id,page]];
}));

export function tomeSlotsFor(extra=false){return extra?[...tomeSlotLevels,1]:tomeSlotLevels;}

export function cleanTomeLibrary(unlocked,slots,level=Infinity,extra=false){
  const unlockedTomes=Object.fromEntries(allTomes.flatMap(({id})=>{
    const rank=Object.hasOwn(unlocked??{},id)?unlocked[id]:null;
    return Number.isInteger(rank)&&rank>0?[[id,Math.min(tomeMaxRank,rank)]]:[];
  }));
  const used=new Set();
  const equippedTomeSlots=tomeSlotsFor(extra).map((minLevel,index)=>{
    const id=Array.isArray(slots)?slots[index]:null;
    if(minLevel>level||typeof id!=='string'||!Object.hasOwn(unlockedTomes,id)||used.has(id))return null;
    used.add(id);
    return id;
  });
  return {unlockedTomes,equippedTomeSlots};
}

export function tomeBonuses(library,level,extra=false){
  if(!Array.isArray(library?.equippedTomeSlots)||!library.equippedTomeSlots.some(Boolean))return {counts:{},resonance:{}};
  const {unlockedTomes,equippedTomeSlots}=cleanTomeLibrary(library?.unlockedTomes,library?.equippedTomeSlots,level,extra);
  const bonuses={}, counts={}, resonance={};
  for(const id of equippedTomeSlots){
    if(!id)continue;
    const tome=getTome(id);
    if(!tome.spell)counts[tome.civilization]=(counts[tome.civilization]??0)+1;
    for(const [key,value] of Object.entries(tome.effects))bonuses[key]=(bonuses[key]??0)+value*unlockedTomes[id];
  }
  for(const [id,count] of Object.entries(counts)){
    if(count>=2)resonance[tomeCivilizations[id].attribute]=count>=4?.15:.05;
  }
  const relic=Object.keys(counts).find(id=>counts[id]>=4);
  return {...bonuses,counts,resonance,relicColor:relic?tomeCivilizations[relic].color:null};
}

export function tomeDamageBonus(tomes,{basic=false,marked=false,distance=0,hpRatio=1}){
  if(!tomes)return 1;
  return 1+(basic?tomes.basicDamage??0:0)+(marked?tomes.markedDamage??0:0)+
    (distance>=6?tomes.distantDamage??0:0)+(hpRatio<=.35?tomes.lowHpDamage??0:0);
}

export const tomeEffectLabels=Object.freeze({
  str:'力量',dex:'靈巧',agi:'敏捷',int:'智力',spi:'精神',vit:'體質',
  armorBreak:'物理破甲',physicalCritDamage:'物理暴擊傷害',lifeSteal:'物理吸血',
  markedDamage:'對破甲／易傷目標增傷',basicDamage:'普攻傷害',attackSpeed:'攻擊速度',
  lowHpDamage:'生命 ≤35% 時增傷',moveSpeed:'移動速度',accuracy:'物理命中率',
  range:'遠程射程（格）',distantDamage:'距離 ≥6 格增傷',allCritical:'物理／魔法暴擊率',evasion:'閃避率',dodgeMana:'成功閃避回魔',
  maxMp:'最大 MP',castHaste:'前搖縮短',magicPenetration:'魔法穿透',cooldown:'技能冷卻縮短',
  manaRegen:'每秒回魔',freeManaSkill:'免費回魔技能效果',freeCast:'施法免耗魔機率',
  healing:'治療技能效果',dotDamage:'持續傷害',statusChance:'負面狀態命中率',statusDuration:'施加負面狀態持續時間',
  summonPower:'召喚物生命、攻防、移動與攻速',karmaLimit:'反噬抵抗上限',cleanseHeal:'淨化成功回復最大生命',
  maxHp:'最大 HP',armor:'物理防禦',magicArmor:'魔法防禦',poise:'韌性',debuffReduction:'所受負面狀態時間縮短',
  reflect:'近戰受擊反傷',combatRegen:'戰鬥中每秒回血',potion:'生命與法力藥水效果',
});
const flatEffects=new Set(['str','dex','agi','int','spi','vit','armorBreak','range','dodgeMana','maxMp','manaRegen','karmaLimit','maxHp','armor','magicArmor','poise','combatRegen']);
export function tomeEffectValue(key,perRank,rank){
  const value=perRank*rank, flat=flatEffects.has(key);
  return (value>=0?'+':'−')+Number(Math.abs(value)*(flat?1:100)).toLocaleString('zh-TW',{maximumFractionDigits:2})+(flat?'':'%');
}

