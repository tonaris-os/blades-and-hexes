import { retiredBookReplacement } from './map-retired-books.js';
import {currentSkillItem} from './map-skill-ids.js';
import { isBossManuscript,lootItems,rarityInfo } from './map-loot-catalog.js';
import { armorClasses,EquipmentGenerator,gearTemplate,legacyEquipment,normalizeEquipmentStack } from './map-equipment-system.js';
import { equipmentValue } from './map-equipment-rules.js';
import { bagWeight,equippedIds } from './map-economy.js';
import { heroRoles } from './map-hero-roles.js';
import { booksByTier } from './map-skill-mastery.js';

const rarities=Object.keys(rarityInfo);
const positive=value=>Number.isSafeInteger(value)&&value>0;
const balance=value=>value===0||positive(value);
const stacks=(id,quantity)=>({id,quantity,level:lootItems[id].level??1,rarity:lootItems[id].rarity??'common'});
export const tradeKey=item=>item.uid??item.id+'/'+item.rarity+'/'+item.level;
export const maxListingPrice=1_000_000_000;
export const listingFee=(total,rate=.05)=>Math.ceil(total/(rate===.025?40:20));
export const marketInterval=20_000;
export const tradeCategories={weapon:'武器',armor:'防具',accessory:'飾品',scroll:'卷軸',tome:'心法',skillbook:'技能書／秘笈',
  potion:'藥水',material:'材料',supply:'耗材',collection:'收藏信物'};
export const soulbound=item=>item?.id==='mythic_shard'||/^world_cache_(bronze|silver|gold)$/.test(item?.id??'')||item?.rarity==='mythic'&&Boolean(gearTemplate(item.id));
export function tradeCategory(stack){
  const item=lootItems[stack.id],gear=gearTemplate(stack.id);
  if(!item)return null;
  if(gear)return ['neck','ring1','ring2'].includes(gear.slot)?'accessory':gear.slot==='weapon'||gear.slot==='offhand'&&gear.role!=='knight'?'weapon':'armor';
  if(item.kind==='manual')return 'skillbook';
  if(item.kind==='collection')return 'collection';
  if(item.kind==='tome'||item.kind==='tomePage')return 'tome';
  if(stack.id.startsWith('enchant_')&&stack.id!=='enchant_dust'||item.travel||stack.id.endsWith('_scroll'))return 'scroll';
  if(item.kind==='material')return 'material';
  if(item.kind==='consumable')return ['heal','mana','ward','respec'].includes(item.effect)?'potion':'supply';
  return null;
}

export function tradeRestriction(item,equipped){
  if(!item||!tradeCategory(item))return 'invalid';
  if(soulbound(item))return 'soulbound';
  if(item.favoriteLocked)return 'locked';
  if(item.uid&&equipped?.has(item.uid))return 'equipped';
  return null;
}
export function directTradeRestriction(item,equipped){
  return tradeRestriction(item,equipped)??(isBossManuscript(item.id)?'auctionOnly':null);
}

function tradeItem(raw){
  raw=currentSkillItem(raw);
  if(!raw||!Object.hasOwn(lootItems,raw.id)||!rarities.includes(raw.rarity)||!positive(raw.quantity)||
    !Number.isInteger(raw.level)||raw.level<1||raw.level>60)return null;
  if(tradeRestriction(raw))return null;
  const template=gearTemplate(raw.id);
  if(template){
    if(raw.quantity!==1||!/^[a-z0-9-]{1,75}$/.test(raw.uid??'')||!Number.isInteger(raw.enchant)||raw.enchant<0||raw.enchant>20)return null;
    return normalizeEquipmentStack(raw);
  }
  const item=lootItems[raw.id];
  if((item.origin||['manual','collection'].includes(item.kind)||item.tomeId)&&(item.rarity!==raw.rarity||item.level!==raw.level))return null;
  return {id:raw.id,rarity:raw.rarity,level:raw.level,quantity:raw.quantity};
}

const validListing=(row,item)=>Boolean(item&&typeof row.id==='string'&&positive(row.total)&&row.total<=maxListingPrice&&
  typeof row.seller==='string'&&typeof row.name==='string'&&balance(row.at));

