import { castMotionOf } from './map-hero-cast-motion.js';
import { skillBookTier } from './map-hero-skills.js';

const impactLooks={
  'greatsword-atk-1':'crystal','greatsword-atk-4':'steel','greatsword-atk-5':'crystal','greatsword-atk-7':'crystal',
  'samurai-atk-5':'steel','samurai-atk-6':'steel','samurai-atk-7':'ember',
  'knight-atk-1':'steel','knight-atk-2':'shadow','knight-atk-3':'steel','knight-atk-5':'steel','knight-atk-7':'ember',
  'berserker-atk-2':'ember','berserker-atk-4':'frost','berserker-atk-5':'steel','berserker-atk-7':'ember',
  'ninja-atk-1':'thunder','ninja-atk-2':'fireStar','ninja-atk-3':'wind','ninja-atk-4':'shadow','ninja-atk-5':'shadow','ninja-atk-6':'poison','ninja-atk-7':'ember',
  'archer-atk-1':'steel','archer-atk-2':'ember','archer-atk-4':'wind','archer-atk-5':'steel','archer-atk-6':'frost','archer-atk-7':'arrowRain',
  'taoist-cast-1':'thunder','taoist-cast-4':'talisman','taoist-cast-5':'talisman','taoist-cast-6':'talisman','taoist-cast-8':'trigram',
  'hexer-cast-1':'boneSeal','hexer-cast-2':'poison','hexer-cast-4':'soulVortex','hexer-cast-6':'poison',
  'alchemist-atk-1':'steel','alchemist-atk-2':'fireStar','alchemist-atk-3':'steel','alchemist-atk-4':'acid','alchemist-atk-5':'crystal','alchemist-atk-6':'shadow','alchemist-atk-7':'thunder',
  'mage-atk-1':'arcLance','mage-atk-2':'frost','mage-atk-3':'thunder','mage-atk-4':'ember','mage-atk-7':'ember',
  'priest-atk-1':'holySeal','priest-atk-2':'holySeal','priest-atk-3':'arcLance','priest-atk-5':'holySeal','priest-atk-7':'holySeal',
};
const ultimateStops={'greatsword-atk-7':54,'samurai-atk-5':52,'samurai-atk-7':46,'mage-atk-7':56,'taoist-cast-1':54,'berserker-atk-7':58};
const elementalTones={
  fire:'#FF4500', lightning:'#00E5FF', frost:'#53AAFF', holy:'#FFC96A',
  talisman:'#FFB54D', shadow:'#B026FF', poison:'#79DB48',
};
export function energyTone(profile){
  if(!profile)return null;
  const {role,body,flavor,ground}=profile;
  if(role==='priest'||role==='archer'||role==='alchemist'||role==='ninja'||role==='mage'||role==='jester'||role==='greatsword'||role==='samurai'||role==='berserker'||role==='knight')return profile.tint;
  const type=body==='storm'||body==='lightning'||['shock','thunderWard','returnHammer','titan'].includes(flavor)?'lightning':
    body==='ice'||body==='blizzard'||ground==='ice'||flavor==='frost'||body==='dual'?'frost':
    body==='meteor'||['fire','fireBottle','fireSword','blast','fallingStar','redCrystal','dualSlam','eighteen','fallingBlade'].includes(flavor)||
      ['fireArc','fireLine','phoenix'].includes(body)?'fire':
    role==='priest'||role==='knight'?'holy':role==='taoist'?'talisman':
    role==='hexer'||role==='ninja'?(body==='toxin'||body==='swarm'||flavor==='venom'?'poison':'shadow'):
    role==='mage'?'frost':null;
  return elementalTones[type]??null;
}
function contactLook(role,id,body,flavor){
  const tier=skillBookTier(role,{id,category:id.includes('-sup-')?'support':'attack'});
  const stop=ultimateStops[id]??(tier==='signature'?48:0);
  const power=stop?3:tier==='advanced'?2:tier==='intermediate'?1:0;
  return {impact:impactLooks[id],stop,power,
    echoes:flavor==='iai'?6:flavor==='eight'?6:body==='dash'||body==='ghost'?5:body==='blink'||body==='decoy'?4:0};
}

