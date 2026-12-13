export const rageRules=Object.freeze({max:100,duration:15_000,idle:12_000,decay:5,
  hit:4,critical:7,received:5,attackSpeed:.25,damage:.30,cooldown:.30});

export const knightDeadline=Object.freeze({
  name:'死線的暴龍',threshold:.30,duration:6000,cooldown:30_000,power:.45,color:'#ff483d',
});

export const rageForms=Object.freeze({
  jester:{name:'詭詐魔神・瘋狂劇團',color:'#f478dc',palette:[[33,12,39],[155,47,117],[255,201,231]],sprite:'carnival',style:'cards'},
  samurai:{name:'修羅鬼神',color:'#f94b67',palette:[[32,8,31],[117,26,92],[255,118,136]],sprite:'shura',style:'inferno',damage:.14},
  ninja:{name:'須佐能乎・仙人查克拉模式',color:'#d5a3ff',palette:[[29,11,53],[135,61,195],[255,221,153]],sprite:'hannya',style:'ghost',critical:.30,evasion:.22,phase:true},
  taoist:{name:'道神附身',color:'#ffcc74',palette:[[35,12,49],[183,95,195],[255,247,169]],sprite:'bagua',style:'talisman'},
  berserker:{name:'熊靈附體',color:'#ffae55',palette:[[57,21,8],[208,105,24],[255,246,177]],sprite:'bear',style:'quake'},
  greatsword:{name:'武器大師',color:'#a3dfff',palette:[[15,23,48],[81,158,208],[243,253,255]],sprite:'arsenal',style:'blades'},
  knight:{name:'幽靈戰馬騎乘',color:'#64ddff',palette:[[13,24,57],[33,137,206],[205,249,255]],sprite:'dullahan',style:'charge',moveSpeed:.35},
  archer:{name:'固有結界・無限劍制',color:'#ffd29e',palette:[[54,17,32],[186,76,58],[175,222,255]],sprite:'storm-bow',style:'projection'},
  hexer:{name:'百蠱魔靈降臨',color:'#cb76ff',palette:[[20,6,33],[116,32,162],[224,153,255]],sprite:'hex-idol',style:'miasma'},
  alchemist:{name:'真理之門・賢者解放',color:'#f18c8d',palette:[[31,14,36],[125,187,226],[239,131,138]],sprite:'truth-gate',style:'elemental',windupReduction:.55},
  mage:{name:'元素星靈大魔導',color:'#aab9ff',palette:[[21,17,60],[110,83,228],[222,246,255]],sprite:'astrolabe',style:'stars'},
  priest:{name:'聖光熾天使・六翼神臨',color:'#ffeaba',palette:[[75,45,20],[214,175,93],[255,255,240]],sprite:'wings',style:'seraph'},
});

export const rageDamageBonus=role=>rageForms[role]?.damage??rageRules.damage;

export class RageGauge {
  value=0;
  lastContact=-Infinity;
  updatedAt=null;
  startedAt=0;
  endsAt=0;
  effects=()=>({});

  advance(time) {
    const elapsed=Math.max(0,time-Math.max(this.updatedAt??time,this.lastContact+rageRules.idle));
    this.value=Math.max(0,this.value-rageRules.decay*elapsed/1000);
    this.updatedAt=time;
  }

  add(time,kind) {
    this.gain(rageRules[kind]*(1+(this.effects().rageGain??0)),time);
  }

  gain(amount,time){
    this.advance(time);
    this.lastContact=time;
    this.value=Math.min(rageRules.max,this.value+amount);
  }

  active(time) {return this.endsAt>time;}

  activate(time) {
    this.advance(time);
    if(this.active(time)||this.value<rageRules.max)return false;
    this.value=0;
    this.startedAt=time;
    this.endsAt=time+rageRules.duration;
    return true;
  }

  clear() {
    this.value=0;this.startedAt=0;this.endsAt=0;this.lastContact=-Infinity;this.updatedAt=null;
  }

  view(time,role) {
    const remaining=Math.max(0,this.endsAt-time);
    return {value:Math.floor(this.value),remaining,ready:this.value>=rageRules.max&&!remaining,
      form:remaining?rageForms[role]:null,startedAt:this.startedAt};
  }
}