export function retiredAuctionBooks(raw){
  if(!Array.isArray(raw?.offers))return [];
  const recovered=new Set();
  return raw.offers.flatMap(row=>{
    const replacement=retiredBookReplacement(row?.item);
    if(!replacement||row.sim||!validListing(row,tradeItem(replacement))||recovered.has(row.id))return [];
    recovered.add(row.id);
    return [row.item];
  });
}
export function cleanTradeMarket(raw){
  const resolve=(rows,history=false)=>{
    if(!Array.isArray(rows))return [];
    const ids=new Set();
    return rows.flatMap(row=>{
      const item=tradeItem(history?(retiredBookReplacement(row?.item)??row?.item):row?.item);
      if(!validListing(row,item)||ids.has(row.id))return [];
      if(history&&typeof row.buyer!=='string')return [];
      ids.add(row.id);
      return [{id:row.id,item,total:row.total,seller:row.seller,name:row.name,at:row.at,sim:row.sim===true,
        ...(history?{buyer:row.buyer,buyerName:String(row.buyerName??''),claimed:row.claimed===true,paid:balance(row.paid)?row.paid:row.at}:{})}];
    });
  };
  const peer=raw?.peer;
  return {offers:resolve(raw?.offers),history:resolve(raw?.history,true),cycle:balance(raw?.cycle)?raw.cycle:-1,
    peer:peer&&balance(peer.wallet)&&Array.isArray(peer.bag)?{wallet:peer.wallet,bag:peer.bag.map(item=>tradeItem(retiredBookReplacement(item)??item)).filter(Boolean)}:
      {wallet:2400,bag:[stacks('enchant_armor',5),stacks('high_red_potion',8),stacks('high_blue_potion',8)]}};
}

const baseCosts={enchant_weapon:26,enchant_armor:25,enchant_blessed:100,enchant_protection:72,
  enchant_weapon_blessed:140,enchant_armor_blessed:135,enchant_weapon_cursed:65,enchant_armor_cursed:60,enchant_ancient_ward:160,
  red_potion:5,blue_potion:6,mid_red_potion:14,mid_blue_potion:15,high_red_potion:28,high_blue_potion:32};
const skillBookPrices={starter:320,basic:680,intermediate:1600,advanced:4600,signature:12000};
export function referencePrice(item){
  if(gearTemplate(item.id))return Math.max(1,Math.round(equipmentValue(item,rarities.indexOf(item.rarity))*
    (1.55+(item.enchant??0)*.11+Math.max(0,(item.enchant??0)-6)*.27)));
  const floor=lootItems[item.id]?.floor;
  if(floor)return 26+Math.ceil(floor/5);
  if(lootItems[item.id]?.kind==='tomePage')return 42;
  if(lootItems[item.id]?.kind==='collection')return lootItems[item.id].tradeValue;
  const category=tradeCategory(item);
  if(category==='skillbook')return skillBookPrices[lootItems[item.id].bookTier]??2800;
  return baseCosts[item.id]??Math.max(1,Math.round(({tome:56,scroll:14,material:5,potion:10,supply:12}[category]??6)*
    (1+rarities.indexOf(item.rarity)*.48)*Math.sqrt(item.level)));
}

function comparable(a,b){
  return a.id===b.id&&a.rarity===b.rarity&&Math.abs((a.enchant??0)-(b.enchant??0))<=1&&(!a.uid||a.tier===b.tier);
}
export function marketAverage(item,market){
  const comparableLots=[...market.offers,...market.history].filter(row=>comparable(item,row.item)&&
    row.total/row.item.quantity<=referencePrice(row.item)*1.6);
  return comparableLots.length?Math.max(1,Math.round(comparableLots.reduce((sum,row)=>sum+row.total/row.item.quantity,0)/comparableLots.length)):
    referencePrice(item);
}

export function matchesMarketFilter(stack,filters){
  const gear=gearTemplate(stack.id), role=filters.role;
  return (!filters.category||tradeCategory(stack)===filters.category)&&(!filters.rarity||filters.rarity===stack.rarity)&&
    (filters.enchant===''||filters.enchant==null||Boolean(gear)&&stack.enchant===Number(filters.enchant))&&
    (!role||(!gear?.role||gear.role===role)&&(!gear?.armorClass||gear.armorClass===armorClasses[role])&&
      (!lootItems[stack.id].role||lootItems[stack.id].role===role));
}

