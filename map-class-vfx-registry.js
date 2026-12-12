import { castMotionOf } from './map-hero-cast-motion.js';
import { skillBookTier } from './map-hero-skills.js';

const impactLooks={
  'greatsword-atk-1':'crystal','greatsword-atk-4':'steel','greatsword-atk-5':'crystal','greatsword-atk-7':'crystal',
  'samurai-atk-5':'steel','samurai-atk-6':'steel','samurai-atk-7':'ember',
  'knight-cast-3':'shadow','knight-cast-5':'steel','knight-cast-8':'ember',
  'berserker-atk-2':'ember','berserker-atk-4':'frost','berserker-atk-5':'steel','berserker-atk-7':'ember',
  'ninja-cast-2':'fireStar','ninja-cast-3':'shadow','ninja-cast-4':'shadow','ninja-cast-5':'shadow','ninja-cast-7':'shadow','ninja-cast-10':'shadow',
  'archer-cast-3':'arrowRain','archer-cast-6':'wind',
  'taoist-cast-1':'thunder','taoist-cast-4':'talisman','taoist-cast-5':'talisman','taoist-cast-6':'talisman','taoist-cast-8':'trigram',
  'hexer-cast-1':'boneSeal','hexer-cast-2':'poison','hexer-cast-4':'soulVortex','hexer-cast-6':'poison',
  'alchemist-cast-1':'acid','alchemist-cast-4':'crystal','alchemist-cast-6':'crystal',
  'mage-cast-1':'frost','mage-cast-2':'ember','mage-cast-4':'frost','mage-cast-5':'frost','mage-cast-6':'arcLance',
  'priest-cast-2':'holySeal','priest-cast-4':'holySeal',
};
const ultimateStops={'greatsword-atk-7':54,'samurai-atk-5':52,'samurai-atk-7':46,'mage-cast-1':56,'taoist-cast-1':54,'berserker-atk-7':58};
const elementalTones={
  fire:'#FF4500', lightning:'#00E5FF', frost:'#53AAFF', holy:'#FFC96A',
  talisman:'#FFB54D', shadow:'#B026FF', poison:'#79DB48',
};
export function energyTone(profile){
  if(!profile)return null;
  const {role,body,flavor,ground}=profile;
  if(role==='jester'||role==='greatsword'||role==='samurai'||role==='berserker'||role==='knight'&&['silverWall','lifeWall','shadowBind','shieldQuake','fang'].includes(flavor))return profile.tint;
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

const groups={
  knight:[
    ['shieldThrow','ring','#ffe07c','boomerang','金盾橢圓往返與金帶拖尾'],['dome','hex','#abe5ff','silverWall','立體銀藍塔盾力場與反擊六角波'],
    ['chains','hex','#b285e7','shadowBind','黑紫影刺與聖金鎖鏈定身'],['shout','ring','#ff9a65','taunt','多圈戰吼與紅色仇恨標記'],
    ['slam','hex','#b8eaff','shieldQuake','銀藍盾震與帶印記的紅銀重牙'],['dash','star','#ffe598','shieldDash','持盾前衝與金色殘影'],
    ['dome','hex','#a8ddff','lifeWall','銀藍六角板式護盾'],['blade','fault','#fc4453','fang','黑紅鋸齒巨型狂牙斬波'],
    ['shout','ring','#e8d38e','horn','號角擴音波與灰色虛弱箭頭'],['column','rosette','#ffe4a1','medic','金色急救光柱與上升十字'],
  ],
  ninja:[
    ['blink','smoke','#b49fff','shadowRush','低姿化影閃進與暗紫十字'],['kunai','ring','#ff8853','fire','火光手裏劍扇面及爆火'],
    ['decoy','smoke','#d5ccf8','wood','白煙、木替身與暗紫輪廓'],['ghost','ring','#b684f4','assassin','急速刺影與暗紫十字斬'],
    ['blink','smoke','#c18cf3','backstab','閃身交錯與背側紫色刃痕'],['kunai','ring','#a9ef98','shock','密集毒針扇面'],
    ['smoke','smoke','#b9a6d6','retreat','後撤煙幕與半透明遁形','stealth'],['kunai','ring','#9add88','venom','毒鏢飛行與暗綠毒光'],
    ['rage','smoke','#b4d8ff','wind','風遁氣流繞身','wind'],['ghost','ring','#d195ff','moon','三段月色影刃及落點十字'],
  ],
  archer:[
    ['arrow','ring','#bcf892','spiral','青金螺旋穿甲流光箭'],['net','net','#8ff5ad','snare','落地展開翠綠能量網'],
    ['rain','ring','#aaff99','falling','綠色預警與俯降箭雨'],['arrow','ring','#ffae63','blast','爆裂箭與橘色落點火星'],
    ['arrow','ring','#a9ffc1','swift','三支短間隔追風連矢'],['arrow','ring','#d5f58c','mark','高亮獵標穿心箭'],
    ['blink','wind','#94e8c6','archerStep','後撤風軌與弓手殘光'],['arrow','ice','#a6ecff','frost','冰磷箭與青藍霜尾'],
    ['orbit','wind','#daff9c','focus','弓弦聚焦與腳下風環','wind'],['orbit','wind','#94f5c9','haste','疾射風帶與環繞加速光','wind'],
  ],
  alchemist:[
    ['flask','pool','#a8f36b','acid','拋弧綠酸瓶、玻璃與冒泡酸池'],['spires','stone','#d2d5b2','petrify','三段岩脊與石化碎礦'],
    ['bubbles','hex','#9bf8cd','membrane','綠色護膜及細泡','membrane'],['flask','fault','#ff8063','redCrystal','赤紅晶瓶及連環爆裂'],
    ['flask','pool','#ff9953','fireBottle','赤紅火瓶拋物線與液火池'],['crystal','hex','#ce9cfa','purpleCrystal','紫晶連鎖頂起並爆碎'],
    ['bubbles','ring','#83d8ff','speed','仰飲藍劑及加速氣泡','bubbles'],['flask','pool','#be8be9','sticky','紫瓶液絲與冒泡黏滯池'],
    ['rage','hex','#ffd08e','catalysis','琥珀鍊成回路與催化火星'],['bubbles','ring','#a7f6a0','mend','回生氣泡與上升治療微光'],
  ],
  mage:[
    ['blizzard','ice','#99e7ff','snow','幾何冰陣、暴雪飛降及冰晶破碎'],['meteor','fault','#ff885b','fallingStar','紅色預警陣與三顆拖焰隕石'],
    ['lightning','hex','#b0caff','chain','最多五個實際命中點的折線跳雷'],['ring','ice','#a7eeff','freeze','藍色冰陣與向外擴展冰環'],
    ['ice','ice','#a0f4ff','icicle','直線穿刺冰錐與霜星拖尾'],['lightning','hex','#a2ddff','lance','直線蒼雷槍'],
    ['orbit','hex','#91daff','returnMana','向法杖及身體匯聚的藍色星屑'],['dual','ice','#d8b4ff','duplex','冰藍與熔紅法陣及兩段元素星爆'],
    ['ward','hex','#84cfff','honeyArcane','亮藍六邊蜂巢魔力屏障','arcane'],['orbit','hex','#aaccff','elementAttune','元素專注的星芒環及雙色光點','arcane'],
  ],
  priest:[
    ['column','rosette','#fff0b7','cure','金色治癒柱、羽毛與十字'],['column','rosette','#fff3c2','exorcism','花窗聖域與亡靈金火'],
    ['ward','rosette','#ffdf94','veil','金色聖幕與受擊光紋','holy'],['column','star','#fff7ca','judgment','粗白金審判柱與照地十字'],
    ['spear','star','#fff8d8','holySpear','純白聖矛與穿透光線'],['column','rosette','#ffe69b','ruling','金白花窗裁定與聖火'],
    ['column','rosette','#fff0ac','prayer','數次溫暖光脈及飄落羽毛'],['orbit','rosette','#ffdc81','encourage','聖言金光與祝福十字','holy'],
    ['column','water','#fff8d7','cleanse','金光恢復與淨化白波'],['bell','star','#ffe499','morning','半透明晨鐘與金色音波'],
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
  archer:['arrow','wind','#96ffb2','aim','翠綠風壓流光箭'],
  alchemist:['flask','pool','#9ff2b0','throw','旋轉拋物瓶、彩液及玻璃'],
  mage:['ice','ice','#adf2ff','thrust','星屑銳冰晶和命中冰霧'],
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
const entries=Object.freeze(Object.fromEntries([
  ...[['samurai',samuraiProfiles],['greatsword',greatswordProfiles],['berserker',berserkerProfiles],['jester',jesterProfiles]].flatMap(([role,profiles])=>
    Object.entries(profiles).flatMap(([kind,list])=>list.map(([body,ground,tint,flavor,label,persist],index)=>{
      const id=role+'-'+kind+'-'+(index+1);
      return [id,Object.freeze({id,role,body,ground,tint,flavor,glow:label,label,persist,clip:castMotionOf(role,{id}),...contactLook(role,id,body,flavor)})];
    }))),
  ...Object.entries(groups).flatMap(([role,list])=>list.map(([body,ground,tint,flavor,label,persist],index)=>{
    const id=role+'-cast-'+(index+1);
    return [id,Object.freeze({id,role,body,ground,glow:label,tint,flavor,clip:castMotionOf(role,{id}),persist,label,
      ...contactLook(role,id,body,flavor)})];
  })),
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

