import { benchmarkBaseline,ElevenClassBenchmarkRunner,sandboxLevels,sandboxFits,testScenarios } from './map-balance-sandbox.js';
import { balanceObserver } from './map-balance-observer.js';
import { damageKinds } from './map-combat-telemetry.js';
import { getTome } from './map-universal-tomes.js';
import { getHeroRole,heroRoles } from './map-hero-roles.js';
import { skillsFor } from './map-hero-skills.js';

const get=id=>document.getElementById(id);
const number=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});
const n=value=>number.format(value);
const labels={high:'[數值過高]',low:'[輸出偏低]',mana:'[缺魔警告]'};
const outcomes={victory:'擊倒首領',defeat:'陣亡',timeout:'時間結束'};
function el(tag,content,className){
  const node=document.createElement(tag);
  if(content!==undefined)node.textContent=content;
  if(className)node.className=className;
  return node;
}
const fmtPct=value=>n(value)+'%';

export function balanceCsv(report){
  const fields=[
    ['職業',row=>row.name],['職業代碼',row=>row.role],['結果',row=>outcomes[row.outcome]],
    ['總傷害',row=>row.totalDamage],['平均 DPS',row=>row.averageDps],['全時限 DPS',row=>row.windowDps],
    ['最高 5 秒 DPS',row=>row.peak5sDps],['對首領傷害',row=>row.bossDamage],
    ...Object.entries(damageKinds).flatMap(([key,label])=>[[label+'傷害',row=>row.damage[key]],[label+'百分比',row=>100*row.breakdown[key]]]),
    ['承受傷害',row=>row.damageTaken],['抵消量',row=>row.damagePrevented],['陣亡',row=>row.died?'是':'否'],
    ['存活秒數',row=>row.survivalSeconds],['生存分數',row=>row.survivalScore],['最終 HP %',row=>row.hpPercent],
    ['最終 MP %',row=>row.mpPercent],['回魔技能觸發次數',row=>row.manaSkillTriggers],['技能回魔量',row=>row.manaRestored],
    ['HP 藥水用量',row=>row.hpPotions],['MP 藥水用量',row=>row.mpPotions],['警告',row=>row.warnings.map(id=>labels[id]).join(' ')],
    ['測試時間上限',()=>report.baseline.seconds],['基準等級',()=>report.baseline.level],['裝備強化',()=>report.baseline.enchant],
    ['全職平均 DPS',()=>report.meanDps],['亂數種子',()=>report.baseline.seed],
  ];
  const line=values=>values.map(value=>'"'+String(typeof value==='number'?Number(value.toFixed(3)):value).replaceAll('"','""')+'"').join(',');
  return '\uFEFF'+[line(fields.map(([name])=>name)),...report.rows.map(row=>line(fields.map(([,read])=>read(row))))].join('\r\n');
}

