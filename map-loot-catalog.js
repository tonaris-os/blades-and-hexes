import { gatheringMaterials } from './map-world-regions.js';
import { generateLootItems } from './map-loot-variants.js';
import { manualItems } from './map-skill-manuals.js';
import { economyItems } from './map-equipment-rules.js';
import { classBooks } from './map-skill-mastery.js';
import { trophyItems } from './map-collection-system.js';
import { tomeLootItems } from './map-universal-tomes.js';
import { universalPassiveItems } from './map-universal-passives.js';
import { riftScrolls } from './map-rift-rewards.js';
import { forgeCores } from './map-equipment-system.js';
import { academyMaterials,militaryTechnology } from './map-village-economy.js';

export { lootOrigins } from './map-loot-variants.js';

// Loot is rolled only when an enemy dies. Rarity is a property of each drop,
// rather than an intrinsic color on the item, so every family can scale by grade.
export const rarityInfo = {
  common: { name: '普通', color: '#d7dbe0' },
  uncommon: { name: '精良', color: '#75d893' },
  rare: { name: '稀有', color: '#6cbaff' },
  epic: { name: '史詩', color: '#ca8cff' },
  legendary: { name: '傳說', color: '#ffc867' },
  mythic: { name: '神話', color: '#ffe6a9' },
};

