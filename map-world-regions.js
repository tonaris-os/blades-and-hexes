export const capitalId='core-harbor';
export const worldMapCount=200;
export const firstCampaignBossMap=12;
export const regularBossMap=number=>number===firstCampaignBossMap||number%5===0&&number!==15;
export const capitalSpawn=Object.freeze({x:46,y:46});
const entryIds=['core-bamboo','core-crypt','core-lava','core-abyss'];
export const worldMapId=number=>number%50===1?entryIds[Math.floor((number-1)/50)]:
  'pantheon-'+String(number).padStart(3,'0');
export const worldNumber=id=>{
  const entry=entryIds.indexOf(id);
  if(entry>=0)return entry*50+1;
  const number=Number(/^pantheon-(\d{3})$/.exec(id)?.[1]);
  return number>0&&number<=worldMapCount&&worldMapId(number)===id?number:null;
};
export const legacyWorldId=id=>/^zone-(?:0[1-9]|1[0-2])-(?:town|field-[1-9]|dungeon-[1-4]-[1-8])$/.test(id??'');
export const stationNumbers=Object.freeze(Array.from({length:20},(_,i)=>(i+1)*10));
export const worldStationIds=Object.freeze([capitalId,...stationNumbers.map(worldMapId)]);
export const worldBossMapId=worldMapId(200);
export const pvpLootBonus=.2;

export const worldBlocks=Object.freeze([
  {id:'east',name:'東亞與南洋・百鬼水澤群島',direction:'north',min:1,max:20,first:1,
    resources:['hemostatic_herb','bronze_ore','talisman_papyrus','southern_venom'],
    lands:['青苔淺灘','霧隱竹林','朱門神林','蘭納古沼','蓬萊幽谷'],
    sites:['河童水門','鬼火小徑','靈符石臺','天狗山坂','風鈴棧橋','蛇祠古路','蠱蛙池畔','竹影回廊','舊觀後園','百鬼側門'],
    biomes:['bamboo','bamboo','shrine','mangrove','shrine'],cultures:['east','southeast']},
  {id:'europe',name:'歐洲與地中海・冥霧沉船與古神殿',direction:'east',min:19,max:37,first:51,
    resources:['nether_steel_sand','moonlit_silver_ore','alchemical_sulfur'],
    lands:['沉船墓灣','凱爾特迷霧','羅馬舊城','奧林匹斯斷崖','冥河渡口'],
    sites:['潮霧海岸','沉碑岬角','低地石橋','廢棄鬥技場','石棺庭園','獻火神殿','寒霜峽灣','黑帆岩灣','斷柱門廊','商旅舊道'],
    biomes:['crypt','megalith','arena','marble','fjord'],cultures:['celtic','greek','norse','medieval','atlantic']},
  {id:'america',name:'中南美洲・黑曜太陽神殿與火山群',direction:'south',min:36,max:54,first:101,
    resources:['obsidian_fragment','fire_crystal','solar_gold_sand','tempered_sand'],
    lands:['黑曜火山','瑪雅星象台','印加黃金高地','特諾奇蒂特蘭','太陽神殿'],
    sites:['雨林階道','金砂緩坡','黑曜梯田','獸骨小徑','羽蛇淺壁','赤岩古橋','黃金觀臺','玉階祭場','熔岩裂谷','晶砂台地'],
    biomes:['lava','pyramid','highland','obsidian','pyramid'],cultures:['maya','mexica','andes','algonquian']},
  {id:'abyss',name:'古埃及與深淵海溝・萬神終局禁區',direction:'west',min:53,max:70,first:151,
    resources:['abyssal_dragon_bone','primordial_mithril','mythic_crystal'],
    lands:['深淵海溝','沉沒金字塔','薩卡拉冥廊','帝王谷深淵','萬神盡頭'],
    sites:['幽暗門庭','鹽蝕墓穴','冥水裂口','胡狼長廊','沉石渡橋','黎明封印','風化墓室','神諭斷層','冥海階梯','沉淪尖塔'],
    biomes:['abyss','sunken','pyramid','abyss','altar'],cultures:['egypt','greek','norse']},
]);
export function explorationLevels(number,block=worldBlocks[Math.floor((number-1)/50)]){
  if(number<=3)return [number,number+1];
  const last=block.first+49, first=block.first===1?3:block.first;
  const start=first===3?3:block.min;
  const level=start+(block.max-2-start)*(number-first)/(last-first);
  const minimum=Math.floor(level);
  return [minimum,minimum+(number===last||level-minimum>=.5?2:1)];
}

const specialNames={
  1:'青苔淺灘・河童渡口',2:'青苔淺灘・淺水蘆葦',3:'青苔淺灘・迷霧溪畔',15:'霧隱竹林・天狗坂',32:'蘭納古沼・五毒祭壇',50:'蓬萊幽谷・妖皇前哨',
  51:'沉船墓灣・幽靈棧橋',68:'凱爾特迷霧・巨石荒原',85:'奧林匹斯斷崖・青銅迴廊',100:'冥河渡口・死靈王座',
  101:'黑曜火山・捷豹林道',120:'瑪雅星象台・羽蛇階梯',138:'特諾奇蒂特蘭・血祭熔爐',150:'太陽神殿・焚天祭壇',
  151:'深淵海溝・塞壬暗礁',172:'薩卡拉冥廊・聖甲蟲墓室',190:'帝王谷深淵・冥王聖殿',200:'萬神終焉祭壇',
};
export function worldBlockId(zoneId){
  const number=worldNumber(zoneId);
  return number===null?'capital':worldBlocks[Math.floor((number-1)/50)].id;
}
export function explorationName(number,block,band,column){
  return String(number).padStart(3,'0')+' '+(specialNames[number]??block.lands[band]+'・'+block.sites[column]);
}

export const gatheringMaterials=Object.freeze({
  bronze_ore:'青銅礦',talisman_papyrus:'靈符紙草',southern_venom:'南洋毒腺',
  nether_steel_sand:'幽冥精鋼砂',moonlit_silver_ore:'月光銀礦',alchemical_sulfur:'煉金硫磺',
  obsidian_fragment:'黑曜石碎片',solar_gold_sand:'太陽金砂',
  abyssal_dragon_bone:'深淵龍骨',primordial_mithril:'太古秘銀',mythic_crystal:'神話碎片結晶',
});
