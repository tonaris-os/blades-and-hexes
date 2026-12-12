import { MonsterTier,MonsterTierConfig,monsterTier } from './map-monster-tiers.js';

const get=id=>document.getElementById(id);
export function mountEncounterHud(){
  const section=get('encounter-hud'),title=get('encounter-title'),line=get('encounter-label');
  const hp=get('encounter-hp'),poise=get('encounter-poise'),values=get('encounter-values');
  let last='';
  return (units,at,now)=>{
    let boss=null,best=-Infinity;
    for(const mob of units){
      const tier=monsterTier(mob);
      if(!mob.hp||mob.ai?.returning||![MonsterTier.MAP_BOSS,MonsterTier.REGION_BOSS,MonsterTier.WORLD_BOSS].includes(tier))continue;
      const distance=Math.hypot(mob.x-at.x,mob.y-at.y);
      const priority=(mob.active?30:0)+(tier===MonsterTier.WORLD_BOSS?20:0)-distance;
      if(distance<=13&&priority>best){best=priority;boss=mob;}
    }
    if(!boss){section.hidden=true;last='';return;}
    const tier=monsterTier(boss),world=tier===MonsterTier.WORLD_BOSS;
    const broken=Math.max(0,Math.ceil(((boss.poiseBrokenUntil??0)-now)/1000));
    const key=[boss.name,tier,boss.hp,boss.attrs.hp,boss.poise,boss.phase,broken,boss.solarShield].join('/');
    if(last===key)return;
    last=key;section.hidden=false;section.dataset.tier=tier;
    title.textContent=boss.name;
    line.textContent=broken?'破防癱瘓 · 承傷 +35% · '+broken+' 秒':world?
      '第 '+(boss.phase??1)+' 階段'+(boss.solarShield?' · 獻祭護盾 '+boss.solarShield.toLocaleString():''):
      MonsterTierConfig[tier].label;
    hp.max=boss.attrs.hp;hp.value=boss.hp;
    poise.hidden=!boss.poiseMax;
    if(!poise.hidden){poise.max=boss.poiseMax;poise.value=boss.poise;}
    values.textContent=boss.hp.toLocaleString()+' / '+boss.attrs.hp.toLocaleString()+
      (poise.hidden?'':' HP · 韌性 '+boss.poise+' / '+boss.poiseMax);
  };
}

export function mountBountyBoard(loot,{canClaim,onReward}){
  const dialog=get('bounty-board'), rows=get('bounty-rows'), status=get('bounty-feedback');
  function render(){
    const progress=loot.bounties;
    rows.replaceChildren(...Object.entries(MonsterTierConfig).map(([tier,config])=>{
      const article=document.createElement('article'), name=document.createElement('strong');
      const details=document.createElement('small'), button=document.createElement('button');
      const count=progress[tier], done=count===config.quota;
      article.dataset.tier=tier;article.style.setProperty('--tier-color',config.color);
      name.textContent=config.label;
      details.textContent=(count===undefined?'目標 '+config.quota+' 隻':count+' / '+config.quota+' 隻')+
        ' · '+config.bountyGold+' 潮紋幣 · '+config.bountyXp+' XP';
      button.type='button';button.dataset.bounty=tier;
      button.dataset.claim=String(done);button.textContent=count===undefined?'接取':done?'領取':'討伐中';
      button.disabled=count!==undefined&&(!done||!canClaim());
      article.append(name,details,button);return article;
    }));
  }
  get('bounty-open').addEventListener('click',()=>{
    status.textContent=canClaim()?'':'完成後可回潮汐港鎮領取酬金。';
    render();dialog.showModal();
  });
  rows.addEventListener('click',event=>{
    const button=event.target.closest('button[data-bounty]');
    if(!button)return;
    const {bounty:tier,claim}=button.dataset, reward=claim==='true';
    if(reward&&!canClaim())return;
    const result=reward?loot.claimBounty(tier):loot.acceptBounty(tier);
    status.textContent=result.status==='success'?(reward?'領取 '+result.gold+' 潮紋幣與 '+result.xp+' 經驗。':'已接取 '+MonsterTierConfig[tier].label+'懸賞。'):
      result.status==='storage'?'存檔失敗，請稍後重試。':'懸賞目前無法更新。';
    if(result.status==='success')onReward(reward);
    render();
  });
}


// This is a local HUD: strain stays tied to the active character's existing combat state.
export function mountStrainHud(){
  const hud=document.createElement('aside');
  hud.setAttribute('aria-label','反噬值');
  hud.style.cssText='position:absolute;left:1rem;top:8rem;z-index:5;padding:.4rem .65rem;background:#1d102cdd;border:1px solid #ae70df;border-radius:.45rem;color:#eddaff;font-size:12px;pointer-events:none';
  const label=document.createElement('div'),bar=document.createElement('progress');
  bar.max=100;bar.style.cssText='display:block;width:140px;height:9px;accent-color:#b866ef';
  hud.append(label,bar);document.body.append(hud);
  return (role,strain,now,form)=>{
    hud.hidden=!['taoist','hexer','alchemist'].includes(role);
    if(hud.hidden)return;
    const value=Math.max(0,Math.min(100,Number(strain)||0));
    bar.value=value;
    hud.toggleAttribute('data-rampage',Boolean(form));
    hud.style.borderColor=form?.color??'#ae70df';
    hud.style.color=form?.color??'#eddaff';
    bar.style.accentColor=form?.color??'#b866ef';
    label.textContent=form?'反噬暴走中（剩餘 '+Math.ceil((form.ends-now)/1000)+' 秒）':'反噬 '+Math.floor(value)+'%'+(value>80?' · 危險':'');
    hud.style.opacity=!form&&value>80&&Math.floor(now/350)%2===0?'.48':'1';
  };
}