export const lootItems = {
  ...generateLootItems(),
  ...manualItems,
  ...classBooks,
  ...trophyItems,
  ...tomeLootItems,
  ...universalPassiveItems,
  ...riftScrolls,
  universal_skill_page:{id:'universal_skill_page',name:'通用技能殘頁',kind:'material',level:1,rarity:'common',icon:22,
    weight:.05,description:'分解非本職初階技能書所得，可存倉或交易。'},
  insight_page:{id:'insight_page',name:'素質研習殘頁',kind:'material',level:1,rarity:'rare',icon:22,
    description:'舊版收藏素材。單一素質技能書現由三階以上首領掉落。'},
  swift_draught:{id:'swift_draught',name:'加速術藥水',kind:'consumable',effect:'swiftness',level:1,rarity:'uncommon',icon:1,
    description:'綠水。提供 5 分鐘第一段加速，攻速與移速各提高 20%。可與第二段加速疊加。'},
  brave_draught:{id:'brave_draught',name:'勇敢藥水',kind:'consumable',effect:'swiftness',level:1,rarity:'rare',icon:1,
    description:'近戰專用。提供 5 分鐘第二段加速，攻速與移速各提高 12%。可與第一段加速疊加。'},
  ranger_biscuit:{id:'ranger_biscuit',name:'精靈餅乾',kind:'consumable',effect:'swiftness',level:1,rarity:'rare',icon:1,
    description:'弓箭手專用。提供 5 分鐘第二段加速，攻速與移速各提高 12%。可與第一段加速疊加。'},
  grand_heal_scroll:{id:'grand_heal_scroll',name:'高級治癒術卷軸',kind:'consumable',effect:'adventure',level:1,rarity:'rare',icon:1,bossOnly:true,
    description:'以治療魔法回復最大生命的 35%。'},
  sanctuary_scroll:{id:'sanctuary_scroll',name:'聖結界卷軸',kind:'consumable',effect:'adventure',level:1,rarity:'rare',icon:15,bossOnly:true,
    description:'8 秒內受到的傷害降低 50%。'},
  ...economyItems,
  ...Object.fromEntries(Object.entries(academyMaterials).map(([id,material])=>[id,{id,name:material.name,kind:'material',icon:21,weight:.05,
    description:material.source+'掉落。可在村莊研究院研究職業被動，或在村莊市場交易。'}])),
  ...Object.fromEntries(Object.values(militaryTechnology).map(({name,blueprint,material})=>[blueprint,
    {id:blueprint,name:name+'圖紙',kind:'material',icon:22,weight:.04,
      description:academyMaterials[material].source+'掉落。用於村莊研究院研發'+name+'。'}])),
  ...Object.fromEntries(Object.entries(forgeCores).map(([id,core])=>[id,{id,name:core.name,kind:'material',icon:22,weight:.1,
    description:'鐵匠專用的鍛造核心，僅由 '+core.source+' 掉落。'}])),
  handover_legendary_choice:{id:'handover_legendary_choice',name:'傳說裝備自選箱',kind:'consumable',effect:'handover_choice',icon:22,weight:0,
    description:'在七日遠征慶典選擇一件本職業 Lv.40 傳說套裝。'},
  research_hourglass:{id:'research_hourglass',name:'秘術沙漏',kind:'material',icon:22,weight:0,
    description:'在潮汐秘術研究所消耗一個，立即完成一項進行中的研究。'},
  research_bone:{id:'research_bone',name:'亡靈骨粉',kind:'material',icon:19,weight:.08,
    description:'亡靈與闇屬性怪物掉落，供秘術與咒印學研究使用。'},
  hemostatic_herb:{id:'hemostatic_herb',name:'止血草',kind:'material',icon:4,weight:.12,description:'可代替旅人草包調製初階生命藥水。'},
  basic_ore:{id:'basic_ore',name:'基礎礦石',kind:'material',icon:19,weight:.28,description:'青苔淺灘礦物，可製作防具強化卷軸。'},
  fire_crystal:{id:'fire_crystal',name:'火晶石',kind:'material',icon:21,weight:.18,description:'黑曜火山島的高純度晶石，可兌換祝福強化卷軸。'},
  tempered_sand:{id:'tempered_sand',name:'淬鍊鐵砂',kind:'material',icon:20,weight:.24,description:'黑曜火山島的礦砂，可兌換防爆保護符。'},
  salvaged_iron:{id:'salvaged_iron',name:'回收鐵屑',kind:'material',icon:20,weight:.12,description:'從裝備分解取得，可販售給商人。'},
  ...Object.fromEntries(Object.entries(gatheringMaterials).map(([id,name])=>[id,{id,name,kind:'material',
    icon:id.endsWith('ore')||id.endsWith('sand')?20:21,weight:.16,
    description:id==='moonlit_silver_ore'?'歐洲板塊怪物掉落。六份可在村莊鐵匠舖把普通武器改造為銀質。':'由對應文明板塊的怪物掉落，可在村莊鐵匠舖鍛造。'}])),
  tide_coin: { id: 'tide_coin', name: '潮紋幣', kind: 'currency', icon: 0, description: '群島通行的金屬貨幣。' },
  red_potion: { id: 'red_potion', name: '赤露藥水', kind: 'consumable', icon: 1, effect: 'heal', description: '恢復 45% 生命。' },
  blue_potion: { id: 'blue_potion', name: '碧泉藥水', kind: 'consumable', icon: 2, effect: 'mana', description: '回復 35% 最大法力，並重置普攻和翻滾的基礎冷卻。' },
  mid_red_potion:{id:'mid_red_potion',name:'赤露濃藥',kind:'consumable',icon:1,effect:'heal',effectData:{ratio:.60},description:'恢復 60% 最大生命。'},
  mid_blue_potion:{id:'mid_blue_potion',name:'碧泉濃藥',kind:'consumable',icon:2,effect:'mana',effectData:{ratio:.50},description:'恢復 50% 最大法力。'},
  high_red_potion:{id:'high_red_potion',name:'火晶赤露',kind:'consumable',icon:1,effect:'heal',effectData:{ratio:.72},description:'恢復 72% 最大生命。由秘術工坊調配。'},
  high_blue_potion:{id:'high_blue_potion',name:'火晶碧泉',kind:'consumable',icon:2,effect:'mana',effectData:{ratio:.65},description:'恢復 65% 最大法力。由秘術工坊調配。'},
  carriage_gift:{id:'carriage_gift',name:'驛站護送謝禮寶箱',kind:'consumable',icon:22,weight:0,effect:'carriage_gift',
    description:'開封後隨機獲得潮紋幣、強化粉末或火晶藥水。'},
  ...Object.fromEntries([['bronze','銅印'],['silver','銀印'],['gold','金印']].map(([grade,label])=>{
    const id='world_cache_'+grade;
    return [id,{id,name:label+'・深淵龍骨寶箱',kind:'consumable',icon:22,weight:0,effect:'world_cache',personal:true,
      description:'世界首領個人貢獻獎勵，含潮紋幣和神話覺醒碎片。王的裝備與技能書另從地面拾取。'}];
  })),
  epic_cache:{id:'epic_cache',name:'走私史詩裝備箱',kind:'consumable',icon:22,effect:'epic_cache',
    description:'開啟後取得一件符合本職業、依角色等級決定階級的隨機史詩裝備。'},
  village_siege_cache:{id:'village_siege_cache',name:'遠征稀有裝備箱',kind:'consumable',icon:22,weight:0,
    effect:'village_cache',personal:true,description:'領地攻城獎賞。開啟後取得一件符合本職業與等級的隨機稀有裝備。'},
  village_defense_cache:{id:'village_defense_cache',name:'領地防衛寶箱',kind:'consumable',icon:22,weight:0,
    effect:'village_cache',personal:true,description:'擊退怪物攻城軍團後取得。開啟可取得一件符合職業與等級的稀有裝備。'},
  quest_ward_fragment:{id:'quest_ward_fragment',name:'防爆符碎片',kind:'consumable',icon:15,weight:.02,effect:'quest_ward',
    description:'集滿 5 片後，可在背包合成 1 張防爆保護符。'},
  quest_powder_cache:{id:'quest_powder_cache',name:'強化粉末箱',kind:'consumable',icon:22,weight:0,effect:'quest_powder',
    description:'打開後獲得 12 份強化粉末。'},
  quest_gold_medal:{id:'quest_gold_medal',name:'遠征金星軍功勳章',kind:'material',icon:21,weight:0,
    description:'在村莊部隊面板授予一名士兵，增加 30 軍功與 15 忠誠。'},
  antidote: { id: 'antidote', name: '守護藥劑', kind: 'consumable', icon: 3, effect: 'ward', description: '解除中毒、出血與灼燒，免疫這三種狀態 2 秒，並減傷 25% 持續 6 秒。使用間隔 10 秒。' },
  forget_potion: { id:'forget_potion',name:'忘卻藥水',kind:'consumable',icon:2,effect:'respec',description:'Lv.30 起可在素質面板消耗一瓶，重置目前職業的自由配點。由煉金術士調製。' },
  herb_bundle: { id: 'herb_bundle', name: '旅人草包', kind: 'consumable', icon: 4, effect: 'heal', description: '恢復 25% 生命。' },
  ward_scroll: { id: 'ward_scroll', name: '潮印護符卷', kind: 'consumable', icon: 15, effect: 'ward', description: '六秒內降低 25% 所受傷害。' },
  return_scroll: { id: 'return_scroll', name: '回城卷軸', kind: 'consumable', icon: 15, travel: 'return',
    description:'在野外或地城讀條 1.5 秒後返回潮汐港鎮中央廣場。受到攻擊會中斷讀條。' },
  blink_scroll: { id: 'blink_scroll', name: '隨機瞬移卷軸', kind: 'consumable', icon: 15, travel: 'blink',
    description: '在野外讀條 1.5 秒後，隨機移至同一張地圖可走地面。受擊中斷。' },
  bookmark_scroll: { id: 'bookmark_scroll', name: '指定傳送卷軸・紀念版', kind: 'material', icon: 15,
    description: '留存於背包的舊版卷軸。記憶座標可設定為尋路目的地。' },
  expedition_pass:{id:'expedition_pass',name:'遠征通行證',kind:'material',icon:15,weight:0,
    description:'持有此證可在 Lv.25 前搭乘前往高危板塊的秘術飛船。無須消耗。'},
  sea_chart:{id:'sea_chart',name:'遠洋航海圖',kind:'material',icon:15,description:'遠洋遇襲時繳獲的航線圖。'},
  sailor_cache:{id:'sailor_cache',name:'水手寶箱',kind:'consumable',icon:22,weight:0,effect:'sailor_cache',
    description:'開啟可取得遠洋航海圖、遠征通行證或潮紋幣。'},
  boss_seal: { id: 'boss_seal', name: '首領封印匣', kind: 'material', icon: 22, description: '大首領和世界首領留下的密封素材。' },
  wisp_shard: { id: 'wisp_shard', name: '幽光碎晶', kind: 'material', icon: 19, description: '靈體消散後留下的微光晶片。' },
  wisp_essence: { id: 'wisp_essence', name: '幽焰精核', kind: 'material', icon: 21, description: '仍在緩慢跳動的靈焰。' },
  beast_fur: { id: 'beast_fur', name: '荒獸絨皮', kind: 'material', icon: 16, description: '厚實柔韌的荒野獸皮。' },
  beast_fang: { id: 'beast_fang', name: '荒獸尖牙', kind: 'material', icon: 17, description: '可磨製成武器的利牙。' },
  crawler_shell: { id: 'crawler_shell', name: '潮行甲殼', kind: 'material', icon: 18, description: '潮行爬獸褪下的堅硬外殼。' },
  crawler_shard: { id: 'crawler_shard', name: '礁甲碎片', kind: 'material', icon: 19, description: '帶有鹽霜的甲殼碎片。' },
  sentinel_shard: { id: 'sentinel_shard', name: '守衛石片', kind: 'material', icon: 19, description: '刻著古老符紋的石片。' },
  sentinel_core: { id: 'sentinel_core', name: '守衛靈核', kind: 'material', icon: 14, description: '驅動古代守衛的晶核。' },
  drake_scale: { id: 'drake_scale', name: '飛龍鱗片', kind: 'material', icon: 20, description: '閃著金屬光澤的龍鱗。' },
  drake_core: { id: 'drake_core', name: '飛龍焰核', kind: 'material', icon: 21, description: '封存著龍息餘溫的晶核。' },
};

