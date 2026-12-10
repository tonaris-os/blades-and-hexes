import assert from 'node:assert/strict';
import { createLootStore,rollLoot,LootTableRegistry,lootQuantities } from './map-loot.js';
import { rollClassBook,rollEquipmentDrops } from './map-loot-table-registry.js';
import { lootItems } from './map-loot-catalog.js';
import { enchantQuote,enchantGlow } from './map-equipment-rules.js';
import { createCombat } from './map-combat.js';
import { getHeroRole } from './map-hero-roles.js';
import { getRegion } from './map-world.js';
import { createLayout } from './map-layout.js';

const stack=(id,quantity)=>({id,quantity,level:1,rarity:'common'});
const gear=(uid,enchant=0,rarity='common',id='gear_weapon_knight')=>({uid,id,enchant,rarity,level:12,quantity:1});
const last=()=>.99999, first=()=>0;
const data=new Map();let storageFailure=false;
const adapter={
  getItem:key=>data.get(key)??null,
  setItem(key,value){if(storageFailure)throw Error('simulated full storage');data.set(key,value);},
};
function make(key,bag,random=first,extra={}){
  return createLootStore(adapter,{storageKey:key,initialBag:bag,initialWallet:100000,gearLevelAt:()=>60,random,...extra});
}
function check(store,id,needed){assert.equal(store.countItem(id),needed,id);}
const base='enchant_weapon', bless='enchant_weapon_blessed', protect='enchant_protection';
assert.equal(enchantQuote(gear('a',5)).chance,1);
assert.equal(enchantQuote(gear('a',6)).failure,'shatter');
assert.equal(enchantQuote(gear('a',12)).failure,'shatter');
assert.equal(enchantQuote({...gear('a',3),tier:5}).safe,4);
assert.equal(enchantQuote({...gear('a',0),tier:6}).safe,0);
assert.equal(enchantQuote({...gear('a',0,'common','gear_tide_ring'),tier:5}).safe,0);
assert.equal(enchantQuote({...gear('a',0,'common','gear_warden_armor'),tier:5}).safe,4);
assert.equal(enchantQuote(gear('a',6),'cursed').scrollId,'enchant_weapon_cursed');
assert.equal(enchantQuote(gear('a',20)),null);
assert.deepEqual([6,7,10,15].map(n=>enchantGlow(n)?.tier??0),[0,1,2,3]);

{
  const cursed=make('cursed',[gear('curse',6),stack('enchant_weapon_cursed',1)]);
  assert.deepEqual(cursed.enchant('curse','cursed',false,6),{status:'downgraded',level:5});
  check(cursed,'enchant_weapon_cursed',0);
  const legacy=make('legacy-bless',[gear('old',1),stack('enchant_blessed',1)]);
  assert.equal(legacy.enchant('old','legacyBlessed',false,1).status,'success');
  check(legacy,'enchant_blessed',0);
  const safe=make('safe',[gear('aa',5),stack(bless,2)]);
  const success=safe.enchant('aa','blessed',false,5);
  assert.deepEqual(success,{status:'success',level:8});
  assert.equal(safe.enchant('aa','blessed',false,5).status,'stale');
  check(safe,bless,1);
  const lost=make('lost',[gear('aa',6),gear('bb',12),stack(base,3),stack(protect,1)],last);
  assert.equal(lost.equip('knight','aa').status,'success');
  assert.equal(lost.enchant('aa','standard',true,6).status,'protected');
  check(lost,protect,0);
  assert.equal(lost.gear('knight').weapon.enchant,6);
  assert.equal(lost.enchant('bb','standard',false,12).status,'shattered');
  assert.equal(lost.enchant('aa','standard',false,6).status,'shattered');
  check(lost,'enchant_dust',8);
  check(lost,base,0);
  assert.equal(lost.gear('knight').weapon,undefined);
  assert.equal(lost.bag.some(item=>item.uid==='aa'),false);
}