const knightProfiles={
  atk:[
    ['shieldThrow','ring','#abe5ff','silverThrow','旋轉黑銀塔盾與折返彈道'],
    ['chains','hex','#b285e7','shadowBind','黑紫影刺與聖金鎖鏈定身'],
    ['slam','hex','#b8eaff','shieldQuake','六角盾震與印記重牙'],
    ['dash','star','#b8eaff','ironRush','低身盾衝與鋼鐵殘影'],
    ['blade','star','#e4f5ff','silverCross','銀色盾推與紅銀十字長劍斬'],
    ['blade','ring','#a8ddff','silverStorm','三波交錯的銀藍劍盾風暴'],
    ['blade','fault','#fc4453','fang','黑紅鋸齒巨型狂牙斬波'],
  ],
  sup:[
    ['dome','hex','#abe5ff','silverWall','銀藍塔盾力場與反擊六角波'],
    ['dome','hex','#a8ddff','lifeWall','銀藍六角板式護盾'],
    ['shout','ring','#ff9a65','taunt','戰吼與紅色仇恨標記'],
    ['shout','ring','#e8d38e','horn','號角音波與虛弱箭頭'],
    ['column','rosette','#ffe4a1','medic','金色急救光柱與十字星'],
    ['orbit','wind','#b8eaff','shieldStep','銀白戰步與淡藍護踝流光','wind'],
    ['dome','hex','#9cceff','silverWall','展開鋼鐵六角聖域'],
  ],
};

const legacy={
  taoist:['storm','corpse','spirits','sealRay','binding','peach','petOrder','trigrams','ward','restore'],
  hexer:['skull','toxin','chains','rupture','boneRot','swarm','ward','drain','chains','inhale'],
};
const legacyGround={
  storm:'八卦雷陣',corpse:'兩座破土符門',spirits:'屍影八卦陣',sealRay:'飛符聚氣地印',
  binding:'定身符陣',peach:'桃木破煞落點',petOrder:'敕令法印',trigrams:'旋轉太極八卦',
  ward:'護身金印及借魂護印',restore:'清符回元陣',skull:'骨印落點',toxin:'墨綠銅缽毒霧',
  chains:'紫色縛魂陣',rupture:'骷髏衝擊波落點',boneRot:'蝕骨咒印',
  swarm:'貼地蠱群',drain:'汲魂落點',inhale:'黑缽回息地印',
};
const legacyBody={
  storm:'逐段落雷',corpse:'清裝殭屍破土',spirits:'十一道屍影',sealRay:'金紅飛符',binding:'黃符與符文定身',
  peach:'桃木劍符光',petOrder:'使魔敕印',trigrams:'八卦鎮煞符光',ward:'護體印記',restore:'回流靈氣',
  skull:'骷髏骨印飛光',toxin:'銅缽毒氣與蠱光',chains:'環形咒鏈',rupture:'魂印引爆',boneRot:'暗紅蝕骨頭印',
  swarm:'野地蠱蟲',drain:'血紅汲魂束',inhale:'光流入缽',
};
const legacyColors={storm:'#a7dbff',corpse:'#83e4a1',spirits:'#a5e6a2',sealRay:'#ffbe57',binding:'#ffe095',
  peach:'#ffb677',petOrder:'#f4c86b',trigrams:'#fff0a2',ward:'#ffe08b',restore:'#a8f7e2',skull:'#f691bf',
  toxin:'#a0e951',chains:'#b080ff',rupture:'#e5a2ff',boneRot:'#dd84dc',swarm:'#a9e35c',drain:'#ff719c',inhale:'#bf97ff'};