const identify=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const virtualName=(role,index)=>['望礁','暮潮','聽雨','霧棧','銀帆','迴沙','逐星','瀾影','夜樹','石雀','潮月'][index]+'・'+role.name;
const pick=(list,random)=>list[Math.min(list.length-1,Math.floor(random()*list.length))];
export const marketPeers=heroRoles.map((role,index)=>({role:role.id,name:virtualName(role,index)}));
const marketBooks=[...booksByTier.basic,...booksByTier.intermediate];
const demandPrice=offer=>offer.total/offer.item.quantity/referencePrice(offer.item)-
  (tradeCategory(offer.item)==='skillbook'?.15:0);

function receipt(market,offer,buyer,buyerName,now){
  market.history.unshift({...offer,buyer,buyerName,paid:now,claimed:offer.sim});
  const seen={};
  market.history=market.history.filter(row=>{
    if(!row.claimed)return true;
    if(row.sim&&row.buyer==='sim')return false;
    const key=row.sim?row.buyer:row.seller;
    seen[key]=(seen[key]??0)+1;
    return seen[key]<=60;
  });
}

export class SimulatedMarketEngine {
  constructor(random=Math.random){this.random=random;}
  refresh(market,now){
    const cycle=Math.floor(now/marketInterval);
    if(cycle<=market.cycle)return false;
    const prior=market.cycle;
    market.cycle=cycle;
    const offers=market.offers.filter(offer=>!offer.sim||now-offer.at<marketInterval*5);
    const due=offers.filter(offer=>!offer.sim&&now-offer.at>=marketInterval&&
      offer.total<=referencePrice(offer.item)*offer.item.quantity*1.25)
      .sort((a,b)=>demandPrice(a)-demandPrice(b));
    const bought=new Set(due.slice(0,Math.min(12,Math.max(1,cycle-prior))).map(offer=>offer.id));
    for(const offer of due)if(bought.has(offer.id)){
      const book=lootItems[offer.item.id];
      const peer=book.bookTier?marketPeers.find(peer=>peer.role===book.role):null;
      receipt(market,offer,'sim',(peer??pick(marketPeers,this.random)).name,now);
    }
    market.offers=offers.filter(offer=>!bought.has(offer.id));
    const needed=Math.max(3,14-market.offers.filter(offer=>offer.sim).length);
    const stock=['enchant_weapon','enchant_armor','high_red_potion','high_blue_potion'];
    for(let index=0;index<needed&&market.offers.length<120&&market.offers.filter(entry=>entry.sim).length<18;index++){
      const seller=marketPeers[(cycle+index)%marketPeers.length], level=[1,10,20,30,40,50][(cycle+index)%6];
      const missingSupply=stock.find(id=>!market.offers.some(row=>row.sim&&row.item.id===id));
      const books=market.offers.filter(row=>row.sim&&tradeCategory(row.item)==='skillbook');
      const bookStock=books.length<3&&(index===0||!missingSupply)?marketBooks[(cycle+index*11)%marketBooks.length]:null;
      let item;
      if(bookStock&&!books.some(row=>row.item.id===bookStock.id)){
        item=stacks(bookStock.id,1);
      }else if(missingSupply){
        item=stacks(missingSupply,1+(cycle+index)%5);
      }else{
        const missingCategory=['weapon','armor','accessory'].find(category=>
          !market.offers.some(row=>row.sim&&tradeCategory(row.item)===category));
        const gear=pick(legacyEquipment.filter(row=>
          (!row.role||row.role===seller.role)&&(!row.armorClass||row.armorClass===armorClasses[seller.role])&&
          (!missingCategory||tradeCategory(row)===missingCategory)),this.random);
        item=EquipmentGenerator.generate(gear.id,level,['uncommon','rare','epic','legendary'][(cycle+index)%4],{random:this.random,role:seller.role});
        item.enchant=(cycle+index)%9;
      }
      const total=Math.max(1,Math.round(referencePrice(item)*item.quantity*(.88+this.random()*.25)));
      market.offers.unshift({id:identify(),item,total,seller:'sim',name:seller.name,at:now,sim:true});
    }
    return true;
  }
}

function removeStack(inventory,stack,quantity){
  stack.quantity-=quantity;
  if(stack.quantity===0)inventory.splice(inventory.indexOf(stack),1);
}
function addStack(inventory,item){
  if(item.uid){
    if(inventory.some(stack=>stack.uid===item.uid||stack.uuid===item.uuid))return 'duplicate';
    inventory.push({...item});
  }else{
    const same=inventory.find(stack=>tradeKey(stack)===tradeKey(item));
    if(same&&!balance(same.quantity+item.quantity))return 'capacity';
    if(same)same.quantity+=item.quantity;
    else inventory.push({...item});
  }
  return null;
}
const result=(status,extra)=>({status,...extra});