{
  const stored=make('stored',[gear('a',15,'legendary'),gear('b',9),gear('c'),gear('junk'),
    gear('rare',0,'rare','gear_warden_armor'),stack('mythic_shard',100),stack('beast_fang',14)]);
  assert.equal(stored.equip('mage','a').status,'class');
  assert.equal(stored.equip('knight','a').status,'success');
  const cap=stored.combatGear('knight');
  assert.equal(cap.glow.tier,3);
  assert.equal(stored.awaken('a',15).status,'forge');
  assert.equal(stored.gear('knight').weapon.rarity,'legendary');
  assert.equal(stored.gear('knight').weapon.enchant,15);
  check(stored,'mythic_shard',100);
  assert.equal(stored.inherit('b','rare',9).status,'slot');
  assert.equal(stored.inherit('b','c',9).level,8);
  assert.equal(stored.bag.find(item=>item.uid==='b').enchant,0);
  assert.equal(stored.transferWarehouse('deposit','a',1).status,'equipped');
  assert.equal(stored.transferWarehouse('deposit','c',1).status,'success');
  assert.equal(stored.transferWarehouse('withdraw','c',1).status,'success');
  assert.equal(stored.bag.find(item=>item.uid==='c').enchant,8);
  assert.equal(stored.bulkGear('sell').count,2);
  assert.equal(stored.bulkGear('dismantle','rare').count,1);
  for(let i=0;i<2;i++) {
    assert.equal(stored.exchange('herb_bundle').quantity,3);
  }
  check(stored,'herb_bundle',6);
  const reloaded=make('stored',[]);
  assert.equal(reloaded.gear('knight').weapon.uid,'a');
  assert.equal(reloaded.bag.find(item=>item.uid==='c').enchant,8);
  const before=reloaded.wallet;
  storageFailure=true;
  assert.equal(reloaded.inherit('a','c',15).status,'storage');
  storageFailure=false;
  assert.equal(reloaded.wallet,before);
  assert.equal(reloaded.gear('knight').weapon.enchant,15);
  assert.equal(reloaded.bag.find(item=>item.uid==='c').enchant,8);
}

{
  for(const rank of ['normal','elite','small','grand','world']){
    const table=LootTableRegistry.chance(rank,40);
    assert.equal(table.quality.reduce((a,b)=>a+b),10000);
    if(['normal','elite','small'].includes(rank))assert.equal(table.quality.at(-1),0);
  }
  assert.deepEqual(lootQuantities('normal',10).coins,[12,25]);
  assert.deepEqual(lootQuantities('elite',10).coins,[60,200]);
  assert.equal(LootTableRegistry.chance('normal',10).coin,.65);
  assert.deepEqual(['normal','elite','small','grand','world'].map(tier=>LootTableRegistry.chance(tier,1).gear),[.012,.08,.28,.55,.85]);
  assert.deepEqual(['normal','elite','small','grand','world'].map(tier=>LootTableRegistry.chance(tier,60).gear),[.02,.12,.35,.55,.85]);
  assert.ok(!rollLoot({rank:'normal',level:10},()=>.65).some(item=>item.id==='tide_coin'));
  const tiers=['normal','elite','small','grand','world'];
  const classes=new Set();
  for(const [index,tier] of tiers.entries()){
    const table=LootTableRegistry.chance(tier,1);
    assert.equal(rollClassBook(tier,1,()=>table.books),null);
    for(let sample=0;sample<100;sample++){
      const book=rollClassBook(tier,1,(()=>{const rolls=[0,sample/100];return ()=>rolls.shift();})());
      const item=lootItems[book.id];
      assert.ok([['basic','starter'],['intermediate'],['advanced'],['signature'],['signature']][index].includes(item.bookTier));
      classes.add(item.role);
    }
    const missing=rollEquipmentDrops(tier,1,'knight',1,()=>table.gear);
    assert.ok(!missing.some(item=>item.id.startsWith('gear_')));
    const available=rollEquipmentDrops(tier,1,'knight',1,()=>0);
    assert.ok(available.some(item=>item.id.startsWith('gear_')));
    if(index<=1)assert.ok(!available.some(item=>item.id==='mythic_shard'));
  }
  assert.equal(classes.size,11);
  assert.ok(LootTableRegistry.chance('small',60).gear>LootTableRegistry.chance('small',1).gear);
  const boss={hp:0,level:55,rank:'boss',bossTier:'world',family:'drake',type:{worldOrder:2}};
  const prizes=rollLoot(boss,first,'zone-01-field-5','knight');
  for(const id of ['tide_coin','gear_weapon_knight','enchant_weapon_blessed','enchant_dust','mythic_shard'])
    assert.ok(prizes.some(item=>item.id===id),id);
  let time=1000, sounded;
  const field='zone-01-field-5', origin={x:10,y:12};
  const store=make('ground',[],()=>.5,{now:()=>time,onRareDrop:event=>{sounded=event;}});
  const passable=(from,point)=>point.x>=10&&point.y>=12;
  assert.ok(store.drop(boss,field,origin,'knight',0,30,passable));
  assert.equal(store.drop(boss,field,origin,'knight',0,30,passable),null);
  const drops=store.ground(field);
  assert.equal(drops.every(drop=>passable(null,drop)),true);
  assert.ok(new Set(drops.map(drop=>drop.x+','+drop.y)).size>2);
  assert.ok(drops.some(drop=>drop.items.some(item=>item.uid)));
  assert.ok(sounded?.items.some(item=>item.rarity==='legendary'),'world quality drop emits rarity feedback');
  time+=1250;
  store.setFilters({coins:true,materials:false,supplies:false,gear:false,minRarity:'rare'});
  const collected=store.collect(field,origin).items;
  assert.equal(collected.length,9);
  assert.ok(collected.every(item=>item.id==='tide_coin'));
  assert.equal(collected.reduce((sum,item)=>sum+item.quantity,0),Math.round(55*1.85*325));
  assert.equal(store.collect(field,origin).items.length,0);
  store.setFilters({gear:true,materials:true,supplies:true});
  assert.ok(store.collect(field,origin).items.some(item=>item.uid));
  assert.equal(store.ground(field).length,0);
  assert.equal(make('ground',[],first,{now:()=>time}).filters.materials,true);
}

