import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { BalanceSandboxManager,makeSandboxBuild,sandboxFits,sandboxLevels,ElevenClassBenchmarkRunner,balanceArena,
  makeTestTargets,benchmarkBaseline } from './map-balance-sandbox.js';
import { CombatTelemetry } from './map-combat-telemetry.js';
import { heroRoles,getHeroRole } from './map-hero-roles.js';
import { createCombat } from './map-combat.js';
import { balanceCsv } from './map-balance-console.js';

for(const role of heroRoles)for(const level of sandboxLevels)for(const fit of Object.values(sandboxFits)){
  const result=makeSandboxBuild(role,level,fit);
  assert.equal(result.profile.level,level);
  assert.ok(result.profile.remaining>=0&&result.profile.remaining<3);
  assert.equal(result.library.equippedTomeSlots.length,4);
  assert.ok(Object.keys(result.profile.tomes.counts).length);
  assert.ok(Object.values(result.equipment).every(item=>item.enchant===fit.enchant&&item.rarity===fit.rarity&&item.requiredLevel<=level));
}
const lab=new BalanceSandboxManager({role:getHeroRole('knight'),level:20,fit:'epic'});
const {region,layout}=lab.arena;
assert.equal(makeTestTargets('dummy',layout,region.spawn,{x:1,y:0},20)[0].attrs.armor,0);
assert.equal(makeTestTargets('armored',layout,region.spawn,{x:1,y:0},20)[0].attrs.magicArmor,190);
assert.equal(makeTestTargets('pack',layout,region.spawn,{x:1,y:0},20).length,10);
assert.equal(makeTestTargets('dragon',layout,region.spawn,{x:1,y:0},20)[0].type.behavior,'abyssDragon');
const mage=getHeroRole('mage'), build=makeSandboxBuild(mage,20,sandboxFits.epic);
const rules={invincible:true,infiniteMana:true,noCooldown:true}, telemetry=new CombatTelemetry(0);
const targets=makeTestTargets('dummy',layout,region.spawn,{x:1,y:0},20);
const combat=createCombat(region,layout,0,null,null,mage,{profile:()=>build.profile},()=>build.loadout,{
  initialMp:0,sandbox:{targets,rules,telemetry},random:()=>.35,
});
combat.update(0,region.spawn);
const dummy=combat.units[0];
const home={...dummy.home};
combat.select(dummy);
assert.ok(combat.castSkill(0,region.spawn,0).spec);
assert.equal(combat.skills.mp,combat.skills.maxMp);
assert.equal(combat.skills.readyAt(0),0);
for(let time=25;time<=2000;time+=25)combat.update(time,region.spawn);
assert.ok(combat.castSkill(0,region.spawn,2030).spec);
assert.equal(combat.player.hp,combat.player.maxHp);
assert.deepEqual({x:dummy.x,y:dummy.y},home);
assert.ok(telemetry.damage.skill>0);
rules.infiniteMana=false;rules.noCooldown=false;
assert.ok(combat.skills.readyAt(0)>2030);
const castDone=Math.ceil(combat.skills.motion.lock)+30;
for(let time=2055;time<castDone;time+=25)combat.update(time,region.spawn);
combat.update(castDone,region.spawn);
assert.match(combat.castSkill(0,region.spawn,castDone).error??'',/冷卻/);
combat.skills.afflict({type:'poison',duration:7000,factor:1},castDone+50,region.spawn,300,{forced:true});
combat.update(castDone+1200,region.spawn);
assert.equal(combat.player.hp,combat.player.maxHp);
rules.invincible=false;
combat.update(castDone+2400,region.spawn);
assert.ok(combat.player.hp<combat.player.maxHp,'Disabling invulnerability restores real damage');
assert.ok(telemetry.taken>0);
const reserves=new CombatTelemetry(0);
const rest=createCombat(region,layout,0,null,null,mage,{profile:()=>build.profile},()=>build.loadout,{
  initialMp:0,sandbox:{targets,rules:{},telemetry:reserves},
});
rest.update(0,region.spawn);
const meditate=build.loadout.findIndex(skill=>skill.id==='mage-sup-3');
assert.ok(meditate>=0);
assert.ok(rest.castSkill(meditate,region.spawn,0).spec);
for(let time=25;time<=1200;time+=25)rest.update(time,region.spawn);
assert.equal(reserves.manaSkills,1);
assert.ok(reserves.manaRestored>0);

const sample=new CombatTelemetry();
sample.outgoing(100,50,'basic');sample.outgoing(1700,100,'skill','x');
sample.outgoing(2000,25,'dot','x');sample.outgoing(5350,50,'summon','z');
sample.incoming(2000,70,25,50);sample.incoming(5700,50,10,0);
sample.mana(23);
const stats=sample.snapshot(5700,{player:{hp:0,maxHp:120},skills:{mp:0,maxMp:100}},6000);
assert.equal(stats.totalDamage,225);
assert.equal(stats.damageTaken,120);assert.equal(stats.damagePrevented,35);
assert.equal(stats.peak5sDps,35);
assert.equal(stats.survivalSeconds,5.7);assert.equal(stats.mpEmpty,true);assert.equal(stats.manaSkillTriggers,1);