const basics={
  jester:['cards','ring','#ef8cd7','throw','四花色念氣飛牌'],
  greatsword:['blade','fault','#a5edf7','sweep','右向橫掃、反手斜撩與青藍金白下劈'],
  samurai:['blade','ring','#ff3b5c','draw','二天一流，緋紅太刀、暗紫脇差與交叉十字刀浪'],
  knight:['blade','star','#fff0b3','thrust','白金短斬與碎金火星'],
  taoist:['talisman','rune','#ffd072','throw','金色飛符與符光餘燼'],
  hexer:['skull','rune','#c47de8','curse','暗紫頭骨怨靈飛霧'],
  berserker:['blade','fault','#ff9c4d','sweep','左斧橫掃、右斧斜劈、金紅交叉重斬'],
  ninja:['blade','smoke','#ba7fe8','thrust','反手連刺與紫黑火花'],
  archer:['arrow','wind','#a0dbff','aim','弓弦投影藍白劍矢和赤金螺旋軌跡'],
  alchemist:['flask','pool','#9ff2b0','throw','旋轉拋物瓶、彩液及玻璃'],
  mage:['beam','hex','#d8f1ff','aim','白金天藍瞬發魔力束'],
  priest:['orb','rosette','#fff2cf','prayer','乳白金色聖球與十字星光'],
};


const samuraiProfiles={
  atk:[
    ['blade','ring','#ff3b5c','fireMelee','雙月交叉刀痕'],
    ['dash','fault','#9d4edd','fangMelee','雙牙瞬刺與紫電破綻'],
    ['whirl','ring','#ff5276','shuraSpin','血櫻旋風與環形刀刃'],
    ['blade','fault','#b074f6','duetMelee','紫電先斬與紅蓮後劈'],
    ['blade','ring','#fb4568','eight','八方交替閃斬與血櫻'],
    ['dash','ring','#ff3b5c','iai','紅紫雙龍居合'],
    ['blade','fault','#9d4edd','shuraSeal','腳下鬼陣與雙刀炸裂'],
  ],
  sup:[
    ['ward','water','#b654cb','parry','交架與彈反火花'],
    ['rage','ring','#e54e80','sakura','血櫻妖火','sakura'],
    ['ward','smoke','#b697ff','shadowStep','紫焰疾行'],
    ['rage','ring','#db557f','bladeLeech','赤紫刀銘','sakura'],
    ['ward','water','#bd739e','calm','調息與淨化光'],
    ['shout','ring','#a961cf','demonCry','修羅威嚇擴散波'],
    ['ward','ring','#e2ab70','ironSpirit','金剛護身幽光'],
  ],
};

