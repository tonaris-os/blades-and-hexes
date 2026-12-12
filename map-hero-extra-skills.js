// New skills use the same ranges and cast/impact scheduler as the original four.
const buff=(type,value,duration)=>({buff:{type,value,duration},duration});
const weakness=(type,value,duration)=>({debuff:{type,value,duration}});
const poison=(factor,duration,color)=>({dot:{name:'咒毒',factor,duration,color}});
const gold='#ffe09b', steel='#bce6fb', red='#ff9b78', violet='#c5a3f5', green='#9ee58a', cyan='#92e7ee';
const row=(name,icon,kind,range,power,mp,cooldown,style,color,description,spec={})=>
  ({name,icon,kind,range,power,mp,cooldown,style,color,description:description+(spec.push||spec.pull?' 對地圖首領（三階）以上目標無效。':''),windup:350,...spec});
const passive=(name,icon,color,description,mods)=>({name,icon,color,description,mods});

export const extraSkills = {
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
    row('借魂護身','shield','self',0,0,13,10600,'bastion',violet,'以咒印護身，五秒內減傷 31%，並召喚能戰鬥的小鬼。',{summon:1,summonAppearance:'imp',...buff('guard',.31,5000)}),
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
  knight:[
    passive('負盾訓練','shield',gold,'最大生命 +22。',{hp:22}),
    passive('盾角卸力','shield',steel,'物理防禦 +5，受到的行動控制時間縮短 18%。',{armor:5,controlResist:.18}),
    passive('銀誓','cross',gold,'魔法防禦 +4。',{magicArmor:4}),
    passive('盤石意志','sun',steel,'承受傷害再降低 7%。',{resist:.07}),
    passive('十字軍審判','sun',gold,'技能強度 +7。 命中時有 18%–30% 機率追加 22%–38% 傷害。',{spell:7}),
    passive('不朽壁壘','sun',gold,'物理防禦 +7。',{armor:7}),
    passive('聖光守護','sun',gold,'魔法防禦 +7。 低生命觸發護盾時淨化自身負面狀態。',{magicArmor:7}),
    passive('王國威嚴','sun',gold,'最大生命 +30。',{hp:30}),
  ],
  taoist:[
    passive('畫符老手','paper',gold,'技能強度 +4。',{spell:4}),
    passive('控屍法門','spirit',cyan,'殭屍普攻傷害增加 18%。',{pet:.18}),
    passive('辟邪罡步','shield',gold,'魔法防禦 +4，中毒、出血與灼燒持續時間縮短 20%。',{magicArmor:4,dotResist:.20}),
    passive('吐納心法','sun',cyan,'每秒回復法力 +1.4。',{manaRegen:1.4}),
    passive('五雷感應','sun',gold,'技能強度 +7。 命中時有 18%–30% 機率追加 22%–38% 傷害。',{spell:7}),
    passive('陰兵護主','sun',gold,'召喚獸普攻傷害增加 16%。',{pet:.16}),
    passive('三清淨化','sun',gold,'中毒、出血與灼燒持續時間縮短 12%。 低生命觸發護盾時淨化自身負面狀態。',{dotResist:.12}),
    passive('太極輪轉','sun',gold,'每秒回復法力 +1。',{manaRegen:1}),
  ],
  hexer:[
    passive('蠱毒識法','flask',green,'持續毒傷增加 22%。',{dot:.22}),
    passive('骨印熟手','curse',violet,'技能強度 +4。',{spell:4}),
    passive('巫缽蓄力','flask',violet,'最大法力 +13。',{mp:13}),
    passive('還魂餘韻','spirit',green,'治療與吸血恢復量增加 15%。',{support:.15}),
    passive('萬蠱傳染','sun',gold,'持續傷害增加 18%。 命中時有 18%–30% 機率追加 22%–38% 傷害。 命中帶有毒、灼燒、出血、易傷、破甲、虛弱、減速、沉默或禁療的敵人時，將這些狀態傳給附近最多 5 名敵人，冷卻 4 秒。',{dot:.18}),
    passive('蝕心魔咒','sun',gold,'技能強度 +7。',{spell:7}),
    passive('巫靈替死','sun',gold,'承受傷害降低 5%。',{resist:.05}),
    passive('血祭狂熱','sun',gold,'治療與吸血恢復量增加 12%。',{support:.12}),
  ],
  mage:[
    passive('元素學識','snow',cyan,'技能強度 +6。元素共鳴回復 2% 最大法力並獲得 5% 最大生命護盾，間隔 6 秒。',{spell:6}),
    passive('擴展法池','sun',steel,'最大法力 +16。',{mp:16}),
    passive('魔力感應','bolt',cyan,'每秒回復法力 +1.5。',{manaRegen:1.5}),
    passive('法袍結界','shield',steel,'魔法防禦 +4。',{magicArmor:4}),
    passive('元素共鳴','sun',gold,'技能強度 +8。 命中時有 18%–30% 機率對附近敵人追加 22%–38% 傷害。',{spell:8}),
    passive('極寒領域','sun',gold,'魔法防禦 +6。',{magicArmor:6}),
    passive('奧術超載','sun',gold,'技能忽略 12% 護甲抵扣。',{skillPenetration:.12}),
    passive('法力虹吸','sun',gold,'每秒回復法力 +1。',{manaRegen:1}),
  ],
  priest:[
    passive('仁愛誓詞','cross',gold,'治療恢復量增加 20%。',{support:.20}),
    passive('淨靈學識','sun',gold,'技能強度 +4。',{spell:4}),
    passive('聖紋護體','shield',steel,'魔法防禦 +5，受到的行動控制時間縮短 20%。',{magicArmor:5,controlResist:.20}),
    passive('禱告節拍','sun',cyan,'每秒回復法力 +1.4。',{manaRegen:1.4}),
    passive('神聖懲戒','sun',gold,'技能強度 +7。 命中時有 18%–30% 機率追加 22%–38% 傷害。',{spell:7}),
    passive('天使恩典','sun',gold,'治療恢復量增加 12%。',{support:.12}),
    passive('神蹟復甦','sun',gold,'最大生命 +25。 低生命觸發護盾時淨化自身負面狀態。',{hp:25}),
    passive('晨星共鳴','sun',gold,'每秒回復法力 +1。',{manaRegen:1}),
  ],
  alchemist:[
    passive('高純度試劑','flask',green,'技能強度 +4。',{spell:4}),
    passive('腐蝕反應','fire',red,'持續傷害增加 18%。',{dot:.18}),
    passive('安全護具','shield',steel,'物理防禦 +4。',{armor:4}),
    passive('精確量測','stone',gold,'最大法力 +12。',{mp:12}),
    passive('元素連鎖','sun',gold,'技能強度 +7。 命中時有 18%–30% 機率對附近敵人追加 22%–38% 傷害。',{spell:7}),
    passive('藥劑大師','sun',gold,'治療與吸血恢復量增加 12%。',{support:.12}),
    passive('緊急煉成','sun',gold,'最大生命 +25。',{hp:25}),
    passive('爆裂瓶裝','sun',gold,'持續傷害增加 18%。',{dot:.18}),
  ],
  archer:[
    passive('目測風距','arrow',gold,'普攻傷害 +4。',{power:4}),
    passive('弓弦張力','net',steel,'普攻間隔和動作縮短 8%。',{haste:.08}),
    passive('尋隙箭術','arrow',gold,'普攻爆擊率增加 8 個百分點。',{critical:.08}),
    passive('原野警覺','mist',green,'遭攻擊時增加 7% 迴避機率。',{evade:.07}),
    passive('分裂箭矢','sun',gold,'技能強度 +7。 命中時有 18%–30% 機率對附近敵人追加 22%–38% 傷害。',{spell:7}),
    passive('鷹眼獵殺','sun',gold,'普攻爆擊率增加 7 個百分點。',{critical:.07}),
    passive('風神加護','sun',gold,'普攻間隔與動作縮短 6%。',{haste:.06}),
    passive('致命毒箭','sun',gold,'持續傷害增加 18%。 命中時使目標中毒 4 秒，每秒造成持續傷害基礎的 12%–20% 傷害；每個目標間隔 4 秒。',{dot:.18}),
  ],
  ninja:[
    passive('藏鋒習練','sword',violet,'普攻傷害 +3。',{power:3}),
    passive('暗步無聲','dash',steel,'普攻間隔和動作縮短 9%。',{haste:.09}),
    passive('霧行身法','mist',violet,'遭攻擊時增加 12% 迴避機率。',{evade:.12}),
    passive('精準斬線','star',steel,'普攻爆擊率增加 9 個百分點。',{critical:.09}),
    passive('影分身殘影','sun',gold,'遭攻擊時增加 6% 迴避機率。 命中時有 18%–30% 機率追加 22%–38% 傷害。',{evade:.06}),
    passive('淬毒刀刃','sun',gold,'持續傷害增加 18%。 命中時使目標中毒 4 秒，每秒造成持續傷害基礎的 12%–20% 傷害；每個目標間隔 4 秒。',{dot:.18}),
    passive('逢魔收割','sun',gold,'普攻爆擊率增加 6 個百分點。',{critical:.06}),
    passive('無影連環','sun',gold,'普攻間隔與動作縮短 6%。',{haste:.06}),
  ],
};


