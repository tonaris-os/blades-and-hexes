import { ObjectPool } from './map-vfx-pool.js';
import { DebuffVisuals } from './map-debuff-visuals.js';
import { animationFamily } from './map-procedural-action-animator.js';
import { castMotionOf } from './map-hero-cast-motion.js';
import { ClassVFXRegistry } from './map-class-vfx-registry.js';
export { skillVFX } from './map-class-vfx-registry.js';
import { ActionTimelineRunner } from './map-action-timeline-runner.js';
import { paintClassBody,paintClassGround,paintClassSustain } from './map-class-vfx-art.js';
import { additive,circle,diamond,ease,glow,ground,path,TAU,unit } from './map-vfx-drawing.js';

const atTarget=new Set(['storm','toxin','swarm','chains','trigrams','rupture','skull','boneRot','binding','drain']);
const groundStyles=new Set(['storm','corpse','spirits','binding','toxin','swarm','chains','trigrams','rupture','petOrder','ward','restore','inhale']);
const texts={poison:'#b9ef70',burn:'#d5a1ec',bleed:'#c08acb'};
const magic=new Set(['taoist','hexer','mage','priest','alchemist']);
const heat=new Set(['meteor','emberCoat','blast']);
export const managedBasic=role=>Boolean(ClassVFXRegistry.basic(role));
const debris=new Set(['hammer','hammerReturn','slam','whirl','spires','crystal','flask','meteor','fracture']);
const spellDrops=new Set(['column','blizzard','ice','lightning','dual']);
const bright='#fff7e4';

function seal(c,x,y,r,phase,tint,complex=false){
  ground(c,x,y,ctx=>{
    circle(ctx,0,0,r,tint,1.55);
    circle(ctx,0,0,r*.78,tint,.9,phase,phase+TAU*.85);
    if(complex){
      circle(ctx,0,0,r*.45,tint,.7);
      path(ctx,Array.from({length:8},(_,i)=>[Math.cos(i*TAU/8+.39)*r*.87,Math.sin(i*TAU/8+.39)*r*.87]),tint,.74,'#21212a30');
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8, u=Math.cos(a),v=Math.sin(a), k=complex?3:1;
      for(let j=0;j<k;j++){
        const arm=r*.09, q=r*(.92-j*.09);
        path(ctx,[[u*q-v*arm,v*q+u*arm],[u*q+v*arm,v*q-u*arm]],i===0?bright:tint,1.1);
      }
    }
    if(complex){
      ctx.save();ctx.rotate(phase);ctx.scale(.82,.82);
      ctx.fillStyle='#8d6a3468';ctx.beginPath();ctx.arc(0,0,r*.35,0,TAU);ctx.fill();
      ctx.fillStyle=tint;ctx.beginPath();ctx.arc(0,0,r*.35,0,Math.PI);
      ctx.arc(-r*.175,0,r*.175,Math.PI,0,true);
      ctx.arc(r*.175,0,r*.175,Math.PI,0);ctx.fill();
      for(const side of [-1,1]){ctx.fillStyle=side===1?'#30252b':bright;ctx.beginPath();ctx.arc(side*r*.175,0,r*.038,0,TAU);ctx.fill();}
      ctx.restore();
    }
  });
}

function skull(c,x,y,s,color){
  c.save();c.translate(x,y);c.scale(s,s);
  path(c,[[-16,4],[-19,-9],[-15,-18],[-7,-22],[8,-22],[17,-16],[20,-6],[15,6],[9,9],[8,17],[-8,17],[-10,9]],color,1.65,'#301731b0');
  for(const sign of [-1,1]){
    path(c,[[sign*3,-7],[sign*11,-10],[sign*14,-5],[sign*8,0]],color,1.1,'#170f23');
    path(c,[[sign*3,10],[sign*3,16]],color,.8);
  }
  path(c,[[0,0],[-2,5],[2,5]],color,.8);
  c.restore();
}