const greatswordProfiles={
  atk:[
    ['blade','ring','#92ecff','crystalGlyph','三段青金交錯劍印'],
    ['dash','fault','#91f2e7','crystalThrust','掠地衝鋒與交替重斬'],
    ['whirl','ring','#8de1ee','crystalSpin','迴旋青藍刀幕與白金外緣'],
    ['fracture','fault','#a5eeff','crystalRise','垂直昇龍劍芒與碎甲'],
    ['slam','fault','#81daf5','crystalChop','青藍落地震波與碎石'],
    ['blade','fault','#a5eafd','crystalPressure','青藍重壓與收束金刃'],
    ['blade','ring','#8cf6ff','crystalOrbit','八道近身交錯刀痕與終擊光柱'],
  ],
  sup:[
    ['ward','hex','#a3e6f6','crystalGuard','銀青折面架勢','arcane'],
    ['rage','ring','#a1fae3','crystalCharge','綠藍晶石充能與金白上升光帶','arcane'],
    ['orbit','wind','#98ecff','crystalHaste','青藍流線與疾行碎光','wind'],
    ['shout','ring','#b2f5ff','crystalRoar','青白戰吼震波'],
    ['column','water','#c8fafa','crystalHeal','淺青回生光與金白淨化環'],
    ['ward','hex','#82d9ff','crystalReflect','青藍能量屏障與反震光紋','arcane'],
    ['ward','hex','#d3f7f2','crystalStand','疊加青藍晶面與金白護體光','arcane'],
  ],
};
const berserkerProfiles={
  atk:[
    ['blade','fault','#ff9354','axeCross','暗赤雙斧交叉刃痕'],
    ['whirl','ring','#f9804f','axeChain','黑紅火鏈向外展開再收束'],
    ['dash','fault','#ffb05c','axeRush','頂肩衝鋒與金紅雙斧'],
    ['slam','ice','#a4dffb','axeFrost','冰藍裂地與金雷震波'],
    ['blade','ring','#ff7b82','axeDrain','赤色血氣回流'],
    ['blade','fault','#ff9262','axeFlurry','左右交替的五段重斧'],
    ['slam','fault','#ffa75f','axeJudgment','金焰交織的雙斧落地爆發'],
  ],
  sup:[
    ['ward','hex','#ff985c','axeGuard','猩紅戰紋與護身火環','blood'],
    ['rage','ring','#ffa557','axePower','金紅怒火與餘燼','blood'],
    ['orbit','wind','#ffcc8a','axeHaste','近地金焰氣流','wind'],
    ['shout','ring','#ff8463','axeRoar','暗紅多重戰吼震波'],
    ['column','rosette','#ff8880','axeHeal','浴血回生光柱'],
    ['ward','hex','#f49763','axeReflect','環身鎖鏈反震護盾','blood'],
    ['ward','hex','#ffd08e','axeStand','熾金霸體護盾','arcane'],
  ],
};
const jesterProfiles={
  atk:[
    ['cards','ring','#ef8cd7','threeSuits','念氣扇形飛牌'],['cardThread','ring','#bd92fa','tether','伸縮念絲與側移'],
    ['cardScythe','ring','#a573f6','scythe','輪盤二號・巨鐮'],['cardRifle','ring','#e0b7ff','rifle','輪盤四號・魔導步槍'],
    ['cardHammer','ring','#ed90e1','wheelHammer','輪盤三號・重錘'],['cards','ring','#f979b7','rebound','連環彈射鬼牌'],
    ['cardRain','rosette','#de81ec','finale','紫紅撲克雨'],
  ],
  sup:[
    ['cardDecoy','smoke','#f8a4ca','paperDouble','撲克替身'],['cardThread','ring','#d997ef','empower','念絲強化','wind'],
    ['cardDecoy','wind','#cc8df5','dance','紫紅身法殘影','wind'],['cardWheel','ring','#eea6bc','lucky','幸運輪盤'],
    ['column','rosette','#ffe2c2','bouquet','魔術花束'],['cardThread','net','#da92f5','silkenNet','持續念氣蛛網'],
    ['cardWheel','ring','#e4a6ff','cardWard','旋轉撲克護盾','cards'],
  ],
};
const mageProfiles={
  atk:[
    ['beam','hex','#e4f5ff','astralBeam','白金貫穿光束'],
    ['blizzard','ice','#9ce4ff','snow','三波定身暴風雪'],
    ['lightning','hex','#f2d171','chain','黑金連鎖跳雷'],
    ['orbit','fault','#f17a68','astralLava','深紅業火柱'],
    ['orbit','hex','#c3a1fb','astralGravity','收束重力星環'],
    ['orb','hex','#a9dcff','astralVolley','六面法陣與複合飛彈'],
    ['meteor','hex','#b5d1ff','fallingStar','三重法陣與三顆隕星'],
  ],
  sup:[
    ['ward','hex','#b4e6ff','astralWall','六角晶體防禦結界','astralWall'],
    ['orbit','hex','#ffe4a0','astralField','奧術超載星軌','arcane'],
    ['orbit','hex','#a5dcff','astralField','法力湧泉星屑'],
    ['orbit','wind','#b7d8ff','astralField','輕盈星步','wind'],
    ['ring','ice','#a5e9ff','freeze','極寒定身冰環'],
    ['ward','hex','#d0edff','astralWall','奧術吸收護盾','astralWall'],
    ['orbit','hex','#fff0bc','astralField','固定位置的魔力共鳴陣'],
  ],
};
const ninjaProfiles={
  atk:[
    ['dash','fault','#b4ebff','chakraLance','掌心藍白雷切與交錯電弧'],
    ['fireArc','ring','#ff8e58','chakraFireball','火遁焰尾、火球爆震'],
    ['kunai','wind','#b8fff2','chakraShuriken','四刃風暴手裏劍'],
    ['blink','star','#ffd781','chakraBlink','術式金光與背側雙弧'],
    ['ghost','smoke','#d0a0ff','chakraClones','四面影分身交錯連斬'],
    ['kunai','ring','#a4ef8d','chakraNeedles','三波翠綠千本雨'],
    ['dash','fault','#fc666e','chakraTiger','猩紅猛虎與紫黑火柱'],
  ],
  sup:[
    ['decoy','smoke','#b4ebff','chakraDecoy','木樁替身與白煙'],
    ['rage','wind','#7af5b1','chakraGate','開門疾風氣浪','wind'],
    ['ward','star','#ff7376','chakraEye','紅色勾玉輪廓'],
    ['column','water','#a6ffe0','chakraRenew','青白查克拉回流'],
    ['smoke','smoke','#d0a0ff','chakraMist','暗紫潛行煙幕','stealth'],
    ['ghost','ring','#ebc486','chakraHounds','四方忍犬與束縛陣'],
    ['ward','hex','#d0a0ff','chakraArmor','紫金查克拉骨架護盾'],
  ],
};
const alchemistProfiles={
  atk:[
    ['spires','stone','#8cddff','alchemySpire','拍掌與按地後逐段鍊成三道岩柱'],
    ['column','hex','#ff9762','alchemyFire','響指引爆橘紅螺旋火柱'],
    ['blade','ring','#d2ecff','alchemyBlade','機械鎧雙刃近身斬'],
    ['flask','pool','#90f6a7','alchemyAcid','王水飛瓶與綠色酸蝕鍊成陣'],
    ['flask','hex','#8cddff','alchemyCannon','龍首石砲三連發'],
    ['ward','pool','#bd93ea','alchemyTar','紫黑泥沼與拘束刻線'],
    ['column','hex','#fa6380','alchemyNova','賢者之石四段紅藍雙色雷暴'],
  ],
  sup:[
    ['ward','hex','#8cddff','alchemyCarbon','碳纖維護甲石片','membrane'],
    ['rage','hex','#fa6380','alchemyCatalyst','紅藍等價交換法陣','membrane'],
    ['bubbles','ring','#90f6a7','alchemyTonic','藥劑加速光紋','bubbles'],
    ['spires','hex','#8cddff','alchemyWall','拍掌按地後升起鋼鐵牆','membrane'],
    ['column','hex','#aaffdc','alchemyRenew','再生靈藥與淨化刻線'],
    ['column','hex','#8cddff','alchemyCircuit','手心電弧與回魔鍊成環'],
    ['ward','hex','#bbd9fa','alchemyArmor','機械鎧保護法陣','membrane'],
  ],
};