export const samuraiAttacks=[
  row('二天一流・雙月十字斬','sword','target',2.65,1.16,10,4950,'cleave',red,'貼近後以雙刀交叉斬擊兩次，留下持續流血。',{hits:2,windup:210,conditions:[{type:'bleed',factor:.13,duration:4000,stackMode:'stack',maxStacks:3,guaranteed:true}]}),
  row('影步瞬殺・雙牙突','rush','target',3.3,1.31,14,6800,'pierce',violet,'瞬身至近處交錯刺擊兩次；首刺暈眩 0.7 秒，可打斷詠唱。',{hits:2,windup:175,travel:'through',conditions:[{type:'stagger',duration:700,guaranteed:true}]}),
  row('修羅旋刃・血櫻風車','spin','target',3.25,1.62,17,7900,'circular',red,'踏入敵群，旋轉雙刀斬擊附近敵人四次。',{hits:4,windup:280,meleeSweep:2.1}),
  row('妖刀・紫電紅蓮雙重奏','bolt','target',3.1,1.76,19,8750,'cleave',violet,'第一刀以紫電降低 24% 護甲 5 秒；第二刀以業火重斬。',{hits:2,windup:295,hitWeights:[.32,.68],openingConditions:[{type:'fracture',value:.24,duration:5000,guaranteed:true}]}),
  row('八方鬼哭・雙刀亂舞連斬','shadow','target',3.4,2.02,19,9500,'ghost',red,'繞敵八方瞬身連斬八次，刀光逐段交替。',{hits:8,windup:265,travel:'orbit'}),
  row('居合奧義・雙龍斷界','sword','target',3.2,1.82,18,8150,'iai',red,'雙刀交錯拔斬，暴擊時傷害倍率額外增加 0.55，斬殺生命低於 18% 的一般怪。',{windup:240,travel:'through',execute:.18,critDamage:.55}),
  row('禁術・二刀修羅絕命陣','quake','target',3.4,2.22,25,11500,'circular',violet,'貼近敵群插刀引爆鬼陣，造成三段傷害及 25% 易傷。施放後 3 秒內自身承傷提高 10%。',{hits:3,windup:500,meleeSweep:2.2,
    conditions:[{type:'exposed',value:.25,duration:5000,guaranteed:true}],selfDebuff:{type:'backlash',label:'修羅過載',value:.10,duration:3000}}),
].map(skill=>Object.freeze({travel:'lunge',...skill,meleeContact:true}));

