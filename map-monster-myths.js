import { worldBlockFor } from './map-world-regions.js';

export const monsterBrains=Object.freeze(['charger','ranged_sniper','aoe_caster','shield_bearer','support_summoner','exploder']);

export const mythicRealms=Object.freeze({
  fuso:{color:'#ed956c',projectile:'kunai',spell:'fusoThunder',spellName:'烏天狗鳴雷陣',minion:2,designs:[
    {name:'雙翼烏天狗',rig:'wing',weapon:'fan'},
    {name:'鬼武士亡魂',rig:'biped',weapon:'katana'},
    {name:'提燈獨眼妖',rig:'float',weapon:'lantern'},
    {name:'燃輪入道',rig:'wheel',weapon:'chains'},
    {name:'妖狐靈使',rig:'beast',weapon:'tails'}
  ]},
  huaxia:{color:'#d1c179',projectile:'talisman',spell:'qinSigil',spellName:'鎮煞五符陣',minion:2,designs:[
    {name:'秦陵甲士',rig:'biped',weapon:'spear'},
    {name:'青銅機關獸',rig:'beast',weapon:'bronze'},
    {name:'畢方鳥',rig:'wing',weapon:'crest'},
    {name:'饕餮',rig:'brute',weapon:'fang'},
    {name:'符咒邪道士',rig:'biped',weapon:'talisman'}
  ]},
  lanna:{color:'#9ce892',projectile:'dart',spell:'venomPool',spellName:'蠱毒入地',minion:4,designs:[
    {name:'娜迦蛇妖',rig:'serpent',weapon:'crest'},
    {name:'吳哥石像',rig:'brute',weapon:'temple'},
    {name:'南洋巫蠱師',rig:'biped',weapon:'blowpipe'},
    {name:'沼澤毒蠍',rig:'crawler',weapon:'stinger'},
    {name:'毒囊蠱蛙',rig:'beast',weapon:'gourd'}
  ]},
  nordic:{color:'#a1dcf2',projectile:'frostArrow',spell:'frostRift',spellName:'霜地裂隙',minion:2,designs:[
    {name:'圓盾維京屍鬼',rig:'biped',weapon:'roundShield'},
    {name:'冰霜巨魔',rig:'brute',weapon:'axe'},
    {name:'荒原霜狼',rig:'beast',weapon:'fang'},
    {name:'凱爾特樹精',rig:'brute',weapon:'branches'},
    {name:'女武神英靈',rig:'wing',weapon:'spear'}
  ]},
  greco_roman:{color:'#e3bd7f',projectile:'javelin',spell:'gorgonEye',spellName:'蛇眼石化陣',minion:4,designs:[
    {name:'米諾陶',rig:'brute',weapon:'axe'},
    {name:'美杜莎蛇妖',rig:'serpent',weapon:'snakes'},
    {name:'墮落羅馬方陣兵',rig:'biped',weapon:'towerShield'},
    {name:'獨眼巨人',rig:'brute',weapon:'club'},
    {name:'鷹身女妖',rig:'wing',weapon:'talons'}
  ]},
  mesoamerica:{color:'#f9a453',projectile:'sunDart',spell:'solarVent',spellName:'黑曜熔岩噴發',minion:3,designs:[
    {name:'黑曜石捷豹戰士',rig:'biped',weapon:'obsidian'},
    {name:'羽蛇翼龍',rig:'serpent',weapon:'plumes'},
    {name:'太陽羽冠骷髏祭司',rig:'biped',weapon:'sunStaff'},
    {name:'活像圖騰',rig:'wheel',weapon:'totem'}
  ]},
  egypt_abyss:{color:'#aed3d5',projectile:'boneSpear',spell:'abyssInk',spellName:'冥海毒墨爆發',minion:2,designs:[
    {name:'阿努比斯胡狼衛',rig:'biped',weapon:'hook'},
    {name:'木乃伊祭司',rig:'biped',weapon:'crook'},
    {name:'黃金聖甲蟲',rig:'crawler',weapon:'gold'},
    {name:'深淵觸手海怪',rig:'serpent',weapon:'tentacles'},
    {name:'海溝魚人戰士',rig:'biped',weapon:'harpoon'}
  ]},
});

const signatures={
  fuso:{tengu:0,lantern:2,'silk-wraith':2,'shrine-warden':2},
  nordic:{banshee:4,'frost-giant':1,templar:0},
  mesoamerica:{jaguar:0,'feather-warden':1,'skull-priest':2},
  egypt_abyss:{jackal:0,mummy:1,scarab:2,tentacle:3,'deep-guardian':4},
};
export function mythicEncounter(map,index,key,damageType,{boss=false}={}){
  const block=worldBlockFor(map),nation=block.id,realm=mythicRealms[nation];
  const cell=signatures[nation]?.[key]??(map-block.first+index*(realm.designs.length===4?3:2))%realm.designs.length;
  const brain=boss?null:monsterBrains[(index+map-block.first)%monsterBrains.length];
  const kit=(map*7+index*3)%8;
  return {nation,cell,brain,kit,projectile:damageType==='magical'?'orb':realm.projectile,...realm.designs[cell]};
}
