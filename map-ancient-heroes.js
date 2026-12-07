import { MonsterTier,monsterTier } from './map-monster-tiers.js';
import { equipStatus,gearTemplate,itemEquipmentStats } from './map-equipment-system.js';

// Myth and history share this roster. Combat identities are original game mechanics.
export const ancientCanFight=mob=>Boolean(mob&&!mob.localRival&&!mob.escortBandit&&!mob.trainingDummy&&!mob.master&&
  [MonsterTier.NORMAL,MonsterTier.ELITE].includes(monsterTier(mob)));
const civilizations=[
  ['亞洲','關羽、呂布、趙雲、白起、織田信長、宮本武藏、本多忠勝、李舜臣、成吉思汗、花木蘭、項羽、韓信、岳飛、諸葛亮、周瑜、孫策、張飛、黃忠、馬超、孫尚香、穆桂英、李靖、秦瓊、尉遲敬德、李廣、霍去病、衛青、班超、戚繼光、鄭成功、武田信玄、上杉謙信、真田幸村、立花誾千代、巴御前、源義經、弁慶、北條時宗、伊達政宗、服部半藏、金庾信、廣開土王、乙支文德、陳興道、徵側、徵貳、阮惠、蘇利耶跋摩二世、札木合、速不台'],
  ['歐洲與地中海','亞歷山大大帝、凱撒大帝、列奧尼達、阿基里斯、聖女貞德、亞瑟王、蘭斯洛特、漢尼拔、拉格納、赫拉克勒斯、奧德修斯、赫克托耳、珀爾修斯、忒修斯、阿塔蘭塔、俄耳甫斯、美狄亞、狄奧墨得斯、貝奧武夫、齊格弗里德、布倫希爾德、羅蘭、查理曼、查理・馬特、西庇阿、斯巴達克斯、布狄卡、維欽托利、阿提拉、貝利撒留、納爾塞斯、巴西爾二世、艾爾熙德、理查一世、威廉・華勒斯、羅伯特・布魯斯、諾曼第威廉、哈拉爾三世、埃吉爾、埃里克紅鬍子、列夫・艾瑞克森、阿爾弗雷德大帝、敖德薩的奧莉加、斯維亞托斯拉夫、亞歷山大・涅夫斯基、西吉斯蒙德三世、揚・傑式卡、馬加什一世、米洛什・奧比利奇、斯坎德培'],
  ['美洲','蒙特蘇馬二世、帕卡爾大帝、阿塔瓦爾帕、瘋馬、坐牛、特庫姆塞、魁札爾科亞特爾、維齊洛波奇特利、伊斯特利爾索奇特爾一世、內薩瓦爾科約特爾、伊茲科瓦特爾、阿維索特爾、夸烏特莫克、奎特拉瓦克、特拉卡埃萊爾、奇馬爾波波卡、阿卡馬皮奇特利、阿克薩亞卡特爾、蒙特蘇馬一世、蒂索克、卡克・蒂利烏、盾豹三世、鳥豹四世、卡恩・巴蘭二世、煙美洲豹、六天女士、瓦克薩克拉洪・烏巴赫・卡威爾、瓦克・查納・卡威爾、尤克諾姆・琴二世、帕查庫特克、圖帕克・印卡・尤潘基、瓦伊納・卡帕克、瓦斯卡爾、曼科・印卡、魯米尼亞維、圖帕克・阿馬魯一世、曼科・卡帕克、瑪瑪・奧克略、勞塔羅、考波利坎、加爾瓦里諾、彭蒂亞克、約瑟夫酋長、傑羅尼莫、科奇斯、紅雲、薩卡加維亞、德卡納維達、海華沙、庫庫爾坎'],
  ['古埃及與近東','拉美西斯二世、圖坦卡門、居魯士大帝、吉爾伽美什、薩拉丁、克麗奧佩脫拉、哈特謝普蘇特、圖特摩斯三世、阿赫摩斯一世、塞提一世、娜芙蒂蒂、阿肯那頓、阿蒙霍特普三世、拉美西斯三世、納爾邁、左塞爾、伊姆霍特普、胡夫、斯尼夫魯、佩皮一世、門圖霍特普二世、塞努斯雷特三世、陶二世、卡摩斯、阿蒙尼姆赫特三世、塔哈爾卡、皮耶、荷魯斯、伊西斯、塞赫麥特、巴斯特、阿努比斯、奧西里斯、賽特、奈芙蒂斯、托特、恩奇都、伊南娜、恩美巴拉格西、烏爾納姆、漢摩拉比、薩爾貢、納拉姆辛、亞述巴尼拔、塞米拉米斯、尼布甲尼撒二世、大流士一世、薛西斯一世、阿爾達希爾一世、沙普爾一世'],
];
const archetypes=[
  ['前鋒','greatsword','破陣','突擊',1.34,.12,2],
  ['重裝護衛','knight','鐵壁','護持',1.22,.15,2],
  ['突騎統帥','samurai','疾襲','行軍',1.45,.10,3],
  ['精準射手','archer','穿雲','精準',1.30,.13,6],
  ['風暴使者','mage','引雷','元素',1.44,.11,6],
  ['戰地醫者','priest','回春','續戰',1.18,.16,5],
  ['符文祭司','taoist','破邪','鼓舞',1.38,.14,5],
  ['夜行斥候','ninja','影擊','奇襲',1.48,.09,3],
  ['攻城猛將','berserker','崩城','攻勢',1.43,.13,2],
  ['咒術統御','hexer','蝕陣','牽制',1.36,.12,5],
  ['軍械謀士','alchemist','震火','兵法',1.28,.15,5],
];
const signature={
  關羽:[0,'青龍破軍','義勇'],呂布:[8,'方天掃陣','飛將'],趙雲:[2,'白龍貫陣','白騎'],
  白起:[0,'合圍截擊','軍陣'],織田信長:[10,'三段齊射','整列'],宮本武藏:[2,'二天連斬','定心'],
  李舜臣:[3,'龜船齊射','海陣'],成吉思汗:[2,'草原合圍','騎射'],花木蘭:[1,'代父持戟','木蘭'],
  亞歷山大大帝:[2,'夥友騎隊衝陣','征途'],凱撒大帝:[1,'第十軍團盾陣','軍紀'],
  列奧尼達:[1,'溫泉關固守','山口'],阿基里斯:[0,'密爾彌冬重刺','迅猛'],聖女貞德:[5,'奧爾良戰旗','虔誠'],
  亞瑟王:[0,'湖光裁決','圓桌'],蘭斯洛特:[2,'湖騎突進','湖誓'],漢尼拔:[8,'坎尼合圍','雙翼'],
  蒙特蘇馬二世:[6,'太陽誓印','王城'],帕卡爾大帝:[4,'銘文星落','曆法'],阿塔瓦爾帕:[1,'安地斯守垣','高原'],
  瘋馬:[2,'草原反擊','奔馬'],坐牛:[6,'部族守望','同心'],特庫姆塞:[3,'聯盟交射','團結'],
  拉美西斯二世:[2,'卡疊石戰車','戰輪'],圖坦卡門:[6,'金面護符','守靈'],居魯士大帝:[3,'波斯王弓','寬宥'],
  吉爾伽美什:[8,'烏魯克巨擊','城壁'],薩拉丁:[2,'沙丘迴軍','鐵騎'],克麗奧佩脫拉:[9,'尼羅蛇印','王權'],
};
export const ancientHeroes=Object.freeze(civilizations.flatMap(([civilization,list],block)=>
  list.split('、').map((name,index)=>{
    const custom=signature[name];
    const [position,role,verb,boon,power,aura,range]=archetypes[custom?.[0]??(block*7+index)%archetypes.length];
    return Object.freeze({id:'ancient-'+(block*50+index+1),name,civilization,position,role,
      skill:custom?.[1]??name+'・'+verb,auraName:custom?.[2]??boon,
      power:power+(index%5)*.04,aura:aura+(index%3)*.01,range,guard:role==='knight'||role==='priest'});
  })));
