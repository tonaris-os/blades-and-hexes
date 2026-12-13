import { alchemistActionPose,archerActionPose,archerVolleyFrame,heroHeadingOf,heroMotionFrame,paintHero } from './map-hero-art.js';
import { heroActionAt,meleeCastPose } from './map-hero-cast-motion.js';
import { paintTaoistJiangshi } from './map-taoist-jiangshi-art.js';
import { paintMonster,paintMonsterCastBar,paintMonsterWarnings } from './map-monster-art.js';
import { positionAt } from './map-combat.js';
import { fallbackImpact,VFXManager } from './map-vfx-manager.js';
import { ProceduralActionAnimator } from './map-procedural-action-animator.js';
import { paintSkillEffects } from './map-skill-fx.js';
import { paintSupportEffects,paintSupportGround,paintSupportPet } from './map-support-fx.js';
import { paintPhysicalHits } from './map-strike-effects.js';
import { equipmentAppearance } from './map-equipment-appearance.js';

export function balanceObserver(canvas,impactMode=()=> 'full'){
  const ctx=canvas.getContext('2d'), animator=new ProceduralActionAnimator();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let current, effects, facing=8;
  return trial=>{
    if(current!==trial){current=trial;effects=new VFXManager();facing=8;}
    const {time,combat,role,position:hero}=trial;
    const {skills,player,heroStrike:strike,feedback}=combat;
    feedback.setImpactMode(impactMode());
    const motion=skills.motion;
    const active=heroActionAt(time,motion,strike);
    const action=active?(active.basic?'attack':'skill'):trial.moving?'walk':'idle';
    const origin=trial.boss.home;
    const shake=feedback.camera(time,reduced.matches);
    const project=(x,y)=>[canvas.width*.50+(x+y-origin.x-origin.y)*25+(shake?.x??0),
      canvas.height*.64+(y-x-origin.y+origin.x)*12.5+(shake?.y??0)];
    const poseTime=feedback.actorTime(time,active?.time,reduced.matches);
    const melee=meleeCastPose(action==='skill'?motion:null,poseTime);
    const combatPose=animator.combatPose(poseTime,active,project,melee?.beat??active?.bladeBeat);
    const aim=active?.target??positionAt(trial.boss,time);
    facing=heroHeadingOf(aim.x-hero.x,aim.y-hero.y,facing);
    const auras=skills.supportState(time);
    const mobActors=combat.units.filter(mob=>mob.hp).map(mob=>{
      const at=positionAt(mob,time);return {mob,x:at.x,y:at.y,unit:mob,entries:skills.supportMarks(mob,time),height:62};
    });
    const self={...hero,unit:player,entries:skills.afflictions.active(time),height:53};
    const subjects=[...mobActors,self];
    const crew=[...mobActors,{...hero,hero:true},...skills.summons.map(pet=>({x:pet.x,y:pet.y,pet}))];
    crew.sort((a,b)=>project(a.x,a.y)[1]-project(b.x,b.y)[1]);
    ctx.fillStyle='#182126';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.lineWidth=1;
    for(let y=-14;y<=14;y++)for(let x=-14;x<=14;x++){
      const [sx,sy]=project(origin.x+x,origin.y+y);
      if(sx< -25||sx>canvas.width+25||sy< -13||sy>canvas.height+13)continue;
      ctx.fillStyle=(x+y)%2===0?'#253336':'#29383a';ctx.strokeStyle='#111e2070';
      ctx.beginPath();ctx.moveTo(sx-25,sy);ctx.lineTo(sx,sy-12.5);ctx.lineTo(sx+25,sy);ctx.lineTo(sx,sy+12.5);
      ctx.closePath();ctx.fill();ctx.stroke();
    }
    effects.sync(skills.visuals,combat.impacts,skills.supportEffects,time,strike);
    effects.collectLights(skills.visuals,strike,project,time,canvas);
    effects.paintLights(ctx);
    if(!reduced.matches)effects.emitAfterimages(motion??strike,time,{role,facing});
    feedback.paintImpactGround(ctx,project,time,canvas);
    paintMonsterWarnings(ctx,combat.casts,project,time,combat.hazards);
    effects.paintGround(ctx,skills.visuals,skills.supportEffects,subjects,project,time,reduced.matches);
    effects.paintBasicGround(ctx,strike,project,time);
    paintSupportGround(ctx,skills.supportEffects,auras,project,hero,time);
    if(!reduced.matches)effects.paintAfterimages(ctx,project,time,paintHero);
    for(const actor of crew){
      const [sx,sy]=project(actor.x,actor.y);
      if(actor.mob)paintMonster(ctx,actor.mob,sx,sy,time,actor.mob===trial.boss,true,feedback.pose(actor.mob,time,reduced.matches),0,reduced.matches);
      else if(actor.pet){
        const boon=auras.find(entry=>entry.type==='summonPower');
        if(actor.pet.bonded)paintTaoistJiangshi(ctx,actor.pet,sx,sy,time,{boon,project,reduced:reduced.matches});
        else{
          paintHero(ctx,{id:'jiangshi'},sx,sy,{facing,marker:false,scale:.73,emerge:Math.min(1,(time-actor.pet.born)/610)});
          paintSupportPet(ctx,sx,sy,boon,time);
        }
      }else{
        const frame=combatPose?.frame??heroMotionFrame(action,time,650);
        const pose=reduced.matches?null:{offsetY:-(melee?.lift||combatPose?.lift||0)};
        paintHero(ctx,role,sx,sy,{facing,action,frame,pose,combatPose,marker:false,fallen:!player.hp,time,reduced:reduced.matches,
          alchemistPose:alchemistActionPose(role,action,active,poseTime),archerPose:archerActionPose(role,action,active,poseTime),
          castClip:active?.clip,releasePose:melee?.frame??archerVolleyFrame(active,poseTime),
          appearance:equipmentAppearance(trial.build.equipment),hit:feedback.pose(player,time,reduced.matches)});
        effects.paintSustained(ctx,auras,sx,sy,facing,time);
      }
    }
    effects.paintLights(ctx,true);
    paintSkillEffects(ctx,skills.visuals,project,time,hero,true);
    paintPhysicalHits(ctx,combat.impacts.filter(fallbackImpact),project,time,feedback.impactMode);
    feedback.paintImpactAir(ctx,project,time,canvas);
    paintSupportEffects(ctx,skills.supportEffects,auras,project,hero,time,positionAt);
    effects.paintAir(ctx,skills.visuals,subjects,project,hero,time,canvas);
    effects.paintBasic(ctx,strike,project,time,2,hero,action==='attack'?combatPose:null);
    feedback.paintLightningFlash(ctx,canvas.width,canvas.height,time,reduced.matches);
    for(const subject of mobActors)paintMonsterCastBar(ctx,subject.mob,...project(subject.x,subject.y),time);
    effects.paintText(ctx,project,time);
  };
}

