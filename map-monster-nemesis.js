import { MonsterTier } from './map-monster-tiers.js';
import { validHuntZone } from './map-wilderness-hunt.js';

const tiers=new Set([MonsterTier.ELITE,MonsterTier.MAP_BOSS]);
export function cleanNemesis(raw){
  if(!validHuntZone(raw?.region)||!tiers.has(raw.tier)||typeof raw.id!=='string'||!/^[\w-]{1,100}$/.test(raw.id))return null;
  return {region:raw.region,id:raw.id,tier:raw.tier};
}
export function nemesisCandidate(region,mob){
  if(mob.master||mob.localRival||mob.regionEvent||mob.escortBandit||mob.trainingDummy)return null;
  return cleanNemesis({region,id:mob.id,tier:mob.tier});
}
export const nemesisDust=tier=>tier===MonsterTier.MAP_BOSS?10:4;