export const samuraiSupports=[
  row('水月・雙刀十字架勢','shield','self',0,0,9,7200,'bastion',violet,'雙刀交架 1.5 秒，格擋下一次近身攻擊並立即發動必暴反擊。',{windup:145,parry:true,parryTime:1500,...buff('guard',.28,1500)}),
  row('妖刀解放・血櫻共鳴','fire','self',0,0,13,19500,'emberCoat',red,'解放雙刀妖火，8 秒內普攻與技能傷害提升 28%。',buff('power',.28,8000)),
  row('神速步法・影踏疾行','dash','self',0,0,11,12800,'ghost',violet,'7 秒內移速、攻速各提高 25%，閃避率提高 15%。',{...buff('samuraiSpeed',.25,7000),linkedBuff:{type:'evasion',value:.15,duration:7000}}),
  row('嗜血刀銘・汲魂之刃','spirit','self',0,0,13,15500,'emberCoat',red,'8 秒內近戰直接傷害的 18% 回復為生命，首領吸血仍受衰減。',buff('meleeLeech',.18,8000)),
  row('明鏡止水・納刀調息','sun','self',0,0,0,13500,'manaWell',steel,'納刀吐納並淨化自身，立即回復 28% 最大法力。',{windup:255,mana:.28,fixedMana:true}),
  row('鬼神威壓・修羅戰吼','voice','selfRing',3.25,0,15,12200,'shout',violet,'震懾附近敵人，6 秒內降低 22% 攻擊與 30% 移速。',{radius:3.25,conditions:[{type:'weaken',value:.22,duration:6000,guaranteed:true},{type:'slow',value:.30,duration:6000,guaranteed:true}]}),
  row('不屈劍心・金剛不壞','shield','self',0,0,18,17500,'bastion',gold,'5 秒內減免 35% 傷害並抵抗硬控。',buff('guard',.35,5000)),
];

