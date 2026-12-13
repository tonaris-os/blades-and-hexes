import { circle,crescentRibbon,diamond,energyTail,fillOval,ground,lowPowerEffects,path,TAU,unit } from './map-vfx-drawing.js';

const frost='#d9faff', blue='#639bff', plum='#be82fc', gold='#ffdb93', ember='#ff655b';

function lightning(ctx,x,y,tx,ty,seed,color=blue){
  const points=[[x,y]];
  for(let i=1;i<5;i++){
    const p=i/5, offset=Math.sin(i*4.56+seed)*5*Math.sin(p*Math.PI);
    points.push([x+(tx-x)*p-offset,y+(ty-y)*p+offset]);
  }
  points.push([tx,ty]);
  path(ctx,points,color,3.5);
  path(ctx,points,frost,.85);
}

export function paintChakraRun(ctx,facing,time,size){
  const angle=facing*TAU/64, dx=Math.cos(angle),dy=Math.sin(angle);
  ctx.save();ctx.scale(size,size);ctx.globalAlpha*=.62;
  for(const sign of [-1,1]){
    const x=-dx*14-dy*sign*9, y=-26-dy*10+dx*sign*8;
    lightning(ctx,x,y,x-dx*31,y-dy*16+6,time/64+sign);
  }
  ctx.restore();
}

export function paintChakraEyes(ctx,column,row,scale,time,strength){
  if(column>4)return;
  const running=row>=1&&row<=6, profile=column===0||column===4;
  const x=running?[24,15,0,-15,-24][column]:[14,8,0,-8,-14][column];
  ctx.save();ctx.scale(scale,scale);ctx.globalAlpha*=strength;
  for(const offset of profile?[0]:[-3.7,3.7]){
    const at=x+offset,y=running?-63:-68;
    fillOval(ctx,at,y,2.3,1.25,'#ff413d',-.12);
    fillOval(ctx,at,y,.66,.77,gold);
    if(strength>.75)circle(ctx,at,y,3.4,'#e42c51',.55,time/520,time/520+4.2);
  }
  ctx.restore();
}

