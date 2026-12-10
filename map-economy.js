import { EquipmentGenerator,armorClasses,equipmentSlots,equipStatus,slotsFor,gearTemplate } from './map-equipment-system.js';
import { enchantOutcome,enchantQuote,equipmentItems,equipmentValue,inheritanceCost } from './map-equipment-rules.js';

export const bagWeight=bag=>bag.reduce((sum,stack)=>sum+itemWeight(stack.id)*stack.quantity,0);
const weights=new Map();
export function registerLootWeights(items){
  for(const item of Object.values(items)){
    const fallback={equipment:5,material:.25,consumable:1,manual:.10,currency:0}[item.kind]??.1;
    weights.set(item.id,Math.round((item.weight??(item.travel ? .18 : undefined)??fallback)*100)/100);
  }
}
export const itemWeight=id=>weights.get(id)??0;
export function encumbrance(used,limit,slowThreshold=.50){
  const ratio=used/limit+1e-9;
  return ratio>=.83?'overloaded':ratio>=slowThreshold?'heavy':'normal';
}

const uncommonMaterials=['wisp_shard','wisp_essence','beast_fur','beast_fang','crawler_shell','crawler_shard',
  'sentinel_shard','sentinel_core','drake_scale','drake_core'];
export const monsterIngredient=id=>uncommonMaterials.includes(id)||/^isles-/.test(id)&&/-(pelt|fang|carapace|scale|essence|mineral)$/.test(id);
const powder=id=>id==='enchant_dust';
export const exchangeRecipes={
  enchant_weapon:{name:'武器強化卷軸',dust:6,beast:3},
  enchant_armor:{name:'防具強化卷軸',dust:6,beast:3},
  herb_bundle:{name:'旅人草包 ×3',dust:1,beast:2,quantity:3},
  enchant_weapon_blessed:{name:'受祝福的武器強化卷軸',dust:6,beast:0,ingredient:'fire_crystal',amount:3},
  enchant_armor_blessed:{name:'受祝福的防具強化卷軸',dust:6,beast:0,ingredient:'fire_crystal',amount:3},
  enchant_weapon_cursed:{name:'受詛咒的武器強化卷軸',dust:4,beast:3},
  enchant_armor_cursed:{name:'受詛咒的防具強化卷軸',dust:4,beast:3},
  silver_arrows:{name:'銀箭矢 ×10',dust:2,beast:3,quantity:10},
  enchant_blessed:{name:'祝福強化卷軸',dust:6,beast:0,ingredient:'fire_crystal',amount:3},
  enchant_protection:{name:'防爆保護符',dust:7,beast:0,ingredient:'tempered_sand',amount:4},
};

export function equippedIds(equipped){
  return new Set(Object.values(equipped).flatMap(slots=>Object.values(slots)));
}

export function marketDraft(state){
  return {...state,bag:state.bag.map(stack=>({...stack})),equipped:Object.fromEntries(
    Object.entries(state.equipped).map(([role,slots])=>[role,{...slots}]))};
}

export function spendItems(bag,test,amount){
  let need=amount;
  for(const stack of bag){
    if(!test(stack.id)||!need)continue;
    const take=Math.min(need,stack.quantity);
    stack.quantity-=take;
    need-=take;
  }
  return !need;
}

export function grantItem(bag,id,quantity){
  const target=bag.find(stack=>stack.id===id&&stack.level===1&&stack.rarity==='common');
  if(target)target.quantity+=quantity;
  else bag.push({id,quantity,rarity:'common',level:1});
}

const locate=(draft,id)=>draft.bag.find(stack=>stack.uid===id&&equipmentItems[stack.id]);
const status=status=>({status});