export const samuraiPassives=[
  passive('二天一流奧義','sword',red,'基礎穿透 +20%，隨階級提升；普攻有 28% 機率追加脇差追擊。',{penetration:.20}),
  passive('紅紫雙刃共鳴','arc',violet,'普攻與技能暴擊率 +15%；暴擊追加 25% 共鳴傷害。',{critical:.15}),
  passive('嗜血妖刀','spirit',red,'近戰傷害吸血 6%～10%，對首領的吸血效率為 40%。',{}),
  passive('見切・心眼身法','mist',violet,'閃避率 +16%；成功閃避時主動攻擊技能剩餘冷卻縮短 0.5 秒。',{evade:.16}),
  passive('血櫻裂傷','arc',red,'暴擊造成可疊加的深度流血；對流血敵人的傷害提高 18%。',{}),
  passive('疾風連擊','dash',steel,'攻速 +12%；連續命中同一敵人每層再提高 3% 攻速，最多五層，4 秒內未續擊時重置。',{haste:.12}),
  passive('修羅不滅劍魂','shield',gold,'最大生命 +6%、物防 +8%。生命不高於 35% 時受擊獲得護盾並淨化，冷卻 30 秒。',{hpRate:.06,armorRate:.08}),
];


const crystal='#8ce8f3', foils='#e5f8e6', crystalContact={travel:'lunge',meleeContact:true,meleeRush:true};
export const greatswordAttacks=[
  row('破陣・凶斬三連','sword','target',2.85,1.78,12,5100,'cleave',crystal,'三段近身斬擊，末段暈眩 0.75 秒並打斷可中斷的詠唱。',{hits:3,windup:380,hitWeights:[.28,.29,.43],interruptHit:2,
    conditions:[{type:'stagger',duration:750,hitIndex:2,guaranteed:true}]}),
  row('疾風迅雷・突進連斬','dash','target',3.4,1.52,13,6700,'rush',crystal,'衝鋒後揮砍兩次，繳械 1.2 秒並大量削韌。',{hits:2,windup:285,bonusPoise:28,
    conditions:[{type:'disarm',duration:1200,guaranteed:true}]}),
  row('旋風重刃・無雙亂舞','spin','target',2.8,1.52,15,7400,'circular',crystal,'接敵後原地旋斬四段，期間獲得短暫減傷。',{hits:4,windup:310,meleeSweep:2.35,...buff('guard',.26,1550)}),
  row('畫龍點睛・破甲昇龍斬','sword','target',3.05,1.92,17,8700,'sundering',foils,'近身上挑，削減護甲 24% 持續 5 秒，並大量削韌。',{windup:410,bonusPoise:56,
    conditions:[{type:'fracture',value:.24,duration:5000,guaranteed:true}]}),
  row('隕星墜擊・泰坦裂地斬','quake','target',3.35,2.19,23,12000,'blast',crystal,'近身躍起砸地，碎石波及近敵並使其減速 40%。',{windup:575,meleeSweep:2.35,
    conditions:[{type:'slow',value:.40,duration:3500,guaranteed:true}]}),
  row('破晄烈斬・魔晄重壓','sword','target',2.65,1.91,19,9600,'sundering',foils,'貼身重劈，忽略 35% 護甲抵扣並附加 22% 易傷 5 秒。',{windup:485,armor:.65,
    conditions:[{type:'exposed',value:.22,duration:5000,guaranteed:true}]}),
  row('極限奧義・超究武神霸斬','quake','target',3.4,2.48,27,14600,'cleave',crystal,'八次環身交斬後躍起重劈，末斬激起光柱；收招後 3 秒內自身承傷提高 10%。',
    {hits:9,windup:450,travel:'orbit',hitWeights:[.08,.08,.08,.08,.08,.08,.08,.08,.36],selfDebuff:{type:'backlash',value:.10,duration:3000,label:'脈晶過載'}}),
].map(skill=>Object.freeze({...crystalContact,...skill}));