export class PlayerTradeSystem {
  constructor(loot,{now=Date.now,random=Math.random}={}){
    this.loot=loot;this.now=now;this.simulator=new SimulatedMarketEngine(random);
  }

  tick(){
    const now=this.now();
    if(Math.floor(now/marketInterval)<=this.loot.tradeMarket.cycle)return result('idle');
    return this.loot.tradeTransaction(({market})=>result(this.simulator.refresh(market,now)?'success':'idle'));
  }

  list(key,quantity,total){
    if(!positive(quantity)||!positive(total)||total>maxListingPrice)return result('invalid');
    return this.loot.tradeTransaction(({draft,market,owner,name})=>{
      if(market.offers.length>=120||market.offers.filter(row=>row.seller===owner).length>=24)return result('full');
      const stack=draft.bag.find(item=>tradeKey(item)===key), problem=tradeRestriction(stack,equippedIds(draft.equipped));
      if(problem)return result(problem);
      if(quantity>stack.quantity)return result('quantity');
      if(stack.uid&&[...market.offers.map(row=>row.item),...market.peer.bag].some(item=>item.uuid===stack.uuid))return result('duplicate');
      const fee=listingFee(total,this.loot.guildEffects?.auction);
      if(draft.wallet<fee)return result('funds');
      const listing={id:identify(),item:{...stack,quantity},total,seller:owner,name,at:this.now(),sim:false};
      removeStack(draft.bag,stack,quantity);
      draft.wallet-=fee;
      market.offers.unshift(listing);
      return result('success',{listing,fee});
    });
  }

  buy(id){
    return this.loot.tradeTransaction(({draft,market,owner,name,receive})=>{
      const index=market.offers.findIndex(offer=>offer.id===id&&offer.seller!==owner);
      if(index<0)return result('stale');
      const offer=market.offers[index];
      if(draft.wallet<offer.total)return result('funds');
      const problem=receive(offer.item);
      if(problem)return result(problem);
      market.offers.splice(index,1);
      draft.wallet-=offer.total;
      receipt(market,offer,owner,name,this.now());
      return result('success',{offer});
    });
  }

  cancel(id){
    return this.loot.tradeTransaction(({market,owner,receive})=>{
      const index=market.offers.findIndex(offer=>offer.id===id&&offer.seller===owner);
      if(index<0)return result('stale');
      const problem=receive(market.offers[index].item);
      if(problem)return result(problem);
      return result('success',{offer:market.offers.splice(index,1)[0]});
    });
  }

  claim(){
    return this.loot.tradeTransaction(({draft,market,owner})=>{
      const pending=market.history.filter(entry=>entry.seller===owner&&!entry.claimed);
      const amount=pending.reduce((sum,row)=>sum+row.total,0);
      if(!amount)return result('empty');
      if(!balance(draft.wallet+amount))return result('capacity');
      for(const row of pending)row.claimed=true;
      draft.wallet+=amount;
      return result('success',{amount});
    });
  }

  direct(){
    const inventories=()=>{
      const {peer}=this.loot.tradeMarket;
      return [{bag:this.loot.bag,wallet:this.loot.wallet,equipped:new Set(this.loot.bag.filter(item=>item.uid&&this.loot.gearOwner(item.uid)).map(item=>item.uid))},peer];
    };
    return new DirectTradeSession({inventories,commit:(offers)=>this.loot.tradeTransaction(({draft,market,receive,capacity})=>{
      const sides=[draft,market.peer];
      const sent=[];
      for(let i=0;i<2;i++){
        const side=sides[i],offer=offers[i];
        const checked=validateOffer(offer,{...side,equipped:i===0?equippedIds(draft.equipped):undefined});
        if(checked.status!=='success')return checked;
        sent[i]=offer.items.map(row=>{
          const stack=side.bag.find(item=>tradeKey(item)===row.key);
          const outgoing={...stack,quantity:row.quantity};
          removeStack(side.bag,stack,row.quantity);
          return outgoing;
        });
        side.wallet-=offer.gold;
      }
      for(let i=0;i<2;i++){
        const side=sides[i],other=1-i;
        if(!balance(side.wallet+offers[other].gold))return result('capacity');
        side.wallet+=offers[other].gold;
        for(const item of sent[other]){
          const error=i===0?receive(item):addStack(side.bag,item);
          if(error)return result(error);
        }
      }
      if(bagWeight(draft.bag)>capacity()+1e-9&&sent[1].length)return result('weight');
      return result('success');
    })});
  }
}

