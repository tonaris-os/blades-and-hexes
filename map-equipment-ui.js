import { civilizationSets,describeMythicSkillMod } from './map-equipment-sets.js';
import { rarityInfo } from './map-loot-catalog.js';
import { lootIcon } from './map-loot-art.js';
import { gearLabel } from './map-equipment-rules.js';
import { equipmentSlots,gearTemplate,armorLabels,tierOf,itemEquipmentStats,affixLabels,printAffix,mythicEffect,handLocked,inherentBootSpeed,
  equipmentSet, equipmentSetProgress,civilizationSetProgress,mythicSetText,samuraiHuntingBonuses } from './map-equipment-system.js';
import { skillsFor } from './map-hero-skills.js';
import { paintHero } from './map-hero-art.js';
import { HeroGait } from './map-class-gait.js';
import { equipmentAppearance } from './map-equipment-appearance.js';
import { economyMessage } from './map-economy-ui.js';
import { baseWalkTiles } from './map-hero-movement.js';

const byId=id=>document.getElementById(id);
const number=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
const percent=new Intl.NumberFormat('zh-TW',{style:'percent',maximumFractionDigits:1});
const percentStats=new Set(['critical','criticalDamage','attackSpeed','castHaste','statusChance','dotDamage','mitigation','basicDamage','cooldown','moveSpeed',
  'manaRegenRate','physicalMitigation','elementalMitigation']);
const names={...affixLabels,attack:'物理攻擊',magicAttack:'魔法攻擊',hp:'最大生命',basicDamage:'普攻傷害',
  mitigation:'減傷',cooldown:'技能冷卻縮短',moveSpeed:'移動速度',karmaLimit:'反噬抵抗',manaRegenRate:'自然回魔倍率',
  physicalMitigation:'物理減傷',elementalMitigation:'元素減傷'};
const baseStats=['attack','magicAttack','armor','magicArmor','hp'];

function node(tag,text,className){
  const element=document.createElement(tag);
  if(text!==undefined)element.textContent=text;
  if(className)element.className=className;
  return element;
}
function action(label,handler){
  const button=node('button',label);
  button.type='button';button.addEventListener('click',handler);
  return button;
}
const format=(key,value)=>percentStats.has(key)?percent.format(value):number.format(value);

function itemHeading(stack,side,role){
  const section=node('div',undefined,'gear-compare-card');
  section.append(node('small',side));
  if(!stack){section.append(node('strong','空欄位'));return section;}
  const rarity=rarityInfo[stack.rarity], tier=tierOf(stack);
  section.style.setProperty('--gear-grade',rarity.color);
  const header=node('div',undefined,'gear-compare-name');
  header.append(lootIcon(stack.id,stack),node('strong',gearLabel(stack,role)));
  section.append(header,node('p',rarity.name+' · T'+tier.tier+' · 需求 Lv.'+(stack.requiredLevel??tier.requiredLevel)));
  return section;
}

export function equipmentNotes(stack,gear={}){
  const entries=[];
  entries.push(node('p','耐久 '+(stack.durability??100)+'／100'+(stack.durability===0?' · 已破損，裝備效果暫停':''),
    stack.durability===0?'gear-mythic':undefined));
  const set=equipmentSet(stack.setId);
  if(set)entries.push(node('p',set.name+' · '+set.id,'gear-perk'));
  if(set?.description)entries.push(node('p',gearTemplate(stack.id).description));
  const civilId=stack.civilizationSet??stack.setId,civil=civilizationSets[civilId];
  if(civil){
    const count=civilizationSetProgress(gear).find(entry=>entry.id===civilId)?.count??0;
    const resonance=node('div',undefined,'gear-resonance');
    resonance.append(node('strong',civil.name+' · 已穿戴 '+count+' 件'),
      node('p','2 件 · '+civil.two+(count>=2?'（已生效）':'')),
      node('p','4 件 · '+civil.four+(count>=4?'（已生效）':'')));
    entries.push(resonance);
  }
  const mutation=describeMythicSkillMod(stack.mythicSkillMod);
  if(mutation)entries.push(node('p','神話技能變異 · '+mutation,'gear-mythic gear-resonance'));
  const bootSpeed=inherentBootSpeed(stack);
  if(bootSpeed)entries.push(node('p','固有詞綴 · 移動速度 +'+percent.format(bootSpeed),'gear-perk'));
  if(stack.affixes.length)entries.push(node('p',stack.affixes.map(printAffix).join(' · ')));
  const skill=stack.skillEnhancement;
  if(skill){
    const name=skillsFor(skill.classId).find(entry=>entry.id===skill.skillId)?.name??skill.skillId;
    entries.push(node('p',name+(skill.ranks?' 技能等級 +'+skill.ranks:' 威力／治療量 +'+percent.format(skill.amount)),'gear-perk'));
  }
  const mythic=mythicEffect(stack.mythicEffect);
  if(mythic)entries.push(node('p',mythic.name+' · '+mythic.text,'gear-mythic'));
  return entries;
}