{
  const region=getRegion('core-bamboo'), layout=createLayout(region);
  const pos={x:25,y:40}, role=getHeroRole('mage');
  const rounds=(key,max,initial)=> {
    const store=make(key,[stack('red_potion',initial)],first,{capacityAt:()=>max});
    const game=createCombat(region,layout,0,null,store,role,undefined,null,{random:()=>.4});
    game.update(0,pos);
    for(const mob of game.units)mob.nextAction=Infinity;
    return {store,game};
  };
  const heavy=rounds('heavy',100,50), free=rounds('free',100,49), overloaded=rounds('over',100,83);
  assert.equal(free.store.load.state,'normal');
  assert.equal(heavy.store.load.state,'heavy');
  assert.equal(overloaded.store.load.state,'overloaded');
  for(const {game} of [heavy,free]){
    game.player.hp=20;
    const cast=game.castSkill(4,pos,100);
    assert.ok(cast.spec);
    for(let t=150;t<=1500;t+=50)game.update(t,pos);
  }
  assert.ok(free.game.skills.mp>heavy.game.skills.mp);
  for(const {game} of [heavy,free])for(let t=5500;t<=13000;t+=100)game.update(t,pos);
  assert.ok(free.game.player.hp>heavy.game.player.hp);
  assert.match(overloaded.game.castSkill(0,pos,100).error,/超重/);
  assert.equal(overloaded.game.attack(pos,100),null);
  assert.match(overloaded.game.status,/超重/);
  assert.equal(overloaded.game.heroStrike,null);
}

{
  const capped=make('resupply-coin-overflow',[gear('resupply-keep')],first,{initialWallet:Number.MAX_SAFE_INTEGER});
  assert.equal(capped.setFilters({salvage:'common'}).status,'success');
  assert.equal(capped.resupplyHunt({hp:0,mp:0},[]).status,'walletFull');
  assert.equal(capped.bag.find(item=>item.uid==='resupply-keep')?.quantity,1);
  assert.equal(capped.wallet,Number.MAX_SAFE_INTEGER);
  check(capped,'enchant_dust',0);
}
console.log('Loot tiers, walkable ground scatter, filters, all enchant outcomes, gear persistence, exchange, and load penalties passed.');


