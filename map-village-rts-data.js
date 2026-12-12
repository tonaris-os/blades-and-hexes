export const villageSize=160;
export const villageMilitaryCaps=Object.freeze({infantry:20,ranged:15,cavalry:10,siege:5});
export const militaryCapacityByBuilding=Object.freeze({barracks:['infantry',4],range:['ranged',3],stable:['cavalry',2],workshop:['siege',1]});
export const villageCenter={x:60,y:60};
export const villageCaps={villagers:6,army:50,buildings:280};
export const resourceNames={food:'肉類',wood:'木頭',gold:'原礦黃金',stone:'石頭'};
export const resourceNodes=[
  {id:'berries',name:'漿果叢',kind:'food',x:50,y:55},
  {id:'orchard',name:'野果林',kind:'food',x:74,y:72},
  {id:'woods',name:'松林',kind:'wood',x:53,y:68},
  {id:'cedar',name:'香杉林',kind:'wood',x:78,y:55},
  {id:'gold',name:'金礦脈',kind:'gold',x:68,y:53},
  {id:'amber',name:'山麓金脈',kind:'gold',x:45,y:73},
  {id:'stone',name:'採石場',kind:'stone',x:69,y:68},
  {id:'granite',name:'玄石礦場',kind:'stone',x:77,y:78},
  {id:'meadow',name:'東境獵場',kind:'food',x:113,y:42},
  {id:'old-oak',name:'南原古橡林',kind:'wood',x:73,y:123},
  {id:'gold-ridge',name:'曙光金嶺',kind:'gold',x:126,y:78},
  {id:'basalt-quarry',name:'南境玄武岩礦場',kind:'stone',x:107,y:121},
];
const build=(name,age,w,h,hp,seconds,cost,rest={})=>({name,age,w,h,hp,seconds,cost,...rest});
const rawVillageBuildings={
  center:build('城鎮中心',0,4,4,425,0,{}, {housing:1,depot:['food','wood','gold','stone']}),
  house:build('居住房屋',0,2,2,95,12,{wood:35},{housing:2}),
  lumber:build('伐木場',0,2,2,120,16,{wood:45},{depot:['wood']}),
  mill:build('磨坊',0,2,2,120,16,{wood:45},{depot:['food']}),
  farm:build('農田',0,2,2,65,11,{wood:25},{farm:true}),
  mine:build('採礦營地',0,2,2,145,17,{wood:45},{depot:['gold','stone']}),
  barracks:build('兵營',0,3,3,175,20,{wood:70}),
  range:build('射箭場',1,3,3,160,22,{wood:75}),
  stable:build('馬廄',1,3,3,190,22,{wood:85}),
  workshop:build('攻城武器製造所',2,4,3,240,27,{wood:125,gold:35}),
  tower:build('箭塔',1,2,2,200,19,{wood:35,stone:65},{attack:13,range:12}),
  wall:build('石牆',1,1,1,155,5,{stone:8}),
  gate:build('城門',1,2,1,260,10,{wood:15,stone:28}),
  mint:build('鑄幣廠',1,3,2,150,24,{wood:70,stone:45}),
  academy:build('研究院',1,3,3,195,25,{wood:90,stone:55}),
  blacksmith:build('村莊鐵匠舖',0,3,3,180,23,{wood:78,stone:45}),
  market:build('村莊市場',1,3,3,180,24,{wood:80,stone:40}),
};
export const villageBuildings=Object.fromEntries(Object.entries(rawVillageBuildings).map(([id,def])=>{
  if(id==='center')return [id,def];
  const {gold=0,wood=8,stone=Math.ceil(wood*.23),...more}=def.cost;
  return [id,{...def,cost:{...more,wood,stone:stone+gold}}];
}));
export const villageAges=[
  {name:'黑暗時代',cost:{},requires:[],seconds:0},
  {name:'封建時代',cost:{food:160,stone:35,wood:20},requires:['house','mill','barracks'],seconds:32},
  {name:'城堡時代',cost:{food:300,stone:120,wood:75},requires:['range','stable','mine'],seconds:45},
  {name:'帝王時代',cost:{food:550,stone:240,wood:150},requires:['workshop','tower','gate'],seconds:65},
];
function train(name,building,age,family,hp,attack,range,speed,seconds,cost,rest={}){
  const soldier=building!=='center'&&building!=='enemy';
  return {name,building,age,family,hp,attack,range,speed,seconds,
    cost:soldier?{food:cost.food??18+age*6,wood:cost.wood??8+age*4,stone:Math.max(5,cost.gold??age*4)}:cost,
    coins:soldier?Math.max(6+age*6,cost.gold??0):0,...rest};
}
export const villageCultures={east:'東亞與南洋',europe:'歐洲與地中海',america:'中南美洲',abyss:'古埃及與深淵'};
export const villageUnits={
  villager:train('村民','center',0,'civil',42,2,1,2.8,16,{food:40}),
  militia:train('民兵','barracks',0,'infantry',54,8,1.25,2.8,15,{food:28,gold:8},{upgrade:'sword'}),
  sword:train('劍兵勇士','barracks',1,'infantry',85,14,1.4,2.8,18,{food:42,gold:18}),
  spear:train('長槍兵','barracks',1,'infantry',64,9,2,2.65,16,{food:33,wood:18},{counter:'cavalry'}),
  bow:train('弓兵','range',1,'ranged',46,9,8,2.9,16,{wood:30,gold:16},{upgrade:'crossbow'}),
  crossbow:train('弩兵','range',2,'ranged',61,14,10,2.65,20,{wood:35,gold:28}),
  skirmisher:train('戰矛兵','range',1,'ranged',52,8,8,2.8,17,{food:24,wood:23},{counter:'ranged'}),
  scout:train('斥候騎兵','stable',1,'cavalry',76,12,1.5,4.3,20,{food:58},{upgrade:'knight'}),
  knight:train('騎士','stable',2,'cavalry',117,20,1.6,4,24,{food:65,gold:35},{upgrade:'paladin'}),
  paladin:train('重裝遊俠','stable',3,'cavalry',168,26,1.8,3.8,30,{food:80,gold:55}),
  ram:train('衝撞車','workshop',2,'siege',152,36,2,2.8,28,{wood:95,gold:40},{buildingPower:4}),
  onager:train('投石車','workshop',2,'siege',94,22,12,2.8,32,{wood:105,gold:55},{buildingPower:2.7,splash:3}),
  trebuchet:train('巨型投石機','workshop',3,'siege',112,31,18,2.4,39,{wood:135,gold:80},{buildingPower:4.6}),
  akazonae:train('赤備騎兵','stable',3,'cavalry',154,30,1.9,4.4,34,{food:85,wood:25,gold:58},
    {culture:'east',specialty:'烈焰長槍 · 首撞範圍擊退與破甲',chargeImpact:1.38}),
  teppo:train('幕府鐵炮足輕','range',3,'ranged',65,25,11,2.6,26,{food:32,wood:55,gold:48},
    {culture:'east',specialty:'鐵炮齊射 · 忽略 45% 護甲',pierce:.45}),
  legionary:train('羅馬龜甲重步兵','barracks',3,'infantry',156,21,1.55,2.55,25,{food:70,wood:28,gold:47},
    {culture:'europe',specialty:'龜甲方陣 · 正面遠程與攻城承傷減少 40%',testudo:.4}),
  jaguar_warrior:train('黑曜石捷豹死士','barracks',3,'infantry',112,24,1.55,3.85,25,{food:72,wood:20,gold:44},
    {culture:'america',specialty:'高速暴擊 · 對城門與箭塔傷害 ×1.6',critical:.24,fortifications:1.6}),
  war_chariot:train('阿努比斯戰車兵','stable',3,'cavalry',159,30,2.2,4.05,35,{food:80,wood:60,gold:58},
    {culture:'abyss',specialty:'雙馬戰車 · 首撞貫穿步兵陣線',chargeImpact:1.28}),
  raider:train('海盜掠奪者','enemy',0,'infantry',48,7,1.5,3.05,0,{}),
  demon:train('荒野妖魔','enemy',0,'infantry',67,11,1.6,3.1,0,{}),
};
export const villageCampaigns={
  shogun:{name:'東亞幕府山城',culture:'東亞',age:2,gate:340,tower:130,center:390,guards:['spear','bow','sword','scout'],
    resources:{food:360,wood:320,gold:240,stone:180},page:'iga',title:'破關武勳'},
  roman:{name:'羅馬軍團要塞',culture:'地中海',age:2,gate:430,tower:160,center:505,guards:['sword','spear','crossbow','knight','bow','sword'],
    resources:{food:480,wood:370,gold:310,stone:240},page:'testudo',title:'折鷹征服者'},
  obsidian:{name:'阿茲特克黑曜石神殿城',culture:'中美洲',age:3,gate:610,tower:225,center:660,
    guards:['crossbow','paladin','skirmisher','knight','sword','onager','spear','crossbow'],
    resources:{food:710,wood:580,gold:450,stone:370},page:'tyr',title:'黑曜破曉者'},
};
export const villageFlag={x:66,y:62};
export const villageRaidInterval=2*3600;
export const villageOfflineHours=24;
