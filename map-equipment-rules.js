import { equipmentItems,equipmentPartName,tierOf,weaponMaterials } from './map-equipment-system.js';
export { equipmentItems,equipmentSlots,EquipmentSlots,EquipmentRegistry,EquipmentGenerator,equipmentBonus,affixLabels,cleanAffixes } from './map-equipment-system.js';

const material=(id,name,icon,weight,description)=>({id,name,kind:'material',icon,weight,description});
const supply=(id,name,role,icon)=>({id,name,kind:'consumable',icon,role,weight:.5,effect:'classPower',
  description:'對應職業可在戰鬥中使用，短時間提高普攻與技能威力。'});

export const economyItems={
  ...equipmentItems,
  enchant_weapon:material('enchant_weapon','武器強化卷軸',15,.12,'鐵匠使用此卷軸強化武器。'),
  enchant_armor:material('enchant_armor','防具強化卷軸',15,.12,'鐵匠使用此卷軸強化護甲、副手或飾品。'),
  enchant_blessed:material('enchant_blessed','祝福強化卷軸',15,.12,'通用強化卷軸。成功時可一次提升 1 至 3 級。'),
  enchant_weapon_blessed:material('enchant_weapon_blessed','受祝福的武器強化卷軸',15,.12,'武器卷軸，可機率提升 1 至 3 級。'),
  enchant_armor_blessed:material('enchant_armor_blessed','受祝福的防具強化卷軸',15,.12,'防具卷軸，可機率提升 1 至 3 級。'),
  enchant_weapon_cursed:material('enchant_weapon_cursed','受詛咒的武器強化卷軸',15,.12,'武器強化等級降低 1。'),
  enchant_armor_cursed:material('enchant_armor_cursed','受詛咒的防具強化卷軸',15,.12,'防具強化等級降低 1。'),
  silver_arrows:{...supply('silver_arrows','銀箭矢','archer',17),effect:'silverAmmo',description:'弓箭手命中適用的不死或惡魔目標時自動消耗。'},
  enchant_protection:material('enchant_protection','防爆保護符',15,.10,'超過裝備安定值時可使用。失敗時保留原裝備及強化等級。'),
  enchant_ancient_ward:material('enchant_ancient_ward','古代保護卷',15,.12,'地區與世界首領掉落。強化失敗時保留裝備及等級。'),
  enchant_dust:material('enchant_dust','強化粉末',19,0,'可向煉金兌換商交換武防卷軸與煉金材料。'),
  mythic_shard:material('mythic_shard','神話覺醒碎片',21,.05,'累積 100 片可將 +15 以上傳說裝備覺醒為 +0 神話。'),
  taoist_paper:supply('taoist_paper','道士符紙','taoist',15),
  archer_arrows:supply('archer_arrows','翎羽箭矢','archer',17),
  hexer_incense:supply('hexer_incense','養鬼香火','hexer',21),
};

export function scrollTint(id){
  if(!id?.startsWith('enchant_'))return null;
  if(id.endsWith('cursed'))return '#ff877f';
  if(id.endsWith('blessed')||id==='enchant_ancient_ward')return '#fff0bd';
  return null;
}

const rateByTarget=[0,1,1,1,1,1,1,.88,.76,.63,.51,.40,.31,.27,.23,.19,.16,.13,.105,.08,.055];
export const maxEnchant=20;
export function safeEnchant(stack){
  const item=equipmentItems[stack?.id];
  if(!item)return null;
  const tier=tierOf(stack).tier;
  return tier>=6?0:tier>=5?(['neck','ring1','ring2'].includes(item.slot)?0:4):6;
}
export function enchantQuote(stack, scroll='standard',research=0){
  const item=equipmentItems[stack?.id];
  if(!item||!Number.isInteger(stack.enchant)||stack.enchant<0||stack.enchant>maxEnchant||
    !['standard','blessed','cursed','legacyBlessed'].includes(scroll))return null;
  if(scroll==='cursed'&&stack.enchant===0||scroll!=='cursed'&&stack.enchant>=maxEnchant)return null;
  const next=stack.enchant+1, safe=safeEnchant(stack);
  const weapon=item.slot==='weapon'||item.slot==='offhand'&&item.base.attack>=4;
  const type=weapon?'weapon':'armor';
  const scrollId=scroll==='legacyBlessed'?'enchant_blessed':'enchant_'+type+(scroll==='standard'?'':'_'+scroll);
  return {next,safe,chance:scroll==='cursed'||next<=safe?1:Math.min(.99,rateByTarget[next]+research),
    failure:next<=safe?'none':'shatter',cost:Math.round(9+next*next*1.8+stack.level*.55),scrollId,
    cursed:scroll==='cursed',maxGain:scroll==='blessed'||scroll==='legacyBlessed'?Math.min(3,maxEnchant-stack.enchant):1,
    protectable:scroll!=='cursed'&&next>safe};
}
export function enchantOutcome(stack,quote,protectedAttempt,random){
  if(quote.cursed)return {status:'downgraded',level:stack.enchant-1};
  if(random()<quote.chance){
    let gain=1;
    if(quote.maxGain>1){
      const jump=random();
      gain=Math.min(quote.maxGain,jump<.15?3:jump<.50?2:1);
    }
    return {status:'success',level:stack.enchant+gain};
  }
  if(protectedAttempt)return {status:'protected',level:stack.enchant};
  return {status:'shattered',powder:2+Math.floor(stack.enchant/4)};
}

export function gearLabel(stack,role){
  const item=equipmentItems[stack.id];
  return item?((stack.enchant?'+'+stack.enchant+' ':'')+(item.setId?'':tierOf(stack).name+'・')+
    (weaponMaterials[stack.weaponMaterial]?.name??'')+equipmentPartName(item,tierOf(stack).tier,role)):null;
}
export const repairCost=stack=>Math.ceil((100-(stack.durability??100))*(tierOf(stack).tier+1)/2);

export function enchantGlow(level){
  if(level>=15)return {tier:3,color:'#ffe398',highlight:'#f0abff',gain:.92};
  if(level>=10)return {tier:2,color:'#78ddff',highlight:'#d4f8ff',gain:.70};
  if(level>=7)return {tier:1,color:'#a1ddc0',highlight:'#e0ffe9',gain:.43};
  return null;
}

export const inheritanceCost=stack=>45+stack.enchant*stack.enchant*5;
export const equipmentValue=(stack,rarity)=>14+stack.level*2+rarity*14;
