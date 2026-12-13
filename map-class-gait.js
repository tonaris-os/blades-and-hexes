const TAU=Math.PI*2;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const walkCadenceScale=2.5;

// Directions are stored clockwise in screen space. Anatomical right remains local +x.
export const gaitDirections=['E','SE','S','SW','W','NW','N','NE'];
export const gaitDirection=heading=>((Math.round((heading??8)/8)%8)+8)%8;

const grip=(type,forward,height,swing,wiggle)=>({type,forward,height,swing,wiggle});
export const ClassGaitConfig=Object.freeze({
  greatsword:{strideFrequency:.175,bodyBobAmp:2,width:27,height:1.05,stride:13,footLift:5.1,stance:0,style:'plate',kit:['#586575','#26333c','#b89c72'],
    weaponPose:{left:grip(null,1,38,5,0),right:grip('greatsword',1,64,1.15,3)}},
  samurai:{strideFrequency:.20,bodyBobAmp:1.65,width:23,height:.99,stride:10,footLift:6.2,stance:3,style:'lamellar',kit:['#855443','#363f4b','#c79362'],
    weaponPose:{left:grip('wakizashi',-2,38,2.8,1),right:grip('katana',8,41,3.2,1.3)}},
  knight:{strideFrequency:.149,bodyBobAmp:1.7,width:26,height:1.02,stride:9.6,footLift:6,stance:0,style:'plate',kit:['#73797b','#3b4c6a','#caab6d'],
    weaponPose:{left:grip('shield',10,50,.7,1),right:grip('sword',1,34,5,9)}},
  berserker:{strideFrequency:.158,bodyBobAmp:2.8,width:31,height:1.03,stride:12,footLift:6,stance:1,style:'fur',kit:['#a57250','#524135','#d0874d'],
    weaponPose:{left:grip('frostAxe',-2,33,8.9,22),right:grip('emberAxe',-2,33,8.9,22)}},
  ninja:{strideFrequency:.275,bodyBobAmp:1.32,width:22,height:.99,stride:11.5,footLift:7.5,stance:8,style:'wrap',kit:['#484950','#282a35','#85809b'],
    weaponPose:{left:grip('kunai',-14,43,1.9,5),right:grip('kunai',-14,43,1.9,5)}},
  archer:{strideFrequency:.205,bodyBobAmp:3.1,width:22,height:.99,stride:11,footLift:8,stance:0,style:'coat',kit:['#922f36','#26323e','#b8c9d4'],
    weaponPose:{left:grip('bow',10,45,2.5,6),right:grip(null,-3,39,5,0)}},
  taoist:{strideFrequency:.194,bodyBobAmp:2.1,width:22,height:1.0,stride:9.3,footLift:6.7,stance:0,style:'robe',kit:['#b18c43','#725b35','#e4bb69'],
    weaponPose:{left:grip('talisman',6,36,1.5,4),right:grip('peach',11,48,2.4,6)}},
  hexer:{strideFrequency:.139,bodyBobAmp:2.4,width:23,height:.99,stride:8.5,footLift:4.7,stance:2,style:'robe',kit:['#774c4c','#472e3b','#bd925a'],
    weaponPose:{left:grip('bowl',9,39,1.2,1),right:grip('skull',-1,34,6.8,15)}},
  alchemist:{strideFrequency:.218,bodyBobAmp:2.5,width:23,height:.97,stride:9.4,footLift:7.5,stance:1,style:'coat',kit:['#9b352b','#312d37','#c7b574'],
    weaponPose:{left:grip(null,2,37,.8,0),right:grip('flask',12,48,2.6,13)}},
  mage:{strideFrequency:.144,bodyBobAmp:1.4,width:21,height:1.0,stride:8.7,footLift:4,stance:0,style:'robe',kit:['#736484','#382e53','#c0a473'],
    weaponPose:{left:grip(null,4,43,2.5,0),right:grip('staff',13,42,2,5)}},
  jester:{strideFrequency:.221,bodyBobAmp:2.65,width:22,height:1,stride:10.5,footLift:7.8,stance:3,style:'leather',kit:['#94306d','#352037','#dfac59'],
    weaponPose:{left:grip(null,3,41,4,0),right:grip(null,9,47,5,0)}},
  priest:{strideFrequency:.141,bodyBobAmp:1.6,width:22,height:1.01,stride:8,footLift:4.4,stance:0,style:'robe',kit:['#fcf6df','#3e81a1','#d9b45e'],
    weaponPose:{left:grip('book',11,49,.7,2),right:grip('scepter',4,41,3.7,10)}},
});

export class HeroGait {
  constructor(){this.reset();}
  reset(){this.phase=0;this.blend=0;this.stamp=null;this.role=null;this.heading=8;this.dustAt=0;this.moving=false;}

  advance(role,now,{distance=0,moving=false,heading=this.heading,reduced=false,combat=false}={}){
    const config=ClassGaitConfig[role.id];
    if(!config)return null;
    if(this.role!==role.id){this.reset();this.role=role.id;}
    const dt=this.stamp===null?16:clamp(now-this.stamp,0,110);
    this.stamp=now;
    this.heading=heading;
    this.moving=moving&&!combat;
    if(combat){
      this.blend=0;
      return {...this.pose(now,reduced),bob:0};
    }
    const previous=this.phase;
    const advanced=previous+TAU*config.strideFrequency*walkCadenceScale*Math.max(0,distance);
    this.phase=advanced%TAU;
    const priorPlant=Math.floor((previous-Math.PI/2)/Math.PI), nextPlant=Math.floor((advanced-Math.PI/2)/Math.PI);
    const landingFoot=['samurai','greatsword','berserker'].includes(role.id)&&moving&&!reduced&&this.blend>.40&&nextPlant>priorPlant?
      (nextPlant%2===0?1:-1):0;
    const goal=moving?1:0;
    this.blend=reduced?0:this.blend+(goal-this.blend)*(1-Math.exp(-dt/(moving?60:83)));
    if(Math.abs(goal-this.blend)<.006||reduced)this.blend=reduced?0:goal;
    const dust=!reduced&&role.id==='priest'&&moving&&this.blend>.7&&now>=this.dustAt;
    if(dust)this.dustAt=now+480;
    return this.pose(now,reduced,dust,landingFoot);
  }

  pose(now,reduced=false,dust=false,landingFoot=0){
    const config=ClassGaitConfig[this.role], amp=this.blend, phase=this.phase;
    if(!config)return null;
    const footBeat=(1-Math.cos(2*phase))*.5;
    return {config, amp, phase, index:gaitDirection(this.heading), reduced,dust,landingFoot,moving:this.moving,walkFrame:reduced?0:Math.floor(phase/TAU*6),
      bob:config.bodyBobAmp*footBeat*amp+(reduced?0:Math.sin(now/420)*.55*(1-amp)),
      settling:amp>0&&amp<1, now};
  }
}