export function equipGear(draft,role,uid,wear,level,requested){
  const stack=locate(draft,uid);
  if(!stack)return status('missing');
  const item=gearTemplate(stack.id),slots=draft.equipped[role]??={};
  const worn=Object.keys(slots).find(slot=>slots[slot]===uid);
  if(!wear){
    if(!worn)return status('missing');
    delete slots[worn];
    return status('success');
  }
  const eligibility=equipStatus(item,stack,role,level);
  if(eligibility!=='success')return status(eligibility);
  if(Object.entries(draft.equipped).some(([id,pieces])=>id!==role&&Object.values(pieces).includes(uid)))return status('equipped');
  const possible=slotsFor(item),slot=requested??worn??possible.find(key=>!slots[key])??possible[0];
  if(!possible.includes(slot))return status('slot');
  if(slot==='offhand'&&gearTemplate(locate(draft,slots.weapon)?.id)?.twoHanded)return status('bothHands');
  if(worn&&worn!==slot)delete slots[worn];
  const clearedOffhand=Boolean(item.twoHanded&&slots.offhand);
  if(clearedOffhand)delete slots.offhand;
  slots[slot]=uid;
  return {status:'success',slot,clearedOffhand};
}

export const equipmentPresetIds=Object.freeze(['pve','pvp']);

function presetSlots(slots){
  return Object.fromEntries(Object.keys(equipmentSlots).map(slot=>{
    const uid=Object.hasOwn(slots,slot)?slots[slot]:null;
    return [slot,typeof uid==='string'&&uid.length<=120&&uid.length>0?uid:null];
  }));
}

export function cleanEquipmentPresets(saved){
  const presets={};
  for(const [role,rows] of Object.entries(saved??{})){
    if(!Object.hasOwn(armorClasses,role)||!rows||typeof rows!=='object')continue;
    for(const id of equipmentPresetIds){
      const slots=Object.hasOwn(rows,id)&&rows[id];
      if(!slots||typeof slots!=='object'||Array.isArray(slots))continue;
      (presets[role]??={})[id]=presetSlots(slots);
    }
  }
  return presets;
}

export function changeEquipmentPreset(draft,role,id,mode,level){
  if(!Object.hasOwn(armorClasses,role)||!equipmentPresetIds.includes(id))return status('invalid');
  const current=draft.equipmentPresets[role]??{};
  if(mode==='save'){
    const slots=presetSlots(draft.equipped[role]??{});
    draft.equipmentPresets={...draft.equipmentPresets,[role]:{...current,[id]:slots}};
    return status('success');
  }
  if(mode!=='apply'||!current[id])return status('missing');
  draft.equipped[role]={};
  const seen=new Set();
  for(const [slot,uid] of Object.entries(current[id])){
    if(!uid)continue;
    if(seen.has(uid))return status('slot');
    const result=equipGear(draft,role,uid,true,level,slot);
    if(result.status!=='success')return result;
    seen.add(uid);
  }
  return status('success');
}

export function strengthen(draft,uid,scroll,protect,expected,random,research=0){
  const stack=locate(draft,uid);
  if(!stack)return status('missing');
  if(stack.enchant!==expected)return status('stale');
  const quote=enchantQuote(stack,scroll,research);
  if(!quote)return status('max');
  if(protect&&!quote.protectable)return status('invalid');
  if(draft.wallet<quote.cost)return status('funds');
  if(!spendItems(draft.bag,id=>id===quote.scrollId,1))return status('scroll');
  if(protect&&!spendItems(draft.bag,id=>id==='enchant_protection',1)&&
    !spendItems(draft.bag,id=>id==='enchant_ancient_ward',1))return status('protection');
  const result=enchantOutcome(stack,quote,protect,random);
  draft.wallet-=quote.cost;
  if(result.status==='shattered'){
    stack.quantity=0;
    for(const slots of Object.values(draft.equipped)){
      for(const [slot,worn] of Object.entries(slots))if(worn===uid)delete slots[slot];
    }
    grantItem(draft.bag,'enchant_dust',result.powder);
  }else stack.enchant=result.level;
  return result;
}

