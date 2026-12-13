// New skills use the same ranges and cast/impact scheduler as the original four.
const buff=(type,value,duration)=>({buff:{type,value,duration},duration});
const weakness=(type,value,duration)=>({debuff:{type,value,duration}});
const poison=(factor,duration,color)=>({dot:{name:'咒毒',factor,duration,color}});
const gold='#ffe09b', steel='#bce6fb', red='#ff9b78', violet='#c5a3f5', green='#9ee58a', cyan='#92e7ee';
const row=(name,icon,kind,range,power,mp,cooldown,style,color,description,spec={})=>
  ({name,icon,kind,range,power,mp,cooldown,style,color,description:description+(spec.push||spec.pull?' 對地圖首領（三階）以上目標無效。':''),windup:350,...spec});
const passive=(name,icon,color,description,mods)=>({name,icon,color,description,mods});

export const extraSkills = {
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
};

export const passiveSkills = {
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

const st=(type,value,duration)=>({type,value,duration,guaranteed:true});
const goldAstral='#fff0bc', blueAstral='#b4e6ff';
export const mageAttacks=[
  row('一般攻擊魔法・貫穿光束','bolt','line',9.5,1.80,11,4800,'astralBeam',goldAstral,'白金天藍光束貫穿直線，忽略 30% 魔法防禦。',{width:.60,armor:.70,windup:220,element:null}),
  row('極地奧義・絕對零度暴風雪','snow','pool',9.2,1.85,17,7500,'blizzard',blueAstral,'三波暴風雪使敵人減速 48% 持續 5 秒、定身 1.1 秒。',{radius:3,hits:3,exactRadius:true,windup:505,conditions:[st('slow',.48,5000),st('root',1,1100)]}),
  row('破滅雷擊・蒼穹審判雷','bolt','pool',9.2,1.95,18,7200,'chainbolt','#f1d174','黑金雷跳躍至最多五名敵人，每名只命中一次，沉默 1.8 秒並打斷詠唱。',{radius:2.8,chain:true,chainLimit:5,chainOnce:true,hits:5,hitWeights:[1,1,1,1,1],windup:425,conditions:[{...st('silence',1,1800),perHit:true}]}),
  row('地獄業火・焦土熔岩陣','fire','pool',9,2.05,19,8200,'astralLava','#f07766','深紅業火灼燒 5 秒，並降低魔防 24% 持續 5 秒。',{radius:2.8,exactRadius:true,windup:510,conditions:[{...st('burn',1,5000),factor:.15},st('magicArmor',.24,5000)]}),
  row('重力奇點・星辰坍縮','star','pool',8.8,1.70,16,8600,'astralGravity','#bca0ec','三段重力傷害，牽引一般怪並附加 22% 易傷 5 秒。',{radius:3.2,exactRadius:true,hits:3,pull:2.2,normalPullOnly:true,windup:450,conditions:[st('exposed',.22,5000)]}),
  row('星象寶庫・萬法齊射','star','target',9.5,2.35,20,9200,'astralVolley',blueAstral,'六面魔法陣接連射出冰、火、雷複合飛彈。',{hits:6,elements:['冰','火','雷','冰','火','雷'],windup:525}),
  row('大魔法使奧義・終焉隕星雨','fire','pool',9.5,2.85,25,13000,'meteor','#a3c4ff','三顆隕星造成三段爆發，附加 0.8 秒暈眩及 5 秒灼燒，反噬 +14。',{radius:3.4,exactRadius:true,hits:3,windup:720,conditions:[st('stagger',1,800),{...st('burn',1,5000),factor:.17}],costEffects:[{type:'strain',value:14}]}),
];

export const mageSupports=[
  row('防禦魔法・六角晶體結界','shield','self',0,0,13,9200,'astralWall',blueAstral,'5 秒內承傷降低 38%，異常抗性提高 20%。',{...buff('guard',.38,5000),fixedGuard:true,linkedBuff:{type:'conditionResistance',value:.20,duration:5000}}),
  row('魔力逆流・奧術超載','sun','self',0,0,16,12500,'astralField',goldAstral,'8 秒內普攻及法術增傷 26%，冷卻縮減 15%。',{...buff('power',.26,8000),linkedBuff:{type:'cooldownRate',value:.15,duration:8000}}),
  row('星辰冥想・法力湧泉','sun','self',0,0,0,12000,'astralField',blueAstral,'立即回復 35% 最大法力並淨化。',{mana:.35,fixedMana:true,windup:0}),
  row('飛行魔法・輕盈星步','dash','self',0,0,12,9500,'astralField',blueAstral,'7 秒內移速 +26%、閃避 +18%、前搖縮短 15%。',{...buff('speed',.26,7000),linkedBuff:{type:'evasion',value:.18,duration:7000},windupBuff:.15}),
  row('霜環禁錮・極寒擴散','snow','selfRing',3.6,0,14,10000,'frostRing',blueAstral,'半徑 3.6 格內定身 2 秒、減速 40% 持續 4.5 秒。',{radius:3.6,exactRadius:true,conditions:[st('root',1,2000),st('slow',.40,4500)]}),
  row('生命轉換・奧術護盾','shield','self',0,0,16,13000,'astralWall',blueAstral,'回復 12% 最大生命並取得吸收盾，容量為 65% 最大法力加 15% 最大生命，持續 7 秒。',{duration:7000,heal:.12,fixedHeal:true,lifeShield:{hp:.15,mp:.65,defense:0,resistance:0}}),
  row('大魔法使領域・魔力共鳴陣','star','self',0,0,18,14000,'astralField',goldAstral,'在原地展開 8 秒星陣，4 格內法術暴率 +18%，每秒回復 3% 最大法力。',{duration:8000,radius:4,mageField:true}),
];

export const magePassives=[
  passive('精靈魔導學識','sun',goldAstral,'技能強度 +7。交替命中冰、火、雷觸發元素共鳴，每 5 秒最多一次回復 2.5% 最大法力並獲得 6% 最大生命護盾。',{skillPower:7}),
  passive('龐大魔力源泉','sun',blueAstral,'最大法力 +24、回魔 +1.8；法力高於 70% 時技能增傷 14%。',{mp:24,manaRegen:1.8}),
  passive('魔力壓縮貫穿','bolt',goldAstral,'法術穿透 +18%；對定身、減速或易傷目標，法術暴率 +15%。',{magicPenetration:.18}),
  passive('高速詠唱技巧','dash',blueAstral,'施法前搖縮短 12%、冷卻縮減 8%。完成四次技能後，下個攻擊技零耗魔。',{spellWindup:.12,spellCooldown:.08}),
  passive('元素連鎖擴散','bolt',blueAstral,'法術暴傷 +24%。技能命中有 25% 機率對附近其他敵人濺射 30% 元素傷害，冷卻 3 秒。',{spellCritDamage:.24}),
  passive('星象魔導結界','shield',blueAstral,'魔防 +8、異常抗性 +12%；持有護盾時承傷再降低 12%。',{magicArmor:8,statusResistance:.12}),
  passive('千載大魔法使・危機防護','shield',goldAstral,'最大生命 +28；受擊踏入 35% 死線時，取得 18% 最大生命護盾 5 秒、淨化並擊退近身一般怪，冷卻 30 秒。',{hp:28}),
];

const chakraBlue='#b4ebff',chakraViolet='#d0a0ff',chakraFire='#ff8e58';
const ninjaVenom={...st('poison',1,4000),factor:.09,stackMode:'independent',maxStacks:6,perHit:true};
export const ninjaAttacks=[
  row('雷遁・千鳥雷切','bolt','line',3.8,1.95,12,5200,'chakraLance',chakraBlue,'交錯突刺貫穿直線，暈眩 0.75 秒並可打斷詠唱。',{width:.57,travel:'charge',windup:175,interruptHit:0,conditions:[st('stagger',1,750)]}),
  row('火遁・豪火球之術','fire','pool',6.5,1.85,15,6800,'chakraFireball',chakraFire,'火球爆炸半徑 2.8 格，灼燒 5 秒並致盲 28% 持續 4 秒。',{radius:2.8,exactRadius:true,windup:265,ninjutsu:true,conditions:[{...st('burn',1,5000),factor:.16},st('blind',.28,4000)]}),
  row('風遁・螺旋手裏劍','star','pool',7.2,2.15,18,8200,'chakraShuriken','#b8fff2','半徑 2.7 格內四段切割，破甲 24% 持續 5 秒。',{radius:2.7,exactRadius:true,hits:4,windup:350,ninjutsu:true,conditions:[st('fracture',.24,5000)]}),
  row('時空間・飛雷神二段斬','dash','target',6.8,2.10,16,7400,'chakraBlink','#ffd781','瞬移至目標背後，兩段必暴斬擊附加 22% 易傷 5 秒。',{hits:2,windup:0,travel:'through',meleeContact:true,ninjaBlink:true,alwaysCritical:true,conditions:[st('exposed',.22,5000)]}),
  row('多重影分身・連彈亂舞','shadow','target',3.4,2.35,19,8800,'chakraClones',chakraViolet,'四名影分身從四方協同攻擊，共五段連擊並留下 4.5 秒流血。',{hits:5,windup:265,conditions:[{...st('bleed',1,4500),factor:.12}]}),
  row('暗器奧義・八門毒千本雨','star','cone',5.8,1.65,14,7000,'chakraNeedles','#a4ef8d','三波毒針各自施加 4 秒劇毒，減速 40% 持續 4 秒、禁療 40% 持續 6 秒。',{radius:5.8,angle:.66,hits:3,windup:225,conditions:[ninjaVenom,st('slow',.40,4000),st('antiheal',.40,6000)]}),
  row('禁術奧義・天照黑炎與八門夜凱','fire','pool',4.5,3.05,25,13500,'chakraTiger','#fc666e','猩紅猛虎撞擊半徑 3.2 格，共四段傷害、黑炎灼燒與 0.8 秒暈眩。自身減速 15% 持續 2.5 秒。',{radius:3.2,exactRadius:true,travel:'charge',hits:4,windup:455,conditions:[{...st('burn',1,5000),factor:.21},st('stagger',1,800)],selfDebuff:{type:'slow',value:.15,duration:2500}}),
];
export const ninjaSupports=[
  row('忍法・木葉替身術','mist','self',0,0,12,8500,'chakraDecoy',chakraBlue,'留下木樁與煙幕後撤瞬移，1.4 秒內免受傷害。',{windup:0,retreat:2.5,ninjaSubstitute:true,...buff('ninjaImmune',1,1400)}),
  row('八門遁甲・開門疾風','dash','self',0,0,15,11500,'chakraGate','#7af5b1','8 秒內攻速與移速 +28%。',buff('chakraSpeed',.28,8000)),
  row('寫輪眼・洞察見切','star','self',0,0,14,11000,'chakraEye','#ff7376','8 秒內閃避率 +25%、暴擊率 +20%。',{...buff('evasion',.25,8000),linkedBuff:{type:'crit',value:.20,duration:8000}}),
  row('陰封印・百豪查克拉回復','cross','self',0,0,0,13000,'chakraRenew','#a6ffe0','立即回復 25% 最大法力及 18% 最大生命，並淨化負面狀態。',{windup:0,mana:.25,heal:.18,fixedMana:true,fixedHeal:true}),
  row('土遁・霧隱暗殺潛行','mist','self',0,0,13,9500,'chakraMist',chakraViolet,'4 秒內潛行，首個命中必暴並提高 40% 傷害。',buff('ninjaStealth',1,4000)),
  row('通靈之術・忍犬束縛陣','spirit','selfRing',0,0,15,11000,'chakraHounds','#ebc486','召出忍犬拘束半徑 3.2 格內的敵人 1.8 秒，並降低其攻擊 22% 持續 5 秒。',{radius:3.2,exactRadius:true,conditions:[st('root',1,1800),st('weaken',.22,5000)]}),
  row('須佐之鎧・查克拉護體','shield','self',0,0,18,14000,'chakraArmor',chakraViolet,'取得 24% 最大生命護盾 6 秒，期間免疫暈眩、定身與沉默。',{duration:6000,lifeShield:{hp:.24,defense:0,resistance:0}}),
];
export const ninjaPassives=[
  passive('暗部暗殺術・背刺斬殺','sword',chakraViolet,'物攻 +5。煙幕、潛行或瞬身後命中有 32% 機率造成 2.8 倍暴擊，可斬殺生命低於 30% 的一般怪。',{power:5}),
  passive('神速體術・查克拉流動','dash',chakraBlue,'攻速 +12%、移速 +8%；完成施法後再加速 2 秒。',{haste:.12,moveSpeed:.08}),
  passive('寫輪眼・動態視力','star','#ff7376','閃避率 +16%；閃避回復 2.5% 最大法力並縮短攻擊技能冷卻 0.6 秒。',{evade:.16}),
  passive('一擊必殺・急所貫穿','sword',chakraBlue,'暴擊率 +14%、暴傷 +22%、穿透 +16%。',{critical:.14,physicalCritDamage:.22,penetration:.16}),
  passive('千鳥淬毒・五遁精通','flask','#a4ef8d','中毒與灼燒持續傷害 +20%；命中有 25% 機率附加 4 秒獨立劇毒。',{}),
  passive('影分身協同攻擊','shadow',chakraViolet,'命中有 24% 機率由影分身追加 32% 斬擊，冷卻 2.5 秒。',{}),
  passive('木葉傳承・替身保命','shield',chakraViolet,'最大生命 +26。生命不高於 35% 受擊時，獲得 16% 最大生命護盾 5 秒、淨化與 1.2 秒無敵，冷卻 30 秒。',{hp:26}),
];

const transmuteBlue='#98e8ff', transmuteRed='#ff7868', aquaRegia='#a8f792';
const corrosion=(type)=>({...st(type,.20,6000),stackMode:'stack',maxStacks:2});
export const alchemistAttacks=[
  row('地質鍊成・突刺石柱陣','stone','line',6.6,1.85,11,5200,'alchemySpire',transmuteBlue,'沿直線鍊成三道貫穿岩柱，破甲 22% 持續 5 秒。',{width:.83,hits:3,windup:390,conditions:[st('fracture',.22,5000)]}),
  row('焰之鍊金・響指爆炎柱','fire','pool',7.2,2.05,16,6800,'alchemyFire','#ff9762','引爆半徑 2.8 格火柱，灼燒 5 秒、致盲 26% 持續 4 秒。',{radius:2.8,exactRadius:true,windup:265,conditions:[{...st('burn',1,5000),factor:.16},st('blind',.26,4000)]}),
  row('機械鎧變形・鋼刃突進連斬','sword','target',4.2,1.95,14,6400,'alchemyBlade','#d2ecff','突進近身後用右臂鋼刃連斬兩次，流血 4.5 秒、暈眩 0.7 秒。',{hits:2,windup:210,physicalSkill:true,meleeContact:true,meleeRush:true,travel:'lunge',conditions:[{...st('bleed',1,4500),factor:.13},st('stagger',1,700)]}),
  row('王水腐蝕・強酸爆裂燒瓶','flask','pool',6.8,1.65,13,6000,'alchemyAcid',aquaRegia,'投擲王水燒瓶，半徑 2.4 格內雙防各削弱 20%，持續 6 秒，最多疊兩層。',{radius:2.4,exactRadius:true,throwable:true,windup:255,conditions:[corrosion('fracture'),corrosion('magicArmor')]}),
  row('轟鳴鍊成・巨龍石砲齊射','stone','pool',7.8,2.25,19,8500,'alchemyCannon',transmuteBlue,'鍊成龍頭石砲，連轟三發半徑 2.6 格的岩彈，每擊削韌 +45%。',{radius:2.6,exactRadius:true,hits:3,windup:420,poiseRate:.45}),
  row('焦油膠質・深淵泥沼禁錮','flask','pool',7,1.50,15,7600,'alchemyTar','#bd93ea','半徑 2.8 格內定身 1.6 秒，並附加減速 45%、易傷 20%，各持續 5 秒。',{radius:2.8,exactRadius:true,windup:385,conditions:[st('root',1,1600),st('slow',.45,5000),st('exposed',.20,5000)]}),
  row('禁忌鍊成・賢者之石滅世爆轟','bolt','pool',7.5,3,25,13500,'alchemyNova',transmuteRed,'半徑 3.4 格四段雙色雷暴，暈眩 0.8 秒、灼燒 5 秒。反噬 +15，扣除當前生命 3%。',{radius:3.4,exactRadius:true,hits:4,windup:540,conditions:[st('stagger',1,800),{...st('burn',1,5000),factor:.20}],selfDebuff:[{type:'strain',value:15},{type:'selfDamage',value:.03,basis:'currentHp'}]}),
];
export const alchemistSupports=[
  row('秘銀膠質・碳纖維硬化護盾','shield','self',0,0,13,9200,'alchemyCarbon',transmuteBlue,'5 秒內承傷降低 36%，並回復 12% 最大生命。',{...buff('guard',.36,5000),heal:.12,fixedHeal:true,fixedGuard:true}),
  row('等價交換・賢者超載催化','fire','self',0,0,16,12000,'alchemyCatalyst',transmuteRed,'8 秒內普攻與技能傷害 +28%、冷卻縮減 15%。',{...buff('power',.28,8000),linkedBuff:{type:'cooldownRate',value:.15,duration:8000}}),
  row('腎上腺素・鍊金狂熱藥劑','flask','self',0,0,12,9500,'alchemyTonic',aquaRegia,'8 秒內移速與攻速 +24%。',buff('alchemyHaste',.24,8000)),
  row('大地的脈動・鋼鐵城壁','shield','selfRing',0,0,15,11500,'alchemyWall',transmuteBlue,'半徑 3.2 格內震退非首領敵人，獲得 20% 最大生命護盾，維持 6 秒。',{radius:3.2,exactRadius:true,push:1.65,duration:6000,lifeShield:{hp:.20,defense:0,resistance:0}}),
  row('賢者生命靈藥・細胞再生','cross','self',0,0,15,12000,'alchemyRenew','#aaffdc','立即回復 24% 最大生命並淨化可解除狀態。',{windup:0,heal:.24,fixedHeal:true}),
  row('精神鍊成・魔力回路再構築','sun','self',0,0,0,13000,'alchemyCircuit',transmuteBlue,'立即回復 32% 最大法力並清除 15 點反噬。',{windup:0,mana:.32,fixedMana:true,reduceStrain:15}),
  row('真理的加護・不壞機械鎧','shield','self',0,0,17,14000,'alchemyArmor','#bbd9fa','獲得 22% 最大生命護盾 6 秒，並免疫暈眩、定身、沉默與擊退。',{duration:6000,lifeShield:{hp:.22,defense:0,resistance:0}}),
];
export const alchemistPassives=[
  passive('無陣鍊成天才','bolt',transmuteBlue,'技能強度 +6，命中帶負面狀態的敵人時有 30% 機率向周圍其他敵人濺射 32% 傷害。',{spell:6}),
  passive('物質分解與重組','stone',transmuteBlue,'物理與法術穿透 +16%，中毒、灼燒與流血傷害 +18%。',{penetration:.16}),
  passive('精鋼機械鎧（Automail）','sword','#d2ecff','物防 +6、攻速 +10%；3 格內的機械鎧鋼刃普攻傷害 +20%。',{armor:6,haste:.10,automailDamage:.20}),
  passive('精密等價計算','sun',transmuteBlue,'最大法力 +18、耗魔 -12%；每完成四次技能，下次攻擊技冷卻縮短 30%。',{mp:18,manaDiscount:.12}),
  passive('藥劑與煉金大師','flask',aquaRegia,'藥水與治療效果 +20%，暴擊追加 28% 元素爆炸傷害，冷卻 2.5 秒。',{healing:.20,potionPower:.20}),
  passive('真理之門的知識','star',transmuteRed,'異常命中與持續時間 +18%；反噬上限 +20、自然退散速度 +25%。',{statusChance:.18,statusDuration:.18,karmaCapacity:20,strainDecay:.25}),
  passive('賢者之石的奇蹟','shield',transmuteRed,'最大生命 +28，受擊踏入 35% 死線時獲得 18% 最大生命護盾 5 秒、淨化並立即回復 10% 生命，冷卻 30 秒。',{hp:28}),
];

const swordBlue='#91d9ff', bladeGold='#ffca8d', arrowRed='#f9777f', petalPink='#f0a4fc';
export const archerAttacks=[
  row('幻想崩壞・偽螺旋劍','arrow','line',11.2,1.95,12,5400,'projectionSpiral',swordBlue,'投影螺旋劍貫穿直線上的敵人，忽略 30% 護甲，降低護甲 20% 持續 5 秒。',{armor:.70,width:.60,windup:340,conditions:[st('fracture',.20,5000)]}),
  row('赤原獵犬・必中追蹤箭','arrow','target',11,1.90,15,6800,'projectionHound',arrowRed,'兩發赤紅追蹤劍矢無視閃避，命中附加 24% 易傷，持續 5.5 秒。',{hits:2,alwaysHit:true,windup:280,conditions:[st('exposed',.24,5500)]}),
  row('疾風連珠・五連流星矢','arrow','target',10.5,2.05,14,6000,'projectionMeteor',bladeGold,'接連投影五發流星劍矢，五段合計 2.05 倍傷害。',{hits:5,windup:230}),
  row('縛影天網・重力束縛箭','net','pool',9.8,1.45,13,7400,'projectionNet',swordBlue,'半徑 2.4 格的光網使敵人定身 1.6 秒、移速降低 45% 持續 5 秒。',{radius:2.4,exactRadius:true,windup:300,conditions:[st('root',1,1600),st('slow',.45,5000)]}),
  row('雙刀投影・鶴翼三連反擊','sword','target',3.6,1.95,14,6600,'projectionTwin',bladeGold,'突進貼身後以黑白雙刀連斬三次，流血 4.5 秒，完成後向後翻躍 2.5 格。',{hits:3,meleeContact:true,meleeRush:true,travel:'lunge',retreatAfter:2.5,windup:235,conditions:[{...st('bleed',1,4500),factor:.12}]}),
  row('極寒冰晶・貫穿霜滅矢','snow','line',10.8,1.85,17,8000,'projectionFrost',swordBlue,'冰晶箭貫穿直線並在落點半徑 2.5 格爆裂，暈眩 0.85 秒，攻速降低 15% 持續 4.5 秒。',{radius:2.5,width:.60,lineBurst:true,windup:355,conditions:[st('stagger',1,850),st('attackSpeed',.15,4500)]}),
  row('固有結界・無限劍制萬劍雨','sword','pool',10.5,3.05,25,13500,'projectionRain',bladeGold,'半徑 3.5 格內落下七波投影劍，削韌 +50%、破甲 25% 持續 5 秒，施術者移速降低 15% 持續 2.5 秒。',{radius:3.5,exactRadius:true,hits:7,poiseRate:.50,windup:510,conditions:[st('fracture',.25,5000)],selfDebuff:{type:'slow',duration:2500,value:.15}}),
];
export const archerSupports=[
  row('游俠後躍・神速脫離','dash','self',0,0,11,7200,'projectionEscape',swordBlue,'往遠離敵人的方向後躍 3 格，1.2 秒內免傷，4 秒內移速 +20%。',{retreat:3,windup:100,...buff('archerImmune',1,1200),linkedBuff:{type:'speed',value:.20,duration:4000}}),
  row('心眼（真）・鷹眼極限專注','arrow','self',0,0,15,11500,'projectionSight',bladeGold,'8 秒內暴擊率 +22%、暴擊傷害 +25%。',{...buff('crit',.22,8000),linkedBuff:{type:'critDamage',value:.25,duration:8000}}),
  row('風神祝福・疾風連射陣','wind','self',0,0,16,12500,'projectionWind',swordBlue,'8 秒內攻速 +28%、移速 +15%。',{...buff('haste',.28,8000),linkedBuff:{type:'speed',value:.15,duration:8000}}),
  row('熾天覆七重圓環・魔力護盾','shield','self',0,0,17,13500,'projectionPetals',petalPink,'展開 24% 最大生命護盾，5 秒內遠程與法術承傷降低 35%。',{...buff('rangedGuard',.35,5000),lifeShield:{hp:.24,defense:0,resistance:0}}),
  row('自然調息・精靈甘露','cross','self',0,0,14,12000,'projectionRenew','#9bf8cf','立即回復 22% 最大生命及 20% 最大法力，淨化可解除的負面狀態。',{windup:0,heal:.22,mana:.20,fixedHeal:true,fixedMana:true}),
  row('狙擊姿態・貫穿充能','arrow','self',0,0,15,11500,'projectionSnipe',bladeGold,'7 秒內遠程傷害 +26%、遠程射程 +1.5 格。',{...buff('rangedPower',.26,7000),linkedBuff:{type:'rangedReach',value:1.5,duration:7000}}),
  row('風行者庇護・幻影步法','mist','self',0,0,16,13500,'projectionFootwork',swordBlue,'6 秒內閃避率 +30%，並免疫定身與減速。',buff('evade',.30,6000)),
];
export const archerPassives=[
  passive('千里眼・超遠程狙殺','arrow',bladeGold,'物攻 +5；攻擊 5 格以外的敵人時，暴擊傷害 +35%、總傷害 +12%。',{power:5}),
  passive('神速開弓・弦鳴','wind',swordBlue,'攻速 +12%，暴擊後 2.5 秒內攻速及移速再各 +12%。',{haste:.12}),
  passive('投影魔術・多重箭矢','arrow',swordBlue,'普攻有 28% 機率追加兩支各為 35% 傷害的追蹤箭，首領削韌 +20%。',{}),
  passive('弱點洞悉・貫穿箭術','arrow',arrowRed,'暴擊率 +14%、基礎穿透 +18%。',{critical:.14,penetration:.18}),
  passive('致命劇毒與螺旋裂傷','flask','#9ceca6','持續傷害 +18%；命中有 25% 機率造成獨立計時的 4 秒劇毒。',{dot:.18}),
  passive('心眼（偽）・危機迴避','mist',swordBlue,'閃避 +14%、移速 +6%；成功閃避時攻擊技能冷卻縮短 0.6 秒。',{evade:.14,moveSpeed:.06}),
  passive('英靈守護・熾天結界','shield',petalPink,'最大生命 +26；受擊踏入 35% 死線時獲得 16% 最大生命護盾 5 秒，淨化並往後躍開，冷卻 30 秒。',{hp:26}),
];

const morningGold='#fff0ae', seraphBlue='#b9e9ff', mercyLight='#d8ffce';
const holyBurn={...st('burn',1,5000),factor:.15,color:morningGold};
export const priestAttacks=[
  row('晨星懲戒・聖光審判柱','sun','target',9,1.90,12,5200,'seraphJudgment',morningGold,'降下白金光柱，沉默 1.7 秒並打斷詠唱。',{windup:335,interruptHit:0,conditions:[st('silence',1,1700)]}),
  row('神聖奉獻・聖光淨化領域','sun','pool',8.5,1.85,16,7500,'seraphConsecrate',morningGold,'半徑 2.8 格內三段神聖傷害，附帶 5 秒神聖灼燒與 22% 虛弱。',{radius:2.8,exactRadius:true,hits:3,windup:360,conditions:[holyBurn,st('weaken',.22,5000)]}),
  row('朗基努斯・破邪聖光槍','spear','line',9.8,2.05,15,6400,'seraphLance',seraphBlue,'神聖長槍貫穿並忽略 30% 魔防，解除敵人增益，降低其受治療量 35% 持續 5.5 秒。',{width:.66,armor:.70,purge:true,windup:315,conditions:[st('antiheal',.35,5500)]}),
  row('天使審判・聖光脈衝波','sun','pool',8.2,1.75,16,7400,'seraphPulse',morningGold,'半徑 2.6 格內擊退非首領敵人，易傷 22% 持續 5 秒，自身回復 14% 最大生命。',{radius:2.6,exactRadius:true,push:1.3,heal:.14,fixedHeal:true,windup:310,conditions:[st('exposed',.22,5000)]}),
  row('聖堂鐘鳴・震魂聖音','voice','selfRing',0,1.65,17,8500,'seraphBell',morningGold,'金鐘震懾半徑 3.6 格內敵人，暈眩 1 秒，削韌 +45%。',{radius:3.6,exactRadius:true,poiseRate:.45,windup:365,conditions:[st('stagger',1,1000)]}),
  row('熾天使之劍・聖光七連裁決','sword','target',9.2,2.35,19,9000,'seraphFeathers',seraphBlue,'七枚白金羽刃依次命中，對亡靈、惡魔傷害 +25%。',{hits:7,holy:1.25,windup:300}),
  row('終極神蹟・大天使末日審判','sun','pool',9,3,25,13500,'seraphFinal',morningGold,'半徑 3.5 格內降下四道太陽光柱，暈眩 0.85 秒並施加 5 秒神聖灼燒。施放後 2.5 秒耗魔 +20%。',{radius:3.5,exactRadius:true,hits:4,windup:510,conditions:[st('stagger',1,850),holyBurn],selfDebuff:{type:'manaCost',value:.20,duration:2500}}),
];
export const priestSupports=[
  row('聖光治癒術・神恩沐浴','cross','self',0,0,15,5500,'seraphHeal',mercyLight,'為自身和附近 6.5 格內友軍各回復 34% 最大生命，並各移除一項負面狀態。',{heal:.34,partyRange:6.5,fixedHeal:true}),
  row('天使聖幕・神聖守護盾','shield','self',0,0,16,9500,'seraphShield',seraphBlue,'6 秒內承傷減少 36%，並獲得 18% 最大生命吸收盾。',{...buff('guard',.36,6000),fixedGuard:true,lifeShield:{hp:.18,defense:0,resistance:0}}),
  row('神聖祈禱・全能戰神祝福','sun','self',0,0,15,11500,'seraphPrayer',morningGold,'自身和附近 6.5 格友軍獲得 8 秒攻擊力 +24% 及暴擊率 +15%。',{...buff('power',.24,8000),linkedBuff:{type:'crit',value:.15,duration:8000},partyRange:6.5,shareBuffs:true}),
  row('聖靈恩典・生命之泉','cross','self',0,0,14,10500,'seraphSpring',mercyLight,'5 秒內每秒回復 7% 最大生命，期間異常抗性 +30%。',{...buff('statusResist',.30,5000),renew:.35,renewEvery:1000,fixedHeal:true}),
  row('神蹟・大淨化與魔力復甦','cross','self',0,0,0,13000,'seraphPurify',seraphBlue,'立即回復 32% 法力及 15% 生命，清除可淨化負面狀態與全部反噬。',{windup:0,heal:.15,mana:.32,fixedHeal:true,fixedMana:true,clearStrain:true}),
  row('聖光疾行・天使羽步','wind','self',0,0,12,9500,'seraphStride',seraphBlue,'7 秒內移速及攻速 +24%、閃避率 +15%。',{...buff('seraphHaste',.24,7000),linkedBuff:{type:'evasion',value:.15,duration:7000}}),
  row('不滅神諭・奇蹟免死結界','shield','self',0,0,18,14500,'seraphMiracle',morningGold,'6 秒內免疫暈眩、定身、沉默與擊退；第一次致命傷保留 1 HP 並立刻回復 20% 最大生命。',buff('priestMiracle',.20,6000)),
];
export const priestPassives=[
  passive('仁愛與審判誓詞','cross',mercyLight,'治療及護盾效果 +20%。治療或輔助施法時釋放神聖光波，對不死與惡魔傷害額外 +30%。',{priestHealing:.20,shieldPower:.20}),
  passive('神聖魔力充盈','sun',seraphBlue,'技能強度 +7、每秒回魔 +1.6；施法前法力高於 60% 時，神聖攻擊技傷害 +16%。',{spell:7,manaRegen:1.6}),
  passive('破邪聖光貫穿','spear',morningGold,'基礎法術穿透 +18%；對灼燒、虛弱或易傷目標暴擊率 +15%。',{magicPenetration:.18}),
  passive('聖紋堅定護體','shield',seraphBlue,'魔防 +8、物防 +5、受控時間縮短 22%。',{magicArmor:8,armor:5,controlResist:.22}),
  passive('晨星暴擊共鳴','sun',morningGold,'法術暴擊率 +12%、暴擊傷害 +22%；神聖技能暴擊時回復 3% 最大法力及生命，冷卻 2.5 秒。',{magicCritical:.12,spellCritDamage:.22}),
  passive('天使恩典光環','spirit',seraphBlue,'技能冷卻縮減 10%，周圍 6.5 格內友軍召喚物與古代英雄攻防 +15%。',{spellCooldown:.10}),
  passive('神蹟復甦・熾天使守護','shield',morningGold,'最大生命 +28；受擊踏入 35% 死線時獲得 18% 最大生命護盾 5 秒、淨化並回復 15% 生命，冷卻 30 秒。',{hp:28}),
];

// Heavy knight arts. Guardian spending and shield interactions resolve in combat.
export const knightAttacks=[
  row('聖盾飛擲・迴旋破陣','shield','target',6.8,1.65,11,5200,'boomerang',steel,'塔盾回旋彈擊，附加總雙防 40% 的傷害，繳械 1.2 秒。',{width:1.32,aimShape:'line',defenseHit:.40,shieldBounce:{cap:4,radius:2.8},conditions:[{type:'disarm',duration:1200,guaranteed:true}]}),
  row('影踏・鎖影牽引陣','chain','selfRing',0,.95,15,8800,'chains',violet,'牽引 6 格內最多 10 名敵人並定身 1.8 秒。後續攻擊對被此招定身的目標必中。首領改為削韌。',{radius:6,cap:10,pull:4.5,exactRadius:true,alwaysHit:true,knightBind:true,conditions:[{type:'root',duration:1800,guaranteed:true}]}),
  row('巨盾猛擊・守護重牙','shield','pool',2.8,1.55,13,6200,'slam',steel,'前衝盾擊附加總雙防 80% 傷害、暈眩 1.3 秒與破甲 20%（5 秒）。消耗全部守護印記，每層附加總雙防 24% 的混合傷害與削韌。',{radius:2.6,windup:445,advance:1.9,defenseHit:.80,guardianBurst:true,bonusPoise:36,conditions:[{type:'stagger',duration:1300,guaranteed:true},{type:'fracture',value:.20,duration:5000,guaranteed:true}]}),
  row('重裝騎士衝鋒・鋼鐵突貫','dash','line',4.4,1.45,13,6800,'dash',steel,'持盾沿直線突進，附加總雙防 50% 傷害。立即獲得一層守護印記，2.5 秒內承傷降低 28%。',{width:.94,travel:'charge',defenseHit:.50,guardianGain:1,fixedGuard:true,...buff('guard',.28,2500)}),
  row('重鎧十字斬・雙重裁決','sword','target',2.7,1.85,14,6500,'knightCross',steel,'盾推接長劍橫斬，兩段合計附加總雙防 60% 傷害，魔防降低 20%（5 秒）。',{hits:2,defenseHit:.60,conditions:[{type:'magicArmor',value:.20,duration:5000,guaranteed:true}]}),
  row('黑銀劍盾風暴・堅壁掃蕩','spin','selfRing',0,1.90,16,7800,'knightStorm',steel,'旋轉劍盾，掃蕩 3.2 格內敵人三段，附加總雙防 65% 傷害。每名成功命中的敵人回復 2% 最大生命。',{radius:3.2,hits:3,defenseHit:.65,healPerTarget:.02}),
  row('奧義：不惜身命・燻赫狂牙','blade','line',5.2,2.55,26,13500,'waves','#fd3c4c','將總雙防 140% 轉為攻擊力，斬出巨型狂牙劍氣。使目標易傷 25%（5 秒），自身承傷增加 10%（3 秒）。',{width:1.5,windup:1190,defensePower:1.4,conditions:[{type:'exposed',value:.25,duration:5000,guaranteed:true}],selfDebuff:{type:'backlash',label:'狂亂過載',value:.10,duration:3000}}),
];
export const knightSupports=[
  row('城壁反擊・絕對防禦陣','shield','self',0,0,16,11000,'dome',steel,'3.5 秒內承傷降低 60% 並抵抗控制。每次受擊累積一層守護印記，向來襲方向放出總雙防 ×1.0 的反震。',{wallCounter:1,fixedGuard:true,...buff('guard',.60,3500)}),
  row('生命護盾・聖銀壁壘','shield','self',0,0,15,10800,'dome',steel,'7 秒吸收護盾，容量為 25% 最大生命加總雙防的 1.5 倍。護盾存在時承傷降低 15%，異抗 +15%。',{duration:7000,lifeShield:{hp:.25,defense:1.5,resistance:.15}}),
  row('榮耀決鬥・騎士戰吼','voice','selfRing',0,0,13,12000,'shout',gold,'嘲諷 6.5 格內最多 10 名敵人 12 秒，6 秒內自身雙防 +20%。',{radius:6.5,cap:10,exactRadius:true,alwaysHit:true,taunt:12000,...buff('defenseRate',.20,6000)}),
  row('王國遠征號角・威壓','voice','selfRing',0,0,14,10500,'shout',steel,'使 5 格內的敵人攻擊降低 22%、移速降低 25%，維持 6 秒。',{radius:5,exactRadius:true,conditions:[{type:'weaken',value:.22,duration:6000,guaranteed:true},{type:'slow',value:.25,duration:6000,guaranteed:true}]}),
  row('聖光禱言・戰地急救','cross','self',0,0,14,11000,'heal',gold,'立即回復 24% 最大生命並解除可淨化的負面狀態。',{heal:.24,fixedHeal:true}),
  row('重裝突進・戰術步伐','dash','self',0,0,12,9500,'dash',steel,'7 秒內移速與攻速 +22%，免疫減速。',buff('knightTempo',.22,7000)),
  row('不滅誓約・鋼鐵聖域','shield','self',0,0,17,13500,'bastion',steel,'6 秒內承傷降低 35%，免疫暈眩、定身、沉默與擊退。',{fixedGuard:true,...buff('guard',.35,6000)}),
];
export const knightPassives=[
  passive('重鎧的誓約・負盾訓練','shield',gold,'最大生命 +26。持盾有 22% 機率格擋物理攻擊、反震並回血；受擊累積守護印記，最多 5 層。攻擊技能附加總雙防 15% 傷害。',{hp:26,knightDefenseHit:.15}),
  passive('不朽壁壘・雙防轉傷','shield',steel,'物防 +8。格擋額外取得一層守護印記，攻擊技能附加總雙防 12% 傷害。暴擊追加 28% 傷害，冷卻 2.5 秒。',{armor:8,knightDefenseHit:.12}),
  passive('盾角卸力・鋼鐵紀律','shield',steel,'物防 +6、韌性上限 +18%，受控時間縮短 22%。',{armor:6,poiseRate:.18,controlResist:.22}),
  passive('銀誓抗魔・符文板甲','cross',steel,'魔防 +8、異常抗性 +14%。擁有吸收護盾時，雙防另加 12%。',{magicArmor:8,statusResistance:.14,knightShieldDefense:.12}),
  passive('十字軍審判・反擊共鳴','sword',gold,'技能強度 +6、普攻 +5。施放輔助技後，下次攻擊技能必中且傷害 +22%。',{spell:6,basicPower:5}),
  passive('王國威嚴・戰陣統御','sun',steel,'常駐承傷降低 8%。攻擊技能命中時，對附近其他敵人追加 24% 震盪傷害，冷卻 3.5 秒。',{resist:.08}),
  passive('死線的暴龍','sun','#ff5a67','最大生命 +30。生命低於 30% 受擊時淨化並獲得 18% 最大生命護盾。6 秒內攻擊、攻速與防轉攻效率各 +45%，冷卻 30 秒。',{hp:30}),
];