export function paintChakraArmor(ctx,x,y,time,{reduced=false,full=false,alpha=1}={}){
  const quiet=reduced||lowPowerEffects(ctx), phase=quiet?0:time/370;
  ctx.save();ctx.translate(x,y);ctx.globalAlpha*=alpha;
  const tint=full?gold:'#dcacf9';
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    for(let rib=0;rib<4;rib++){
      const height=-66+rib*12,reach=33-rib*2;
      ctx.beginPath();ctx.moveTo(5,height-18);
      ctx.bezierCurveTo(reach*.92,height-23,reach*1.2,height+1,reach*.73,height+12);
      ctx.quadraticCurveTo(reach*.48,height+21,10,height+16);
      ctx.strokeStyle='#32134f';ctx.lineWidth=7;ctx.stroke();
      ctx.strokeStyle=plum;ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle=tint;ctx.lineWidth=1.05;ctx.stroke();
    }
    ctx.restore();
  }
  if(full){
    for(let i=0;i<(quiet?4:10);i++){
      const t=quiet?.55:(time/680+i*.38)%1,x=Math.sin(i*2.42)*42,y=-68*t;
      ctx.save();ctx.globalAlpha*=.58*Math.sin(t*Math.PI);
      energyTail(ctx,x+Math.sin(phase+i)*3,y,-Math.PI/2,18+18*t,4,i%2?plum:ember,t);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function paintChakraSlash(ctx,x,y,facing,phase,reduced=false){
  const angle=facing*TAU/64, quiet=reduced||lowPowerEffects(ctx);
  ctx.save();ctx.globalAlpha*=.78*(1-phase*.45);
  const px=x+Math.cos(angle)*(14+18*phase),py=y-25+Math.sin(angle)*10;
  crescentRibbon(ctx,px,py,angle-.33,28+18*phase,1.7,'#7e34af',quiet?6:9,false,phase);
  crescentRibbon(ctx,px,py,angle-.33,30+18*phase,1.52,'#f5c37e',2.2,false,phase);
  if(!quiet)crescentRibbon(ctx,px,py-5,angle+.44,31+18*phase,1.32,'#e778a4',3.4,false,phase);
  ctx.restore();
}

export function paintNinjaDecoy(ctx,x,y,t){
  const low=lowPowerEffects(ctx);
  ctx.save();ctx.translate(x,y);ctx.globalAlpha*=1-t;
  path(ctx,[[-11,-3],[-11,-39],[-5,-46],[10,-42],[11,-5],[4,2]],'#daa56b',1.2,'#62442b');
  path(ctx,[[-7,-5],[-6,-20],[-8,-32],[-4,-40]],'#b98550',1.2);
  fillOval(ctx,0,-42,10,4,'#c4935e');
  circle(ctx,0,-42,3.7,'#7d5638',.8);
  for(let i=0;i<(low?3:7);i++){
    const r=6+i%3*3+t*7, p=i*2.38;
    fillOval(ctx,Math.cos(p)*(9+t*29),-12+Math.sin(p)*9-t*24,r,r*.73,i%2?'#aeb8ec76':'#e2e5f3aa');
  }
  ctx.restore();
}

let cloneSheet;
function paintedClone(ctx,x,y,angle,alpha){
  if(!cloneSheet&&typeof Image==='function'){
    cloneSheet=new Image();
    cloneSheet.src=document.body?.getAttribute('data-hero-ninja-art')??new URL('./world-hero-ninja.webp',import.meta.url).href;
  }
  const direction=(Math.round(angle/TAU*8)+8)%8;
  ctx.save();ctx.globalAlpha*=alpha;
  if(cloneSheet?.naturalWidth===864)
    ctx.drawImage(cloneSheet,direction*108,8*112,108,112,x-39,y-71,78,80.9);
  else
    crescentRibbon(ctx,x,y-25,angle,19,2,plum,6,false,.5);
  ctx.restore();
}

export function paintNinjaEcho(ctx,x,y,time,progress){
  const angle=(Math.floor(time/90)%2?-1:1)*.66;
  paintedClone(ctx,x-Math.cos(angle)*26,y+4,angle,1-progress);
  crescentRibbon(ctx,x,y-25,angle,26+progress*16,2.0,plum,8,false,progress);
  crescentRibbon(ctx,x,y-25,angle,29+progress*16,1.8,gold,2,false,progress);
}

function fireball(ctx,x,y,r,angle,p){
  energyTail(ctx,x,y,angle,27+r,9,ember,p);
  fillOval(ctx,x,y,r,r*.86,'#ef4d32');
  fillOval(ctx,x-2,y-2,r*.72,r*.62,'#ff994b');
  fillOval(ctx,x-2,y-3,r*.40,r*.38,'#fff3b4');
}

function windStar(ctx,x,y,r,turn){
  ctx.save();ctx.translate(x,y);ctx.rotate(turn);
  circle(ctx,0,0,r*.44,frost,2);
  for(let i=0;i<4;i++){
    ctx.rotate(TAU/4);
    crescentRibbon(ctx,r*.26,0,0,r*.75,2.1,'#76ecda',r*.38,false,turn/TAU);
    crescentRibbon(ctx,r*.26,0,0,r*.79,1.9,frost,1.1,false,turn/TAU);
  }
  ctx.restore();
}

function hound(ctx,x,y,a){
  ctx.save();ctx.translate(x,y);ctx.rotate(a*.15);
  const fur='#4e315e',rim='#f0cb9c';
  ctx.beginPath();ctx.moveTo(-25,-13);ctx.quadraticCurveTo(-10,-18,3,-15);
  ctx.lineTo(12,-23);ctx.lineTo(15,-17);ctx.lineTo(26,-13);ctx.lineTo(22,-8);
  ctx.quadraticCurveTo(10,-7,6,-2);ctx.lineTo(0,3);ctx.lineTo(-6,3);ctx.lineTo(-2,-6);
  ctx.lineTo(-15,-7);ctx.lineTo(-23,1);ctx.lineTo(-28,0);ctx.lineTo(-21,-9);ctx.lineTo(-31,-15);
  ctx.closePath();ctx.fillStyle=fur;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=rim;ctx.stroke();
  fillOval(ctx,17,-14,1.2,1.1,gold);
  ctx.restore();
}

export function paintNinjaCast(ctx,e,line,project,now,quality){
  const {elapsed,decay,flight}=line, low=quality===0||lowPowerEffects(ctx), style=e.style;
  const [ox,oy]=project(e.origin.x,e.origin.y), at=e.aimTarget??e.target??e.origin;
  const [tx,ty]=project(at.x,at.y), a=Math.atan2(ty-oy,tx-ox), age=unit(elapsed/680);
  const px=ox+(tx-ox)*flight,py=oy-32+(ty+12-oy)*flight;
  ctx.save();ctx.globalAlpha*=elapsed<0?.52:1-decay*.80;ctx.lineJoin='round';ctx.lineCap='round';
  switch(style){
    case 'chakraLance': {
      const x=elapsed<0?ox+Math.cos(a)*16:tx, y=elapsed<0?oy-34:ty-24;
      fillOval(ctx,x,y,8+line.warmup*5,6,'#4383f0');
      fillOval(ctx,x,y,5,4,frost);
      if(elapsed>=0)lightning(ctx,ox,oy-38,tx,ty-26,now/58);
      if(!low)lightning(ctx,x-19,y+9,x+16,y-9,now/64);
      break;
    }
    case 'chakraFireball':
      fireball(ctx,elapsed<0?ox+Math.cos(a)*15:px,elapsed<0?oy-37:py,(elapsed<0?6:flight<1?13:16+age*28),a,age);
      if(flight>=1)ground(ctx,tx,ty,c=>circle(c,0,0,19+age*61,ember,3.4));
      break;
    case 'chakraShuriken':
      windStar(ctx,px,py,elapsed<0?15:flight<1?17:20+age*18,low?age:now/31);
      if(flight>=1)ground(ctx,tx,ty,c=>circle(c,0,0,24+age*61,'#7cf1dc',2.7));
      break;
    case 'chakraBlink':
      if(elapsed>=0){
        path(ctx,[[ox,oy-29],[tx,ty-24]],gold,1.4);
        diamond(ctx,tx,ty-37,8,gold);
        for(const side of [-1,1])crescentRibbon(ctx,tx,ty-22,a+side*.75,29+age*14,2.2,side===1?gold:plum,6,false,age);
      }
      break;
    case 'chakraClones':
      for(let i=0;i<4;i++){
        const turn=a+i*TAU/4, p=unit((elapsed-i*90)/390);
        const dx=Math.cos(turn),dy=Math.sin(turn);
        paintedClone(ctx,tx+dx*(42-p*26),ty+dy*(23-p*13),turn+Math.PI,.65*(1-p*.63));
        if(elapsed>=0&&!low)crescentRibbon(ctx,tx+dx*16,ty-25+dy*9,turn+Math.PI,22+age*12,1.8,plum,5,false,age);
      }
      break;
    case 'chakraNeedles':
      if(elapsed>=0)for(let i=0;i<(low?6:12);i++){
        const angle=a+(i%6-2.5)*.18, reach=30+flight*(gap(ox,oy,tx,ty)+i%3*10);
        const x=ox+Math.cos(angle)*reach,y=oy-29+Math.sin(angle)*reach;
        path(ctx,[[x-Math.cos(angle)*15,y-Math.sin(angle)*15],[x,y]],i%2?'#a7f678':'#e4ffe9',i%2?2.4:1);
      }
      break;
    case 'chakraTiger':{
      const p=elapsed<0?0:unit(elapsed/210),x=ox+(tx-ox)*p,y=oy-42+(ty-oy)*p;
      ctx.save();ctx.translate(x,y);ctx.scale(Math.cos(a)<0?-1:1,1);
      energyTail(ctx,1,0,0,70,22,ember,age);
      path(ctx,[[-19,9],[-14,-13],[-3,-21],[7,-18],[12,-30],[20,-19],[29,-11],[35,2],[23,13],[8,12]],'#ffbd85',1.5,'#a81842');
      for(let i=0;i<3;i++)path(ctx,[[i*5-9,-15],[i*6-4,-4],[i*3-2,2]],'#551536',3);
      fillOval(ctx,21,-8,3,2,'#fff5c6');ctx.restore();
      if(elapsed>=0)for(let i=0;i<(low?4:8);i++){
        const spread=i*TAU/(low?4:8), fire=age+i*.17;
        energyTail(ctx,tx+Math.cos(spread)*(12+age*40),ty+Math.sin(spread)*23,-Math.PI/2,14+age*22,6,'#300c49',fire);
      }
      break;
    }
    case 'chakraArmor': paintChakraArmor(ctx,ox,oy,now,{reduced:low});break;
    case 'chakraHounds':
      for(let i=0;i<4;i++){
        const turn=i*TAU/4+a, radius=(1-age*.77)*44;
        hound(ctx,ox+Math.cos(turn)*radius,oy+Math.sin(turn)*radius*.54,turn);
      }
      break;
    case 'chakraDecoy':paintNinjaDecoy(ctx,ox,oy,Math.max(0,age));break;
    case 'chakraEye':
      fillOval(ctx,ox,oy-46,14,8,'#82354f');
      circle(ctx,ox,oy-46,9,'#ff8383',2);
      for(let i=0;i<3;i++){
        const t=i*TAU/3+age;
        fillOval(ctx,ox+Math.cos(t)*5,oy-46+Math.sin(t)*5,2,1.3,'#320d28',t);
      }
      break;
    default: {
      const color=e.color??plum;
      for(let k=0;k<(low?2:4);k++)
        energyTail(ctx,ox+Math.sin(k*3.01+age*TAU)*26,oy-17-k*9,-Math.PI/2,22+age*16,3,color,age+k*.25);
      ground(ctx,ox,oy,c=>circle(c,0,0,18+age*39,color,2));
    }
  }
  ctx.restore();
}

const gap=(x,y,tx,ty)=>Math.hypot(x-tx,y-ty);