function paper(c,x,y,angle,s,tint){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
  path(c,[[-14,-5],[13,-6],[15,5],[-14,6]],bright,1.05,tint);
  path(c,[[-9,0],[-4,-2],[-4,2],[0,-1],[4,2],[8,-2],[11,1]],'#702b24',1.15);
  c.restore();
}

function bolt(c,x,y,seed,tint){
  const points=[[x+Math.sin(seed)*27,y-145]];
  for(let i=1;i<9;i++)points.push([x+Math.sin(i*13.7+seed)*17*(1-i/9),y-145+i*145/9]);
  points.push([x,y]);
  path(c,points,tint,6);path(c,points,bright,2.3);
  for(const i of [2,4,6])path(c,[points[i],[points[i][0]-20+i,points[i][1]+17],[points[i][0]-25+i,points[i][1]+23]],tint,1.5);
  glow(c,x,y,33,tint,.62);
}

export class VFXManager {
  particles=new ObjectPool(620);
  floating=new ObjectPool(122);
  afterimages=new ObjectPool(36);
  statuses=new DebuffVisuals();
  timeline=new ActionTimelineRunner();
  #seen=new WeakSet();
  #poseEchoes=new WeakSet();

  burst(at,time,tint,count,{size=3,gain=1,shape='spark',height=-17,lit=true}={}){
    for(let i=0;i<count;i++){
      const angle=i*2.39996+time*.027, speed=(i%6+4)*.013*gain;
      this.particles.acquire({x:at.x,y:at.y,dx:0,dy:height,
        vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.50-.055,
        start:time,end:time+320+i%4*76,color:tint,size:size*(.55+i%3*.26),shape,lit});
    }
  }