export const warehouseBookOrScroll=item=>item.kind==='manual'||item.kind==='tome'||item.travel||
  item.id.startsWith('enchant_')&&item.id!=='enchant_dust'||item.id.includes('_scroll')||item.id.startsWith('rift_scroll');
export const isWarehouseMaterial=item=>item?.kind==='material'&&!warehouseBookOrScroll(item);
export const canBulkDepositMaterial=id=>id!=='expedition_pass'&&isWarehouseMaterial(lootItems[id]);

export const currencyId = 'tide_coin';
export const consumablePool = ['red_potion', 'blue_potion', 'antidote', 'herb_bundle', 'ward_scroll'];
export const isBossManuscript=id=>{
  const item=lootItems[id];
  return Boolean(item?.bossOnly||item?.tomeId||Object.hasOwn(manualItems,id));
};

// Each family resolves to one item ID; rarity is rolled separately.
export const familyMaterial = {
  wisp: 'wisp_shard',
  beast: 'beast_fur',
  crawler: 'crawler_shell',
  sentinel: 'sentinel_shard',
  drake: 'drake_scale',
};

export const materialRarityWeights = {
  normal:[8600,1350,50,0,0],elite:[5900,3500,570,30,0],
  small:[3000,4400,2230,350,20],grand:[1200,3400,4100,1150,150],world:[0,2000,4200,3200,600],
};

