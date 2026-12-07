// New skills use the same ranges and cast/impact scheduler as the original four.
const buff=(type,value,duration)=>({buff:{type,value,duration},duration});
const weakness=(type,value,duration)=>({debuff:{type,value,duration}});
const poison=(factor,duration,color)=>({dot:{name:'咒毒',factor,duration,color}});
const gold='#ffe09b', steel='#bce6fb', red='#ff9b78', violet='#c5a3f5', green='#9ee58a', cyan='#92e7ee';
const row=(name,icon,kind,range,power,mp,cooldown,style,color,description,spec={})=>
  ({name,icon,kind,range,power,mp,cooldown,style,color,description:description+(spec.push||spec.pull?' 對地圖首領（三階）以上目標無效。':''),windup:350,...spec});
const passive=(name,icon,color,description,mods)=>({name,icon,color,description,mods});

export const extraSkills = {
  greatsword: [
    row('崩山直劈','sword','target',2.7,2.20,13,6200,'sundering',red,'破開敵人護甲；護甲抵扣減少 55%。',{armor:.45,windup:495}),
    row('破浪迴刃','arc','selfRing',0,1.45,12,7100,'circular',gold,'踏步回斬，擊退周圍普通怪。',{radius:3,push:1.15}),
    row('定嶽架勢','shield','self',0,0,10,8800,'bastion',gold,'架起大劍，五秒內承受傷害降低 30%。',buff('guard',.30,5000)),
    row('斷甲劍痕','quake','cone',3,1.15,14,8200,'sundering',steel,'扇形斬留下裂痕，五秒內使敵人承傷提高 20%。',{radius:3,...weakness('exposed',.20,5000)}),
    row('重鋒蓄勢','sword','self',0,0,18,12000,'emberCoat',red,'八秒內提高普攻與技能傷害 24%。',buff('power',.24,8000)),
    row('背水劍心','cross','self',0,0,16,13000,'bastion',gold,'立即恢復生命上限的 18%，並短暫減傷。',{heal:.18,...buff('guard',.22,3600)}),
  ],
  samurai: [
    row('燕返','arc','target',2.9,1.68,11,5300,'cleave',steel,'收刀返斬，對同一目標結算兩段命中。',{hits:2,windup:220}),
    row('焰牙突刺','rush','line',5.6,1.63,14,6600,'waves',red,'向前射出一線火刃，灼傷沿途目標。',{width:.7,...poison(.16,4000,red),dotStyle:'emberCoat'}),
    row('炎舞','fire','self',0,0,38,145000,'emberCoat',red,'火焰覆上武士刀，普攻和技能攻擊力提高 120%，持續兩分鐘。',buff('power',1.20,120000)),
    row('水月返步','dash','self',0,0,13,7700,'smoke',violet,'向敵人的反方向撤步 2.8 格，短暫迴避，並獲得 5 秒第二段加速（移速與攻速 +12%）。',{retreat:2.8,...buff('dodge',1,680),swiftStep:5000}),
    row('朱雀破空','fire','line',7,2.06,22,11800,'waves',red,'三道交錯火刃沿直線穿過敵人。',{width:1.2,hits:3,windup:515}),
    row('居合守心','shield','self',0,0,12,9900,'bastion',steel,'收刀穩住重心，四秒內減傷 28%。起手可彈反一次近身攻擊，靈巧延長判定窗口。',{...buff('guard',.28,4000),parry:true}),
  ],
  knight: [
    row('盾鋒震地','shield','cone',2.9,1.4,12,6200,'sundering',gold,'立盾猛推並使面前普通怪短暫失衡。',{radius:2.9,stagger:1100}),
    row('要塞步','dash','line',4.4,1.18,13,7300,'rush',steel,'持盾推進，沿途造成傷害並獲得短暫減傷。',{width:.94,advance:3.3,...buff('guard',.27,2600)}),
    row('壁壘誓約','shield','self',0,0,15,11000,'bastion',gold,'七秒內基礎減傷 32%，精神會強化護體光環。',{aura:true,...buff('guard',.32,7000)}),
    row('反震聖印','sun','selfRing',0,1.48,18,9400,'holyNova',gold,'擴散聖印並震退普通怪，對亡靈傷害提高。',{radius:3.2,push:1.1,holy:1.3}),
    row('守護號角','voice','selfRing',0,0,15,10700,'shout',steel,'使周圍敵人的攻擊力基礎降低 21%，維持六秒。精神強化削弱效果與範圍。',{radius:4.8,cap:10,aura:true,...weakness('weaken',.21,6000)}),
    row('軍魂急救','cross','self',0,0,14,11000,'heal',gold,'持盾調息，立即恢復生命上限的 20%。',{heal:.20}),
  ],
  taoist: [
    row('縛邪符','paper','target',6.3,.75,10,5400,'sigilWard',gold,'鎮符命中後降低敵人移速，並釘住可受控制的敵人。',{stagger:900,...weakness('slow',.36,4800)}),
    row('桃木破煞','sword','cone',3.6,1.62,12,5900,'seals',gold,'桃木劍斬出符光，對亡靈和闇屬性額外傷害。',{radius:3.6,holy:1.50}),
    row('聚靈敕令','spirit','self',0,0,14,10600,'spiritRing',gold,'場上的殭屍八秒內攻擊傷害提高 42%。',{requiresSummon:true,...buff('summonPower',.42,8000)}),
    row('八卦鎮煞','sun','pool',6.2,1.72,18,9500,'sigilWard',gold,'八卦陣擊中周圍怪物，並減少它們的攻擊力。',{radius:2.55,hits:3,...weakness('weaken',.23,5200)}),
    row('金光護身符','shield','self',0,0,16,11200,'bastion',gold,'六秒減傷 33%。',buff('guard',.33,6000)),
    row('清符回元','cross','self',0,0,0,14500,'manaWell',cyan,'回復最大法力的 27%，並恢復少量生命。',{mana:.27,heal:.10}),
  ],
  hexer: [
    row('蝕骨降','curse','target',9,1.03,11,6100,'bone',violet,'用頭骨下咒，使目標連續四次受到咒毒傷害。',poison(.26,4000,green)),
    row('百蠱漫地','flask','pool',8.7,.72,17,8900,'poison',green,'毒霧在大範圍內降速並留下五秒咒毒。',{radius:2.9,...weakness('slow',.29,5000),...poison(.23,5000,green)}),
    row('借魂護身','shield','self',0,0,13,10600,'bastion',violet,'以咒印護身，五秒內減傷 31%，並召喚能戰鬥的小鬼。',{summon:1,...buff('guard',.31,5000)}),
    row('回魂反噬','spirit','target',8.6,1.71,17,8900,'lifeSiphon',violet,'對單體傷害，回復本次實際傷害的 35%。',{drain:.35}),
    row('幽碗困魂','chain','pool',8.1,.57,15,9300,'bind',violet,'紫色咒環使敵人承受的傷害提高 24%。',{radius:2.4,...weakness('exposed',.24,6000)}),
    row('黑缽引息','cross','self',0,0,0,14000,'manaWell',violet,'回復最大法力的 32%。',{mana:.32}),
  ],
  mage: [
    row('冰錐裂晶','snow','line',9.8,1.66,13,5600,'frostBolt',cyan,'冰錐沿直線穿刺，命中的敵人減速。',{width:.70,...weakness('slow',.35,4300)}),
    row('蒼雷槍','bolt','target',10,2.08,19,7600,'chainbolt',steel,'把落雷集中於同一敵人，普通怪短暫打斷。',{stagger:710,windup:440}),
    row('秘術回環','sun','self',0,0,0,12500,'manaWell',cyan,'吸收法陣殘留能量，回復最大法力的 32%。',{mana:.32}),
    row('霜火交錯','fire','pool',9.1,1.78,22,9600,'frostBolt',red,'區域兩段法術爆裂，使敵人承傷提高 15%。',{radius:2.5,hits:2,...weakness('exposed',.15,5200)}),
    row('魔力屏障','shield','self',0,0,15,10200,'bastion',steel,'五秒內傷害減少 30%。',buff('guard',.30,5000)),
    row('元素專注','sun','self',0,0,16,13500,'manaWell',steel,'八秒內普攻和法術傷害提高 23%。',buff('power',.23,8000)),
  ],
  priest: [
    row('潔淨之矛','cross','line',9.7,1.45,13,5650,'holyNova',gold,'聖矛穿過直線上的敵人，對亡靈造成額外傷害。',{width:.83,holy:1.53}),
    row('護靈裁定','sun','pool',8.1,1.09,17,7950,'exorcism',gold,'聖域使敵人承傷提高 18%，普通怪暫時失衡。',{radius:2.5,stagger:640,...weakness('exposed',.18,5300)}),
    row('持續祈願','cross','self',0,0,14,8400,'manaWell',gold,'四秒內為自己和身邊隊友回復生命，基礎總量為各自最大生命的 28%。',{renew:.28,duration:4000,partyRange:6.5}),
    row('聖言鼓舞','voice','self',0,0,15,11200,'holyNova',gold,'八秒內普攻和技能傷害提高 20%。',buff('power',.20,8000)),
    row('恩典回光','cross','self',0,0,0,14000,'manaWell',cyan,'自身恢復法力，並治療、淨化自己和身邊隊友。',{mana:.25,heal:.13,partyRange:6.5}),
    row('驅邪晨鐘','sun','selfRing',0,1.28,19,10000,'holyNova',gold,'晨鐘震退周圍普通怪，對亡靈造成額外傷害。',{radius:3.3,push:1.2,holy:1.65}),
  ],
  alchemist: [
    row('瓶火引線','flask','line',7,1.48,12,5850,'forgeBurst',red,'拋出爆瓶，直線上的敵人著火四秒。',{width:.78,throwable:true,...poison(.16,4000,red),dotStyle:'emberCoat'}),
    row('晶礦爆鏈','stone','pool',6.3,1.84,19,8600,'forgeBurst',gold,'落點連續爆出三波晶石碎片，會累積反噬值。',{radius:2.65,hits:3,windup:490,volatile:true}),
    row('速效煉劑','flask','self',0,0,12,8900,'manaWell',green,'獲得 8 秒第一段加速（移速與攻速 +20%），同段效果取其一。',buff('speed1',.20,8000)),
    row('黏滯藥池','flask','pool',6.6,.68,14,7400,'acid',green,'埋下維持 4.5 秒的黏滯陷阱，敵人踏入時觸發定身與減速。沒有目標時設在腳下。',{radius:2.6,throwable:true,trapDuration:4500,stagger:750,...weakness('slow',.43,5100)}),
    row('反應催化','fire','self',0,0,16,11200,'forgeBurst',red,'七秒內普攻與技能傷害提高 21%，會累積反噬值。',{volatile:true,...buff('power',.21,7000)}),
    row('回生藥劑','cross','self',0,0,15,12000,'heal',green,'回復最大生命的 24%，並在四秒內追加恢復。',{heal:.24,renew:.14,duration:4000}),
  ],
  archer: [
    row('追風連矢','arrow','target',10.8,1.76,13,5900,'rapidShot',gold,'連續三箭落在同一個目標。',{hits:3,windup:310}),
    row('獵標穿心','arrow','target',10.7,1.10,13,7050,'pierce',gold,'射中後留下標記，敵人六秒內承傷提高 23%。',weakness('exposed',.23,6000)),
    row('警戒退步','dash','self',0,0,10,7000,'smoke',steel,'往遠離敵人的方向退三格，短暫迴避。',{retreat:3.0,...buff('dodge',1,590)}),
    row('冰磷狙矢','snow','line',10.5,1.49,15,7820,'frostBolt',cyan,'穿透箭碎裂成霜，使沿途敵人減速。',{width:.65,...weakness('slow',.40,5100)}),
    row('專注開弓','arrow','self',0,0,14,11300,'manaWell',gold,'八秒內普攻爆擊率增加 16 個百分點。',buff('crit',.16,8000)),
    row('疾射節奏','arrow','self',0,0,16,12800,'rapidShot',steel,'八秒內普攻間隔和動作縮短 23%。',buff('haste',.23,8000)),
  ],
  berserker: [
    row('雷槌崩肩','hammer','target',2.7,2.11,13,5600,'sundering',red,'一左一右兩槌砸向單一敵人，第一擊可擊飛普通怪。',{hits:2,windup:420,push:1.25,launch:true}),
    row('轟雷踏地','bolt','selfRing',0,1.60,17,8050,'thunder',steel,'腳下雷波擊中附近敵人，普通怪短暫失衡。',{radius:3.4,stagger:1050}),
    row('戰血沸騰','fire','self',0,0,18,14000,'emberCoat',red,'八秒內普攻與技能傷害提高 28%。',buff('power',.28,8000)),
    row('崩鐵槌輪','hammer','cone',3.1,1.72,15,7700,'bloodX',red,'橫掃前方，用槌風擊退普通怪。',{radius:3.1,push:1.3}),
    row('引雷護脈','shield','self',0,0,12,9800,'bastion',steel,'四秒內減傷 33%。',buff('guard',.33,4000)),
    row('雷怒汲血','bolt','target',3.15,2.06,20,10700,'lifeSiphon',red,'重擊同一目標，回復實際傷害的 24%。',{drain:.24}),
  ],
  ninja: [
    row('掠影錯刃','shadow','target',2.45,1.72,11,5300,'ghost',violet,'掠到近身連斬三下，普通怪暫時失衡。',{hits:3,stagger:590,windup:190}),
    row('針雨封路','star','cone',5.4,1.38,14,7100,'shuriken',steel,'放出扇形忍具，降低圈內敵人移速。',{radius:5.4,hits:3,...weakness('slow',.39,4500)}),
    row('無聲潛形','mist','self',0,0,13,8900,'smoke',violet,'短暫迴避並往反方向撤步 2.5 格。',{retreat:2.5,...buff('dodge',1,870)}),
    row('毒影鏢','star','target',4.25,1.15,13,6950,'shuriken',green,'擲出毒鏢，留下四秒毒傷。智力強化忍術。',{ninjutsu:true,...poison(.23,4000,green)}),
    row('風遁步法','dash','self',0,0,15,10900,'emberCoat',violet,'七秒內普攻間隔和動作縮短 24%。',buff('haste',.24,7000)),
    row('月下隱刃','shadow','line',4.9,1.54,19,10000,'ghost',violet,'三段影刃穿過敵人，使它們承傷提高 21%。',{width:.8,hits:3,...weakness('exposed',.21,5200)}),
  ],
};

