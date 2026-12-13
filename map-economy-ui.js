import { gearLabel,enchantQuote,equipmentSlots,inheritanceCost,repairCost } from './map-equipment-rules.js';
import { armorClasses,equipmentPartName,equipmentSets,equipmentTiers,gearTemplate,mythicSetText,tierOf } from './map-equipment-system.js';
import { supplyRecipes } from './map-loot.js';
import { exchangeRecipes } from './map-economy.js';
import { getTome,universalTomes } from './map-universal-tomes.js';
import { printAffix } from './map-equipment-system.js';
import { lootItems,rarityInfo } from './map-loot-catalog.js';
import { lootIcon } from './map-loot-art.js';
import { mountForgeEffects } from './map-economy-fx.js';

const outcomes={
  missing:'裝備已不在背包。',class:'此職業無法穿戴這件裝備。',level:'角色等級未達穿戴需求。',bothHands:'主手已占用雙手，副手鎖定。',equipped:'這件裝備正在使用中。',
  funds:'潮紋幣不足。',scroll:'缺少強化卷軸。',protection:'缺少防爆保護符。',empty:'沒有符合條件的裝備。',
  forge:'請在安全據點與鐵匠交談。',weight:'負重不足，無法收下裝備。',
  slot:'選兩件同部位裝備。轉移後的新等級須高於目標目前等級。',shards:'需要 100 片神話覺醒碎片。',
  materials:'粉末或怪物材料不足。',storage:'儲存失敗，交易未完成。',stale:'裝備等級已變動，請重新確認。',
  capacity:'背包或貨幣數量已達上限。',max:'已達 +20。',awaken:'需要 +15 以上的傳說裝備。',invalid:'設定有誤，請重新選擇。',
};
export const economyMessage=result=>outcomes[result?.status]??'目前無法完成。';
const coins=value=>Number(value).toLocaleString('zh-TW');
function node(tag,text){
  const element=document.createElement(tag);
  if(text!==undefined)element.textContent=text;
  return element;
}
function button(text,action){
  const element=node('button',text);
  element.type='button';
  element.addEventListener('click',action);
  return element;
}
function label(text,control){
  const element=node('label',text);
  control.setAttribute('aria-label',text);
  element.append(control);
  return element;
}
const gearName=stack=>gearLabel(stack)+' · '+rarityInfo[stack.rarity].name+' · T'+tierOf(stack).tier+' · 需求 Lv.'+stack.requiredLevel;

