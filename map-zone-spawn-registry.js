import { MonsterTier } from './map-monster-tiers.js';

const {MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
function species(id,family,name,element,color,aggro=true,impactMaterial){
  return {id,family,name,element,color,aggro,impactMaterial};
}
function leader(id,name,familyKey,level,element,moveOne,moveTwo,extra={}){
  return {id,name,familyKey,level,element,moves:[
    {base:moveOne[0],name:moveOne[1],bar:'physical'},
    {base:moveTwo[0],name:moveTwo[1],bar:'spell'},
  ],...extra};
}

export const ZoneSpawnRegistry=Object.freeze({
  'core-bamboo':{
    normal:[
      species('tidal-boar','beast','潮間野豬','土','#d4bc82',false),
      species('mist-frog','crawler','毒霧蛙','毒','#a8c275',false),
      species('pirate-scout','sentinel','海賊斥候','潮','#d9af7a'),
    ],
    elite:{...species('bamboo-crab','crawler','巨螯岩蟹','潮','#85d1f5'),level:12,move:'spike',attack:'巨螯刺擊'},
    [MAP_BOSS]:leader('buck','礁岩海賊王・獨眼巴克','general',14,'潮',['hammerfall','碎礁斬'],['dirge','黑潮號令']),
    [REGION_BOSS]:leader('tide-maw','沼澤巨鱷・噬潮者','warg',15,'毒',['pounce','噬潮突襲'],['pool','泥沼毒潮'],
      {sheet:'boss-warg',color:'#95b677'}),
  },
  'core-crypt':{
    normal:[
      species('wreck-wraith','wisp','海難遊魂','亡靈','#92e9b8'),
      species('white-jiangshi','sentinel','白毛殭屍','亡靈','#c9c699'),
      species('black-apprentice','wisp','黑巫學徒','闇','#c7a2ef'),
    ],
    elite:{...species('crypt-ghoul','sentinel','怨靈船長','亡靈','#a6dfff'),level:25,move:'quake',attack:'沉船重斬'},
    [MAP_BOSS]:leader('sea-general','百年屍煞・鎮海將軍','general',29,'亡靈',['hammerfall','鎮海屍斬'],['dirge','陰兵封海']),
    [REGION_BOSS]:leader('ghost-admiral','幽靈船主・詛咒魔導士','priest',30,'闇',['crownThorns','幽錨橫掃'],['dirge','咒海招魂'],{impactMaterial:'undead'}),
  },
  'core-lava':{
    normal:[
      species('lava-lizard','drake','熔岩火蜥','火','#f5a45b',true,'mineral'),
      species('obsidian-gargoyle','sentinel','黑曜石像鬼','火','#ec9561',true,'mineral'),
      species('ash-mage','wisp','灰燼法師','火','#ef7c54',true,'mineral'),
    ],
    elite:{...species('lava-guard','sentinel','炎魔衛士','火','#ff9b61',true,'mineral'),level:40,move:'hammerfall',attack:'炎獄砸擊'},
    [MAP_BOSS]:leader('magma-core','晶核熔岩巨像','general',44,'火',['hammerfall','晶核震地'],['breath','熔晶噴流'],
      {armorScale:2.1,magicArmorScale:.75,impactMaterial:'mineral'}),
    [REGION_BOSS]:leader('ash-drake','灰燼翼龍・薩爾','drake',45,'火',['dragonClaw','燼炎裂爪'],['breath','焚天龍息'],
      {color:'#ff9467'}),
    [WORLD_BOSS]:{id:'ignis',name:'焚天炎龍・伊格尼斯',level:55,element:'火',behavior:'flameDragon'},
  },
  'core-abyss':{
    normal:[],
    elite:{...species('abyss-fiend','wisp','深淵邪靈','闇','#ae8af4'),level:48,move:'spike',attack:'幽鎖裂擊'},
    [MAP_BOSS]:leader('cerberus','深淵守門人・雙頭冥犬','warg',50,'亡靈',['cinderRush','冥犬交牙'],['dirge','獄門哀號']),
    [WORLD_BOSS]:{id:'leviathan',name:'深海骸骨巨龍・奧西里斯',level:55,element:'亡靈',behavior:'abyssDragon'},
  },
});
export const coreBossTiers=[MAP_BOSS,REGION_BOSS,WORLD_BOSS];
export const eliteSpeciesIds=Object.values(ZoneSpawnRegistry).map(zone=>zone.elite.id);

