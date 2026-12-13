import { legacyContentBlocks } from './map-world-regions.js';

export const expeditionHours=[2,4,8];
const hour=3_600_000;
const materials=['academy_rune','academy_heart','academy_obsidian','academy_core'];
const ores=['bronze_ore','moonlit_silver_ore','obsidian_fragment','primordial_mithril'];
export function cleanExpedition(raw){
  if(!raw||!expeditionHours.includes(raw.hours)||!legacyContentBlocks.some(block=>block.id===raw.block)||
    !/^(?:slot-[1-4]|ancient-\d{1,3})$/.test(raw.leader??'')||!Number.isSafeInteger(raw.startedAt)||raw.startedAt<0||
    raw.startedAt>Number.MAX_SAFE_INTEGER-raw.hours*hour||!Number.isFinite(raw.power)||raw.power<0)return null;
  const {startedAt}=raw;
  return {leader:raw.leader,name:typeof raw.name==='string'?raw.name.slice(0,50):raw.leader,block:raw.block,hours:raw.hours,
    startedAt,readyAt:startedAt+raw.hours*hour,power:Math.min(1_000_000,Math.floor(raw.power))};
}
export function expeditionReward(expedition){
  const order=legacyContentBlocks.findIndex(block=>block.id===expedition.block);
  const power=Math.max(1,Math.min(8,1+Math.floor(expedition.power/(3500+order*1600))));
  const scale=expedition.hours/2;
  return {gold:Math.floor((100+order*30+power*20)*scale),
    items:{[ores[order]]:scale*power,[materials[order]]:scale*Math.max(1,power-1),enchant_dust:scale*(3+power)}};
}
