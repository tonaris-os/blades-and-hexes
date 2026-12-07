export const CLASSES = Object.freeze({
  warden:{name:'礁衛',color:'#8bbfbd',description:'持盾守護，擅長近身攻擊。',range:1.9,abilityName:'磐潮守勢',health:150,mana:60,power:17,abilityCost:15,abilityCooldown:6800},
  cinder:{name:'燼刃',color:'#f3a065',description:'手持雙刃，以火焰快速破敵。',range:1.8,abilityName:'燼火迴斬',health:118,mana:75,power:20,abilityCost:18,abilityCooldown:5800},
  seer:{name:'潮聽者',color:'#a5c7ed',description:'引導潮汐與雷霆，在遠處支援。',range:5.6,abilityName:'雷潮',health:100,mana:100,power:15,abilityCost:20,abilityCooldown:6500}
});

export const ZONES = Object.freeze({
  harbor:{name:'燈鹽港',description:'潮汐間的安全港，行腳商與守望者在這裡休憩。',theme:'harbor',width:42,height:42,spawn:{x:20,y:20},portals:[{x:20,y:3,to:'reef'}]},
  reef:{name:'裂光礁',description:'受潮汐侵蝕的海岸，碎礁之間潛伏著異獸。',theme:'reef',width:42,height:42,spawn:{x:20,y:34},portals:[{x:20,y:39,to:'harbor'},{x:3,y:12,to:'fen'},{x:38,y:9,to:'vault'}]},
  fen:{name:'黑潮沼',description:'海霧瀰漫的濕地，雷靈遊走於古樹之間。',theme:'fen',width:42,height:42,spawn:{x:36,y:30},portals:[{x:39,y:30,to:'reef'}]},
  vault:{name:'沉鐘殿',description:'沉入深海的古殿，守鐘巨靈守候在殿內。',theme:'vault',width:42,height:42,spawn:{x:20,y:35},portals:[{x:20,y:39,to:'reef'}]}
});
