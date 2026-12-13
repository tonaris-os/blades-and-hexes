import { getHeroRole, heroRoles } from './map-hero-roles.js';
import { getRegion } from './map-world.js';
import { HeroGait } from './map-class-gait.js';
import { paintHero, paintHeroPortrait } from './map-hero-art.js';
import { baseWalkTiles,classMoveFactors } from './map-hero-movement.js';
import { heroProfile, heroStatKeys, heroStatInfo } from './map-hero-progression.js';
import { skillsFor,taoistSummon } from './map-hero-skills.js';
import { mountSkillPreview } from './map-skill-preview.js';
import { mountTitleEffects } from './map-title-effects.js';
import { cleanName, slotIds } from './map-save.js';

const details={
  greatsword:['背負重鋒的渡海傭兵，專擅破開守軍陣形。','力量轉為近戰攻擊與破甲，也強化重劍的碎甲效果。',7],
  jester:['以飛牌、念絲和輪盤武裝控場的宮廷戲法師。','靈巧強化飛牌，敏捷提高攻速與閃避。',8],
  samurai:['漂泊列島的劍客，以一瞬拔刀決勝。','敏捷提升攻速與暴擊，靈巧延長彈反判定時間。',2],
  knight:['守護潮汐港鎮航路的重盾騎士。','體質提供 1.3 倍生命成長，每滿 30 點增加一層霸體護盾。精神強化守護光環。',2],
  berserker:['礁岸狼裔的雙斧鬥士，以火鏈聚敵、近身劈斬，並在低血量時提高攻速與暴擊。','力量提升近戰攻擊，體質提供 1.3 倍生命成長，每滿 30 點增加一層霸體護盾。',7],
  ninja:['木葉暗部的查克拉忍豪，擅長突刺、瞬移與影分身。','敏捷提升攻速與閃避，智力額外強化忍術。',6],
  archer:['由魔弓投影名劍，在遠距貫穿敵陣，並以雙刀反擊近身敵人。','靈巧轉為遠程攻擊與命中，同時增加暴擊傷害。',3],
  taoist:['踏罡執符的驅魔行者，能召喚清裝殭屍協戰。','天生被動每 '+taoistSummon.summonInterval/1000+' 秒自動召喚一隻殭屍，安全區內也能召喚，最多 '+taoistSummon.capacity+' 隻，各承襲 '+Math.round(taoistSummon.inheritance*100)+'% 六圍，並在身後排成兩列跳躍前進。',1],
  hexer:['以頭骨刻印、用銅缽聚怨的秘術師。','精神提高詛咒命中與抗反噬上限，智力增加蠱毒持續傷害。',1],
  alchemist:['以右臂機械鎧、爆裂試劑與無陣鍊成駕馭戰場。','靈巧強化投瓶，智力強化鍊成術及持續傷害。',6],
  mage:['以白金星象法陣駕馭元素的精靈大魔法使。','智力轉為元素傷害與法力，靈巧每滿 30 點額外縮短 10% 前搖。',2],
  priest:['白金聖座以太陽聖杖行使晨星審判，以聖典庇護隊友。','精神每點額外增加 0.8% 治療量，並提升回魔與異常狀態抗性。',4],
};
const groups=[
  ['前鋒',['greatsword','samurai','knight','berserker','ninja']],
  ['射手與施法者',['archer','taoist','hexer','alchemist','mage','jester']],
  ['治療與支援',['priest']],
];
const headings=['東','東南','南','西南','西','西北','北','東北'];
const prefixes=['霜','青','沈','顧','蒼','玄','白','洛','雁','墨','晏','潮'];
const suffixes=['渡舟','聞潮','照夜','行川','映嶺','歸雁','疏桐','望津','逐浪','聽雪','守燈','流光'];
const byId=id=>document.getElementById(id);
const button=(text,fn)=>{
  const node=document.createElement('button');
  node.type='button';node.textContent=text;node.addEventListener('click',fn);
  return node;
};
const visible=(element,show)=>{element.hidden=!show;};