const byId=new Map(ancientHeroes.map(hero=>[hero.id,hero]));
export const ancientHero=id=>byId.get(id);
export const ancientCooldownMs=10*24*3600*1000;
export const ancientLevel=hero=>Math.min(60,1+Math.floor(Math.sqrt((hero?.xp??0)/22)));
export const ancientMaxHp=hero=>155+ancientLevel(hero)*19;
export function ancientCanArm(hero,item){
  const profile=ancientHero(hero?.id), template=gearTemplate(item?.id);
  return Boolean(profile&&template?.slot==='weapon'&&item.uid&&item.durability!==0&&
    equipStatus(template,item,profile.role,ancientLevel(hero))==='success');
}
export function ancientArmament(hero,warehouse){
  const item=hero?.weaponUid&&warehouse?.find(stack=>stack.uid===hero.weaponUid);
  if(!ancientCanArm(hero,item))return null;
  const stats=itemEquipmentStats(item);
  return {uid:item.uid,power:Math.max(0,Math.round(Math.max(stats.attack??0,stats.magicAttack??0)*.35))};
}
const bounded=(n,max,fallback=0)=>Number.isFinite(n)?Math.min(max,Math.max(0,Math.floor(n))):fallback;
export function cleanAncientState(input){
  const row=input?.hero;
  const hero=ancientHero(row?.id)?{
    id:row.id,xp:bounded(row.xp,1e7),loyalty:bounded(row.loyalty,100,70),
    merit:bounded(row.merit,1e6),medal:bounded(row.medal,3),
    duty:row.duty==='guard'?'guard':'follow',guardSize:bounded(row.guardSize,20,12),
  }:null;
  if(hero){
    hero.hp=bounded(row.hp,ancientMaxHp(hero),ancientMaxHp(hero));
    if(typeof row.weaponUid==='string'&&row.weaponUid.length>0&&row.weaponUid.length<=96)hero.weaponUid=row.weaponUid;
  }
  return {hero,readyAt:bounded(input?.readyAt,Number.MAX_SAFE_INTEGER),reason:input?.reason==='desertion'?'desertion':input?.reason==='fallen'?'fallen':null};
}
export function settleAncient(state,now){
  if(!state.hero||state.hero.hp>0&&state.hero.loyalty>=30)return false;
  state.reason=state.hero.hp>0?'desertion':'fallen';
  state.hero=null;state.readyAt=now+ancientCooldownMs;
  return true;
}
export const ancientMedals=['銅星護衛','銀星統領','金星英傑'];
export function ancientOrder(state,action,wallet,now){
  settleAncient(state,now);
  const hero=state.hero;
  if(action.kind==='summon'){
    if(hero)return {status:'owned'};
    if(state.readyAt>now)return {status:'cooldown'};
    if(!ancientHero(action.id))return {status:'invalid'};
    Object.assign(state,cleanAncientState({hero:{id:action.id}}));return {status:'success',coins:0};
  }
  if(!hero)return {status:'missing'};
  if(action.kind==='duty'&&['follow','guard'].includes(action.duty)){
    hero.duty=action.duty;hero.guardSize=bounded(action.guardSize,20,hero.guardSize);return {status:'success',coins:0};
  }
  const medal=action.kind==='medal',cost=medal?90+hero.medal*80:action.kind==='gift'?85:0;
  if(!cost||medal&&(hero.medal>=3||hero.merit<6+hero.medal*5))return {status:'invalid'};
  if(wallet<cost)return {status:'funds'};
  if(medal){
    hero.merit-=6+hero.medal*5;hero.medal++;
  }
  hero.loyalty=Math.min(100,hero.loyalty+(medal?18+hero.medal*3:12));
  hero.hp=Math.min(ancientMaxHp(hero),hero.hp+36);
  return {status:'success',coins:cost};
}
