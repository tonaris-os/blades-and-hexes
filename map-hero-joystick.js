export function joystickVector(x,y){
  const length=Math.hypot(x,y);
  if(length<8)return {x:0,y:0};
  const scale=Math.min(1,length/29)/length;
  return {x:x*scale,y:y*scale};
}

export function joystickDirection(x,y){
  if(Math.hypot(x,y)<8)return null;
  const angle=Math.round(Math.atan2(y,x)/(Math.PI/4))*Math.PI/4;
  return {x:Math.round(Math.cos(angle))+0,y:Math.round(Math.sin(angle))+0};
}

export function mountHeroJoystick(element,{surface,start,changed}){
  const knob=element.querySelector('span');
  let pointer=null,direction=null,vector={x:0,y:0},center=null;
  element.hidden=true;
  function track(event){
    const dx=event.clientX-center.x,dy=event.clientY-center.y;
    vector=joystickVector(dx,dy);
    direction=joystickDirection(dx,dy);
    knob.style.transform='translate('+vector.x*23+'px,'+vector.y*23+'px)';
    changed();
  }
  function begin(event){
    const rect=surface.getBoundingClientRect();
    if(event.pointerType!=='touch'||event.clientX>=rect.left+rect.width*.5||pointer!==null||event.button!==0||!start())return false;
    center={x:event.clientX,y:event.clientY};
    const half=38, area=surface.parentElement;
    const overlay=area.querySelector('#new-player-guide:not([hidden])');
    const left=Math.max(half,Math.min(rect.width*.5-half,Math.max(half,rect.width-245-half),center.x-rect.left));
    const guideBottom=overlay?overlay.getBoundingClientRect().bottom-rect.top:0;
    const minTop=Math.max(half,guideBottom+half+5);
    const messages=area.querySelector('.field-messages')?.getBoundingClientRect();
    const aboveMessages=messages?.height&&left+half>messages.left-rect.left?messages.top-rect.top-half-6:Infinity;
    const maxTop=Math.max(half,Math.min(rect.height-155,aboveMessages));
    const top=Math.max(Math.min(minTop,maxTop),Math.min(maxTop,center.y-rect.top));
    element.style.left=left+'px';element.style.top=top+'px';
    element.hidden=false;
    pointer=event.pointerId;
    surface.setPointerCapture(pointer);
    track(event);
    return true;
  }
  surface.addEventListener('pointermove',event=>{if(pointer===event.pointerId)track(event);});
  function cancel(){
    const old=pointer;
    pointer=null;direction=null;vector={x:0,y:0};element.hidden=true;
    knob.style.transform='';
    if(old!==null&&surface.hasPointerCapture(old))surface.releasePointerCapture(old);
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])
    surface.addEventListener(name,event=>{if(event.pointerId===pointer){cancel();changed();}});
  return {begin,cancel,get active(){return pointer!==null;},get direction(){return direction;},get vector(){return vector;}};
}