export const greatswordSupports=[
  row('鐵壁架勢・巨劍格擋','shield','self',0,0,10,8800,'bastion',crystal,'橫持巨劍，5 秒內承受傷害降低 32%。',{...buff('guard',.32,5000),fixedGuard:true}),
  row('魔晄充能・限界突破','sun','self',0,0,15,14500,'emberCoat',foils,'晶槽充能，8 秒內普攻與技能傷害提升 26%。',buff('power',.26,8000)),
  row('神行戰步・疾風衝刺','dash','self',0,0,12,12800,'ghost',crystal,'7 秒內提高移動與攻擊速度 24%。',buff('greatswordSpeed',.24,7000)),
  row('戰意咆哮・威壓震懾','voice','selfRing',3.30,0,14,12500,'shout',crystal,'震懾並嘲諷附近敵人 6 秒，基礎攻擊力降低 22%。',{radius:3.3,taunt:6000,conditions:[{type:'weaken',value:.22,duration:6000,guaranteed:true}]}),
  row('再生光環・魔晄治癒','cross','self',0,0,16,12400,'heal',foils,'立即回復 20% 最大生命並解除可淨化的負面狀態。',{heal:.20,fixedHeal:true}),
  row('劍氣護體・反震力場','shield','self',0,0,16,15100,'bastion',crystal,'以晶光擋向近身來敵，5 秒內反震實際承受的近戰傷害的 28%。',buff('reflect',.28,5000)),
  row('背水決戰・不屈意志','shield','self',0,0,19,17500,'bastion',foils,'立即獲得相當於最大生命 22% 的護盾，6 秒內免疫暈眩與定身。',{duration:6000,lifeShield:{hp:.22,defense:0,resistance:0}}),
];

export const greatswordPassives=[
  passive('重劍掌握・二連追擊','sword',crystal,'提高普攻傷害，有 28% 機率追加反手重斬，對首領削韌效率 +30%。',{basicDamage:.07}),
  passive('魔晄晶石共鳴','sun',foils,'提高技能傷害；每次完成施放回復少量法力，並強化 6 秒內下一次命中的普攻。',{skillDamage:.05}),
  passive('崩鐵破甲術','quake',crystal,'普攻與技能忽略 18% 護甲抵扣；對破甲或易傷目標傷害 +16%。',{penetration:.18}),
  passive('神羅戰士體魄','shield',foils,'提升最大生命與物防，承受暴擊傷害降低 15%。',{hpRate:.12,armorRate:.14,criticalMitigation:.15}),
  passive('泰坦重擊暴威','sword',crystal,'暴擊率 +12%，暴擊時追加 32% 物理爆發傷害，冷卻 2.5 秒。',{critical:.12}),
  passive('嗜戰狂怒','sun',foils,'怒氣獲取 +25%。覺醒期間技能冷卻額外縮短 15%。',{rageGain:.25,rageCooldown:.15}),
  passive('限界不屈之魂','shield',crystal,'生命降至 35% 或以下時受擊，獲得護盾、淨化並在 5 秒內提高攻擊力 20%，冷卻 30 秒。',{}),
];


