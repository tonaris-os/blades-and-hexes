import { activeVillageSiege } from './map-village-network.js';

export const estateOffers=[
  {id:'caravan-1',price:5800},{id:'caravan-2',price:8700},{id:'caravan-3',price:13000},
];
export const validEstatePrice=price=>Number.isSafeInteger(price)&&price>=1&&price<=1_000_000_000;
export const estateTax=price=>Math.ceil(price*.05);
export const villageRebuildCooldownMs=5*24*60*60*1000;
const busy=(network,actor)=>activeVillageSiege(network,actor.id)||actor.village?.campaign||actor.village?.raid;
export function estimateEstate(village){
  if(!village)return 0;
  return Math.round(1100+village.age*1700+village.buildings.reduce((sum,b)=>sum+(b.level??1)*180,0)+
    village.units.filter(u=>u.kind!=='villager').length*90+
    Object.values(village.resources).reduce((sum,n)=>sum+n,0)*.65);
}
export function changeEstate(network,actors,self,action,now){
  const me=actors.get(self),listing=network.estateListings[self];
  if(!me)return {status:'invalid'};
  if(!['estate-list','estate-cancel','estate-buy','estate-auto'].includes(action.kind))return {status:'invalid'};
  if(action.kind==='estate-list'){
    if(!me.village||!validEstatePrice(action.price))return {status:'invalid'};
    network.estateListings[self]={price:action.price,at:now};return {status:'success'};
  }
  if(action.kind==='estate-cancel'){
    if(!listing)return {status:'invalid'};
    delete network.estateListings[self];return {status:'success'};
  }
  let buyer=me,seller=actors.get(action.to),price=network.estateListings[action.to]?.price;
  if(action.kind==='estate-auto'){
    if(!listing||now-listing.at<90_000||listing.price>estimateEstate(me.village)*1.08)return {status:'none'};
    seller=me;price=listing.price;
    buyer=[...actors.values()].find(actor=>actor.peer&&!actor.village&&actor.estateFunds>=price&&
      (actor.villageRebuildCooldownUntil??0)<=now);
  }
  if(!buyer||!seller||buyer===seller||buyer.village||!seller.village||!validEstatePrice(price))return {status:'owned'};
  if(buyer.villageRebuildCooldownUntil>now)return {status:'cooldown'};
  if(busy(network,seller)||busy(network,buyer))return {status:'locked'};
  if(network.listings.some(row=>row.seller===seller.id))return {status:'escrow'};
  const wallet=buyer.peer?'estateFunds':'wallet';
  if((buyer[wallet]??0)<price)return {status:'funds'};
  const received=price-estateTax(price);
  if(!Number.isSafeInteger(seller.wallet+received))return {status:'capacity'};
  buyer[wallet]-=price;seller.wallet+=received;
  buyer.village=seller.village;seller.village=null;
  seller.villageRebuildCooldownUntil=now+villageRebuildCooldownMs;
  delete network.estateListings[seller.id];
  const receipt={seller:seller.id,buyer:buyer.id,price,tax:price-received,at:now};
  (network.estateSales??=[]).push(receipt);
  network.estateSales=network.estateSales.slice(-20);
  return {status:'success',changed:new Set([seller.id,buyer.id]),receipt};
}
