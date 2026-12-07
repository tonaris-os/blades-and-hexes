import { additive,circle,diamond,glow,ground,path,TAU,unit } from './map-vfx-drawing.js';

const looks={
  stagger:{color:'#ffe37c',shape:'star',at:'head'},
  root:{color:'#e9cf64',shape:'rune',at:'ground'},
  disarm:{color:'#ff746e',shape:'spark',at:'head'},
  silence:{color:'#c284f2',shape:'spark',at:'head'},
  fracture:{color:'#ff6966',shape:'shard',at:'body'},
  slow:{color:'#82c6f1',shape:'mote',at:'ground'},
  brokenGuard:{color:'#ffb45d',shape:'shard',at:'body'},
  exposed:{color:'#ff6187',shape:'shard',at:'body'},
  weaken:{color:'#aca7b3',shape:'down',at:'body'},
  antiheal:{color:'#9b50d4',shape:'chain',at:'body'},
  poison:{color:'#86d94e',shape:'mote',at:'body'},
  burn:{color:'#ff7541',shape:'spark',at:'body'},
  bleed:{color:'#b6425b',shape:'drop',at:'body'},
  petrify:{color:'#d0c9b5',shape:'shard',at:'body'},
};

export class DebuffVisuals {
  #cadence=new WeakMap();

  emit(subject,now,manager){
    let schedule=this.#cadence.get(subject.unit);
    if(!schedule){schedule=new Map();this.#cadence.set(subject.unit,schedule);}
    for(const [type,entry] of subject.entries){
      const look=looks[type];
      if(!look||now<(schedule.get(type)??0)||entry.until<=now)continue;
      schedule.set(type,now+(type==='stagger'?115:245));
      const a=now*.021+type.length;
      const y=look.at==='head'?-subject.height-6:look.at==='ground'?-5:-subject.height*.46;
      manager.particles.acquire({
        start:now,end:Math.min(entry.until,now+430),x:subject.x,y:subject.y,dx:Math.cos(a)*18,dy:y+Math.sin(a)*7,
        vx:Math.cos(a)*.019,vy:look.shape==='down'?.041:-.036,color:look.color,size:look.shape==='star'?3.8:2.65,
        shape:look.shape,lit:type!=='weaken',owner:subject.unit,
      });
    }
  }

  paintGround(c,subjects,project,now){
    for(const subject of subjects){
      const root=subject.entries.find(([type])=>type==='root');
      if(!root)continue;
      const [x,y]=project(subject.x,subject.y), fade=unit((root[1].until-now)/150);
      const tint=root[1].skillId?.startsWith('mage')?'#9fe9ff':looks.root.color;
      ground(c,x,y,ctx=>additive(ctx,layer=>{
        layer.globalAlpha*=.85*fade;
        circle(layer,0,0,19,tint,1.3);
        circle(layer,0,0,14,tint,.7,now/240,now/240+4.8);
        for(let i=0;i<6;i++){
          const a=i*TAU/6;
          diamond(layer,Math.cos(a)*17,Math.sin(a)*17,2.4,tint);
        }
      }));
    }
  }

  paintBody(c,subjects,project,now){
    for(const subject of subjects){
      const [x,y]=project(subject.x,subject.y);
      for(const [type,entry] of subject.entries){
        const look=looks[type];
        if(!look||entry.until<=now)continue;
        const fade=unit((entry.until-now)/240), h=subject.height;
        if(type==='stagger'){
          additive(c,ctx=>{
            ctx.globalAlpha*=fade;
            for(let i=0;i<3;i++){
              const a=now/140+i*TAU/3;
              diamond(ctx,x+Math.cos(a)*15,y-h-18+Math.sin(a)*5,3,look.color);
            }
          });
        }else if(type==='antiheal'){
          c.save();c.globalAlpha*=fade*.88;
          for(let i=0;i<9;i++){
            const a=now/170+i*TAU/9, z=Math.sin(a);
            const px=x+Math.cos(a)*20,py=y-h*.46+z*8;
            if(z<0)c.globalAlpha=fade*.45;
            else c.globalAlpha=fade*.85;
            c.beginPath();c.ellipse(px,py,4,2.1,a*.3,0,TAU);
            c.strokeStyle=i%2?'#412351':look.color;c.lineWidth=1.2;c.stroke();
          }
          path(c,[[x-3,y-h*.40],[x,y-h*.33],[x+3,y-h*.40]],look.color,1.3);
          c.restore();
        }else if(type==='fracture'||type==='exposed'||type==='brokenGuard'){
          additive(c,ctx=>{
            ctx.globalAlpha*=fade*(.60+.15*Math.sin(now/105));
            path(ctx,[[x-9,y-h*.67],[x-13,y-h*.50],[x-10,y-h*.34],[x-16,y-h*.23]],look.color,1.35);
            path(ctx,[[x+7,y-h*.65],[x+13,y-h*.52],[x+9,y-h*.41],[x+13,y-h*.29]],look.color,1.35);
          });
        }else if(['poison','burn','bleed'].includes(type)){
          additive(c,ctx=>glow(ctx,x,y-h*.42,Math.min(23,h*.40),look.color,.24*fade));
        }
      }
    }
  }
}