const archerProfiles={
  atk:[
    ['arrow','ring','#91d9ff','projectionSpiral','藍白螺旋大劍貫穿直線'],
    ['arrow','ring','#f9777f','projectionHound','沿兩道赤紅曲線追蹤的劍矢'],
    ['arrow','wind','#ffca8d','projectionMeteor','五發接續投影的流星劍矢'],
    ['net','net','#91d9ff','projectionNet','落地展開青藍交錯束縛網'],
    ['blade','star','#ffca8d','projectionTwin','黑白雙刀三連與後躍退場'],
    ['ice','ice','#91d9ff','projectionFrost','穿透劍矢與擴散冰晶'],
    ['rain','star','#ffca8d','projectionRain','七波名劍轟炸與燃燒齒輪'],
  ],
  sup:[
    ['blink','wind','#91d9ff','projectionEscape','後躍與青藍空間殘光'],
    ['orbit','ring','#ffca8d','projectionSight','鷹眼集中金線'],
    ['orbit','wind','#91d9ff','projectionWind','疾風加速藍光','wind'],
    ['ward','rosette','#f0a4fc','projectionPetals','七重粉紫花瓣盾','projectionPetals'],
    ['column','ring','#9bf8cf','projectionRenew','甘露治療和淨化光環'],
    ['orbit','star','#ffca8d','projectionSnipe','金色魔弓鎖定環','wind'],
    ['orbit','wind','#91d9ff','projectionFootwork','淡藍幻影與免控環','wind'],
  ],
};