function reportPanel(dialog,data){
  get('balance-report-summary').textContent='全職平均 '+n(data.meanDps)+' DPS　·　'+data.baseline.seconds+' 秒／職　·　'+
    'Lv.'+data.baseline.level+'　·　全套 +'+data.baseline.enchant+' 史詩';
  const maximum=Math.max(1,...data.rows.map(row=>row.averageDps))*1.03;
  const list=get('balance-report-rows');
  function bar(scale,label,className){
    const track=el('div',undefined,'balance-track '+className);
    track.setAttribute('role','img');
    track.setAttribute('aria-label',label);
    const fill=el('div',undefined,'balance-fill');
    fill.style.width=scale+'%';
    track.append(fill);return {track,fill};
  }
  list.replaceChildren(...[...data.rows].sort((a,b)=>b.averageDps-a.averageDps).map(row=>{
    const article=el('article',undefined,'balance-result');
    article.dataset.balanceRole=row.role;
    const heading=el('header');
    heading.append(el('h3',row.name),el('span',outcomes[row.outcome]+' · '+n(row.survivalSeconds)+' 秒'));
    const warnings=el('div',undefined,'balance-warnings');
    for(const id of row.warnings){const chip=el('span',labels[id]);chip.dataset.warning=id;warnings.append(chip);}
    heading.append(warnings);
    const dps=bar(row.averageDps/maximum*100,'平均輸出 '+n(row.averageDps)+' DPS','balance-output');
    dps.track.style.setProperty('--mean',data.meanDps/maximum*100+'%');
    for(const kind of Object.keys(damageKinds)){
      const segment=el('span');segment.dataset.damage=kind;segment.style.width=row.breakdown[kind]*100+'%';
      segment.title=damageKinds[kind]+' '+fmtPct(row.breakdown[kind]*100);dps.fill.append(segment);
    }
    const survival=bar(row.survivalScore,'生存分數 '+n(row.survivalScore)+'／100','balance-life');
    const tracks=el('div',undefined,'balance-tracks');
    function statLine(title,value,track){
      const node=el('div',undefined,'balance-track-line');
      node.append(el('small',title),track,el('strong',value));return node;
    }
    tracks.append(statLine('平均 DPS',n(row.averageDps),dps.track),statLine('生存分數',n(row.survivalScore),survival.track));
    const more=el('details');
    more.append(el('summary','傷害細項與資源消耗'));
    const stats=el('dl',undefined,'balance-detail-stats');
    const entries=[
      ['總傷害',n(row.totalDamage)],['最高 5 秒 DPS',n(row.peak5sDps)],['首領傷害',n(row.bossDamage)],
      ['承受傷害',n(row.damageTaken)],['防禦抵消',n(row.damagePrevented)],['剩餘生命',fmtPct(row.hpPercent)],
      ['剩餘法力',fmtPct(row.mpPercent)],['回魔技觸發',row.manaSkillTriggers+' 次'],['技能回魔量',n(row.manaRestored)],
      ['HP／MP 藥水',row.hpPotions+'／'+row.mpPotions],
      ...Object.entries(damageKinds).map(([kind,label])=>[label,fmtPct(row.breakdown[kind]*100)]),
    ];
    for(const [key,value] of entries)stats.append(el('dt',key),el('dd',value));
    const skillNames=new Map(skillsFor(getHeroRole(row.role)).map(skill=>[skill.id,skill.name]));
    const top=Object.entries(row.skills).sort((a,b)=>b[1].damage-a[1].damage);
    more.append(stats);
    if(top.length)more.append(el('p',top.map(([id,skill])=>(skillNames.get(id)??id)+' '+n(skill.damage)).join(' · '),'balance-skill-totals'));
    article.append(heading,tracks,more);return article;
  }));
  if(!dialog.open)dialog.showModal();
}