const embers='#f78a52', rime='#98d9fd';
export const berserkerAttacks=[
  row('碎骨劈斬・雙斧交叉','sword','target',2.6,1.85,12,5400,'cleave',embers,'兩段物理交斧，末段附加 4 秒流血與 0.65 秒暈眩。',
    {hits:2,windup:350,hitWeights:[.43,.57],conditions:[{type:'bleed',duration:4000,factor:.16,hitIndex:1,guaranteed:true},{type:'stagger',duration:650,hitIndex:1,guaranteed:true}]}),
  row('混沌鎖鏈・旋風亂舞','spin','target',2.9,1.75,15,7200,'circular',embers,'貼身旋斧三段，火鏈掃過半徑 2.9 格，微幅拉近一般怪。',
    {hits:3,windup:390,meleeRadius:2.9,pull:1,normalPullOnly:true}),
  row('斯巴達突襲・狂怒衝撞','dash','target',3.4,2.05,14,6400,'rush',embers,'頂肩衝鋒後連劈兩斧，造成 0.8 秒暈眩，削韌提高 40%。',
    {hits:2,windup:280,poiseRate:.40,conditions:[{type:'stagger',duration:800,guaranteed:true}]}),
  row('利維坦重劈・霜雷裂地','quake','target',3.1,2.15,17,8200,'blast',rime,'躍砸半徑 3.1 格，破甲 22% 持續 5 秒，減速 35% 持續 4.5 秒。',
    {windup:520,meleeRadius:3.1,conditions:[{type:'fracture',value:.22,duration:5000,guaranteed:true},{type:'slow',value:.35,duration:4500,guaranteed:true}]}),
  row('噬魂戰斧・血債血償','sword','target',2.6,2.25,18,9500,'cleave','#f67d70','單體重斧劈擊，回復實際傷害的 25% 生命，對首領吸血效率為 40%。',
    {windup:430,drain:.25,fixedDrain:true}),
  row('狂斧連轟・五連撕裂','sword','target',2.8,2.45,20,10500,'cleave',embers,'近身五斧，第二斧起每段增加 5 個百分點暴擊率。',
    {hits:5,windup:405,criticalPerHit:.05}),
  row('奧林匹斯・弒神審判','quake','target',3.2,3.10,24,13500,'blast','#ffab66','躍劈半徑 3.2 格，敵人承傷提高 24% 持續 5 秒；自身承傷提高 15% 持續 2.5 秒。',
    {windup:560,meleeRadius:3.2,conditions:[{type:'exposed',value:.24,duration:5000,guaranteed:true}],
      selfDebuff:{type:'backlash',value:.15,duration:2500,label:'神火過載'}}),
].map(skill=>Object.freeze({travel:'lunge',meleeContact:true,meleeRush:true,...skill}));

export const berserkerSupports=[
  row('混沌護體・戰神戰紋','shield','self',0,0,11,9500,'bastion',embers,'5 秒內承傷降低 33%，韌性上限提高 20%。',
    {...buff('guard',.33,5000),fixedGuard:true,linkedBuff:{type:'poiseRate',value:.20,duration:5000}}),
  row('斯巴達之怒・戰血沸騰','sun','self',0,0,18,13500,'emberCoat',embers,'立即獲得 15 點怒氣，8 秒內普攻與技能傷害提高 28%。',
    {...buff('power',.28,8000),rageGain:15,windup:0}),
  row('狂野追獵・疾風戰步','dash','self',0,0,13,10000,'ghost',embers,'7 秒內移動與攻擊速度提升 25%。',buff('berserkerSpeed',.25,7000)),
  row('嗜血戰吼・恐懼震懾','voice','selfRing',5,0,14,11500,'shout',embers,'半徑 5 格內最多嘲諷 8 名敵人 8 秒，並使其攻擊力降低 22% 持續 6 秒。',
    {radius:5,cap:8,exactRadius:true,taunt:8000,conditions:[{type:'weaken',value:.22,duration:6000,guaranteed:true}]}),
  row('浴血重生・戰意回復','cross','self',0,0,15,12500,'heal',embers,'立即回復 22% 最大生命並解除可淨化的負面狀態。',{heal:.22,fixedHeal:true,windup:0}),
  row('荊棘鎖鏈・反傷護盾','shield','self',0,0,15,11000,'bastion',embers,'5 秒內反震實際承受的近戰傷害的 28%。',buff('reflect',.28,5000)),
  row('不滅狂軀・霸體降臨','shield','self',0,0,17,14000,'bastion',embers,'獲得相當於最大生命 22% 的護盾，6 秒內免疫暈眩、定身、沉默與擊退。',
    {duration:6000,lifeShield:{hp:.22,defense:0,resistance:0}}),
];