export function lootStackLimit(id){
  const item=lootItems[id];
  return ['material','manual','tome','tomePage','collection','universalPassiveBook'].includes(item?.kind)||item?.travel||id.endsWith('_scroll')?99:Infinity;
}
export function lootStackSlots(stack){
  return Math.max(1,Math.ceil(stack.quantity/lootStackLimit(stack.id)));
}
export const occupiedLootSlots=bag=>bag.reduce((used,stack)=>used+lootStackSlots(stack),0);
export function roomForLoot(bag,item,existing,limit){
  const slots=limit-occupiedLootSlots(bag);
  if(slots<0)return 0;
  const perSlot=lootStackLimit(item.id);
  if(perSlot===Infinity)return existing||slots>0?Infinity:0;
  return (slots+(existing?lootStackSlots(existing):0))*perSlot-(existing?.quantity??0);
}

export function lootDropCue(stack){
  if(lootItems[stack.id]?.kind==='collection')return 'collectionTrophy';
  if(stack.id==='enchant_blessed'||/^enchant_(weapon|armor)(?:_(blessed|cursed))?$/.test(stack.id))return 'lootScroll';
  if(lootItems[stack.id]?.kind==='manual')return 'lootBook';
  return rareDropStyle(stack)?.rarity??null;
}

export function rareDropStyle(stack){
  const item=lootItems[stack.id];
  if(item?.kind==='collection')return {rarity:item.rarity,color:'#d49a57',trophy:true};
  if(item?.kind==='tome'||item?.kind==='tomePage'||item?.bossOnly)
    return {rarity:item.rarity==='common'?'rare':item.rarity,color:'#e7d2ff'};
  if(item?.kind==='manual')return {rarity:'epic',color:item.color};
  if(/^enchant_(?:(?:weapon|armor)_)?blessed$/.test(stack.id))return {rarity:'legendary',color:'#ffe2a1'};
  if(Object.hasOwn(forgeCores,stack.id))return {rarity:stack.rarity,color:rarityInfo[stack.rarity].color};
  if(item?.kind==='equipment'&&['rare','epic','legendary','mythic'].includes(stack.rarity))
    return {rarity:stack.rarity,color:rarityInfo[stack.rarity].color};
  return null;
}
