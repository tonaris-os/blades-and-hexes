const bellInterval=1600;
const offeringInterval=650;
const callInterval=9000;
const callDuration=2600;
const calls=['生人勿近——','陰兵借道，生人迴避——','鈴響魂隨，莫擋陰路——'];
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

export function createTaoistProcession({ring,paper,random=Math.random}){
  let active=false,bellAt=-Infinity,nextBell=0,nextPaper=0,nextCall=0,nextScan=0,nearbyWarned=false,call=null;
  return {
    get walking(){return active;},
    get bellAt(){return bellAt;},
    get call(){return call;},
    reset(){active=false;bellAt=-Infinity;call=null;nearbyWarned=false;nextBell=nextPaper=0;},
    update(now,walking,nearListeners,position,hopBeat=true){
      if(call&&now-call.start>=callDuration)call=null;
      if(!walking){active=false;bellAt=-Infinity;nearbyWarned=false;return;}
      if(!active){
        active=true;
        nextCall=now+callInterval;
        nextScan=now;
      }
      if(now>=nextBell&&(hopBeat||bellAt===-Infinity||now>=nextBell+120)){
        bellAt=now;nextBell=now+bellInterval;
        ring();
      }
      if(now>=nextPaper){
        nextPaper=now+offeringInterval;
        paper(position,now);
      }
      const scan=!nearbyWarned&&!call&&now>=nextScan;
      if(scan)nextScan=now+230;
      const nearby=scan&&nearListeners();
      if(nearby||now>=nextCall){
        if(nearby)nearbyWarned=true;
        call={start:now,text:nearby?calls[0]:calls[Math.floor(random()*calls.length)]};
        nextCall=now+callInterval;
      }
    },
  };
}

export function paintSpiritBell(ctx,size,now,bellAt,{rear,reduced}){
  const age=now-bellAt;
  const swinging=age>=0&&age<540;
  ctx.save();
  ctx.translate((rear?10:14)*size,(rear?-49:-50)*size);
  ctx.scale(size,size);
  if(swinging){
    const phase=age/540;
    ctx.save();ctx.globalAlpha*=.48*(1-phase);
    ctx.strokeStyle='#ffe6a2';ctx.lineWidth=1.35;
    ctx.beginPath();ctx.ellipse(0,9,4+phase*31,3+phase*16,0,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    if(!reduced)ctx.rotate(Math.sin(age*.028)*.56*(1-phase));
  }
  ctx.strokeStyle='#23180f';ctx.lineWidth=3.2;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(0,4);ctx.stroke();
  ctx.strokeStyle='#e2b56b';ctx.lineWidth=1.4;ctx.stroke();
  ctx.fillStyle='#9f783c';
  ctx.beginPath();ctx.moveTo(-2.9,2.2);ctx.quadraticCurveTo(0,.6,2.9,2.2);
  ctx.quadraticCurveTo(3.2,7.7,6.3,9.6);ctx.quadraticCurveTo(0,12.3,-6.3,9.6);
  ctx.quadraticCurveTo(-3.2,7.7,-2.9,2.2);ctx.closePath();
  ctx.fill();ctx.strokeStyle='#372516';ctx.lineWidth=1.15;ctx.stroke();
  ctx.fillStyle='#4a3420';ctx.beginPath();ctx.ellipse(0,9.8,4.9,1.45,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#efd998';ctx.beginPath();ctx.arc(.4,11.15,1.3,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a0b785';ctx.lineWidth=.85;
  ctx.beginPath();ctx.moveTo(-1.8,5.15);ctx.lineTo(1.8,5.15);
  ctx.moveTo(-2.45,7);ctx.lineTo(2.45,7);ctx.stroke();
  ctx.restore();
}

export function paintProcessionCall(ctx,call,x,bottom,width,now){
  if(!call||bottom<28)return;
  const age=now-call.start;
  if(age<0||age>=callDuration)return;
  ctx.save();
  ctx.font='600 12px "Noto Serif TC", PMingLiU, serif';
  const w=Math.min(width-12,ctx.measureText(call.text).width+22),h=25,top=bottom-h;
  if(w<=0){ctx.restore();return;}
  const left=clamp(x-w/2,6,width-w-6);
  ctx.globalAlpha*=Math.min(age/110,1,(callDuration-age)/500)*.92;
  ctx.fillStyle='#392919';ctx.strokeStyle='#c8a263';ctx.lineWidth=1;
  ctx.beginPath();ctx.roundRect(left,top,w,h,5);ctx.fill();ctx.stroke();
  ctx.strokeStyle='#eabe7544';
  ctx.beginPath();ctx.moveTo(left+8,top+3.5);ctx.lineTo(left+w-8,top+3.5);ctx.stroke();
  ctx.fillStyle='#ffe3a3';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(call.text,left+w/2,top+h/2+.5,w-12);
  ctx.restore();
  return {left,right:left+w,top,bottom};
}