if(process.argv.includes('--mobile')){
  const {createRequire}=await import('node:module');
  const {resolve}=await import('node:path');
  const {pathToFileURL}=await import('node:url');
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(seed=>{
      const key='xuanchao-hero-trial-v1';
      if(!localStorage.getItem(key)){
        const ground=seed.ground.map(drop=>({...drop,fellAt:Date.now()-600}));
        localStorage.setItem(key,JSON.stringify({...seed,ground}));
      }
      window.seenLootBeams=[];
      const gradient=CanvasRenderingContext2D.prototype.createLinearGradient;
      CanvasRenderingContext2D.prototype.createLinearGradient=function(x0,y0,x1,y1){
        const height=y0-y1;
        if(this.canvas.id==='scene'&&this.globalCompositeOperation==='lighter'&&[60,77,103].includes(height)&&
          !window.seenLootBeams.includes(height))window.seenLootBeams.push(height);
        return gradient.call(this,x0,y0,x1,y1);
      };
    },{wallet:35000,automatic:false,ground:['epic','legendary','mythic'].map((rarity,index)=>({
      id:'proof-drop-'+index,region:'zone-01-field-5',x:259+index%2,y:257+Math.floor(index/2),
      from:{x:259,y:257},items:[gear('proof-gear-'+index,0,rarity,'gear_reef_pendant')],
    })),bag:[gear('knight-a',5),gear('white-spare'),gear('armor-spare',0,'rare','gear_warden_armor'),
      stack(base,3),stack('beast_fur',20),stack('enchant_dust',14)]});
    const url=pathToFileURL(resolve('玄潮群島-十一職成長試玩.html')).href;
    await page.goto(url,{timeout:80000});
    await page.locator('[data-role=knight]').click({timeout:45000});
    await page.locator('#hero-roster-enter').click();
    await page.waitForFunction(()=>window.seenLootBeams.length===3);
    await page.locator('#loot-pickup').click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('xuanchao-hero-trial-v1')).ground.length===0);

    await page.locator('#loot-open').click();
    await page.locator('[data-item="knight-a"]').click();
    await page.locator('[data-action="equip"]').click();
    assert.match(await page.locator('#loot-equipped').textContent(),/武器 · \+5/);
    await page.locator('.loot-filter-settings summary').click();
    await page.locator('[data-filter="gear"]').uncheck();
    await page.locator('[data-filter="minRarity"]').selectOption('epic');
    await page.locator('#loot-dialog form button').first().click();

    await page.getByRole('button',{name:'世界地圖',exact:true}).click();
    await page.locator('[data-region]').filter({hasText:'城鎮'}).first().click();
    await page.locator('#combat-panel').waitFor({state:'hidden'});
    const dialog=page.locator('#npc-dialog');
    const pane=page.locator('#npc-economy');
    async function npc(id){
      if(await dialog.isVisible())await page.locator('#npc-close').click();
      await page.locator('.hud-navigation summary').click();
      await page.locator('#exit-select').selectOption('npc-'+id);
      await page.locator('#route-exit').click();
      await dialog.waitFor({timeout:20000});
    }

    await npc('merchant');
    assert.ok(await page.locator('#npc-shop-shelf').getByText('道士符紙',{exact:true}).count());
    await pane.locator('summary').click();
    await pane.getByRole('button',{name:'一鍵賣出垃圾'}).click();
    assert.match(await pane.getByRole('status').innerText(),/已處理 1 件/);

    await npc('smith');
    await pane.getByLabel('裝備',{exact:true}).selectOption('knight-a');
    assert.match(await pane.locator('.forge-quote').textContent(),/100%/);
    await pane.getByRole('button',{name:'敲擊強化'}).click();
    assert.match(await pane.getByRole('status').innerText(),/升至 \+6/);
    await pane.locator('canvas').waitFor({state:'visible'});
    assert.match(await pane.locator('.forge-quote').textContent(),/失敗會碎裂/);
    await pane.getByRole('button',{name:'批次分解'}).click();
    await pane.getByRole('button',{name:'一鍵分解',exact:true}).click();
    assert.match(await pane.getByRole('status').innerText(),/強化粉末/);

    await npc('healer');
    await pane.locator('summary').click();
    await pane.getByRole('button',{name:'兌換',exact:true}).first().click();
    assert.match(await pane.getByRole('status').innerText(),/武器強化卷軸/);

    const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-hero-trial-v1')));
    assert.equal(save.bag.find(item=>item.uid==='knight-a').enchant,6);
    assert.equal(save.equipped.knight.weapon,'knight-a');
    assert.equal(save.filters.gear,false);
    assert.equal(save.filters.minRarity,'epic');
    assert.deepEqual(errors,[]);
    console.log('Mobile UI: all three Additive loot beams, manual pickup, equipped gear, saved filters, sold, forged, dismantled, exchanged and rechecked persistence.');
  }finally{await browser.close();}
}

