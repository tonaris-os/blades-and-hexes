import { legacyContentBlocks } from './map-world-regions.js';
import { expeditionHours } from './map-expedition.js';

export function mountExpeditionPane(node,{session,loot,refresh}){
  const model=session.expeditionView();
  const status=document.createElement('p');status.setAttribute('role','status');
  const item=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
  const button=(text,action)=>{
    const el=item('button',text);el.type='button';el.addEventListener('click',()=>{
      try{
        const result=action();
        if(result?.status==='success')refresh();
        else status.textContent=({locked:'目前無法派遣。',capacity:'背包空間不足。',weight:'背包負重不足。',notReady:'遠征尚未完成。',storage:'存檔失敗，請再試一次。'})[result?.status]??'目前無法完成操作。';
      }catch(error){status.textContent=error.message;}
    });
    return el;
  };
  node.append(item('h3','航路遠征隊'));
  if(model.run){
    const run=model.run,remaining=Math.max(0,Math.ceil((run.readyAt-loot.now())/1000));
    const timer=item('time',''),estimate=()=>{
      const left=Math.max(0,Math.ceil((run.readyAt-loot.now())/1000));
      timer.textContent=left?Math.floor(left/3600)+' 時 '+Math.floor(left%3600/60)+' 分 '+left%60+' 秒':'遠征完成';
      return left;
    };
    node.append(item('p',run.name+' · '+legacyContentBlocks.find(block=>block.id===run.block).name+' · '+run.hours+' 小時遠征'),timer);
    const claim=button('將遠征獎勵收入背包',()=>loot.claimExpedition());claim.disabled=remaining>0;
    node.append(claim,status);
    if(remaining){
      const handle=setInterval(()=>{
        if(!timer.isConnected){clearInterval(handle);return;}
        claim.disabled=estimate()>0;
        if(!claim.disabled)clearInterval(handle);
      },1000);
    }
    estimate();
    return;
  }
  if(!model.leaders.length||!model.blocks.length){node.append(item('p','需要一名閒置角色或古代英靈，以及已解鎖的文明板塊。'));return;}
  const select=(name,options)=>{
    const label=item('label',name+' ');
    const el=document.createElement('select');el.setAttribute('aria-label',name);
    for(const [value,text] of options)el.add(new Option(text,value));
    label.append(el);node.append(label);return el;
  };
  const leader=select('遠征隊長',model.leaders.map(row=>[row.id,row.name+' · 戰力 '+row.power]));
  const target=select('遠征目的地',model.blocks.map(block=>[block.id,block.name]));
  const hours=select('遠征時間',expeditionHours.map(value=>[value,value+' 小時']));
  node.append(button('派遣遠征隊',()=>session.startExpedition(leader.value,target.value,Number(hours.value))),status);
}