const priestProfiles={
  atk:[
    ['column','rosette','#fff0ae','seraphJudgment','垂直落下的白金晨星柱'],
    ['column','rosette','#fff0ae','seraphConsecrate','三節蓮瓣發光的灼燒聖域'],
    ['spear','star','#b9e9ff','seraphLance','纏繞冰白螺旋的穿透聖槍'],
    ['column','rosette','#fff0ae','seraphPulse','花窗鎏金脈衝'],
    ['bell','star','#fff0ae','seraphBell','黃金鐘擺及擴散音波'],
    ['arrow','star','#b9e9ff','seraphFeathers','七道白金發光羽刃'],
    ['column','rosette','#fff0ae','seraphFinal','四道太陽聖光柱及審判星芒'],
  ],
  sup:[
    ['column','rosette','#d8ffce','seraphHeal','金綠色團體沐浴與淨化光點'],
    ['ward','hex','#b9e9ff','seraphShield','白金十字盾及藍色外框','seraphShield'],
    ['orbit','rosette','#fff0ae','seraphPrayer','祈禱聖典及金色祝福','holy'],
    ['column','rosette','#d8ffce','seraphSpring','流動的翠金生命之泉','holy'],
    ['column','rosette','#b9e9ff','seraphPurify','淨化星環與銀藍回魔光'],
    ['orbit','wind','#b9e9ff','seraphStride','羽步移動的白金光環','wind'],
    ['ward','hex','#fff0ae','seraphMiracle','免死刻印及白金結界','seraphShield'],
  ],
};

const entries=Object.freeze(Object.fromEntries([
  ...[['samurai',samuraiProfiles],['greatsword',greatswordProfiles],['berserker',berserkerProfiles],['jester',jesterProfiles],['mage',mageProfiles],['ninja',ninjaProfiles],['alchemist',alchemistProfiles],['archer',archerProfiles],['priest',priestProfiles],['knight',knightProfiles]].flatMap(([role,profiles])=>
    Object.entries(profiles).flatMap(([kind,list])=>list.map(([body,ground,tint,flavor,label,persist],index)=>{
      const id=role+'-'+kind+'-'+(index+1);
      return [id,Object.freeze({id,role,body,ground,tint,flavor,glow:label,label,persist,clip:castMotionOf(role,{id}),...contactLook(role,id,body,flavor)})];
    }))),
  ...Object.entries(legacy).flatMap(([role,list])=>list.map((body,index)=>{
    const id=role+'-cast-'+(index+1);
    return [id,Object.freeze({id,role,body,ground:legacyGround[body],glow:legacyBody[body]+'發光粒子',tint:legacyColors[body],
      clip:castMotionOf(role,{id}),label:legacyBody[body],legacy:true,...contactLook(role,id,body)})];
  })),
]));
const basicEntries=Object.freeze(Object.fromEntries(Object.entries(basics).map(([role,[body,ground,tint,clip,label]])=>
  [role,Object.freeze({id:role+'-basic',role,body,ground,tint,clip,label,glow:label,flavor:'basic'})])));
const skills=Object.freeze(Object.fromEntries(Object.values(entries).map(entry=>[entry.id,entry.body])));
export const ClassVFXRegistry=Object.freeze({
  entries,basicEntries,
  skill(id){return entries[id];},
  basic(role){return basicEntries[role];},
});
export const skillVFX=skills;

