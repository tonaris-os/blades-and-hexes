import { MonsterTier } from './map-monster-tiers.js';
import { explorationLevels,firstCampaignBossMap,regularBossMap,worldBlocks,worldMapId,worldMapCount } from './map-world-regions.js';

const {MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
function species(id,family,name,element,color,culture,extra={}){
  return {id,family,name,element,color,culture,aggro:true,...extra};
}
function leader(id,name,familyKey,level,element,culture,moveOne,moveTwo,extra={}){
  return {id,name,familyKey,level,element,culture,moves:[
    {base:moveOne[0],name:moveOne[1],bar:'physical'},
    {base:moveTwo[0],name:moveTwo[1],bar:'spell'},
  ],...extra};
}

export const coreBossTiers=[MAP_BOSS,REGION_BOSS,WORLD_BOSS];

const ecology={
  east:{
    normal:[
      ['kappa','sentinel','水虎河童','潮','east'],['boar','beast','山魈彘妖','土','east'],
      ['jiangshi','sentinel','湘西白毛殭屍','亡靈','east'],['lantern','wisp','提燈鬼火','亡靈','east'],
      ['frog','crawler','南洋蠱毒蛙','毒','southeast'],['scout','beast','巡山小妖','風','east'],
    ],
    elite:[['tengu','sentinel','天狗劍豪','風','east'],['shrine-warden','wisp','古道觀鎮符妖','火','east']],
  },
  europe:{
    normal:[
      ['banshee','wisp','報喪女妖班西','亡靈','celtic'],['sailor','sentinel','海難骷髏水手','亡靈','atlantic'],
      ['kelpie','beast','凱爾特水鬼','潮','celtic'],['salamander','drake','煉金火蜥蜴','火','medieval'],
      ['gargoyle','sentinel','石像鬼守衛','岩','medieval'],['templar','sentinel','墮落聖殿騎兵','闇','medieval'],
    ],
    elite:[['dullahan','sentinel','無頭騎士杜拉漢','亡靈','celtic'],['frost-giant','sentinel','北境霜巨人','冰','norse']],
  },
  america:{
    normal:[
      ['dart-frog','crawler','瑪雅箭毒蛙靈','毒','maya'],['jaguar','beast','黑曜石捷豹戰魂','火','mexica'],
      ['skull-priest','wisp','阿茲特克骷髏祭司','亡靈','mexica'],['windigo','beast','北美溫迪戈幼獸','冰','algonquian'],
      ['inca-colossus','sentinel','印加石巨人','岩','andes'],
    ],
    elite:[['feather-warden','drake','羽蛇神廟守護者','火','maya'],['andean-warden','sentinel','安地斯金階行者','岩','andes']],
  },
  abyss:{
    normal:[
      ['jackal','beast','阿努比斯胡狼衛兵','闇','egypt'],['mummy','sentinel','木乃伊咒術師','亡靈','egypt'],
      ['scarab','crawler','聖甲蟲群','土','egypt'],['siren','wisp','希臘塞壬海妖','潮','greek'],
      ['tentacle','wisp','深淵觸手邪靈','闇','norse'],
    ],
    elite:[['high-priest','sentinel','古埃及神殿祭司長','冥','egypt'],['deep-guardian','drake','沉金深淵守衛','潮','norse']],
  },
};
const palettes={earth:'#c4b28a',dark:'#a981c9',water:'#80c9e1',fire:'#eb9a6e',wind:'#a1ddaa'};
const tone={火:palettes.fire,闇:palettes.dark,冥:palettes.dark,亡靈:palettes.dark,潮:palettes.water,冰:palettes.water,風:palettes.wind,毒:palettes.wind};
const ecologyArchetypes={
  kappa:'skirmisher',boar:'bulwark',jiangshi:'bulwark',lantern:'occult',frog:'skirmisher',scout:'skirmisher',
  tengu:'skirmisher','shrine-warden':'occult',banshee:'occult',sailor:'bulwark',kelpie:'skirmisher',
  salamander:'skirmisher',gargoyle:'bulwark',templar:'bulwark',dullahan:'bulwark','frost-giant':'bulwark',
  'dart-frog':'skirmisher',jaguar:'skirmisher','skull-priest':'occult',windigo:'skirmisher','inca-colossus':'bulwark',
  'feather-warden':'sovereign','andean-warden':'bulwark',jackal:'skirmisher',mummy:'occult',scarab:'bulwark',
  siren:'occult',tentacle:'occult','high-priest':'occult','deep-guardian':'sovereign',
};
const rangedSpecies={
  lantern:'鬼火飛彈','shrine-warden':'鎮符飛焰',banshee:'怨靈音波',salamander:'火蜥吐焰',
  'dart-frog':'毒液飛矢','skull-priest':'亡靈咒彈','feather-warden':'羽焰飛彈',
  mummy:'裹屍咒彈',siren:'塞壬水彈',tentacle:'深淵暗彈','high-priest':'神殿冥火','deep-guardian':'潮汐飛彈',
};
function localSpecies(entry,map,elite=false){
  const [key,family,name,element,culture]=entry;
  const impactMaterial=['gargoyle','salamander','inca-colossus'].includes(key)?'mineral':undefined;
  const art=key==='boar'?'beast':key==='jiangshi'?'jiangshi-original':key;
  return species(elite?'exp-elite-'+map+'-'+key:'exp-'+map+'-'+key,family,name,element,tone[element]??palettes.earth,culture,
    {art,collectionKey:key,archetype:ecologyArchetypes[key],impactMaterial,
      rangedAttack:rangedSpecies[key]?{name:rangedSpecies[key],elemental:key!=='dart-frog',range:elite?7.25:6.25}:undefined,aggro:elite||!['boar','frog','dart-frog','kappa'].includes(key)});
}

const mapLeaders={
  east:[
    ['鬼火引路王','priest','闇','east'],['荒山彘妖將','general','岩','east'],['東海蟹坊主','crab','潮','east',12],
    ['竹林天狗大將','general','風','east'],['朱門陰陽師','priest','冥','east'],['蘭納毒蠱王','warg','毒','southeast'],
    ['紅樹夜巡鬼','warg','闇','southeast'],['清符碎壇者','general','岩','east'],['蓬萊青蛟','drake','潮','east'],['鎮海夜叉王','general','亡靈','east',22],
  ],
  europe:[
    ['獨眼巨人庫克羅普斯','general','岩','greek',18],['白石棺武僧','general','冥','medieval'],['班西喪鐘使','priest','亡靈','celtic'],
    ['凱爾特黑湖水王','warg','潮','celtic'],['幽靈船長戴維','priest','亡靈','atlantic',28],['羅馬競技舊將','general','岩','medieval'],
    ['青銅巨像塔羅斯','general','岩','greek',42],['寒霜峽灣獵王','warg','冰','norse'],['冥河擺渡人','priest','冥','greek'],['無面船葬官','priest','亡靈','atlantic'],
  ],
  america:[
    ['羽蛇沼鱷西帕克特利','warg','潮','mexica',34],['雨林赤蛙王','crab','毒','maya'],['印加石階祖靈','general','岩','andes'],
    ['瑪雅曆刻大祭司','priest','火','maya'],['雙日黑曜石像','general','岩','mexica'],['金砂高地守門人','general','岩','andes'],
    ['黑曜石戰王蒙特蘇馬之影','general','火','mexica',44],['赤翼羽蛇守門獸','drake','火','maya'],['太陽階梯監誓官','priest','火','maya'],['熔煌金鉞戰靈','general','火','mexica'],
  ],
  abyss:[
    ['沉棺骸帆王','priest','亡靈','egypt'],['塞壬潮溝之母','priest','潮','greek'],['獅身人面像斯芬克斯','warg','土','egypt',48],
    ['青金聖甲王','crab','岩','egypt'],['深淵海蛇利維坦','drake','潮','norse',52],['薩卡拉冥泉守門人','priest','冥','egypt'],
    ['阿努比斯幽冥戰衛','general','冥','egypt'],['暗潮星眼魁首','priest','闇','norse'],['雙燈獄咒使','general','亡靈','egypt'],['萬神斷界先鋒','general','冥','egypt'],
  ],
};
const regionalLeaders={
  50:['tide-maw','九尾妖狐・玉藻前','warg',18,'火','east','tamamo','sovereign',1.12],
  100:['ghost-admiral','冥界死神男爵・薩麥迪','priest',34,'亡靈','atlantic','samedi','occult',1.15],
  150:['ash-drake','焚天羽蛇炎龍・魁札爾科亞特爾','drake',48,'火','mexica','quetzal','sovereign',1.18],
  195:['cerberus','冥界三頭地獄犬・刻耳柏洛斯','warg',66,'亡靈','greek','cerberus','sovereign',1.16],
};
const mapLeaderArt=(block,index)=>block==='east'&&index===2?'boss-small-crab':'map-'+block+'-'+index;
const moveNames={crab:['spike','礁甲刺擊'],warg:['pounce','猛獸橫襲'],general:['hammerfall','碎地重擊'],
  priest:['crownThorns','冥棘穿刺'],drake:['dragonClaw','巨翼橫斬']};
const bossArchetypes={crab:'bulwark',general:'bulwark',warg:'skirmisher',priest:'occult',drake:'sovereign'};
function expeditionLeader(id,name,family,level,element,culture,art,archetype=bossArchetypes[family],weight){
  return leader(id,name,family,level,element,culture,moveNames[family],
    [element==='火'?'flameBreath':'dirge',element==='火'?'祭壇焰息':'古印封咒'],{art,archetype,
      weight,behavior:id==='tide-maw'?'foxSovereign':undefined});
}

export const pantheonWorldBosses=Object.freeze([
  {id:'leviathan',name:'深海骸骨冥王・奧西里斯',level:70,element:'亡靈',familyKey:'drake',culture:'egypt',behavior:'abyssDragon',
    archetype:'sovereign',worldOrder:1,art:'boss-world-leviathan',sheet:'boss-world-leviathan',color:'#80e9ec',size:2.2,weight:1.13},
  {id:'yamata',name:'百鬼妖皇・八岐大蛇',level:70,element:'雷',familyKey:'drake',culture:'east',behavior:'yamata',
    archetype:'sovereign',worldOrder:2,art:'yamata',sheet:'boss-grand-drake-tempest',color:'#c2acff',size:2.2,weight:1.13},
  {id:'huitzilopochtli',name:'太陽神殿毀滅者・維齊洛波奇特利',level:70,element:'火',familyKey:'priest',culture:'mexica',behavior:'solarDestroyer',
    archetype:'sovereign',worldOrder:3,art:'huitzilopochtli',sheet:'boss-world-astral',color:'#ffc170',size:2.2,weight:1.13},
]);
export const pantheonBossFor=generation=>pantheonWorldBosses[(Math.max(1,generation??1)-1)%pantheonWorldBosses.length];

const registry={};
for(const block of worldBlocks){
  const pool=ecology[block.id];
  for(let offset=0;offset<50;offset++){
    const map=block.first+offset,id=worldMapId(map);
    const [minimum,maximum]=explorationLevels(map,block);
    const normal=Array.from({length:3},(_,i)=>localSpecies(pool.normal[(offset+i)%pool.normal.length],map));
    const elites=Array.from({length:offset%3===2?2:1},(_,i)=>({
      ...localSpecies(pool.elite[(offset+i)%pool.elite.length],map,true),
      level:maximum,move:i?'hammerfall':'spike',attack:i?'守界震擊':'巡境破擊',
    }));
    const zone={normal,elite:elites[0],elites};
    if(regularBossMap(map)){
      const priorMap=map===firstCampaignBossMap?15:map;
      const index=(priorMap-block.first+1)/5-1;
      const [name,family,element,culture,bossLevel]=mapLeaders[block.id][index];
      zone[MAP_BOSS]=expeditionLeader('exp-map-boss-'+priorMap,name,family,map===firstCampaignBossMap?bossLevel:Math.max(minimum,Math.min(maximum,bossLevel??maximum)),element,culture,mapLeaderArt(block.id,index));
    }
    if(regionalLeaders[map])zone[REGION_BOSS]=expeditionLeader(...regionalLeaders[map]);
    for(const tier of [MAP_BOSS,REGION_BOSS])if(zone[tier])zone[tier].mapNumber=map;
    if(map===worldMapCount)zone[WORLD_BOSS]=pantheonWorldBosses[0];
    registry[id]=zone;
  }
}
export const ZoneSpawnRegistry=Object.freeze(registry);
export const bossMapIds=Object.keys(registry).filter(id=>coreBossTiers.some(tier=>registry[id][tier]));
export const eliteSpeciesIds=Object.values(ZoneSpawnRegistry).flatMap(zone=>zone.elites.map(elite=>elite.id));