export function awakenGear(draft,uid,expected,random=Math.random,role){
  const stack=locate(draft,uid);
  if(!stack)return status('missing');
  if(stack.enchant!==expected)return status('stale');
  if(stack.rarity!=='legendary'||stack.enchant<15)return status('awaken');
  if(!spendItems(draft.bag,id=>id==='mythic_shard',100))return status('shards');
  Object.assign(stack,EquipmentGenerator.awaken(stack,random,role));
  return status('awakened');
}

export function inheritGear(draft,sourceId,targetId,expected){
  const source=locate(draft,sourceId), target=locate(draft,targetId);
  if(!source||!target)return status('missing');
  if(source.enchant!==expected)return status('stale');
  if(source===target||equipmentItems[source.id].slot!==equipmentItems[target.id].slot||
    source.enchant<2||target.enchant>=source.enchant-1)return status('slot');
  const price=inheritanceCost(source);
  if(draft.wallet<price)return status('funds');
  draft.wallet-=price;
  target.enchant=source.enchant-1;
  source.enchant=0;
  return {status:'success',level:target.enchant,cost:price};
}

export const salvagePowder=(stack,rarity,bonus=0)=>Math.round((2+rarity*2+Math.floor(stack.level/20))*(1+bonus));

export function bulkGear(draft,mode,rarities,maxRarity,includeEnhanced=false,bonus=0){
  const rank=rarities.indexOf(maxRarity), protectedIds=equippedIds(draft.equipped);
  if(rank<0||!['sell','dismantle'].includes(mode))return status('invalid');
  const items=draft.bag.filter(stack=>equipmentItems[stack.id]&&(mode==='sell'&&includeEnhanced||stack.enchant===0)&&!protectedIds.has(stack.uid)&&!stack.favoriteLocked&&
    rarities.indexOf(stack.rarity)<=(mode==='sell'?0:rank));
  if(!items.length)return status('empty');
  let coins=0,dust=0,iron=0;
  for(const stack of items){
    const rarity=rarities.indexOf(stack.rarity), value=equipmentValue(stack,rarity);
    coins+=mode==='sell'?value:Math.ceil(value*.32);
    if(mode==='dismantle'){dust+=salvagePowder(stack,rarity,bonus);iron+=Math.round((1+rarity)*(1+bonus));}
  }
  if(!Number.isSafeInteger(draft.wallet+coins))return status('capacity');
  for(const stack of items)stack.quantity=0;
  draft.wallet+=coins;
  if(dust)grantItem(draft.bag,'enchant_dust',dust);
  if(iron)grantItem(draft.bag,'salvaged_iron',iron);
  return {status:'success',count:items.length,coins,dust,iron};
}

export function exchangeMaterials(draft,id){
  const recipe=Object.hasOwn(exchangeRecipes,id)?exchangeRecipes[id]:null;
  if(!recipe)return status('invalid');
  if(!spendItems(draft.bag,powder,recipe.dust)||!spendItems(draft.bag,monsterIngredient,recipe.beast)||
    (recipe.ingredient&&!spendItems(draft.bag,id=>id===recipe.ingredient,recipe.amount)))return status('materials');
  grantItem(draft.bag,id,recipe.quantity??1);
  return {status:'success',quantity:recipe.quantity??1};
}

export function scatterDrop(point,count,canStep){
  const origin={x:Math.round(point.x),y:Math.round(point.y)};
  if(!canStep)return Array.from({length:count},()=>origin);
  const tiles=[origin], seen=new Set([origin.x+','+origin.y]);
  for(let i=0;i<tiles.length&&tiles.length<Math.max(count,5);i++){
    const from=tiles[i];
    for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const next={x:from.x+dx,y:from.y+dy}, key=next.x+','+next.y;
      if(seen.has(key)||Math.hypot(next.x-origin.x,next.y-origin.y)>2.25||!canStep(from,next))continue;
      seen.add(key);
      tiles.push(next);
    }
  }
  return Array.from({length:count},(_,i)=>tiles[(i+1)%tiles.length]);
}

