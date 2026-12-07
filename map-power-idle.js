export const powerIdleFrameMs=1000/15;

export function mountPowerIdle({snapshot,prepare,changed}){
  const overlay=document.getElementById('power-idle');
  if(!overlay)return {active:false,update(){},rare(){},close(){}};
  const surface=document.querySelector('.game');
  const shortcut=document.getElementById('power-idle-open');
  const settings=document.getElementById('power-idle-setting');
  const unlock=document.getElementById('power-idle-unlock');
  const readout=document.getElementById('power-idle-stats');
  const drops=document.getElementById('power-idle-drops');
  const status=document.getElementById('power-idle-status');
  const format=new Intl.NumberFormat('zh-TW');
  let session=null;

  function update(now,force=false){
    if(!session||!force&&now<session.refreshAt)return;
    session.refreshAt=now+1000;
    const current=snapshot();
    session.xp+=Math.max(0,current.xp-session.previous.xp);
    session.gold+=Math.max(0,current.gold-session.previous.gold);
    session.previous=current;
    const seconds=Math.max(0,Math.floor((now-session.started)/1000));
    const time=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
      .map(value=>String(value).padStart(2,'0')).join(':');
    readout.textContent=time+'　經驗 +'+format.format(session.xp)+'　潮紋幣 +'+format.format(session.gold);
    status.textContent=current.message??'';
  }

  function open(){
    if(session||!prepare())return;
    const now=performance.now();
    session={started:now,refreshAt:now,previous:snapshot(),xp:0,gold:0};
    drops.replaceChildren();
    unlock.value='0';
    overlay.hidden=false;
    surface.inert=true;
    update(now,true);
    unlock.focus({preventScroll:true});
    changed(true);
  }

  function close(){
    if(!session)return;
    session=null;
    overlay.hidden=true;
    surface.inert=false;
    shortcut.focus({preventScroll:true});
    changed(false);
  }

  shortcut.addEventListener('click',open);
  settings.addEventListener('click',open);
  unlock.addEventListener('input',()=>{if(Number(unlock.value)>=90)close();});
  unlock.addEventListener('change',()=>{if(session)unlock.value='0';});
  unlock.addEventListener('pointercancel',()=>{unlock.value='0';});
  unlock.addEventListener('keydown',event=>{
    if(event.key==='Escape'||event.key==='Enter'){event.preventDefault();close();}
  });
  return {
    get active(){return Boolean(session);},update,close,
    rare(items){
      if(!session)return;
      for(const {name,quantity} of items){
        const row=document.createElement('li');
        row.textContent=name+(quantity>1?' ×'+quantity:'');
        drops.prepend(row);
      }
      while(drops.children.length>8)drops.lastElementChild.remove();
    },
  };
}
