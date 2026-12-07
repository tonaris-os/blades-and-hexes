import { equipmentItems,tierOf } from './map-equipment-system.js';
export { equipmentItems,equipmentSlots,EquipmentSlots,EquipmentRegistry,EquipmentGenerator,equipmentBonus,affixLabels,cleanAffixes } from './map-equipment-system.js';

const material=(id,name,icon,weight,description)=>({id,name,kind:'material',icon,weight,description});
const supply=(id,name,role,icon)=>({id,name,kind:'consumable',icon,role,weight:.5,effect:'classPower',
  description:'對應職業可在戰鬥中使用，短時間提高普攻與技能威力。'});

export const economyItems={
  ...equipmentItems,
  enchant_weapon:material('enchant_weapon','武器強化卷軸',15,.12,'鐵匠使用此卷軸強化武器。'),
  enchant_armor:material('enchant_armor','防具強化卷軸',15,.12,'鐵匠使用此卷軸強化護甲、副手或飾品。'),
  enchant_blessed:material('enchant_blessed','祝福強化卷軸',15,.12,'通用強化卷軸。成功時可一次提升 1 至 3 級。'),
  enchant_protection:material('enchant_protection','防爆保護符',15,.10,'強化目標 +7 以上時可使用。失敗時保留原裝備及強化等級。'),
  enchant_dust:material('enchant_dust','強化粉末',19,0,'可向煉金兌換商交換武防卷軸與煉金材料。'),
  mythic_shard:material('mythic_shard','神話覺醒碎片',21,.05,'累積 100 片可將 +15 以上傳說裝備覺醒為 +0 神話。'),
  taoist_paper:supply('taoist_paper','道士符紙','taoist',15),
  archer_arrows:supply('archer_arrows','翎羽箭矢','archer',17),
  hexer_incense:supply('hexer_incense','養鬼香火','hexer',21),
};

const rateByTarget=[0,1,1,1,1,1,1,.88,.76,.63,.51,.40,.31,.27,.23,.19,.16,.13,.105,.08,.055];
export const maxEnchant=20;
export function enchantQuote(stack, scroll='standard',research=0){
  const item=equipmentItems[stack?.id];
  if(!item||!Number.isInteger(stack.enchant)||stack.enchant<0||stack.enchant>=maxEnchant)return null;
  const next=stack.enchant+1;
  return {next,chance:Math.min(1,rateByTarget[next]+(next>=7?research:0)),failure:next<=6?'none':next<=12?'shatter':'downgrade',
    cost:Math.round(9+next*next*1.8+stack.level*.55),
    scrollId:scroll==='blessed'?'enchant_blessed':(item.slot==='weapon'||item.slot==='offhand'&&item.base.attack>=4)?'enchant_weapon':'enchant_armor',
    maxGain:scroll==='blessed'?Math.min(3,maxEnchant-stack.enchant):1,protectable:next>=7};
}

export function enchantOutcome(stack,quote,protectedAttempt,random){
  if(random()<quote.chance){
    let gain=1;
    if(quote.maxGain>1){
      const jump=random();
      gain=Math.min(quote.maxGain,jump<.15?3:jump<.50?2:1);
    }
    return {status:'success',level:stack.enchant+gain};
  }
  if(protectedAttempt)return {status:'protected',level:stack.enchant};
  if(quote.failure==='shatter')return {status:'shattered',powder:2+Math.floor(stack.enchant/4)};
  return {status:'downgraded',level:stack.enchant-1};
}

export function gearLabel(stack){
  const item=equipmentItems[stack.id];
  return item?((stack.enchant?'+'+stack.enchant+' ':'')+tierOf(stack).name+'・'+item.name):null;
}

export function enchantGlow(level){
  if(level>=15)return {tier:3,color:'#ffe398',highlight:'#f0abff',gain:.92};
  if(level>=10)return {tier:2,color:'#78ddff',highlight:'#d4f8ff',gain:.70};
  if(level>=7)return {tier:1,color:'#a1ddc0',highlight:'#e0ffe9',gain:.43};
  return null;
}

export const inheritanceCost=stack=>45+stack.enchant*stack.enchant*5;
export const equipmentValue=(stack,rarity)=>14+stack.level*2+rarity*14;