  sync(visuals,impacts,support,now,strike){
    this.particles.each(now);
    this.floating.each(now);
    this.afterimages.each(now);
    for(const e of visuals)if(e.pulses)this.timeline.advance(e,now,(phase,line,time,event)=>this.castParticles(e,phase,line,time,event));
    if(strike&&managedBasic(strike.role))this.timeline.advance(strike,now,(phase,line,time)=>{
      if(phase==='release')this.burst(strike.origin,time,line.profile.tint,8,{height:-22,size:2.3,gain:.85});
    });
    for(const e of support){
      if(!['summon','dismiss'].includes(e.type)||this.#seen.has(e))continue;
      this.#seen.add(e);
      if(e.type==='summon')this.burst(e.at,e.time,'#9df295',16,{shape:'smoke',size:8,height:-3,lit:false});
    }
    for(const hit of impacts){
      if(this.#seen.has(hit))continue;
      this.#seen.add(hit);
      const dot=hit.condition??(typeof hit.amount==='string'?
        ({中毒:'poison',出血:'bleed',灼燒:'burn'})[hit.amount.slice(hit.amount.lastIndexOf(' ')+1)]:undefined);
      const amount=hit.actualAmount??hit.amount;
      if(amount===0)continue;
      const numeric=typeof amount==='number', gold=hit.critical;
      const color=dot?texts[dot]??'#c797df':gold?'#ffe076':numeric&&hit.confirmed&&(hit.magic??magic.has(hit.role))?(heat.has(hit.style)?'#ff987c':'#9cecff'):hit.color??bright;
      const text=String(amount);
      this.floating.acquire({
        x:hit.x,y:hit.y,start:hit.time,end:hit.time+(dot?820:gold?930:780),
        text,color,height:Math.max(33,(hit.height??20)+11),dot,gold,
        drift:(Math.round(hit.time/17)%5-2)*(dot?4:5),
      });
      if(hit.confirmed&&!dot){
        if(hit.holyAmplified)this.burst(hit,hit.time,'#ffe092',12,{size:4.5,gain:1.3,height:-27});
        const profile=ClassVFXRegistry.skill(hit.skillId)??ClassVFXRegistry.basic(hit.role);
        const tint=profile?.tint??hit.color??bright, chips=debris.has(profile?.body);
        this.burst(hit,hit.time,tint,gold?12:chips?9:5,{size:gold||chips?3.6:2.3,height:chips?-9:-22,shape:chips?'shard':'spark'});
      }
    }
  }

  castParticles(e,phase,{profile},time,event){
    const style=profile.body,tone=profile.tint;
    if(phase==='anticipation'){
      this.burst(e.origin,time,tone,6,{size:1.8,height:-33,shape:'mote',gain:.62});
    }else if(phase==='release'){
      const place=(profile.legacy?atTarget.has(style):e.kind==='pool')?e.aimTarget:e.origin;
      this.burst(place,time,tone,15,{height:style==='corpse'?-3:-22,shape:style==='swarm'?'insect':style==='bubbles'?'mote':'spark'});
      if(style==='spirits'&&profile.legacy){
        for(let i=0;i<11;i++){
          const a=i*TAU/11;
          this.afterimages.acquire({x:e.origin.x,y:e.origin.y,start:time+i*13,end:time+500+i*13,
            vx:Math.cos(a)*(e.radius??3),vy:Math.sin(a)*(e.radius??3),facing:(Math.round(a/TAU*64)+64)%64,
            role:{id:'jiangshi'},opacity:.62,spirit:true});
        }
      }
      if(style==='toxin'||style==='swarm'||profile.ground==='pool'){
        const at=e.aimTarget??place;
        for(let i=0;i<12;i++){
          const a=i*TAU/12;
          this.particles.acquire({x:at.x,y:at.y,dx:Math.cos(a)*12,dy:Math.sin(a)*6-3,
            vx:Math.cos(a)*.048,vy:Math.sin(a)*.022-.011,start:time+i*35,end:time+870+i*58,
            color:profile.legacy&&i%2?'#8f4ad1':tone,size:2.8,shape:profile.legacy?'insect':'mote',lit:true});
        }
      }
      if(profile.body==='column'){
        for(let i=0;i<11;i++){
          const a=i*TAU/11;
          this.particles.acquire({x:place.x,y:place.y,dx:Math.cos(a)*(10+i%4*5),dy:-56-i*3,
            vx:Math.cos(a)*.018,vy:.038,start:time+i*23,end:time+680+i*27,color:tone,size:3.6,shape:'feather',lit:true});
        }
      }
    }else if(!event.support){
      for(const point of event.marked??[])this.burst(point,time,'#f3a3ff',18,{size:4.2,height:-29,gain:1.7,shape:'shard'});
      for(const point of event.targets){
        const large=debris.has(style)||spellDrops.has(style);
        this.burst(point,time,tone,large?13:style==='storm'?11:8,{size:large?3.7:2.6,
          height:debris.has(style)?-7:-16,gain:large?1.26:1,shape:debris.has(style)?'shard':'spark'});
      }
    }
  }

  emitAfterimages(action,now,hero){
    const profile=ClassVFXRegistry.skill(action?.spec?.id)??ClassVFXRegistry.basic(hero.role.id);
    const clip=action?.clip??profile?.clip;
    const family=animationFamily(clip);
    const forward=action?.clip==='run'||profile?.body==='ghost', masked=profile?.body==='blink'||profile?.body==='decoy';
    if(!action||this.#poseEchoes.has(action)||(!forward&&!masked&&family!=='quick')||now<action.releaseAt)return;
    this.#poseEchoes.add(action);
    const {origin,target}=action;
    const direction=clip==='backstep'?-1:1;
    const length=Math.hypot(target.x-origin.x,target.y-origin.y)||1;
    for(let i=0;i<3;i++){
      const f=profile?.flavor==='iai'?(.24+i*.46):direction*(i*.23+.04)*Math.min(1.7,length)/length;
      const decoy=profile?.body==='decoy'?(i-1)*.43:0;
      this.afterimages.acquire({x:origin.x+(target.x-origin.x)*f+decoy,y:origin.y+(target.y-origin.y)*f-decoy,
        start:action.releaseAt+13*i,end:action.releaseAt+200+18*i,pose:{offsetY:-1},
        facing:hero.facing,role:hero.role,color:profile?.tint,opacity:.39-i*.07});
    }
  }

  paintAfterimages(c,project,now,paint){
    this.afterimages.each(now,e=>{
      const t=(now-e.start)/(e.end-e.start);
      const [x,y]=project(e.x+(e.vx??0)*ease(t),e.y+(e.vy??0)*ease(t));
      c.save();c.globalAlpha=e.opacity*(1-t);
      if(!e.spirit)c.globalCompositeOperation='lighter';
      if(e.color)glow(c,x,y-23,21,e.color,.57);
      paint(c,e.role,x,y,{action:e.spirit?'attack':'skill',frame:Math.min(4,Math.floor(t*5)),
        scale:e.spirit?.65:1,facing:e.facing,pose:e.pose,marker:false,shadow:false});
      c.restore();
    });
  }

  paintGround(c,visuals,support,subjects,project,now){
    this.statuses.paintGround(c,subjects,project,now);
    for(const e of visuals){
      if(!e.pulses)continue;
      const profile=ClassVFXRegistry.skill(e.id);
      if(profile&&!profile.legacy){paintClassGround(c,e,profile,project,now);continue;}
      const style=profile?.body, phase=now-e.release;
      if(phase<-Math.max(150,e.release-e.starts)||phase>1050)continue;
      const family=animationFamily(castMotionOf(e.role,e));
      const field=['pool','selfRing'].includes(e.kind);
      if(!groundStyles.has(style)&&!field&&!(phase<0&&family==='spell'))continue;
      const at=atTarget.has(style)||e.kind==='pool'?e.aimTarget:e.origin;
      const [x,y]=project(at.x,at.y);
      const cast=Math.max(1,e.release-e.starts), p=unit((phase+cast)/cast);
      const edge=e.radius?project(at.x+e.radius*Math.SQRT1_2,at.y+e.radius*Math.SQRT1_2):null;
      const radius=edge?Math.max(18,Math.min(150,Math.abs(edge[0]-x))):35;
      const fade=phase<0?.36+.48*p:Math.max(0,.92-phase/1180);
      const color=profile?.tint??e.color??bright;
      c.save();c.globalAlpha*=fade;
      if(style==='toxin'||style==='swarm'||style==='corpse'){
        ground(c,x,y,ctx=>{
          glow(ctx,0,0,radius,style==='corpse'?'#264135':'#456242',.9);
          if(style!=='corpse')glow(ctx,-radius*.2,radius*.2,radius*.62,'#693f7c',.45);
        });
      }
      additive(c,ctx=>{
        seal(ctx,x,y,radius*(phase<0?.50+.50*ease(p):1),now/530,color,
          ['trigrams','corpse','spirits','storm','petOrder'].includes(style));
        if(e.style==='net'&&phase>=0)ground(ctx,x,y,layer=>{
          for(let i=-3;i<=3;i++){
            const u=i/4, span=Math.sqrt(1-u*u)*radius;
            path(layer,[[u*radius,-span],[u*radius,span]],color,.9);
            path(layer,[[-span,u*radius],[span,u*radius]],color,.9);
          }
        });
        if(style==='rupture'&&phase>=0)ground(ctx,x,y,layer=>circle(layer,0,0,18+ease(phase/740)*68,color,3.2));
      });
      c.restore();
    }
    for(const e of support){
      if(e.type!=='summon'||now<e.time||now-e.time>1000)continue;
      const [x,y]=project(e.at.x,e.at.y), life=1-(now-e.time)/1000;
      ground(c,x,y,ctx=>{
        ctx.globalAlpha*=life;
        path(ctx,[[-19,1],[-10,-5],[-13,-13],[-2,-8],[6,-13],[9,-4],[21,-1],[10,5],[13,12],[2,10],[-6,15],[-10,8]],'#84cd74',1.4,'#0f231d');
        glow(ctx,0,1,24,'#75b775',.42);
      });
    }
  }

  paintAir(c,visuals,subjects,project,hero,now){
    this.statuses.paintBody(c,subjects,project,now);
    for(const subject of subjects)this.statuses.emit(subject,now,this);
    for(const e of visuals){
      const profile=ClassVFXRegistry.skill(e.id);
      if(profile&&!profile.legacy){
        const line=this.timeline.sample(e,now);
        paintClassBody(c,e,profile,line,project,hero,now,false);
        additive(c,ctx=>paintClassBody(ctx,e,profile,line,project,hero,now,true));
        continue;
      }
      const style=profile?.body, phase=now-e.release;
      const aim=e.aimTarget??e.target, [tx,ty]=project(aim.x,aim.y);
      const [ox,oy]=project((hero??e.origin).x,(hero??e.origin).y);
      const facing=Math.atan2(ty-oy,tx-ox), color=profile?.tint??e.color??bright;
      if(phase<0){
        const t=unit((now-e.starts)/Math.max(1,e.release-e.starts));
        const family=animationFamily(castMotionOf(e.role,e));
        const offset=family==='heavy'?23:family==='ranged'?17:11;
        const x=ox+Math.cos(facing)*offset,y=oy-27;
        additive(c,ctx=>{
          glow(ctx,x,y,6+t*17,color,.25+t*.30);
          if(style==='skull'||style==='boneRot'){ctx.globalAlpha=.35+t*.31;skull(ctx,x,y-9,.38+t*.28,color);}
          else if(style==='binding'||style==='sealRay')paper(ctx,x,y,-.6,.40+t*.26,color);
          else diamond(ctx,x,y,2+t*5,color);
        });
        continue;
      }
      if(!style)continue;
      const t=unit(phase/740);
      additive(c,ctx=>{
        ctx.globalAlpha*=1-t;
        if(style==='storm'){
          for(const pulse of e.pulses){
            const age=now-pulse.at;
            if(age<0||age>235)continue;
            const points=pulse.targets.length?pulse.targets:[aim];
            ctx.save();ctx.globalAlpha*=1-age/235;
            for(const point of points){
              const [x,y]=project(point.x,point.y);
              bolt(ctx,x,y,pulse.index*5.7+point.x,color);
            }
            ctx.restore();
          }
          if(!e.pulses.length&&phase<150)bolt(ctx,tx,ty,0,color);
        }else if(style==='binding'||style==='sealRay'||style==='peach'){
          const span=Math.max(e.flight??0,95), q=ease(phase/span);
          if(phase<span+165){
            const x=ox+(tx-ox)*q,y=oy+(ty-oy)*q-23;
            path(ctx,[[ox,oy-25],[x,y]],color,3*(1-t));
            glow(ctx,x,y,17,color,.72);
            paper(ctx,x,y,facing,style==='binding'?.93:1.18,color);
          }
        }else if(style==='skull'||style==='boneRot'||style==='rupture'){
          const q=ease(t);
          glow(ctx,tx,ty-32,19+q*24,color,.61);
          skull(ctx,tx,ty-30-q*15,style==='rupture'?.82+q*1.20:.54+q*.32,color);
          if(style==='rupture')for(const pulse of e.pulses){
            for(const mark of pulse.marked??[]){
              const [mx,my]=project(mark.x,mark.y);
              skull(ctx,mx,my-39-q*18,.62+q*.45,'#f4b4ff');
            }
          }
          if(style==='skull')path(ctx,[[ox+10,oy-32],[tx,ty-29]],color,1.3*(1-t));
        }else if(style==='drain'||style==='inhale'){
          const q=ease(t), x=tx+(ox-tx)*q,y=ty+(oy-ty)*q-23;
          if(style==='drain')path(ctx,[[tx,ty-30],[(tx+ox)/2,Math.min(oy,ty)-45],[ox,oy-23]],color,3.2*(1-t));
          glow(ctx,x,y,12,color,.70);diamond(ctx,x,y,5,color);
        }else if(style==='chains'){
          for(let j=0;j<14;j++){
            const a=j*TAU/14+t, x=tx+Math.cos(a)*29,y=ty+Math.sin(a)*14-12-ease(t)*39;
            ctx.beginPath();ctx.ellipse(x,y,3.8,2.5,a,.1,TAU);ctx.lineWidth=1.4;ctx.strokeStyle=color;ctx.stroke();
          }
        }else if(style==='ward'||style==='restore'||style==='petOrder'){
          for(let i=0;i<7;i++){
            const a=i*TAU/7+t*2;
            diamond(ctx,ox+Math.cos(a)*27,oy+Math.sin(a)*12-t*(38+i%4*8),4,color);
          }
          glow(ctx,ox,oy-29,23,color,.44);
        }
      });
    }
    this.particles.each(now,e=>{
      if(e.owner&&e.owner.hp===0)return;
      const t=unit((now-e.start)/(e.end-e.start));
      const [x,y]=project(e.x,e.y);
      const dt=now-e.start, px=x+e.dx+e.vx*dt, py=y+e.dy+e.vy*dt;
      const size=e.size*(1-t*.65);
      c.save();c.globalAlpha*=1-t;if(e.lit)c.globalCompositeOperation='lighter';
      if(e.shape==='mote'||e.shape==='smoke')glow(c,px,py,Math.max(1,size*2),e.color,e.shape==='smoke'?.50:.79);
      else if(e.shape==='down')path(c,[[px-3,py-2],[px,py+2],[px+3,py-2]],e.color,1.4);
      else if(e.shape==='chain')circle(c,px,py,Math.max(1,size),e.color,1);
      else if(e.shape==='insect'){
        c.fillStyle=e.color;c.fillRect(px-2,py,4,1.6);c.fillRect(px-1,py-2,2,5);
      }else if(e.shape==='feather'){
        path(c,[[px,py-4],[px+2,py-2],[px+1,py+2],[px-2,py+4]],e.color,.85,'#fff7daa0');
      }else if(e.shape==='spark')path(c,[[px-e.vx*53,py-e.vy*52],[px,py]],e.color,Math.max(1,size*.65));
      else diamond(c,px,py,size,e.color);
      c.restore();
    });
  }

  paintBasicGround(c,strike,project,now){
    const profile=ClassVFXRegistry.basic(strike?.role);
    if(profile)paintClassGround(c,strike,profile,project,now);
  }

  paintBasic(c,strike,project,now){
    const profile=ClassVFXRegistry.basic(strike?.role);
    if(!profile||now<strike.time||now>strike.hitAt+270)return;
    const line=this.timeline.sample(strike,now);
    paintClassBody(c,strike,profile,line,project,strike.origin,now,false);
    additive(c,ctx=>paintClassBody(ctx,strike,profile,line,project,strike.origin,now,true));
  }

  paintSustained(c,auras,x,y,facing,now){
    for(const entry of auras){
      const profile=ClassVFXRegistry.skill(entry.id);
      if(profile?.persist)paintClassSustain(c,entry,profile,x,y,facing,now);
    }
  }

  paintText(c,project,now,textScale=1){
    this.floating.each(now,e=>{
      const t=unit((now-e.start)/(e.end-e.start));
      const [x,y]=project(e.x,e.y);
      const rise=e.dot?39*t:36*ease(t)+Math.sin(t*12)*7*Math.max(0,1-t*2.25);
      const size=e.dot?12:e.gold?24+6*(1-ease(t*3.5)):16+3*(1-ease(t*4));
      c.save();c.globalAlpha*=Math.min(1,(1-t)*3.45);
      c.font='900 '+size*textScale+'px system-ui, sans-serif';
      c.lineJoin='round';c.lineWidth=(e.gold?4:3)*textScale;c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=e.color;c.strokeStyle='#201621';
      const px=x+e.drift*ease(t),py=y-e.height-rise;
      c.strokeText(e.text,px,py);c.fillText(e.text,px,py);c.restore();
    });
  }
}