export function equipmentComparison(stack,worn,selectedSlot,sourceLabel='背包選擇',role){
  const wrapper=node('div',undefined,'gear-comparison');
  const headers=node('div',undefined,'gear-compare-headers');
  headers.append(itemHeading(stack,sourceLabel,role),itemHeading(worn,'已穿戴 · '+equipmentSlots[selectedSlot],role));
  const selected=itemEquipmentStats(stack), current=itemEquipmentStats(worn);
  const keys=[...new Set([...baseStats,...Object.keys(selected),...Object.keys(current)])]
    .filter(key=>key==='attack'||key==='magicAttack'||selected[key]||current[key]);
  const table=node('table',undefined,'gear-compare-table');
  const header=node('thead'), line=node('tr');
  for(const value of ['屬性',sourceLabel==='背包選擇'?'背包':sourceLabel,'已穿戴','變化'])line.append(node('th',value));
  header.append(line);table.append(header);
  const body=node('tbody');
  for(const key of keys){
    const row=node('tr'), next=selected[key]??0, old=current[key]??0;
    const change=Math.round((next-old)*1000)/1000;
    const heading=node('th',names[key]);
    heading.scope='row';
    row.append(heading,node('td',format(key,next)),node('td',format(key,old)));
    const delta=node('td',change===0?'—':(change>0?'▲ +':'▼ −')+format(key,Math.abs(change)));
    if(change)delta.dataset.delta=change>0?'up':'down';
    row.append(delta);body.append(row);
  }
  table.append(body);
  wrapper.append(headers,table);
  return wrapper;
}

export function equipmentRequirements(stack){
  const item=gearTemplate(stack.id);
  const hand={katana:'主手長太刀',wakizashi:'副手脇差',emberAxe:'主手火紋戰斧',frostAxe:'副手冰紋戰斧'}[item.weaponKind];
  return [hand??(item.towerShield?'塔盾':item.armorClass?armorLabels[item.armorClass]:null),item.twoHanded?'雙手武器':null,
    '需求 Lv.'+(stack.requiredLevel??tierOf(stack).requiredLevel)].filter(Boolean).join(' · ');
}