function download(type,contents){
  const link=el('a'),url=URL.createObjectURL(new Blob([contents],{type:type==='csv'?'text/csv;charset=utf-8':'application/json'}));
  link.href=url;link.download='萬神紀元-刃與咒-11職平衡報表.'+type;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function mountBalanceConsole({sandbox,currentRole,spawn,changed,openLab,daylightChanged,impactMode}){
  const dialog=get('balance-console'),report=get('balance-report'),version=get('balance-version');
  const lighting=get('balance-daylight');
  lighting.addEventListener('change',()=>daylightChanged?.(lighting.value));
  const buildRole=get('balance-role'),level=get('balance-level'),fit=get('balance-fit'),flags=get('balance-flags');
  const status=get('balance-console-status'), testStatus=get('balance-test-status');
  const display=get('balance-observe'),canvas=get('balance-canvas'),draw=balanceObserver(canvas,impactMode);
  const start=get('balance-benchmark'),cancel=get('balance-cancel'),show=get('balance-show-report'), progress=get('balance-progress');
  const setup=get('balance-loadout-description');
  let last=null,run=null,handle=0,timerHandle=0,taps=0,lastTap=0;
  const options=(control,values)=>control.replaceChildren(...values.map(([value,text])=>new Option(text,value)));
  options(buildRole,heroRoles.map(role=>[role.id,role.name]));
  options(level,sandboxLevels.map(value=>[String(value),'Lv.'+value]));
  options(fit,Object.entries(sandboxFits).map(([id,build])=>[id,build.name]));
  buildRole.value=(sandbox?.config.role??currentRole()).id;
  level.value=String(sandbox?.config.level??20);fit.value=sandbox?.config.fit??'epic';
  flags.hidden=!sandbox;
  if(sandbox){
    setup.textContent='目前 '+sandbox.build.role.name+' · Lv.'+sandbox.build.level+' · '+sandboxFits[sandbox.config.fit].name+'。已套用心法：'+
      sandbox.build.library.equippedTomeSlots.map(id=>getTome(id).name).join('、')+'。';
    for(const box of flags.querySelectorAll('[data-balance-rule]'))box.addEventListener('change',()=>{
      const name=box.dataset.balanceRule;
      if(name==='showTelemetry')sandbox.showTelemetry=box.checked;
      else sandbox.rules[name]=box.checked;
      changed();
    });
    for(const [kind,name] of Object.entries(testScenarios)){
      const control=el('button',name);control.type='button';control.dataset.spawn=kind;
      control.addEventListener('click',()=>{
        const count=spawn(kind);
        status.textContent=count?'已生成 '+name+'。':'前方沒有可抵達的空地。';
        if(count)dialog.close();
      });
      get('balance-spawn').append(control);
    }
  }
  const launch=get('balance-launch'),spawnOsiris=get('balance-spawn-osiris');
  spawnOsiris.hidden=Boolean(sandbox);
  const link=()=>{
    const url=new URL(location.href);
    url.hash='balance-sandbox/'+buildRole.value+'/'+level.value+'/'+fit.value;
    launch.href=url.href;
    url.hash+='/world';spawnOsiris.href=url.href;
  };
  launch.textContent=sandbox?'套用新模板':'開啟隔離沙盒';
  launch.target=sandbox?'_self':'_blank';
  launch.rel='noopener';
  for(const input of [buildRole,level,fit])input.addEventListener('change',link);
  link();
  launch.addEventListener('click',event=>{
    if(!sandbox)return;
    event.preventDefault();openLab(launch.href);
  });

  function open(){
    if(dialog.open||report.open||document.querySelector('dialog[open]'))return;
    if(!sandbox)buildRole.value=currentRole().id;
    link();dialog.showModal();
  }
  version.addEventListener('click',()=>{
    const now=performance.now();
    taps=now-lastTap>900?1:taps+1;lastTap=now;
    if(taps===5){taps=0;open();}
  });
  addEventListener('keydown',event=>{
    if(event.repeat||event.altKey||event.ctrlKey||event.metaKey||!(event.code==='Backquote'||event.key==='~'))return;
    if(event.target?.matches?.('input,textarea,select,[contenteditable="true"]'))return;
    event.preventDefault();
    if(dialog.open)dialog.close();else open();
  });
  function stop(){
    cancelAnimationFrame(handle);clearTimeout(timerHandle);run=null;
    start.disabled=false;cancel.disabled=true;
  }
  cancel.addEventListener('click',()=>{stop();display.hidden=true;testStatus.textContent='已停止本次壓測。';});
  start.addEventListener('click',()=>{
    if(run)return;
    const seconds=get('balance-seconds');
    if(!seconds.reportValidity())return;
    const runner=new ElevenClassBenchmarkRunner(seconds.value), speed=Number(get('balance-speed').value);
    const began=performance.now();
    run=runner;display.hidden=speed!==1;start.disabled=true;cancel.disabled=false;
    progress.max=heroRoles.length;progress.value=0;
    function tick(){
      if(run!==runner)return;
      const wall=performance.now(), budget=(wall-began)*speed;
      let work=0;
      while(!runner.complete&&runner.totalElapsed<budget&&work++<180&&performance.now()-wall<11)runner.step();
      if(runner.complete){
        last=runner.report();progress.value=heroRoles.length;stop();show.disabled=false;
        testStatus.textContent='已完成 11 職測試。';
        if(!dialog.open&&!document.querySelector('dialog[open]'))dialog.showModal();
        if(dialog.open||!document.querySelector('dialog[open]'))reportPanel(report,last);
        return;
      }
      const trial=runner.current, {combat}=trial;
      progress.value=runner.index+trial.time/(runner.seconds*1000);
      testStatus.textContent=(runner.index+1)+'／11 · '+trial.role.name+' · '+n(trial.time/1000)+'／'+runner.seconds+' 秒';
      if(speed===1&&dialog.open){
        draw(trial);
        get('balance-observe-readout').textContent='HP '+n(combat.player.hp)+'／'+n(combat.player.maxHp)+
          '　MP '+n(combat.skills.mp)+'／'+n(combat.skills.maxMp)+'　首領 HP '+fmtPct(100*trial.boss.hp/trial.boss.attrs.hp);
      }
      if(speed===1)handle=requestAnimationFrame(tick);else timerHandle=setTimeout(tick,32);
    }
    tick();
  });
  show.addEventListener('click',()=>{if(last)reportPanel(report,last);});
  get('balance-export-json').addEventListener('click',()=>{if(last)download('json',JSON.stringify(last,null,2));});
  get('balance-export-csv').addEventListener('click',()=>{if(last)download('csv',balanceCsv(last));});
  get('balance-baseline').textContent='Lv.'+benchmarkBaseline.level+' · 全套 +'+benchmarkBaseline.enchant+' 史詩 · 四本 Lv.3 心法 · '+
    '同一位 Lv.'+benchmarkBaseline.targetLevel+' 深海骸骨冥王・奧西里斯。採用各職 7 招智慧循環，紅藍水各 12 瓶，門檻 60%／25%。';
  return {open};
}

