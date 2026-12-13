import { rebaseWorldPoint,sceneProjection,translatedBounds } from './map-camera.js';
import { authoredHeroRows } from './map-hero-roles.js';
import { meleeCastPose } from './map-hero-cast-motion.js';
import { ScenePostProcessing,isWaterSurface,paintFootprintOcclusion,shorelineEdges,paintSunlitSprite,
  setEnvironmentLight,paintDirectionalShadow } from './map-post-processing.js';
import { trialArena,trialFloors,trialOutcome,trialTimeMs } from './map-trial-tower.js';
import { mountHandoverEvents } from './map-handover-events-ui.js';
import { mountTrialTower } from './map-trial-tower-ui.js';
import { paintHuntMilestones,wildHuntZone } from './map-wilderness-hunt.js';
import { WorldChunkStream,openBorderTarget,ZoneManager,ReturnChannel,routeThroughPortals,transportNavigation,planAutoNavigation,zoneCombatPower,nearestQuestLanding } from './map-zone-manager.js';
import { legacyWorldBlockId,worldBlockId,worldBossMapId,worldMapId,worldNumber } from './map-world-regions.js';
import { ZoneSpawnRegistry,bossMapIds,ecologyBossMapIds,pantheonWorldBosses,zoneBossSpecies } from './map-zone-spawn-registry.js';
import { civilizations } from './map-civilizations.js';
import { mountCivilizationAtlas } from './map-civilization-atlas.js';
import { BiomeAtmosphere,daylightAt,environmentFootprint,landscapeAtmosphere,multiplyNight,
  paintDappledCanopies,paintEnvironmentalBounce,paintVolumeShafts,setDaylightMode } from './map-biome-light.js';
import { visibleGridBounds,intersectsViewport,RenderBudget } from './map-render-viewport.js';
import { advanceIdleRenderCredit,effectiveRenderFps,lowPowerDprLimit,mountRenderSettings,renderFrameDue } from './map-render-settings.js';
import { isoTilemap,depthOrder,overheadOpacity } from './map-isometric-tilemap.js';
import { secretRiftArena,riftTimeMs } from './map-region-events.js';
import { paintRegionProp,paintRegionalHazards,paintRegionalMist } from './map-region-art.js';
import { paintCivilizationWonder } from './map-world-art.js';
import { paintWorldBorder,updateRegionalIndicator } from './map-region-radar.js';
import { paintCoreProp,corePropSize,paintFieldRune,paintReturnLight,paintCachedCoreProp,paintSecretRiftGround } from './map-core-art.js';
import { loadSceneSprites,paintSceneShadow,paintSceneSprite } from './map-scene-sprites.js';
import { loadGearIconArt } from './map-gear-icons.js';
import { mountMiniMapNavigation,paintRadar,radarCamera,updateMapDangerBadge,updateMiniMapLevel } from './map-region-radar.js';
import { MonsterTier,MonsterTierConfig,immovableMonster,monsterTier,suppressedDamage,suppressedLevelGap } from './map-monster-tiers.js';
import { mountBountyBoard,mountEncounterHud,mountStrainHud } from './map-monster-ui.js';
import { regions,getRegion,mainTown,mapDanger,recommendedGrindingSpots } from './map-world.js';
import { harborDistricts } from './map-core-zones.js';
import { randomScrollLanding } from './map-travel-scrolls.js';
import { canBookmarkTile } from './map-bookmarks.js';
import { createLayout } from './map-layout.js';
import { createDistrictView } from './map-district.js';
import { paintSurface } from './map-surfaces.js';
import { paintBridge, paintStructure } from './map-scenery.js';
import { paintNature } from './map-nature.js';
import { loadValleyTreeArt, loadValleyPlantArt, paintValleyFlora } from './map-valley-flora.js';
import { loadValleyHouseArt, loadWorldHouseArt, loadTownCenterArt, paintValleyHouse, worldHouseName } from './map-valley-houses.js';
import { loadCapitalArt } from './map-capital-art.js';
import { townNpcDialogue } from './map-town-npcs.js';
import { paintTownNpc,paintNpcMarkers } from './map-town-npc-art.js';
import { carterProfile,harborServices,harborSkillBooks,blackMarketProfile,harborQuest,roamingMarket,fieldEventSchedule,createFieldNPC,npcQuestStatus,withinNpcReach,npcApproaches } from './map-npc-system.js';
import { mountPlayerTrade } from './map-player-trade-ui.js';
import { mountNpcEvents } from './map-npc-event-ui.js';
import { loadTownPropArt } from './map-town-prop-art.js';
import { loadTownWorkerArt, paintTownWorker } from './map-town-worker-art.js';
import { loadValleyRockArt, paintValleyRock } from './map-valley-rocks.js';
import { loadValleyGroundArt, loadWorldGroundArt, paintValleyGround,paintWorldGround,paintCoreGround,primeCoreGround } from './map-valley-ground.js';
import { loadWorldPropArt, paintWorldProp, worldPropFrame, worldPropName } from './map-world-art.js';
import { VALLEY_BRIDGE, loadValleyBridgeArt, paintValleyBridge, valleyBridgeFrontDepths, valleyBridgeLift } from './map-valley-bridge.js';
import { paintValleyDetail } from './map-valley-props.js';
import { canStep,createPathSearch,pathSearchLimit,traceWalkable } from './map-path.js';
import { CarriageSystem,carriageLanding,vehicleMotion } from './map-carriage-system.js';
import { boardingRule,questBoardingRule,localServices,serviceNpcId,transportModes,vehicleRoutes } from './map-transport-routes.js';
import { atCarriageCamp,linkedCarriageStations,stationFare,stationId } from './map-carriage-stations.js';
import { paintTransportCraft,paintTransportInfrastructure,paintTransportScenery } from './map-transport-art.js';
import { researchEffects,discountedFare,potionResearch } from './map-research.js';
import { mountAdventurerGuild } from './map-adventurer-guild-ui.js';
import { guildEffects } from './map-adventurer-guild.js';
import { mountResearchLab } from './map-research-ui.js';
import { mountAncientDialog } from './map-ancient-ui.js';
import { mountExpeditionPane } from './map-expedition-ui.js';
import { paintCarriage,paintCarriagePost } from './map-carriage-art.js';
import { charterSurcharge,mountCarriageUI } from './map-carriage-ui.js';
import { createCombat, positionAt } from './map-combat.js';
import { defaultHeroRole, getHeroRole, heroBodyScale, heroLabelHeight, heroRoles, summonBodyScales } from './map-hero-roles.js';
import { facingOf,facingVector } from './map-monster-facing.js';
import { HeroGait } from './map-class-gait.js';
import { samuraiFootPose } from './map-samurai-art.js';
import { greatswordFootPose } from './map-greatsword-art.js';
import { advanceWalkStep,baseWalkTiles,movementFactor,movementLoad } from './map-hero-movement.js';
import { canonicalRespawnPoint,deathSource,resolveSanctuaryRespawn,resurrectionSicknessMs,resurrectionVitals,sanctuaryPrayerFee,sanctuarySite } from './map-sanctuary.js';
import { BalanceSandboxManager,parseSandboxHash } from './map-balance-sandbox.js';
import { mountBalanceConsole } from './map-balance-console.js';
import { autoBossRetreatHpRatio,AutoPotionManager,combatAutoSlots,questApproaches,rampageApproaches,questArrivalRadius,createCombatClock,combatFrameAccess } from './map-auto-combat.js';
import { mountPowerIdle,powerIdleFrameMs } from './map-power-idle.js';
import { autoHuntBoss,bossAssistTarget,bossMechanicTarget,bossBurstScore,bossConfirmRange,bossDangerWindows,bossDodgeRoute,bossInterruptSlots,
  bossNoticeRange,bossInterruptTiming,nextBossHitDamage,threatenedOnRoute } from './map-boss-assist.js';
import { heroBodyRadius } from './map-combat-mechanics.js';
import { monsterArenaRadius } from './map-monster-ai.js';
import { createMonsterPopulation } from './map-monsters.js';
import { clampAim,groundTargetable,paintGroundTarget,paintTargetLock } from './map-ground-target.js';
import { mountHeroJoystick } from './map-hero-joystick.js';
import { alchemistActionPose, archerActionPose, archerVolleyFrame, heroActionFrame, heroHeadingOf, heroHeadingVector, heroMotionFrame, loadHeroArt, loadSummonArt, loadTaoistJiangshiArt, paintHero, paintHeroPortrait } from './map-hero-art.js';
import { installHudGlyphs, mountPlayerHud, mountRageHud, startTaipeiClock } from './map-hud.js';
import { RageGauge } from './map-rage-awakening.js';
import { paintMythicGround } from './map-mythic-art.js';
import { loadRageArt,paintRageGround,paintRageAdornment,paintRageEvents } from './map-rage-art.js';
import { loadHuntPreferences } from './map-hunt-settings.js';
import { loadPixelBattle, paintPixelBasic, paintPixelHits } from './map-pixel-battle.js';
import { paintPhysicalGround, paintPhysicalHits, paintPhysicalSwing } from './map-strike-effects.js';
import { createSkillLoadouts,tacticalSkillIndex,supportSkillStart } from './map-skill-loadout.js';
import { mountSkillBook } from './map-skill-book-ui.js';
import { mountSkillBar,paintIcon } from './map-skill-ui.js';
import { mountPortraitHud,mountTargetBar,portraitBattleZoom,portraitBattleText } from './map-portrait-hud.js';
import { paintKnightFieldEffects,paintSkillEffects } from './map-skill-fx.js';
import { paintProtection, paintSupportGround, paintSupportEffects, paintSupportMarks, paintSupportPet, paintSpiritFamiliar, summonArtKind, summonLabelHeight } from './map-support-fx.js';
import { counterFor } from './map-hero-afflictions.js';
import { conditions,diminishingImmunityLabels } from './map-skill-conditions.js';
import { fallbackImpact, managedBasic, VFXManager } from './map-vfx-manager.js';
import { glow,setLowPowerEffects } from './map-vfx-drawing.js';
import { ProceduralActionAnimator } from './map-procedural-action-animator.js';

import { mountHeroRoster } from './map-hero-ui.js';
import { createHeroProgression,heroExpReward } from './map-hero-progression.js';
import { alignmentStatus,pantheonPrayer,penitence,vitalityCap } from './map-dev08.js';
import { materialHuntSource,powerSuggestions } from './map-power-advisor.js';
import { mountHeroStats } from './map-hero-stat-ui.js';
import { kumanPassive,passivesFor } from './map-hero-skills.js';
import { createTaoistBond } from './map-hero-skill-combat.js';
import { advanceKumanSummon,createKumanBond,followKuman,pruneKuman } from './map-kuman-thong.js';
import { loadKumanArt,paintKuman } from './map-kuman-thong-art.js';
import { loadBacklashArt,paintBacklashAttack,paintBacklashForm } from './map-backlash-art.js';
import { advanceTaoistHop,advanceTaoistSummon,placeTaoistFollower,taoistFormationPoint } from './map-taoist-followers.js';
import { paintTaoistJiangshi,taoistGuardLabelHeight,taoistGuardLabelWidth } from './map-taoist-jiangshi-art.js';
import { createTaoistProcession,paintProcessionCall } from './map-taoist-procession.js';
import { guideScoutSpecies,mountQuestJournal,mountSmartGuide } from './map-quest-ui.js';
import { questArrivalAction,questEventMatches,questGroups } from './map-quest-system.js';
import { createBossRegistry,placeWorldBoss } from './map-bosses.js';
import { monsterSpriteKeys } from './map-monster-sheets.js';
import { loadMonsterArt, monsterDrawSize,monsterHeadHeight,paintMonster,paintMonsterOverlay,paintMonsterReflection, paintMonsterWarnings, paintMonsterCastBar, paintMonsterBursts } from './map-monster-art.js';

import { lootItems,rareDropStyle } from './map-loot-catalog.js';
import { duplicateBookPractice } from './map-skill-mastery.js';
import { mountCollectionBook } from './map-collection-ui.js';
import { trophyForMonster } from './map-collection-system.js';
import { mountRareLootFeedback } from './map-hit-feedback.js';
import { mountImpactSettings } from './map-impact-settings.js';
import { createLootStore,lootStackKey,monsterLootPreview } from './map-loot.js';
import { mountEconomyPane } from './map-economy-ui.js';
import { visibleInterval } from './map-runtime-clock.js';
import { mountFirstSteps } from './map-first-steps.js';
import { currencyId } from './map-loot-catalog.js';
import { gameAudio } from './map-procedural-audio.js';
import { mountAudioSettings } from './map-audio-settings.js';
import { economySound,paintEnchantedBasic,beginEnchantPass,finishEnchantPass } from './map-economy-fx.js';
import { loadLootArt,paintGroundLoot,paintPickupFlights,pickupFlightMs } from './map-loot-art.js';
import { mountTomeLibrary } from './map-tome-ui.js';
import { mountEquipmentSheet } from './map-equipment-ui.js';
import { equipmentAppearance } from './map-equipment-appearance.js';
import { mountLootPane } from './map-loot-ui.js';
import { shopName,shopOffers } from './map-shop.js';
import { mountWarehouse } from './map-warehouse-ui.js';
import { mountShop } from './map-shop-ui.js';

import { SaveManager, accountKey, activeHeroKey, heroNameKey, autosaveMs } from './map-save.js';
import { mountSaveLobby, mountSaveSettings, mountSaveIndicator } from './map-save-lobby.js';

const gameClock=createCombatClock();
let requestedPause=false;
const battleVFX=new WeakMap();
const actionAnimator=new ProceduralActionAnimator();
const byId = id => document.getElementById(id);
const scene = byId('scene');
const topPanels=[...scene.parentElement.querySelectorAll('.hero-hud, .location')];
const hudObserver=new ResizeObserver(()=>{
  const offset=Math.max(...topPanels.map(panel=>panel.offsetHeight))+8;
  scene.parentElement.style.setProperty('--hud-tools-offset',offset+'px');
  scene.parentElement.style.setProperty('--combat-target-offset',(offset+48)+'px');
});
for(const panel of topPanels)hudObserver.observe(panel);
const ctx = scene.getContext('2d', { alpha: false });
const mini = byId('minimap').getContext('2d', { alpha: false });
const atlas = byId('atlas');
const atlasSearch = byId('atlas-search');
const atlasTabs=[...atlas.querySelectorAll('[data-atlas-tab]')];
let atlasTab='recommended',atlasBossTimer;
const atlasResults = byId('atlas-results');
const exitSelect = byId('exit-select');
const routeButton = byId('route-exit');
const nearExit = byId('near-exit');
const capitalOverview = byId('capital-overview');
const workerRoster = byId('worker-roster');
const npcDialog = byId('npc-dialog');
const npcPortrait = byId('npc-portrait').getContext('2d');
const kindLabel = { settlement: '城鎮', field: '野外', dungeon: '地城' };
const regionLabel=map=>map.core?(map.core.zone==='SAFE_ZONE'?'城鎮':map.core.zone==='PVP_BOSS_ZONE'?'首領區':'練功區'):
  map.capital?'首都':kindLabel[map.kind];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const defaultHint = matchMedia('(pointer: coarse)').matches ? '輕點地面移動' : '點地面或用 WASD／方向鍵移動';
const sceneColors = {
  coast: '#263530', forest: '#222d25', frost: '#26373e', desert: '#46372e',
  mountain: '#2e2929', swamp: '#202d24', volcanic: '#302322', ruins: '#282b29',
  autumn: '#372c25', jungle: '#1e2c23', steppe: '#323528', marsh: '#22342d',
};

let region, layout, districtView, harborView, gates = new Map(), landmarks = new Map();
let player = { x: 0, y: 0 }, points = [], step = null, heading = 1, destination = null, pathJob=null;
let heroFacing=8, heroPrayerAt=-Infinity, gaitPose=null;
const locomotion=new HeroGait();
let townDust=null,tpDustUntil=0,processionPaperUntil=0;
const procession=createTaoistProcession({
  ring:()=>gameAudio.playSpiritBell(),
  paper(at,now){
    const vfx=combat?battleEffects():(townDust??=new VFXManager());
    processionPaperUntil=vfx.offerSpiritPaper(at,now,heroFacing*Math.PI/32,renderSettings.lowPowerRender);
  },
});
let frameRequested = false,sceneAnimation=0, width = 0, height = 0, scale = 1, ratio = 1;
let currentMini = '';
let surveyingCapital = false;
let streetTimer;
let visibleNpcs=[], visibleMonsters=[], pickupFlights=[];
let regionTransit=null,townVitals=null;
let fieldNpcs=[],fieldEventKey='',lastMarket='',broadcastTimer,worldNavigation=null;
let combat = null, combatPanelKey = '';
const rageGauge=new RageGauge();
const allies = {id:'jiangshi',color:'#e8bf6d'};
const combatPanel = byId('combat-panel');
const combatTarget = byId('combat-target');
const updateTargetBar=mountTargetBar(combatTarget,{threat:target=>combat?.threatView(target),drops:target=>target.rampagePlayer?[]:monsterLootPreview(target,region.id,heroRole.id),
  navigate:target=>navigateQuest({event:'kill',label:target.name,route:{zone:region.id,tier:monsterTier(target)},
    match:{tier:monsterTier(target),species:target.ecologyElite??String(target.id).replace(/-ecology-\d+-\d+$/u,'')}},{group:'main'})});
const combatLog = byId('combat-log');
const bossStatus = byId('boss-status');
const grandStatus = byId('grand-status');
const worldStatus = byId('world-status');
const grandDialog = byId('grand-dialog');
const grandList = byId('grand-roster-list');
const labConfig=parseSandboxHash(location.hash);
const sandbox=labConfig?new BalanceSandboxManager(labConfig):null;
const browserStorage=(()=>{
  if(sandbox)return undefined;
  try{return window.localStorage;}catch{return undefined;}
})();
const mode=document.body.dataset;
const saveMode=!sandbox&&Boolean(mode.saveLobby||!['heroTrial','shopTrial','warehouseTrial','teleportTrial',
  'scrollTrial','bookmarkTrial','startRegion'].some(key=>mode[key]));
const saveManager=saveMode?new SaveManager(browserStorage,{status:mountSaveIndicator()}):null;
let slotSession=null,lobbyError='';
if(saveManager){
  const requested=/^#play-([1-4])$/.exec(location.hash);
  if(requested)history.replaceState(null,'',location.href.split('#')[0]);
  try{saveManager.migrateLegacy();}catch(error){lobbyError=error.message;}
  if(requested){
    try{slotSession=saveManager.open(Number(requested[1]));}
    catch(error){lobbyError=error.message;}
  }
  if(!slotSession){
    document.querySelector('.workspace').hidden=true;
    document.querySelector('.hero-xp-footer').hidden=true;
  }
}
let cachedResearch=null,activeResearch=researchEffects();
if(slotSession){
  try{cachedResearch=slotSession.research;activeResearch=researchEffects(cachedResearch.accountResearchLevels);}catch{ /* Report the unavailable save in the lab. */ }
}
let fieldGuide,smartGuide,autoQuest=null;
let respawnPoint=canonicalRespawnPoint(slotSession?.data.respawnPoint,getRegion);
let outlawRespawnPoint=slotSession?.data.outlawRespawnPoint??null;
let soulWeaknessUntil=slotSession?.data.soulWeaknessUntil??0,lastWeakness=Date.now()<soulWeaknessUntil;
let deathReport=slotSession?.data.deathReport??null,pendingDeath=null;
const localSave=sandbox?.storage??slotSession?.storage??(saveMode?undefined:browserStorage);
const bossRegistry=createBossRegistry(localSave,{worldRegions:regions});
const heroSaveKey=activeHeroKey;
const zoneManager=new ZoneManager(localSave),returnChannel=new ReturnChannel();
const worldChunks=new WorldChunkStream(createLayout);
const borderWildlife=new WeakMap(), borderBattles=new WeakMap();
let openWorldView=null, borderSavePending=false;
function saveAfterBorder(){
  if(borderSavePending)return;
  borderSavePending=true;
  const commit=()=>{borderSavePending=false;persistAdventure();};
  if(globalThis.requestIdleCallback)requestIdleCallback(commit,{timeout:700});
  else setTimeout(commit,40);
}
function wildlifePopulation(map,mapLayout){
  if(!borderWildlife.has(mapLayout))borderWildlife.set(mapLayout,createMonsterPopulation(map,mapLayout));
  return borderWildlife.get(mapLayout);
}
let borderBannerTimer;
const mapFade=byId('map-fade'),returnReadout=byId('return-channel'),returnProgress=byId('return-progress');
const regionRadar=byId('region-map'),regionRadarCanvas=byId('region-map-canvas');
const paintMiniMapNavigation=mountMiniMapNavigation(byId('auto-navigation'),cancelAutoNavigation);
const skillLoadouts=createSkillLoadouts(localSave,(role,id)=>loot.knowsSkill(role.id,id));
const initialCollection=slotSession?saveManager.collectionStatus():{};
let collectionFor=()=>initialCollection;
let guildFor=()=>slotSession&&!sandbox?guildEffects(slotSession.data.guild.rank):{};
let npcXpFor=()=>0,gearFor=()=>undefined,tomesFor=()=>null, manualsFor=()=>({}), skillRank=()=>0, resetReceiptFor=()=>0, payForReset=()=>({status:'funds'}),hardStats=()=>({alignment:0}),haste=()=>0;
const progression=createHeroProgression(localSave,id=>manualsFor(id),(role,id)=>skillRank(role,id),{
  collectionFor:()=>collectionFor(),guildFor:()=>guildFor(),
  alignmentFor:()=>hardStats().alignment,hasteFor:()=>haste(),weaknessFor:()=>Date.now()<soulWeaknessUntil,
  researchLevelsFor:()=>cachedResearch?.accountResearchLevels,
  minimumTomeLevel:sandbox?35:0,researchFor:()=>activeResearch,npcXpFor:id=>npcXpFor(id),gearFor:id=>gearFor(id),tomesFor:id=>tomesFor(id),receiptFor:id=>resetReceiptFor(id),payReset:(id,method,receipt)=>payForReset(id,method,receipt),
});
let heroRole = defaultHeroRole;
try { heroRole = getHeroRole(localSave?.getItem(heroSaveKey)) ?? defaultHeroRole; } catch { /* Use the default role. */ }
const heroNameplate=byId('hero-nameplate');
const characterNames=new Map();
const nameKey=role=>heroNameKey(role.id);
function nameFor(role) {
  if(!characterNames.has(role.id)){
    let name='';
    try{name=localSave?.getItem(nameKey(role))??'';}catch{ /* Use the role name. */ }
    characterNames.set(role.id,name);
  }
  return characterNames.get(role.id);
}
function refreshNameplate() {
  heroNameplate.textContent=nameFor(heroRole)||heroRole.name;
}
const heroRoster = mountHeroRoster({
  roles: heroRoles,
  openFromHud:!slotSession&&!sandbox,
  current: () => heroRole,
  profileFor: role => progression.profile(role),
  nameFor,
  choose(role,enteredName) {
    const name=[...enteredName.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim()].slice(0,20).join('');
    characterNames.set(role.id,name);
    try{localSave?.setItem(nameKey(role),name);}catch{ /* Keep the name for this session. */ }
    if(heroRole.id!==role.id)rageGauge.clear();
    heroRole = role;
    refreshNameplate();
    combat?.setRole(role);
    stopManualAttack();clearGroundAim();
    heroStats.refreshStatus();
    stopHunt();
    if(townVitals)adoptTownRole(progression.profile(role));
    syncPlayerHud(role,progression.profile(role),combat?.player.hp??Math.floor(townVitals?.hp??progression.profile(role).maxHp),
      combat?.skills.mp??Math.floor(townVitals?.mp??progression.profile(role).maxMp));
    heroPrayerAt = -Infinity;
    try { localSave?.setItem(heroSaveKey, role.id); } catch { /* Keep the current session selection. */ }
    requestFrame();
  },
  beforeOpen() {
    held.clear();
    points = [];
    step = destination = null;
    requestFrame();
  },
});
const heroDialog = byId('hero-roster');
const heroStats=mountHeroStats({current:()=>heroRole, progress:progression,resources:()=>({
  coins:loot.wallet,potions:loot.bag.reduce((n,item)=>n+(item.id==='forget_potion'?item.quantity:0),0),
}),
  movement:displayMovement,
  advisor:profile=>powerSuggestions({role:heroRole,profile,loot,research:cachedResearch,
    gearPower(uid){const gear=loot.previewEquip(heroRole.id,uid);return gear?progression.profile(heroRole,gear).combatPower.total:0;}}),
  onAdvice:openPowerAdvice,
  onSpend() {combat?.refreshStats();syncPlayerHud(heroRole,progression.profile(heroRole),combat?.player.hp,combat?.skills.mp);flushCharacter();requestFrame();},
  beforeOpen:openAdventurePanel,
});
heroStats.refreshStatus();
if(slotSession||sandbox){
  const button=byId('hero-open');
  button.title='角色素質';
  button.setAttribute('aria-label','角色素質');
  button.addEventListener('click',()=>heroStats.open());
}
const shopTrial = sandbox?null:document.body.dataset.shopTrial;
const warehouseTrial = !sandbox&&document.body.dataset.warehouseTrial === 'true';
const teleportTrial = !sandbox&&document.body.dataset.teleportTrial === 'true';
const scrollTrial = !sandbox&&document.body.dataset.scrollTrial === 'true';
const bookmarkTrial = !sandbox&&document.body.dataset.bookmarkTrial === 'true';
const heroTrial = !sandbox&&document.body.dataset.heroTrial === 'true';
const trialSaveKey = heroTrial ? 'xuanchao-hero-trial-v1' : bookmarkTrial ? 'xuanchao-bookmark-trial-v1' : scrollTrial ? 'xuanchao-scroll-trial-v1' : teleportTrial ? 'xuanchao-teleport-trial-v1' : warehouseTrial ? 'xuanchao-warehouse-trial-v1' : {
  true: 'xuanchao-shop-trial-v1', prices: 'xuanchao-shop-prices-v1', buyback: 'xuanchao-shop-buyback-v1',
}[shopTrial];
const scrollTrialItems = bookmarkTrial ? ['return_scroll', 'blink_scroll', 'bookmark_scroll'] : ['return_scroll', 'blink_scroll'];
const initialBag = scrollTrial || bookmarkTrial ? scrollTrialItems.map(id => ({ id, rarity: 'common', level: 1, quantity: 2 })) :
  teleportTrial || warehouseTrial || shopTrial === 'buyback' ?
  [{ id: 'sentinel_core', rarity: 'common', level: 1, quantity: 3 }] :
  ['red_potion','blue_potion'].map((id,i)=>({id,rarity:'common',level:1,quantity:i?3:5}));
gameAudio.bind();
mountAudioSettings(gameAudio,localSave);
const impactSettings=mountImpactSettings(byId('combat-impact-mode'),localSave,mode=>{
  combat?.feedback.setImpactMode(mode);
  requestFrame();
});
const announceRareLoot=mountRareLootFeedback({log:byId('rare-loot-log'),flash:byId('rare-loot-flash')});
let towerRun=null,riftRun=null;
const regionalPlayer={rifts:new Map(),blessing:null};
const riftButton=byId('rift-run'),anomalyButton=byId('minimap-anomaly'),anomalyInfo=byId('minimap-anomaly-info');
let paintedRegionEvents=[];
riftButton.addEventListener('click',()=>finishRift('已離開黃金秘境。'));
const loot = createLootStore(localSave,{roleAt:()=>heroRole.id,onDropSound:economySound,
  combatPowerAt:()=>progression.profile(heroRole).combatPower.total,questContextAt:()=>slotSession&&!sandbox?{
  role:heroRole.id,level:progression.level(heroRole),zone:region?.id,
  board:Boolean(layout?.npcs.some(npc=>npc.id==='quest_board'&&canTalkTo(npc,2))),
  ancient:slotSession.ancient,towerFloor:loot.trialTower.highestFloor,research:cachedResearch?.accountResearchLevels,passiveIds:passivesFor(heroRole).filter(skill=>!skill.innate).map(skill=>skill.id),
}:null,onGuideEvent(event){
  smartGuide?.progress(event);
  if(autoQuest)queueMicrotask(syncAutoQuest);
},questPickup:(item,zone)=>Boolean(autoQuest?.phase==='fight'&&autoQuest.goal.route.zone===zone&&
  (autoQuest.goal.event==='pickup'||autoQuest.goal.event==='material'&&autoQuest.goal.match.item===item.id)),
onRareDrop({source,items}){
  const announced=items.map(item=>({...rareDropStyle(item),name:lootItems[item.id].name,quantity:item.quantity}));
  powerIdle.rare(announced);
  if(!powerIdle.active)announceRareLoot(source,announced);
},capacityAt:()=>progression.profile(heroRole).weaponLoadLimit,
  gearLevelAt:id=>progression.level(getHeroRole(id)),canApplyEquipmentPreset:()=>{
    if(!region||regionTransit||carriage.active||returnChannel.channel||pendingDeath||deathDialog?.open)return false;
    if(!combat)return Boolean(townVitals?.hp);
    const now=gameClock.now();
    return combat.player.hp>0&&!forceAutoBossTarget&&!combat.inCombat(now,displayedPlayer(now));
  },accountVault:slotSession,researchAt:()=>activeResearch,huntingAt:()=>Boolean(huntAnchor),
  guildContextAt:()=>guildAvailable()&&byId('adventurer-guild').open,
  researchContextAt:()=>researchAvailable()&&byId('research-lab').open,
  smithContextAt:()=>byId('npc-dialog').open&&researchAvailable()&&Boolean(layout?.npcs.some(npc=>npc.id==='smith'&&canTalkTo(npc,2))),
  tomeContextAt:()=>({level:sandbox?Math.max(35,progression.profile(heroRole).level):progression.profile(heroRole).level,safe:tomeSafety()}),
  initialBag,...(trialSaveKey?{storageKey:trialSaveKey,initialWallet:scrollTrial||bookmarkTrial?60:teleportTrial?100:40}:{})});
guildFor=()=>slotSession&&!sandbox?loot.guildEffects:{};
const handoverUI=mountHandoverEvents({loot,roleAt:()=>heroRole,beforeOpen:openAdventurePanel,available:Boolean(slotSession&&!sandbox),
  changed:()=>{flushCharacter();requestFrame();}});
const towerUI=mountTrialTower({loot,available:()=>Boolean(slotSession&&!sandbox&&!towerRun&&region===mainTown),
  start:startTower,leave:()=>finishTower('left')});
hardStats=()=>loot.hardRules;
haste=()=>loot.hasteStages();
manualsFor=id=>loot.learnedManuals(id);
tomesFor=()=>loot.tomeLibrary;
gearFor=id=>loot.gear(id);
npcXpFor=id=>id===heroRole.id?loot.npcXp:0;
resetReceiptFor=id=>loot.resetReceipt(id);
collectionFor=()=>loot.collection;
payForReset=(id,method,receipt)=>loot.payStatReset(id,method,receipt);
skillRank=(role,id)=>loot.skillProgress(role,id)?.rank??0;
const skillBook=mountSkillBook({current:()=>heroRole,profileFor:role=>progression.profile(role),loadouts:skillLoadouts,learned:manualsFor,loot,
  upgrade:upgradeSkill,refresh:refreshHeroLoadout,impactMode:()=>impactSettings.value,
  lowPower:()=>renderSettings.lowPowerRender||powerIdle.active,
  beforeOpen:openAdventurePanel});
skillBook.dialog.addEventListener('close',requestFrame);
const shopPane = mountShop({ loot, refreshScene: requestFrame,roleAt:()=>heroRole });
const economyPane=mountEconomyPane({loot,refreshShop:()=>shopPane.refresh(),refreshScene:refreshHeroLoadout,
  roleAt:()=>heroRole.id,profileAt:()=>progression.profile(heroRole),canUse:npc=>canTalkTo(npc,2),materialGuide:materialGuideButton});
const warehousePane = mountWarehouse({ loot, refreshScene: requestFrame });
const npcEvents=mountNpcEvents({loot,validAt:npc=>canTalkTo(npc,2),onChanged(complete){
  if(complete)gameAudio.play('quest',170);
  refreshHeroLoadout();
}});
const playerTrade=mountPlayerTrade({loot,roleAt:()=>heroRole.id,onChange:refreshHeroLoadout,sound:economySound,prepare(){
  openAdventurePanel();
}});
const auctionButton=byId('auction-open');
const guildButton=byId('guild-open');
const researchButton=byId('research-open');
const towerButton=byId('trial-open');
const auctionAccessible=()=>loot.tradeAvailable&&(region?.kind==='settlement'||Boolean(activeResearch.remoteAuction));
function refreshAccountShortcuts(){
  auctionButton.hidden=!auctionAccessible();
  guildButton.hidden=!slotSession||Boolean(sandbox);
  researchButton.hidden=!slotSession||Boolean(sandbox);
  if(towerButton)towerButton.hidden=!slotSession||Boolean(sandbox)||region!==mainTown||Boolean(towerRun);
}
auctionButton.addEventListener('click',()=>{
  if(auctionAccessible()&&!regionTransit&&!returnChannel.channel&&combat?.player.hp!==0)playerTrade.open();
});
function refreshResearch(){
  if(!slotSession)return null;
  let next;
  try{next=slotSession.research;}catch{return null;}
  if(next.revision===cachedResearch?.revision)return cachedResearch;
  const changed=JSON.stringify(next.accountResearchLevels)!==JSON.stringify(cachedResearch?.accountResearchLevels);
  cachedResearch=next;
  if(changed){
    activeResearch=researchEffects(next.accountResearchLevels);
    refreshAccountShortcuts();
    if(region)refreshHeroLoadout();
  }
  return cachedResearch;
}
function guildAvailable(){
  return researchAvailable()&&layout.npcs.some(npc=>npc.id==='guild');
}
const guildUI=mountAdventurerGuild({loot,available:guildAvailable,beforeOpen:openAdventurePanel,
  unavailable:()=>setStatus('請到潮汐港鎮或 001、051、101、151 安全據點的冒險者公會。'),
  onChanged(){refreshHeroLoadout();questJournal.refresh();flushCharacter();requestFrame();},
  navigate(order,day){
    const entry=guildOrderEntry(order.id,day);
    if(entry?.step)navigateQuest(entry.step,entry.quest);
  },
});
guildButton.addEventListener('click',()=>guildUI.open());
function researchAvailable(){
  return Boolean(slotSession&&region&&!sandbox&&!towerRun&&!riftRun&&!regionTransit&&!carriage.active&&!returnChannel.channel&&
    (combat?.player.hp??townVitals?.hp)>0&&layout?.isSafeArea(player.x,player.y));
}
const researchLab=mountResearchLab({loot,available:researchAvailable,
  roleAt:()=>heroRole,levelAt:()=>progression.level(heroRole),read:refreshResearch,
  onChanged(){refreshResearch();refreshHeroLoadout();requestFrame();},
  onOpen(){openAdventurePanel();loot.recordQuest({type:'researchVisit'});if(smartGuide?.finished)slotSession.dismissTutorial();},
});
researchButton.addEventListener('click',()=>{
  if(researchAvailable())researchLab.open();
  else setStatus('請在城鎮或安全據點使用萬國研究所。');
});
const ancientDialog=mountAncientDialog({session:slotSession,loot,
  available:()=>Boolean(region&&!regionTransit&&!towerRun&&!riftRun&&!carriage.active&&!pendingDeath),
  onOpen:openAdventurePanel,onChanged:requestFrame});
function openExpedition(){
  const dialog=byId('expedition-dialog'),contents=byId('expedition-contents');
  if(!slotSession||region!==mainTown||!researchAvailable())return false;
  const render=()=>{contents.replaceChildren();mountExpeditionPane(contents,{session:slotSession,loot,refresh:render});};
  openAdventurePanel();dialog.showModal();render();return true;
}
let bossOption, grandOption, worldOption, rosterTimer, rosterKey = '';
const attackButton = byId('combat-attack'), huntButton=byId('combat-auto');
const paintPlayerHud=mountPlayerHud(paintHeroPortrait);
let shownPower;
function syncPlayerHud(role,profile,...vitals){
  paintPlayerHud(role,profile,...vitals);
  heroStats.refreshStatus(profile);
  const power=profile.combatPower?.total;
  const guildRank=profile.guild?.rank;
  if(guildRank&&heroNameplate.dataset.guildRank!==guildRank)heroNameplate.dataset.guildRank=guildRank;
  if(slotSession&&!sandbox&&(guildRank==='S'||guildRank==='SS')){
    const awakening=loot.awakenGuild(power);
    if(awakening?.status==='success')queueMicrotask(()=>{
      refreshHeroLoadout();guildUI.render();
      questJournal.notice('公會隱藏階級 ['+awakening.rank+'] 已解鎖');
    });
  }
  if(power===shownPower)return;
  shownPower=power;
  if(slotSession&&!sandbox&&!towerRun)loot.noteHandoverPower(power);
  if(region)updateMiniMapLevel(byId('minimap-level'),region,dangerFor(region,{level:profile.level,power:power??0}));
  updatePowerWarnings(atlasResults,power);
  if(atlas.dataset.open==='true')updateAtlasDanger();
}
const huntPreferences=loadHuntPreferences(localSave);
const rageAllowed=at=>Boolean(!gameClock.paused&&combat?.player.hp&&!layout.isSafeArea(at.x,at.y)&&!carriage.onBoard&&!regionTransit&&!returnChannel.channel);
function activateManualRage(){
  const now=gameClock.now(),at=displayedPlayer(now);
  if(huntPreferences.autoRage||!rageAllowed(at))return;
  combat.awaken(at,now);
  updateRageHud(rageGauge.view(now,heroRole.id),true);
  requestFrame();
}
const updateRageHud=mountRageHud({preferences:huntPreferences,activate:activateManualRage,
  changed(){flushCharacter();requestFrame();},
});
const autoEngageBosses=byId('auto-engage-bosses');
autoEngageBosses.checked=huntPreferences.autoAttackBosses;
autoEngageBosses.addEventListener('change',()=>{
  huntPreferences.setAutoAttackBosses(autoEngageBosses.checked);
  if(!autoEngageBosses.checked&&patrolBoss&&forceAutoBossTarget){
    startPatrol(displayedPlayer(gameClock.now()));
  }else if(huntAnchor&&!forceAutoBossTarget){
    clearHuntApproach();
    huntNext=0;
  }
  flushCharacter();requestFrame();
});
const updateEncounterHud=mountEncounterHud();
const updateStrainHud=mountStrainHud();
const hardcoreHud=byId('hardcore-hud');
const rivalButton=byId('local-rival');
rivalButton.addEventListener('click',()=>{
  const result=combat?.inviteLocalRival(displayedPlayer(gameClock.now()),gameClock.now());
  setStatus(result?'白名模擬旅人已出現。先攻會變紫名，擊倒會扣正義值。':'目前地點無法進行本機交鋒。');
  requestFrame();
});
const lastWorldWarnings=new Map();
let lastHardcoreHud=0,lastBossWarning=0,nextGuardHit=0;
mountBountyBoard(loot,{canClaim:()=>region===mainTown&&!sandbox,onReward(claimed){
  if(claimed)gameAudio.play('quest',170);
  const profile=progression.profile(heroRole);
  syncPlayerHud(heroRole,profile,townVitals?.hp,townVitals?.mp);
  flushCharacter();requestFrame();
}});
let lastWorldResult=[],announcementTimer,radarBossTimer;
const announcedBosses=new Map();
const hudSettings=byId('hud-settings'),pauseGame=byId('adventure-pause');
pauseGame.addEventListener('change',()=>{
  requestedPause=pauseGame.checked;
  byId('adventure-pause-state').hidden=!requestedPause;
  syncAdventurePause();
});
byId('hud-settings-open').addEventListener('click',()=>{
  openAdventurePanel();hudSettings.showModal();
});
installHudGlyphs();
startTaipeiClock(byId('taipei-clock'));
const strainByRole=new Map(),taoistBond=createTaoistBond(),kumanBond=createKumanBond();
const summonFacing=()=>heroHeadingVector(heroFacing);
let townFollowerTime=0,rampageScene=null,wasAutoBeforeFrenzy=false,rampagePathAt=0,rampagePathKey=null,rampagePathTarget=null;
let huntAnchor,huntFoe,huntNext=0,autoPath=false,huntObjective=null,patrolIndex=0;
let fieldDodgeUntil=0,fieldDodgeRetry=0;
let forceAutoBossTarget=null,confirmedWorldBoss=null,patrolBoss=false,bossWasEngaged=false,bossDodgeUntil=0,bossDodgeRetry=0;
const missedHuntTargets=new Map();
const rollButton = byId('combat-roll');
const potionButton=byId('combat-potion'),mpPotionButton=byId('combat-mp-potion');
const targetSwitch=byId('combat-target-switch'),cancelAimZone=byId('cancel-ground-aim');
let manualFoe=null,manualNext=0,manualPath=false,groundAim=null;
const autoPotions=new AutoPotionManager({inventory:loot,preferences:huntPreferences,use:useQuickPotion,retreat:retreatFromHunt});
const powerIdle=mountPowerIdle({
  snapshot:()=>({xp:progression.profile(heroRole).xp,gold:loot.wallet,message:!huntAnchor?byId('hint').textContent:null}),
  prepare(){
    if(!combat?.player.hp||carriage.active||regionTransit||returnChannel.channel){setStatus('請在野外開始掛機後使用省電模式。');return false;}
    if(!huntAnchor&&layout.isSafeArea(player.x,player.y)){setStatus('離開安全區後可開始省電掛機。');return false;}
    if(hudSettings.open)hudSettings.close();
    if(!huntAnchor)toggleHunt();
    if(!huntAnchor)return false;
    held.clear();joystick.cancel();clearGroundAim();
    return true;
  },
  changed(active){
    combat?.feedback.setImpactMode(active?'off':impactSettings.value);
    if(active){pickupFlights=[];townDust=null;}
    syncGlassMode();parkScene();requestFrame();
  },
});
const renderSettings=mountRenderSettings(byId('render-fps-cap'),byId('render-low-power'),localSave,{
  coarse:matchMedia('(pointer: coarse)').matches,
  onChange(){syncGlassMode();lastRenderFrame=-Infinity;requestFrame();},
});
function syncGlassMode(){
  document.documentElement.toggleAttribute('data-render-lite',renderSettings.lowPowerRender||powerIdle.active);
}
syncGlassMode();
for(const kind of ['hp','mp']){
  const input=byId('auto-potion-'+kind), output=byId('auto-potion-'+kind+'-value');
  input.value=huntPreferences.potions[kind];output.textContent=input.value+'%';
  input.addEventListener('input',()=>{huntPreferences.setPotion(kind,Number(input.value));output.textContent=input.value+'%';});
}
for(const key of ['empty','weight','resupply']){
  const input=byId('auto-return-'+key);input.checked=huntPreferences.potions[key];
  input.addEventListener('change',()=>huntPreferences.setPotion(key,input.checked));
}
for(const [kind,key] of [['hp','restockHp'],['mp','restockMp']]){
  const input=byId('auto-restock-'+kind);
  input.value=huntPreferences.potions[key];
  input.addEventListener('change',()=>{huntPreferences.setPotion(key,Number(input.value));input.value=huntPreferences.potions[key];});
}
let resupplyRun=null,lastResupplyAt=-Infinity;
const restButton = byId('combat-rest');
const prayerButton = byId('combat-prayer');
const respawnButton = byId('combat-respawn');
const deathDialog=byId('sanctuary-death');
let townSupplyReady=0;
const portraitHud=mountPortraitHud(scene.closest('.game'),{useSupply:usePortraitSupply,paintSkill:paintIcon,changed:requestFrame,
  modeChanged(){if(region){combatPanelKey='';updateCameraScale();requestFrame();}}});
const syncSkillBar=mountSkillBar(slot=>castSkill(slot),toggleAutoSkill,{
  start:startGroundAim,move:moveGroundAim,end:releaseGroundAim,cancel:clearGroundAim,
},portraitHud,slot=>skillBook.open(null,slot===tacticalSkillIndex?{tactical:true}:{supportSlot:slot-supportSkillStart}));
let portraitWorker = null;
const workerSpeech=byId('worker-speech');
let speakingWorker=null,workerSpeechTimer;
const held = new Set();
const joystick=mountHeroJoystick(byId('hero-joystick'),{surface:scene,changed:requestFrame,start(){
  if(!region||gameClock.paused||carriage.onBoard||combat?.player.hp===0||combat?.skills.rampageAt(gameClock.now())||
    document.querySelector('dialog[open]')||atlas.dataset.open==='true')return false;
  if(autoQuest||worldNavigation?.automatic)cancelAutoNavigation();
  if(huntAnchor&&!openWorldView)stopHunt();
  stopManualAttack();
  held.clear();pathJob=null;points=[];destination=null;autoPath=false;
  return true;
}});
const universalCooldowns=new Map();
mountTomeLibrary({loot,profileAt:()=>progression.profile(heroRole),safeAt:tomeSafety,
  beforeOpen:openAdventurePanel,
  refresh:refreshHeroLoadout,castSecret:castUniversalSecret,secretReadyAt:id=>universalCooldowns.get(id)??0,
});
const collectionBook=mountCollectionBook({loot,zoneAt:()=>region?.id,mapName:id=>getRegion(id)?.name??id,
  beforeOpen:openAdventurePanel,
  onRegister(){
    gameAudio.play('collectionTrophy');refreshHeroLoadout();
  },
  navigate(trophy,zone){
    if(!region||carriage.active||regionTransit||returnChannel.channel||(combat?.player.hp??townVitals?.hp)===0)return false;
    navigateQuest({event:'kill',label:trophy.name,match:{},route:{zone,tier:trophy.tier,trophyId:trophy.id}},{group:'side'});
    return true;
  },
});
addEventListener('storage',event=>{
  if(event.key!==accountKey||!loot.refreshCollection())return;
  collectionBook.updateBadge();
  if(region)refreshHeroLoadout();
});
const lootPane = mountLootPane({
  loot, combatAt: () => combat, profileAt:()=>progression.profile(heroRole),roleAt:()=>heroRole.id, openReset:()=>heroStats.open(true),openHandover:()=>handoverUI.open('celebration'), useTravelScroll, useAdventureSupply, learnManual, learnTome, timeAt:gameClock.now,beforeOpen:()=>{openAdventurePanel();fieldGuide?.advance('bag');},refreshScene:requestFrame, onEquipment:refreshHeroLoadout,
  openCollection:id=>collectionBook.open(id),openRewardBox:requestFrame,useCombatPotion:useQuickPotion,onPickup:(items,flights)=>{
    if(items.some(item=>item.id===currencyId))gameAudio.play('coins',145);
    if(!powerIdle.active&&!reducedMotion.matches){
      const at=gameClock.now();
      pickupFlights=[...pickupFlights,...flights.map(flight=>({...flight,at}))].slice(-28);
    }
  },getBookmarkPoint: currentBookmarkPoint, bookmarkMapName: id => getRegion(id)?.name ?? '未知地圖', walkToBookmark,
});
mountEquipmentSheet({loot,roleAt:()=>heroRole,profileAt:()=>progression.profile(heroRole),
  movement:displayMovement,
  beforeOpen:openAdventurePanel,
  onPresetApplied:id=>skillLoadouts.setPreset(heroRole,id==='pve'?'hunt':'boss'),
  onChanged:refreshHeroLoadout,openBag:()=>byId('loot-open').click(),
});
const propCache = new Map();
const capitalPropWarmup = new Map();
let capitalPropTask=false, capitalHasDrawn=false;
const staticDecorations=new WeakMap(), atmosphere=new BiomeAtmosphere(),renderBudget=new RenderBudget();
const scenePost=new ScenePostProcessing();

function sortedKey(x, y) {
  return x + ',' + y;
}

function hash(x, y, seed) {
  const value = Math.imul(x ^ seed, 0x85ebca6b) ^ Math.imul(y, 0xc2b2ae35);
  return (value ^ (value >>> 16)) >>> 0;
}

const valleyTrees = new Set(['valley-pine', 'valley-pine-young', 'valley-alder', 'valley-oak', 'valley-snag']);
const smallValleyProps = new Set(['valley-fern', 'valley-reeds', 'valley-sedge', 'valley-flowers',
  'valley-grass', 'valley-seedgrass', 'valley-pebbles']);
const groundDecals = new Set(['valley-pebbles', 'meadow-grass', 'valley-grass', 'valley-seedgrass',
  'valley-flowers', 'valley-garden', 'world-steppe-grass']);

const propSeed=(name,seed)=>seed&(name==='valley-ridge'||valleyTrees.has(name)?3:7);

function propSprite(name, seed) {
  seed=propSeed(name,seed);
  const key = name + ':' + seed;
  const saved = propCache.get(key);
  if (saved) {
    propCache.delete(key);
    propCache.set(key, saved);
    return saved;
  }
  const grass = name === 'meadow-grass' || name === 'dry-grass';
  const mountains = name === 'mountain';
  const ridge = name === 'valley-ridge';
  const tree = valleyTrees.has(name);
  const worldFrame = worldPropFrame(name);
  const highResolution = tree || (worldFrame?.[1] ?? 0) > 120 ? 2 : 3;
  const [width, height, footY] = worldFrame ?? (tree ? [272, 232, 204] : name === 'valley-reeds' ? [84, 74, 54] :
    smallValleyProps.has(name) ? [84, 62, 45] :
    ridge ? [272, 168, 150] : grass ? [48, 36, 27] : mountains ? [192, 184, 160] : [176, 144, 120]);
  const image = document.createElement('canvas');
  image.width = width * highResolution;
  image.height = height * highResolution;
  const scratch = image.getContext('2d');
  scratch.scale(highResolution, highResolution);
  const origin = [width / 2, footY];
  if (!paintWorldProp(scratch, name, ...origin, seed) && !paintValleyRock(scratch, name, ...origin, seed) &&
      !paintValleyFlora(scratch, name, ...origin, seed) &&
      !paintValleyDetail(scratch, name, ...origin)) {
    paintNature(scratch, name, ...origin, seed);
  }
  if (propCache.size >= 88) propCache.delete(propCache.keys().next().value);
  const item = { image, width, height, footY };
  propCache.set(key, item);
  return item;
}

function warmCapitalProp(key,prop,seed){
  capitalPropWarmup.set(key,{prop,seed});
  if(capitalPropTask)return;
  capitalPropTask=true;
  const schedule=()=>globalThis.requestIdleCallback?requestIdleCallback(warm,{timeout:85}):setTimeout(warm,16);
  function warm(deadline){
    if(region!==mainTown||document.hidden){
      capitalPropWarmup.clear();
      capitalPropTask=false;return;
    }
    const stop=performance.now()+Math.min(2,Math.max(.5,deadline?.timeRemaining?.()??2));
    do{
      const [id,item]=capitalPropWarmup.entries().next().value;
      capitalPropWarmup.delete(id);
      propSprite(item.prop,item.seed);
    }while(capitalPropWarmup.size&&performance.now()<stop);
    requestFrame();
    if(capitalPropWarmup.size)schedule();
    else capitalPropTask=false;
  }
  schedule();
}

function drawSprite({ prop, sx, sy, seed, submerged, sunlit }) {
  const key=prop+':'+propSeed(prop,seed);
  if(region===mainTown&&!propCache.has(key)){
    warmCapitalProp(key,prop,seed);
    return;
  }
  const { image, width, height, footY } = propSprite(prop, seed);
  if (submerged) ctx.globalAlpha = .33;
  if(sunlit&&!submerged)paintSunlitSprite(ctx,image,0,0,image.width,image.height,sx-width/2,sy-footY,width,height);
  else ctx.drawImage(image,sx-width/2,sy-footY,width,height);
  if (submerged) ctx.globalAlpha = 1;
}

function setStatus(text) {
  byId('hint').textContent = text;
  byId('status').textContent = text;
}

function createHarborView(town, local) {
  const ferry = town.portals.find(portal => portal.mode === 'ferry');
  if (!ferry) return null;
  const west = ferry.x < town.width / 2;
  const sea = { terrain: 'water', blocked: true, prop: null };
  return {
    west,
    getCell(x, y) {
      if (west ? x < 0 : x >= town.width) return sea;
      return local.getCell(x, y);
    },
  };
}

let deckLift=0;
function updateCameraScale() {
  if(region?.transit&&!region.transit.layover){
    scale=Math.min(width/552,height/392,1.12);return;
  }
  const narrow = width < 760;
  if (surveyingCapital) scale = Math.min(width / 1290, height / 810, .96);
  else if (region?.capital) scale = narrow ? .86 : .96;
  else scale = region?.design === 'valley' ? (narrow ? .88 : 1.06) : (narrow ? 1 : 1.3);
  if(portraitHud.matches&&region?.kind!=='settlement'&&!surveyingCapital)scale*=portraitBattleZoom;
}

function serviceLabel(npc){
  return (region===mainTown?{merchant:'雜貨商人',smith:'鐵匠鋪',healer:'煉金工坊',warehouse:'倉庫管理員'}[npc.id]:null)??shopName(npc);
}

function updateRouteButton() {
  routeButton.textContent = exitSelect.value.startsWith('npc-') ? '前往交談' :
    exitSelect.value.startsWith('waypoint-') ? '走到地標' :
      exitSelect.value.startsWith('encounter-') ? '前往遭遇' :
        exitSelect.value.endsWith('-trail') ? '前往蹤跡' : '走到出口';
}

const carriage=new CarriageSystem({world:getRegion,layoutAt:createLayout});
const questJournal=mountQuestJournal({guildEntry:key=>guildOrderEntry(key.split('/')[1]),openGuild:()=>guildUI.open('board'),enabled:Boolean(slotSession&&!sandbox),loot,catalog:lootItems,
  worldName:id=>getRegion(id)?.name,locate:questLandmarkReach,
  beforeOpen:openAdventurePanel,
  board:()=>navigateQuest({route:{zone:mainTown.id,npcId:'quest_board'}},{group:'daily'}),
  navigate:navigateQuest,
  afterClaim(reward){
    gameAudio.play('quest',150);refreshHeroLoadout();
  },
});
byId('quest-journal')?.addEventListener('close',()=>{requestFrame();});
if(slotSession&&!sandbox)visibleInterval(()=>{
  if(region)questJournal.refresh();
  smartGuide?.refresh();
  syncAutoQuest();
  if(!worldNavigation&&!autoQuest)paintMiniMapNavigation('');
  const guideDone=huntObjective?.guide==='scouts'&&smartGuide?.scoutsDone;
  const funded=huntObjective?.guide==='funds'&&loot.wallet>=firstGuideBookPrice();
  if((guideDone||funded)&&!combat?.skills.rampageAt(gameClock.now())){
    stopHunt();persistAdventure();requestFrame();
  }

},750);
byId('ancient-heroes-open').hidden=!slotSession;
byId('ancient-heroes-open').addEventListener('click',()=>ancientDialog.open());
const carriageHud=byId('carriage-hud'), carriageHp=byId('carriage-hp'), carriageNotice=byId('carriage-notice');
const carriageStage=scene.closest('.game');
const discountTransport=(fee,route)=>{
  const nation=worldBlockId(worldNumber(route?.to)!==null?route.to:route?.from);
  const discount=loot.civilizationStanding(nation).fare;
  return discountedFare(fee,1-(1-(activeResearch.fare??0))*(1-discount));
};
const traveler=()=>({alignment:hardStats().alignment,level:progression.level(heroRole),pass:loot.guildEffects.pass||loot.countItem('expedition_pass')>0});
const quoteRestriction=route=>route.kind==='carriage'&&!loot.unlockedStations.includes(route.to)?'locked':
  boardingRule(route.kind,route.to,traveler());
const transportFacility=kind=>layout?.facilities?.find(item=>item.kind===kind);
const carriageUI=mountCarriageUI({loot,world:getRegion,discount:discountTransport,rule:quoteRestriction,
  ready:kind=>{
    const npc=kind==='carriage'?layout?.station?.carter:transportFacility(kind)?.npc;
    return Boolean(npc&&!carriage.active&&!returnChannel.channel&&canTalkTo(npc,2));
  },board:boardTransport,walk(id){
    if(worldNavigation?.boarding){
      worldNavigation.walk=true;
      delete worldNavigation.boarding;
      followWorldNavigation();
    }else chooseCoreRoute(getRegion(id),null,null,true);
  }});
let stationToast=0,visibleCarriagePost=null,visibleTransportPosts=[],lastTravelHud=0;
const pendingTravelRewards=new Map();

function announceCarriage(text){
  setStatus(text);carriageNotice.textContent=text;carriageNotice.hidden=false;
  clearTimeout(stationToast);stationToast=setTimeout(()=>{carriageNotice.hidden=true;},3300);
}

function resetCarriageControls(){
  pathJob=null;
  stopHunt();stopManualAttack();clearGroundAim();clearReturnChannel();joystick.cancel();
  held.clear();points=[];step=destination=null;
}

function syncCarriageHud(){
  lastTravelHud=gameClock.now();
  const ride=carriage.current;
  carriageStage.dataset.carriage=carriage.onBoard?'aboard':ride?.mode??'';
  carriageHud.hidden=!ride&&!pendingTravelRewards.size;
  if(carriageHud.hidden)return;
  byId('carriage-retry').hidden=ride?ride.mode!=='reward':!pendingTravelRewards.size;
  byId('carriage-dismount').hidden=!ride;
  byId('travel-progress').hidden=!ride;
  if(!ride){
    carriageHud.dataset.mode='reward';carriageHp.hidden=true;
    byId('carriage-hud-title').textContent='護送謝禮待領';
    byId('carriage-hud-detail').textContent=pendingTravelRewards.size+' 筆 · 整理背包後可重試領取。';
    return;
  }
  const config=transportModes[ride.kind];
  carriageHud.dataset.mode=ride.mode;
  byId('travel-progress').value=ride.progress;
  carriageHp.hidden=!carriage.escort;
  byId('carriage-dismount').textContent=carriage.escort?'放棄護送':ride.mode==='waiting'?'返回登船口':
    ride.mode==='layover'?'在此下船':ride.leaveAtStop?'取消預約':config.leave;
  const count=combat?.escortRemaining??0;
  byId('carriage-hud-title').textContent=ride.mode==='ambush'?config.encounter:ride.mode==='reward'?'護送完成 · 謝禮待領':config.name;
  byId('carriage-hud-detail').textContent=carriage.escort?'剩餘敵人 '+count+' · 載具 '+Math.ceil(ride.cart.hp)+'／'+ride.cart.maxHp:
    ride.mode==='waiting'?'已登船 · '+Math.max(0,Math.ceil((ride.started-gameClock.now())/1000))+' 秒後出發':
    ride.mode==='layover'?'停靠 '+getRegion(ride.route.stop).name:
    '往 '+ride.goal.name+(ride.kind==='carriage'?' · 第 '+(ride.legIndex+1)+'／'+ride.legs.length+' 段':'')+
      (ride.leaveAtStop?' · 將在下一站離船':'');
  if(carriage.escort){carriageHp.max=ride.cart.maxHp;carriageHp.value=ride.cart.hp;}
}

function boardTransport(route,booking){
  const {from,kind}=route;
  const blocked=quoteRestriction(route);
  if(blocked)return blocked;
  if(region.id!==from||carriage.active)return 'busy';
  const cost=discountTransport(route.fare,route)+(kind==='ship'&&booking==='charter'?charterSurcharge:0);
  if(loot.wallet<cost)return 'funds';
  if(kind==='carriage')return departure(route,booking,cost);
  const facility=transportFacility(kind);
  if(!facility)return 'busy';
  return moveTo({...facility.pad,label:'登船口',waypoint:true,
    boarding:()=>{
      const result=departure(route,booking,cost);
      if(result!=='success'){
        if(worldNavigation?.automatic)retryAutoRoute(result);
        else announceCarriage(result==='funds'?'潮紋幣不足，未能登船。':'無法登船，請向領航員重新確認。');
      }
    },navigation:worldNavigation?.automatic})?'success':'road';
}

function departure(route,booking,cost){
  const {kind,from,to}=route;
  if(region.id!==from||combat?.player.hp===0||regionTransit||returnChannel.channel||combat?.skills.rampageAt(gameClock.now()))return 'busy';
  const blocked=quoteRestriction(route);
  if(blocked)return blocked;
  const now=gameClock.now(), pets=[...sceneSummons()];
  const ride=kind==='carriage'?carriage.start(from,to,now,pets):carriage.startVehicle(from,to,kind,booking,now,Date.now(),pets);
  if(!ride)return 'road';
  const fare=loot.payTravelFare(cost);
  if(fare!=='success'){carriage.cancel();return fare;}
  if(worldNavigation?.boarding?.to!==to)worldNavigation=null;
  else delete worldNavigation.boarding;
  resetCarriageControls();
  combat?.skills.cancelRole();
  if(ride.deck){
    ride.lastPort={region:from,at:transportFacility(kind).approach};
    setupRegion(ride.deck);
  }else setCarriagePlayer(ride.anchor);
  syncCarriageHud();requestFrame();return 'success';
}

function discoverCarriageStation(){
  if(carriage.active||!stationId(region.id)||!layout.station||loot.unlockedStations.includes(region.id))return;
  if(Math.hypot(player.x-layout.station.post.x,player.y-layout.station.post.y)>3)return;
  if(loot.unlockStation(region.id)==='success'){
    announceCarriage('已解鎖新驛站 · '+region.name);
    economySound('coins');
  }
}

function carriagePets(ride,now){
  if(!ride)return [];
  const {x:dx,y:dy}=facingVector(ride.facing);
  return ride.pets.filter(pet=>pet.hp&&pet.expires>now).map((pet,i)=>{
    const spacing=1.6+i*.66, side=i%2?.37:-.37;
    const point={x:ride.position.x-dx*spacing+dy*side,y:ride.position.y-dy*spacing-dx*side};
    return {...pet,...point,moving:true,aim:{x:dx,y:dy}};
  });
}

function restoreCarriagePets(ride,now){
  if(!combat)return;
  const pets=combat.skills.summons;
  for(const [i,pet] of ride.pets.filter(pet=>pet.hp&&pet.expires>now).entries()){
    if(pet.bonded||pet.kuman||pets.includes(pet))continue;
    const at=carriageLanding(layout,player,region.portals,pets)??player;
    Object.assign(pet,at,{moving:false,ready:Math.max(pet.ready,now+100+i*120)});
    pets.push(pet);
  }
}
function setCarriagePlayer(at){
  if(at)player={x:at.x,y:at.y};
  held.clear();points=[];step=destination=null;
  updatePlayerInterface();
}
function dockVehicle(ride,next,message){
  const plan=createLayout(next);
  const at=plan.facilities?.find(facility=>facility.kind===ride.kind)?.approach??next.spawn;
  setupRegion(next,at,plan);
  restoreCarriagePets(ride,gameClock.now());
  announceCarriage(message+' '+next.name);
}
function dismountCarriage(){
  const ride=carriage.current;
  if(!ride)return;
  const now=gameClock.now();
  if(ride.deck&&ride.mode==='waiting'){
    worldNavigation=null;carriage.cancel();
    dockVehicle(ride,ride.origin,'已離開甲板，船票已使用。返回');
  }else if(ride.deck&&carriage.onBoard){
    worldNavigation=null;carriage.requestLanding();
    if(ride.leaveAtStop&&(!ride.route.stop||ride.stopped&&ride.mode!=='layover'))
      announceCarriage('下一站是終點 '+ride.goal.name+'。');
  }else if(carriage.escort){
    const secured=ride.mode==='reward';
    if(secured&&loot.awardCarriageEscort(ride.id,ride.kind)!=='success'){
      pendingTravelRewards.set(ride.id,ride.kind);
    }
    worldNavigation=null;carriage.cancel();combat?.clearCarriageAmbush(now);
    if(ride.deck)dockVehicle(ride,ride.origin,'已離船，返回');
    announceCarriage(!secured?'已放棄本次護送。':pendingTravelRewards.has(ride.id)?
      '已安全離船，整理背包後可領取謝禮。':'已領取護送謝禮。');
  }else{
    const at=carriageLanding(layout,ride.position,region.portals,combat?.units.filter(mob=>mob.hp)??[]);
    if(!at){announceCarriage('此路段沒有安全落腳處，請稍候再跳車。');return;}
    worldNavigation=null;carriage.cancel();setCarriagePlayer(at);restoreCarriagePets(ride,now);
    announceCarriage('已跳下馬車。');
  }
  syncCarriageHud();flushCharacter();requestFrame();
}
byId('carriage-dismount').addEventListener('click',dismountCarriage);
byId('carriage-retry').addEventListener('click',()=>{
  if(carriage.escort)finishCarriageEscort(gameClock.now(),true);
  else for(const [id,kind] of pendingTravelRewards)claimTravelReward(id,kind);
});

function claimTravelReward(id,kind){
  if(loot.awardCarriageEscort(id,kind)==='success'){
    pendingTravelRewards.delete(id);
    announceCarriage(kind==='carriage'?'護送完成，已獲得 24 枚潮紋幣與驛站護送謝禮寶箱。':'護送謝禮已放入背包。');
  }else{
    pendingTravelRewards.set(id,kind);
    announceCarriage('護送完成，請整理背包後領取謝禮。');
  }
  syncCarriageHud();flushCharacter();
}

function finishCarriageEscort(now,retry=false){
  const escort=carriage.escort;
  if(!escort||(!retry&&escort.mode==='reward')||!combat)return;
  const outcome=carriage.resolve({alive:combat.escortRemaining,playerAlive:combat.player.hp,
    award:(id,kind)=>loot.awardCarriageEscort(id,kind),now});
  if(outcome?.type==='failure'){
    combat.clearCarriageAmbush(now);
    worldNavigation=null;
    if(escort.deck&&combat.player.hp)dockVehicle(escort,escort.origin,'護送失敗，已返回');
    else setCarriagePlayer(player);
    announceCarriage('護送失敗，載具無法繼續行駛。');
    flushCharacter();
  }else if(outcome?.type==='victory'){
    const ride=outcome.ride;
    ride.pets=[...combat.skills.summons];
    combat.skills.cancelRole();combat.clearCarriageAmbush(now);
    resetCarriageControls();setCarriagePlayer(ride.anchor);
    economySound('escort');
    announceCarriage(ride.kind==='carriage'?'伏兵已擊退，將繼續行駛。抵達目的地後領取謝禮。':'突襲已擊退，戰利品已入背包。');
  }else if(outcome?.type==='pending')announceCarriage('請整理背包後重試領取戰利品。');
  syncCarriageHud();if(outcome)requestFrame();
}

function advanceCarriage(now){
  if(!carriage.active)return;
  const result=carriage.update(now,progression.level(heroRole));
  if(!result){
    if(carriage.riding){
      player={...carriage.current.anchor};
      updatePlayerInterface();
    }
    if(now-lastTravelHud>=80)syncCarriageHud();
    return;
  }
  const {ride}=result;
  if(result.type==='dock'){
    if(result.region.id===ride.goal.id){
      loot.recordQuest({type:'arrival',zone:result.region.id,vehicle:ride.kind});
      if(ride.escorted&&ride.kind==='ship')loot.recordQuest({type:'escort'});
      finishQuestRide(ride,result.region);
      if(worldNavigation?.voyage&&result.region.id===worldNavigation.id&&ride.kind===worldNavigation.voyage)worldNavigation=null;
      if(['ship','airship'].includes(ride.kind)&&result.region!==mainTown){
        const church=sanctuarySite(result.region)?.respawnPoint;
        if(!autoQuest&&!worldNavigation?.grind&&church&&hardStats().alignment>=0&&smartGuide?.offer(church)&&worldNavigation?.automatic)
          worldNavigation.paused=true;
      }
    }
    dockVehicle(ride,result.region,'已抵達');
  }else if(result.type==='depart'){
    announceCarriage(transportModes[ride.kind].name+(ride.kind==='airship'?'已升空。':'已離港。'));
  }else if(result.type==='layover'){
    announceCarriage('中途停靠 · '+result.region.name);
  }else if(result.type==='cross'){
    setupRegion(result.leg.region,result.at,result.leg.layout);
    setStatus('商隊行經 '+result.leg.region.name+'。');
  }else if(result.type==='arrive'){
    setCarriagePlayer(result.at);restoreCarriagePets(ride,now);
    if(ride.escorted){loot.recordQuest({type:'escort'});claimTravelReward(ride.id,ride.kind);}
    else announceCarriage('商隊已抵達 '+ride.goal.name+' 驛站。');
    finishQuestRide(ride,ride.goal);
    flushCharacter();followWorldNavigation();
  }else if(result.type==='ambush'){
    const blocked=[...result.specs,...(combat?.units.filter(mob=>mob.hp)??[])];
    const at=carriageLanding(layout,ride.position,region.portals,blocked,point=>!layout.isSafeArea(point.x,point.y))??ride.anchor;
    setCarriagePlayer(at);restoreCarriagePets(ride,now);
    if(combat?.startCarriageAmbush(result.specs,carriage.ally,player,now)){
      announceCarriage(transportModes[ride.kind].encounter+'！擊退敵人並保護載具。');
      if(worldNavigation?.automatic)startPatrol(player,{goal:{event:'escort-combat'}});
    }else{
      carriage.cancel();worldNavigation=null;
      if(ride.deck)dockVehicle(ride,ride.origin,'遇襲未能開始，已返回');
      else announceCarriage('伏擊未能開始，已安全下車。');
    }
  }
  syncCarriageHud();
}

function startTower(floor){
  if(combat?.skills.rampageAt(gameClock.now()))return false;
  if(towerRun||region!==mainTown||sandbox||!slotSession||!townVitals?.hp||regionTransit||carriage.active||
    returnChannel.channel||!Number.isInteger(floor)||floor<1||floor>Math.min(trialFloors,loot.trialTower.highestFloor+1))return false;
  const arena=trialArena(floor);
  if(autoQuest)cancelAutoQuest();
  worldNavigation=null;
  towerRun={floor,targets:arena.targets,deadline:performance.now()+trialTimeMs,
    origin:{region,layout,point:{...player},hp:townVitals.hp,mp:townVitals.mp}};
  setupRegion(arena.region,arena.region.spawn,arena.layout,false,true);
  towerUI.update(floor,trialTimeMs/1000,arena.targets.length);
  setStatus('試煉開始。可使用 AUTO 自動戰鬥。');
  requestFrame();
  return true;
}

function finishTower(outcome){
  if(!towerRun)return;
  const {floor,origin}=towerRun;
  const result=outcome==='clear'?loot.clearTrialFloor(floor):null;
  if(result?.status==='already')loot.recordTrialReplay(floor);
  const message=outcome==='clear'?
    (result.status==='success'?'第 '+floor+' 層首通 · 獎勵已發放。':
      result.status==='already'?'第 '+floor+' 層已通關。':'通關獎勵未能存檔，請重新挑戰此層。'):
    outcome==='timeout'?'60 秒時限已到。':outcome==='defeated'?'試煉挑戰失敗。':'已退出試煉。';
  towerRun=null;worldNavigation=null;
  powerIdle.close();
  setupRegion(origin.region,origin.point,origin.layout,false,false,{hp:origin.hp,mp:origin.mp});
  towerUI.update(0);
  towerUI.open(message);
  setStatus(message);
  requestFrame();
}

function enterRift(gate){
  const now=gameClock.now();
  if(!gate||riftRun||towerRun||sandbox||regionTransit||carriage.active||returnChannel.channel||!combat?.player.hp||
    layout.isSafeArea(player.x,player.y)||combat.skills.rampageAt(now)||combat.regionalEvents.rift(now)!==gate||
    Math.hypot(gate.x-player.x,gate.y-player.y)>2.05)return false;
  const {region:chamber,layout:board,targets}=secretRiftArena(region,combat.player.level,createLayout);
  if(autoQuest)cancelAutoQuest();
  worldNavigation=null;
  combat.regionalEvents.consumeRift(now);
  loot.clearRiftDrops(chamber.id);
  riftRun={targets,until:performance.now()+riftTimeMs,origin:{region,layout,point:{...player},combat,
    hp:combat.player.hp,mp:combat.skills.mp}};
  setupRegion(chamber,chamber.spawn,board,false,false,riftRun.origin);
  combat.protectArrival(now);
  syncRiftButton(performance.now());setStatus('黃金秘境 · 45 秒內獵取秘寶');
  showBossAnnouncement('黃金秘境 · 45 秒內獵取秘寶');
  requestFrame();
  return true;
}

function finishRift(message){
  if(!riftRun)return;
  const {origin}=riftRun;
  if(combat?.player.hp)lootPane.tick(gameClock.now(),region.id,displayedPlayer(gameClock.now()),true);
  loot.clearRiftDrops(region.id);
  riftRun=null;
  powerIdle.close();worldNavigation=null;
  setupRegion(origin.region,origin.point,origin.layout,false,false,origin);
  combat?.refreshStats();combat?.protectArrival(gameClock.now());
  syncRiftButton(performance.now());setStatus(message);requestFrame();
}

function syncRiftButton(realNow){
  riftButton.hidden=!riftRun;
  if(!riftRun)return;
  const text='秘境 '+Math.max(0,Math.ceil((riftRun.until-realNow)/1000))+' 秒 · 離開';
  if(riftButton.textContent!==text)riftButton.textContent=text;
}

function useRegionSite(prop){
  if(!combat||combat.player.hp<=0)return;
  const point=displayedPlayer(gameClock.now());
  const use=()=>{
    if(prop.kind==='rift'){
      if(!enterRift(prop))setStatus('裂隙已關閉或距離太遠。');
    }else{
      const result=combat?.interactRegional(prop,displayedPlayer(gameClock.now()),gameClock.now());
      if(result?.status==='success'){
        if(prop.kind==='pylon')setStatus('攻擊元素晶柱。');
        else flushCharacter();
      }else setStatus(({claimed:'今日已啟動這個機關。',busy:'冷卻中或施法中，請稍候。',cooldown:'晶柱正在重新凝聚。',range:'請靠近機關。',storage:'機關獎勵暫時無法儲存。'})[result?.status]??'目前無法啟動。');
    }
    requestFrame();
  };
  stopHunt();stopManualAttack();
  if(Math.hypot(point.x-prop.x,point.y-prop.y)<=1.85&&traceWalkable(layout,point,prop))use();
  else moveTo({...prop,label:prop.name,waypoint:true,boarding:use,
    arriveEarly:at=>Math.hypot(at.x-prop.x,at.y-prop.y)<=1.75&&traceWalkable(layout,at,prop)});
}

function createSceneCombat(next,nextLayout,entering,vitals,prepared=false){
  return createCombat(next,nextLayout,entering,sandbox||next.trial||next.secretRift?null:bossRegistry,loot,heroRole,progression,skillLoadouts.combatBar,
    {strainByRole,taoistBond:next.trial||next.secretRift?undefined:taoistBond,kumanBond:next.trial||next.secretRift?undefined:kumanBond,heroFacing:summonFacing,zoneManager,allowHostileTarget:huntAllowsBoss,rage:rageGauge,autoRage:()=>rageAllowed(displayedPlayer(gameClock.now()))&&huntPreferences.autoRage,impactMode:powerIdle.active?'off':impactSettings.value,participantId:loot.tradeOwner??'local-player',onBossRespawn:mob=>{
      if(region!==next)return;
      if(mob.coreSlot)announceBoss(mob.coreSlot);
      else showBossAnnouncement(mob.name+' 已在 '+next.name+' 重生',mob.tier===MonsterTier.WORLD_BOSS);
    },
      onWorldSettlement(mob,rows){
        lastWorldResult=rows;
        const local=rows.find(row=>row.id===(loot.tradeOwner??'local-player'));
        showBossAnnouncement(mob.name+' 已被擊敗'+(local?.delivered?' · 個人戰利品箱已入背包':''),true);
        flushCharacter();
      },
      onTreasure(){gameAudio.play('legendary',150);showBossAnnouncement('潮紋秘寶獸現身 · 25 秒內追上牠');},
      onDeath:recordDeath,
      regional:sandbox||next.trial?null:regionalPlayer,
      onRegionalSignal(kind,message){
        setStatus(message);showBossAnnouncement(message);gameAudio.play(kind==='rift'?'legendary':'quest',170);
      },
      ancientField:slotSession&&!sandbox&&!next.trial&&!next.secretRift?{read:()=>slotSession.ancientOnExpedition?null:slotSession.ancient,write:(id,change)=>{
        try{return slotSession.ancientBattle(id,change);}catch{return false;}
      }}:null,
      alliesAt:()=>carriage.ally?[carriage.ally]:[],initialHp:vitals?Math.floor(vitals.hp):undefined,initialMp:vitals?.mp,onLevel(){gameAudio.play('level',300);flushCharacter();},
      preparedPopulation:next.borders&&!sandbox?wildlifePopulation(next,nextLayout):null,bindRage:!prepared,
      sandbox:sandbox?.options(entering)??(next.trial?{targets:towerRun.targets}:next.secretRift?{targets:riftRun.targets}:null)});
}

function prepareBorderBattle(next,nextLayout){
  if(!borderBattles.has(nextLayout))borderBattles.set(nextLayout,createSceneCombat(next,nextLayout,gameClock.now(),null,true));
}

function setupRegion(next,at=next.spawn,nextLayout=worldChunks.load(next),startNearBoss=false,revive=false,resumeVitals=null,{continuousWalk=false}={}){
  combat?.skills.endRampage();
  rampageScene=rampagePathKey=rampagePathTarget=null;
  wasAutoBeforeFrenzy=false;syncHuntButton();
  const previousCombat=combat;
  const reported=resumeVitals??(combat?{hp:combat.player.hp,mp:combat.skills.mp}:townVitals);
  const vitals=revive?null:reported;
  clearReturnChannel();
  pathJob=confirmedWorldBoss=null;deckLift=0;
  if(!next.trial&&!next.secretRift)zoneManager.enter(next);
  clearTimeout(streetTimer);
  streetTimer = undefined;
  visibleNpcs = [];
  portraitWorker = null;
  clearWorkerSpeech();
  if (npcDialog.open) npcDialog.close();
  if(!continuousWalk)stopHunt();
  region = next;
  scene.closest('.game').dataset.relicCivilization=legacyWorldBlockId(next.id);
  layout = nextLayout;
  if(Number.isFinite(next.worldX))worldChunks.remember(next,nextLayout);
  if(!sandbox)worldChunks.prefetch(next,getRegion,prepareBorderBattle);
  gameAudio.enter(region);lastWagonSound=null;
  refreshAccountShortcuts();
  atmosphere.enter(region);
  fieldNpcs=[];fieldEventKey='';
  if(next.kind==='field')refreshFieldNpcs(loot.now());
  openWorldView=sandbox?null:worldChunks.groundFor(region,layout,getRegion);
  if(openWorldView===layout)openWorldView=null;
  if(!region.transit&&!next.secretRift)primeCoreGround(openWorldView??layout,region);
  districtView = openWorldView??(sandbox||next.secretRift?null:createDistrictView(region, layout));
  harborView = createHarborView(region, layout);
  surveyingCapital = false;
  capitalOverview.hidden = !next.capital;
  workerRoster.hidden = !layout.workers.length;
  capitalOverview.setAttribute('aria-pressed', 'false');
  capitalOverview.textContent = '城防全景';
  updateCameraScale();
  const entering=gameClock.now(), profile=progression.profile(heroRole);
  combat=resumeVitals?.region===next&&resumeVitals?.combat?resumeVitals.combat:
    next.kind==='settlement'?null:(continuousWalk?borderBattles.get(layout):null)??createSceneCombat(next,nextLayout,entering,vitals);
  if(combat&&openWorldView)borderBattles.set(layout,combat);
  if(continuousWalk&&previousCombat&&combat){
    combat.enterFromBorder(previousCombat,at,entering);
    huntFoe=forceAutoBossTarget=null;
    patrolBoss=bossWasEngaged=false;bossDodgeUntil=bossDodgeRetry=0;
    missedHuntTargets.clear();avoidAreas=[];huntNext=patrolIndex=0;
    if(huntAnchor){huntAnchor={...at};if(huntObjective?.goal?.route?.zone!==next.id)huntObjective=null;}
  }
  byId('bounty-open').hidden=Boolean(sandbox);
  updateEncounterHud([],player,entering);
  updateTargetBar?.(null);
  townVitals=combat?null:{hp:Math.min(profile.maxHp,vitals?.hp??profile.maxHp),mp:Math.min(profile.maxMp,vitals?.mp??profile.maxMp),
    maxHp:profile.maxHp,maxMp:profile.maxMp,stamp:entering};
  nextGuardHit=entering+2500;
  rivalButton.hidden=Boolean(sandbox||next.trial||next.secretRift||!combat||!next.core);
  pickupFlights=[];
  heroPrayerAt=-Infinity;
  if(!continuousWalk){locomotion.reset();gaitPose=null;joystick.cancel();}
  townDust=null;tpDustUntil=processionPaperUntil=0;procession.reset();
  stopManualAttack();clearGroundAim();
  const trialTrail = startNearBoss === 'world' ? combat?.worldTarget :
    startNearBoss === 'grand' ? combat?.grandTarget : startNearBoss ? combat?.bossTarget : null;
  if (trialTrail) at = trialTrail;
  const legal=zoneManager.permitsSanctuaryEntry(layout,at,hardStats().alignment);
  const initial=legal&&!layout.getCell(at.x,at.y).blocked?at:
    !legal&&layout.sanctuary?layout.sanctuary.entry:next.spawn;
  player = { x: initial.x, y: initial.y };
  if(!combat)updateTownFollowers(player,entering,profile,true);
  bossOption = grandOption = worldOption = null;
  combatPanel.hidden = !combat;
  refreshNameplate();
  syncPlayerHud(heroRole,profile,combat?.player.hp??Math.floor(townVitals?.hp??profile.maxHp),
    combat?.skills.mp??Math.floor(townVitals?.mp??profile.maxMp));
  if(!combat)byId('combat-log').textContent=layout.isSafeArea(player.x,player.y)?'安全區・'+safeAreaLabel(player):'';
  combatPanelKey = '';
  visibleMonsters = [];paintedRegionEvents=[];
  points = [];
  step = null;
  destination = null;
  currentMini = '';
  gates = new Map(region.portals.filter(portal=>!openWorldView||portal.mode!=='boundary').map(portal => [sortedKey(portal.x, portal.y), portal]));
  landmarks = new Map(region.landmarks.map(mark => [sortedKey(mark.x, mark.y), mark]));
  const zoneName=byId('region-name');
  zoneName.textContent=zoneName.title=region.name;
  updateMiniMapLevel(byId('minimap-level'),region,dangerFor(region));
  byId('region-detail').textContent=region.core?coreZoneLabel(region):region.design === 'valley' ? '河谷探索 · '+region.name :
    regionLabel(region) + ' · ' + region.width + ' × ' + region.height + ' 格';
  const exits = region.portals.map((portal, index) => new Option(portal.label ?? getRegion(portal.to).name, index));
  if (layout.waypoints?.length) {
    const targets = document.createElement('optgroup');
    targets.label = region.kind === 'settlement' ? '城鎮地標' : '谷內地標';
    targets.append(...layout.waypoints.map((point, index) => new Option(point.label, 'waypoint-' + index)));
    const roads = document.createElement('optgroup');
    roads.label = '跨區道路';
    roads.append(...exits);
    exitSelect.replaceChildren(targets, roads);
    exitSelect.value = 'waypoint-0';
  } else exitSelect.replaceChildren(...exits);
  if (combat?.targets.length) {
    const encounters = document.createElement('optgroup');
    encounters.label = '怪物分布';
    encounters.append(...combat.targets.map((point, index) => new Option(point.label, 'encounter-' + index)));
    bossOption = new Option('地圖首領蹤跡', 'boss-trail');
    bossOption.disabled = !combat.bossTarget;
    grandOption = new Option('地區首領蹤跡', 'grand-trail');
    grandOption.disabled = !combat.grandTarget;
    grandOption.hidden = !combat.grandTarget && !combat.grandSeconds;
    worldOption = new Option('世界首領蹤跡', 'world-trail');
    worldOption.disabled = !combat.worldTarget;
    worldOption.hidden = !combat.worldTarget && !combat.worldSeconds;
    encounters.append(bossOption, grandOption, worldOption);
    exitSelect.append(encounters);
    if (trialTrail) exitSelect.value = typeof startNearBoss === 'string' ? startNearBoss + '-trail' : 'boss-trail';
    else if (!layout.waypoints?.length) exitSelect.value = 'encounter-0';
  }
  if (layout.npcs.length) {
    const people = document.createElement('optgroup');
    people.label = '城鎮人物';
    people.append(...layout.npcs.map(npc => new Option((serviceLabel(npc)||npc.title) + '・' + npc.name, 'npc-' + npc.id)));
    exitSelect.append(people);
  }
  updateRouteButton();
  setStatus(defaultHint);
  updatePlayerInterface();
  renderAtlas();
  if(region.id==='core-bamboo')fieldGuide?.advance('zone');
  if(!region.transit&&!next.secretRift){loot.recordQuest({type:'visit',zone:region.id});questJournal.refresh();}
  if(continuousWalk)saveAfterBorder();else persistAdventure();
  requestFrame();
  if(!regionTransit&&worldNavigation)queueMicrotask(followWorldNavigation);
}

function isFieldBoundary(portal) {
  return region.kind === 'field' && portal.mode === 'road' && getRegion(portal.to).kind === 'field';
}

function followPortal(portal) {
  if(carriage.active||combat?.skills.rampageAt(gameClock.now()))return;
  const next = getRegion(portal.to);
  if(!next)return;
  if(openWorldView&&portal.mode==='boundary'){moveTo(openBorderTarget(region,portal));return;}
  if (isFieldBoundary(portal)) {
    const counterpart = next.portals.find(candidate => candidate.to === region.id);
    const dx = next.originX - region.originX, dy = next.originY - region.originY;
    points = [
      { x: dx + counterpart.x, y: dy + counterpart.y },
      { x: dx + portal.toX, y: dy + portal.toY },
    ];
    requestFrame();
    return;
  }
  if(['portal','landbridge','frontier'].includes(portal.mode)){transitTo(next,{x:portal.toX,y:portal.toY},worldChunks.load(next),
    (portal.mode==='landbridge'?'走過陸橋 · ':'')+'已抵達 '+next.name);return;}
  held.clear();
  setupRegion(next,{x:portal.toX,y:portal.toY});
  setStatus('已抵達 '+next.name);
}

function crossBoundary() {
  if(combat?.skills.rampageAt(gameClock.now()))return false;
  if (!districtView) return false;
  const owner = districtView.owner(player.x, player.y);
  if (!owner || owner === region) return false;
  const at = districtView.local(owner, player.x, player.y);
  const remaining = points.map(point => districtView.local(owner, point.x, point.y));
  const nextLayout = districtView.layoutFor(owner);
  const oldRegion=region, waypoint=destination;
  const open=Boolean(openWorldView);
  setupRegion(owner,at,nextLayout,false,false,null,{continuousWalk:open});
  points=remaining;
  if(open){
    destination=waypoint&&!waypoint.navigation?rebaseWorldPoint(waypoint,oldRegion,owner):null;
    const banner=byId('world-border-banner');clearTimeout(borderBannerTimer);
    paintWorldBorder(banner,owner);borderBannerTimer=setTimeout(()=>{banner.hidden=true;},2600);
  }
  setStatus('已抵達 ' + owner.name);
  return true;
}

function updatePlayerInterface() {
  byId('coordinates').textContent = player.x + ' · ' + player.y;
  const gate = gates.get(sortedKey(player.x, player.y));
  nearExit.hidden = !gate;
  if (gate) nearExit.textContent = gate.label;
}

function heightAt(x, y) {
  const terrain = (districtView ?? layout).getHeight(x, y);
  const owner = districtView ? districtView.owner(x, y) : region;
  if (owner?.design !== 'valley') return terrain;
  const center = valleyBridgeCenter(owner);
  return terrain + valleyBridgeLift(x - center.x, y - center.y);
}

function valleyBridgeCenter(owner) {
  return {
    x: owner.spawn.x + owner.originX - region.originX,
    y: owner.spawn.y + owner.originY - region.originY + VALLEY_BRIDGE.y,
  };
}

function viewCamera(camera){
  return sceneProjection(camera,{width,height,scale,lift:deckLift,heightAt});
}

function project(x,y,camera,height=heightAt(x,y)){return isoTilemap.worldToScreen(x,y,camera.projection??viewCamera(camera),height);}
function unproject(sx,sy,camera){return isoTilemap.screenToWorld(sx,sy,camera.projection??viewCamera(camera),heightAt);}

function displayedPlayer(now) {
  if(carriage.riding)return carriage.current.position;
  if (!step) return player;
  const fraction=step.locomotion?step.progress:Math.max(0,Math.min(1,(now-step.began)/step.duration));
  return {
    x: player.x + (step.x - player.x) * fraction,
    y: player.y + (step.y - player.y) * fraction,
  };
}
function sceneSummons(){
  return combat?.skills.summons??(heroRole.id==='taoist'?taoistBond.pets:heroRole.id==='hexer'?kumanBond.pets:[]);
}

function townFollowersActive(){
  return !combat&&townVitals?.hp&&(heroRole.id==='taoist'||heroRole.id==='hexer'&&loot.skillProgress(heroRole.id,kumanPassive.id).rank>0);
}

function updateTownFollowers(hero,now,profile,place=false){
  const dt=Math.min(80,Math.max(0,now-townFollowerTime));
  townFollowerTime=now;
  if(!townFollowersActive())return;
  const facing=summonFacing(),alignment=hardStats().alignment;
  const clear=(from,to)=>traceWalkable(layout,from,to,(x,y)=>
    zoneManager.permitsSanctuaryEntry(layout,{x,y},alignment));
  const owner={profile,maxHp:townVitals.maxHp,level:profile.level};
  if(heroRole.id==='hexer'){
    pruneKuman(kumanBond,now);
    for(const pet of kumanBond.pets)followKuman(pet,hero,facing,dt,clear,place);
    advanceKumanSummon(kumanBond,hero,now,{facing,clear,player:owner});
    return;
  }
  const {pets}=taoistBond;
  for(let i=pets.length-1;i>=0;i--){
    if(!pets[i].hp||pets[i].expires<=now)pets.splice(i,1);
  }
  for(const [index,pet] of pets.entries()){
    const goal=taoistFormationPoint(hero,facing,index,clear);
    if(place)placeTaoistFollower(pet,goal,facing,now);
    else advanceTaoistHop(pet,goal,facing,now,clear);
  }
  advanceTaoistSummon(taoistBond,hero,now,{facing,clear,basePower:heroRole.power,player:owner});
}

function displayMovement(profile,now=gameClock.now()){
  const load=loot.load.state;
  const slow=combat?.skills.afflictions.value('slow',now)??0;
  const stages=combat?.skills.speedStages(now)??0;
  return {factor:movementFactor(profile,load,slow,stages,combat?.battleTempo(now).move??
    (regionalPlayer.blessing?.until>now?regionalPlayer.blessing.speed??0:0)),recovery:movementLoad[load].recovery};
}

function drawGateway(node,now) {
  const { gate, sx, sy, seed } = node;
  if(gate.mode==='portal'){
    paintFieldRune(ctx,sx,sy,'harbor',now);
    paintSceneSprite(ctx,'portal',sx,sy+5,84,84);
  }else if(gate.mode==='ferry')paintSceneSprite(ctx,'dock',sx,sy+4,77,49);
  else if(gate.mode==='stairs')drawSprite({prop:'world-stairs',sx,sy,seed});
  else paintSceneSprite(ctx,'signpost',sx-12,sy+3,39,42,{flip:Boolean(seed&1)});
}

function drawExplorer(sx,sy,now,seed,gait){
  const stride=gait?.stride??0,walking=Boolean(now&&Math.abs(stride)>.16);
  const heading=gait?.heading<0?40:8;
  const role=getHeroRole(['mage','archer','priest'][(seed>>>0)%3]);
  paintHero(ctx,role,sx,sy,{action:walking?'walk':'idle',frame:walking?Math.floor((now+seed%170)/175)%4:0,
    facing:heading,scale:.62,marker:false,time:now,reduced:true});
}

function pedestrianAt([a,b],index,now){
  const dx=b.x-a.x,dy=b.y-a.y,distance=Math.abs(dx)+Math.abs(dy);
  const progress=(now/880+index*1.35+1)%(2*distance);
  const forward=progress<distance,phase=(forward?progress:2*distance-progress)/distance;
  return {x:a.x+dx*phase,y:a.y+dy*phase,phase,heading:Math.sign(dx+dy)*(forward?1:-1)};
}

function nearProcessionListeners(at,now){
  const close=npc=>!npc.hostile&&Math.hypot(npc.x-at.x,npc.y-at.y)<=5.5;
  const time=reducedMotion.matches?0:now;
  return layout.npcs.some(close)||fieldNpcs.some(close)||
    (layout.walks??[]).some((walk,index)=>close(pedestrianAt(walk,index,time)));
}

function battleEffects(){
  let vfx=battleVFX.get(combat);
  if(!vfx){vfx=new VFXManager();battleVFX.set(combat,vfx);}
  return vfx;
}

function placePedestrians(foreground, camera, now, width, height,view) {
  const time = reducedMotion.matches || surveyingCapital ? 0 : now;
  for (const [index, route] of (layout.walks ?? []).entries()) {
    const at=pedestrianAt(route,index,time);
    const [sx,sy]=project(at.x,at.y,camera);
    if (sx < -12 || sx > width + 12 || sy < 0 || sy > height + 34) continue;
    if(view&&time)atmosphere.track('walker-'+index,at,layout,now,view);
    const gait = { heading:at.heading,stride:time?Math.sin(at.phase*Math.PI*3)*1.8:0 };
    foreground.push({ prop: 'capital-citizen', seed: index + 3, sx, sy, gait });
  }
}

function addLighting(foreground, w, h) {
  const underground = region.kind === 'dungeon';
  for (const { prop, sx, sy } of foreground) {
    const torch = prop === 'torch' || prop === 'world-torch';
    if (!torch && prop !== 'crystal' && prop !== 'world-ice-crystal') continue;
    if (sy < -50 || sy > h + 50) continue;
    const radius = torch ? 48 : 25;
    const color = torch ? '246,179,83' : '132,199,207';
    ctx.save();
    ctx.translate(sx, sy - 7);
    ctx.scale(1, .50);
    const pool = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
    pool.addColorStop(0, 'rgba(' + color + ',' + (underground ? .24 : .12) + ')');
    pool.addColorStop(1, 'rgba(' + color + ',0)');
    ctx.fillStyle = pool;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }
  const wash = ctx.createLinearGradient(0, 0, w * .34, h);
  wash.addColorStop(0, underground ? '#7c9caa20' : '#eace8a1a');
  wash.addColorStop(.56, '#70859400');
  wash.addColorStop(1, underground ? '#1016234b' : '#28233336');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
}

function groundCover(owner, cell, seed, x, y) {
  if ('cover' in cell) return cell.cover;
  if (owner.kind === 'dungeon' || cell.prop || cell.bridge || cell.blocked) return null;
  const chance = (seed >>> 24) / 256;
  const cluster = Math.sin(x * .32 + y * .21 + owner.district) * Math.cos(x * .19 - y * .29);
  const theme = owner.theme;
  if ((theme === 'forest' || theme === 'jungle') && cell.terrain === 'forest' && chance < .20 + cluster * .14) {
    return 'valley-fern';
  }
  if ((theme === 'marsh' || theme === 'swamp') && cell.terrain === 'swamp' && chance < .08 + cluster * .065) {
    return 'valley-sedge';
  }
  if ((theme === 'desert' || theme === 'coast') && cell.terrain === 'sand' && chance < .034) return 'world-steppe-grass';
  if (cell.terrain === 'grass' || cell.terrain === 'valley-meadow') {
    const coverage = theme === 'steppe' ? .30 : .18;
    if (chance < coverage + cluster * coverage * .63) {
      if (theme === 'steppe') return 'world-steppe-grass';
      return cluster > .46 && chance < .06 ? 'valley-flowers' : 'valley-grass';
    }
  }
  return null;
}


function* renderTiles(sceneLayout,bounds,includeWater,shownRegions){
  const {fromX,fromY,toX,toY}=bounds;
  if(!region.core){
    for(let y=fromY;y<=toY;y++)for(let x=fromX;x<=toX;x++){
      const owner=districtView?districtView.owner(x,y):region;
      if(owner)yield {x,y,owner,cell:sceneLayout.getCell(x,y)};
    }
    return;
  }
  for(const owner of shownRegions){
    const mapLayout=openWorldView?.layoutFor(owner)??sceneLayout;
    const {x:ox,y:oy}=openWorldView?.offset(owner)??{x:0,y:0};
    const local=translatedBounds(bounds,ox,oy,owner.width,owner.height);
    let index=staticDecorations.get(mapLayout);
    if(!index){index=new Map();staticDecorations.set(mapLayout,index);}
    const side=8,columns=Math.ceil(owner.width/side);
    for(let cy=Math.floor(local.fromY/side);cy<=Math.floor(local.toY/side);cy++){
      for(let cx=Math.floor(local.fromX/side);cx<=Math.floor(local.toX/side);cx++){
        const key=cy*columns+cx;
        let chunk=index.get(key);
        if(!chunk){
          chunk={props:[],water:[]};
          for(let y=cy*side;y<Math.min(owner.height,(cy+1)*side);y++)for(let x=cx*side;x<Math.min(owner.width,(cx+1)*side);x++){
            const cell=mapLayout.getCell(x,y),seed=hash(x,y,owner.seed);
            const gate=owner.portals.find(exit=>exit.mode!=='boundary'&&exit.x===x&&exit.y===y);
            const mark=owner.landmarks.find(mark=>mark.x===x&&mark.y===y);
            const cover=!gate&&!mark&&groundCover(owner,cell,seed,x,y);
            const surface=(seed&3)===0&&['water','shallow-water','lava'].includes(cell.terrain);
            if(cell.npc||cell.bridge||cell.prop||cover||gate||mark||surface)
              chunk.props.push({x,y,owner,cell,seed,cover,gate,mark,surface});
            else if(isWaterSurface(cell))chunk.water.push({x,y,owner,cell,seed,waterOnly:true});
          }
          index.set(key,chunk);
        }
        const inBounds=tile=>tile.x>=local.fromX&&tile.x<=local.toX&&tile.y>=local.fromY&&tile.y<=local.toY;
        for(const tile of chunk.props)if(inBounds(tile))yield owner===region?tile:{...tile,x:tile.x+ox,y:tile.y+oy};
        if(includeWater)for(const tile of chunk.water)if(inBounds(tile))yield owner===region?tile:{...tile,x:tile.x+ox,y:tile.y+oy};
      }
    }
  }
}

function paintOpenWorldGround(camera,bounds,viewport,shownRegions){
  let painted=false;
  for(const owner of shownRegions){
    const {x,y}=openWorldView.offset(owner);
    const local=translatedBounds(bounds,x,y,owner.width,owner.height);
    if(local.fromX>local.toX||local.fromY>local.toY)continue;
    const mapLayout=openWorldView.layoutFor(owner), origin=project(x,y,camera,0);
    ctx.save();ctx.beginPath();
    for(const [index,[dx,dy]] of [[-.53,-.53],[owner.width-.47,-.53],[owner.width-.47,owner.height-.47],[-.53,owner.height-.47]].entries()){
      const [sx,sy]=project(x+dx,y+dy,camera,0);
      if(index===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
    }
    ctx.closePath();ctx.clip();
    painted=paintCoreGround(ctx,worldChunks.groundFor(owner,mapLayout,getRegion),local,origin,viewport,owner)||painted;
    ctx.restore();
  }
  return painted;
}

function drawScene(now) {
  visibleNpcs = [];
  visibleMonsters=[];
  ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = region.core?'low':'high';
  const w = width / scale, h = height / scale;
  const battleText=portraitHud.matches?portraitBattleText:1;
  const fixedMonsterBar=portraitHud.matches?scale:0;
  const coldCapital=region===mainTown&&!capitalHasDrawn;
  const quiet=powerIdle.active,lowPower=quiet||renderSettings.lowPowerRender||coldCapital;
  setLowPowerEffects(ctx,lowPower);
  const core=Boolean(region.core), visualTime=quiet||reducedMotion.matches?0:now;
  const sailing=region.transit&&!region.transit.layover;
  const vesselMotion=sailing?vehicleMotion(carriage.current,visualTime):null;
  deckLift=vesselMotion?.bob??0;
  const daylight=daylightAt(Date.now()),block=legacyWorldBlockId(region.id);
  scenePost.begin({w,h,quality:renderBudget.quality,lowPower,quiet,visualTime});
  const film=scenePost.active&&!region.transit;
  setEnvironmentLight(ctx,film?.16+daylight*.49:0,renderBudget.quality);
  const hitPulse=scenePost.damagePulse(combat,now);
  const lighting=daylight<.45?'night':'day';
  if(core&&scene.dataset.light!==lighting)scene.dataset.light=lighting;
  ctx.fillStyle=core?'#254757':region.kind==='dungeon'?'#252427':sceneColors[region.theme]??'#25322b';
  ctx.fillRect(0, 0, w, h);
  const explorer = displayedPlayer(now);
  const heroOutfit=equipmentAppearance(loot.gear(heroRole.id),heroRole.id);
  const riding=carriage.riding&&carriage.current.kind==='carriage';
  visibleCarriagePost=null;visibleTransportPosts=[];
  const camera = { ...(surveyingCapital ? region.spawn : explorer) };
  camera.shake=combat?.feedback.camera(now,quiet||reducedMotion.matches,scale);
  camera.elevation = heightAt(camera.x, camera.y);
  camera.projection=viewCamera(camera);
  const projectBattle=(x,y)=>project(x,y,camera);
  const envView={w,h,camera,project:projectBattle,unproject:(x,y)=>unproject(x,y,camera)};
  const horizontalMargin = region.capital ? 170 : 144, bottomMargin = 210;
  const view = [
    unproject(-horizontalMargin, -38, camera), unproject(w + horizontalMargin, -38, camera),
    unproject(-horizontalMargin, h + bottomMargin, camera), unproject(w + horizontalMargin, h + bottomMargin, camera),
  ];
  const slab = 6;
  const fromX = Math.floor(Math.min(...view.map(cell => cell.x)));
  const toX = Math.ceil(Math.max(...view.map(cell => cell.x)));
  const fromY = Math.floor(Math.min(...view.map(cell => cell.y)));
  const toY = Math.ceil(Math.max(...view.map(cell => cell.y)));
  const bounds = core?visibleGridBounds(camera.projection,w,h,{maxElevation:7}):{
    fromX: Math.floor(fromX / slab) * slab,
    fromY: Math.floor(fromY / slab) * slab,
    toX: Math.ceil(toX / slab) * slab,
    toY: Math.ceil(toY / slab) * slab,
  };
  if(!districtView&&!region.core){
    if (!harborView?.west) bounds.fromX = Math.max(0, bounds.fromX);
    bounds.fromY = Math.max(0, bounds.fromY);
    if (!harborView || harborView.west) bounds.toX = Math.min(region.width - 1, bounds.toX);
    bounds.toY = Math.min(region.height - 1, bounds.toY);
  }
  const sceneLayout = districtView ?? harborView ?? layout;
  const terrainOrigin = project(0, 0, camera, 0);
  if(region.transit)paintTransportScenery(ctx,w,h,region,layout,carriage.current,projectBattle,visualTime,vesselMotion);
  const shownRegions=openWorldView?.visible(explorer)??[region];
  const paintedGround=region.transit|| (openWorldView?paintOpenWorldGround(camera,bounds,[w,h],shownRegions):core?paintCoreGround(ctx,sceneLayout,bounds,terrainOrigin,[w,h],region):region.design==='valley'? paintValleyGround(ctx, sceneLayout, bounds, terrainOrigin, [w, h], region.spawn) :
    paintWorldGround(ctx, sceneLayout, bounds, terrainOrigin, [w, h], region));
  if (!paintedGround) {
    paintSurface(ctx, sceneLayout, bounds, terrainOrigin, region.theme, region.terrainSeed ?? region.seed);
  }
  const foreground=[],overhead=[];
  const decals=[],lights=[],ambientSeeds=[],npcLabels=[];
  const bridges = [];
  let valleyBridge = null;
  const objectBounds=core?visibleGridBounds(camera.projection,w,h,{maxElevation:7,overhang:130,side:68,top:12}):bounds;
  const waterPass=film;
  for(const candidate of renderTiles(sceneLayout,objectBounds,waterPass,shownRegions)){
      const {x,y,owner,cell}=candidate;
      const { bridge } = cell;
      const [sx, sy] = project(x, y, camera, cell.height ?? 0);
      if(waterPass&&isWaterSurface(cell)){
        candidate.shore??=shorelineEdges(sceneLayout,x,y);
        scenePost.water(sx,sy,candidate.seed??hash(x,y,owner.seed),cell.shallow||cell.terrain==='shallow-water',candidate.shore);
      }
      if(candidate.waterOnly)continue;
      if(core?!intersectsViewport(sx,sy,w,h,{side:cell.prop||cell.npc?69:26,above:cell.prop?126:cell.npc?82:36,below:17}):
        sx< -horizontalMargin||sx>w+horizontalMargin||sy< -17||sy>h+bottomMargin)continue;
      if(cell.npc){
        foreground.push({sx,sy,npc:cell.npc,neighbor:owner!==region});
        if(core&&region!==mainTown&&cell.npc.id==='smith'){
          const forge={sx:sx-26,sy:sy+3};
          foreground.push({...forge,prop:'core-forge',seed:0});
          if(!lowPower)lights.push({...forge,kind:'forge'});
        }
      }
      const seed=candidate.seed??hash(x+(region.originX??0),y+(region.originY??0),owner.seed);
      const prop=cell.prop?.startsWith('core-')?cell.prop:cell.prop === 'building' && owner.design !== 'valley' ? worldHouseName(owner.theme, seed, owner.capital) :
        worldPropName(cell.prop, owner);
      const gate=core?candidate.gate:owner===region?gates.get(sortedKey(x,y)):districtView.portalAt(owner,x,y);
      const mark=core?candidate.mark:owner===region?landmarks.get(sortedKey(x,y)):null;
      if (bridge) {
        if (owner.design === 'valley') {
          if (!valleyBridge) {
            const center = valleyBridgeCenter(owner);
            valleyBridge = project(center.x, center.y, camera, 0);
          }
        } else {
          const dx = bridge === 'y' ? 1 : 0, dy = bridge === 'x' ? -1 : 0;
          bridges.push({ sx, sy, id: 'bridge-' + bridge, seed, rails: {
            rear: !sceneLayout.getCell(x + dx, y + dy).bridge,
            front: !sceneLayout.getCell(x - dx, y - dy).bridge,
          } });
        }
      }
      const sharedGate=gate&&gate.mode==='road'&&owner.kind === 'field' && getRegion(gate.to).kind === 'field';
      if (prop || (gate && !sharedGate) || mark?.kind === 'landmark') {
        const stack = !gate && groundDecals.has(prop) ? decals : foreground;
        stack.push({ sx, sy, depth: cell.footprint || cell.prop === 'building' ? sy + 12 : sy,
          prop: prop ?? (mark?.kind === 'landmark' ? worldPropName('column', owner) : null), gate: sharedGate ? null : gate, seed });
      }
      if(mark?.kind==='core')decals.push({sx,sy,rune:owner.core.dress});
      if(core&&!lowPower){
        const kind=candidate.surface?(cell.terrain==='lava'?'lava':'water'):
          prop==='core-wisp'||prop==='core-wreck'||prop==='core-shrine'?'wisp':prop==='core-lantern'?'lantern':
          prop==='core-crystal'?'lava':prop==='core-forge'?'forge':
          prop==='core-torch'||prop==='torch'||prop==='world-torch'?'torch':mark?.kind==='core'&&region.core.dress==='abyss'?'rune':null;
        if(kind){
          lights.push({sx,sy,kind,seed});
          if(kind==='wisp'||kind==='rune'||kind==='water'&&region.core.dress==='harbor')ambientSeeds.push({x,y});
        }
      }
      const cover=!region.transit&&(core?candidate.cover:!gate&&!mark&&groundCover(owner,cell,seed,x+(region.originX??0),y+(region.originY??0)));
      if (cover) {
        const stack = groundDecals.has(cover) ? decals : foreground;
        stack.push({ sx: sx + ((seed >>> 12) & 15) - 7, sy: sy + ((seed >>> 19) & 7) - 3,
          prop:cover,seed,submerged:cell.submerged,wind:!lowPower&&/(?:grass|sedge|fern|flower)/.test(cover)});
      }
  }

  const bounceSources=[],receivers=[];
  const atmosphereKind=film?landscapeAtmosphere(region):null;
  scenePost.paintWater(ctx,daylight,block);
  if(film){
    const canopies=[],shadowLimit=[26,42,61][renderBudget.quality];
    let shadows=0;
    for(const node of foreground){
      const {prop,gate,sx,sy,seed}=node;
      if(!intersectsViewport(sx,sy,w,h,{side:95,above:130,below:26}))continue;
      if(gate?.mode==='portal')bounceSources.push({sx,sy,kind:'portal'});
      if(!prop)continue;
      const kind=/lantern|lamp/.test(prop)?'lantern':/torch|brazier/.test(prop)?'torch':
        /crystal/.test(prop)?'crystal':/forge/.test(prop)?'forge':null;
      if(kind)bounceSources.push({sx,sy,kind});
      const form=environmentFootprint(prop,corePropSize(prop)??legacyCanopy(prop));
      if(!form)continue;
      node.sunlit=true;
      const subject={sx,sy,seed,...form};
      if(form.wall||form.rock)receivers.push(subject);
      if(form.canopy&&atmosphereKind==='forest')canopies.push(subject);
      if(shadows++<shadowLimit)paintDirectionalShadow(ctx,sx,sy,form.width,form.height,daylight);
    }
    if(heroOutfit.mythicLight&&!riding&&!surveyingCapital&&(combat?.player.hp??townVitals?.hp)!==0){
      const [sx,sy]=projectBattle(explorer.x,explorer.y);
      bounceSources.unshift({sx,sy,kind:'mythic',color:heroOutfit.mythicLight.accent,intensity:.26});
    }
    for(const decal of decals)if(decal.rune)bounceSources.push({sx:decal.sx,sy:decal.sy,kind:'rune'});
    paintEnvironmentalBounce(ctx,bounceSources,daylight,renderBudget.quality);
    paintDappledCanopies(ctx,canopies,visualTime,daylight,block,[10,20,32][renderBudget.quality]);
  }
  decals.sort((a, b) => a.sy - b.sy);
  for(const decal of decals){
    if(decal.rune){
      paintFieldRune(ctx,decal.sx,decal.sy,decal.rune,now);
      if(decal.rune==='abyss')overhead.push({floatingRune:true,sx:decal.sx,sy:decal.sy,depth:decal.sy});
    }else if(decal.wind&&visualTime){
      ctx.save();ctx.transform(1,0,Math.sin(visualTime/420+decal.seed%13)*.13,1,decal.sx,decal.sy);
      drawSprite({...decal,sx:0,sy:0});ctx.restore();
    }else drawSprite(decal);
  }
  bridges.sort((a, b) => a.sy - b.sy);
  for (const { id, sx, sy, seed, rails } of bridges) paintBridge(ctx, id, sx, sy, seed, 'rear', rails);
  if (valleyBridge) {
    const [bridgeX, bridgeY] = valleyBridge;
    paintValleyBridge(ctx, bridgeX, bridgeY);
    for (const [section, y] of valleyBridgeFrontDepths().entries()) {
      foreground.push({ sx: bridgeX, sy: bridgeY, section, depth: bridgeY + y });
    }
  }
  const battleProject=projectBattle;
  const rageState=combat?.rageView(now);
  const rage=rageState?.form;
  const rageStrength=rage?Math.max(0,Math.min(1,rageState.remaining/380,(now-rageState.startedAt)/230)):0;
  const battleViewport={width:w,height:h,quality:lowPower?0:renderBudget.quality};
  if(!lowPower&&core&&visualTime&&!region.transit){
    atmosphere.track(riding?'carriage':'hero',explorer,layout,now,envView,riding?.66:.46);
    if(riding)atmosphere.trackCarriageDust(explorer,layout,now,envView);
    atmosphere.emit(now,envView,ambientSeeds,renderBudget.quality);
  }
  const station=layout.station, ride=carriage.current;
  const wagonVisible=(x,y)=>!core||intersectsViewport(x,y,w,h,{side:76,above:64,below:22});
  for(const facility of layout.facilities??[]){
    const [sx,sy]=battleProject(facility.anchor.x,facility.anchor.y);
    if(intersectsViewport(sx,sy,w,h,{side:80,above:120,below:24}))foreground.push({sx,sy,travelPost:facility});
    const [px,py]=battleProject(facility.pad.x,facility.pad.y+2);
    if(wagonVisible(px,py))foreground.push({sx:px,sy:py,craft:facility.kind});
  }
  if(station){
    const [sx,sy]=battleProject(station.post.x,station.post.y);
    if(wagonVisible(sx,sy))foreground.push({sx,sy,carriagePost:station});
    if(!riding&&!carriage.escort){
      const [x,y]=battleProject(station.pad.x,station.pad.y);
      if(wagonVisible(x,y))foreground.push({sx:x,sy:y,wagon:{facing:28}});
    }
  }
  if(riding||carriage.escort?.kind==='carriage'){
    const [sx,sy]=battleProject(ride.position.x,ride.position.y);
    foreground.push({sx,sy,wagon:{facing:ride.facing,moving:riding,
      travelled:ride.odometer+(ride.step?Math.hypot(ride.position.x-ride.step.from.x,ride.position.y-ride.step.from.y):0),
      alert:Boolean(carriage.escort),hp:ride.cart?ride.cart.hp/ride.cart.maxHp:1}});
  }
  if(riding)for(const ally of carriagePets(ride,now)){
    const [sx,sy]=battleProject(ally.x,ally.y);
    if(!core||intersectsViewport(sx,sy,w,h,{side:40,above:80,below:16}))foreground.push({sx,sy,ally});
  }
  for(const npc of fieldNpcs){
    const [sx,sy]=battleProject(npc.x,npc.y);
    if(sx>=-35&&sx<=w+35&&sy>=-10&&sy<=h+72)foreground.push({sx,sy,npc});
  }
  for(const pile of loot.ground(region.id)){
    const [x,y]=battleProject(pile.x,pile.y);
    if(!core||intersectsViewport(x,y,w,h,{side:50,above:150,below:18}))foreground.push({sx:x,sy:y,loot:pile});
  }
  const vfx=combat&&!quiet?battleEffects():null;
  const subjects=[];
  const secondaryImpacts=!quiet?combat?.impacts.filter(fallbackImpact):null;
  const supportState=!quiet?combat?.skills.supportState(now)??[]:[];
  const petBoon=supportState.find(entry=>entry.type==='summonPower');
  if(!quiet&&gaitPose?.dust&&!surveyingCapital){
    const dust=vfx??(townDust??=new VFXManager());
    dust.burst(explorer,now,'#ffdc83',3,{size:1.3,gain:.13,height:-28,shape:'mote'});
    tpDustUntil=now+560;
  }
  if(heroOutfit.mythicLight&&!lowPower&&!surveyingCapital&&!carriage.riding&&(combat?.player.hp??townVitals?.hp)!==0)
    paintMythicGround(ctx,...battleProject(explorer.x,explorer.y),heroOutfit.mythicLight,now,1,reducedMotion.matches);
  if (combat) {
    if(vfx){
      vfx.sync(combat.skills.visuals,combat.impacts,combat.skills.supportEffects,now,combat.heroStrike,lowPower);
      if(!reducedMotion.matches)vfx.monsterMovement(combat.units,explorer,now,lowPower);
      battleViewport.quality=vfx.renderQuality(battleViewport.quality,combat.skills.visuals.length);
      if(!lowPower){
        vfx.collectLights(combat.skills.visuals,combat.heroStrike,battleProject,now,battleViewport);
        vfx.paintLights(ctx);
      }
      if(!lowPower&&!reducedMotion.matches){
        const activeCast=combat.skills.motion;
        const strike=combat.heroStrike;
        vfx.emitAfterimages(activeCast&&now<activeCast.lock?activeCast:strike,now,{role:heroRole,facing:heroFacing});
      }
      const entries=combat.skills.afflictions.active(now);
      if(entries.length)subjects.push({...explorer,unit:combat.player,height:56*heroBodyScale(heroRole),entries});
      combat.feedback.paintImpactGround(ctx,battleProject,now,battleViewport);
      paintSupportGround(ctx,combat.skills.supportEffects,supportState,battleProject,explorer,now);
      paintPhysicalGround(ctx,secondaryImpacts,battleProject,now,(x,y)=>{
        const tile=sceneLayout.getCell(Math.round(x),Math.round(y));
        return tile.shallow?'shallow-water':tile.terrain;
      });
    }
    if(rage&&!quiet&&(!lowPower||rage.sprite==='shura')){
      ctx.save();ctx.globalAlpha*=rageStrength;
      paintRageGround(ctx,rage,...battleProject(explorer.x,explorer.y),now,reducedMotion.matches||lowPower);
      ctx.restore();
    }
    if(region.secretRift)paintSecretRiftGround(ctx,...battleProject(region.spawn.x,region.spawn.y),visualTime,lowPower);
    paintMonsterWarnings(ctx,combat.casts,battleProject,now,combat.hazards,lowPower);
    paintRegionalHazards(ctx,combat.regionalEvents.hazards,battleProject,now,lowPower||reducedMotion.matches);
    if(combat.regionalEvents.current()?.id==='mist')paintRegionalMist(ctx,explorer,region,battleProject,visualTime,lowPower);
    if(combat.selected&&!combat.selected.ai?.returning)paintTargetLock(ctx,battleProject,positionAt(combat.selected,now));
    if(groundAim&&!groundAim.over){
      const skill=combat.skills.specAt(groundAim.slot), target=groundPoint(groundAim.x,groundAim.y,now,skill,camera);
      if(target)paintGroundTarget(ctx,battleProject,explorer,target,skill);
    }
    const companion=riding?null:combat.ancientActor;
    if(companion){
      const [sx,sy]=battleProject(companion.x,companion.y);
      if(intersectsViewport(sx,sy,w,h,{side:125,above:143,below:12}))foreground.push({sx,sy,companion});
    }
    for(const owner of shownRegions){
      if(owner===region)continue;
      const adjacent=openWorldView.layoutFor(owner), source=borderBattles.get(adjacent);
      const mobs=source?.wildlifeAt(now)??wildlifePopulation(owner,adjacent).entry;
      const {x:ox,y:oy}=openWorldView.offset(owner);
      for(const mob of mobs){
        if(!source&&mob.ecologyElite&&zoneManager.eliteReady(mob.ecologyElite)>loot.now())continue;
        const at=source?positionAt(mob,now):mob;
        const [x,y]=project(at.x+ox,at.y+oy,camera);
        if(!intersectsViewport(x,y,w,h,{side:70,above:monsterHeadHeight(mob)+16,below:24}))continue;
        foreground.push({sx:x,sy:y,monster:{...mob,hp:mob.hp||mob.attrs.hp,facing:mob.facing??2},neighbor:true});
      }
    }
    for (const mob of [...combat.units,...combat.fallenMonsters(now)]) {
      if(!mob.hp&&mob.deathAt==null)continue;
      const position = positionAt(mob, now);
      const [x, y] = battleProject(position.x, position.y);
      const size=monsterDrawSize(mob);
      if(!intersectsViewport(x,y,w,h,{side:(mob.deathAt==null?60:97)*size,above:monsterHeadHeight(mob)+18,below:27*size}))continue;
      foreground.push({sx:x,sy:y,monster:mob});
      if(vfx&&mob.hp){
        const entries=combat.skills.supportMarks(mob,now);
        if(entries.length)subjects.push({...position,unit:mob,height:monsterHeadHeight(mob)+12,entries});
      }
    }
    vfx?.paintGround(ctx,combat.skills.visuals,combat.skills.supportEffects,subjects,battleProject,now,reducedMotion.matches,battleViewport.quality);
    vfx?.paintBasicGround(ctx,combat.heroStrike,battleProject,now);
    if(!lowPower&&!reducedMotion.matches)vfx?.paintAfterimages(ctx,battleProject,now,paintHero,battleViewport.quality);
  }
  for(const ally of riding?[]:sceneSummons()){
    const [sx,sy]=battleProject(ally.x,ally.y);
    if(!core||intersectsViewport(sx,sy,w,h,{side:40,above:96,below:16}))foreground.push({sx,sy,ally});
  }
  if(!core&&!lowPower)addLighting(foreground,w,h);
  if(core)beginEnchantPass(ctx);
  ctx.fillStyle = '#edd9aeb5';
  for (const point of points.slice(0, 48)) {
    const [x, y] = project(point.x, point.y, camera);
    ctx.fillRect(Math.round(x) - 2, Math.round(y) - 1, 4, 2);
  }
  const [sx, sy] = project(explorer.x, explorer.y, camera);
  const form=combat?.skills.rampageAt(now);
  const nameBase=sy-heroLabelHeight(heroRole);
  heroNameplate.hidden=surveyingCapital||riding||Boolean(form);
  if(!surveyingCapital)heroNameplate.style.translate=Math.round(sx*scale)+'px '+Math.round(nameBase*scale)+'px';
  placePedestrians(foreground,camera,now,w,h,core?envView:null);
  if(!riding)foreground.push({ sx, sy, explorer: true });
  for (const bridge of bridges) {
    if (bridge.rails.front) foreground.push({ ...bridge, rail: true, depth: bridge.sy + 6 });
  }
  const heroOptions=!riding?heroPresentation():null;
  const formPaint={facing:heroFacing,moving:Boolean(step?.locomotion),attack:combat?.rampageEffects.at(-1),lowPower,reduced:reducedMotion.matches};
  scenePost.paintReflections(ctx,()=>{
    if(heroOptions&&!surveyingCapital&&!heroOptions.fallen)
      scenePost.reflect(ctx,sx,sy,c=>form?paintBacklashForm(c,form,0,0,now,{...formPaint,reflection:true}):
        paintHero(c,heroRole,0,0,{...heroOptions,marker:false,shadow:false,mythicEffects:false,detailEffects:false,rage:null}));
    for(const node of foreground)if(node.monster?.hp)
      scenePost.reflect(ctx,node.sx,node.sy,c=>paintMonsterReflection(c,node.monster,now));
    vfx?.visitLights(({x,y,radius,color,intensity})=>scenePost.reflect(ctx,x,y+6,c=>{
      glow(c,0,-8,Math.min(29,radius*.47),color,intensity);
    },{alpha:.30,reach:35,light:true}));
  });
  paintedRegionEvents=[];
  const rift=combat?.regionalEvents.rift(now);
  const regionalSites=[...(layout.regionalSites??[]).filter(prop=>prop.wonder),
    ...(combat?.regionalEvents.visibleSites(now)??[]),...(rift?[rift]:[])];
  for(const point of regionalSites){
    const [x,y]=battleProject(point.x,point.y);
    if(intersectsViewport(x,y,w,h,{side:point.wonder?100:32,above:point.wonder?180:70,below:12})){
      const node={sx:x,sy:y,regionalProp:point};
      foreground.push(node);if(!point.wonder)paintedRegionEvents.push(node);
    }
  }
  foreground.sort(depthOrder);
  for(const node of foreground){
    if(node.regionalProp){
      if(node.regionalProp.wonder)paintCivilizationWonder(ctx,node.sx,node.sy,node.regionalProp.kind,visualTime,lowPower);
      else paintRegionProp(ctx,node.sx,node.sy,node.regionalProp,visualTime,lowPower);
      continue;
    }
    if(node.wagon){paintCarriage(ctx,node.sx,node.sy,{...node.wagon,now:reducedMotion.matches?0:now});continue;}
    if(node.carriagePost){paintCarriagePost(ctx,node.sx,node.sy);visibleCarriagePost=node;continue;}
    if(node.craft){paintTransportCraft(ctx,node.sx,node.sy,node.craft,{time:visualTime,onReady:requestFrame});continue;}
    if(node.travelPost){paintTransportInfrastructure(ctx,node.sx,node.sy,node.travelPost);visibleTransportPosts.push(node);continue;}
    if(node.loot){paintGroundLoot(ctx,[node.loot],[w,h],battleProject,loot.now(),battleText);continue;}
    if (node.section !== undefined) {
      paintValleyBridge(ctx, node.sx, node.sy, node.section);
      continue;
    }
    if (node.rail) {
      paintBridge(ctx, node.id, node.sx, node.sy, node.seed, 'front', node.rails);
      continue;
    }
    if (node.explorer) {
      if(form&&paintBacklashForm(ctx,form,node.sx,node.sy,now,formPaint)){
        ctx.save();ctx.font='bold 11px sans-serif';ctx.textAlign='center';
        ctx.lineWidth=3;ctx.strokeStyle='#170c16';ctx.fillStyle=form.color;
        const text='反噬暴走中（剩餘 '+Math.ceil((form.ends-now)/1000)+' 秒）';
        const top=node.sy-(form.role==='taoist'?138:118);
        ctx.strokeText(text,node.sx,top);
        ctx.fillText(text,node.sx,top);
        ctx.restore();
        continue;
      }
      const {action,rageFrame}=heroOptions;
      const shura=heroRole.id==='samurai';
      const spiritX=node.sx+(shura?(heroOptions.pose?.offsetX??0):0);
      const spiritY=node.sy+(shura?(heroOptions.pose?.offsetY??0)-(heroOptions.gait?.bob??0):0);
      const relicColor=(combat?.player.profile??progression.profile(heroRole)).tomes?.relicColor;
      if(!lowPower&&relicColor&&combat?.player.hp!==0){
        ctx.save();
        ctx.translate(node.sx,node.sy);ctx.scale(1,.5);ctx.globalCompositeOperation='lighter';
        ctx.globalAlpha=.42;ctx.strokeStyle=relicColor;ctx.lineWidth=1.5;
        ctx.rotate(reducedMotion.matches?0:now/2100);
        ctx.setLineDash([7,4]);ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.stroke();
        ctx.restore();
      }
      if(rage&&!quiet&&heroRole.id!=='knight'){
        ctx.save();ctx.globalAlpha*=rageStrength;
        paintRageAdornment(ctx,rage,spiritX,spiritY,now,{facing:heroFacing,reduced:reducedMotion.matches,layer:'back',action,frame:rageFrame});
        ctx.restore();
      }
      paintHero(ctx,heroRole,node.sx,node.sy,heroOptions);
      if(rage&&!quiet&&heroRole.id!=='knight'){
        ctx.save();ctx.globalAlpha*=rageStrength;
        paintRageAdornment(ctx,rage,spiritX,spiritY,now,{facing:heroFacing,reduced:reducedMotion.matches,layer:'front',action,frame:rageFrame});
        ctx.restore();
      }
      if(combat?.player.hp)vfx?.paintSustained(ctx,supportState,node.sx,node.sy,heroFacing,now,{reduced:reducedMotion.matches});
      const afflictions=combat?.skills.afflictions;
      if(afflictions&&(afflictions.protectedBy(now).length||afflictions.controlImmunities(now).length))paintProtection(ctx,node.sx,node.sy,now);
      continue;
    }
    if(node.companion){
      const ally=node.companion,age=now-(ally.castAt??-Infinity);
      const action=age<470?ally.special?'skill':'attack':ally.moving?'walk':'idle';
      const role=getHeroRole(ally.role),size=summonBodyScales.ancient;
      paintHero(ctx,role,node.sx,node.sy,{action,frame:heroMotionFrame(action,age<470?age:now,action==='walk'?520:470),
        facing:ally.heading?heroHeadingOf(...ally.heading):8,scale:size,time:now,reduced:reducedMotion.matches,
        ancient:true,marker:false,hit:combat.feedback.pose(ally,now)});
      const top=node.sy-heroLabelHeight(role,size);
      ctx.save();ctx.font='11px sans-serif';ctx.textAlign='center';ctx.lineWidth=2.5;
      ctx.strokeStyle='#251c1a';ctx.fillStyle='#ffeca7';
      ctx.strokeText(ally.name,node.sx,top-5);ctx.fillText(ally.name,node.sx,top-5);
      if(ally.hp<ally.maxHp){
        const halfWidth=17*size*heroBodyScale(role);
        ctx.fillStyle='#211820';ctx.fillRect(node.sx-halfWidth,top,halfWidth*2,4);
        ctx.fillStyle='#d6ae67';ctx.fillRect(node.sx-halfWidth+1,top+1,(halfWidth*2-2)*ally.hp/ally.maxHp,2);
      }
      ctx.restore();
      continue;
    }
    if (node.ally) {
      const ally=node.ally, striking=!ally.hop&&now-ally.attackAt<370;
      const action=striking?'attack':ally.moving?'walk':'idle';
      const kind=summonArtKind(ally);
      const height=ally.bonded?taoistGuardLabelHeight(ally,now,reducedMotion.matches):summonLabelHeight(kind);
      if(ally.kuman){
        paintKuman(ctx,ally,node.sx,node.sy,now,{lowPower,reduced:reducedMotion.matches});
      }else if(ally.bonded){
        paintTaoistJiangshi(ctx,ally,node.sx,node.sy,now,
          {boon:petBoon,project:battleProject,lowPower,reduced:reducedMotion.matches});
      }else if(kind==='imp'||kind==='familiar'){
        paintSpiritFamiliar(ctx,ally,node.sx,node.sy,now,kind,{lowPower,reduced:reducedMotion.matches});
      }else paintHero(ctx,allies,node.sx,node.sy,{action,scale:summonBodyScales.jiangshi,marker:false,emerge:Math.min(1,(now-ally.born)/610),facing:heroHeadingOf(ally.aim.x,ally.aim.y),
        frame:heroMotionFrame(action,striking?now-ally.attackAt:now-(ally.hop?.start??ally.born),striking?370:560)});
      if(!ally.bonded)paintSupportPet(ctx,node.sx,node.sy,petBoon,now,height+8);
      const frenzy=now<(ally.frenzyUntil??0);
      if(frenzy||ally.hp<ally.maxHp){
        ctx.fillStyle='#171019';
        const top=node.sy-height, width=ally.bonded?taoistGuardLabelWidth:32*summonBodyScales[kind];
        if(ally.bonded){
          ctx.save();ctx.font='10px sans-serif';ctx.textAlign='center';ctx.lineWidth=2.5;
          ctx.strokeStyle='#25182a';ctx.fillStyle='#ffe393';
          ctx.strokeText('紫金屍衛',node.sx,top-3);ctx.fillText('紫金屍衛',node.sx,top-3);
          ctx.restore();
        }
        ctx.fillRect(node.sx-width/2,top,width,4);
        ctx.fillStyle=frenzy?'#db469d':'#9fc979';
        ctx.fillRect(node.sx-width/2+1,top+1,(width-2)*ally.hp/ally.maxHp,2);
      }
      continue;
    }
    if (node.monster) {
      if(node.neighbor){paintMonster(ctx,node.monster,node.sx,node.sy,now,false,false,null,0,true,lowPower);continue;}
      const step=node.monster.step;
      const lift=step?.lift&&!reducedMotion.matches?step.lift*Math.sin(Math.PI*Math.min(1,(now-step.starts)/(step.ends-step.starts))):0;
      const feedback=combat.feedback.pose(node.monster,now,reducedMotion.matches);
      paintMonster(ctx,node.monster,node.sx,node.sy-lift,now,node.monster===combat.selected,false,feedback,fixedMonsterBar,reducedMotion.matches,lowPower);
      if(node.monster.hp)visibleMonsters.push({...node,overlayY:node.sy-lift,feedback});
      continue;
    }
    if (node.npc) {
      if (node.npc.job) paintTownWorker(ctx,node.npc,node.sx,node.sy,
        coldCapital||reducedMotion.matches||surveyingCapital?0:now,{stage:!coldCapital});
      else paintTownNpc(ctx,node.npc,node.sx,node.sy,explorer,1,reducedMotion.matches||surveyingCapital?0:now,
        region===mainTown?requestFrame:undefined);
      if(!node.neighbor)visibleNpcs.push(node);
      if(!node.neighbor&&!surveyingCapital&&!node.npc.job)npcLabels.push({...node,status:npcMarker(node.npc)});
      continue;
    }
    if (node.prop === 'capital-citizen') {
      drawExplorer(node.sx, node.sy, now, node.seed, node.gait);
      continue;
    }
    if(node.prop){
      const structure=corePropSize(node.prop)??legacyCanopy(node.prop);
      if(!node.prop.startsWith('core-')&&(structure||/rock|crag|basalt|boulder|crystal|wall-/.test(node.prop)))
        paintSceneShadow(ctx,node.sx,node.sy+3,structure?structure.width*.78:42,.70,structure?structure.width*.29:17);
      if(/town-center|capital-keep|house|wall-|pyramid|altar|shrine|sanctuary|research-lab|torii/.test(node.prop))
        paintFootprintOcclusion(ctx,node.sx,node.sy,structure?.width??45);
      if(structure){
        overhead.push({...node,...structure});
        ctx.save();ctx.beginPath();ctx.rect(-1000,node.sy-structure.cut,w+2000,h+520);ctx.clip();
      }
      if(!(core?paintCachedCoreProp(ctx,node.prop,node.sx,node.sy,node.seed,visualTime,Boolean(visualTime)):paintCoreProp(ctx,node.prop,node.sx,node.sy,node.seed,now))){
      const wall = node.prop === 'wall-x' || node.prop === 'wall-y';
      let painted;
      if (wall) {
        ctx.save();
        ctx.translate(node.sx, node.sy - 3);
        ctx.scale(.43, .66);
        painted = paintStructure(ctx, node.prop, 0, 0, node.seed);
        ctx.restore();
      } else painted = paintValleyHouse(ctx,node.prop,node.sx,node.sy,null) ||
        paintStructure(ctx, node.prop, node.sx, node.sy, node.seed);
      if(!painted)drawSprite(node);
      }
      if(structure)ctx.restore();
    }
    if(node.gate)drawGateway(node,now);
  }
  if(sailing){
    const [deckX,deckY]=battleProject(region.spawn.x,region.spawn.y);
    paintTransportCraft(ctx,deckX,deckY,region.transit.kind,{view:'front'});
  }
  function paintBattleEffects(){
    paintSkillEffects(ctx,combat.skills.visuals,battleProject,now,explorer,true);
    if(heroRole.id==='knight'){
      const motion=combat.skills.motion;
      const fangActive=motion?.spec.id==='knight-atk-7'&&now<motion.lock;
      paintKnightFieldEffects(ctx,supportState,combat.skills.supportEffects,subjects,battleProject,explorer,heroFacing,now,lowPower,fangActive);
    }
    if(!managedBasic(combat.heroStrike?.role)&&(!combat.heroStrike||!paintPhysicalSwing(ctx,combat.heroStrike,battleProject,now,explorer)))
      paintPixelBasic(ctx,combat.heroStrike,battleProject,now);
    paintPixelHits(ctx,secondaryImpacts,battleProject,now);
    paintPhysicalHits(ctx,secondaryImpacts,battleProject,now,combat.feedback.impactMode);
    paintMonsterBursts(ctx,combat,battleProject,now,false);
    paintSupportEffects(ctx,combat.skills.supportEffects,supportState,battleProject,explorer,now,positionAt);
  }
  if(vfx&&!core)paintBattleEffects();
  for(const part of overhead){
    if(part.floatingRune){ctx.save();ctx.globalAlpha=.42;paintFieldRune(ctx,part.sx,part.sy-43-Math.sin(now/410)*4,'abyss',now);ctx.restore();continue;}
    ctx.save();ctx.globalAlpha*=overheadOpacity(part,{x:sx,y:sy});
    ctx.beginPath();ctx.rect(-1000,-900,w+2000,900+part.sy-part.cut);ctx.clip();
    if(!(core?paintCachedCoreProp(ctx,part.prop,part.sx,part.sy,part.seed,visualTime,Boolean(visualTime)):paintCoreProp(ctx,part.prop,part.sx,part.sy,part.seed,now))&&
      !paintValleyHouse(ctx,part.prop,part.sx,part.sy,null)&&
      !paintStructure(ctx,part.prop,part.sx,part.sy,part.seed))drawSprite(part);
    ctx.restore();
  }
  if(core){
    multiplyNight(ctx,w,h,daylight);
    if(!quiet&&!lowPower&&!region.transit){
      atmosphere.paintFog(ctx,visualTime,envView);
      atmosphere.paintLights(ctx,visualTime,envView,lights,daylight,renderBudget.quality);
      if(visualTime)atmosphere.paintParticles(ctx,now,envView);
    }
    finishEnchantPass(ctx);
    if(daylight<.85)for(const decal of decals)if(decal.rune){
      ctx.save();ctx.globalAlpha=.52*(1-daylight);
      paintFieldRune(ctx,decal.sx,decal.sy,decal.rune,visualTime);ctx.restore();
    }
    if(vfx)paintBattleEffects();
  }
  if(!lowPower)vfx?.paintLights(ctx,true);
  if(speakingWorker)updateWorkerSpeech();
  if(!surveyingCapital&&!carriage.onBoard&&!deathDialog?.open&&layout.sanctuaryAt?.(explorer.x,explorer.y)){
    ctx.save();ctx.font='bold 16px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffe4a3';
    ctx.shadowColor='#e0b663';ctx.shadowBlur=10;ctx.fillText('✚',sx,sy-91);ctx.restore();
  }
  if(returnChannel.channel)paintReturnLight(ctx,sx,sy,returnChannel.progress(now),now);
  if(regionTransit?.ritual&&!regionTransit.switched)paintReturnLight(ctx,sx,sy,Math.min(1,(now-regionTransit.start)/650),now);
  if(vfx){
    paintRageEvents(ctx,combat.talentEvents,battleProject,now,reducedMotion.matches);
    for(const effect of combat.rampageEffects)paintBacklashAttack(ctx,effect,battleProject,now,lowPower);
    combat.feedback.paintImpactAir(ctx,battleProject,now,battleViewport);
    vfx.paintAir(ctx,combat.skills.visuals,subjects,battleProject,explorer,now,battleViewport);
    vfx.paintBasic(ctx,combat.heroStrike,battleProject,now,battleViewport.quality,explorer);
    if(!lowPower)paintEnchantedBasic(ctx,combat.heroStrike,battleProject,now);
    combat.feedback.paintLightningFlash(ctx,w,h,now,lowPower||reducedMotion.matches);
  }else if(!quiet&&townDust&&now<Math.max(tpDustUntil,processionPaperUntil))
    townDust.paintAir(ctx,[],[],battleProject,explorer,now,battleViewport);
  finishSceneLighting();
  const callBounds=!quiet&&!form&&!heroNameplate.hidden?
    paintProcessionCall(ctx,procession.call,sx,nameBase-25/scale,w,now):undefined;
  if(npcLabels.length){
    const nameWidth=Math.min(170,heroNameplate.textContent.length*12+12)/(2*scale);
    const nameTop=nameBase-20/scale;
    const avoid=heroNameplate.hidden?[]:[{left:sx-nameWidth,right:sx+nameWidth,top:nameTop,bottom:nameBase}];
    if(callBounds)avoid.push(callBounds);
    paintNpcMarkers(ctx,npcLabels,{player:explorer,width:w,height:h,compact:region===mainTown,avoid});
  }
  if(vfx){
    for(const subject of subjects)paintSupportMarks(ctx,...battleProject(subject.x,subject.y),subject.height,subject.entries,now,true);
    vfx.paintText(ctx,battleProject,now,battleText);
  }
  if(combat)for(const node of visibleMonsters){
    paintMonsterOverlay(ctx,node.monster,node.sx,node.overlayY,now,node.monster===combat.selected,node.feedback,fixedMonsterBar);
    paintMonsterCastBar(ctx,node.monster,node.sx,node.sy,now);
  }
  pickupFlights=pickupFlights.filter(flight=>now-flight.at<pickupFlightMs);
  if(pickupFlights.length)paintPickupFlights(ctx,pickupFlights,battleProject,explorer,now);
  if(coldCapital)capitalHasDrawn=true;

  function heroPresentation(){
    const cast=combat?.skills.motion, strike=combat?.heroStrike;
    const action=step?.forced?'idle':cast&&now<cast.lock?'skill':strike&&now<strike.ends?'attack':step?.locomotion&&gaitPose?.moving?'walk':'idle';
    const activeStrike=action==='skill'?cast:action==='attack'?strike:null;
    const poseTime=activeStrike?combat.feedback.actorTime(now,activeStrike.time,reducedMotion.matches):now;
    const frame=activeStrike?heroMotionFrame(action,poseTime-activeStrike.time,(activeStrike.lock??activeStrike.ends)-activeStrike.time):
      action==='walk'?gaitPose.walkFrame:heroMotionFrame(action,now,1760);
    const releasedAt=activeStrike?.releaseAt??-Infinity;
    const recoveryEnd=activeStrike?.lock??activeStrike?.ends;
    const rageFrame=activeStrike?(poseTime<releasedAt?0:1+Math.min(4,Math.floor(4*(poseTime-releasedAt)/Math.max(1,recoveryEnd-releasedAt)))):frame;
    const hold=action==='idle'&&heroRole.id==='knight'&&supportState.some(entry=>entry.style==='dome');
    let pose=action==='attack'?actionAnimator.sampleBasic(poseTime,strike,battleProject,reducedMotion.matches):
      actionAnimator.sample(poseTime,action==='skill'?cast:null,battleProject,hold,reducedMotion.matches);
    if(step?.forced&&!reducedMotion.matches){
      const progress=Math.max(0,Math.min(1,(now-step.began)/step.duration));
      pose={...pose,offsetY:-Math.sin(progress*Math.PI)*4};
    }
    const crystalPose=meleeCastPose(action==='skill'?cast:null,poseTime);
    if(crystalPose?.lift&&!reducedMotion.matches)pose={...pose,offsetY:(pose.offsetY??0)-crystalPose.lift};
    const opacity=supportState.some(entry=>entry.type==='ninjaStealth')?.66:1;
    const hit=combat?.feedback.pose(combat.player,now,reducedMotion.matches);
    const gait=(action==='walk'||action==='idle')&&!step?.forced?gaitPose:null;
    return {facing:heroFacing,action,frame,pose,hit,gait,opacity,appearance:heroOutfit,mythicGround:false,
      alchemistPose:alchemistActionPose(heroRole,action,activeStrike,poseTime),
      archerPose:archerActionPose(heroRole,action,activeStrike,poseTime,step?.projectionBackstep),
      bladeBeat:crystalPose?.beat??activeStrike?.bladeBeat,castClip:activeStrike?.clip,roulette:poseTime>=releasedAt?cast?.spec?.roulette:undefined,
      releasePose:crystalPose?.frame??archerVolleyFrame(activeStrike,poseTime)??(activeStrike?heroActionFrame(poseTime,activeStrike.time,releasedAt,recoveryEnd):undefined),
      chargeStride:step?.skillRush?Math.min(1,(now-step.began)/step.duration):undefined,
      spiritBellAt:procession.walking?procession.bellAt:undefined,
      mythicEffects:!lowPower,rage:quiet?null:rage,rageStrength,rageFrame,time:now,reduced:reducedMotion.matches,
      fallen:(combat?.player.hp??townVitals?.hp)===0};
  }

  function finishSceneLighting(){
    if(!scenePost.active)return;
    if(film){
      paintEnvironmentalBounce(ctx,bounceSources,daylight,renderBudget.quality,receivers);
      paintVolumeShafts(ctx,visualTime,envView,daylight,block,renderBudget.quality,atmosphereKind);
    }
    if(!surveyingCapital&&!riding&&!heroOptions?.fallen){
      const mythic=heroOutfit.mythicLight;
      if(mythic){
        scenePost.emit(sx,sy-36,54,mythic.bloom,.51);
        scenePost.emit(sx,sy-6,49,mythic.accent,.39,.42);
      }
      if(rage)scenePost.emit(sx,sy-50,79,rage.color,rageStrength*.63,.88);
    }
    vfx?.visitLights(({x,y,radius,color,intensity})=>scenePost.emit(x,y,radius*.87,color,intensity*.76,.72));
    for(const decal of decals)if(decal.rune)
      scenePost.emit(decal.sx,decal.sy-4,52,decal.rune==='abyss'?'#bd82f8':'#7de5ce',.38,.50);
    for(const node of foreground){
      const {prop,gate,sx:x,sy:y}=node;
      if(gate?.mode==='portal')scenePost.emit(x,y-21,54,'#85e7dc',.61,.77);
      if(!prop)continue;
      if(/torch|lantern|brazier|forge/.test(prop)){
        const flicker=.8+.2*Math.sin(visualTime/240+x*.11);
        scenePost.emit(x,y-22,40,'#ffb85d',flicker*(.53-daylight*.19),.79);
      }else if(/crystal/.test(prop))scenePost.emit(x,y-21,37,'#8be2ff',.39,.88);
    }
    scenePost.paintBloom(ctx);
    let bossPulse=0;
    if(!reducedMotion.matches)for(const cast of combat?.casts??[]){
      if(cast.cancelled||cast.mob.rank!=='boss'||cast.kind==='melee'||now<cast.starts||now>cast.ends)continue;
      const [x,y]=battleProject(cast.target.x,cast.target.y);
      if(!intersectsViewport(x,y,w,h,{side:120,above:100,below:100}))continue;
      const strength=now<cast.hitAt ? .35+.65*Math.min(1,(now-cast.starts)/Math.max(1,cast.hitAt-cast.starts)) :
        Math.max(0,1-(now-cast.hitAt)/400);
      bossPulse=Math.max(bossPulse,strength);
    }
    scenePost.paintGrade(ctx,{daylight,block,pixelScale:ratio*scale,rageColor:rage?.color,
      rageStrength,hit:reducedMotion.matches?0:hitPulse,boss:bossPulse});
  }
}

function radarData(now,overview=false){
  return {region,layout:overview?layout:(districtView??harborView??layout),localLayout:layout,
    hero:displayedPlayer(now),now,overview,soulAnchor:respawnPoint,units:combat?.units??[],fieldNpcs,
    regionalSites:[...(layout.regionalSites??[]).filter(prop=>prop.wonder),...(combat?.regionalEvents.visibleSites(now)??[])],
    regionalRift:combat?.regionalEvents.rift(now),
    allies:[...(combat?.skills.summons??[]),...(combat?.teammates??[])],bossRoster:combat?.bossRoster??[],positionAt};
}

function drawMinimap(now){
  const key=region.id+'/'+player.x+'/'+player.y+'/'+Math.floor(now/175);
  if(key===currentMini)return;
  currentMini=key;
  paintRadar(mini,radarData(now));
  updateRegionalIndicator(anomalyButton,anomalyInfo,combat?.regionalEvents.current(),
    regionalPlayer.blessing?.until>now?regionalPlayer.blessing:null,now);
}

function coreZoneLabel(zone){
  if(zone.transit)return zone.transit.layover?'中途停靠站 · 安全區':'載具甲板';
  const config=zone.core;
  if(!config)return regionLabel(zone);
  const types={SAFE_ZONE:'安全區',COMBAT_ZONE:'一般戰鬥區',PVP_BOSS_ZONE:'首領／自由對戰區'};
  const levels='Lv.'+config.levels.join('–');
  return levels+' · '+types[config.zone];
}

const cpText=value=>value.toLocaleString('zh-TW');
function updatePowerWarnings(container,power){
  for(const label of container.querySelectorAll('[data-cp-required]')){
    label.classList.toggle('power-warning',power<Number(label.dataset.cpRequired));
  }
}
function mapPowerLabel(rating,power,title){
  const label=document.createElement('small');
  label.textContent=title+' '+cpText(rating)+' CP';
  label.dataset.cpRequired=rating;
  label.className='map-cp-rating';
  if(power<rating)label.classList.add('power-warning');
  return label;
}

function legacyCanopy(prop){
  if(/tree|oak|pine|palm|cypress|birch|maple|house/.test(prop))return {width:/house/.test(prop)?104:72,height:145,cut:53};
  if(prop==='town-center'||prop==='capital-keep')return {width:132,height:180,cut:70};
  return null;
}

function adoptTownRole(profile){
  const old=townVitals;
  townVitals={hp:old.hp/old.maxHp*profile.maxHp,mp:old.mp/old.maxMp*profile.maxMp,
    maxHp:profile.maxHp,maxMp:profile.maxMp,stamp:old.stamp};
}

function harborGuardThreat(point){
  if(region!==mainTown||layout.sanctuaryAt(point.x,point.y)||Math.hypot(point.x-region.spawn.x,point.y-region.spawn.y)<=1)return null;
  const guard=layout.npcs.find(npc=>npc.id==='guard');
  return guard&&withinNpcReach(point,guard,4)?guard:null;
}
function recoverInTown(now,profile){
  if(!townVitals?.hp)return;
  if(townVitals.maxHp!==profile.maxHp||townVitals.maxMp!==profile.maxMp)adoptTownRole(profile);
  const elapsed=Math.min(1,Math.max(0,now-townVitals.stamp)/1000);
  townVitals.stamp=now;
  const healing=zoneManager.recovery(region,layout,player),multiplier=healing*movementLoad[loot.load.state].recovery;
  const hp=Math.floor(townVitals.hp),mp=Math.floor(townVitals.mp);
  const guard=hardStats().alignment<0&&now>=nextGuardHit?harborGuardThreat(player):null;
  if(guard){
    nextGuardHit=now+1400;
    townVitals.hp=Math.max(0,townVitals.hp-Math.max(8,Math.ceil(profile.maxHp*.13)));
    gameAudio.play('hammer',120);
    if(!townVitals.hp){
      recordDeath(player,deathSource({...guard,kind:'guard'}));
      return;
    }
    setStatus('潮汐港守衛正在攻擊紅名角色。');
  }
  townVitals.hp=Math.min(profile.maxHp,townVitals.hp+profile.healthRegen*elapsed*multiplier);
  townVitals.mp=Math.min(profile.maxMp,townVitals.mp+profile.manaRegen*elapsed*multiplier);
  if(hp!==Math.floor(townVitals.hp)||mp!==Math.floor(townVitals.mp))
    syncPlayerHud(heroRole,profile,Math.floor(townVitals.hp),Math.floor(townVitals.mp),
      healing>1?'安全區回復 ×'+healing:'安全區');
}

function transitTo(next,at,nextLayout,message,revive=false,ritual=false){
  if(!next||riftRun||regionTransit||carriage.active)return false;
  pathJob=null;
  stopHunt();stopManualAttack();clearGroundAim();clearReturnChannel();joystick.cancel();
  held.clear();points=[];step=destination=null;
  if(reducedMotion.matches){
    finishTransitArrival({next,at,nextLayout,revive,message});
    return true;
  }
  regionTransit={next,at,nextLayout,message,revive,ritual,start:gameClock.now(),switched:false};
  mapFade.hidden=false;mapFade.style.opacity='0';
  requestFrame();
  return true;
}

function finishTransitArrival({next,at,nextLayout,revive,message}){
  setupRegion(next,at,nextLayout,false,revive);
  if(combat&&!layout.isSafeArea(player.x,player.y))combat.protectArrival(gameClock.now());
  setStatus(message);
}

function advanceTransit(now){
  const transition=regionTransit;
  if(!transition)return;
  const elapsed=now-transition.start-(transition.ritual?600:0);
  if(elapsed>=160&&!transition.switched){
    transition.switched=true;
    finishTransitArrival(transition);
  }
  mapFade.style.opacity=String(Math.max(0,Math.min(1,elapsed/160,(360-elapsed)/200)));
  if(elapsed>=360){regionTransit=null;mapFade.hidden=true;followWorldNavigation();}
}

function clearReturnChannel(message){
  returnChannel.cancel();
  returnReadout.hidden=true;
  returnProgress.value=0;
  if(message){resupplyRun=null;setStatus(message);}
}

function advanceReturnChannel(now){
  if(!returnChannel.channel)return;
  const result=returnChannel.poll({time:now,region:region.id,damage:combat?.player.damageSerial,living:Boolean(combat?.player.hp??townVitals?.hp)});
  if(!result){returnProgress.value=returnChannel.progress(now);return;}
  clearReturnChannel();
  if(result.result==='interrupted'){resupplyRun=null;setStatus('受到攻擊，卷軸讀條中斷。');return;}
  const returning=result.itemId==='return_scroll';
  const church=result.sanctuary&&returning?resolveSanctuaryRespawn(respawnPoint,hardStats().alignment,getRegion,outlawRespawnPoint):null;
  const next=returning?(church?getRegion(church.zoneId):mainTown):region;
  const nextLayout=returning?createLayout(next):layout;
  const landing=returning?(church??mainTown.spawn):randomScrollLanding(region,layout,player,combat.units,Math.random,permitsSanctuary);
  if(!landing||nextLayout.getCell(landing.x,landing.y).blocked){resupplyRun=null;setStatus('找不到可傳送的落點。');return;}
  const status=loot.consumeTravelScroll(result.key,result.itemId);
  if(status!=='success'){resupplyRun=null;setStatus(status==='storage'?'存檔失敗，卷軸未使用。':'背包中已無這張卷軸。');return;}
  if(returning){
    if(resupplyRun)resupplyRun.phase='town';
    if(!transitTo(next,landing,nextLayout,'回城卷軸 · 已抵達 '+(church?.churchName??next.name)))resupplyRun=null;
  }
  else finishScrollMove(next,landing,nextLayout,'隨機瞬移卷軸 · 已移至新位置');
}

let inspectedMap=null;
function drawRegionBossRadar(){
  if(!regionRadar.open)return;
  const time=gameClock.now();
  const stamp=bossRegistry.time();
  const data=inspectedMap?{region:inspectedMap.region,layout:inspectedMap.layout,hero:null,now:time,overview:true,soulAnchor:respawnPoint,
    bossRoster:bossRegistry.coreSlots(inspectedMap.region.id).map(slot=>({name:slot.name,tier:slot.tier,
      seconds:Math.max(0,Math.ceil((slot.readyAt-stamp)/1000)),hp:Number(!slot.readyAt||slot.readyAt<=stamp)}))}:radarData(time,true);
  if(!inspectedMap)combat?.observeCarriageTravel(displayedPlayer(time),time);
  paintRadar(regionRadarCanvas.getContext('2d'),data);
  const recommendation=zoneCombatPower(data.region), readout=byId('region-map-cp');
  if(readout&&readout.dataset.region!==data.region.id){
    readout.dataset.region=data.region.id;
    readout.hidden=!recommendation;
    readout.replaceChildren();
    if(recommendation){
      readout.append(mapPowerLabel(recommendation.field,shownPower,'野外建議'));
      for(const [tier,rating] of Object.entries(recommendation.bosses)){
        readout.append(mapPowerLabel(rating,shownPower,MonsterTierConfig[tier].label+'建議'));
      }
    }
  }
  if(readout)updatePowerWarnings(readout,shownPower);
  updateMapDangerBadge(byId('region-map-danger'),dangerFor(data.region));
  const huntNode=byId('region-hunt-milestones'),hunt=loot.huntProgress(data.region.id);
  if(huntNode)huntNode.hidden=!wildHuntZone(data.region);
  const huntKey=[data.region.id,hunt.kills,hunt.claimed,hunt.blockBonus].join(':');
  if(huntNode&&!huntNode.hidden&&huntNode.dataset.progress!==huntKey){
    huntNode.dataset.progress=huntKey;
    paintHuntMilestones(huntNode,{...hunt,claim(){
      const result=loot.claimHuntMilestone(data.region.id);
      byId('region-map-status').textContent=result.status==='success'?'狩獵獎勵已發放。':'目前無法領取狩獵獎勵。';
      drawRegionBossRadar();
    }});
  }
  paintMapFavorite(byId('region-map-favorite'),data.region);
  const rows=byId('radar-boss-roster');
  rows.replaceChildren(...data.bossRoster.map(row=>{
    const line=document.createElement('p'),title=document.createElement('strong');
    title.style.color=MonsterTierConfig[row.tier].color;
    title.textContent=MonsterTierConfig[row.tier].label+' · '+row.name;
    line.append(title,document.createTextNode(row.seconds?'重生 '+formatBossWait(row.seconds):row.hp?'存活中':'即將刷新'));
    return line;
  }));
}
regionRadar.addEventListener('close',()=>{
  radarBossTimer?.();radarBossTimer=undefined;
  if(inspectedMap){inspectedMap=null;toggleAtlas(true);}
});
function openRegionRadar(target=region){
  if(!region||carriage.onBoard||regionTransit||returnChannel.channel)return;
  openAdventurePanel();
  inspectedMap=target===region?null:{region:target,layout:createLayout(target)};
  regionRadar.dataset.relicCivilization=legacyWorldBlockId(target.id);
  byId('region-map-title').textContent=target.name;
  const site=sanctuarySite(target);
  byId('region-map-rule').textContent=coreZoneLabel(target)+(site?' · '+site.name+' · HP／MP 自然回復 ×6':'');
  byId('region-map-status').textContent=target===region?'點擊可走地面開始尋路。':'點擊地面設定目的地。跨島路線會先前往交通站。';
  updateNpcNavLists();
  regionRadar.showModal();
  drawRegionBossRadar();
  radarBossTimer?.();radarBossTimer=visibleInterval(drawRegionBossRadar,1000);
}

function bossApproach(tier){
  return tier===MonsterTier.WORLD_BOSS?combat?.worldTarget:tier===MonsterTier.REGION_BOSS?combat?.grandTarget:combat?.bossTarget;
}

function chooseCoreRoute(next,tier,point=null,walk=false,automatic=Boolean(tier),grind=false){
  if(combat?.skills.rampageAt(gameClock.now()))return;
  if(!next||towerRun||riftRun||carriage.active||regionTransit)return;
  if(autoQuest)cancelAutoQuest();
  toggleAtlas(false);stopHunt();stopManualAttack();held.clear();joystick.cancel();
  if(region===next&&!tier&&!point&&!grind){worldNavigation=null;openRegionRadar();return;}
  worldNavigation={id:next.id,tier,point,walk,automatic,grind};
  followWorldNavigation();
}

function questLanding(target,nextLayout,point,goal){
  const route=goal.route;
  const npc=route.npcId&&nextLayout.npcs.find(entry=>entry.id===route.npcId);
  let objective=point??route.point??npc?.approach??npc;
  if(!objective&&['pickup','kill','material'].includes(goal.event)){
    const population=createMonsterPopulation(target,nextLayout).entry;
    const matching=population.filter(mob=>questMobMatches(goal,{...mob,hp:mob.attrs.hp},target.id));
    objective=matching.length?matching:null;
    if(!objective&&route.tier){
      const peers=[...population];
      for(const slot of bossRegistry.coreSlots(target.id)){
        const boss=placeWorldBoss(target,nextLayout,slot,peers);
        if(!boss)continue;
        if(slot.tier===route.tier){objective=boss;break;}
        peers.push(boss);
      }
    }
  }
  const alignment=hardStats().alignment;
  return nearestQuestLanding(target,nextLayout,objective??target.landmarks?.[0]??target.spawn,
    at=>zoneManager.permitsSanctuaryEntry(nextLayout,at,alignment));
}

function followWorldNavigation(){
  if(!worldNavigation||worldNavigation.paused||!region||regionTransit||carriage.active||combat?.player.hp===0||
    combat?.skills.rampageAt(gameClock.now()))return;
  const {id,tier,point,npcId,walk,quest,voyage,automatic,grind}=worldNavigation;
  if(automatic){
    const target=getRegion(id),trip=quest?.goal.route.trip;
    if(!target){finishAutoNavigation('找不到任務目的地。');return;}
    if(quest&&region.id!==target.id&&quest.goal.event!=='arrival'&&!quest.goal.route.transport&&!trip&&!voyage){
      const restriction=questBoardingRule(region.id,target.id,traveler());
      if(restriction){
        finishAutoNavigation(restriction==='red'?'紅名角色無法以任務傳送跨越文明板塊，請走陸橋或搭乘走私船。':
          '前往該板塊須達 Lv.25 或持有遠征通行證。');
        return;
      }
      const nextLayout=createLayout(target);
      const landing=questLanding(target,nextLayout,point,quest.goal);
      if(!landing){finishAutoNavigation('任務地圖沒有可安全抵達的落點。');return;}
      worldNavigation.leg=null;
      navigationStatus('傳送前往 '+target.name);
      const route=worldNavigation;
      if(transitTo(target,landing,nextLayout,'任務傳送 · 已抵達 '+target.name)&&!regionTransit){
        queueMicrotask(()=>{if(worldNavigation===route)followWorldNavigation();});
        requestFrame();
      }
      return;
    }
    const goTo=trip?getRegion(trip.from):voyage?mainTown:target;
    if(trip&&region===goTo)return startAutoBoarding(trip);
    if(voyage&&region===mainTown){
      const ride=vehicleRoutes(mainTown.id,voyage).find(route=>route.to===id);
      if(ride&&!quoteRestriction(ride)&&loot.wallet>=discountTransport(ride.fare,ride))return startAutoBoarding(ride);
      finishAutoNavigation('搭乘所需的潮紋幣、等級或通行證尚未備齊。');
      return;
    }
    if(region!==goTo){
      const leg=planAutoNavigation(region.id,goTo.id,getRegion,{known:loot.unlockedStations,rule:quoteRestriction,
        fare:route=>discountTransport(route.fare,route),wallet:loot.wallet,failed:worldNavigation.failed});
      if(leg?.ride)return startAutoBoarding(leg.ride);
      if(leg?.gate){
        worldNavigation.leg='gate/'+region.id+'/'+leg.gate.to;
        navigationStatus('步行前往 '+getRegion(leg.gate.to).name+' → '+target.name);
        if(!step&&leg.gate.mode!=='boundary'&&player.x===leg.gate.x&&player.y===leg.gate.y)followPortal(leg.gate);
        else if(!moveTo({...openBorderTarget(region,leg.gate),waypoint:true,navigation:true}))retryAutoRoute('road');
        return;
      }
      finishAutoNavigation('目前找不到符合條件的路線。');
      return;
    }
    worldNavigation.leg=null;
    navigationStatus('前往 '+(quest?.goal.label??target.name));
    if(!quest&&tier){
      beginQuestHunt({event:'kill',match:{tier},route:{tier,zone:id},label:target.name},{},'kill',true,worldNavigation);
      return;
    }
    if(quest){completeQuestRoute(quest,worldNavigation);return;}
    finishAutoNavigation();
    if(grind&&combat?.player.hp){startPatrol(displayedPlayer(gameClock.now()));return;}
    const npc=npcId&&layout.npcs.find(person=>person.id===npcId);
    if(npc){meetTownNpc(npc);return;}
    if(point)moveTo({...point,waypoint:true});
    return;
  }
  if(voyage&&region===mainTown){
    const npc=layout.npcs.find(person=>person.id===serviceNpcId(voyage));
    if(!npc){worldNavigation=null;return;}
    worldNavigation.boarding={from:mainTown.id,to:id,kind:voyage};
    meetTownNpc(npc);return;
  }
  const target=getRegion(voyage?mainTown.id:id);
  if(target)navigationStatus('前往 '+target.name);
  if(region===target){
    worldNavigation=null;
    if(quest){completeQuestRoute(quest);return;}
    const npc=npcId&&layout.npcs.find(person=>person.id===npcId);
    if(npc){meetTownNpc(npc);return;}
    const mark=point??(tier?bossApproach(tier):null);
    if(mark){moveTo({...mark,waypoint:true});return;}
    if(tier){setStatus('首領目前未現身。');openRegionRadar();}
    return;
  }
  const booking=transportNavigation(region.id,target.id,getRegion,traveler(),loot.unlockedStations,walk);
  if(booking?.from===region.id){
    const npc=layout.npcs.find(person=>person.id===booking.npcId);
    if(npc){
      worldNavigation.boarding=booking;
      if(meetTownNpc(npc))return;
    }
  }
  const gate=routeThroughPortals(region.id,booking?.from!==region.id?(booking?.from??target.id):target.id,getRegion)?.[0]?.gate;
  if(!gate||!moveTo({...openBorderTarget(region,gate),waypoint:true,navigation:true})){
    worldNavigation=null;setStatus('目前無法尋路前往 '+target?.name);
  }
}

function finishAutoNavigation(message){
  const questRoute=Boolean(autoQuest&&worldNavigation?.quest?.entry.key===autoQuest.activeAutoQuestId);
  worldNavigation=null;
  if(message){
    if(questRoute)cancelAutoQuest();
    setStatus(message);
  }
  if(!autoQuest)paintMiniMapNavigation('');
}
function cancelAutoNavigation(){
  if(!worldNavigation&&!autoQuest||combat?.skills.rampageAt(gameClock.now()))return;
  if(autoQuest)cancelAutoQuest();
  finishAutoNavigation('已取消自動導航。');
  pathJob=destination=null;points=[];stopHunt();
  const ride=carriage.current;
  if(carriage.onBoard){
    if(ride.kind==='carriage'||ride.mode==='waiting')dismountCarriage();
    else if(!ride.leaveAtStop){carriage.requestLanding();setStatus('已取消自動導航，將於下一站離船。');}
  }
  requestFrame();
}
function retryAutoRoute(reason){
  const route=worldNavigation;
  if(!route?.automatic)return;
  if((route.voyage||route.quest?.goal.route.trip)&&route.boarding){finishAutoNavigation('目前無法登船，請至交通站確認。');return;}
  if(!route.leg){finishAutoNavigation(reason==='funds'?'潮紋幣不足。':'目前無法繼續導航。');return;}
  (route.failed??=new Set()).add(route.leg);
  delete route.boarding;
  queueMicrotask(()=>{if(worldNavigation===route)followWorldNavigation();});
}
function startAutoBoarding(ride){
  const route=worldNavigation;
  route.leg=ride.kind+'/'+ride.from+'/'+ride.to;
  route.boarding=ride;
  navigationStatus('搭乘 '+transportModes[ride.kind].name+' → '+getRegion(ride.to).name);
  const board=()=>{
    if(worldNavigation!==route)return;
    const result=boardTransport(ride,'scheduled');
    if(result!=='success')retryAutoRoute(result);
  };
  if(ride.kind!=='carriage'){board();return;}
  const npc=layout.station?.carter;
  if(!npc){retryAutoRoute('road');return;}
  if(canTalkTo(npc,2)){board();return;}
  const approaches=npcApproaches(npc,layout,player).map(point=>({...point,label:npc.name,waypoint:true,boarding:board,navigation:true}));
  if(!moveToAny(approaches))retryAutoRoute('road');
}

const firstGuideBookPrice=()=>harborSkillBooks(heroRole)[0]?.unitPrice??0;
function guideObjective(state){
  if(!region||pendingDeath)return null;
  const {used,limit}=loot.bagSlots,load=loot.load;
  if(Math.ceil(limit*.88)<=used||load.used>load.limit*.75)
    return {id:region===mainTown?'bag':'supplies',text:'背包即將滿載，點此整理或擴充'};
  if(state.book&&state.book!=='done'&&!skillLoadouts.combatBar(heroRole).some(skill=>skill?.id===state.book)){
    if(loot.knowsSkill(heroRole.id,state.book))return {id:'equip',text:'把學會的新招裝到快捷格'};
    if(loot.bookCount(state.book))return {id:'learn',text:'打開技能冊，學習剛買到的新招'};
  }
  if(!state.book){
    if(loot.wallet<firstGuideBookPrice()&&(state.seenMerchant||region!==mainTown))
      return {id:'funds',text:'步驟 1：打怪存技能書費（'+loot.wallet+'/'+firstGuideBookPrice()+'）'};
    return {id:'book',text:'步驟 1：前往購買第一本職業技能書'};
  }
  if(!state.church)return {id:'church',text:'步驟 2：前往教堂綁定復活點'};
  if(!smartGuide?.scoutsDone)return {id:'scouts',text:'步驟 3：前往擊敗 5 隻水虎河童（'+state.scouts+'/5）'};
  if(slotSession.data.tutorialStep<5)return {id:'research',text:'步驟 4：造訪潮汐港鎮萬國研究所'};
  return null;
}
function guideExperience(id){
  const routes={
    book:{zone:mainTown.id,npcId:'merchant'},church:{zone:mainTown.id,npcId:'sanctuary-priest'},
    funds:{zone:worldMapId(1),tier:MonsterTier.NORMAL},
    research:{zone:mainTown.id,npcId:'researcher'},travel:{zone:worldMapId(51),vehicle:'ship'},scouts:{zone:worldMapId(1),tier:MonsterTier.NORMAL},
    boss:{zone:worldMapId(12),tier:MonsterTier.MAP_BOSS},
  };
  if(id==='bag'){
    byId('loot-open').click();smartGuide?.focus('bag',byId('loot-dialog'));return;
  }
  if(id==='supplies'){
    const scroll=loot.bag.find(stack=>stack.id==='return_scroll');
    if(scroll){
      const reason=useTravelScroll(lootStackKey(scroll),lootItems.return_scroll);
      if(reason)setStatus(reason);
    }else{byId('loot-open').click();setStatus('背包沒有回城卷軸，可先整理背包或擴充格數。');}
    return;
  }
  if(id==='ancient'){ancientDialog.open();return;}
  if(id==='equip'||id==='learn'){
    skillBook.open(smartGuide.firstBook);smartGuide.spotlight();return;
  }
  const route=routes[id];
  if(!route)return;
  const combatGuide=id==='scouts'||id==='funds'?id:null;
  navigateQuest({event:route.tier?'kill':null,route,guide:combatGuide,
    match:route.tier?{tier:route.tier,...(id==='scouts'?{species:guideScoutSpecies}:{})}:{},
    label:id==='scouts'?'水虎河童':id==='funds'?'河童渡口練功區':id==='boss'?'東海蟹坊主':undefined},{group:'main'});
}
function finishArrivalGuide(point,bind){
  const resume=()=>{if(worldNavigation?.paused){worldNavigation.paused=false;followWorldNavigation();}};
  if(!bind){resume();return;}
  const priest=layout?.npcs.find(npc=>npc.id==='sanctuary-priest');
  if(!priest||point.zoneId!==region.id){resume();return;}
  const paused=worldNavigation?.paused;
  if(!paused)worldNavigation={id:point.zoneId,automatic:true,paused:true};
  const navigation=worldNavigation;
  const finish=()=>{
    if(worldNavigation!==navigation)return;
    bindSanctuary(layout.sanctuary);
    if(paused)resume();else finishAutoNavigation();
  };
  if(canTalkTo(priest,2)&&layout.sanctuaryAt(player.x,player.y)===layout.sanctuary){finish();return;}
  navigationStatus('前往 '+point.churchName+' 綁定復活點');
  if(!moveToAny(npcApproaches(priest,layout,player).filter(at=>layout.sanctuaryAt(at.x,at.y)===layout.sanctuary)
    .map(at=>({...at,label:point.churchName,waypoint:true,boarding:finish,navigation:true,onFailure:()=>{
      if(paused)resume();else finishAutoNavigation('目前無法走到教堂。');
    }})))){if(paused)resume();else finishAutoNavigation('目前無法走到教堂。');}
}

function questLandmarkReach(goal){
  const mark=region?.landmarks?.[0];
  return Boolean(mark&&goal.route.zone===region.id&&!step&&Math.hypot(player.x-mark.x,player.y-mark.y)<=3.5);
}
function questMobMatches(goal,mob,zoneId=region.id){
  if(goal.event==='escort-combat')return Boolean(mob?.hp&&mob.escortBandit);
  if(!mob?.hp||mob.escortBandit||mob.localRival||mob.master||mob.trainingDummy)return false;
  if(goal.route.trophyId)return trophyForMonster(mob,zoneId)?.id===goal.route.trophyId;
  const tier=monsterTier(mob);
  if(goal.event==='pickup'||goal.event==='material')return tier===MonsterTier.NORMAL;
  return questEventMatches(goal,{type:'kill',zone:zoneId,tier,
    species:mob.ecologyElite??String(mob.id).replace(/-ecology-\d+-\d+$/u,'')});
}
function navigationStatus(detail){
  const quest=autoQuest;
  const target=getRegion(worldNavigation?.id??quest?.goal.route.zone);
  paintMiniMapNavigation(quest?'任務'+(quest.phase==='fight'?'戰鬥中':'導航中')+' · 【'+questGroups[quest.group]+'】'+
    quest.goal.label+'（'+quest.goal.done+'/'+quest.goal.count+'） · '+detail:detail,target?.name);
}

function cancelAutoQuest(){
  if(!autoQuest)return;
  autoQuest=null;
  if(worldNavigation?.quest)worldNavigation=null;
  pathJob=destination=null;points=[];
  stopHunt();questJournal.clearSpotlight();
  const confirmation=byId('quest-boss-confirm');
  if(confirmation?.open)confirmation.close('cancel');
  paintMiniMapNavigation('');requestFrame();
}

function waitForQuestTarget(message){
  finishAutoNavigation();
  if(!autoQuest){setStatus(message);return;}
  autoQuest.phase='waiting';autoQuest.retryAt=gameClock.now()+2200;
  navigationStatus(message);
}

function syncAutoQuest(){
  const quest=autoQuest;
  if(!quest||!region)return;
  if(combat?.skills.rampageAt(gameClock.now()))return;
  const current=questJournal.entry(quest.activeAutoQuestId);
  if(!current&&quest.activeAutoQuestId.startsWith('main/campaign-')){
    const completed=Number(quest.activeAutoQuestId.slice(-3));
    const next=loot.quests('main')?.rows.find(row=>row.number===completed+1&&row.accepted);
    if(next){
      if(!carriage.active&&!regionTransit&&!step&&!document.querySelector('dialog[open]'))
        navigateQuest(next.steps.find(goal=>goal.done<goal.count),next);
      return;
    }
    cancelAutoQuest();return;
  }
  if(!current||current.period!==quest.period){
    cancelAutoQuest();setStatus('任務已更新，請從日誌重新選擇。');return;
  }
  if(carriage.active||regionTransit||worldNavigation?.paused)return;
  if(!current.step){
    cancelAutoQuest();questJournal.notice('任務完成 · '+current.quest.title+(quest.group==='guild'?' · 到公會領獎':' · 點追蹤條領獎'));
    persistAdventure();return;
  }
  if(current.step.index!==quest.goal.index){
    if(quest.phase!=='next'){
      worldNavigation=null;pathJob=destination=null;points=[];stopHunt();questJournal.clearSpotlight();
      quest.phase='next';
      questJournal.notice('目標達成 · 下一步：'+current.step.label);
      navigationStatus('等待進入下一步');
    }
    if(!document.querySelector('dialog[open]')&&!step)launchQuestStep(current.step,current.quest);
    return;
  }
  const progressed=current.step.done!==quest.goal.done;
  quest.goal=current.step;
  if(quest.phase==='fight'&&!huntAnchor){
    if(progressed||quest.boss?.hp===0){launchQuestStep(current.step,current.quest);return;}
    cancelAutoQuest();return;
  }
  if(quest.phase==='fight'&&progressed)navigationStatus(quest.boss?.name??'優先討伐任務目標');
  if(quest.phase==='waiting'&&gameClock.now()>=quest.retryAt&&!document.querySelector('dialog[open]'))
    launchQuestStep(current.step,current.quest);
  if(quest.phase==='walk'&&!worldNavigation)cancelAutoQuest();
}

function selectQuestEscort(){
  const from=region.id,legal=trip=>!quoteRestriction(trip)&&loot.wallet>=discountTransport(trip.fare,trip);
  const wagon=linkedCarriageStations(from).map(to=>({kind:'carriage',from,to,fare:stationFare(from,to)})).find(legal);
  return wagon??vehicleRoutes(mainTown.id,'ship').find(legal);
}
function finishQuestRide(ride,arrival){
  const trip=worldNavigation?.quest?.goal.route.trip;
  if(!autoQuest||!trip||arrival.id!==trip.to||ride.kind!==trip.kind)return;
  finishAutoNavigation();
  autoQuest.phase='interact';
  navigationStatus(ride.escorted?'護送完成': '本趟未遇伏擊，可從任務追蹤重新啟程');
}

function openPowerAdvice(item){
  if(item.kind==='ap'){
    byId('hero-stat-attributes').querySelector('button:enabled')?.focus();
    return;
  }
  heroStats.dialog.close();
  if(item.kind==='skill')skillBook.open(item.id);
  if(item.kind==='gear')lootPane.inspect(item.id);
  if(item.kind==='collection')collectionBook.open(item.id);
  if(item.kind==='research')researchLab.open(item.id);
}

function materialGuideButton(material,dialog){
  const travelerState=traveler();
  const allowed=regions.filter(map=>map.id===region?.id||!questBoardingRule(region?.id,map.id,travelerState));
  const targets=allowed.length?allowed:regions;
  const options={level:progression.level(heroRole),zone:region?.id};
  const source=materialHuntSource(material,targets,options)??materialHuntSource(material,regions,options);
  if(!source)return null;
  const {map,tier,species,label}=source;
  const button=document.createElement('button');
  button.type='button';button.className='material-guide';
  button.textContent=map.name+' · '+label+' · 前往刷取';
  button.addEventListener('click',()=>{
    const restriction=questBoardingRule(region?.id,map.id,traveler());
    if(restriction&&map.id!==region?.id){button.textContent=restriction==='red'?'紅名無法跨文明直達。':'需要 Lv.25 或遠征通行證。';return;}
    const begin=()=>navigateQuest({label,event:'kill',match:{zone:map.id,tier,...(species?{species}:{})},route:{zone:map.id,tier},count:1},{});
    dialog?.close();begin();
  });
  return button;
}

function guildOrderEntry(id,day){
  const model=loot.guildView(false),order=model.orders.find(row=>row.id===id&&row.accepted&&!row.claimed);
  if(!order||day!==undefined&&day!==model.guild.board.day)return null;
  const event=order.item?'material':'kill';
  const route={zone:order.zone,tier:order.tier??MonsterTier.NORMAL,...(order.item?{}:{species:order.species})};
  const match=order.item?{item:order.item}:{tier:order.tier,species:order.species,zone:order.zone};
  const step={index:0,event,route,match,label:order.title,count:order.count,done:order.done};
  return {period:model.guild.board.day,step:order.ready?null:step,quest:{key:'guild/'+id,group:'guild',title:order.title,accepted:true,steps:[step]}};
}
function navigateQuest(goal,entry){
  if(combat?.skills.rampageAt(gameClock.now()))return;
  if(towerRun||riftRun){setStatus('請先離開目前的挑戰場景。');return;}
  if(!region||carriage.active||regionTransit||returnChannel.channel||(combat?.player.hp??townVitals?.hp)===0)return;
  if(autoQuest)cancelAutoQuest();
  if(entry.accepted&&entry.key){
    const current=questJournal.entry(entry.key);
    if(!current?.step){questJournal.open(entry.group,entry.key);return;}
    if(entry.group==='guild'){
      const result=loot.guildOrder('track',entry.key.split('/')[1],current.period);
      if(result.status!=='success'){setStatus('無法追蹤這項公會委託。');return;}
    }else if(loot.quests(entry.group)?.current.tracked!==entry.key){
      const result=loot.questAction('track',entry.key,current.period);
      if(result.status!=='success'){setStatus('無法追蹤這項任務。');return;}
    }
    autoQuest={activeAutoQuestId:entry.key,group:entry.group,period:current.period,goal:current.step,phase:'walk',boss:null};
    goal=current.step;entry=current.quest;
  }
  launchQuestStep(goal,entry);
}

function launchQuestStep(goal,entry){
  if(towerRun||riftRun||!region||carriage.active||regionTransit||returnChannel.channel||(combat?.player.hp??townVitals?.hp)===0)return;
  const route={...goal.route};
  if(autoQuest){autoQuest.goal=goal;autoQuest.phase='walk';autoQuest.boss=null;}
  if(route.scout){
    const local=fieldNpcs.find(npc=>npc.kind==='scout'&&npc.expires>loot.now()&&!loot.hasRescued(npc.id));
    const number=worldNumber(region.id)??1, now=loot.now();
    const nearby=local?null:regions.filter(candidate=>worldNumber(candidate.id)!==null&&candidate!==region)
      .sort((a,b)=>Math.abs(worldNumber(a.id)-number)-Math.abs(worldNumber(b.id)-number))
      .find(candidate=>fieldEventSchedule(candidate,now).some(npc=>npc.kind==='scout'&&!loot.hasRescued(npc.id)));
    if(!local&&!nearby){
      byId('quest-journal').close();waitForQuestTarget('等待受傷的遠征軍出現。');return;
    }
    route.zone=local?region.id:nearby.id;route.scoutId=local?.id;
  }
  if(route.transport){
    const trip=selectQuestEscort();
    if(!trip){cancelAutoQuest();setStatus('目前沒有可搭乘的護送路線。請備妥船資並確認搭乘資格。');return;}
    route.trip=trip;route.zone=trip.to;
  }
  if(!route.zone&&route.tier===MonsterTier.REGION_BOSS){
    const candidates=[50,100,150,195].map(worldMapId), now=bossRegistry.time();
    const currentNumber=worldNumber(region.id)??1;
    const open=candidates.map(id=>bossRegistry.coreSlots(id).find(slot=>slot.tier===route.tier)).filter(Boolean)
      .sort((a,b)=>Number(a.readyAt>now)-Number(b.readyAt>now)||
        Math.abs(worldNumber(a.mapId)-currentNumber)-Math.abs(worldNumber(b.mapId)-currentNumber));
    route.zone=open[0]?.mapId;
  }
  if(!route.zone){cancelAutoQuest();return;}
  byId('quest-journal').close();
  byId('adventurer-guild').close();
  toggleAtlas(false);stopHunt();stopManualAttack();held.clear();joystick.cancel();points=[];destination=pathJob=null;
  worldNavigation={id:route.zone,quest:{goal:{...goal,route},entry},voyage:route.vehicle,automatic:true};
  followWorldNavigation();requestFrame();
}
function completeQuestRoute({goal,entry},navigation=null){
  const route=goal.route, action=questArrivalAction(goal);
  const done=()=>{if(navigation===worldNavigation&&navigation)finishAutoNavigation();};
  const opened=()=>{done();if(autoQuest){autoQuest.phase='interact';navigationStatus('可執行目標');}};
  const open=()=>{opened();questJournal.open(entry.group,entry.key);};
  if(action==='trial'){opened();towerUI.open();return;}
  if(action==='ancient'){opened();ancientDialog.open();return;}
  if(action==='bag'){
    opened();byId('loot-open').click();
    questJournal.spotlight(byId('loot-dialog'),'#bag-expansion summary');return;
  }
  if(action==='npc'){
    const npc=route.scout?fieldNpcs.find(person=>person.kind==='scout'&&person.expires>loot.now()&&!loot.hasRescued(person.id)):
      layout.npcs.find(person=>person.id===route.npcId);
    if(!npc){waitForQuestTarget('等待任務 NPC 出現。');return;}
    meetTownNpc(npc,success=>{
      if(!success){finishAutoNavigation('目前無法接近任務 NPC。');return;}
      opened();
      if(route.npcId==='researcher'){
        if(goal.event==='passive')byId('research-pages').querySelector('[data-research-page=passive]').click();
        questJournal.spotlight(byId('research-lab'),questControl(goal));
      }else{
        if(route.npcId==='smith'&&['forge','silver','mythic'].includes(goal.event))economyPane.select('forge');
        questJournal.spotlight(npcDialog,questControl(goal));
      }
    });
    return;
  }
  if(action==='landmark'){
    if(questLandmarkReach(goal)){open();return;}
    const mark=region.landmarks[0];
    if(!mark){finishAutoNavigation('目前找不到這處任務地標。');return;}
    const candidates=[[1,0],[-1,0],[0,1],[0,-1],[2,0],[-2,0],[0,2],[0,-2]]
      .map(([x,y])=>({x:mark.x+x,y:mark.y+y,label:mark.label,waypoint:true,boarding:open,navigation:Boolean(navigation)}))
      .filter(point=>!layout.getCell(point.x,point.y).blocked);
    if(!moveToAny(candidates))done();return;
  }
  if(action==='hunt'||action==='boss'){
    const fieldGoal=goal.event==='material'?{...goal,event:'pickup',route:{...route,tier:MonsterTier.NORMAL}}:goal;
    beginQuestHunt(fieldGoal,entry,goal.event,true,navigation);return;
  }
  opened();
}
function questControl(goal){
  const {event,match={}}=goal;
  switch(event){
    case 'book':return '#npc-shop:has([data-guide-book][aria-pressed="true"]) #npc-shop-buy, #npc-shop:not(:has([data-guide-book][aria-pressed="true"])) [data-guide-book]';
    case 'sanctuary':return '#sanctuary-bind';
    case 'rescue':return '#npc-rescue';
    case 'enchant':return '#npc-economy select';
    case 'passive':return '[data-start-passive]';
    case 'researchComplete':return '[data-start-research]';
    case 'silver':return '#town-forge-silver';
    case 'forge':case 'mythic':return '#town-forge-tier';
    default:return null;
  }
}


function beginQuestHunt(goal,entry,event=goal.event,approachFirst=false,navigation=null){
  const done=()=>{if(navigation&&navigation===worldNavigation)finishAutoNavigation();};
  if(!combat?.player.hp){done();return;}
  const now=gameClock.now(), at=displayedPlayer(now);
  const target=combat.huntTarget(at,now,mob=>questMobMatches(goal,mob),at,Math.hypot(region.width,region.height));
  if(!target){
    if(!autoQuest&&navigation){
      if(goal.route.trophyId&&[MonsterTier.NORMAL,MonsterTier.ELITE].includes(goal.route.tier)){
        done();startPatrol(at,{goal,event});setStatus('正在搜尋指定收藏的怪物，等待刷新。');return;
      }
      finishAutoNavigation(goal.route.trophyId?'指定首領尚未刷新或輪替，可在區域雷達查看。':'首領尚未重生，可在區域雷達查看倒數。');
      openRegionRadar();return;
    }
    waitForQuestTarget('任務目標尚未出現，等待刷新。');return;
  }
  const confirmed=autoQuest;
  function fight(){
    if(confirmed&&autoQuest!==confirmed)return;
    const point=displayedPlayer(gameClock.now());
    if(!target.hp){waitForQuestTarget('等待可討伐的任務目標。');return;}
    const boss=bossAssistTarget(target);
    if(boss){
      if(!beginBossAssist(target,gameClock.now(),point,{confirmed:true})){cancelAutoQuest();return;}
    }else startPatrol(point,{goal,event,guide:goal.guide});
    combat.select(target);
    if(confirmed){confirmed.phase='fight';confirmed.boss=boss?target:null;navigationStatus(target.name);}
  }
  function start(){
    const moment=gameClock.now(),point=displayedPlayer(moment),currentTarget=positionAt(target,moment);
    if(navigation&&worldNavigation!==navigation)return;
    if(approachFirst&&target.hp&&Math.hypot(point.x-currentTarget.x,point.y-currentTarget.y)>questArrivalRadius){
      beginQuestHunt(goal,entry,event,true,navigation);return;
    }
    done();
    if(!bossAssistTarget(target)||autoHuntBoss(target,huntPreferences.autoAttackBosses)){fight();return;}
    combat.select(target);
    if(confirmed){confirmed.phase='confirm';navigationStatus('等待確認討伐 '+target.name);}
    if(!questJournal.confirmBoss(target.name,accepted=>{
      if(autoQuest!==confirmed)return;
      if(accepted)fight();else if(confirmed)cancelAutoNavigation();
    })&&confirmed)cancelAutoQuest();
  }
  if(!layout.isSafeArea(at.x,at.y)&&(!approachFirst||Math.hypot(at.x-target.x,at.y-target.y)<=questArrivalRadius)){start();return;}
  const approach=questApproaches(layout,target,at,(x,y)=>!layout.isSafeArea(x,y)&&!gates.has(sortedKey(x,y))&&
    Math.hypot(x-target.x,y-target.y)>=1)
    .map(point=>({...point,label:target.name,waypoint:true,boarding:start,navigation:Boolean(navigation),
      arriveEarly:(hero,time)=>{
        const at=positionAt(target,time);
        return target.hp&&Math.hypot(hero.x-at.x,hero.y-at.y)<=questArrivalRadius;
      }}));
  if(!moveToAny(approach)){
    if(navigation===worldNavigation&&navigation)finishAutoNavigation('附近沒有可抵達的交戰位置。');
    else setStatus('附近沒有可抵達的交戰位置。');
  }
}
function walkToBookmark(entry){
  const next=getRegion(entry.region);
  if(!next)return;
  const targetLayout=next===region?layout:worldChunks.load(next);
  let point={x:entry.x,y:entry.y};
  if(!canBookmarkTile(next,targetLayout,point.x,point.y)){
    let nearest=Infinity;
    point=null;
    for(let dy=-8;dy<=8;dy++)for(let dx=-8;dx<=8;dx++){
      const distance=dx*dx+dy*dy, x=entry.x+dx, y=entry.y+dy;
      if(distance>=nearest||distance>64||!canBookmarkTile(next,targetLayout,x,y))continue;
      nearest=distance;point={x,y};
    }
    if(!point){setStatus('這處記憶座標目前不可步行抵達。');return;}
  }
  chooseCoreRoute(next,undefined,{...point,label:entry.name});
}


function openAdventurePanel(){
  if(combat?.skills.rampageAt(gameClock.now()))return;
  held.clear();joystick.cancel();clearGroundAim();stopManualAttack();
  if(!huntAnchor&&!worldNavigation&&!returnChannel.channel){points=[];destination=pathJob=null;}
  requestFrame();
}

function syncAdventurePause(){
  gameClock.setPaused(requestedPause);
  if(gameClock.paused)parkScene();else requestFrame();
}

function requestFrame() {
  if(!region||frameRequested||document.hidden||gameClock.paused)return;
  frameRequested=true;
  if(powerIdle.active){
    powerIdleTimer=setTimeout(()=>tick(performance.now()),Math.max(0,powerIdleFrameMs-performance.now()+lastPowerFrame));
  }else{
    // The tick keeps simulation responsive even on animation frames that do not paint.
    sceneAnimation=requestAnimationFrame(tick);
  }
}

let powerIdleTimer=0,lastPowerFrame=-Infinity;
let lastLabReadout=0,lastCombatHud=0,lastRenderFrame=-Infinity,idleFrameCredit=0,lastWagonSound=null,questRevision=-1;
let lastPlayerInput=performance.now();
function notePlayerInput(){
  lastPlayerInput=performance.now();
  requestFrame();
}
addEventListener('pointerdown',notePlayerInput,{capture:true,passive:true});
addEventListener('keydown',notePlayerInput,{capture:true});
const fieldQuest=byId('field-quest');
function refreshFieldQuest(){
  if(questRevision===loot.revision||sandbox)return;
  questRevision=loot.revision;
  const counts=loot.bounties;
  const entry=Object.entries(MonsterTierConfig).find(([tier])=>Object.hasOwn(counts,tier));
  const gathering=loot.npcQuest==='active';
  fieldQuest.hidden=!entry&&!gathering;
  if(entry){
    const [tier,config]=entry;
    fieldQuest.textContent='懸賞 '+counts[tier]+'/'+config.quota;
    fieldQuest.title=config.label+'懸賞 '+counts[tier]+' / '+config.quota;
  }else if(gathering){
    const supply=Math.min(harborQuest.quantity,loot.countItem(harborQuest.item));
    fieldQuest.textContent='止血草 '+supply+'/'+harborQuest.quantity;
    fieldQuest.title=harborQuest.title+' '+supply+' / '+harborQuest.quantity;
  }
}
function parkScene(){
  procession.reset();
  held.clear();joystick.cancel();
  if(groundAim)clearGroundAim();
  clearTimeout(streetTimer);streetTimer=undefined;
  clearTimeout(powerIdleTimer);powerIdleTimer=0;lastPowerFrame=-Infinity;
  cancelAnimationFrame(sceneAnimation);sceneAnimation=0;frameRequested=false;lastRenderFrame=-Infinity;idleFrameCredit=0;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)parkScene();else requestFrame();});
addEventListener('pagehide',parkScene);
addEventListener('pageshow',requestFrame);
function syncRampageHunt(form,now){
  if((form??null)===rampageScene)return;
  rampageScene=form??null;
  rampagePathKey=rampagePathTarget=null;
  rampagePathAt=0;
  pathJob=destination=null;points=[];
  autoPath=false;
  if(form){
    wasAutoBeforeFrenzy=Boolean(huntAnchor);
    stopManualAttack();clearGroundAim();joystick.cancel();held.clear();
    if(returnChannel.channel)clearReturnChannel('反噬暴走中，卷軸讀條已中斷。');
    setStatus(form.name+' · 反噬暴走中');
  }else{
    updateStrainHud(heroRole.id,combat.skills.strain,now,null);
    if(wasAutoBeforeFrenzy&&huntAnchor&&combat.player.hp){
      huntNext=bossDodgeUntil=bossDodgeRetry=0;
      setStatus(forceAutoBossTarget?'自動討伐 · '+forceAutoBossTarget.name:'自動攻擊 · 全圖巡邏');
    }else if(combat.player.hp){
      if(worldNavigation)followWorldNavigation();
      else setStatus(defaultHint);
    }
    wasAutoBeforeFrenzy=false;
  }
  syncHuntButton();
}

function steerRampage(form,at,now){
  updateStrainHud(heroRole.id,combat.skills.strain,now,form);
  const aim=combat.rampageAim(at,now);
  if(!aim?.move){
    if(aim)heroFacing=heroHeadingOf(aim.point.x-at.x,aim.point.y-at.y,heroFacing);
    if(pathJob?.kind==='rampage')pathJob=null;
    points=[];destination=null;
    rampagePathTarget=null;
    return;
  }
  const key=sortedKey(Math.round(aim.point.x),Math.round(aim.point.y));
  if(aim.unit!==rampagePathTarget){
    if(pathJob?.kind==='rampage')pathJob=null;
    points=[];destination=null;
    rampagePathAt=0;
  }
  if(now<rampagePathAt||rampagePathKey===key&&(pathJob||points.length))return;
  rampagePathKey=key;
  rampagePathTarget=aim.unit;
  rampagePathAt=now+350;
  approachAttackTarget(aim.unit,now,true,{...aim,origin:at});
}

function tick(realNow) {
  frameRequested=false;sceneAnimation=powerIdleTimer=0;
  if(!region||!width||document.hidden||gameClock.paused)return;
  const now=gameClock.now(realNow);
  if(powerIdle.active)lastPowerFrame=realNow;
  const frameStart=performance.now();
  advanceTransit(now);
  advanceHuntResupply(now);
  advanceCarriage(now);
  if(now>=lastHardcoreHud){
    lastHardcoreHud=now+200;
    const hard=hardStats(), mood=alignmentStatus(hard.alignment,hard.purpleUntil,loot.now());
    hardcoreHud.hidden=Boolean(sandbox);
    hardcoreHud.textContent=mood.label+' '+hard.alignment+' · 活力 '+hard.vitality+'/'+vitalityCap;
    hardcoreHud.style.color=heroNameplate.style.color=mood.color;
    updateStrainHud(heroRole.id,combat?.skills.strain??0,now,combat?.skills.rampageAt(now));
    const seconds=Math.max(0,Math.ceil((soulWeaknessUntil-Date.now())/1000)), weakness=seconds>0;
    const label=byId('soul-weakness');
    if(label){
      label.hidden=!weakness||Boolean(deathDialog?.open);
      if(weakness)label.textContent='靈魂虛弱 · 六項素質 −10% · '+seconds+' 秒';
    }
    if(weakness!==lastWeakness){
      lastWeakness=weakness;
      combat?.refreshStats();
      if(!weakness){soulWeaknessUntil=0;flushCharacter();}
    }
  }
  if(!sandbox&&now>=lastBossWarning){
    lastBossWarning=now+1000;
    const stamp=bossRegistry.time();
    for(const slot of bossRegistry.coreSlots(worldBossMapId)){
      if(slot.tier!==MonsterTier.WORLD_BOSS||slot.readyAt<=stamp||slot.readyAt-stamp>300_000)continue;
      if(lastWorldWarnings.get(slot.id)!==slot.readyAt){
        lastWorldWarnings.set(slot.id,slot.readyAt);
        showBossAnnouncement('世界首領公告 · '+slot.name+' 將於 '+formatBossWait(Math.ceil((slot.readyAt-stamp)/1000))+' 後降臨萬神終焉祭壇',true);
      }
    }
  }
  if(carriage.riding)combat?.observeCarriageTravel(displayedPlayer(now),now);
  if(combat&&(combat.player.profile.hasteStages??0)!==haste())combat.refreshStats();
  const walkRegion=region;
  let walkedDistance=0,stepFinishedAt=now,townProfile;
  const walkingProfile=()=>combat?.player.profile??(townProfile??=progression.profile(heroRole));
  if(step?.locomotion){
    const pace=combat?.skills.afflictions.can('move',now)===false?0:displayMovement(walkingProfile(),now).factor;
    walkedDistance=advanceWalkStep(step,now,pace);
  }
  if(step&&(step.locomotion?step.progress===1:now-step.began>=step.duration)){
    player = { x: step.x, y: step.y };
    if(step.locomotion){stepFinishedAt=step.sampledAt;discoverCarriageStation();fieldGuide?.advance('move');}
    step = null;
    const crossed = crossBoundary();
    const gate = crossed ? null : gates.get(sortedKey(player.x, player.y));
    if (gate && (!isFieldBoundary(gate) || (!points.length && !held.size && !joystick.direction))) followPortal(gate);
    updatePlayerInterface();
    if (destination && (player.x === destination.x && player.y === destination.y||
        destination.arriveEarly?.(player,now))) {
      setStatus('已抵達 ' + destination.label);
      const target=destination;
      destination=null;
      if(target.arriveEarly)points=[];
      finishWalk(target);
    }
  }
  const {simulate,manual:frameManual}=combatFrameAccess({transit:carriage.onBoard||regionTransit,overlay:adventureOverlayOpen()});
  let form=combat?.skills.rampageAt(now);
  let manual=frameManual&&!form;
  if(!manual&&joystick.active)joystick.cancel();
  if(!manual&&groundAim)clearGroundAim();
  if(combat&&(simulate||returnChannel.channel)){
    if(towerRun&&realNow>=towerRun.deadline){finishTower('timeout');return;}
    if(riftRun&&realNow>=riftRun.until){finishRift('秘境時限已到，已返回入口。');return;}
    if(!form&&!rampageScene&&combat.player.hp&&huntAnchor&&!returnChannel.channel)checkHuntSafety(now,true);
    const at=displayedPlayer(now);
    combat.update(now,at);
    if(riftRun){
      if(!combat.player.hp){finishRift('秘境挑戰結束，已返回入口。');return;}
      syncRiftButton(realNow);
    }
    form=combat.skills.rampageAt(now);
    manual=frameManual&&!form;
    syncRampageHunt(form,now);
    if(towerRun){
      const outcome=trialOutcome(combat.player,combat.units,realNow,towerRun.deadline);
      if(outcome){finishTower(outcome);return;}
      towerUI.update(towerRun.floor,Math.ceil((towerRun.deadline-realNow)/1000),combat.units.filter(unit=>unit.hp).length);
    }
    finishCarriageEscort(now);
    if(!carriage.onBoard)advanceReturnChannel(now);
    if(!combat){requestFrame();return;}
    gameAudio.syncCombat(combat,now);
    if(fieldGuide?.step===4&&region.id==='core-bamboo'&&combat.impacts.some(hit=>hit.confirmed&&hit.actualAmount>0&&now-hit.time<170))fieldGuide.advance('hit');
    if(step&&!step.locomotion&&!step.forced&&!combat.skills.afflictions.can('move',now))step=null;
    const dash=combat.skills.takeMove(now);
    if(dash&&combat.player.hp&&(dash.forced||combat.skills.afflictions.can('move',now))) {
      const x=Math.round(dash.x),y=Math.round(dash.y), start=displayedPlayer(now);
      if(!returnChannel.channel&&traceWalkable(layout,start,{x,y},(tx,ty)=>!layout.isSafeArea(tx,ty)&&!gates.has(sortedKey(tx,ty)))) {
        if(dash.meleeContact){
          if(dash.mode==='run'){
            player={x:start.x,y:start.y};
            step={x,y,began:now,duration:dash.duration,skillRush:true};
          }else{player={x,y};step=null;}
          const foe=combat.selected;
          if(foe?.hp){const target=positionAt(foe,now);heroFacing=heroHeadingOf(target.x-x,target.y-y,heroFacing);}
          updatePlayerInterface();
        }else{
          player={x:Math.round(start.x),y:Math.round(start.y)};
          const distance=Math.hypot(x-player.x,y-player.y);
          if(distance>.1){
            const blink=['blink','draw','backstep'].includes(dash.mode);
            const projectionBackstep=dash.mode==='projectionBackstep';
            step={x,y,began:now,duration:blink?1:Math.max(115,distance*(projectionBackstep?85:50)),forced:dash.forced,projectionBackstep};
          }
        }
      }else if(combat.skills.motion?.visualDestination)combat.skills.motion.visualBlocked=true;
    }
    if (!combat.player.hp) {
      step = null;
      points = [];
      destination = null;
      held.clear();joystick.cancel();stopManualAttack();clearGroundAim();
      if(huntAnchor)stopHunt();
    }else if(form){
      updateHunt(now,displayedPlayer(now),form);
    }else if(!carriage.onBoard&&!returnChannel.channel&&!regionTransit&&!checkHuntSafety(now)&&combat){
      const aimed=displayedPlayer(now);
      if(!groundAim){
        updateHunt(now,aimed);
        if(manual)updateManualAttack(now,aimed);
      }
      const pending=combat.skills.casting?combat.skills.motion?.spec:null;
      autoPotions.tick({hp:combat.player.hp,maxHp:combat.player.maxHp,mp:combat.skills.mp,maxMp:combat.skills.maxMp,now,
        skipMp:Boolean(pending?.mana),skipHp:Boolean(pending?.heal||pending?.renew)});
    }
    if(combat&&!powerIdle.active&&now>=lastCombatHud){
      lastCombatHud=now+42;refreshCombatPanel(now);
      updateEncounterHud(combat.units,displayedPlayer(now),now);
    }
  }
  const walkAllowed=simulate&&Boolean(form||manual||huntAnchor||worldNavigation);
  const dodgeWalking=(forceAutoBossTarget&&bossDodgeUntil>now||fieldDodgeUntil>now)&&autoPath;
  const actionUntil = Math.max(dodgeWalking?-Infinity:combat?.heroStrike?.ends??-Infinity,
    combat?.skills.motion?.lock??-Infinity,combat?.player.staggerUntil??0);
  const canMove=!returnChannel.channel&&!regionTransit&&(combat?.skills.afflictions.can('move',now)??true);
  if(!combat){recoverInTown(now,walkingProfile());advanceReturnChannel(now);}
  if(walkAllowed&&pathJob)advancePath(156,performance.now()+1.55);
  if (walkAllowed && canMove && !step && now >= actionUntil && (!combat || combat.player.hp)) {
    const next = points.shift() ?? (manual?manualStep():null);
    if(next&&!permitsSanctuary(next)){
      points=[];destination=null;setStatus('聖殿守衛拒絕紅名角色進入。');
    }else if (next) {
      combat?.stand();
      if (next.x + next.y !== player.x + player.y) heading = Math.sign(next.x + next.y - player.x - player.y);
      const distance = Math.hypot(next.x - player.x, next.y - player.y);
      heroFacing=heroHeadingOf(next.x-player.x,next.y-player.y,heroFacing);
      const sampledAt=region===walkRegion?Math.max(now-40,stepFinishedAt):now;
      step={...next,locomotion:true,length:distance,progress:0,sampledAt};
      if(sampledAt<now)walkedDistance+=advanceWalkStep(step,now,displayMovement(walkingProfile(),now).factor);
    }
  }
  if(carriage.riding&&carriage.current.kind==='carriage'){
    const wagon=carriage.current.position;
    if(lastWagonSound)gameAudio.step(Math.hypot(wagon.x-lastWagonSound.x,wagon.y-lastWagonSound.y),'road',true);
    lastWagonSound=wagon;
  }else{
    lastWagonSound=null;
    if(walkedDistance>0){
      const at=displayedPlayer(now),cell=layout.getCell(Math.round(at.x),Math.round(at.y));
      gameAudio.step(walkedDistance,cell.shallow?'shallow-water':cell.terrain);
    }
  }
  if(!combat&&simulate&&!carriage.riding&&townFollowersActive())updateTownFollowers(displayedPlayer(now),now,walkingProfile());
  gaitPose=locomotion.advance(heroRole,now,{distance:walkedDistance,moving:Boolean(step?.locomotion&&canMove),
    heading:heroFacing,reduced:reducedMotion.matches});
  if(gaitPose?.landingFoot&&!powerIdle.active&&!surveyingCapital&&!carriage.riding){
    const poseFeet=heroRole.id==='greatsword'?greatswordFootPose:samuraiFootPose;
    const foot=poseFeet(gaitPose.index,gaitPose.phase,gaitPose.amp).find(entry=>entry.side===gaitPose.landingFoot);
    const at=displayedPlayer(now), dx=foot.contactX/(2*isoTilemap.halfWidth),dy=foot.contactY/(2*isoTilemap.halfHeight);
    const dust=combat?battleEffects():townDust??=new VFXManager();
    dust.burst({x:at.x+dx-dy,y:at.y+dx+dy},now,'#cdb49a',renderSettings.lowPowerRender?1:3,
      {size:1.25,gain:.28,height:0,shape:'mote'});
    tpDustUntil=now+560;
  }
  const entourage=heroRole.id==='taoist'&&simulate&&step?.locomotion&&gaitPose.moving&&
    !form&&!powerIdle.active&&!surveyingCapital&&!carriage.riding&&canMove&&
    now>=actionUntil&&!combat?.skills.casting?sceneSummons():null;
  const marching=entourage?.some(pet=>pet.bonded&&pet.hp>0&&pet.expires>now);
  const processionAt=marching?displayedPlayer(now):null;
  const hopBeat=entourage?.some(pet=>pet.bonded&&now-(pet.landedAt??-Infinity)<75);
  procession.update(now,marching,()=>nearProcessionListeners(processionAt,now),processionAt,Boolean(hopBeat));
  if(!carriage.onBoard)lootPane.tick(now,region.id,displayedPlayer(now),(combat?.player.hp??townVitals?.hp)>0&&!deathDialog?.open);
  const automatic=Boolean(form||huntAnchor||worldNavigation&&!worldNavigation.paused);
  const renderFps=effectiveRenderFps(renderSettings.fpsCap,automatic,realNow-lastPlayerInput,powerIdle.active);
  const smartIdle=renderFps===15&&!powerIdle.active;
  if(!smartIdle)idleFrameCredit=0;
  const previousRenderFrame=lastRenderFrame;
  const rendered=powerIdle.active||renderFrameDue(realNow,previousRenderFrame,renderFps,idleFrameCredit);
  if(rendered){
    resizeRenderSurface();
    drawScene(now);
    if(smartIdle)idleFrameCredit=advanceIdleRenderCredit(realNow-previousRenderFrame,idleFrameCredit);
    lastRenderFrame=realNow;
  }
  if(!combat)rageGauge.advance(now);
  const rage=rageGauge.view(now,heroRole.id);
  updateRageHud(rage,rage.ready&&rageAllowed(displayedPlayer(now)));
  if(powerIdle.active){
    powerIdle.update(realNow);
    requestFrame();
    return;
  }
  if(!worldNavigation&&!autoQuest)paintMiniMapNavigation('');
  refreshFieldQuest();
  if(rendered)drawMinimap(now);
  if(sandbox?.showTelemetry&&now>=lastLabReadout){
    lastLabReadout=now+180;
    updateLabReadout(now);
  }
  if(rendered&&portraitWorker&&npcDialog.open)drawWorkerPortrait(now);
  if(rendered&&(region.core||portraitHud.matches&&combat)&&simulate){
    // Judge missed frames relative to the current cap, including intentional idle throttling.
    const interval=Number.isFinite(previousRenderFrame)?(realNow-previousRenderFrame)*renderFps/60:1000/60;
    renderBudget.observe(performance.now()-frameStart,interval);
  }
  const workingStreet = visibleNpcs.some(node => node.sx >= -25 && node.sx <= width / scale + 25 &&
    node.sy <= height / scale + 60);
  const contact=now-(combat?.heroContact?.time??-Infinity)<180;
  const inMotion=(combat?.heroStrike?.ends??-Infinity)>now||(combat?.skills.motion?.lock??-Infinity)>now;
  const animateBiome=region.core&&simulate&&!document.hidden&&!reducedMotion.matches;
  if(!rendered||form||animateBiome||pathJob&&walkAllowed||carriage.active||regionTransit||returnChannel.channel||step||walkAllowed&&canMove&&points.length || (simulate&&!document.hidden&&!reducedMotion.matches&&(contact||inMotion||gaitPose?.settling||now<tpDustUntil))) requestFrame();
  else if ((combat||townFollowersActive()||procession.call||now<processionPaperUntil||soulWeaknessUntil>0||townVitals&&(townVitals.hp<townVitals.maxHp||townVitals.mp<townVitals.maxMp)|| ((!surveyingCapital && (region.capital || workingStreet || gaitPose) || portraitWorker) && !reducedMotion.matches)) &&
    !document.hidden && streetTimer === undefined) {
    streetTimer = setTimeout(() => {
      streetTimer = undefined;
      requestFrame();
    }, combat ? (combat.impacts.length || combat.heroStrike?.ends>now || combat.skills.visuals.length || combat.skills.supportEffects.length || combat.units.some(mob => mob.active || mob.step) ? 32 : 72) : 84);
  }
}


function moveTo(target,attackTarget=null,automatic=false){
  return moveToAny([target],attackTarget,automatic);
}
function moveToAny(targets,attackTarget=null,automatic=false,rampage=false){
  if(!rampage&&combat?.skills.rampageAt(gameClock.now()))return false;
  if(!targets.length||carriage.onBoard||regionTransit||returnChannel.channel||deathDialog?.open||(combat?.player.hp??townVitals?.hp)===0)return false;
  targets=targets.filter(permitsSanctuary);
  if(!targets.length){setStatus('紅名角色無法進入正規聖殿。');return false;}
  const origin=step??player;
  pathJob={targets:[...targets],attackTarget,automatic,origin,region,navigation:targets.some(target=>target.navigation)?worldNavigation:null,
    kind:rampage?'rampage':automatic?(huntAnchor?'hunt':'attack'):null};
  const accepted=advancePath(72,performance.now()+1.1);
  if(pathJob){
    points=[];destination=null;
    if(!automatic)setStatus('正在尋路…');
    requestFrame();
  }
  return accepted;
}
function advancePath(nodes,deadline){
  const job=pathJob;
  if(!job)return false;
  if(job.region!==region||combat?.player.hp===0||carriage.onBoard||regionTransit||returnChannel.channel||
    job.attackTarget&&!job.attackTarget.hp){pathJob=null;return false;}
  const {origin:start,attackTarget,automatic}=job;
  while(job.search||job.targets.length){
    if(!job.search){
      const target=job.targets.shift();
      const crosses=districtView&&(districtView.owner(start.x,start.y)!==region||districtView.owner(target.x,target.y)!==region);
      const search=crosses?districtView:layout;
      const canEnter=(x,y)=>{
        if(!permitsSanctuary({x,y}))return false;
        if(crosses&&(x<Math.min(start.x,target.x)-80||x>Math.max(start.x,target.x)+80||
          y<Math.min(start.y,target.y)-80||y>Math.max(start.y,target.y)+80))return false;
        const gate=crosses?districtView.portalAt?.(districtView.owner(x,y),x,y):gates.get(sortedKey(x,y));
        if(job.kind==='hunt')return !gate&&x>=0&&y>=0&&x<region.width&&y<region.height&&bossDetourAllows(start,x,y);
        if(automatic)return !gate&&!layout.isSafeArea(x,y);
        return !gate||x===target.x&&y===target.y||crosses&&gate.mode==='road'&&
          districtView.owner(x,y)?.kind==='field'&&getRegion(gate.to).kind==='field';
      };
      job.target=target;
      job.cell=search.getCell(target.x,target.y);
      job.search=createPathSearch(search,start,target,canEnter,job.navigation?pathSearchLimit:automatic&&job.kind!=='hunt'?4500:undefined);
    }
    if(!job.search.advance(nodes,deadline))return true;
    const route=job.search.result;
    job.capped||=job.search.capped;
    job.search=null;
    if(!route){
      if(job.targets.length&&performance.now()>=deadline)return true;
      continue;
    }
    const {target}=job;
    const firingPoint=attackTarget?route.findIndex(point=>combat.canAttackFrom(point,attackTarget)):-1;
    points=firingPoint>=0?route.slice(0,firingPoint+1):route;
    destination=target.waypoint&&(route.length||step)?target:null;
    pathJob=null;
    if(!automatic)setStatus(destination?'前往 '+target.label:target.waypoint?'已抵達 '+target.label:defaultHint);
    if(!destination&&!step)finishWalk(target);
    requestFrame();return true;
  }
  pathJob=null;
  if(!automatic){
    const reason={water:'水面過不去，請走橋面',lava:'熔岩無法通行',rockmass:'岩壁擋住去路'}[job.cell?.terrain];
    setStatus(job.capped?'搜尋範圍已達上限，請選較近的落點。':reason??'這裡目前沒有可走的路');
    if(job.navigation&&job.navigation===worldNavigation){
      if(job.target?.onFailure)job.target.onFailure();
      else retryAutoRoute('road');
    }
    else worldNavigation=null;
  }else if(job.kind==='hunt'&&job.attackTarget===forceAutoBossTarget&&forceAutoBossTarget){
    if(patrolBoss)resumeAfterPatrolBoss(forceAutoBossTarget,gameClock.now());
    else huntNext=gameClock.now()+650;
  }else if(job.kind==='hunt'&&huntFoe){
    missedHuntTargets.set(huntFoe.id,gameClock.now()+8500);huntFoe=null;
  }else if(job.kind==='attack')stopManualAttack();
  return false;
}

function formatBossWait(seconds) {
  const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60) % 60;
  const clockMinutes = hours ? String(minutes).padStart(2, '0') : String(minutes);
  return (hours ? hours + ' 小時 ' : '') + clockMinutes + ' 分 ' + String(seconds % 60).padStart(2, '0') + ' 秒';
}

function safeAreaLabel({x,y}){
  const church=layout.sanctuaryAt?.(x,y);
  if(church)return church.name;
  if(region.kind==='settlement')return region.name;
  const facility=layout.facilities?.find(({kind,anchor})=>kind!=='smuggler'&&Math.abs(anchor.x-x)<=3&&Math.abs(anchor.y-y)<=2);
  if(facility)return region.name+'・'+transportModes[facility.kind].station;
  if(atCarriageCamp(layout.station,x,y))return region.name+'・驛站營地';
  return region.name;
}

function refreshCombatPanel(now) {
  const hero=combat.player, raging=Boolean(combat.skills.rampageAt(now));
  const overloaded=loot.load.state==='overloaded';
  const target = combat.selected;
  const at=displayedPlayer(now);
  const inSafety = layout.isSafeArea(at.x, at.y);
  const slots = [
    { rank: '地圖首領', trail: combat.bossTarget, seconds: combat.bossSeconds, engaged: combat.bossEngaged,
      option: bossOption, status: bossStatus },
    { rank: '地區首領', trail: combat.grandTarget, seconds: combat.grandSeconds, engaged: combat.grandEngaged,
      option: grandOption, status: grandStatus },
    { rank: '世界首領', trail: combat.worldTarget, seconds: combat.worldSeconds, engaged: combat.worldEngaged,
      option: worldOption, status: worldStatus },
  ];
  const loadout=skillLoadouts.combatBar(heroRole), locked=combat.skills.casting||now<(combat.skills.motion?.lock??0);
  const staggerLocked=now<hero.staggerUntil;
  const attackLocked=now<(hero.attackLockedUntil??0);
  const boons=combat.skills.boons(now).map(entry=>entry.name);
  const afflictions=combat.skills.afflictions;
  const playerStates=afflictions.active(now).map(([type,entry])=>(entry.label??conditions[type].name)+' '+Math.ceil((entry.until-now)/1000)+' 秒');
  const ward=afflictions.protectedBy(now).sort((a,b)=>b[1]-a[1])[0];
  if(ward)boons.push(({control:'免控',wounds:'傷害狀態免疫',ward:'符咒免疫',mobility:'移動免控',steadfast:'霸體防護',ironBody:'不滅狂軀'}[ward[0]])+' '+Math.ceil((ward[1]-now)/1000)+' 秒');
  const protections=afflictions.controlImmunities(now).map(([type,until])=>
    diminishingImmunityLabels[type]+' '+Math.ceil((until-now)/1000)+' 秒');
  if(hero.arrivalProtectedUntil>now)protections.push('落地保護 '+Math.ceil((hero.arrivalProtectedUntil-now)/1000)+' 秒');
  if(!raging&&combat.skills.strain>=75)boons.push('反噬值偏高');
  const readiness=loadout.map((skill,slot)=>{
    if(!skill)return null;
    const spec=combat.skills.specAt(slot)??skill, remaining=Math.max(0,combat.skills.readyAt(slot)-now);
    const seconds=Math.ceil(remaining/1000), fraction=Math.min(1,remaining/Math.max(1,spec.cooldown));
    const needsPet=(skill.requiresSummon||skill.consume)&&!combat.skills.summons.length;
    const rank=loot.skillProgress(heroRole.id,skill.id).rank;
    const counter=counterFor(skill), restrained=!afflictions.can('skill',now);
    const emergency=counter?.emergency&&afflictions.wouldCleanse('control',now);
    const lowMp=!combat.skills.canPayMana(spec.mp);
    const manual=slot>=tacticalSkillIndex;
    const interrupt=bossAssistTarget(target)&&bossInterruptTiming(combat.skills,slot,spec,at,target,now);
    return {seconds,fraction,rank,lowMp,interrupt:Boolean(!raging&&interrupt&&!overloaded&&hero.hp&&!inSafety),mp:spec.mp,auto:!manual&&huntPreferences.enabled(skill.id),disabled:raging||overloaded||!hero.hp||!emergency&&!interrupt&&(restrained||locked||attackLocked)||seconds>0||needsPet||lowMp||
      (inSafety&&(skill.kind!=='self'||skill.summon||skill.retreat))};
  });
  const labels=target?combat.skills.labels(target,now):[];
  const broken=target?.rank==='boss'?Math.max(0,Math.ceil(((target.poiseBrokenUntil??0)-now)/1000)):0;
  syncSkillBar(loadout,readiness);
  syncQuickPotions(now);
  syncPortraitSupplies(loadout.slice(0,tacticalSkillIndex),readiness,now);
  const summonSeconds=heroRole.id==='taoist'?combat.skills.taoistSummonSeconds(now):
    combat.skills.knowsKuman?combat.skills.kumanSummonSeconds(now):null;
  const guardianMarks=combat.skills.guardianMarks;
  const shield=combat.skills.shieldAt(now), deadline=combat.skills.boons(now).find(entry=>entry.type==='knightDeadline');
  const knightStatus=[deadline?'死線的暴龍 '+Math.ceil((deadline.until-now)/1000)+' 秒':'',
    shield?'生命護盾 '+shield.value:'',guardianMarks?'守護印記 '+guardianMarks+'/5':''].filter(Boolean).join(' · ');
  const key = [knightStatus,heroRole.id, hero.hp, hero.resting, hero.potions, hero.profile.xp, hero.profile.remaining, overloaded, raging, Boolean(manualFoe), hero.level, target?.id, target?.hp, target?.phase, broken, combat.status, inSafety,locked,staggerLocked,
    combat.skills.mp,combat.skills.summons.length,summonSeconds,combat.skills.knowsKuman,combat.skills.kumanCount,...playerStates,...boons,...protections,...labels,...loadout.map(item=>item?.id),
    ...readiness.flatMap(item=>item?[item.seconds,item.disabled,item.rank,item.auto]:[]),
    ...slots.flatMap(slot => [slot.trail?.label, slot.seconds, slot.engaged]),
    now < hero.attackReady, now < hero.rollReady, now < hero.prayerReady,now<hero.supplyReady].join('|');
  if (combatPanelKey === key) return;
  combatPanelKey = key;
  for (const { rank, trail, seconds, engaged, option, status } of slots) {
    const hidden = option !== bossOption && !trail && !seconds;
    if (option) {
      option.hidden = hidden;
      option.disabled = !trail;
      option.textContent = rank + (seconds ? '重生中' : '蹤跡');
      if (!trail && exitSelect.value === option.value) {
        exitSelect.value = 'encounter-0';
        updateRouteButton();
      }
    }
    status.hidden = hidden;
    status.textContent = seconds ? rank + '重生倒數 ' + formatBossWait(seconds) :
      engaged ? rank + '反擊中' : trail ? rank + '在場・受到攻擊才會反擊' : '搜尋首領蹤跡中';
  }
  const summonCountdown=summonSeconds===null?'':' · 下次召喚 '+summonSeconds+' 秒';
  const companionStatus=heroRole.id==='taoist'?
    '殭屍 '+combat.skills.summons.length+' / '+combat.skills.summonCapacity+summonCountdown:
    combat.skills.knowsKuman?'古曼童 '+combat.skills.kumanCount+' / '+kumanPassive.capacity+summonCountdown:
    heroRole.id==='hexer'&&!boons.length?'小鬼 '+combat.skills.summons.length+' / '+combat.skills.summonCapacity:'';
  syncPlayerHud(heroRole,hero.profile,hero.hp,combat.skills.mp,
    [...protections,playerStates[0],knightStatus,companionStatus,hero.resting?'坐下休息':'',boons.at(-1)].filter(Boolean).join(' · '));
  updateTargetBar?.(target,target?.rampagePlayer?'反噬暴走鎖定':
    target?['經驗 '+heroExpReward(target,hero.level,hero.profile.levelCap),...labels].join(' · '):'',hero.level,broken);
  combatLog.textContent = !hero.hp || hero.resting ? combat.status : inSafety ? '安全區・'+safeAreaLabel(at) : combat.status;
  attackButton.title=heroRole.attack+'（普攻）';
  attackButton.disabled=raging||overloaded||!hero.hp||inSafety;
  attackButton.setAttribute('aria-pressed',String(Boolean(manualFoe)));
  prayerButton.hidden = true;
  prayerButton.disabled = !hero.hp || now < hero.prayerReady || hero.hp === hero.maxHp;
  rollButton.disabled = raging || !hero.hp || staggerLocked || now < hero.rollReady;
  restButton.disabled = raging || !hero.hp;
  restButton.setAttribute('aria-pressed',String(hero.resting));
  restButton.title=hero.resting?'起身':'坐下休息';
  restButton.setAttribute('aria-label',restButton.title);
  syncHuntButton(raging);
  respawnButton.hidden = Boolean(!sandbox&&deathDialog)||hero.hp>0;
}

function tomeSafety(){
  return Boolean(region&&!regionTransit&&combat?.player.hp!==0&&layout?.isSafeArea(player.x,player.y));
}

function refreshHeroLoadout(){
  if(!region)return;
  combat?.refreshStats();
  const profile=progression.profile(heroRole);
  if(townVitals)adoptTownRole(profile);
  syncPlayerHud(heroRole,profile,combat?.player.hp??Math.floor(townVitals?.hp??profile.maxHp),
    combat?.skills.mp??Math.floor(townVitals?.mp??profile.maxMp));
  flushCharacter();
  smartGuide?.refresh();
  requestFrame();
}

function learnTome(item){
  if(combat?.player.hp===0)return '復活後可收錄典籍。';
  const result=loot.learnTome(item.tomeId);
  if(result.status==='success'){
    refreshHeroLoadout();
    return '已收錄 '+item.name+'。';
  }
  return {known:'這本典籍已收錄。',missing:'背包中沒有這本典籍。',storage:'目前無法儲存收錄結果。'}[result.status]??'目前無法收錄。';
}

function castUniversalSecret(tome){
  const rank=loot.tomeLibrary.unlockedTomes[tome.id],time=gameClock.now();
  if(!rank||!loot.tomeLibrary.equippedTomeSlots.includes(tome.id))return '請先裝備通用秘技。';
  if(!combat||!region||carriage.onBoard)return '請進入可戰鬥的區域施展通用秘技。';
  if((universalCooldowns.get(tome.id)??0)>time)return '通用秘技冷卻中。';
  const error=combat.skills.castUniversal(tome,rank,displayedPlayer(time),time);
  if(error)return error;
  universalCooldowns.set(tome.id,time+tome.spell.cooldown);
  flushCharacter();
  requestFrame();
  return null;
}

function learnManual(item,key){
  return upgradeSkill(item.skillId??item.id,key);
}

function upgradeSkill(id,key=null){
  if(combat?.player.hp===0)return '復活後可學習技能書。';
  const before=loot.skillProgress(heroRole.id,id)?.rank;
  const result=loot.upgradeSkill(heroRole.id,id,key);
  if(result==='success'){
    refreshHeroLoadout();
    const rank=loot.skillProgress(heroRole.id,id).rank;
    return before?'技能已升到 Lv.'+rank+'。':'已領悟技能 Lv.1。';
  }
  if(result==='trained')return '已研讀同名書，熟練度 +'+duplicateBookPractice+'。';
  return {role:'這本技能書屬於其他職業。',max:'技能已達最高級。',practice:'熟練度不足。',books:'同名技能書數量不足。',
    academy:'職業被動可於萬國研究所學習或升級。',
    breakthrough:'同名書已保留，請到技能冊用熟練度與同名書突破。',
    practiceFull:'熟練度已達可累積上限，技能書已保留。',
    storage:'目前無法儲存升級結果，請重試。'}[result]??'目前無法升級。';
}

function visibleTargets(at,time){
  const w=width/scale,h=height/scale;
  return visibleMonsters.filter(({monster,sx,sy})=>monster.hp&&!monster.ai?.returning&&
    sx>=0&&sx<=w&&sy>=0&&sy<=h&&!layout.isSafeArea(monster.x,monster.y))
    .map(({monster})=>monster).sort((a,b)=>{
      const aPos=positionAt(a,time),bPos=positionAt(b,time);
      return Math.hypot(aPos.x-at.x,aPos.y-at.y)-Math.hypot(bPos.x-at.x,bPos.y-at.y)||a.id.localeCompare(b.id);
    });
}

function stopManualAttack(){
  if(pathJob?.kind==='attack')pathJob=null;
  manualFoe=null;manualNext=0;
  if(manualPath){points=[];destination=null;manualPath=false;}
}

function beginManualAttack(target){
  const now=gameClock.now();
  stopManualAttack();stopHunt();
  combat.select(target);manualFoe=target;
  held.clear();points=[];destination=null;
  updateManualAttack(now,displayedPlayer(now));
  requestFrame();
}

function toggleManualAttack(){
  if(gameClock.paused||!combat?.player.hp||returnChannel.channel||regionTransit)return;
  if(forceAutoBossTarget){stopHunt();setStatus('已取消自動討伐。');requestFrame();return;}
  if(manualFoe){stopManualAttack();requestFrame();return;}
  const now=gameClock.now(), candidates=visibleTargets(displayedPlayer(now),now);
  const target=candidates.includes(combat.selected)?combat.selected:candidates[0];
  if(bossAssistTarget(target))requestBossAssist(target,now);
  else if(target)beginManualAttack(target);
  else {setStatus('視野內沒有可鎖定的敵人。');requestFrame();}
}

function cycleTarget(){
  const now=gameClock.now();
  if(!combat?.player.hp||combat.skills.rampageAt(now))return;
  const candidates=visibleTargets(displayedPlayer(now),now);
  if(!candidates.length)return;
  const order=[...candidates].sort((a,b)=>a.id.localeCompare(b.id));
  const previous=order.indexOf(combat.selected);
  const target=previous<0?candidates[0]:order[(previous+1)%order.length];
  if(huntAnchor&&!forceAutoBossTarget&&target.rank!=='boss'&&(!huntObjective||questMobMatches(huntObjective.goal,target))){
    huntFoe=target;missedHuntTargets.delete(target.id);
    if(autoPath){points=[];destination=null;autoPath=false;}
    combat.select(target);requestFrame();
  }else if(target===forceAutoBossTarget){combat.select(target);requestFrame();}
  else if(manualFoe&&target.rank!=='boss')beginManualAttack(target);
  else {
    if(huntAnchor)stopHunt();
    stopManualAttack();combat.select(target);requestFrame();
  }
}

function updateManualAttack(now,at){
  if(!manualFoe||!combat||huntAnchor||joystick.active||held.size||document.hidden)return;
  if(!manualFoe.hp||manualFoe.ai?.returning||layout.isSafeArea(at.x,at.y)||loot.load.state==='overloaded'){
    stopManualAttack();return;
  }
  if(pathJob||step||now<manualNext||now<combat.player.attackReady||now<combat.player.staggerUntil||
    combat.skills.casting||now<(combat.skills.motion?.lock??0)||!combat.skills.afflictions.can('melee',now))return;
  const position=positionAt(manualFoe,now);
  const inRange=combat.canAttackFrom(at,{...manualFoe,x:position.x,y:position.y});
  if(inRange&&manualPath){points=[];destination=null;manualPath=false;}
  if(points.length||!inRange&&!combat.skills.afflictions.can('move',now))return;
  manualNext=now+125;
  if(!attackNearby(manualFoe,now)){setStatus('無法接近鎖定的敵人。');stopManualAttack();}
}

function groundPoint(x,y,now,skill,camera){
  if(!groundTargetable(skill))return null;
  const rect=scene.getBoundingClientRect(), hero=displayedPlayer(now);
  camera??={...hero,shake:combat?.feedback.camera(now,reducedMotion.matches,scale),elevation:heightAt(hero.x,hero.y)};
  const at=unproject((x-rect.left)/scale,(y-rect.top)/scale,camera);
  return clampAim(hero,at,skill.range);
}

function overCancelZone(x,y){
  const rect=cancelAimZone.getBoundingClientRect();
  return x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;
}

function startGroundAim(slot,x,y){
  if(!combat?.player.hp||gameClock.paused||groundAim||document.querySelector('dialog[open]')||atlas.dataset.open==='true'||
      !groundTargetable(combat.skills.specAt(slot)))return false;
  cancelAimZone.hidden=false;
  groundAim={slot,x,y,over:false};
  moveGroundAim(slot,x,y);
  return true;
}

function moveGroundAim(slot,x,y){
  if(groundAim?.slot!==slot)return;
  groundAim={slot,x,y,over:overCancelZone(x,y)};
  cancelAimZone.dataset.over=String(groundAim.over);
  requestFrame();
}

function clearGroundAim(slot){
  if(slot!==undefined&&slot!==groundAim?.slot)return;
  groundAim=null;cancelAimZone.hidden=true;
  requestFrame();
}

function releaseGroundAim(slot,x,y){
  if(groundAim?.slot!==slot)return;
  const cancel=overCancelZone(x,y), now=gameClock.now();
  const point=cancel?null:groundPoint(x,y,now,combat?.skills.specAt(slot));
  clearGroundAim(slot);
  if(point)castSkill(slot,undefined,now,point);
}

function useQuickPotion(kind,now=gameClock.now(),key){
  if(gameClock.paused)return false;
  if(combat?!combat.canDrink(kind,now):
    !townVitals?.hp||now<townSupplyReady||!layout.sanctuaryAt?.(player.x,player.y)||townVitals[kind]>=townVitals[kind==='hp'?'maxHp':'maxMp'])
    return false;
  const stock=loot.potionStock(kind);
  const chosen=key?stock.find(stack=>lootStackKey(stack)===key):
    stock.find(stack=>stack.id===(kind==='hp'?'red_potion':'blue_potion'))??stock[0];
  if(!chosen)return false;
  const item=loot.takePotion(kind,lootStackKey(chosen));
  if(!item)return false;
  if(!combat){
    const profile=progression.profile(heroRole),limit=kind==='hp'?townVitals.maxHp:townVitals.maxMp;
    const ratio=item.effectData?.ratio??(kind==='hp'?.45:.35);
    townVitals[kind]=Math.min(limit,townVitals[kind]+Math.ceil(limit*ratio*(1+(profile.tomes.potion??0))*
      potionResearch(profile.research)*(profile.alignmentPotion??1))+(profile.collectionPotion??0));
    townSupplyReady=now+1800;
    syncPlayerHud(heroRole,profile,Math.floor(townVitals.hp),Math.floor(townVitals.mp),'聖光庇護 ×6');
    setStatus('喝下 '+item.name+'。');flushCharacter();requestFrame();return true;
  }
  const used=combat.drinkFromBag(kind,item,displayedPlayer(now),now);
  requestFrame();
  return used;
}

function syncQuickPotions(now){
  for(const [kind,button] of [['hp',potionButton],['mp',mpPotionButton]]){
    const count=loot.potionStock(kind).reduce((sum,stack)=>sum+stack.quantity,0);
    const text='×'+count;
    const label=button.querySelector('span');
    if(label.textContent!==text)label.textContent=text;
    button.disabled=!count||!combat.canDrink(kind,now);
    const left=Math.max(0,combat.player.supplyReady-now);
    button.style.setProperty('--cooldown',Math.min(1,left/(combat.player.supplyDuration??1800))*360+'deg');
  }
}

function portraitBuffSlot(loadout){
  return loadout.reduce((best,skill,slot)=>skill?.kind==='self'&&skill.buff&&skill.cooldown>=9000&&
    skill.cooldown>(loadout[best]?.cooldown??0)?slot:best,-1);
}

function syncPortraitSupplies(loadout,readiness,now){
  if(!portraitHud.showingSupplies)return;
  const buffSlot=portraitBuffSlot(loadout),skill=loadout[buffSlot];
  const raging=Boolean(combat.skills.rampageAt(now));
  const item=id=>{
    const count=loot.countItem(id);
    return {count,disabled:!count||!combat.player.hp||Boolean(regionTransit||returnChannel.channel)||raging&&Boolean(lootItems[id]?.travel)};
  };
  const blink=item('blink_scroll');
  portraitHud.supplies({
    hp:{disabled:potionButton.disabled,count:potionButton.querySelector('span').textContent.slice(1)},
    mp:{disabled:mpPotionButton.disabled,count:mpPotionButton.querySelector('span').textContent.slice(1)},
    return_scroll:item('return_scroll'),blink_scroll:{...blink,disabled:blink.disabled||region.kind!=='field'},
    swift_draught:item('swift_draught'),
    buff:{skill,label:skill?.name??'增益',disabled:readiness[buffSlot]?.disabled??true},
    roll:{disabled:raging||!combat.player.hp||now<combat.player.staggerUntil||now<combat.player.rollReady},
    target:{disabled:raging||!combat.player.hp},
  });
}

function usePortraitSupply(id){
  if(!combat?.player.hp)return;
  if(id==='hp'||id==='mp'){useQuickPotion(id);return;}
  if(id==='roll'){rollAway();return;}
  if(id==='target'){cycleTarget();return;}
  if(id==='buff'){
    const slot=portraitBuffSlot(skillLoadouts.get(heroRole));
    if(slot>=0)castSkill(slot);
    return;
  }
  const stack=loot.bag.find(item=>item.id===id), item=lootItems[id];
  if(!stack||!item)return;
  const message=item.travel?useTravelScroll(lootStackKey(stack),item):useAdventureSupply(lootStackKey(stack),item);
  if(message)setStatus(message);
  requestFrame();
}

function checkHuntSafety(now,forecast=false){
  if(riftRun)return false;
  if(!huntAnchor||!combat?.player.hp||carriage.onBoard||regionTransit)return false;
  const {player:hero}=combat;
  const boss=Boolean(forceAutoBossTarget);
  let nextHit=0;
  if(boss&&forecast&&hero.hp/hero.maxHp>=autoBossRetreatHpRatio){
    const at=displayedPlayer(now),route=step?[step,...points]:points;
    const speed=combat.skills.afflictions.can('move',now)?baseWalkTiles*displayMovement(hero.profile,now).factor/1000:0;
    nextHit=nextBossHitDamage(bossDangerWindows(combat.casts,combat.hazards,now,{includeBasic:true}),at,route,now,speed,combat.forecastPlayerHit);
  }
  return !towerRun&&!riftRun&&autoPotions.safety(true,{boss,hp:hero.hp,maxHp:hero.maxHp,nextHit});
}

function retreatFromHunt(reason){
  const settings=huntPreferences.potions;
  const now=gameClock.now();
  const canRestock=reason==='背包負重達 82%'||reason==='HP 藥水耗盡'&&settings.restockHp>0||reason==='MP 藥水耗盡'&&settings.restockMp>0;
  const restart=settings.resupply&&canRestock&&!forceAutoBossTarget&&now-lastResupplyAt>=60000&&!layout.isSafeArea(player.x,player.y);
  const origin=restart?{phase:'channel',zone:region.id,point:{...player},hp:settings.restockHp,mp:settings.restockMp,
    objective:huntObjective,quest:autoQuest}:null;
  if(autoQuest)cancelAutoQuest();
  stopHunt();stopManualAttack();clearGroundAim();points=[];
  const scroll=loot.bag.find(stack=>lootItems[stack.id].travel==='return');
  if(!scroll){setStatus(reason+'，缺少回城卷軸，已停止掛機。');return;}
  const error=useTravelScroll(lootStackKey(scroll),lootItems[scroll.id],{sanctuary:reason==='首領戰危急'});
  resupplyRun=error?null:origin;
  setStatus(reason+' · '+(error||(origin?'回城補給中，再按 AUTO 可取消返回。':'已停止掛機，開始回城讀條。')));
}

function advanceHuntResupply(now){
  const run=resupplyRun;
  if(!run||run.phase==='channel'||regionTransit)return;
  if(run.phase==='field'){
    resupplyRun=null;
    if(region.id===run.zone&&combat?.player.hp){
      lastResupplyAt=now;
      if(run.quest&&questJournal.entry(run.quest.activeAutoQuestId)?.step)autoQuest=run.quest;
      startPatrol(player,run.quest&&!autoQuest?null:run.objective);
      if(autoQuest)navigationStatus('補給完成，繼續討伐');
      setStatus('補給完成 · 已回原掛機地點');
    }
    return;
  }
  const finish=message=>{resupplyRun=null;setStatus(message);};
  if(region.id!==mainTown.id||!layout.isSafeArea(player.x,player.y)||carriage.active)
    return finish('自動補給已停止，請在主城安全區補給。');
  const target=getRegion(run.zone), nextLayout=target&&createLayout(target);
  const at=run.point;
  if(!nextLayout||nextLayout.getCell(at.x,at.y).blocked||nextLayout.isSafeArea(at.x,at.y)||
    (target.portals??[]).some(gate=>gate.x===at.x&&gate.y===at.y)||!zoneManager.permitsSanctuaryEntry(nextLayout,at,hardStats().alignment))
    return finish('原掛機地點無法返回，已停留在主城。');
  const offers=shopOffers({id:'merchant'},mainTown,heroRole);
  const result=loot.resupplyHunt(run,offers);
  if(result.status!=='success'){
    const reason={coins:'潮紋幣不足',capacity:'背包空間不足',walletFull:'潮紋幣已達上限，無法結算分解',weight:'補給後仍會超重',merchant:'商人缺貨',storage:'存檔失敗'}[result.status];
    return finish('自動補給停止 · '+(reason??'無法補給'));
  }
  run.phase='field';
  if(!transitTo(target,at,nextLayout,'補給完成 · 返回 '+target.name))return finish('補給完成，未能返回掛機地點。');
  requestFrame();
}


function adventureOverlayOpen(){
  return Boolean(document.querySelector('dialog[open]'))||atlas.dataset.open==='true';
}

function castSkill(slot,auto,now=gameClock.now(),aimPoint){
  if(!combat||gameClock.paused||carriage.onBoard||regionTransit||returnChannel.channel||
    (auto?slot>=tacticalSkillIndex:adventureOverlayOpen()))return false;
  const at=displayedPlayer(now),spec=combat.skills.specAt(slot);
  if(!auto&&!aimPoint&&spec?.kind!=='self'&&!combat.selected)combat.select(visibleTargets(at,now)[0]??null);
  const enemy=combat.selected;
  const interrupt=!auto&&!aimPoint&&spec&&bossAssistTarget(enemy)&&bossInterruptTiming(combat.skills,slot,spec,at,enemy,now);
  const options=interrupt?{permit:unit=>unit===enemy,fighting:true,interrupt:enemy.cast}:auto;
  const result=combat.castSkill(slot,at,now,options,aimPoint);
  if(!result.error){
    const {origin,target}=result;
    heroFacing=heroHeadingOf(target.x-origin.x,target.y-origin.y,heroFacing);
    pathJob=null;
    held.clear();
    points=[];
    destination=null;
    autoPath=false;
  }
  if(!auto||!result.error)requestFrame();
  return !result.error;
}

function approachAttackTarget(target,now,automatic,rampage){
  if(rampage){
    const {point,origin,reach}=rampage;
    const goals=rampageApproaches(layout,point,origin,reach,
      (x,y)=>x>=0&&y>=0&&x<region.width&&y<region.height&&!layout.isSafeArea(x,y)&&!gates.has(sortedKey(x,y)),
      (from,to)=>traceWalkable(layout,from,to));
    return moveToAny(goals,null,true,true);
  }
  const at=positionAt(target,now);
  const adjacent=[[1,0],[-1,0],[0,1],[0,-1]]
    .map(([dx,dy])=>({x:Math.round(at.x)+dx,y:Math.round(at.y)+dy}))
    .filter(point=>!layout.getCell(point.x,point.y).blocked&&!layout.isSafeArea(point.x,point.y)&&!gates.has(sortedKey(point.x,point.y)))
    .sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y));
  const walking=moveToAny(adjacent,target,automatic);
  if(automatic&&walking){
    if(huntAnchor)autoPath=true;else if(manualFoe)manualPath=true;
  }
  return walking;
}

function attackNearby(automaticTarget,now=gameClock.now()) {
  if(!combat)return false;
  const strikeBefore=combat.heroStrike;
  const target=combat.attack(displayedPlayer(now),now,automaticTarget);
  const strike=combat.heroStrike;
  if(strike&&strike!==strikeBefore){
    const toward=strike.target.x+strike.target.y-strike.origin.x-strike.origin.y;
    if(toward)heading=Math.sign(toward);
    heroFacing=heroHeadingOf(strike.target.x-strike.origin.x,strike.target.y-strike.origin.y,heroFacing);
  }
  const walking=target&&!step&&!points.length&&approachAttackTarget(target,now,Boolean(automaticTarget));
  requestFrame();
  return Boolean(walking||strike&&strike!==strikeBefore);
}

function syncHuntButton(raging=Boolean(combat?.skills.rampageAt(gameClock.now()))){
  huntButton.disabled=raging||combat?.player.hp===0;
  huntButton.setAttribute('aria-pressed',String(raging||Boolean(huntAnchor)));
  huntButton.dataset.bossAssist=String(Boolean(forceAutoBossTarget));
  huntButton.title=raging?'AUTO · 反噬暴走':forceAutoBossTarget?'AUTO 討伐 · '+forceAutoBossTarget.name:'AUTO 掛機 · 全圖巡邏';
}

function clearHuntApproach(){
  if(pathJob?.kind==='hunt')pathJob=null;
  if(autoPath){points=[];destination=null;autoPath=false;}
}

function stopHunt(){
  clearHuntApproach();
  huntAnchor=huntFoe=forceAutoBossTarget=null;
  patrolBoss=bossWasEngaged=false;bossDodgeUntil=bossDodgeRetry=0;
  huntObjective=null;fieldDodgeUntil=fieldDodgeRetry=0;
  syncHuntButton();
}

function startPatrol(at,objective=null){
  stopManualAttack();stopHunt();
  combat.stand();
  huntAnchor={...at};huntObjective=objective;huntNext=patrolIndex=0;avoidAreas=[];
  missedHuntTargets.clear();
  held.clear();points=[];destination=pathJob=null;
  syncHuntButton();
  persistAdventure();
  setStatus('自動攻擊 · 全圖巡邏');
  requestFrame();
}

function huntAllowsBoss(mob){
  if(!immovableMonster(mob))return true;
  if(huntAnchor)return mob.id===forceAutoBossTarget?.id;
  return !slotSession||sandbox||monsterTier(mob)!==MonsterTier.WORLD_BOSS||
    (confirmedWorldBoss?.id===mob.id&&mob.active);
}

function beginBossAssist(boss,now=gameClock.now(),at=displayedPlayer(now),{fromPatrol=false,confirmed=false}={}){
  if(!combat?.player.hp||!bossAssistTarget(boss)||returnChannel.channel||regionTransit)return false;
  if(monsterTier(boss)===MonsterTier.WORLD_BOSS&&!confirmed)return false;
  if(layout.isSafeArea(at.x,at.y)){setStatus('離開安全區後可開始討伐首領。');return false;}
  if(forceAutoBossTarget===boss)return true;
  stopManualAttack();stopHunt();combat.stand();
  huntAnchor={...at};huntNext=0;
  forceAutoBossTarget=huntFoe=boss;bossWasEngaged=Boolean(boss.active);patrolBoss=fromPatrol;
  if(monsterTier(boss)===MonsterTier.WORLD_BOSS)confirmedWorldBoss=boss;
  avoidAreas=[];held.clear();points=[];destination=pathJob=null;
  combat.select(boss);
  syncHuntButton();persistAdventure();
  setStatus('AUTO 討伐 '+boss.name+(fromPatrol?' · 討伐後繼續巡邏。':' · 再點 AUTO 可取消。'));
  requestFrame();
  return true;
}

function requestBossAssist(boss,now=gameClock.now()){
  if(monsterTier(boss)!==MonsterTier.WORLD_BOSS)return beginBossAssist(boss,now);
  const battle=combat;
  stopHunt();stopManualAttack();held.clear();points=[];pathJob=destination=null;
  combat.select(boss);requestFrame();
  return questJournal.confirmBoss(boss.name,accepted=>{
    if(accepted&&combat===battle)beginBossAssist(boss,undefined,undefined,{confirmed:true});
  });
}

function toggleHunt(){
  if(combat?.skills.rampageAt(gameClock.now()))return;
  if(resupplyRun){resupplyRun=null;setStatus('已取消補給後自動返回。');return;}
  if(gameClock.paused||!combat?.player.hp||returnChannel.channel||regionTransit)return;
  if(huntAnchor){
    const boss=forceAutoBossTarget;
    if(autoQuest)cancelAutoQuest();
    stopHunt();persistAdventure();setStatus(boss?'已取消自動討伐。':'自動攻擊已停止。');return;
  }
  if(!combat.targets.length&&!combat.units.length){setStatus('前往練功地圖即可開啟 AUTO。');return;}
  startPatrol(displayedPlayer(gameClock.now()));
}

function toggleAutoSkill(slot) {
  const skill=skillLoadouts.get(heroRole)[slot];
  if(!skill)return;
  const running=huntPreferences.toggleSkill(skill.id);
  setStatus(skill.name+(running?' · 自動施放開啟':' · 自動施放關閉'));
  combatPanelKey='';
  flushCharacter();requestFrame();
}

function bossDetourAllows(origin,x,y){
  return avoidAreas.every(boss=>{
    const next=Math.hypot(x-boss.x,y-boss.y);
    return next>=10||next>=Math.hypot(origin.x-boss.x,origin.y-boss.y);
  });
}
let avoidAreas=[];
function refreshBossDetours(now){
  const ignore=boss=>bossAssistTarget(boss)&&boss!==forceAutoBossTarget&&
    (huntObjective||!autoHuntBoss(boss,huntPreferences.autoAttackBosses)||(missedHuntTargets.get(boss.id)??0)>now);
  avoidAreas=combat.units.filter(ignore)
    .flatMap(boss=>[boss.home,positionAt(boss,now)]);
}

function resumeAfterPatrolBoss(boss,now){
  startPatrol(displayedPlayer(now));
  if(boss.hp)missedHuntTargets.set(boss.id,now+12000);
}

function updateBossAssist(now,at){
  const boss=forceAutoBossTarget, {player:hero,skills}=combat;
  const separated=bossWasEngaged&&!boss.active;
  if(!bossAssistTarget(boss)||separated||layout.isSafeArea(at.x,at.y)||
    !combat.nearestBoss(at,now,bossWasEngaged?bossConfirmRange:Infinity,mob=>mob===boss)){
    const resume=patrolBoss;
    if(resume)resumeAfterPatrolBoss(boss,now);else stopHunt();
    setStatus((boss.hp?'已與 '+boss.name+' 脫戰。':'自動討伐完成 · '+boss.name)+(resume?' 繼續全圖巡邏。':''));
    return;
  }
  bossWasEngaged||=Boolean(boss.active);
  combat.select(boss);
  const permitBoss=mob=>mob===boss,loadout=skillLoadouts.get(heroRole),enabled=id=>huntPreferences.enabled(id);
  const windows=bossDangerWindows(combat.casts,combat.hazards,now);
  const speed=baseWalkTiles*displayMovement(hero.profile,now).factor/1000;
  const radius=heroBodyRadius(heroRole)+.08;
  const route=step?[step,...points]:points;
  const dangers=threatenedOnRoute(windows,at,route,now,speed,radius);
  const enemyCast=boss.cast;
  if(enemyCast?.bar==='spell'&&!enemyCast.hit){
    const urgentOther=dangers.some(({cast,time})=>cast.mob!==boss&&time-now<450);
    if(!urgentOther){
      if(skills.interrupting(enemyCast))return;
      for(const slot of bossInterruptSlots(skills,loadout,enabled,at,boss,now)){
        if(castSkill(slot,{permit:permitBoss,fighting:true,interrupt:enemyCast},now))return;
      }
    }
  }
  if(dangers.length&&skills.afflictions.can('move',now)&&now>=hero.staggerUntil&&now>=bossDodgeRetry){
    bossDodgeRetry=now+120;
    const start=step?{x:step.x,y:step.y}:player;
    const safePath=bossDodgeRoute({layout,origin:at,start,now,speed,radius,windows,boss,canEnter:point=>
      point.x>=0&&point.x<region.width&&point.y>=0&&point.y<region.height&&
      !layout.isSafeArea(point.x,point.y)&&!gates.has(sortedKey(point.x,point.y))&&
      Math.hypot(point.x-boss.home.x,point.y-boss.home.y)<monsterArenaRadius-.15});
    const canStop=route.length&&!threatenedOnRoute(windows,at,step?[step]:[],now,speed,radius).length;
    if(safePath?.length||canStop){
      combat.yieldToDodge(now);
      points=safePath??[];destination=pathJob=null;autoPath=Boolean(points.length||step);
      bossDodgeUntil=Math.max(...dangers.map(hit=>hit.time))+75;
      return;
    }
    if(dangers.some(({cast,time})=>!cast.move.arena&&time-now<=300)&&combat.roll(now))return;
  }
  if(!windows.length)bossDodgeUntil=0;
  if(step||now<huntNext)return;
  const afflictions=skills.afflictions;
  const target=bossMechanicTarget(boss,combat.units),permit=mob=>mob===target;
  combat.select(target);
  const inRange=combat.canAttackFrom(at,{...target,...positionAt(target,now)});
  if(inRange&&autoPath&&(points.length||pathJob)&&bossDodgeUntil<=now){points=[];destination=pathJob=null;autoPath=false;}
  if(points.length||pathJob)return;
  huntNext=now+130;
  const fighting=Math.hypot(boss.x-at.x,boss.y-at.y)<=monsterArenaRadius;
  const slots=combatAutoSlots(combat,loadout,heroRole,now,target,fighting,enabled,{
    bossFight:target===boss,permit,burstScore:slot=>bossBurstScore(skills,slot,at,target,now),
  });
  for(const slot of slots){
    const skill=loadout[slot];
    if(windows.length&&(skill?.advance||skill?.retreat||skill?.meleeContact&&!inRange))continue;
    if(castSkill(slot,{permit,fighting},now))return;
  }
  if(now<hero.attackReady||!afflictions.can('melee',now)||skills.casting||now<(skills.motion?.lock??0))return;
  if(!inRange&&(bossDodgeUntil>now||!afflictions.can('move',now)))return;
  if(!attackNearby(target,now))huntNext=now+400;
}

function visitHuntSpawns(at,now){
  const spots=combat.targets;
  if(huntObjective||!spots.length||!combat.skills.afflictions.can('move',now))return;
  huntNext=now+900;
  for(let count=0;count<spots.length;count++){
    const spot=spots[patrolIndex++%spots.length];
    if(Math.hypot(spot.x-at.x,spot.y-at.y)<=4||!bossDetourAllows(at,spot.x,spot.y))continue;
    if(moveTo(spot,null,true)){autoPath=true;return;}
  }
}

function dodgeFieldCast(now,at){
  if(fieldDodgeUntil>now)return true;
  if(now<fieldDodgeRetry||now<combat.player.staggerUntil||!combat.skills.afflictions.can('move',now))return false;
  const windows=bossDangerWindows(combat.casts,combat.hazards,now,{fieldOnly:true});
  if(!windows.length)return false;
  const profile=combat.player.profile,speed=baseWalkTiles*displayMovement(profile,now).factor/1000;
  const radius=heroBodyRadius(heroRole)+.08,route=step?[step,...points]:points;
  const dangers=threatenedOnRoute(windows,at,route,now,speed,radius);
  if(!dangers.length)return false;
  fieldDodgeRetry=now+140;
  const safePath=bossDodgeRoute({layout,origin:at,start:step??player,now,speed,radius,windows,boss:at,
    canEnter:point=>!gates.has(sortedKey(point.x,point.y))&&!layout.isSafeArea(point.x,point.y)});
  const canStop=route.length&&!threatenedOnRoute(windows,at,step?[step]:[],now,speed,radius).length;
  if(!safePath?.length&&!canStop)return false;
  combat.yieldToDodge(now);points=safePath??[];destination=pathJob=null;autoPath=Boolean(points.length||step);
  fieldDodgeUntil=Math.max(...dangers.map(entry=>entry.time))+65;
  return true;
}

function updateHunt(now,at,form){
  if(form){steerRampage(form,at,now);return;}
  if(document.hidden||!huntAnchor||held.size||joystick.active)return;
  refreshBossDetours(now);
  if(forceAutoBossTarget){updateBossAssist(now,at);return;}
  if(loot.load.state==='overloaded'||dodgeFieldCast(now,at))return;
  const safe=layout.isSafeArea(at.x,at.y);
  const beast=combat.units.find(mob=>mob.treasureBeast&&mob.hp&&(missedHuntTargets.get(mob.id)??0)<=now);
  if(beast&&huntFoe!==beast){
    huntFoe=beast;huntNext=0;clearHuntApproach();
  }
  if(!beast&&!huntObjective&&!safe&&(towerRun||huntPreferences.autoAttackBosses)){
    const boss=combat.nearestBoss(at,now,bossNoticeRange,mob=>autoHuntBoss(mob,true)&&
      (missedHuntTargets.get(mob.id)??0)<=now&&bossDetourAllows(at,mob.x,mob.y));
    if(boss&&beginBossAssist(boss,now,at,{fromPatrol:true}))return;
  }
  if(pathJob||step||now<huntNext)return;
  const afflictions=combat.skills.afflictions;
  if(now<(combat.skills.motion?.lock??0)||now<(combat.player.attackLockedUntil??0))return;
  huntNext=now+210;

  const permit=mob=>!immovableMonster(mob)&&(mob.treasureBeast||!huntObjective||questMobMatches(huntObjective.goal,mob));
  const suitable=mob=>mob?.hp&&!mob.ai?.returning&&permit(mob)&&bossDetourAllows(at,mob.x,mob.y)&&
    (missedHuntTargets.get(mob.id)??0)<=now;
  const previous=huntFoe;
  if(!suitable(huntFoe))huntFoe=combat.huntTarget(at,now,suitable,at,Infinity);
  if(previous!==huntFoe)clearHuntApproach();
  const target=huntFoe;
  if(target)combat.select(target);
  if(!safe){
    const range=heroRole.id==='samurai'?3.4:12;
    const fighting=Boolean(target&&Math.hypot(target.x-at.x,target.y-at.y)<=range);
    const slots=combatAutoSlots(combat,skillLoadouts.get(heroRole),heroRole,now,target,fighting,id=>huntPreferences.enabled(id),{permit});
    for(const slot of slots)if(castSkill(slot,{permit,fighting},now))return;
  }
  if(points.length)return;
  if(!target){visitHuntSpawns(at,now);return;}
  if(safe){
    if(!afflictions.can('move',now)||approachAttackTarget(target,now,true))return;
  }else{
    if(now<combat.player.attackReady||now<combat.player.staggerUntil||combat.skills.casting||!afflictions.can('melee',now))return;
    if(!afflictions.can('move',now)&&!combat.canAttackFrom(at,target))return;
    if(attackNearby(target,now))return;
  }
  missedHuntTargets.set(target.id,now+8500);
  huntFoe=null;
}

huntButton.addEventListener('click',toggleHunt);
syncHuntButton();

function rollAway() {
  if(gameClock.paused)return;
  const now = gameClock.now();
  if (!combat?.roll(now)) return;
  const start = step ?? player;
  const foe = combat.selected ?? combat.nearest(start);
  function escapeDistance(point) {
    return foe ? Math.hypot(point.x - foe.x, point.y - foe.y) : (point.x + point.y - start.x - start.y) * heading;
  }
  const path = [];
  let current = start;
  for (let i = 0; i < 2; i++) {
    const cells = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const next = cells.map(([dx, dy]) => ({ x: current.x + dx, y: current.y + dy }))
      .filter(point => canStep(layout, current.x, current.y, point.x, point.y) &&
        !gates.has(sortedKey(point.x, point.y)) && !path.some(old => old.x === point.x && old.y === point.y))
      .sort((a, b) => escapeDistance(b) - escapeDistance(a))[0];
    if (!next) break;
    path.push(next);
    current = next;
  }
  if(huntAnchor){stopHunt();setStatus(defaultHint);}
  held.clear();
  destination = null;
  points = path;
  requestFrame();
}

attackButton.addEventListener('click',toggleManualAttack);
targetSwitch.addEventListener('click',cycleTarget);
rollButton.addEventListener('click', rollAway);
restButton.addEventListener('click', () => {
  if(!combat?.player.hp||step)return;
  stopHunt();stopManualAttack();
  held.clear();
  points=[];
  destination=null;
  combat.toggleRest(gameClock.now());
  requestFrame();
});
potionButton.addEventListener('click',()=>useQuickPotion('hp',gameClock.now()));
mpPotionButton.addEventListener('click',()=>useQuickPotion('mp',gameClock.now()));
prayerButton.addEventListener('click', () => {
  const now = gameClock.now();
  if (combat?.pray(displayedPlayer(now), now)) heroPrayerAt = now;
  requestFrame();
});
respawnButton.addEventListener('click',()=>{
  if(sandbox&&combat?.player.hp===0)enterBalanceArena();
  else if(!deathDialog&&(townVitals?.hp??combat?.player.hp)===0)reviveAtChurch();
});
deathDialog?.addEventListener('cancel',event=>event.preventDefault());
byId('sanctuary-revive')?.addEventListener('click',reviveAtChurch);

function showTownNpc(npc) {
  if(combat?.skills.rampageAt(gameClock.now()))return false;
  if(!canTalkTo(npc,2)){setStatus('請靠近仍在此處的 NPC。');return false;}
  if(npc.id==='quest_board'&&slotSession){questJournal.open('daily');return true;}
  if(npc.id==='guild')return guildUI.open();
  if(npc.id==='researcher'){
    if(slotSession){
      if(researchLab.open())return true;
      setStatus('請在安全據點進入萬國研究所。');return false;
    }
    setStatus('請從角色大廳選擇帳號角色，才能進行研究。');return false;
  }
  if(npc.id==='auction'&&auctionAccessible())return playerTrade.open();
  if(npc.transport||npc.id==='carter'&&stationId(region.id))
    return carriageUI.open(region.id,npc.transport??'carriage',npc,worldNavigation?.boarding?.to);
  if(npc.job&&region===mainTown){
    clearWorkerSpeech();
    speakingWorker=npc;
    workerSpeech.textContent=npc.job.detail;
    workerSpeechTimer=setTimeout(clearWorkerSpeech,5000);
    updateWorkerSpeech();requestFrame();
    return true;
  }
  held.clear();
  points = [];
  portraitWorker = npc.job ? npc : null;
  npcPortrait.canvas.hidden = false;
  byId('npc-role').textContent = npc.job?.task ?? npc.title;
  byId('npc-close').textContent = '結束對話';
  byId('npc-name').textContent = npc.name;
  const origin=byId('npc-origin');
  if(origin){origin.textContent=npc.origin??'';origin.hidden=!npc.origin;}
  byId('npc-reply').textContent=npc.kind==='blackmarket'?'這批貨只賣五分鐘，挑好就付錢。':
    npc.kind==='scout'?'我還能走。若你有生命藥水，請借我一瓶。':npc.job?.detail??townNpcDialogue(npc,region);
  if (portraitWorker) drawWorkerPortrait(gameClock.now());
  else {
    npcPortrait.clearRect(0, 0, 104, 120);
    paintTownNpc(npcPortrait, npc, 52, 105, { x: npc.x - 1, y: npc.y + 1 }, 1.75);
  }
  const actions = byId('npc-actions');
  actions.replaceChildren();
  if(npc.id==='route_keeper'&&slotSession){
    const expedition=document.createElement('button');expedition.type='button';expedition.textContent='航路遠征隊';
    expedition.addEventListener('click',()=>{npcDialog.close();openExpedition();});actions.append(expedition);
  }
  shopPane.show(npc, region, layout.npcs);
  if(npc.id==='merchant'&&region===mainTown&&loot.wallet<firstGuideBookPrice()){
    byId('npc-reply').textContent='初階技能書 '+firstGuideBookPrice()+' 枚起。結束對話後，點左上指引可前往練功存錢。';
    smartGuide?.progress({type:'merchant'});
  }
  smartGuide?.spotlight();
  economyPane.show(npc,region);
  npcEvents.show(npc,region);
  if(npc.id==='warehouse')warehousePane.show(region);else warehousePane.hide();
  if(npc.sanctuary)mountSanctuaryActions(npc,actions);
  if(npc.id==='confessor'){
    const donate=document.createElement('button');
    donate.type='button';donate.textContent='捐獻 '+penitence.cost+' 潮紋幣贖罪';
    donate.addEventListener('click',()=>{
      const result=loot.donateForAbsolution();
      byId('npc-reply').textContent=result.status==='success'?'贖罪完成。正義值 '+result.alignment:
        result.status==='neutral'?'你的正義值已不為負。':'潮紋幣不足，或存檔未完成。';
      requestFrame();
    });
    const pray=document.createElement('button');
    pray.type='button';pray.textContent='祭壇祈禱 · 恢復最多 '+pantheonPrayer.vitality+' 活力';
    pray.addEventListener('click',()=>{
      const {status,restored}=loot.prayAtPantheon();
      byId('npc-reply').textContent=status==='success'?'祈禱完成，活力 +'+restored:
        status==='cooldown'?'祭壇祈禱每 24 小時可領取一次。':status==='full'?'活力已滿。':'祈禱未能儲存。';
      requestFrame();
    });
    actions.append(donate,pray);
  }
  if(npc.id==='carter'&&region===mainTown){
    byId('npc-reply').textContent='這裡是港鎮的轉運驛站。遠行先搭港口的船或飛船，到了各文明板塊，再搭島上的馬車。';
  }
  if(npc.id==='guide'||npc.id==='guard'&&region===mainTown){
    for (const exit of region.portals) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = exit.label ?? getRegion(exit.to).name;
      button.addEventListener('click', () => {
        npcDialog.close();
        moveTo(exit);
      });
      actions.append(button);
    }
  }
  npcDialog.showModal();
  requestFrame();return true;
}

function bindSanctuary(site){
  const next=site?.respawnPoint,priest=layout?.npcs.find(npc=>npc.id==='sanctuary-priest');
  if(!next||site.arrivalOnly||!priest||!canTalkTo(priest,2)||layout.sanctuaryAt(player.x,player.y)!==site||
    !permitsSanctuary(player)){setStatus('請走入庇護範圍，靠近祭司後再試。');return;}
  const reply=byId('npc-reply');
  try{slotSession?.bindSanctuary(next);}catch(error){reply.textContent=error.message;setStatus(error.message);return;}
  respawnPoint=next;
  if(site.outlaw)outlawRespawnPoint=next;
  smartGuide?.progress({type:'sanctuary'});
  const text='你的靈魂印記已綁定至【'+next.churchName+'】。';
  reply.textContent=text;announceCarriage(text);currentMini='';renderAtlas();requestFrame();
}

function mountSanctuaryActions(npc,actions){
  const site=layout.sanctuary,reply=byId('npc-reply');
  const available=()=>canTalkTo(npc,2)&&layout.sanctuaryAt(player.x,player.y)===site&&permitsSanctuary(player);
  const add=(label,callback)=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=label;button.addEventListener('click',()=>{
      if(available())callback();
      else reply.textContent='請走入庇護範圍，靠近祭司後再試。';
    });
    actions.append(button);return button;
  };
  if(!site.arrivalOnly){
    const bind=add('儲存此教堂為復活點 · 免費',()=>bindSanctuary(site));
    bind.id='sanctuary-bind';
  }
  const cure=add('聖光祈禱 · '+sanctuaryPrayerFee+' 潮紋幣',()=>{
    const profile=progression.profile(heroRole,undefined,false);
    const vitals={hp:profile.maxHp,mp:profile.maxMp};
    const write=slotSession?next=>slotSession.commitSanctuaryPrayer(next,vitals):null;
    const result=loot.paySanctuaryPrayer(sanctuaryPrayerFee,write);
    if(result.status!=='success'){
      reply.textContent=result.status==='funds'?'潮紋幣不足。':'祈禱未完成，潮紋幣未扣除。';return;
    }
    soulWeaknessUntil=0;lastWeakness=false;
    if(combat){combat.refreshStats();combat.player.hp=combat.player.maxHp;combat.skills.restoreFullMana();}
    else townVitals={...townVitals,...vitals,maxHp:profile.maxHp,maxMp:profile.maxMp};
    syncPlayerHud(heroRole,profile,vitals.hp,vitals.mp);
    const badge=byId('soul-weakness');if(badge)badge.hidden=true;
    reply.textContent='靈魂虛弱已解除，生命與法力已回滿。';
    gameAudio.play('quest',180);requestFrame();
  });
  cure.id='sanctuary-prayer';
  const donate=add('捐獻贖罪 · '+penitence.cost+' 潮紋幣',()=>{
    const result=loot.donateForAbsolution();
    reply.textContent=result.status==='success'?'贖罪完成。正義值 '+result.alignment:
      result.status==='neutral'?'你的正義值已不為負。':'潮紋幣不足，或存檔未完成。';
    if(result.status==='success')combat?.refreshStats();
    requestFrame();
  });
  donate.id='sanctuary-penitence';
}

function currentBookmarkPoint() {
  if (combat?.player.hp===0||region.transit) return { error: '請在常設探索區域記憶座標。' };
  if (!canBookmarkTile(region, layout, player.x, player.y)) return { error: '請移到可站立的地面再記憶。' };
  held.clear();
  step = destination = null;
  points = [];
  requestFrame();
  return { region: region.id, x: player.x, y: player.y };
}

function finishScrollMove(next, at, nextLayout, message) {
  held.clear();
  if (next !== region) setupRegion(next, at, nextLayout);
  else {
    player = { x: at.x, y: at.y };
    step = destination = null;
    points = [];
    combat?.select(null);
    updatePlayerInterface();
  }
  setStatus(message);
  requestFrame();
}

function useTravelScroll(key,item,{sanctuary=false}={}){
  if(combat?.skills.rampageAt(gameClock.now()))return '反噬暴走中，無法使用傳送卷軸。';
  if(towerRun)return '請使用試煉退出鍵返回潮汐港鎮。';
  if(riftRun)return '請用小地圖下方的離開按鈕返回秘境入口。';
  if(gameClock.paused)return '請先恢復遊戲。';
  if(carriage.active||region.transit&&!region.transit.layover)return '請先離開載具。';
  if(regionTransit||returnChannel.channel)return '傳送進行中。';
  if(item.travel==='rift')return '此卷軸是舊裂隙紀念物，可留存於背包。';
  const returning = item.travel === 'return';
  if(returning&&region===mainTown)return '你已經在潮汐港鎮。';
  if(!returning&&region.kind!=='field')return '隨機瞬移卷軸只能在野外使用。';
  if(combat?.player.hp===0)return '角色倒下時無法使用卷軸。';
  if(!returning&&item.travel!=='blink')return '這張卷軸無法使用。';
  worldNavigation=null;pathJob=null;
  stopHunt();stopManualAttack();clearGroundAim();joystick.cancel();held.clear();points=[];step=destination=null;
  returnChannel.start({key,itemId:item.id,region:region.id,damage:combat?.player.damageSerial,at:gameClock.now(),sanctuary:returning&&sanctuary});
  byId('travel-scroll-label').textContent=item.name+' · 讀條中';
  returnReadout.hidden=false;setStatus(item.name+' · 讀條中');requestFrame();return '';
}

function clearWorkerSpeech(){
  clearTimeout(workerSpeechTimer);
  workerSpeechTimer=undefined;speakingWorker=null;
  workerSpeech.hidden=true;
}

function updateWorkerSpeech(){
  const node=visibleNpcs.find(({npc})=>npc===speakingWorker);
  workerSpeech.hidden=!node||atlas.dataset.open==='true'||Boolean(document.querySelector('dialog[open]'))||
    node.sx*scale<0||node.sx*scale>width||node.sy*scale<75||node.sy*scale>height+10;
  if(workerSpeech.hidden)return;
  const margin=Math.min(width*.38,122);
  workerSpeech.style.left=Math.round(Math.max(margin,Math.min(width-margin,node.sx*scale)))+'px';
  workerSpeech.style.top=Math.round((node.sy-48)*scale)+'px';
}

function drawWorkerPortrait(now) {
  npcPortrait.clearRect(0, 0, 104, 120);
  paintTownWorker(npcPortrait, portraitWorker, 47, 103, reducedMotion.matches ? 0 : now,
    { scale: 1.65, stage: false });
}

function openWorkerRoster() {
  shopPane.hide();
  economyPane.hide();
  warehousePane.hide();
  held.clear();
  points = [];
  destination = null;
  portraitWorker = null;
  npcPortrait.canvas.hidden = true;
  byId('npc-role').textContent = region.name;
  byId('npc-name').textContent = '村民職業';
  byId('npc-close').textContent = '關閉清單';
  byId('npc-reply').textContent = '選擇一位村民，前往查看他的工作。';
  const actions = byId('npc-actions');
  actions.replaceChildren();
  for (const worker of layout.workers) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'worker-option';
    const job = document.createElement('span');
    job.textContent = worker.title;
    const task = document.createElement('span');
    task.textContent = worker.job.task;
    button.append(job, task);
    button.addEventListener('click', () => {
      npcDialog.close();
      meetTownNpc(worker);
    });
    actions.append(button);
  }
  npcDialog.showModal();
}

function npcMarker(npc){
  if(npc.kind!=='scout'&&(npc.id!=='healer'||!npc.harbor))return null;
  return npcQuestStatus(npc,{quest:loot.npcQuest,count:npc.kind==='scout'?Number(Boolean(loot.redWater())):loot.countItem(harborQuest.item),
    claimed:npc.kind==='scout'&&loot.hasRescued(npc.id)});
}

function refreshFieldNpcs(time){
  const market=roamingMarket(time);
  if(market&&market.id!==lastMarket){
    lastMarket=market.id;
    const regionName=getRegion(market.regionId)?.name;
    const notice=byId('npc-broadcast');
    notice.textContent=blackMarketProfile.name+'現身於'+regionName+'，本輪僅停留 5 分鐘。';
    notice.hidden=false;
    clearTimeout(broadcastTimer);
    broadcastTimer=setTimeout(()=>{notice.hidden=true;},9000);
  }
  const schedule=fieldEventSchedule(region,time);
  const key=region.id+'/'+schedule.map(entry=>entry.id).join('/');
  if(key!==fieldEventKey){
    fieldEventKey=key;
    fieldNpcs=schedule.map(event=>createFieldNPC(region,layout,event)).filter(Boolean);
  }
  npcEvents.tick(time);
}

function canTalkTo(npc,range=1.5){
  const present=npc.kind?fieldNpcs.some(entry=>entry.id===npc.id&&entry.expires>loot.now()):layout?.npcs.includes(npc)||layout?.workers.includes(npc);
  return Boolean(present&&!regionTransit&&!step&&combat?.player.hp!==0&&withinNpcReach(player,npc,range));
}

function updateNpcNavLists(){
  for(const id of ['atlas-npc-navigation','radar-npc-navigation']){
    const list=byId(id);
    if(list.children.length)continue;
    const people={...harborServices,...transportFacilityProfiles(),carter:carterProfile,
      'sanctuary-priest':{name:'聖殿大主教・安布羅斯',title:'萬國大教堂'}};
    for(const district of harborDistricts){
      const title=document.createElement('p');title.textContent=district.name;
      list.append(title);
      for(const key of [...Object.keys(district.posts),...(district.facilities??[])]){
        const person=people[key],button=document.createElement('button');
        button.type='button';button.dataset.navigateNpc=key;
        button.textContent=person.headLabel??(person.name+' · '+person.title);
        button.addEventListener('click',()=>{
          if(regionTransit||combat?.player.hp===0||combat?.skills.rampageAt(gameClock.now()))return;
          if(regionRadar.open)regionRadar.close();
          toggleAtlas(false);stopHunt();stopManualAttack();held.clear();joystick.cancel();
          worldNavigation={id:mainTown.id,npcId:key};followWorldNavigation();
        });
        list.append(button);
      }
    }
  }
}

function transportFacilityProfiles(){
  return {'transport-ship':{name:'南側港口碼頭',title:'遠洋三桅帆船'},'transport-airship':{name:'東側高塔停機坪',title:'煉金秘術飛船'}};
}

function meetTownNpc(npc,arrived){
  const talk=()=>{const shown=showTownNpc(npc);arrived?.(shown);};
  if(canTalkTo(npc,2)){
    destination=null;talk();return true;
  }
  if(moveToAny(npcApproaches(npc,layout,player).map(approach=>({...approach,label:npc.name,waypoint:true,
    boarding:talk,navigation:Boolean(arrived)}))))return true;
  arrived?.(false);
  setStatus('目前無法走到 '+npc.name+' 身邊。');
  return false;
}

function finishWalk({npc,boarding}){
  if(boarding)boarding();
  else if(npc)showTownNpc(npc);
}

const movement = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
};
function manualStep() {
  let sx = 0, sy = 0;
  for (const key of held) {
    sx += movement[key][0];
    sy += movement[key][1];
  }
  const touch=joystick.direction;
  sx=touch?.x??Math.sign(sx);
  sy=touch?.y??Math.sign(sy);
  if (!sx && !sy) return undefined;
  const dx = Math.sign(sx - sy), dy = Math.sign(sx + sy);
  const x = player.x + dx, y = player.y + dy;
  if(!permitsSanctuary({x,y})){setStatus('聖殿守衛拒絕紅名角色進入。');return undefined;}
  if (canStep(districtView ?? layout, player.x, player.y, x, y)) return { x, y };
  return undefined;
}

function permitsSanctuary(point){
  const owner=openWorldView?.owner(point.x,point.y);
  if(owner&&owner!==region)return zoneManager.permitsSanctuaryEntry(openWorldView.layoutFor(owner),openWorldView.local(owner,point.x,point.y),hardStats().alignment);
  return zoneManager.permitsSanctuaryEntry(layout,point,hardStats().alignment);
}

const atlasBossTiers=[MonsterTier.WORLD_BOSS,MonsterTier.REGION_BOSS,MonsterTier.MAP_BOSS];
function dangerFor(map,traveler={level:progression.level(heroRole),power:shownPower??0}){
  return mapDanger(map,traveler,zoneCombatPower(map)?.field);
}

function grindingSpots(){
  const level=progression.level(heroRole);
  const blocks=new Set([...zoneManager.visited,region.id].map(worldBlockId));
  for(const kind of ['ship','airship'])for(const ride of vehicleRoutes(mainTown.id,kind)){
    if(!quoteRestriction(ride)&&loot.wallet>=discountTransport(ride.fare,ride))blocks.add(worldBlockId(ride.to));
  }
  return recommendedGrindingSpots({level,power:shownPower??0,blocks,current:region,
    powerFor:map=>zoneCombatPower(map).field,
    experienceFor:(mobLevel,mapNumber)=>heroExpReward({level:mobLevel,mapNumber,rank:'normal'},Math.min(level,loot.collection.levelCap-1))});
}

function setAtlasTab(tab){
  atlasTab=tab;
  atlasSearch.value='';
  renderAtlas();
}

function paintMapFavorite(button,map){
  const active=zoneManager.favorites.has(map.id);
  button.textContent=active?'★':'☆';
  button.setAttribute('aria-pressed',String(active));
  button.setAttribute('aria-label',(active?'移除收藏 ':'收藏 ')+map.name);
}

function changeMapFavorite(map){
  zoneManager.toggleFavorite(map.id);
  flushCharacter();
}

function updateAtlasDanger(){
  const traveler={level:progression.level(heroRole),power:shownPower??0};
  for(const badge of atlasResults.querySelectorAll('[data-danger-map]')){
    updateMapDangerBadge(badge,dangerFor(getRegion(badge.dataset.dangerMap),traveler));
  }
}

function paintAtlasBossStatus(){
  if(atlasTab!=='bosses'||atlas.dataset.open!=='true')return;
  const labels=[...atlasResults.querySelectorAll('[data-atlas-boss-map]')];
  if(!labels.length)return;
  const records=bossRegistry.allCoreSlots([...new Set(labels.map(label=>label.dataset.atlasBossMap))]);
  const byBoss=new Map(records.map(slot=>[slot.mapId+'/'+slot.tier,slot]));
  const now=bossRegistry.time();
  for(const label of labels){
    const slot=byBoss.get(label.dataset.atlasBossMap+'/'+label.dataset.bossTier);
    if(!slot)continue;
    const seconds=Math.max(0,Math.ceil((slot.readyAt-now)/1000));
    const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60;
    const clock=[...(hours?[hours]:[]),minutes,seconds%60].map(value=>String(value).padStart(2,'0')).join(':');
    const text=slot.name+' · '+(seconds?'⏳ 距重生還有 '+clock:'🔥 首領存活中');
    label.dataset.alive=String(!seconds);
    if(label.textContent!==text)label.textContent=text;
  }
}

function atlasSmallText(text){
  const label=document.createElement('small');
  label.className='atlas-small-boss';
  label.textContent=text;
  return label;
}

function renderAtlas(){
  updateNpcNavLists();
  const anchor=byId('atlas-soul-anchor');
  anchor.hidden=Boolean(sandbox);
  anchor.textContent='✚ 復活點 · '+respawnPoint.churchName;
  atlas.dataset.relicCivilization=legacyWorldBlockId(region?.id);
  if(atlas.dataset.open!=='true')return;
  for(const button of atlasTabs)button.setAttribute('aria-pressed',String(button.dataset.atlasTab===atlasTab));
  const query=atlasSearch.value.trim().toLocaleLowerCase();
  const level=Number(/^(?:lv\.?\s*(\d+)|(\d+)\s*級)$/i.exec(query)?.slice(1).find(Boolean));
  const bossOnly=atlasTab==='bosses';
  const pool=atlasTab==='recommended'?grindingSpots():atlasTab==='favorites'?[...zoneManager.favorites].map(getRegion):regions;
  const results=pool.filter(current=>{
    const bosses=atlasBossTiers.map(tier=>zoneBossSpecies(current.id,tier)?.name).filter(Boolean);
    if(current.id===worldBossMapId)bosses.push(...pantheonWorldBosses.map(boss=>boss.name));
    return (!bossOnly||bosses.length>0)&&
      (!query||(level?level>=current.core.levels[0]&&level<=current.core.levels[1]:
        [current.name,current.area,current.core.feature,sanctuarySite(current)?.name,...(current.cultures??[]).map(key=>civilizations[key]?.name),...bosses]
          .join(' ').toLocaleLowerCase().includes(query)));
  });
  byId('atlas-summary').textContent=results.length+' 張地圖';
  byId('atlas-recommend').disabled=atlasTab==='recommended'&&!pool.length;
  const cards=results.map(current=>{
    const button=document.createElement('button'),name=document.createElement('span'),kind=document.createElement('span');
    button.type='button';button.className='atlas-row';button.dataset.region=current.id;
    button.dataset.current=String(current.id===region.id);
    name.textContent=current.name;kind.textContent=coreZoneLabel(current);
    const badge=document.createElement('small');
    badge.className='map-danger';badge.dataset.dangerMap=current.id;
    name.append(document.createElement('br'),badge);
    const church=sanctuarySite(current);
    if(church){
      const label=atlasSmallText((current.id===respawnPoint.zoneId?'✚ 復活點 · ':'')+church.name);
      label.classList.add('sanctuary-label');
      if(current.id===respawnPoint.zoneId)label.dataset.soulAnchor='true';
      name.append(label);
    }
    const travelTypes=localServices(current.id).filter(kind=>kind!=='smuggler');
    if(stationId(current.id))travelTypes.push('carriage');
    if(travelTypes.length)name.append(atlasSmallText(travelTypes.map(kind=>transportModes[kind].station).join(' · ')));
    const tiers=atlasBossTiers.filter(tier=>zoneBossSpecies(current.id,tier));
    const matched=tiers.find(tier=>query&&zoneBossSpecies(current.id,tier).name.toLocaleLowerCase().includes(query));
    const worldMatch=current.id===worldBossMapId&&query&&pantheonWorldBosses.some(boss=>boss.name.toLocaleLowerCase().includes(query));
    const tier=worldMatch?MonsterTier.WORLD_BOSS:matched??tiers[0],leader=zoneBossSpecies(current.id,tier);
    if(tier&&(bossOnly||matched||worldMatch))button.dataset.bossTier=tier;
    if(leader&&!bossOnly)name.append(atlasSmallText(current.id===worldBossMapId?'三大世界首領輪替':leader.name+' · Lv.'+leader.level));
    if(leader&&bossOnly){
      const status=document.createElement('small');
      status.className='atlas-live-boss';status.dataset.atlasBossMap=current.id;status.dataset.bossTier=tier;
      name.append(status);
    }
    const recommendation=zoneCombatPower(current);
    if(recommendation){
      name.append(mapPowerLabel(recommendation.field,shownPower,'野外建議'));
      if(tier)name.append(mapPowerLabel(recommendation.bosses[tier],shownPower,MonsterTierConfig[tier].label+'建議'));
    }
    if(recommendation&&(atlasTab==='recommended'||atlasTab==='favorites')&&!button.dataset.bossTier)button.dataset.grind='true';
    const row=document.createElement('div'),preview=document.createElement('button'),favorite=document.createElement('button');
    row.className='atlas-travel-row';
    row.dataset.relicCivilization=legacyWorldBlockId(current.id);
    preview.type='button';preview.dataset.previewMap=current.id;preview.textContent='地形';
    preview.setAttribute('aria-label','查看 '+current.name+' 地形');
    favorite.type='button';favorite.dataset.favoriteMap=current.id;favorite.className='map-favorite';
    paintMapFavorite(favorite,current);
    button.append(name,kind);row.append(button,preview,favorite);
    if(bossOnly)for(const other of tiers.filter(value=>value!==tier)){
      const status=document.createElement('button');
      status.type='button';status.className='atlas-live-boss';
      status.dataset.atlasBossMap=current.id;status.dataset.region=current.id;status.dataset.bossTier=other;
      row.append(status);
    }
    return row;
  });
  if(!cards.length){
    const empty=document.createElement('p');empty.className='empty';
    empty.textContent=query?'沒有符合的地圖':atlasTab==='favorites'?'在地圖名稱旁按 ☆ 即可收藏。':
      atlasTab==='recommended'?'目前沒有符合戰力與交通條件的練功地圖。':'沒有符合的地圖';
    cards.push(empty);
  }
  atlasResults.replaceChildren(...cards);
  updateAtlasDanger();
  paintAtlasBossStatus();
}

function toggleAtlas(show) {
  if(show&&(!region||carriage.active||regionTransit||returnChannel.channel))return;
  atlas.dataset.open = String(show);
  byId('atlas-toggle').setAttribute('aria-expanded', String(show));
  byId('minimap-toggle').setAttribute('aria-expanded',String(show));
  byId('atlas-scrim').hidden = !show;
  atlasBossTimer?.();atlasBossTimer=undefined;
  if(show){
    openAdventurePanel();renderAtlas();megaAtlas.refresh();
    atlasBossTimer=visibleInterval(()=>{paintAtlasBossStatus();megaAtlas.refresh();},1000);
  }
}

function showBossAnnouncement(text,world){
  const banner=byId('boss-announcement');
  if(!banner.hidden&&banner.dataset.world==='true'&&!world)return;
  clearTimeout(announcementTimer);
  banner.dataset.world=String(world);
  const message=document.createElement('span');message.textContent=text;
  banner.replaceChildren(message);banner.hidden=false;
  announcementTimer=setTimeout(()=>{banner.hidden=true;},world?10500:5200);
}
function announceBoss(record){
  if(!record||!record.revivedAt||![MonsterTier.REGION_BOSS,MonsterTier.WORLD_BOSS].includes(record.tier)||
      bossRegistry.time()-record.revivedAt>3500||announcedBosses.get(record.id)===record.seed)return;
  announcedBosses.set(record.id,record.seed);
  showBossAnnouncement(record.name+' 已在 '+getRegion(record.mapId).name+' 重生',record.tier===MonsterTier.WORLD_BOSS);
}
function showWorldContributions(){
  const list=byId('world-contributions-rows'), owner=loot.tradeOwner??'local-player';
  list.replaceChildren(...lastWorldResult.map(row=>{
    const line=document.createElement('li'), label=document.createElement('strong'), detail=document.createElement('small');
    label.textContent=row.id===owner?(nameFor(heroRole)||heroRole.name):getHeroRole(row.roleId)?.name??'參戰玩家';
    detail.textContent='傷害 '+Math.round(row.damage).toLocaleString()+' · 承傷 '+Math.round(row.damageTaken).toLocaleString()+' · 治療 '+Math.round(row.healing).toLocaleString()+
      ' · '+(row.share*100).toFixed(1)+'% · '+lootItems[row.chest].name+(row.delivered?'（已入背包）':'（待發送）');
    line.append(label,detail);
    if(row.id===owner&&!row.delivered){
      const retry=document.createElement('button');retry.textContent='領取個人寶箱';retry.type='button';
      retry.addEventListener('click',()=>{
        const result=loot.awardWorldChest(row.receipt,row.chest,row.level);
        if(['success','already'].includes(result.status)){
          row.delivered=true;retry.remove();detail.textContent+=' · 已入背包';flushCharacter();
        }
      });
      line.append(retry);
    }
    return line;
  }));
  grandDialog.close();byId('world-contributions').showModal();
}

function renderGrandRoster() {
  const now = bossRegistry.time();
  const coreSlots=bossRegistry.allCoreSlots(ecologyBossMapIds);
  const countdown = slot => Math.max(0, Math.ceil((slot.readyAt - now) / 1000));
  const key=coreSlots.map(slot=>slot.id+'/'+slot.name+'/'+countdown(slot)).join('|')+'/'+lastWorldResult.length;
  if (key === rosterKey) return;
  rosterKey = key;
  const body=[];
  if(lastWorldResult.length){
    const button=document.createElement('button');button.type='button';button.className='atlas-row';
    button.textContent='查看上次世界首領貢獻榜';button.dataset.contributions='true';body.push(button);
  }
  for(const tier of [MonsterTier.WORLD_BOSS,MonsterTier.REGION_BOSS,MonsterTier.MAP_BOSS]){
    const heading=document.createElement('h3');heading.textContent=MonsterTierConfig[tier].label;body.push(heading);
    for(const slot of coreSlots.filter(record=>record.tier===tier)){
      const button=document.createElement('button'),name=document.createElement('strong'),note=document.createElement('span');
      button.type='button';button.className='atlas-row';button.dataset.coreBoss=slot.id;
      name.textContent=slot.name;note.textContent=getRegion(slot.mapId).name+' · '+(slot.readyAt?'重生 '+formatBossWait(countdown(slot)):'存活中');
      button.append(name,note);body.push(button);
    }
  }
  grandList.replaceChildren(...body);
}

byId('grand-roster').addEventListener('click', () => {
  held.clear();
  rosterKey = '';
  renderGrandRoster();
  grandDialog.showModal();
  rosterTimer?.();rosterTimer=visibleInterval(renderGrandRoster,1000);
});
grandDialog.addEventListener('close',()=>{rosterTimer?.();rosterTimer=undefined;});
grandList.addEventListener('click', event => {
  if(event.target.closest('[data-contributions]')){showWorldContributions();return;}
  const coreId=event.target.closest('[data-core-boss]')?.dataset.coreBoss;
  const slot=coreId&&bossRegistry.allCoreSlots(ecologyBossMapIds).find(record=>record.id===coreId);
  if(!slot)return;
  grandDialog.close();held.clear();chooseCoreRoute(getRegion(slot.mapId),slot.tier);
});

if(!sandbox)visibleInterval(()=>{
  if(!region||document.hidden)return;
  const tracked=bossMapIds.filter(id=>ZoneSpawnRegistry[id][MonsterTier.REGION_BOSS]||id===worldBossMapId);
  for(const record of bossRegistry.allCoreSlots(tracked))announceBoss(record);
},1000);

byId('map-count').textContent = regions.length;
atlasSearch.addEventListener('input',renderAtlas);
for(const button of atlasTabs)button.addEventListener('click',()=>setAtlasTab(button.dataset.atlasTab));
byId('atlas-recommend').addEventListener('click',()=>{
  setAtlasTab('recommended');
  const spot=grindingSpots()[0];
  if(spot)chooseCoreRoute(spot,null,null,false,true,true);
});
byId('region-map-favorite').addEventListener('click',event=>{
  const map=inspectedMap?.region??region;
  changeMapFavorite(map);
  paintMapFavorite(event.currentTarget,map);
});
const megaAtlas=mountCivilizationAtlas(byId('atlas-civilizations'),{
  regions,current:()=>({region,point:player}),
  canTravel(target){
    if(target===region||zoneManager.visited.has(target.id))return true;
    const state=traveler();
    return state.level>=target.core.levels[0]&&!questBoardingRule(region.id,target.id,state);
  },
  bossState(ids){
    const now=bossRegistry.time();
    return bossRegistry.allCoreSlots(ids).map(row=>({...row,seconds:Math.max(0,Math.ceil((row.readyAt-now)/1000))}));
  },
  standing:id=>loot.civilizationStanding(id),
  navigate(target,tier){toggleAtlas(false);chooseCoreRoute(target,tier,null,false,true);},
  inspect(target){toggleAtlas(false);openRegionRadar(target);},
});
atlasResults.addEventListener('click', event => {
  const favorite=event.target.closest('[data-favorite-map]');
  if(favorite){
    const map=getRegion(favorite.dataset.favoriteMap);
    changeMapFavorite(map);
    if(atlasTab==='favorites')renderAtlas();else paintMapFavorite(favorite,map);
    return;
  }
  const preview=event.target.closest('[data-preview-map]');
  if(preview){
    toggleAtlas(false);openRegionRadar(getRegion(preview.dataset.previewMap));return;
  }
  const button = event.target.closest('button[data-region]');
  if (!button) return;
  held.clear();
  const next=getRegion(button.dataset.region);
  const grind=button.dataset.grind==='true';
  const automatic=grind||Boolean(button.dataset.bossTier)||atlasTab==='favorites';
  chooseCoreRoute(next,button.dataset.bossTier,null,false,automatic,grind);
});
byId('atlas-toggle').addEventListener('click',()=>toggleAtlas(atlas.dataset.open!=='true'));
byId('atlas-soul-anchor')?.addEventListener('click',()=>{
  toggleAtlas(false);openRegionRadar(getRegion(respawnPoint.zoneId));
});
byId('minimap-toggle').addEventListener('click',()=>toggleAtlas(atlas.dataset.open!=='true'));
byId('cancel-return').addEventListener('click',()=>clearReturnChannel('已取消卷軸讀條。'));
regionRadarCanvas.addEventListener('click',event=>{
  const rect=regionRadarCanvas.getBoundingClientRect();
  const viewed=inspectedMap?.region??region, terrain=inspectedMap?.layout??layout;
  const {iso,camera}=radarCamera(regionRadarCanvas,viewed,player,true);
  const screenX=(event.clientX-rect.left-regionRadarCanvas.clientLeft)*regionRadarCanvas.width/regionRadarCanvas.clientWidth;
  const screenY=(event.clientY-rect.top-regionRadarCanvas.clientTop)*regionRadarCanvas.height/regionRadarCanvas.clientHeight;
  let nearestNpc=null, nearestDistance=5;
  for(const npc of inspectedMap?[]:[...layout.npcs,...fieldNpcs]){
    const [npcX,npcY]=iso.worldToScreen(npc.x,npc.y,camera);
    const distance=Math.hypot(npcX-screenX,npcY-screenY);
    if(distance<nearestDistance){nearestNpc=npc;nearestDistance=distance;}
  }
  if(nearestNpc){regionRadar.close();meetTownNpc(nearestNpc);return;}
  const projected=iso.screenToWorld(screenX,screenY,camera);
  const x=Math.round(projected.x),y=Math.round(projected.y);
  if(inspectedMap&&!terrain.getCell(x,y).blocked){
    inspectedMap=null;regionRadar.close();chooseCoreRoute(viewed,undefined,{x,y,label:x+' · '+y});return;
  }
  if(inspectedMap){byId('region-map-status').textContent='這個座標不可抵達。';return;}
  if(layout.getCell(x,y).blocked||!moveTo({x,y,label:x+' · '+y,waypoint:true})){
    byId('region-map-status').textContent='這個座標不可抵達，請選擇可行走地面。';return;
  }
  regionRadar.close();requestFrame();
});
byId('atlas-close').addEventListener('click', () => toggleAtlas(false));
byId('atlas-scrim').addEventListener('click', () => toggleAtlas(false));
exitSelect.addEventListener('change', updateRouteButton);
routeButton.addEventListener('click', () => {
  if (combat?.player.hp === 0) return;
  if(huntAnchor) stopHunt();
  exitSelect.closest('details').open=false;
  if (exitSelect.value.startsWith('npc-')) {
    const npc = layout.npcs.find(npc => 'npc-' + npc.id === exitSelect.value);
    if (npc) meetTownNpc(npc);
    return;
  }
  if (exitSelect.value.endsWith('-trail')) {
    const trail = exitSelect.value === 'world-trail' ? combat?.worldTarget :
      exitSelect.value === 'grand-trail' ? combat?.grandTarget : combat?.bossTarget;
    if (trail) moveTo({ ...trail, waypoint: true });
    return;
  }
  if (exitSelect.value.startsWith('encounter-')) {
    const encounter = combat?.targets[Number(exitSelect.value.slice('encounter-'.length))];
    if (encounter) moveTo({ ...encounter, waypoint: true });
    return;
  }
  if (exitSelect.value.startsWith('waypoint-')) {
    const point = layout.waypoints[Number(exitSelect.value.slice('waypoint-'.length))];
    if (point) moveTo({ ...point, waypoint: true });
    return;
  }
  const exit = region.portals[Number(exitSelect.value)];
  if (exit && exit.x === player.x && exit.y === player.y && !step) followPortal(exit);
  else if (exit) moveTo(openBorderTarget(region,exit));
});
nearExit.addEventListener('click', () => {
  const gate = gates.get(sortedKey(player.x, player.y));
  if (gate && combat?.player.hp !== 0) followPortal(gate);
});
workerRoster.addEventListener('click', openWorkerRoster);
npcDialog.addEventListener('close', () => {
  if (!npcDialog.open) {
    portraitWorker = null;
    economyPane.hide();
    shopPane.hide();
    warehousePane.hide();
    npcEvents.hide();
  }
});
capitalOverview.addEventListener('click', () => {
  surveyingCapital = !surveyingCapital;
  capitalOverview.setAttribute('aria-pressed', String(surveyingCapital));
  capitalOverview.textContent = surveyingCapital ? '返回探索' : '城防全景';
  updateCameraScale();
  requestFrame();
});

scene.addEventListener('pointerdown', event => {
  if(gameClock.paused||combat?.skills.rampageAt(gameClock.now()))return;
  if(event.button!==0||carriage.onBoard||combat?.player.hp===0||regionTransit||returnChannel.channel)return;
  if(groundAim){joystick.begin(event);return;}
  if(autoQuest)cancelAutoQuest();
  worldNavigation=null;
  const rect = scene.getBoundingClientRect();
  const sx = (event.clientX - rect.left) / scale, sy = (event.clientY - rect.top) / scale;
  const post=visibleCarriagePost;
  if(post&&Math.abs(post.sx-sx)<19&&sy>=post.sy-44&&sy<=post.sy+5){
    stopHunt();stopManualAttack();meetTownNpc(post.carriagePost.carter);return;
  }
  const pier=visibleTransportPosts.findLast(node=>Math.abs(node.sx-sx)<24&&sy>=node.sy-(node.travelPost.kind==='airship'?97:25)&&sy<=node.sy+6);
  if(pier){stopHunt();stopManualAttack();meetTownNpc(pier.travelPost.npc);return;}
  const person=visibleNpcs.findLast(node=>Math.abs(node.sx-sx)<=21&&sy>=node.sy-84&&sy<=node.sy+4);
  if(person){stopHunt();stopManualAttack();meetTownNpc(person.npc);return;}
  const prop=paintedRegionEvents.findLast(node=>Math.abs(node.sx-sx)<=23&&sy>=node.sy-(node.regionalProp.kind==='rift'?60:44)&&sy<=node.sy+9);
  if(prop){useRegionSite(prop.regionalProp);return;}
  const clicked = visibleMonsters.findLast(node => {
    const size = monsterDrawSize(node.monster);
    return Math.abs(node.sx - sx) <= 40 * size && sy >= node.sy - monsterHeadHeight(node.monster) && sy <= node.sy + 7;
  });
  if (clicked) {
    if(bossAssistTarget(clicked.monster)){
      requestBossAssist(clicked.monster);
      return;
    }
    const continuing=Boolean(manualFoe);
    stopHunt();stopManualAttack();combat.select(clicked.monster);
    if(clicked.monster.rank!=='boss'||clicked.monster.active){
      if(continuing)beginManualAttack(clicked.monster);else attackNearby();
    }
    requestFrame();
    return;
  }
  const at=gameClock.now();
  const camera={...(surveyingCapital?region.spawn:displayedPlayer(at)),shake:combat?.feedback.camera(at,reducedMotion.matches,scale)};
  const projected = unproject(sx, sy, camera);
  const target = { x: Math.round(projected.x), y: Math.round(projected.y) };
  const { npc, footprint } = layout.getCell(target.x, target.y);
  if (npc) {
    meetTownNpc(npc);
    return;
  }
  if (region.kind === 'settlement' && (footprint === 'town-center' || footprint === 'capital-keep')) {
    const label = footprint === 'town-center' ? '城鎮中心' : '王城正門';
    moveTo({ ...layout.waypoints.find(point => point.label === label), waypoint: true });
    return;
  }
  const gate = gates.get(sortedKey(target.x, target.y));
  worldNavigation=null;
  if(!gate&&joystick.begin(event))return;
  if(!openWorldView||openWorldView.owner(target.x,target.y)===region)stopHunt();
  else autoPath=false;
  stopManualAttack();
  if (gate && target.x === player.x && target.y === player.y && !step) followPortal(gate);
  else moveTo(target);
});

addEventListener('keydown', event => {
  if(!region||powerIdle.active||gameClock.paused||combat?.skills.rampageAt(gameClock.now()))return;
  if (document.querySelector('dialog[open]')) return;
  if(event.key==='Escape'&&atlas.dataset.open==='true'){toggleAtlas(false);requestFrame();return;}
  if(event.key==='Escape'){
    clearGroundAim();stopManualAttack();
    if(huntAnchor){stopHunt();setStatus('已停止自動戰鬥。');}
    if(autoQuest||worldNavigation?.automatic)cancelAutoNavigation();
    if(worldNavigation){worldNavigation=null;pathJob=null;points=[];destination=null;}
    if(returnChannel.channel)clearReturnChannel('已取消卷軸讀條。');
  }
  if(carriage.onBoard||returnChannel.channel||regionTransit)return;
  if(atlas.dataset.open==='true')return;
  if (event.target.closest('input, select, textarea') || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if ((key===' '&&event.target.closest('button'))||(key==='shift'&&event.target.closest('#hero-skill-bar'))) return;
  if(combat && /^[1-8]$/.test(key) && !event.repeat) {
    const slot=Number(key)-1;
    event.preventDefault();
    castSkill(portraitHud.showingSupport&&slot<tacticalSkillIndex?supportSkillStart+slot:slot);
    return;
  }
  if (combat && [' ', 'shift', 'r'].includes(key)) {
    event.preventDefault();
    if (key === ' ' && !event.repeat)toggleManualAttack();
    if (key === 'shift' && !event.repeat) rollAway();
    if (key==='r'&&!event.repeat)useQuickPotion('hp',gameClock.now());
    return;
  }
  if (!Object.hasOwn(movement, key) || combat?.player.hp === 0) return;
  event.preventDefault();
  if(autoQuest)cancelAutoQuest();
  worldNavigation=null;
  if(huntAnchor&&!openWorldView)stopHunt();
  stopManualAttack();
  held.add(key);
  pathJob=null;
  points = [];
  destination = null;
  requestFrame();
});
addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
addEventListener('blur',()=>{held.clear();joystick.cancel();clearGroundAim();requestFrame();});
addEventListener('storage', () => {
  if(!region)return;
  loot.refresh();
  combat?.refreshStats();
  shopPane.refresh();
  warehousePane.refresh();
  requestFrame();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) requestFrame();
});
reducedMotion.addEventListener('change', requestFrame);

visibleInterval(()=>{if(region){refreshFieldNpcs(loot.now());requestFrame();}},2000);

const heroArtReady=Promise.all([
  loadHeroArt(document.body.dataset.heroArt ?? './world-heroes.webp',authoredHeroRows),
  loadPixelBattle(document.body.dataset.pixelBattleArt ?? './world-pixel-battle.webp'),
  loadSummonArt(document.body.dataset.summonArt ?? './world-summoned-jiangshi.webp'),
  loadTaoistJiangshiArt(document.body.dataset.taoistJiangshiArt ?? './world-taoist-jiangshi.webp'),
  loadKumanArt(document.body.dataset.kumanArt ?? './world-summoned-kuman-thong.webp'),
  loadBacklashArt('taoist',document.body.dataset.backlashTaoistArt??'./world-backlash-jiangshi-king.webp'),
  loadBacklashArt('hexer',document.body.dataset.backlashHexerArt??'./world-backlash-krasue.webp'),
]);
if(saveManager&&!slotSession)await heroArtReady;
else await Promise.all([heroArtReady,
  loadLootArt(document.body.dataset.lootArt ?? './loot-icons-shop.webp'),
  loadSceneSprites(document.body.dataset.sceneArt ?? './world-scene-atlas.webp'),
  loadRageArt(document.body.dataset.rageRelicsArt ?? './world-rage-relics.webp',
    document.body.dataset.rageSpiritsArt ?? './world-rage-spirits.webp',
    document.body.dataset.rageAvatarsArt ?? './world-rage-avatars.webp'),
  loadGearIconArt(document.body.dataset.itemRelicArt ?? './item-relic-atlas.webp'),
  loadValleyTreeArt(document.body.dataset.treeArt ?? './valley-trees.png'),
  loadValleyPlantArt(document.body.dataset.plantArt ?? './valley-plants.webp'),
  loadValleyHouseArt(document.body.dataset.houseArt ?? './valley-houses.png'),
  loadValleyRockArt(document.body.dataset.rockArt ?? './valley-rocks.png'),
  loadValleyBridgeArt(document.body.dataset.bridgeArt ?? './valley-bridge-wood.webp'),
  loadValleyGroundArt(document.body.dataset.groundArt ?? './valley-ground.webp'),
  loadWorldGroundArt(document.body.dataset.worldGroundArt ?? './world-ground.webp'),
  loadWorldHouseArt(document.body.dataset.worldHousesArt ?? './world-houses.webp'),
  loadTownCenterArt(document.body.dataset.townCenterArt ?? './town-center.webp'),
  loadTownPropArt(document.body.dataset.townPropsArt),
  loadTownWorkerArt(document.body.dataset.townWorkerArt ?? './town-workers.webp'),
  loadCapitalArt(document.body.dataset.capitalKeepArt ?? './capital-keep.webp',
    document.body.dataset.capitalMarketArt ?? './capital-market.webp'),
  loadWorldPropArt(document.body.dataset.worldPropsArt ?? './world-props.webp'),
  loadMonsterArt(monsterSpriteKeys.map(key => [key,
    document.body.getAttribute('data-monster-' + key + '-art') ?? './world-monster-' + key + '-32.webp']),
    document.body.dataset.monsterPaintedArt ?? './world-monster-painted.webp'),
]);
function resizeRenderSurface(){
  const dpr=renderSettings.lowPowerRender||renderSettings.fpsCap===30?Math.min(devicePixelRatio,lowPowerDprLimit):devicePixelRatio;
  ratio=region?.core||portraitHud.matches&&combat?renderBudget.resolution(width,height,dpr):Math.min(dpr,2.5);
  const pixelsX=Math.round(width*ratio),pixelsY=Math.round(height*ratio);
  if(scene.width!==pixelsX||scene.height!==pixelsY){scene.width=pixelsX;scene.height=pixelsY;}
}
new ResizeObserver(() => {
  const rect = scene.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  updateCameraScale();
  lastRenderFrame=-Infinity;
  requestFrame();
}).observe(scene);
function flushCharacter(){
  if(!slotSession||!region||pendingDeath)return;
  try{slotSession.flush();}catch{ /* Save indicator reports the storage error. */ }
}

function showDeathDialog(){
  const {alignment}=hardStats();
  const target=resolveSanctuaryRespawn(respawnPoint,alignment,getRegion,outlawRespawnPoint);
  if(!deathDialog){
    if(!combat)combatPanel.hidden=false;
    respawnButton.hidden=false;
    setStatus('你已陣亡。即將返回【'+target.churchName+'】。');
    return;
  }
  const report=deathReport;
  const labels={monster:'怪物',guard:'守衛',player:alignmentStatus(report?.killerAlignment??0).label+'玩家',unknown:'傷害來源'};
  byId('death-killer').textContent=report?report.killer+' · '+labels[report.kind]:pendingDeath?.source.name??'舊存檔未記錄';
  byId('death-xp').textContent=report?'−'+report.xpLoss.toLocaleString()+' XP':pendingDeath?'結算待存檔':'舊存檔未記錄';
  const change=report?.alignmentChange??0;
  byId('death-alignment').textContent=alignmentStatus(alignment).label+' '+alignment.toLocaleString()+
    (change?' · 變動 '+(change>0?'+':'')+change:' · 死亡未扣正義值');
  byId('death-drops').textContent=report?report.drops.map(item=>item.name+(item.worn?'（穿戴中）':'')).join('、')||'沒有掉落':
    pendingDeath?'結算待存檔':'舊存檔未記錄';
  byId('death-anchor').textContent='已綁定【'+respawnPoint.churchName+'】';
  byId('death-destination').textContent=(target.exiled?'正規聖殿拒絕紅名，將放逐至':'即將返回復活點')+'【'+target.churchName+'】';
  byId('death-error').hidden=!pendingDeath;
  if(pendingDeath)byId('death-error').textContent='死亡結算尚未寫入。選擇返回教堂會再試一次。';
  if(!deathDialog.open){
    for(const other of document.querySelectorAll('dialog[open]'))other.close();
    deathDialog.showModal();
  }
}

function settlePendingDeath(){
  if(!pendingDeath)return true;
  const {zone,board,point,source,alignment}=pendingDeath;
  const canLand=(from,to)=>!zone.portals.some(gate=>gate.x===to.x&&gate.y===to.y)&&canStep(board,from.x,from.y,to.x,to.y);
  const report=(xpLoss,result)=>({killer:source.name,kind:source.kind,killerAlignment:source.alignment??0,
    alignment,alignmentChange:0,xpLoss,drops:result.drops});
  let nextReport;
  if(slotSession){
    const result=progression.settleDeath(heroRole,alignment,(loss,progress)=>loot.deathDrop(zone.id,point,canLand,(next,details)=>{
      const entry=report(loss,details);
      slotSession.commitDeath(next,progress,entry);nextReport=entry;
    },source.nemesis));
    if(result.status!=='success')return false;
  }else{
    const result=loot.deathDrop(zone.id,point,canLand,null,source.nemesis);
    if(result.status!=='success')return false;
    nextReport=report(progression.penalizeDeath(heroRole,alignment),result);
  }
  deathReport=nextReport;pendingDeath=null;
  return true;
}

function recordDeath(at,source=deathSource()){
  if(riftRun)return;
  if(combat)combat.skills.resetTaoistBond();
  else if(heroRole.id==='taoist')Object.assign(taoistBond,createTaoistBond());
  if(heroRole.id==='hexer'){
    if(combat)combat.skills.resetKumanBond();
    else Object.assign(kumanBond,createKumanBond());
  }
  powerIdle.close();
  if(sandbox||pendingDeath||deathReport)return;
  if(autoQuest)cancelAutoQuest();
  const port=carriage.current?.lastPort, zone=port?getRegion(port.region):region;
  pendingDeath={zone,board:port?createLayout(zone):layout,point:port?.at??at,source,alignment:hardStats().alignment};
  worldNavigation=null;stopHunt();stopManualAttack();clearGroundAim();clearReturnChannel();joystick.cancel();
  held.clear();points=[];step=destination=pathJob=null;
  toggleAtlas(false);settlePendingDeath();showDeathDialog();requestFrame();
}

function reviveAtChurch(){
  if((deathDialog&&!deathDialog.open)||!settlePendingDeath())return;
  const target=resolveSanctuaryRespawn(respawnPoint,hardStats().alignment,getRegion,outlawRespawnPoint);
  const next=getRegion(target.zoneId), board=createLayout(next);
  const vitals=resurrectionVitals(progression.profile(heroRole,undefined,true));
  try{slotSession?.reviveAtSanctuary(vitals);}catch(error){
    const status=byId('death-error');
    if(status){status.textContent=error.message;status.hidden=false;}else setStatus(error.message);
    return;
  }
  deathReport=null;soulWeaknessUntil=slotSession?.data.soulWeaknessUntil??Date.now()+resurrectionSicknessMs;
  lastWeakness=true;carriage.cancel();syncCarriageHud();deathDialog?.close();respawnButton.hidden=true;
  setupRegion(next,target,board,false,false,vitals);
  setStatus('已在【'+target.churchName+'】復活。靈魂虛弱持續 60 秒。');
  const badge=byId('soul-weakness');
  if(badge){badge.textContent='靈魂虛弱 · 六項素質 −10% · 60 秒';badge.hidden=false;}
  requestFrame();
}

function useAdventureSupply(key,item){
  if(gameClock.paused)return '請先恢復遊戲。';
  if(item.effect==='swiftness'){
    if(combat?.player.hp===0)return '角色倒下時無法使用。';
    const result=loot.useSwiftness(key,heroRole);
    if(result.status!=='success')return result.status==='role'?'你的職業無法使用這項第二段加速。':'使用失敗。';
    combat?.refreshStats();return '已使用 '+item.name+'。';
  }
  return loot.consume(key,supply=>combat?.useSupply(supply,gameClock.now())??false)?'已使用 '+item.name+'。':'請確認角色存活、生命值與使用冷卻。';
}

function persistAdventure(){
  if(!slotSession||!region||pendingDeath)return;
  if(!towerRun&&!riftRun&&(!region.transit||region.transit.layover))
    loot.stampAdventure(region.id,layout.isSafeArea(player.x,player.y),Boolean(huntAnchor&&combat?.player.hp));
  flushCharacter();
}

const devConsole=mountBalanceConsole({sandbox,currentRole:()=>heroRole,impactMode:()=>impactSettings.value,daylightChanged(mode){
  setDaylightMode(mode);requestFrame();
},openLab(url){
  location.hash=new URL(url).hash;location.reload();
},changed(){
  if(sandbox.rules.invincible&&combat)combat.player.hp=combat.player.maxHp;
  updateLabReadout(gameClock.now());requestFrame();
},spawn(kind){
  if(!combat)return 0;
  if(!combat.player.hp)enterBalanceArena(false);
  stopHunt();stopManualAttack();held.clear();points=[];destination=null;step=null;joystick.cancel();
  const count=sandbox.spawn(kind,player,heroFacing,combat,gameClock.now());
  requestFrame();return count;
}});

function updateLabReadout(now){
  const node=byId('balance-live');
  node.hidden=!sandbox?.showTelemetry;
  if(!node.hidden&&sandbox.telemetry){
    const recent=sandbox.telemetry.recentDps(now);
    node.textContent='近 5 秒 DPS '+recent.toLocaleString('zh-TW',{maximumFractionDigits:1})+'　總傷害 '+sandbox.telemetry.total.toLocaleString('zh-TW');
  }
}
function enterBalanceArena(withDummy=true){
  const {region:arena,layout:floor}=sandbox.arena;
  setupRegion(arena,arena.spawn,floor,false,true);
  if(withDummy)sandbox.spawn('dummy',player,heroFacing,combat,gameClock.now());
}

if(sandbox){
  byId('balance-sandbox-badge').hidden=false;
  byId('balance-reopen').addEventListener('click',devConsole.open);
  byId('balance-exit').href=location.href.split('#')[0];
  byId('atlas-toggle').hidden=true;
  byId('radar-npc-navigation').closest('details').hidden=true;
  enterBalanceArena(!sandbox.config.spawnWorld);
  if(sandbox.config.spawnWorld)sandbox.spawn('dragon',player,heroFacing,combat,gameClock.now());
}else if(saveManager&&!slotSession){
  mountSaveLobby(saveManager,lobbyError);
}else if(slotSession){
  const saved=slotSession.data, dead=saved.currentHP===0;
  const candidate=getRegion(saved.currentZoneId);
  const startRegion=candidate??mainTown;
  const startLayout=createLayout(startRegion);
  const savedPoint={x:saved.gridX,y:saved.gridY};
  const at=startRegion===candidate&&!startLayout.getCell(savedPoint.x,savedPoint.y).blocked?savedPoint:
    nearestQuestLanding(startRegion,startLayout,savedPoint,point=>zoneManager.permitsSanctuaryEntry(startLayout,point,saved.alignment))??startRegion.spawn;
  const targetLevel=startRegion.core?Math.max(startRegion.core.levels[0],Math.min(saved.level,startRegion.core.levels[1])):
    1;
  const gap=suppressedLevelGap(saved.level,{level:targetLevel});
  const huntEfficiency=suppressedDamage(gap)*Math.max(.05,1-gap*.10);
  const offline=loot.settleAbsence(startRegion.id,{safe:dead||startLayout.isSafeArea(at.x,at.y),level:saved.level,huntEfficiency,
    experience:Math.round(heroExpReward({level:targetLevel,mapNumber:startRegion.number,rank:'normal'},saved.level,loot.collection.levelCap)*(1+(loot.guildEffects.xp??0))),coin:3+Math.floor(targetLevel/4),material:.08});
  slotSession.bind(()=>{
    if(!region)return {};
    const port=carriage.current?.lastPort,origin=towerRun?.origin??riftRun?.origin;
    const savedZone=origin?.region.id??port?.region??(region.transit&&!region.transit.layover?mainTown.id:region.id);
    const pos=origin?.point??port?.at??(savedZone!==region.id?mainTown.spawn:player);
    return {currentZoneId:savedZone,gridX:pos.x,gridY:pos.y,currentHP:origin?.hp??combat?.skills.normalHealth()??townVitals?.hp,
      currentMP:origin?.mp??combat?.skills.mp??townVitals?.mp,respawnPoint,outlawRespawnPoint,deathReport,soulWeaknessUntil};
  });
  setupRegion(startRegion,at,startLayout,false,false,{hp:saved.currentHP,mp:saved.currentMP});
  if(dead)showDeathDialog();
  if(offline.kills)setStatus('離線結算 · '+offline.minutes+' 分鐘 · '+offline.xp+' XP · '+offline.gold+' 潮紋幣 · '+offline.material+' 強化粉末');
  mountSaveSettings(saveManager,slotSession);
  smartGuide=mountSmartGuide({storage:localSave,complete:slotSession.data.tutorialStep>=5,
    objective:guideObjective,navigate:guideExperience,arrival:finishArrivalGuide});
  if(smartGuide){
    smartGuide.refresh();
    new MutationObserver(()=>smartGuide.spotlight()).observe(byId('skill-book-list'),{childList:true});
  }else{
    fieldGuide=mountFirstSteps(slotSession,{currentRegion:()=>region?.id,openBag:()=>byId('loot-open').click(),
      travel:()=>chooseCoreRoute(getRegion('core-bamboo'),null,null,true),
      findEnemy(){
        if(region?.id!=='core-bamboo'){chooseCoreRoute(getRegion('core-bamboo'),null,null,true);return;}
        const target=combat?.huntTarget(player,gameClock.now(),mob=>mob.tier===MonsterTier.NORMAL,player,Infinity);
        if(target)moveTo({...target,waypoint:true});
      },onComplete(){setStatus('初次遠征完成。往前探索青苔淺灘，收集材料和裝備。');gameAudio.play('quest',180);},
    });
  }
  visibleInterval(persistAdventure,autosaveMs);
  visibleInterval(refreshResearch,1000);
  window.addEventListener('storage',refreshResearch);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshResearch();});
  addEventListener('pagehide',persistAdventure);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)persistAdventure();});
}else{
  const startRegion=getRegion(mode.startRegion)??mainTown;
  const startLayout=createLayout(startRegion);
  const trialNpc=warehouseTrial||teleportTrial?'warehouse':shopTrial?'merchant':null;
  // The skill trial starts beside the central field encounter.
  const trialEntry=heroTrial&&startRegion.id==='zone-01-field-5'?{x:259,y:257}:
    startLayout.npcs.find(npc=>npc.id===trialNpc)?.approach;
  const startBossMode=mode.startNearBoss;
  setupRegion(startRegion,trialEntry,startLayout,startBossMode==='true'?true:startBossMode);
  if(heroTrial)heroRoster.open();
}