function enterSlot(slot){
  location.replace(location.href.split('#')[0]+'#play-'+slot);
  location.reload();
}
function returnToTitle(){location.reload();}

export function mountSaveIndicator(){
  const badge=byId('game-save-indicator');
  let timer;
  return (state,detail)=>{
    clearTimeout(timer);
    badge.hidden=false;
    badge.dataset.state=state;
    badge.textContent=state==='error'?'存檔失敗':'存檔中…';
    badge.title=detail??'';
    if(state==='error'){badge.textContent+=' · '+detail;return;}
    timer=setTimeout(()=>{badge.hidden=true;},700);
  };
}

function saveStatus(element,error){element.textContent=error?.message??String(error);}

function paintStage(ctx,width,height,at,time=0){
  const light=ctx.createRadialGradient(width*.51,height*.46,1,width*.51,height*.46,width*.62);
  light.addColorStop(0,'#223e45');light.addColorStop(.43,'#112831');light.addColorStop(1,'#08161d');
  ctx.fillStyle=light;ctx.fillRect(0,0,width,height);
  ctx.strokeStyle='#55778121';ctx.lineWidth=1;
  for(let i=-11;i<=11;i++){
    ctx.beginPath();ctx.moveTo(width/2+i*31-175,height);ctx.lineTo(width/2+i*31+70,height*.45);ctx.stroke();
    ctx.beginPath();ctx.moveTo(width/2+i*31+175,height);ctx.lineTo(width/2+i*31-70,height*.45);ctx.stroke();
  }
  ctx.save();ctx.translate(...at);
  const tier=(y,r,fill,edge)=>{
    ctx.beginPath();
    for(let i=0;i<8;i++){
      const angle=(i+.5)*Math.PI/4;
      ctx.lineTo(Math.cos(angle)*r,y+Math.sin(angle)*r*.5);
    }
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=edge;ctx.stroke();
  };
  tier(11,67,'#111e23','#34454a');tier(6,67,'#283237','#526268');tier(0,67,'#38454a','#8a9487');
  tier(0,52,'#354a52','#83c6c686');tier(0,43,'#293c42','#b8dac081');
  ctx.globalCompositeOperation='lighter';
  ctx.lineWidth=2;ctx.strokeStyle='#62ccd59c';ctx.shadowColor='#43c7d3';ctx.shadowBlur=9;
  ctx.beginPath();ctx.ellipse(0,0,51,25.5,0,0,Math.PI*2);ctx.stroke();
  ctx.shadowBlur=0;
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6+time*.00010;
    const x=Math.cos(angle)*46, y=Math.sin(angle)*23;
    ctx.fillStyle=i%3?'#54afb984':'#f5d58ea6';
    ctx.fillRect(x-1,y-1,2,2);
  }
  ctx.restore();
}

export function mountSaveTransfer(manager,{session}={}){
  const dialog=byId('save-transfer'), code=byId('save-code'), target=byId('save-import-slot');
  const confirmation=byId('save-overwrite-text'), label=byId('save-overwrite-label'), feedback=byId('save-transfer-status');
  const buttons=byId('save-export-actions');
  function refresh(){
    const entry=manager.inspect(Number(target.value));
    visible(byId('save-overwrite'),entry.state!=='empty');
    label.textContent='輸入「'+manager.confirmation(entry.slot)+'」以覆寫第 '+entry.slot+' 欄';
  }
  target.replaceChildren(...slotIds.map(slot=>new Option('第 '+slot+' 欄',slot)));
  target.addEventListener('change',()=>{confirmation.value='';refresh();});
  byId('save-export').addEventListener('click',async()=>{
    try{session.flush();code.value=await manager.export(session.slot);code.focus();code.select();feedback.textContent='備份代碼已產生。';}
    catch(error){saveStatus(feedback,error);}
  });
  byId('save-copy').addEventListener('click',async()=>{
    if(!code.value)return;
    try{await navigator.clipboard.writeText(code.value);feedback.textContent='備份代碼已複製。';}
    catch{code.focus();code.select();feedback.textContent='已選取代碼，可使用系統的複製功能。';}
  });
  byId('save-import').addEventListener('click',async()=>{
    const slot=Number(target.value);
    try{
      const data=await manager.import(code.value,slot,confirmation.value);
      code.value='';confirmation.value='';refresh();
      if(session?.slot===slot){session.detach();enterSlot(slot);return;}
      feedback.textContent=data.characterName+' 已匯入第 '+slot+' 欄。';
      dialog.dispatchEvent(new Event('save-imported'));
    }catch(error){saveStatus(feedback,error);}
  });
  return ()=>{
    try{
      const open=manager.list().find(entry=>entry.state==='empty');
      target.value=String(open?.slot??session?.slot??1);
      code.value='';confirmation.value='';feedback.textContent='';
      visible(buttons,Boolean(session));refresh();
      dialog.showModal();
    }catch(error){
      feedback.textContent=error.message;
      if(!dialog.open)dialog.showModal();
    }
  };
}

