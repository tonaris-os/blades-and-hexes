const instructions=[
  {title:'歡迎踏入《萬神紀元：刃與咒》的潮汐港鎮',text:'下一步會帶你準備補給，然後前往青苔淺灘。',button:'開始探索',event:'start'},
  {title:'在港鎮走幾步',text:'用左半側搖桿移動，也可點一下可行走的地面。',event:'move'},
  {title:'熟悉背包',text:'打開背包，確認出發用的生命與法力藥水。',button:'查看背包',event:'bag'},
  {title:'前往青苔淺灘',text:'從潮汐港鎮北門出發，沿河童渡口探索第一張野外地圖。',button:'前往傳送門',event:'zone'},
  {title:'第一次戰鬥',text:'鎖定附近的怪物。用右側普攻或技能命中一次。',button:'尋找附近怪物',event:'hit'},
];
export const tutorialLength=instructions.length;
export function cleanTutorialStep(step,seen){
  return seen===true?tutorialLength:Number.isInteger(step)?Math.max(0,Math.min(tutorialLength,step)):0;
}
export function mountFirstSteps(session,{currentRegion,openBag,travel,findEnemy,onComplete}){
  const get=id=>document.getElementById(id),guide=get('new-player-guide'),bar=get('new-player-count');
  const action=get('new-player-action'),skip=get('dismiss-new-player'),status=get('new-player-status');
  let step=session.data.tutorialStep??0;
  function render(){
    const current=instructions[step];
    guide.hidden=!current;
    if(!current)return;
    bar.textContent=(step+1)+' / '+tutorialLength;
    get('new-player-title').textContent=step===0?session.data.characterName+'，'+current.title:current.title;
    get('new-player-instruction').textContent=current.text;
    action.hidden=!current.button;action.textContent=current.button??'';
  }
  function advance(event){
    if(instructions[step]?.event!==event)return;
    try{
      session.setTutorialStep(step+1);step=session.data.tutorialStep;status.textContent='';render();
      if(step===tutorialLength){onComplete();return;}
      if(step===3&&currentRegion()==='core-bamboo')advance('zone');
    }catch(error){status.textContent=error.message;}
  }
  if(step<tutorialLength){
    action.addEventListener('click',()=>{
      if(step===0)advance('start');
      else if(step===2)openBag();
      else if(step===3)travel();
      else if(step===4)findEnemy();
    });
    skip.addEventListener('click',()=>{
      try{session.dismissTutorial();step=tutorialLength;render();}catch(error){status.textContent=error.message;}
    });
    if(step===3&&currentRegion()==='core-bamboo')advance('zone');
  }
  render();
  return {advance,get step(){return step;}};
}