export function mountEconomyPane({loot,refreshScene,refreshShop,roleAt,profileAt,canUse,materialGuide}){
  const pane=document.getElementById('npc-economy'), tabs=pane.querySelector('nav'), content=pane.querySelector('.economy-content');
  const feedback=pane.querySelector('[role=status]'), canvas=pane.querySelector('canvas'), effects=mountForgeEffects(canvas);
  let mode='',tab='',selected='',receiver='',scroll='standard',protect=false,dismantleGrade='rare',harbor=false,locked='',pageTarget='tyr';
  let npc, forgeTier=1, forgeSet='',forgePart='';
  const gear=()=>loot.bag.filter(stack=>stack.uid);
  const goods=()=>gear().find(stack=>stack.uid===selected);
  function trade(action,success,animated=false){
    const result=action();
    if(animated&&['success','shattered','protected','downgraded','awakened'].includes(result.status))effects(result.status);
    feedback.textContent=success(result)??economyMessage(result);
    refreshShop();
    render();
    refreshScene();
  }

  function selector(list,current,choose,placeholder){
    const select=node('select');
    select.append(new Option(placeholder,''));
    for(const stack of list)select.append(new Option(gearName(stack),stack.uid));
    select.value=list.some(stack=>stack.uid===current)?current:'';
    select.addEventListener('change',()=>{choose(select.value);feedback.textContent='';render();});
    return select;
  }

  function renderEnchant(){
    const list=gear(), stack=goods();
    const input=selector(list,selected,value=>{selected=value;protect=false;},'選一件裝備');
    content.append(label('裝備',input));
    if(!stack){content.append(node('p','從背包選擇要強化的裝備。'));return;}
    const icon=node('div');
    icon.className='economy-gear';
    icon.append(lootIcon(stack.id,stack),node('strong',gearName(stack)));
    content.append(icon);
    const scrolls=node('select');
    scrolls.append(new Option('一般武／防卷','standard'),new Option('受祝福武／防卷','blessed'),new Option('受詛咒武／防卷','cursed'),new Option('舊版通用祝福卷','legacyBlessed'));
    scrolls.options[1].style.color='#e9d9ad';scrolls.options[2].style.color='#e75b5b';
    scrolls.value=scroll;
    scrolls.addEventListener('change',()=>{scroll=scrolls.value;render();});
    content.append(label('卷軸種類',scrolls));
    const quote=enchantQuote(stack,scroll,loot.researchBonuses.enchant);
    if(quote){
      const count=loot.countItem(quote.scrollId);
      const protection=loot.countItem('enchant_protection')+loot.countItem('enchant_ancient_ward');
      if(!protection||!quote.protectable)protect=false;
      const coat=node('input');
      coat.type='checkbox';coat.checked=protect&&quote.protectable;
      coat.disabled=!quote.protectable||!protection;
      coat.addEventListener('change',()=>{protect=coat.checked;render();});
      const risk=quote.cursed?'必定降一級':quote.failure==='none'?'安定值，必定成功':protect&&protection?'失敗保留原等級':
        quote.failure==='shatter'?'失敗會碎裂':'失敗降一級';
      const result=quote.maxGain>1?'+1～+'+quote.maxGain+' 級':'+'+quote.next;
      const chance=new Intl.NumberFormat('zh-TW',{style:'percent',maximumFractionDigits:1}).format(quote.chance);
      const terms=node('p','安定值 +'+quote.safe+' · '+chance+' 成功 · '+(quote.cursed?'−1 級':result)+' · '+risk);
      terms.dataset.risk=quote.failure;
      terms.className='forge-quote';
      const submit=button('敲擊強化',()=>{
        trade(()=>loot.enchant(stack.uid,scroll,protect,stack.enchant),outcome=>({
          success:'強化成功，升至 +'+outcome.level+'。',
          shattered:'裝備碎裂，獲得 '+outcome.powder+' 份強化粉末。',
          protected:'強化失敗，保護符已保留裝備及 +'+outcome.level+'。',
          downgraded:'詛咒生效，降至 +'+outcome.level+'。',
        })[outcome.status],true);
      });
      submit.disabled=!count||loot.wallet<quote.cost||protect&&!protection;
      content.append(terms,node('p',lootItems[quote.scrollId].name+' '+count+' 張 · 費用 '+coins(quote.cost)+' 枚'),
        label('使用防爆符或古代保護卷（'+protection+' 張）',coat),submit);
    }else content.append(node('p',scroll==='cursed'?'詛咒卷軸需要至少 +1 的裝備。':'這件裝備已達 +20。'));
  }

  function renderBulk(selling){
    const limit=selling?'common':dismantleGrade, allowed=Object.keys(rarityInfo).indexOf(limit);
    const list=gear().filter(stack=>!stack.favoriteLocked&&!loot.gearOwner(stack.uid)&&(selling&&harbor||!stack.enchant)&&Object.keys(rarityInfo).indexOf(stack.rarity)<=allowed);
    if(!selling){
      const select=node('select');
      for(const grade of (harbor?['common','uncommon','rare']:['common','uncommon','rare','epic','legendary','mythic']))select.append(new Option(rarityInfo[grade].name+'以下',grade));
      select.value=limit;
      select.addEventListener('change',()=>{dismantleGrade=select.value;render();});
      content.append(label('分解品質上限',select));
    }
    content.append(node('p',(selling?'普通裝備':'符合條件的裝備')+' '+list.length+(selling&&harbor?' 件。穿戴中或上鎖的裝備會保留。':' 件。已裝備、已強化或上鎖的裝備會保留。')));
    const action=button(selling?'一鍵賣出白色裝備':'一鍵分解',()=>{
      trade(()=>loot.bulkGear(selling?'sell':'dismantle',limit,selling&&harbor),outcome=>outcome.status==='success'?
        '已處理 '+outcome.count+' 件，獲得 '+coins(outcome.coins)+' 枚'+(outcome.dust?'及 '+outcome.dust+' 份強化粉末、'+outcome.iron+' 份回收鐵屑':'')+'。':null);
    });
    action.disabled=!list.length;
    content.append(action);
  }

  function renderInheritance(){
    const list=gear(), source=goods();
    content.append(label('舊裝備',selector(list.filter(stack=>stack.enchant>=2),selected,value=>{selected=value;receiver='';},'選擇至少 +2 的裝備')));
    if(!source||source.enchant<2)return;
    const slot=lootItems[source.id].slot;
    const candidates=list.filter(stack=>stack.uid!==source.uid&&lootItems[stack.id].slot===slot&&stack.enchant<source.enchant-1);
    content.append(label('新裝備',selector(candidates,receiver,value=>{receiver=value;},'選擇同部位裝備')),
      node('p',equipmentSlots[slot]+' · 費用 '+coins(inheritanceCost(source))+' 枚。舊裝備回到 +0，新裝備升至 +'+(source.enchant-1)+'。'));
    const submit=button('繼承強化等級',()=>trade(()=>loot.inherit(source.uid,receiver,source.enchant),
      outcome=>outcome.status==='success'?'繼承完成，新裝備升至 +'+outcome.level+'。':null));
    submit.disabled=!candidates.some(stack=>stack.uid===receiver)||loot.wallet<inheritanceCost(source);
    content.append(submit);
  }

  function renderExchange(){
    const dust=loot.countItem('enchant_dust'), materials=loot.exchangeMaterials;
    content.append(node('p','強化粉末 '+dust+' · 怪物材料 '+materials));
    for(const [id,recipe] of Object.entries(exchangeRecipes)){
      const row=node('div');row.className='economy-gear';
      const details=node('div');
      details.append(node('strong',recipe.name),node('small','粉末 '+recipe.dust+(recipe.ingredient?
        ' · '+lootItems[recipe.ingredient].name+' '+recipe.amount:' · 怪物材料 '+recipe.beast)));
      const exchange=button('兌換',()=>trade(()=>loot.exchange(id),outcome=>outcome.status==='success'?
        '取得 '+lootItems[id].name+' ×'+outcome.quantity+'。':null));
      exchange.disabled=dust<recipe.dust||materials<recipe.beast||
        Boolean(recipe.ingredient&&loot.countItem(recipe.ingredient)<recipe.amount);
      row.append(lootIcon(id),details,exchange);
      content.append(row);
    }
  }

  function renderReforge(){
    const list=gear().filter(stack=>stack.affixes.length>0), stack=list.find(item=>item.uid===selected);
    content.append(label('重鑄裝備',selector(list,selected,value=>{selected=value;locked='';},'選擇具詞綴的裝備')));
    if(!stack)return;
    const retain=node('select');
    retain.append(new Option('全部重鑄',''));
    if(stack.affixes.length>1)retain.append(...stack.affixes.map(affix=>new Option(printAffix(affix),affix.id)));
    retain.value=locked;
    retain.addEventListener('change',()=>{locked=retain.value;});
    content.append(label('保留詞綴',retain),node('p','耗費 '+(65+stack.tier*15)+' 潮紋幣與 '+(stack.tier+1)+' 份強化粉末。'),
      button('確認重鑄',()=>trade(()=>loot.reforgeGear(stack.uid,locked),
        result=>result.status==='success'?'已重鑄 · '+loot.bag.find(item=>item.uid===stack.uid).affixes.map(printAffix).join('、'):null)));
  }
  function renderAlchemy(){
    for(const id of Object.keys(supplyRecipes)){
      const stock=loot.craftStock(id), row=node('div');row.className='economy-gear';
      const desc=node('div');desc.append(node('strong',lootItems[id].name),
        node('small',stock.map(part=>part.name+' '+part.owned+'／'+part.needed).join(' · ')));
      for(const part of stock)if(part.owned<part.needed){
        const guide=materialGuide?.(part.test,dialog);
        if(guide)desc.append(guide);
      }
      const send=button('合成',()=>trade(()=>canUse(npc)?loot.craftSupply(id,profileAt()?.craftBonus,roleAt(),{workshop:true}):{status:'invalid'},
        result=>result.status==='success'?'已合成 '+lootItems[id].name+' ×'+result.quantity+'。':null));
      send.disabled=!stock.every(part=>part.owned>=part.needed)||id==='forget_potion'&&roleAt()!=='alchemist';
      row.append(lootIcon(id),desc,send);content.append(row);
    }
  }
  function renderRepair(){
    const damaged=gear().filter(stack=>repairCost(stack)>0);
    content.append(label('受損裝備',selector(damaged,selected,value=>{selected=value;},'選擇受損裝備')));
    const stack=damaged.find(item=>item.uid===selected);
    if(!stack)return;
    const cost=repairCost(stack);
    const submit=button('修理裝備',()=>trade(()=>canUse(npc)?loot.repairGear(stack.uid,npc):{status:'invalid'},
      result=>result.status==='success'?'已修復至 100% 耐久。':null));
    submit.disabled=loot.wallet<cost;
    content.append(node('p','耐久 '+stack.durability+'／100 · '+coins(cost)+' 潮紋幣'),submit);
  }
  function renderPages(){
    const choice=node('select');
    choice.append(...universalTomes.map(tome=>new Option(tome.name,tome.id)));
    choice.value=pageTarget;
    choice.addEventListener('change',()=>{pageTarget=choice.value;render();});
    const target=getTome(pageTarget);
    const count=loot.bag.reduce((sum,stack)=>sum+(lootItems[stack.id].kind==='tomePage'&&stack.id!==target.page?stack.quantity:0),0);
    const convert=button('兌換殘頁',()=>trade(()=>loot.exchangeTomePages(target.id),
      result=>result.status==='success'?'已取得 '+target.name+'・殘頁。':null));
    convert.disabled=count<3;
    content.append(label('指定心法',choice),node('p','任意其他心法殘頁 '+count+'／3'),convert);
  }

  function renderTownForge(){
    const role=roleAt(),level=profileAt()?.level??1;
    const selector=(id,title,options,value,onChange)=>{
      const control=node('select');control.id=id;
      for(const [key,name] of options)control.append(new Option(name,key));
      control.value=value;control.addEventListener('change',()=>{onChange(control.value);feedback.textContent='';render();});
      return label(title,control);
    };
    const sets=equipmentSets.filter(set=>set.tier===forgeTier&&(!set.role||set.role===role)&&set.armorClass===armorClasses[role]);
    const set=sets.find(entry=>entry.id===forgeSet)??sets[0];
    const parts=set?.parts.map(gearTemplate).filter(item=>item&&(!item.role||item.role===role))??[];
    const item=parts.find(entry=>entry.id===forgePart)??parts[0];
    content.append(selector('town-forge-tier','階級',equipmentTiers.map(tier=>[tier.tier,'T'+tier.tier+' · '+tier.name]),forgeTier,id=>{forgeTier=Number(id);forgeSet=forgePart='';}));
    if(!item)return;
    content.append(selector('town-forge-set','套裝',sets.map(entry=>[entry.id,entry.name]),set.id,id=>{forgeSet=id;forgePart='';}),
      selector('town-forge-part','部位',parts.map(entry=>[entry.id,equipmentSlots[entry.slot]+' · '+equipmentPartName(entry,forgeTier,role)]),item.id,id=>{forgePart=id;}));
    const recipe=loot.forgeQuote(item.id,forgeTier);
    const materials=node('ul');materials.id='town-forge-materials';
    for(const {id,count} of recipe.materials){
      const owned=loot.countItem(id),row=node('li',lootItems[id].name+' '+owned+'／'+count);
      if(owned<count){const guide=materialGuide?.(id,pane.closest('dialog'));if(guide)row.append(guide);}
      materials.append(row);
    }
    const submit=button('委託鍛造',()=>trade(()=>canUse(npc)?loot.forgeEquipment(item.id,forgeTier):{status:'forge'},
      result=>result.status==='success'?'已鍛造 '+equipmentPartName(item,forgeTier,role)+'。':null,true));
    submit.id='town-forge-submit';
    submit.disabled=level<recipe.requiredLevel||loot.wallet<recipe.fee||recipe.materials.some(({id,count})=>loot.countItem(id)<count);
    content.append(node('p',equipmentPartName(item,forgeTier,role)+' · 需求 Lv.'+recipe.requiredLevel+' · '+coins(recipe.fee)+' 潮紋幣'+(recipe.discount?' · 文明聲望折扣 '+Math.round(recipe.discount*100)+'%':'')));
    if(set.route)for(const [count,copy] of Object.entries(mythicSetText[set.route]??{}))
      content.append(node('small',count+' 件共鳴 · '+copy));
    content.append(materials,submit);
    const silver=button('鑄銀 · 6 份月光銀礦與 120 潮紋幣',()=>trade(()=>loot.forgeSilverWeapon(role),
      result=>result.status==='success'?'已為主手武器鑄銀。':null,true));
    silver.id='town-forge-silver';silver.disabled=loot.wallet<120||loot.countItem('moonlit_silver_ore')<6;
    content.append(silver);
    const awakenable=gear().filter(stack=>stack.rarity==='legendary'&&stack.enchant>=15&&!gearTemplate(stack.id)?.setId);
    if(awakenable.length){
      const weapon=node('select');
      for(const stack of awakenable)weapon.append(new Option(gearName(stack),stack.uid));
      const awaken=button('神話覺醒 · 100 片神話碎片',()=>{
        const stack=awakenable.find(entry=>entry.uid===weapon.value);
        if(stack)trade(()=>loot.awaken(stack.uid,stack.enchant),result=>result.status==='awakened'?'已完成神話覺醒。':null,true);
      });
      awaken.id='town-forge-awaken';awaken.disabled=level<equipmentTiers[5].requiredLevel||loot.countItem('mythic_shard')<100;
      content.append(label('覺醒裝備',weapon),awaken);
    }
  }
  function render(){
    content.replaceChildren();
    if(mode==='merchant')renderBulk(true);
    if(mode==='healer'){
      if(tab==='reforge')renderReforge();
      else if(tab==='alchemy')renderAlchemy();
      else if(tab==='pages')renderPages();
      else renderExchange();
    }
    if(mode==='smith'){
      if(tab==='repair')renderRepair();
      if(tab==='enchant')renderEnchant();
      if(tab==='bulk')renderBulk(false);
      if(tab==='inherit')renderInheritance();
      if(tab==='forge')renderTownForge();
    }
    for(const control of tabs.querySelectorAll('button'))control.setAttribute('aria-pressed',String(control.dataset.mode===tab));
  }

  return {
    select(mode){const control=tabs.querySelector('[data-mode="'+mode+'"]');control?.click();},
    show(person){
      npc=person;
      mode=npc.id;harbor=Boolean(npc.harbor);
      pane.hidden=!['merchant','healer','smith'].includes(mode);
      if(pane.hidden)return;
      pane.querySelector('h3').textContent={merchant:'裝備收購',healer:harbor?'秘術工坊':'煉金與兌換',smith:'鐵匠鋪'}[mode];
      feedback.textContent='';canvas.hidden=true;
      tab=mode==='healer'&&harbor?'reforge':'enchant';selected='';receiver='';scroll='standard';protect=false;locked='';dismantleGrade='rare';
      const options=mode==='smith'?[['enchant','裝備強化'],['bulk','批次分解'],['inherit','強化轉移'],['repair','裝備修理']]:
        mode==='healer'&&harbor?[['reforge','副詞綴重鑄'],['alchemy','藥水合成'],['pages','心法殘頁'],['exchange','卷軸兌換']]:[];
      if(mode==='smith'){
        options.push(['forge','裝備鍛造']);
        forgeTier=1;forgeSet=forgePart='';
      }
      tabs.hidden=!options.length;tabs.replaceChildren();
      for(const [value,name] of options){
        const control=button(name,()=>{tab=value;feedback.textContent='';render();});
        control.dataset.mode=value;
        tabs.append(control);
      }
      const expand=pane.querySelector('summary');
      expand.textContent={merchant:'一鍵賣出白色裝備',healer:harbor?'重鑄、合成與兌換':'開啟兌換',smith:'鍛造、強化、繼承、分解與修理'}[mode];
      pane.open=mode==='smith'||mode==='healer'&&harbor;
      render();
    },
    hide(){pane.hidden=true;},
  };
}