function run(seconds){
  const runner=new ElevenClassBenchmarkRunner(seconds);
  while(!runner.complete)runner.step();
  return runner.report();
}
const report=run(60);
assert.equal(report.rows.length,12);
assert.deepEqual(report,run(60));
assert.ok(report.rows.every(row=>row.totalDamage>0&&row.peak5sDps>0&&row.damageTaken>=0&&row.survivalSeconds<=60));
assert.ok(report.rows.some(row=>row.damage.summon>0));
assert.ok(report.rows.some(row=>row.damage.dot>0));
assert.ok(report.rows.some(row=>row.warnings.includes('high'))&&report.rows.some(row=>row.warnings.includes('low')));
assert.equal(report.baseline.seed,benchmarkBaseline.seed);
assert.equal(balanceCsv(report).split('\r\n').length,13);
if(process.argv.includes('--report')){
  await writeFile('刃與咒-11職平衡報表.json',JSON.stringify(report,null,2));
  await writeFile('刃與咒-11職平衡報表.csv',balanceCsv(report));
}
console.log('144 gear templates, four targets, locked HP, MP and cooldown switches, incoming mitigation, peak DPS, all damage channels and deterministic 60s x 12 benchmark verified.');

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const url=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
    const page=await context.newPage(),errors=[];
    const recordErrors=target=>target.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
    recordErrors(page);page.setDefaultTimeout(17000);
    await page.goto(url);
    await page.locator('#title-start').waitFor();
    await page.evaluate(()=>{
      localStorage.setItem('xuanchao-save-slot-v2:4','{"saveVersion":6,"classId":"knight","characterName":"勿覆蓋","gold":500}');
    });
    const state=()=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)])));
    const original=await state();
    await page.keyboard.press('Backquote');
    await page.locator('#balance-console').waitFor();
    assert.equal(await page.locator('#balance-role option').count(),12);
    await page.locator('#balance-role').selectOption('samurai');
    await page.locator('#balance-level').selectOption('35');
    await page.locator('#balance-fit').selectOption('mythic');
    const popup=page.waitForEvent('popup');
    await page.locator('#balance-launch').tap();
    const lab=await popup;recordErrors(lab);lab.setDefaultTimeout(18000);
    await lab.locator('#balance-sandbox-badge').waitFor();
    assert.equal(await lab.locator('#region-name').textContent(),'潮印實驗場');
    assert.equal(await lab.locator('#hero-hud-level').textContent(),'35');
    assert.ok((await lab.locator('#combat-role').textContent()).includes('武士'));
    await lab.locator('#balance-reopen').tap();
    await lab.locator('#balance-console').waitFor();
    assert.match(await lab.locator('#balance-loadout-description').textContent(),/全套 \+15 神話/);
    for(const flag of ['invincible','infiniteMana','noCooldown','showTelemetry'])
      await lab.locator('[data-balance-rule="'+flag+'"]').check();
    await lab.locator('[data-spawn="dummy"]').tap();
    await lab.locator('#balance-live').waitFor();
    await lab.keyboard.press('1');
    await lab.waitForFunction(()=>!/總傷害 0$/.test(document.querySelector('#balance-live').textContent));
    if(process.argv.includes('--proof'))await lab.screenshot({path:'刃與咒-GM實戰浮窗.png'});
    await lab.locator('#balance-reopen').tap();
    const full=process.argv.includes('--full-proof');
    await lab.locator('#balance-seconds').fill(full?'60':'5');
    await lab.locator('#balance-speed').selectOption('1');
    await lab.locator('#balance-benchmark').tap();
    await lab.locator('#balance-canvas').waitFor();
    await lab.waitForFunction(()=>document.querySelector('#balance-observe-readout').textContent.includes('首領'));
    await lab.locator('#balance-cancel').tap();
    await lab.locator('#balance-speed').selectOption('10');
    await lab.locator('#balance-benchmark').tap();
    await lab.locator('#balance-report').waitFor({timeout:full?105000:20000});
    assert.equal(await lab.locator('[data-balance-role]').count(),12);
    assert.ok(await lab.locator('[data-warning="high"]').count());
    assert.ok(await lab.locator('[data-warning="low"]').count());
    if(process.argv.includes('--proof'))await lab.screenshot({path:'刃與咒-11職平衡實測.png'});
    for(const type of ['json','csv']){
      const transfer=lab.waitForEvent('download');
      await lab.locator('#balance-export-'+type).tap();
      const file=await transfer;
      assert.match(file.suggestedFilename(),new RegExp('\\.'+type+'$'));
      assert.equal(await file.failure(),null);
    }
    assert.deepEqual(await state(),original,'The actual browser saves remain byte-for-byte unchanged');
    assert.deepEqual(errors,[]);
    console.log('Desktop key, mobile version taps, temporary build, live combat, rendered 1x observer, 10x report, downloads and byte-identical production saves verified.');
  }finally{await browser.close();}
}

