import { castMotionOf } from './map-hero-cast-motion.js';
import { skillBookTier } from './map-hero-skills.js';

const impactLooks={
  'greatsword-cast-1':'steel','greatsword-cast-2':'steel','greatsword-cast-4':'ember',
  'samurai-cast-1':'steel','samurai-cast-2':'steel','samurai-cast-3':'steel',
  'knight-cast-3':'holyChains','knight-cast-5':'holySeal','knight-cast-8':'holySeal',
  'berserker-cast-2':'thunder','berserker-cast-3':'ember','berserker-cast-5':'thunder','berserker-cast-6':'thunder',
  'ninja-cast-2':'fireStar','ninja-cast-3':'shadow','ninja-cast-4':'shadow','ninja-cast-5':'shadow','ninja-cast-7':'shadow','ninja-cast-10':'shadow',
  'archer-cast-3':'arrowRain','archer-cast-6':'wind',
  'taoist-cast-1':'thunder','taoist-cast-4':'talisman','taoist-cast-5':'talisman','taoist-cast-6':'talisman','taoist-cast-8':'trigram',
  'hexer-cast-1':'boneSeal','hexer-cast-2':'poison','hexer-cast-4':'soulVortex','hexer-cast-6':'poison',
  'alchemist-cast-1':'acid','alchemist-cast-4':'crystal','alchemist-cast-6':'crystal',
  'mage-cast-1':'frost','mage-cast-2':'ember','mage-cast-4':'frost','mage-cast-5':'frost','mage-cast-6':'arcLance',
  'priest-cast-2':'holySeal','priest-cast-4':'holySeal',
};
const ultimateStops={'samurai-cast-1':52,'samurai-cast-3':46,'mage-cast-1':56,'taoist-cast-1':54,'berserker-cast-3':58};
const elementalTones={
  fire:'#FF4500', lightning:'#00E5FF', frost:'#53AAFF', holy:'#FFC96A',
  talisman:'#FFB54D', shadow:'#B026FF', poison:'#79DB48',
};
export function energyTone(profile){
  if(!profile)return null;
  const {role,body,flavor,ground}=profile;
  if(role==='samurai')return profile.tint;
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
  const tier=skillBookTier(role,{id});
  const stop=ultimateStops[id]??(tier==='signature'?48:0);
  const power=stop?3:tier==='advanced'?2:tier==='intermediate'?1:0;
  return {impact:impactLooks[id],stop,power,
    echoes:flavor==='iai'?6:body==='dash'||body==='ghost'?5:body==='blink'||body==='decoy'?4:0};
}

const groups={
  greatsword:[
    ['blade','fault','#ff734d','redArc','赤紅厚刃與暈眩火星'],['dash','fault','#ff634f','redRush','赤紅直線劍氣與疾衝殘影'],
    ['ring','ring','#ff8c57','wideGuard','環形反身劍氣'],['slam','fault','#ff7046','fallingBlade','放射熔岩裂縫與落地氣浪'],
    ['fracture','fault','#ff6f54','vertical','垂直劈斬與破甲十字裂痕'],['fireArc','wind','#ffc480','wave','金色新月劍氣與外擴衝擊波'],
    ['ward','stone','#ffc170','rockGuard','赤金岩盾架勢'],['fracture','fault','#ff5960','diagonal','斜斬與紅色易傷裂痕'],
    ['rage','fault','#ff6e42','edgeCharge','劍身蓄力與上升戰意'],['ward','stone','#ff9b52','lastStand','赤金岩盾與回生光點'],
  ],
  samurai:[
    ['blade','ring','#ff4668','nine','九道緋紅與暗紫交錯月牙及血櫻'],['dash','ring','#ff526e','iai','黑紅居合一閃與紫焰殘影'],
    ['fracture','fault','#eb4163','vertical','八相重劈與紫紅裂痕'],['fireArc','wind','#cb52d4','waves','三道黑紫緋紅真空刀氣'],
    ['blade','ring','#f75d7c','returnBlade','燕返交叉妖刀月牙'],['fireLine','fault','#ff4b6b','fang','貫心直刺與暗紫火線'],
    ['rage','ring','#e54e80','sakura','血櫻繞刃','sakura'],['ward','water','#b654cb','parry','心眼彈反'],
    ['fireArc','fault','#f9464f','fireCrescent','緋紅業火與暗紫月牙'],['ward','water','#bd739e','calm','回復法力與淨化光波'],
  ],
  knight:[
    ['shieldThrow','ring','#ffe07c','boomerang','金盾橢圓往返與金帶拖尾'],['dome','hex','#ffe183','bastion','蜂巢半罩與三面公轉金盾','dome'],
    ['chains','star','#ffd886','hook','最多十道金鉤鏈與拉回'],['shout','ring','#ff9a65','taunt','多圈戰吼與紅色仇恨標記'],
    ['slam','star','#ffdf82','shieldQuake','六芒星震地與反震火花'],['dash','star','#ffe598','shieldDash','持盾前衝與金色殘影'],
    ['dome','hex','#ffd385','oath','三盾環繞與金色蜂巢護壁','dome'],['ring','star','#fff4af','holyCounter','六芒聖印與放射金色反震'],
    ['shout','ring','#e8d38e','horn','號角擴音波與灰色虛弱箭頭'],['column','rosette','#ffe4a1','medic','金色急救光柱與上升十字'],
  ],
  berserker:[
    ['hammer','fault','#ff632d','dualSlam','躍起雙槌砸地及熔岩十字'],['lightning','fault','#bad5ff','doubleThunder','雙道垂直雷槌'],
    ['hammer','fault','#ff7338','eighteen','十八段交替爆破與碎石'],['lightning','fault','#ffe398','fiveThunder','五道前方落雷'],
    ['dash','fault','#ffe395','titan','雷光雙錘衝撞'],['slam','fault','#ff8149','titan','落地擴散多重熔岩氣浪'],
    ['rage','fault','#f05b48','blood','暗赤血焰與脈動血環','blood'],['whirl','fault','#ff5337','vortex','赤紅旋槌錘影龍捲'],
    ['ward','hex','#a8d2ff','thunderWard','電弧護脈與雷紋盾片','electric'],['drain','ring','#f5656c','life','重槌引出回血的紅色靈脈'],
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
  greatsword:['blade','fault','#ff8654','sweep','150 度厚重橘紅半月與火星'],
  samurai:['blade','ring','#f94b67','draw','居合妖刀三連擊與血櫻'],
  knight:['blade','star','#fff0b3','thrust','白金短斬與碎金火星'],
  taoist:['talisman','rune','#ffd072','throw','金色飛符與符光餘燼'],
  hexer:['skull','rune','#c47de8','curse','暗紫頭骨怨靈飛霧'],
  berserker:['hammer','fault','#ff9c4d','chop','交替雙槌氣浪和飛石'],
  ninja:['blade','smoke','#ba7fe8','thrust','反手連刺與紫黑火花'],
  archer:['arrow','wind','#96ffb2','aim','翠綠風壓流光箭'],
  alchemist:['flask','pool','#9ff2b0','throw','旋轉拋物瓶、彩液及玻璃'],
  mage:['ice','ice','#adf2ff','thrust','星屑銳冰晶和命中冰霧'],
  priest:['orb','rosette','#fff2cf','prayer','乳白金色聖球與十字星光'],
};

const entries=Object.freeze(Object.fromEntries([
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