export const berserkerPassives=[
  passive('浴血弒神','sword',embers,'最大生命 +24，每失去 10% 生命，攻速與暴擊率各提高 4.5%。重斧有 25% 機率破甲 15%。',{hp:24}),
  passive('雙斧重擊專精','sword',embers,'普攻傷害 +6，普攻有 26% 機率追加反手斧，對首領削韌效率提高 25%。',{basicPower:6}),
  passive('混沌餘燼','sun',embers,'技能強度 +6，灼燒與流血傷害提高 18%，對流血或灼燒目標直接攻擊增傷 16%。',{skillPower:6}),
  passive('戰神鋼軀','shield',rime,'物防 +6，韌性上限提高 15%，承受暴擊傷害降低 15%。',{armor:6,poiseRate:.15,criticalMitigation:.15}),
  passive('碎甲狂暴','quake',embers,'普攻與技能穿透 +18%；暴擊追加 32% 物理爆發傷害，冷卻 2.5 秒。',{penetration:.18}),
  passive('嗜血狂襲','cross',embers,'治療與吸血效果提高 15%；擊殺額外恢復 3% 最大生命與 6 點怒氣。',{healing:.15}),
  passive('斯巴達不屈','shield',embers,'最大生命 +32。受擊且生命降至 35% 或以下時，獲得最大生命 16% 的護盾並淨化，5 秒內攻擊力提高 22%，冷卻 30 秒。',{hp:32}),
];

const carnival='#eb85ec';
const cardStatus=(type,duration,value,other={})=>({type,duration,value,guaranteed:true,...other});
export const jesterAttacks=[
  row('死神撲克・三花齊射','arc','cone',7.2,1.75,11,5200,'cards',carnival,'扇形擲出三張念氣撲克，附加 4 秒流血。',{hits:3,angle:.52,cardAttack:true,conditions:[cardStatus('bleed',4000,undefined,{factor:.14})]}),
  row('伸縮念絲・牽引戲法','dash','target',7,1.35,13,6800,'cardThread',carnival,'拉近非首領目標；面對首領時改為側移和削韌。定身 1.4 秒、減速 35% 持續 4.5 秒。',{pull:2.2,bossShift:true,conditions:[cardStatus('root',1400),cardStatus('slow',4500,.35)]}),
  row('瘋狂輪盤・死神巨鐮','sword','selfRing',3.6,2.25,18,8500,'cardScythe',carnival,'輪盤 2 號具現巨鐮，破甲 22% 持續 5 秒。',{radius:3.6,roulette:2,exactRadius:true,conditions:[cardStatus('fracture',5000,.22)]}),
  row('瘋狂輪盤・魔導步槍','bolt','line',9.5,2.15,16,7400,'cardRifle','#e0b7ff','輪盤 4 號具現魔導步槍，直線貫穿，忽略 35% 防禦，暴擊率提高 25%。',{width:.65,armor:.65,criticalBonus:.25,roulette:4}),
  row('瘋狂輪盤・狂想重錘','quake','target',4.5,1.95,15,7800,'cardHammer',carnival,'輪盤 3 號具現重錘，暈眩 1 秒，削韌增加 50%。',{roulette:3,poiseRate:.5,conditions:[cardStatus('stagger',1000)]}),
  row('念氣彈力・連環鬼牌','arc','target',7.5,2.10,17,8200,'cards',carnival,'鬼牌彈射四段，最多四名敵人，每段附加 18% 易傷 5 秒。',{hits:4,chain:true,chainLimit:4,cardAttack:true,conditions:[cardStatus('exposed',5000,.18,{perHit:true})]}),
  row('終幕魔術・絕命撲克雨','star','selfRing',3.2,2.95,24,13000,'cardRain',carnival,'六段撲克雨，對流血或定身的目標增傷 25%；自身減速 15% 持續 2.5 秒。',{radius:3.2,hits:6,exactRadius:true,cardAttack:true,bonusAgainst:{condition:'bleed',alternates:['root'],multiplier:1.25,label:'終幕引爆'},selfDebuff:{type:'slow',value:.15,duration:2500,label:'念氣透支'}}),
];