export const passiveSkills = {
  greatsword:[
    passive('重兵熟練','sword',gold,'普攻傷害 +4。',{power:4}),
    passive('鋼骨架勢','shield',steel,'最大生命 +14。',{hp:14}),
    passive('崩鐵刀路','quake',red,'技能忽略 15% 護甲抵扣。',{skillPenetration:.15}),
    passive('戰陣回氣','sun',gold,'每秒回復法力 +1.2。',{manaRegen:1.2}),
  ],
  samurai:[
    passive('居合大師','sword',steel,'普攻和技能忽略 50% 護甲抵扣。',{penetration:.50}),
    passive('纏','arc',red,'普攻爆擊率增加 30 個百分點。',{critical:.30}),
    passive('明鏡止水','sun',gold,'法力回復速度增加 5%。',{manaRate:.05}),
    passive('鏡花水月','mist',violet,'遭攻擊時增加 25% 迴避機率。',{evade:.25}),
  ],
  knight:[
    passive('負盾訓練','shield',gold,'最大生命 +22。',{hp:22}),
    passive('盾角卸力','shield',steel,'物理防禦 +5，受到的行動控制時間縮短 18%。',{armor:5,controlResist:.18}),
    passive('銀誓','cross',gold,'魔法防禦 +4。',{magicArmor:4}),
    passive('盤石意志','sun',steel,'承受傷害再降低 7%。',{resist:.07}),
  ],
  taoist:[
    passive('畫符老手','paper',gold,'技能強度 +4。',{spell:4}),
    passive('控屍法門','spirit',cyan,'殭屍普攻傷害增加 18%。',{pet:.18}),
    passive('辟邪罡步','shield',gold,'魔法防禦 +4，中毒、出血與灼燒持續時間縮短 20%。',{magicArmor:4,dotResist:.20}),
    passive('吐納心法','sun',cyan,'每秒回復法力 +1.4。',{manaRegen:1.4}),
  ],
  hexer:[
    passive('蠱毒識法','flask',green,'持續毒傷增加 22%。',{dot:.22}),
    passive('骨印熟手','curse',violet,'技能強度 +4。',{spell:4}),
    passive('巫缽蓄力','flask',violet,'最大法力 +13。',{mp:13}),
    passive('還魂餘韻','spirit',green,'治療與吸血恢復量增加 15%。',{support:.15}),
  ],
  mage:[
    passive('元素學識','snow',cyan,'技能強度 +6。',{spell:6}),
    passive('擴展法池','sun',steel,'最大法力 +16。',{mp:16}),
    passive('魔力感應','bolt',cyan,'每秒回復法力 +1.5。',{manaRegen:1.5}),
    passive('法袍結界','shield',steel,'魔法防禦 +4。',{magicArmor:4}),
  ],
  priest:[
    passive('仁愛誓詞','cross',gold,'治療恢復量增加 20%。',{support:.20}),
    passive('淨靈學識','sun',gold,'技能強度 +4。',{spell:4}),
    passive('聖紋護體','shield',steel,'魔法防禦 +5，受到的行動控制時間縮短 20%。',{magicArmor:5,controlResist:.20}),
    passive('禱告節拍','sun',cyan,'每秒回復法力 +1.4。',{manaRegen:1.4}),
  ],
  alchemist:[
    passive('高純度試劑','flask',green,'技能強度 +4。',{spell:4}),
    passive('腐蝕反應','fire',red,'持續傷害增加 18%。',{dot:.18}),
    passive('安全護具','shield',steel,'物理防禦 +4。',{armor:4}),
    passive('精確量測','stone',gold,'最大法力 +12。',{mp:12}),
  ],
  archer:[
    passive('目測風距','arrow',gold,'普攻傷害 +4。',{power:4}),
    passive('弓弦張力','net',steel,'普攻間隔和動作縮短 8%。',{haste:.08}),
    passive('尋隙箭術','arrow',gold,'普攻爆擊率增加 8 個百分點。',{critical:.08}),
    passive('原野警覺','mist',green,'遭攻擊時增加 7% 迴避機率。',{evade:.07}),
  ],
  berserker:[
    passive('沉槌厚背','hammer',red,'最大生命 +18。',{hp:18}),
    passive('擊鐵鍛鍊','hammer',gold,'普攻傷害 +5。',{power:5}),
    passive('雷脈通體','bolt',steel,'技能強度 +4。',{spell:4}),
    passive('戰意卸力','shield',red,'承受傷害再降低 5%。',{resist:.05}),
  ],
  ninja:[
    passive('藏鋒習練','sword',violet,'普攻傷害 +3。',{power:3}),
    passive('暗步無聲','dash',steel,'普攻間隔和動作縮短 9%。',{haste:.09}),
    passive('霧行身法','mist',violet,'遭攻擊時增加 12% 迴避機率。',{evade:.12}),
    passive('精準斬線','star',steel,'普攻爆擊率增加 9 個百分點。',{critical:.09}),
  ],
};