export function mountSaveLobby(manager,errorMessage=''){
  const root=byId('save-lobby');
  const screens={title:byId('game-title'),roster:byId('character-select'),creation:byId('character-create')};
  const titleEffects=mountTitleEffects(screens.title);
  const roster=byId('character-slots'), create=byId('create-character-form');
  const classes=byId('creation-classes'), canvas=byId('creation-canvas');
  const name=byId('creation-name'), status=byId('lobby-status'), ctx=canvas.getContext('2d');
  const remove=byId('delete-character'), confirm=byId('delete-character-name'), removeStatus=byId('delete-character-status');
  const demoPanel=byId('creation-demo'), stageGait=new HeroGait(), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const showTransfer=mountSaveTransfer(manager);
  const demo=mountSkillPreview(demoPanel,{drawFloor:(context,view)=>paintStage(context,view.width,view.height,[94,147])});
  let screen='title', slot=1, role=getHeroRole('knight'), heading=8, moving=false, frame, portraits=[];
  let removing=0,lastFrame=null;
  const roleButtons=new Map();

  function hideDemo(){
    demo.stop();visible(canvas,true);visible(demoPanel,false);
  }

  function animate(now){
    if(root.hidden||screen==='title')return;
    if(screen==='creation'&&!canvas.hidden){
      const longBlade=role.id==='greatsword';
      const feetY=canvas.height*(longBlade?.56:.71);
      paintStage(ctx,canvas.width,canvas.height,[canvas.width*.5,feetY],reduced.matches?0:now);
      const elapsed=lastFrame===null?0:Math.min(80,Math.max(0,now-lastFrame));
      const distance=moving?elapsed/1000*baseWalkTiles*classMoveFactors[role.id]:0;
      const gait=stageGait.advance(role,now,{moving,heading,distance,reduced:reduced.matches});
      const action=moving&&!reduced.matches?'walk':'idle';
      paintHero(ctx,role,canvas.width*.5,feetY,{facing:heading,scale:longBlade?1.55:1.87,action,gait,marker:false,time:now,reduced:reduced.matches});
    }
    if(screen==='roster'){
      for(const {art,hero,gait} of portraits){
        art.clearRect(0,0,art.canvas.width,art.canvas.height);
        paintHero(art,hero,72,106,{scale:1.13,facing:8,marker:false,
          gait:gait.advance(hero,now,{heading:8,reduced:reduced.matches}),time:now,reduced:reduced.matches});
      }
    }
    lastFrame=now;
    frame=requestAnimationFrame(animate);
  }

  function navigate(next){
    screen=next;
    for(const [key,element] of Object.entries(screens))visible(element,key===next);
    titleEffects.setActive(next==='title');
    cancelAnimationFrame(frame);
    lastFrame=null;
    hideDemo();
    status.textContent='';
    if(next!=='title')frame=requestAnimationFrame(animate);
    root.scrollTop=0;
    screens[next].querySelector('h2')?.focus({preventScroll:true});
  }

  function startRemoval(entry){
    removing=entry.slot;confirm.value='';removeStatus.textContent='';
    byId('delete-character-instruction').textContent='輸入「'+manager.confirmation(entry.slot)+'」以刪除第 '+entry.slot+' 欄。';
    remove.showModal();confirm.focus();
  }

  function renderRoster(){
    portraits=[];
    try{
      roster.replaceChildren(...manager.list().map(entry=>{
        const li=document.createElement('li');
        li.dataset.slot=entry.slot;li.dataset.state=entry.state;
        const select=button('',()=>{
          if(entry.state==='ready'){enterSlot(entry.slot);return;}
          if(entry.state==='empty')openCreation(entry.slot);
        });
        select.className='slot-card';
        const number=document.createElement('span');
        number.className='slot-number';number.textContent='角色 '+entry.slot;
        select.append(number);
        const title=document.createElement('strong');
        const subtitle=document.createElement('span');subtitle.className='slot-description';
        if(entry.state==='ready'){
          const character=entry.data, hero=getHeroRole(character.classId);
          const art=document.createElement('canvas');
          art.width=144;art.height=110;art.className='slot-portrait';art.setAttribute('aria-hidden','true');
          const icon=document.createElement('canvas');
          icon.width=32;icon.height=32;icon.className='slot-icon';icon.setAttribute('aria-hidden','true');
          paintHeroPortrait(icon,hero);
          const meta=document.createElement('span');meta.className='slot-meta';
          title.textContent=character.characterName;
          const guild=document.createElement('small');guild.className='slot-guild-badge';
          guild.dataset.guildRank=character.guild.rank;guild.textContent='['+character.guild.rank+']';
          subtitle.textContent='Lv.'+character.level+' '+hero.name+'｜'+getRegion(character.currentZoneId).name;
          meta.append(icon,subtitle,guild);
          const id=document.createElement('span');id.className='slot-character-id';
          id.textContent='角色 ID '+character.characterId;
          select.append(art,title,meta,id);
          portraits.push({art:art.getContext('2d'),hero,gait:new HeroGait()});
        }else{
          const emblem=document.createElement('span');emblem.className='slot-empty-symbol';
          emblem.setAttribute('aria-hidden','true');emblem.textContent=entry.state==='empty'?'+':'!';
          title.textContent=entry.state==='empty'?'創建角色':'無法讀取';
          subtitle.textContent=entry.message??'空欄位';
          select.append(emblem,title,subtitle);
          select.disabled=entry.state!=='empty';
        }
        li.append(select);
        if(entry.state!=='empty'){
          const del=button('刪除',()=>{try{startRemoval(entry);}catch(error){saveStatus(status,error);}});
          del.className='slot-delete';
          del.setAttribute('aria-label','刪除第 '+entry.slot+' 欄角色');li.append(del);
        }
        return li;
      }));
    }catch(error){saveStatus(status,error);}
  }

  function selectRole(next){
    role=next;
    stageGait.reset();hideDemo();
    for(const [id,node] of roleButtons)node.setAttribute('aria-pressed',String(id===role.id));
    const profile=heroProfile(role), [story,passive]=details[role.id];
    byId('creation-role-name').textContent=role.name;
    byId('creation-role-type').textContent=profile.identity+' · '+role.distance;
    const statName=key=>heroStatInfo[key][0].split(' ')[0];
    byId('creation-recommendation').textContent='推薦主修 '+statName(profile.primary)+' · 副修 '+profile.secondary.map(statName).join('、');
    byId('creation-background').textContent=story;
    byId('creation-passive').textContent=passive;
    byId('creation-profile').replaceChildren(...heroStatKeys.map(key=>{
      const label=document.createElement('div');label.className='creation-stat';
      const namePart=document.createElement('span');namePart.textContent=heroStatInfo[key][0];
      const bar=document.createElement('meter');bar.min=0;bar.max=25;bar.value=profile.base[key];
      bar.setAttribute('aria-label',namePart.textContent);
      const value=document.createElement('strong');value.textContent=profile.base[key];
      if(key===profile.primary)label.classList.add('creation-stat-primary');
      label.append(namePart,bar,value);return label;
    }));
    const skill=representative(role);
    byId('creation-skill').title=skill.name;
  }

  function representative(hero){
    const list=skillsFor(hero);
    const signature={greatsword:'atk-7',samurai:'atk-5',berserker:'atk-7',jester:'atk-4',mage:'atk-7',ninja:'atk-7',alchemist:'atk-7',archer:'atk-7',priest:'atk-7',knight:'atk-7'}[hero.id]??'cast-'+details[hero.id][2];
    return list.find(skill=>skill.id===hero.id+'-'+signature)??list[0];
  }

  function openCreation(id){
    slot=id;heading=8;moving=false;name.value='';
    byId('create-slot-label').textContent='第 '+slot+' 欄';
    byId('creation-walk').setAttribute('aria-pressed','false');
    byId('creation-walk').textContent='走路預覽';
    byId('creation-facing').textContent=headings[1];
    navigate('creation');selectRole(getHeroRole('knight'));
  }
  for(const [label,ids] of groups){
    const group=document.createElement('section'), title=document.createElement('h3');
    title.textContent=label;group.append(title);
    for(const id of ids){
      const hero=heroRoles.find(entry=>entry.id===id);
      const choice=button(hero.shortName??hero.name,()=>selectRole(hero));
      choice.dataset.classId=hero.id;
      choice.title=hero.name;
      roleButtons.set(id,choice);group.append(choice);
    }
    classes.append(group);
  }

  byId('title-start').addEventListener('click',()=>{navigate('roster');renderRoster();});
  byId('roster-back').addEventListener('click',()=>navigate('title'));
  byId('creation-back').addEventListener('click',()=>{navigate('roster');renderRoster();});
  byId('roster-import').addEventListener('click',showTransfer);
  byId('save-transfer').addEventListener('save-imported',renderRoster);
  byId('creation-rotate').addEventListener('click',()=>{
    hideDemo();heading=(heading+8)%64;byId('creation-facing').textContent=headings[heading/8];
  });
  byId('creation-walk').addEventListener('click',event=>{
    hideDemo();moving=!moving;
    event.currentTarget.setAttribute('aria-pressed',String(moving));
    event.currentTarget.textContent=moving?'切回待機':'走路預覽';
  });
  byId('creation-skill').addEventListener('click',()=>{
    visible(canvas,false);demo.show(role,representative(role),1);
  });
  demoPanel.querySelector('[data-close-skill-preview]').addEventListener('click',hideDemo);
  byId('creation-random').addEventListener('click',()=>{
    const random=words=>words[Math.floor(Math.random()*words.length)];
    name.value=random(prefixes)+random(suffixes);name.focus();
  });
  create.addEventListener('submit',event=>{
    event.preventDefault();
    try{manager.create(slot,role.id,cleanName(name.value));enterSlot(slot);}
    catch(error){saveStatus(status,error);name.focus();}
  });
  byId('delete-character-form').addEventListener('submit',event=>{
    event.preventDefault();
    try{manager.remove(removing,confirm.value);remove.close();renderRoster();status.textContent='第 '+removing+' 欄已清空。';}
    catch(error){saveStatus(removeStatus,error);}
  });
  visible(root,true);
  titleEffects.setActive(true);
  if(errorMessage)saveStatus(status,errorMessage);
}

export function mountSaveSettings(manager,session){
  visible(byId('game-save-settings'),true);
  const id=byId('save-character-id');
  id.textContent=session.data.characterId;
  byId('copy-character-id').addEventListener('click',async()=>{
    const feedback=byId('save-settings-status');
    try{
      await navigator.clipboard.writeText(id.textContent);
      feedback.textContent='已複製角色 ID。';
    }catch{
      const selection=getSelection(),range=document.createRange();
      range.selectNodeContents(id);selection.removeAllRanges();selection.addRange(range);
      feedback.textContent='已選取角色 ID。';
    }
  });
  byId('open-save-transfer').addEventListener('click',mountSaveTransfer(manager,{session}));
  byId('save-to-title').addEventListener('click',()=>{
    try{session.flush();session.detach();returnToTitle();}
    catch(error){saveStatus(byId('save-settings-status'),error);}
  });
}