export const jesterSupports=[
  row('輕薄的假象・幻影替身','shadow','self',0,0,12,8800,'cardDecoy',carnival,'留下一個替身並後躍，獲得 1.2 秒閃避無敵及 4 秒減傷 26%。',{retreat:1.8,illusion:true,windup:0,...buff('guard',.26,4000),fixedGuard:true,linkedBuff:{type:'jesterImmune',value:1,duration:1200}}),
  row('念氣增幅・伸縮自在','sun','self',0,0,16,12000,'cardThread',carnival,'8 秒內普攻和技能增傷 25%，暴傷增加 22%。',{...buff('power',.25,8000),linkedBuff:{type:'critDamage',value:.22,duration:8000}}),
  row('小丑舞步・詭魅疾行','dash','self',0,0,13,9800,'cardDecoy',carnival,'7 秒內移速、攻速各提高 25%，閃避率提高 15%。',{...buff('jesterSpeed',.25,7000),linkedBuff:{type:'evasion',value:.15,duration:7000}}),
  row('瘋狂輪盤・幸運抽獎','star','self',0,0,14,12500,'cardWheel',carnival,'8 秒內暴擊率提高 16%，技能冷卻縮減 20%。',{...buff('crit',.16,8000),linkedBuff:{type:'cooldownRate',value:.20,duration:8000}}),
  row('劇團謝幕・魔術花束','cross','self',0,0,14,12000,'heal',carnival,'立即回復 20% 最大生命及 15% 最大法力並淨化。',{heal:.20,fixedHeal:true,mana:.15,fixedMana:true,windup:0}),
  row('黏性陷阱・念氣蛛網','net','pool',6.8,0,15,10500,'cardThread',carnival,'在半徑 2.8 格布設念氣網，使敵人攻擊下降 22%、移速下降 42%，持續 5 秒。',{radius:2.8,exactRadius:true,netDuration:5000,trapDuration:5000,conditions:[cardStatus('weaken',5000,.22),cardStatus('slow',5000,.42)]}),
  row('大魔術師・不死戲法','shield','self',0,0,17,13500,'cardWheel',carnival,'獲得 22% 最大生命護盾，6 秒內免疫暈眩與定身。',{duration:6000,lifeShield:{hp:.22,defense:0,resistance:0}}),
];

export const jesterPassives=[
  passive('死神撲克大師','star',carnival,'暴擊率 +14%；飛牌暴擊時有 30% 機率追加追蹤鬼牌與流血。',{critical:.14}),
  passive('伸縮念氣特性','dash',carnival,'控制時間與削韌提高 20%；對定身、緩速或易傷的敵人增傷 18%。',{}),
  passive('瘋狂輪盤熟練','sword',carnival,'技能強度 +6、穿透 +16%；施放輪盤武器技後攻速提高 15% 持續 4 秒。',{skillPower:6,penetration:.16}),
  passive('小丑戲法身段','mist',carnival,'閃避率 +16%、移速 +6%；成功閃避回復 3% 最大法力、攻擊技能冷卻縮短 0.5 秒。',{evade:.16,moveSpeed:.06}),
  passive('雙重念氣性質','sun',carnival,'最大法力 +18、回魔 +1.4；完成三次技能後，下次攻擊技必暴且零耗魔。',{mp:18,manaRegen:1.4}),
  passive('終幕收割','fire',carnival,'對生命低於 35% 的目標暴傷 +30%；擊殺回復 3% 最大生命及 8 怒氣。',{}),
  passive('輕薄假象・替死魔術','shield',carnival,'最大生命 +26；生命不高於 35% 受擊時，獲得 16% 生命護盾 5 秒、淨化及 1.2 秒閃避無敵，冷卻 30 秒。',{hp:26}),
];