export function receiveTradeItem(draft,item,capacity,otherItems=[]){
  if(bagWeight(draft.bag)+bagWeight([item])>capacity()+1e-9)return 'weight';
  if(item.uid&&otherItems.some(stack=>stack.uid===item.uid||stack.uuid===item.uuid))return 'duplicate';
  return addStack(draft.bag,item);
}

function signature(item){
  const {quantity,...details}=item;
  return JSON.stringify(details);
}
function validateOffer(offer,inventory){
  if(offer.gold>inventory.wallet)return result('funds');
  for(const row of offer.items){
    const stack=inventory.bag.find(entry=>tradeKey(entry)===row.key);
    if(!stack||stack.quantity<row.quantity||signature(stack)!==row.signature)return result('stale');
    const problem=directTradeRestriction(stack,inventory.equipped);
    if(problem)return result(problem);
  }
  return result('success');
}

export class DirectTradeSession {
  #tradeId; #revision=0; #offers; #phase='idle'; #inventories; #commit;
  constructor({inventories,commit}){
    this.#inventories=inventories;
    this.#commit=commit;
  }
  get view(){return {tradeId:this.#tradeId,revision:this.#revision,phase:this.#phase,offers:structuredClone(this.#offers??[])};}
  onTradeRequest({tradeId=identify()}={}){
    if(this.#phase==='open'||this.#phase==='locked'||tradeId===this.#tradeId)return result('stale');
    if(typeof tradeId!=='string'||!tradeId)return result('invalid');
    this.#tradeId=tradeId;this.#phase='open';this.#revision=0;
    this.#offers=Array.from({length:2},()=>({items:[],gold:0,locked:false,confirmed:false}));
    return result('success');
  }
  #accept(packet){return packet?.tradeId===this.#tradeId&&packet.revision===this.#revision&&[0,1].includes(packet.side);}
  onTradeItemUpdate(packet){
    if(!this.#accept(packet)||this.#phase!=='open')return result('stale');
    const {side,items,gold}=packet;
    if(!Array.isArray(items)||items.length>8||!balance(gold))return result('invalid');
    const inventory=this.#inventories()[side], keys=new Set(), snapshot=[];
    for(const row of items){
      if(!positive(row?.quantity)||keys.has(row.key))return result('invalid');
      const item=inventory.bag.find(stack=>tradeKey(stack)===row.key), problem=directTradeRestriction(item,inventory.equipped);
      if(problem)return result(problem);
      if(row.quantity>item.quantity)return result('quantity');
      keys.add(row.key);
      snapshot.push({key:row.key,quantity:row.quantity,signature:signature(item),item:{...item,quantity:row.quantity}});
    }
    if(gold>inventory.wallet)return result('funds');
    this.#offers[side]={items:snapshot,gold,locked:false,confirmed:false};this.#revision++;
    return result('success');
  }
  onTradeLock(packet){
    if(!this.#accept(packet)||!['open','locked'].includes(this.#phase))return result('stale');
    const offer=this.#offers[packet.side];
    if(offer.locked||!this.#offers.some(entry=>entry.items.length||entry.gold))return result('invalid');
    const checked=validateOffer(offer,this.#inventories()[packet.side]);
    if(checked.status!=='success')return checked;
    offer.locked=true;this.#phase='locked';this.#revision++;
    return result('success');
  }
  onTradeConfirm(packet){
    if(!this.#accept(packet)||this.#phase!=='locked'||!this.#offers.every(entry=>entry.locked))return result('stale');
    const offer=this.#offers[packet.side];
    if(offer.confirmed)return result('stale');
    if(this.#offers[1-packet.side].confirmed){
      const settlement=this.#commit(structuredClone(this.#offers));
      if(settlement.status!=='success')return settlement;
      this.#phase='complete';
    }
    offer.confirmed=true;this.#revision++;
    return result(this.#phase==='complete'?'success':'waiting');
  }
  cancel(){
    if(this.#phase!=='complete')this.#phase='cancelled';
  }
}

