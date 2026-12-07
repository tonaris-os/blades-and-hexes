const families={
  str:['str','力量','破岳','#e9a367'], con:['vit','體質','磐山','#d2ba7a'], dex:['agi','敏捷','迅羽','#9ad3ad'],
  int:['int','智力','秘星','#8cc6f0'], wis:['spi','精神','靜海','#b3b5ef'], cha:['dex','靈巧','巧手','#d597cb'],
};
const titles=['初卷','次卷','中卷','上卷','秘卷'];
const grades=['uncommon','rare','rare','epic','legendary'];
const marks=['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'];
export const manualItems=Object.fromEntries(Object.entries(families).flatMap(([legacyKey,[stat,label,title,color]])=>
  titles.map((suffix,i)=>{
    const amount=i+1,id='stat_manual_'+legacyKey+'_'+amount;
    return [id,Object.freeze({id,name:title+'心法・'+suffix,kind:'manual',icon:22,level:1,rarity:grades[i],
      // Keep legacy item IDs so learned ranks and inventory still resolve.
      stat,amount,color,mark:marks[i],label,description:'學習或升級後永久增加當前職業 '+amount+' 點'+label+'，最高 Lv.5。'})];
  })));
export const manualList=Object.values(manualItems);

export function cleanManuals(data) {
  return Object.fromEntries(Object.entries(data??{}).filter(([role,items])=>/^[a-z]+$/.test(role)&&Array.isArray(items))
    .map(([role,items])=>[role,[...new Set(items.filter(id=>Object.hasOwn(manualItems,id)))]]));
}

export function manualBonuses(ranks){
  const bonuses={};
  for(const [id,rank] of Object.entries(ranks)){
    if(!Object.hasOwn(manualItems,id))continue;
    const item=manualItems[id];
    bonuses[item.stat]=(bonuses[item.stat]??0)+item.amount*rank;
  }
  return bonuses;
}

export function paintManualBook(ctx,item,x,y,size) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/32,size/32);
  ctx.fillStyle='#28302c';
  ctx.fillRect(5,4,23,25);
  ctx.fillStyle='#e4d6ae';
  ctx.fillRect(8,24,19,4);
  ctx.fillStyle=item.color;
  ctx.fillRect(6,3,21,22);
  ctx.fillStyle='#3e3432';
  ctx.fillRect(5,4,4,22);
  ctx.fillRect(11,6,14,16);
  ctx.fillStyle=item.color;
  ctx.fillRect(12,7,12,14);
  ctx.fillStyle='#2c2424';
  ctx.font='bold 12px Georgia, serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(item.mark,18,14);
  ctx.strokeStyle='#fbe5b0';ctx.lineWidth=.8;
  ctx.strokeRect(11.5,6.5,13,15);
  ctx.restore();
}