export function mountEquipmentSheet({loot,roleAt,profileAt,beforeOpen,onChanged,onPresetApplied=()=>{},openBag,movement=profile=>({factor:profile.moveSpeed})}){
  const dialog=byId('character-equipment'), slots=byId('gear-paper-slots');
  const canvas=byId('gear-paper-canvas'), ctx=canvas.getContext('2d');
  const portrait=new HeroGait(), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const details=byId('gear-paper-detail'), stats=byId('gear-derived'), feedback=byId('gear-feedback');
  const headings=['東','東南','南','西南','西','西北','北','東北'];
  let facing=8,selected='weapon',frame=0,appearance,role,presetId='pve';
  const presets=byId('gear-presets'),presetStatus=byId('gear-preset-status');
  const presetButtons=[...presets?.querySelectorAll('[data-gear-preset]')??[]];
  const presetMessage={combat:'請脫離戰鬥後再切換裝備方案。',missing:'方案內有裝備已離開背包。請確認裝備或重新儲存。'};

  function renderPresets(){
    if(!presets)return;
    const saved=loot.equipmentPresets(role.id);
    for(const button of presetButtons){
      const id=button.dataset.gearPreset,slots=saved[id];
      const count=slots?Object.values(slots).filter(Boolean).length:null;
      button.textContent=(id==='pve'?'方案一：PvE 獵神':'方案二：PvP 霸主')+(count===null?'':' · '+count+'/8');
      button.setAttribute('aria-pressed',String(presetId===id));
    }
  }

  for(const button of presetButtons)button.addEventListener('click',()=>{
    presetId=button.dataset.gearPreset;
    if(!loot.equipmentPresets(role.id)[presetId]){
      presetStatus.textContent='此方案尚未設定。穿戴後可儲存目前裝備。';
      renderPresets();return;
    }
    const result=loot.changeEquipmentPreset(role.id,presetId,'apply');
    presetStatus.textContent=result.status==='success'?'已換上所選方案。':presetMessage[result.status]??economyMessage(result);
    if(result.status==='success'){onPresetApplied(presetId);onChanged();}
    render();
  });
  byId('gear-preset-save')?.addEventListener('click',()=>{
    const result=loot.changeEquipmentPreset(role.id,presetId,'save');
    presetStatus.textContent=result.status==='success'?'已儲存目前八個欄位到所選方案。':economyMessage(result);
    renderPresets();
  });

  function renderStats(profile){
    const rows=[
      ['總物攻',profile.physicalPower],['總魔攻',profile.magicPower],['最大生命',profile.maxHp],
      ['物理防禦',profile.armor],['魔法防禦',profile.magicArmor],['物理暴擊率',percent.format(profile.critical)],
      ['魔法暴擊率',percent.format(profile.magicCritical)],['攻速加成',percent.format(profile.attackSpeed)],
      ['移動速度',number.format(baseWalkTiles*movement(profile).factor)+' 格／秒'],
    ];
    stats.replaceChildren(...rows.map(([title,value])=>{
      const row=node('div');
      row.append(node('dt',title),node('dd',typeof value==='number'?number.format(value):value));
      return row;
    }));
    const {used,limit,state}=loot.load, meter=byId('gear-weight');
    meter.max=limit;meter.value=Math.min(limit,used);
    meter.dataset.weight=state;
    byId('gear-weight-text').textContent=number.format(used)+'／'+number.format(limit)+
      (state==='overloaded'?' · 超重，移速 −30%':state==='heavy'?' · 負重偏高，移速 −8%':'');
  }

  const handLabels={
    samurai:{weapon:'主手・太刀',offhand:'副手・脇差'},
    berserker:{weapon:'主手・火紋斧',offhand:'副手・冰紋斧'},
  };
  const slotLabel=slot=>handLabels[role?.id]?.[slot]??equipmentSlots[slot];

  function render(){
    role=roleAt();
    renderPresets();
    const gear=loot.gear(role.id), locked=handLocked(gear);
    appearance=equipmentAppearance(gear,role.id);
    byId('gear-role').textContent='Lv.'+profileAt().level+' '+role.name;
    slots.replaceChildren(...Object.keys(equipmentSlots).map(slot=>{
      const label=slotLabel(slot);
      const stack=gear[slot], blocked=slot==='offhand'&&locked;
      const button=action('',()=>{
        selected=slot;feedback.textContent='';render();slots.querySelector('[data-gear-slot="'+slot+'"]')?.focus({preventScroll:true});
      });
      button.className='gear-slot';
      button.dataset.gearSlot=slot;
      button.setAttribute('aria-pressed',String(slot===selected));
      if(blocked)button.dataset.locked='true';
      button.title=stack?label+' · '+gearLabel(stack,role.id):label;
      if(stack){
        button.style.setProperty('--gear-grade',rarityInfo[stack.rarity].color);
        button.dataset.rarity=stack.rarity;
        button.append(lootIcon(stack.id,stack),node('b','+'+stack.enchant,'gear-slot-flag'));
      }else button.append(node('span',blocked?'雙手武器':'空','gear-slot-empty'));
      button.append(node('small',label));
      return button;
    }));
    const stack=gear[selected];
    if(stack){
      const strip=itemHeading(stack,slotLabel(selected),role.id);
      const remove=action('卸下',()=>{
        const result=loot.equip(role.id,stack.uid,false);
        feedback.textContent=result.status==='success'?'已卸下，裝備仍在背包。':economyMessage(result);
        if(result.status==='success')onChanged();
        render();
      });
      remove.id='gear-unequip';
      strip.append(...equipmentNotes(stack,gear),remove);
      details.replaceChildren(strip);
    }else details.replaceChildren(node('p',selected==='offhand'&&locked?'雙手武器使用中，此欄位已鎖定。':
      slotLabel(selected)+'尚未穿戴裝備。'));
    const polymorph=appearance.polymorph;
    if(polymorph)details.append(node('p','✦ 神話變身中 · '+appearance.mythicLight.name+' · 攻速 +15% · 施法前搖 −15% · 移速 +10%','gear-mythic'));
    for(const set of equipmentSetProgress(gear).filter(row=>row.route)){
      const group=node('section',undefined,'gear-mythic');
      group.append(node('strong',set.name+' · '+set.count+' 件'));
      for(const [threshold,description] of Object.entries(mythicSetText[set.route]))
        group.append(node('p',(set.count>=Number(threshold)?'已啟用 ':'未啟用 ')+threshold+' 件 · '+description));
      if(set.id==='t6_samurai_pve'){
        group.append(node('p','二天共鳴需同套長太刀與脇差。'));
        for(const [threshold,{text}] of Object.entries(samuraiHuntingBonuses))
          group.append(node('p',(set.pairedBlades&&set.count>=Number(threshold)?'已啟用 ':'未啟用 ')+threshold+' 件 · '+text));
      }
      if(polymorph?.setId!==set.id)group.append(node('p','變身需同套主手、頭盔、胸甲、戰靴、項鍊與任一戒指。'));
      if(set.id===polymorph?.setId&&appearance.dualBlades)group.append(node('p','緋紅／暗紫雙刃流光已啟用。'));
      details.append(group);
    }
    renderStats(profileAt());
  }

  function animate(now){
    if(!dialog.open)return;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const feet={x:canvas.width/2,y:canvas.height*.81};
    const glow=ctx.createRadialGradient(feet.x,feet.y,3,feet.x,feet.y,61);
    glow.addColorStop(0,'#7ccfca50');glow.addColorStop(1,'#7ccfca00');
    ctx.save();ctx.translate(feet.x,feet.y);ctx.scale(1,.5);ctx.translate(-feet.x,-feet.y);
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(feet.x,feet.y,59,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#87c5c17e';ctx.beginPath();ctx.arc(feet.x,feet.y,43,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    const gait=portrait.advance(role,now,{heading:facing,reduced:reduced.matches});
    paintHero(ctx,role,feet.x,feet.y,{facing,scale:1.49,gait,appearance,marker:false,time:now,reduced:reduced.matches});
    frame=requestAnimationFrame(animate);
  }

  function open(){
    if(dialog.open)return;
    beforeOpen();portrait.reset();selected='weapon';feedback.textContent='';
    if(presetStatus)presetStatus.textContent='點選方案即可換裝，也可儲存目前配置。';
    render();dialog.showModal();frame=requestAnimationFrame(animate);
  }
  byId('gear-open').addEventListener('click',open);
  byId('gear-turn').addEventListener('click',()=>{
    facing=(facing+8)%64;byId('gear-heading').textContent=headings[facing/8];
  });
  byId('gear-bag').addEventListener('click',()=>{dialog.close();openBag();});
  byId('bag-gear-open').addEventListener('click',()=>{byId('loot-dialog').close();open();});
  dialog.addEventListener('close',()=>cancelAnimationFrame(frame));
}

