import {guildExchange,guildRanks,guildRankAtLeast} from './map-adventurer-guild.js';
import {lootItems} from './map-loot-catalog.js';

const number=new Intl.NumberFormat('zh-TW');
const text=(tag,copy)=>{const node=document.createElement(tag);node.textContent=copy;return node;};
const perks={bag:'背包免費擴容 5 格',pass:'高危飛船免通行證',chests:'世界首領寶箱 +1 份'};
function benefits(rank){
  const labels={stats:'六維',board:'委託獎勵',drop:'掉寶率',xp:'擊殺經驗',shards:'神話碎片掉率',critical:'暴擊傷害',damage:'最終傷害',poise:'削韌效率'};
  return [...Object.entries(labels).flatMap(([id,name])=>rank[id]?[name+' +'+Math.round(rank[id]*100)+'%']:[]),
    ...Object.entries(perks).flatMap(([id,label])=>rank[id]?[label]:[]),...(rank.auction?['拍賣費 '+rank.auction*100+'%']:[])].join(' · ');
}

export function mountAdventurerGuild({loot,available,beforeOpen,onChanged,navigate,unavailable}){
  const dialog=document.getElementById('adventurer-guild'),tabs=dialog.querySelector('nav');
  const pane=document.getElementById('guild-content'),status=document.getElementById('guild-status');
  let page='license';
  function button(label,action,disabled=false){
    const control=text('button',label);control.type='button';control.disabled=disabled;
    control.addEventListener('click',action);return control;
  }
  function apply(action,success){
    const result=action();
    status.textContent=result.status==='success'?success(result):
      ({guild:'請到公會據點辦理。',expired:'委託已換榜。',funds:'可兌換功勳不足。',locked:'條件尚未達成。',storage:'存檔未完成。'})[result.status]??'目前無法辦理。';
    if(result.status==='success')onChanged(result);
    render();
  }
  function render(){
    if(!dialog.open)return;
    const {guild,promotion,orders}=loot.guildView();
    const badge=document.getElementById('guild-rank-label');
    const rank=guildRanks.find(row=>row.id===guild.rank);
    badge.textContent='['+guild.rank+'] '+rank.name;badge.dataset.guildRank=guild.rank;
    document.getElementById('guild-points-label').textContent='累積功勳 '+number.format(guild.points)+' · 可兌換 '+number.format(guild.points-guild.spent);
    for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.guildPage===page));
    pane.replaceChildren();
    if(page==='license'){
      const list=document.createElement('ol');list.className='guild-rank-list';
      for(const row of guildRanks){
        const visible=!row.hidden||guild.unlockedHidden.includes(row.id);
        const item=document.createElement('li');
        const title=text('strong',visible?'['+row.id+'] '+row.name:'？？？');
        if(visible)title.dataset.guildRank=row.id;
        else item.dataset.sealed='true';
        item.append(title,text('small',visible?(benefits(row)||'領取見習執照'):'隱藏執照'));
        list.append(item);
      }
      pane.append(list);
      if(promotion&&!promotion.next.hidden){
        pane.append(text('h3','晉升 '+promotion.next.id+' · '+promotion.next.name));
        const requirements=document.createElement('ul');
        for(const need of promotion.needs)requirements.append(text('li',(need.met?'✓ ':'○ ')+need.label));
        pane.append(requirements,button('申請晉升',()=>apply(()=>loot.promoteGuild(),result=>'已取得 ['+result.rank+'] 冒險者執照。'),!promotion.ready));
      }else if(promotion)pane.append(text('p','隱藏執照達標時自動解鎖。'));
      return;
    }
    if(page==='board'){
      pane.append(text('p','每日台北時間 08:00 更新。接取後保留該委託的難度。'));
      for(const order of orders){
        const row=document.createElement('article');row.dataset.guildOrder=order.id;
        const target='地圖 '+String(order.number).padStart(3,'0')+(order.item?' · 繳交 '+lootItems[order.item].name:' · 討伐指定怪物');
        row.append(text('h3','['+order.rank+'] '+order.title),text('p',target+' · '+order.done+' / '+order.count),
          text('p','功勳 +'+order.points+' · 潮紋幣 '+number.format(order.reward.gold)+' · '+Object.entries(order.reward.items).map(([id,count])=>lootItems[id].name+' ×'+count).join('、')));
        if(order.claimed)row.append(text('p','已領獎'));
        else if(!order.accepted)row.append(button('接取委託',()=>apply(()=>loot.guildOrder('accept',order.id,guild.board.day),()=> '已接取委託。')));
        else if(order.ready)row.append(button('領取獎勵',()=>apply(()=>loot.guildOrder('claim',order.id,guild.board.day),result=>'已領獎 · 功勳 +'+result.points)));
        else row.append(button('追蹤並前往',()=>{dialog.close();navigate(order,guild.board.day);}));
        pane.append(row);
      }
      return;
    }
    for(const offer of guildExchange){
      const row=document.createElement('article');
      row.append(text('strong',offer.name),text('p',offer.rank+' 級 · '+number.format(offer.cost)+' 功勳'),
        button('兌換',()=>apply(()=>loot.redeemGuild(offer.id),()=> '已兌換 '+offer.name+'。'),
          !guildRankAtLeast(guild.rank,offer.rank)||guild.points-guild.spent<offer.cost));
      pane.append(row);
    }
  }
  for(const tab of tabs.children)tab.addEventListener('click',()=>{page=tab.dataset.guildPage;status.textContent='';render();});
  return {open(tab='license'){
    if(!available()){unavailable();return false;}
    beforeOpen();page=tab;status.textContent='';if(!dialog.open)dialog.showModal();render();return true;
  },render};
}
