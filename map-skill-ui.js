import { skillSlotCount,tacticalSkillIndex,supportSkillStart,supportSlotCount } from './map-skill-loadout.js';
import { deckGesture } from './map-portrait-hud.js';

const shapes = {
  sword:'M5 25L24 5L26 7L7 27M4 19L13 28',
  dash:'M3 12L24 12L20 7M24 12L20 17M3 18L15 18M3 23L12 23',
  spin:'M9 8C22 0 31 15 23 23C17 30 6 25 7 17L10 13M7 17L3 13M7 17L11 18',
  quake:'M4 23L11 21L16 14L20 20L27 22M14 5L17 12L20 7',
  rush:'M3 24L15 12L6 12L24 5L22 21L17 15L10 27',
  shadow:'M5 24C5 12 10 6 16 5C25 6 27 16 23 25L16 21ZM11 13L13 16M21 13L19 16',
  arc:'M4 25C20 29 30 11 19 5C24 13 14 22 4 25',
  shield:'M6 8L16 4L26 8L25 18L16 28L7 18ZM16 10L16 22M11 14L21 14',
  chain:'M11 11L16 6C21 2 28 8 24 13L19 18M13 14L8 19C3 24 10 30 15 25L20 20M11 21L21 11',
  voice:'M4 24L11 20L11 10L5 7M15 9C22 11 22 19 15 21M21 6C29 10 30 20 21 25',
  bolt:'M16 3L6 18L14 18L11 29L26 12L17 12L21 3',
  spirit:'M7 25L8 12L12 6L20 6L24 12L25 25L20 22L16 26L12 22ZM12 14L13 14M19 14L20 14',
  wave:'M4 25L10 17M12 25L17 17M19 25L25 17M6 13L12 6M15 13L21 6',
  paper:'M8 4L23 4L23 24L17 28L8 28ZM12 11L19 11M15 8L15 21M12 21L20 21',
  curse:'M16 3L26 12L23 23L9 23L6 12ZM11 14L14 16M21 14L18 16M14 20L18 20M12 23L12 27M20 23L20 27',
  flask:'M12 4L20 4M14 5L14 12L6 24Q16 32 26 24L18 12L18 5M10 21L22 21',
  snow:'M16 4L16 28M5 10L27 22M5 22L27 10M13 7L16 10L19 7M13 25L16 22L19 25',
  fire:'M15 4L12 15L19 12L24 19Q28 29 16 29Q4 27 8 20ZM16 19Q22 26 16 27Q11 27 16 19',
  cross:'M13 4L19 4L19 12L27 12L27 18L19 18L19 27L13 27L13 18L5 18L5 12L13 12Z',
  sun:'M16 3L16 8M16 24L16 29M3 16L8 16M24 16L29 16M7 7L10 10M22 22L25 25M7 25L10 22M22 10L25 7M16 10C24 10 24 22 16 22C8 22 8 10 16 10Z',
  stone:'M4 26L8 16L13 21L19 5L25 16L28 26Z',
  arrow:'M6 26L26 6M26 6L17 8M26 6L24 15M7 20L7 26L13 26',
  net:'M16 3L29 16L16 29L3 16ZM9 9L23 23M9 23L23 9M16 3L16 29M3 16L29 16',
  hammer:'M5 5L20 5L24 14L9 14ZM15 14L18 28',
  star:'M16 4L20 12L28 16L20 20L16 28L12 20L4 16L12 12Z',
  mist:'M4 10L25 10M6 16L29 16M4 22L23 22',
};
const accents={
  crack:'M3 26L11 24L13 29L18 24L21 27L29 25M14 23L15 18',
  trails:'M2 10H9M2 16H7M2 22H5M24 7L29 10L26 13',
  orbit:'M5 12C-3 23 18 29 28 16L25 13M28 16L30 11',
  falling:'M10 3L14 11M18 2L18 9M24 3L22 10M4 29L14 24L27 29',
  cleft:'M3 26L8 18L11 24L16 15L20 23L24 19L29 26',
  surf:'M2 22Q8 14 15 23T30 20M3 27Q11 21 18 26L29 24',
  rampart:'M3 26V10H6V14H9V10H12V26H20V14H23V10H27V26',
  split:'M4 12L8 8L12 12L9 18L15 18L12 23M21 8L26 11L26 24',
  sparks:'M5 5V11M2 8H8M24 20V27M21 23H27M27 5L29 3',
  heart:'M16 26L5 16C0 7 11 4 16 11C21 4 32 7 27 16Z',
  weights:'M4 19H8V27H4ZM25 5H29V13H25ZM3 23H13M20 9H30',
  brace:'M8 24L4 17L10 12M22 10L27 15L23 22M6 15L4 17L6 18',
  filings:'M5 10L8 6M5 17L10 15M21 23L24 19M24 27L28 24',
  breath:'M3 22Q9 14 15 22T30 20M4 27Q11 23 18 26',
  dragon:'M3 18L5 9L11 11L13 5L23 9L28 15L22 18L19 15L24 23L16 27L9 24',
  lion:'M3 19L5 8L10 9L12 4L20 4L22 9L27 8L29 19L23 27L9 27ZM9 15L12 17M23 15L20 17M12 22L16 25L20 22',
  demon:'M5 16L3 5L11 10L16 6L21 10L29 5L27 18L22 26L10 26Z',
  twins:'M3 23Q16 16 23 5M8 28Q23 21 29 11',
  wings:'M3 7Q8 13 16 17Q24 13 29 7Q25 18 16 24Q7 18 3 7',
  fang:'M7 7L12 21L17 15L20 23L27 8Q15 15 7 7',
  cinders:'M5 23L3 18L7 15M22 20L28 15L24 11M9 5L12 2M25 26L29 24',
  moon:'M23 4A13 13 0 1 0 28 22A11 11 0 0 1 23 4Z',
  feather:'M5 27L26 5Q7 5 6 22L13 20L11 25M15 15L22 13',
  sheath:'M4 26L25 6M7 29L28 9M9 18L14 23',
  hand:'M6 23L7 16L10 13L14 17V7Q16 3 18 7V14L25 15V22L21 29H12Z',
  band:'M4 9Q8 2 15 8T29 6M3 23Q12 17 17 23T29 22',
  ripples:'M5 23Q16 17 27 23M8 27Q16 23 24 27M12 5L16 2L20 5',
  mirror:'M4 9L13 3H20L28 9V22L20 29H13L4 22ZM8 21L23 7M10 25L25 10',
  dome:'M2 24Q3 7 16 4Q29 7 30 24ZM5 27H27',
  flail:'M3 9L11 15L19 10L26 18L24 25L18 25L17 19M6 7L9 7',
  voice:'M3 9L13 6L13 23L3 20ZM18 10Q26 15 18 21M22 5Q33 15 22 26',
  thrust:'M2 8L9 14M3 16L10 20M24 24L28 16L30 25',
  oath:'M3 6L8 15L16 23L24 15L29 6M7 27H25',
  halos:'M3 16A13 8 0 1 1 28.99 16A13 8 0 0 1 3 16M16 2V7M16 25V30',
  horn:'M4 13Q12 14 24 4L29 15Q16 15 10 22L7 28H3L7 18Z',
  aid:'M3 23Q8 15 13 21L20 17Q26 18 28 20L19 28H8Z',
  knot:'M5 12L11 8L16 12L21 8L27 12L27 20L21 24L16 20L11 24L5 20Z',
  deflect:'M3 25L13 15L4 8M10 8L4 8V14M20 24L28 15L22 8',
  winged:'M4 13L11 15L16 21L21 15L28 13M2 8L8 8M24 8L30 8',
  anchor:'M16 5V27M10 12H22M4 18L7 25L16 28L25 25L28 18',
  storm:'M3 9Q7 3 11 7Q17 0 22 7Q29 5 30 11H2M5 16L3 23M25 17L22 25',
  grave:'M6 26V16Q8 10 12 10Q16 10 18 16V26M18 25V14Q23 8 27 15V25M3 27H30',
  rays:'M16 2V7M16 25V30M2 16H7M25 16H30M6 6L10 10M22 22L26 26M26 6L22 10M10 22L6 26',
  seals:'M3 8L9 6L11 17L5 19ZM22 13L29 15L26 27L19 25Z',
  lock:'M10 14V9A6 6 0 0 1 22 9V14M7 14H25V27H7ZM16 18V23',
  wood:'M3 26Q8 17 7 10M25 27Q20 18 24 8M11 26L18 22',
  crowd:'M3 26V19L7 16L11 19V27M21 27V19L25 16L29 19V26M5 13V9M26 13V9',
  trigram:'M11 3H21L29 11V21L21 29H11L3 21V11ZM12 8H20M12 24H20M5 16H9M23 16H27',
  paper:'M4 6H12V21L9 24H4ZM21 9H28V27H21M6 9H10M23 13H26',
  drop:'M16 3L12 9Q5 18 9 23Q16 31 23 23Q27 18 20 9Z',
  brush:'M4 28L20 10L23 13L8 28ZM19 10L26 4L29 3L28 7L23 13',
  threads:'M4 4H28M6 7L10 26M16 7V29M26 7L22 26',
  steps:'M7 6L10 8L8 17L4 19L4 12ZM22 13L26 15L24 25L20 28L19 23Z',
  coil:'M26 7Q17 2 10 8Q0 16 11 24Q21 31 27 21Q30 14 19 11Q9 10 11 18Q16 23 20 18',
  eye:'M2 16Q16 1 30 16Q16 31 2 16ZM16 11A5 5 0 1 1 15.99 11Z',
  fog:'M3 10Q9 5 16 10T29 8M4 18Q11 13 18 18T30 17M1 25H20',
  thorns:'M4 27L9 21L4 16L12 18M27 28L22 20L28 16L21 16',
  altar:'M4 23H28V28H4ZM8 18L12 8L16 14L20 5L24 18Z',
  jaw:'M5 16L8 9L15 5L22 8L27 15L24 24L19 25L18 29H11V22L7 21Z',
  swarm:'M4 7L7 4L10 7L7 11ZM23 10L27 7L29 11L26 14ZM8 22L13 18L16 23L13 28ZM22 25L26 20L29 25',
  veil:'M4 23Q2 11 11 5L17 3L24 8L28 23L21 29L15 25L8 28Z',
  siphon:'M3 22Q7 11 15 15T29 9M29 9V16M29 9L22 10',
  bowl:'M3 17Q16 12 29 17Q27 27 16 28Q5 27 3 17ZM6 21H26',
  droplets:'M7 5L4 10Q4 14 7 14Q11 14 11 10ZM26 18L23 23Q23 27 26 27Q30 27 30 23',
  spikes:'M3 26L7 10L12 22L18 4L23 22L27 14L30 26',
  facets:'M4 8L11 4L17 9L23 4L28 9L25 22L16 29L8 23ZM9 12L16 23L24 12',
  burst:'M2 14L10 13L6 5L14 9L19 2L20 10L29 7L24 15L30 20L21 21L23 29L15 24L8 29L9 21L2 20Z',
  fuse:'M5 26Q8 16 16 14Q26 10 24 5M23 5L25 2M27 6L30 5M24 8L26 11',
  ladder:'M5 28L26 7M9 27L13 28M12 21L18 23M16 16L22 17M22 10L27 11',
  reaction:'M3 15L8 6L17 5L22 13L18 23L9 24ZM20 22L27 18L31 23L27 28Z',
  steam:'M5 19C-1 10 11 10 7 3M13 18C8 10 21 10 15 3M23 22C18 15 29 13 25 6',
  mortar:'M3 20H29L23 28H8ZM15 20L23 7L27 10L20 20',
  measures:'M4 27L26 5L29 9L8 30M9 22L13 26M15 16L19 20M21 10L25 14',
  flurry:'M4 4L10 11M14 2L19 9M21 11L27 18M2 17L7 24M13 21L20 29',
  meteors:'M3 4L10 12M10 3L19 14M19 2L28 12M5 23L11 20L24 26',
  conduct:'M3 13L10 5L15 14L23 11L28 20L22 27',
  orbitIce:'M4 23C0 18 9 11 16 11S33 16 28 23S3 30 4 23ZM4 18L6 11M26 23L29 16',
  shard:'M6 25L12 12L26 4L19 21L6 25ZM8 18L4 10M20 25L25 21',
  spear:'M6 26L23 8M20 8L29 2L26 12M3 22L10 29',
  vortex:'M3 18Q7 4 19 5Q31 8 27 19Q22 30 12 23Q7 19 13 14Q18 10 21 16',
  halves:'M3 17Q7 7 12 4L9 15L12 20L7 28ZM22 4L27 9L21 13L27 19L23 27',
  prism:'M16 2L28 8L30 19L20 29H10L2 19L4 8Z',
  compass:'M16 2L21 12L30 16L20 21L16 30L11 21L2 16L12 12Z',
  tome:'M4 6Q10 5 16 10Q22 5 28 6V24Q22 23 16 28Q10 23 4 24ZM16 10V28',
  well:'M4 17H28L26 25L16 29L6 25ZM8 15Q15 5 24 15',
  weave:'M4 6L26 28M11 3L30 22M3 13L19 29M28 5L5 28M21 3L2 23',
  dawn:'M2 24H30M7 21A9 9 0 0 1 25 21M16 4V9M4 11L8 15M28 11L24 15',
  spearHalo:'M8 26L22 7M22 7L27 3L26 12M4 13C10 5 23 16 24 22',
  scales:'M16 4V28M6 10H26M8 10L4 20H12ZM24 10L20 20H28Z',
  chant:'M3 21Q16 11 29 21M3 26Q16 16 29 26M9 12L12 5M23 12L20 5',
  banner:'M8 28V4L25 6L21 12L25 17L8 15',
  chalice:'M7 5H25V11Q25 20 16 20Q7 20 7 11ZM16 20V27M10 28H22',
  bell:'M4 23L7 19V13Q8 5 16 5Q24 5 25 13V19L28 23ZM13 26Q16 30 19 26',
  mercy:'M3 20Q7 11 15 17L16 20Q23 11 29 19M3 24Q8 25 10 28H23L30 24M13 12Q11 5 16 6Q24 3 23 10L17 15',
  hands:'M3 10L8 19L14 25M29 10L24 19L18 25M12 8L16 3L20 8',
  pulse:'M2 16H9L12 9L17 24L21 16H30',
  plate:'M4 8H28L25 18L18 26L8 24Z',
  lattice:'M4 6H28V26H4ZM4 6L28 26M28 6L4 26M4 16H28M16 6V26',
  downpour:'M6 4L10 13L14 10M16 5L20 14L24 11M20 16L25 25L29 22M5 16L10 25L14 22',
  charge:'M5 22L14 13L20 20L11 29ZM18 8L21 4M22 11L28 9M26 15L31 16',
  volleys:'M3 11L24 4L21 10M5 20L29 11L26 17M8 28L27 22L25 27',
  reticle:'M16 4V10M16 22V28M4 16H10M22 16H28M16 8A8 8 0 1 1 15.99 8Z',
  bow:'M5 6Q25 5 26 27L5 6M4 27L26 6',
  reeds:'M5 28L9 14M11 29L13 10M20 29L22 16M25 29L28 11',
  double:'M3 7H12V13H3ZM20 6H29V12H20ZM8 13L12 27M25 12L20 27',
  fallbolts:'M4 4H12L8 13H13L5 24L7 15H2ZM21 5H29L25 14H30L21 25L23 16H18Z',
  helix:'M3 8Q12 3 25 10Q33 17 24 23Q15 31 5 24L3 19M3 19L10 22',
  shoulder:'M4 27L8 16L14 12L21 17L26 26M7 13L13 5L20 8',
  stamp:'M4 26L12 23L15 27L18 22L28 26M9 9V3H20V18L9 21Z',
  blood:'M6 6L13 13M26 6L19 13M6 26L13 19M26 26L19 19M2 16H6M26 16H30',
  rails:'M5 25L20 5M10 28L25 8M17 27L29 13',
  veins:'M6 24L12 18L10 12L16 4M12 18L18 22L21 18L27 23M16 4L21 8L27 5',
  anvil:'M3 7H28L24 14H19V22L25 26H8L13 22V14H9Z',
  ghostTrail:'M3 8Q10 5 15 12L11 19L17 25M19 6Q30 7 28 19L24 25',
  shuriken:'M16 2L20 12L30 16L20 20L16 30L12 20L2 16L12 12ZM16 12L20 16L16 20L12 16Z',
  mask:'M4 11L10 6H22L28 11V19L23 27H9L4 19ZM8 14L13 17M24 14L19 17',
  twinMoons:'M2 13Q13 12 15 4Q21 15 10 19ZM15 26Q24 24 26 15Q32 24 22 29Z',
  needles:'M4 25L17 4M12 26L25 6M21 28L29 14M3 12L8 4',
  blink:'M4 15L9 10L14 15L9 20ZM18 8L22 4L26 8L22 12ZM24 20L28 24L24 28L20 24Z',
  cut:'M3 28L28 4M16 14L18 6M20 12L26 13',
  wind:'M3 11H20Q28 11 26 5M3 17H26Q32 18 27 25M6 24H16',
  veilMoon:'M22 3Q10 6 11 16Q13 24 26 23Q21 29 14 28Q4 26 4 15Q4 6 14 3',
  eyeSlash:'M4 16Q16 6 28 16Q16 26 4 16ZM4 28L28 4',
  knots:'M3 22L9 16L15 23L22 14L29 18M3 27L9 23L15 27',
  sight:'M3 16H29M16 3V29M5 5L10 10M22 22L27 27',
};

const themes={
  greatsword:'crack trails orbit falling cleft surf rampart split sparks heart weights brace filings breath',
  samurai:'dragon lion demon twins wings fang cinders moon feather sheath hand band ripples mirror',
  knight:'orbit dome flail voice thrust rails oath halos horn aid knot deflect winged anchor',
  taoist:'storm grave rays seals lock wood crowd trigram paper drop brush threads steps coil',
  hexer:'eye fog thorns altar jaw swarm veil siphon bowl droplets reaction knots mortar steam',
  alchemist:'droplets spikes facets burst fuse ladder steam surf reaction aid measures split rampart reticle',
  mage:'flurry meteors conduct orbitIce shard spear vortex halves prism compass tome well veins weave',
  priest:'dawn pulse spearHalo scales bell winged chant hands dome banner chalice tome winged mercy',
  archer:'spear reticle volleys lattice needles plate downpour steps reticle trails compass reeds bow knot',
  berserker:'double fallbolts burst helix shoulder stamp steam blood veins vortex weights anvil conduct deflect',
  ninja:'ghostTrail shuriken mask twinMoons blink needles veil eyeSlash wind veilMoon sheath trails fog cut',
};

export function paintIcon(canvas,skill){
  const c=canvas.getContext('2d');
  c.clearRect(0,0,32,32);
  c.save();
  const radial=c.createRadialGradient(15,16,1,15,16,19);
  radial.addColorStop(0,skill.color+'66');radial.addColorStop(1,'#111721');
  c.fillStyle=radial;c.fillRect(0,0,32,32);
  c.lineCap='round';c.lineJoin='round';
  const [,role,kind,order]=skill.id?.match(/^(.+)-(cast|passive)-(\d+)$/)??[];
  const theme=themes[role]?.split(' ')[(kind==='passive'?10:0)+Number(order)-1];
  const symbol=new Path2D(shapes[skill.icon]??shapes.star);
  const ornament=accents[theme]?new Path2D(accents[theme]):null;
  if(ornament){
    c.lineWidth=1.85;c.strokeStyle=skill.color+'bd';
    c.stroke(ornament);
    c.translate(5.6,4.2);c.scale(.69,.69);
  }
  c.lineWidth=5;c.strokeStyle='#101416';c.stroke(symbol);
  c.lineWidth=2.9;c.strokeStyle=skill.color;c.stroke(symbol);
  c.lineWidth=.9;c.strokeStyle='#fff7db';c.stroke(symbol);
  c.restore();
}
export function mountSkillBar(cast,toggleAuto,aim,deck={},configure=()=>{}) {
  const bar=document.getElementById('hero-skill-bar');
  const tacticalSlot=document.getElementById('manual-tactical-slot');
  const supportGrid=document.getElementById('combat-support-grid');
  const supplyButton=document.getElementById('combat-open-supplies');
  const gestureCleanup=[];
  const slots=Array.from({length:skillSlotCount},(_,slot)=>slot);
  if(tacticalSlot)slots.push(tacticalSkillIndex);
  if(supportGrid)for(let slot=0;slot<supportSlotCount;slot++)slots.push(supportSkillStart+slot);
  const buttons=slots.map(slot=>{
    const manual=slot>=tacticalSkillIndex;
    const support=slot>=supportSkillStart;
    const cell=document.createElement('div');cell.className='skill-cell';
    const button=document.createElement('button');button.type='button';
    if(support)button.dataset.supportSkillSlot=String(slot-supportSkillStart+1);
    else if(manual)button.dataset.tacticalSkill='';
    else button.dataset.skillSlot=String(slot+1);
    const icon=document.createElement('canvas');icon.width=icon.height=32;icon.setAttribute('aria-hidden','true');
    const progress=document.createElement('span');progress.className='skill-cooldown';progress.setAttribute('aria-hidden','true');
    const time=document.createElement('span');time.className='skill-time';time.setAttribute('aria-hidden','true');
    const mp=document.createElement('span');mp.className='skill-mp';mp.setAttribute('aria-hidden','true');
    button.append(icon,progress,time,mp);cell.append(button);
    let lock;
    if(!manual){
      lock=document.createElement('button');lock.className='skill-auto-lock';lock.type='button';lock.dataset.autoSlot=String(slot+1);
      lock.addEventListener('click',()=>toggleAuto(slot));cell.append(lock);
    }
    if(support)supportGrid.insertBefore(cell,supplyButton);
    else (manual?tacticalSlot:bar).append(cell);
    let gesture=null,suppressClick=false;
    function tryAim(){
      if(!gesture||!gesture.held||!gesture.moved||gesture.attempted)return;
      gesture.attempted=true;
      gesture.aiming=aim.start(slot,gesture.x,gesture.y);
    }
    function clearGesture(){
      if(!gesture)return;
      clearTimeout(gesture.timer);clearTimeout(gesture.toggleTimer);
      gesture=null;
    }
    gestureCleanup.push(()=>{
      if(gesture?.aiming)aim.cancel(slot);
      clearGesture();
    });
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0||gesture||button.disabled)return;
      suppressClick=false;
      if(manual&&!support&&!button.dataset.skillId)return;
      const next={id:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY};
      gesture=next;
      button.setPointerCapture(event.pointerId);
      next.timer=setTimeout(()=>{if(gesture===next){next.held=true;tryAim();}},200);
      if(!manual)next.toggleTimer=setTimeout(()=>{
        if(gesture!==next||next.moved)return;
        suppressClick=true;next.toggled=true;toggleAuto(slot);
      },550);
    });
    button.addEventListener('pointermove',event=>{
      const drag=gesture;
      if(drag?.id!==event.pointerId||drag.toggled||drag.navigation)return;
      drag.x=event.clientX;drag.y=event.clientY;
      const dx=drag.x-drag.startX,dy=drag.y-drag.startY;
      if(slot!==tacticalSkillIndex&&deck.matches&&!drag.held){
        const navigation=deckGesture(dx,dy);
        if(navigation==='page'||navigation==='auto'&&!manual){
          suppressClick=true;drag.navigation=navigation;drag.dx=dx;
          clearTimeout(drag.timer);clearTimeout(drag.toggleTimer);
          return;
        }
      }
      if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>=8){drag.moved=true;suppressClick=true;}
      if(drag.aiming)aim.move(slot,drag.x,drag.y);
      else tryAim();
    });
    function activate(){
      if(manual&&!button.dataset.skillId)configure(slot);
      else cast(slot);
    }
    button.addEventListener('pointerup',event=>{
      if(gesture?.id!==event.pointerId)return;
      // Touch engines can report the capture target rather than the final contact on release.
      if(gesture.navigation==='page')deck.swipe(gesture.dx);
      else if(gesture.navigation==='auto')toggleAuto(slot);
      else if(gesture.aiming)aim.end(slot,gesture.x,gesture.y);
      else if(support&&event.pointerType==='touch'&&!gesture.moved){
        suppressClick=true;
        clearGesture();
        activate();
        return;
      }
      clearGesture();
    });
    function cancel(event){
      if(gesture?.id!==event.pointerId)return;
      if(gesture.aiming)aim.cancel(slot);
      suppressClick=true;clearGesture();
    }
    for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,cancel);
    button.addEventListener('contextmenu',event=>event.preventDefault());
    button.addEventListener('keydown',event=>{
      if(!manual&&event.shiftKey&&event.key==='Enter'){
        event.preventDefault();
        if(!event.repeat)toggleAuto(slot);
      }
    });
    button.addEventListener('click',event=>{
      if(!suppressClick||event.detail===0)activate();
      suppressClick=false;
    });
    return {slot,button,lock,icon,time,mp,manual,support};
  });
  const cancelGestures=()=>gestureCleanup.forEach(cancel=>cancel());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelGestures();});
  addEventListener('pagehide',cancelGestures);
  return (loadout,readiness)=>{
    for(const {slot,button,lock,icon,time,mp,manual,support} of buttons){
      if(support&&!deck.showingSupport)continue;
      const skill=loadout[slot],state=readiness[slot];
      const supportLabel='第 2 頁第 '+(slot-supportSkillStart+1)+' 格';
      button.disabled=!skill&&!manual;
      if(lock){lock.disabled=!skill;lock.tabIndex=deck.matches?-1:0;}
      if(!skill){
        if(button.dataset.skillId)icon.getContext('2d').clearRect(0,0,32,32);
        delete button.dataset.skillId;
        button.removeAttribute('data-interrupt-ready');
        button.dataset.ready='false';button.dataset.lowMp='false';
        button.style.removeProperty('--cooldown');
        button.setAttribute('aria-label',support?'配置輔助技能 · '+supportLabel:manual?'配置手動戰術格':'第 '+(slot+1)+' 格空白');
        button.removeAttribute('aria-pressed');button.removeAttribute('aria-description');
        if(lock){lock.setAttribute('aria-pressed','false');lock.setAttribute('aria-label','空白快捷格');lock.title='';}
        button.title=support?'開啟技能冊配置輔助技能':manual?'開啟技能冊配置手動戰術格':'尚未配置學會的技能';
        time.textContent='';mp.textContent='';
        continue;
      }
      if(button.dataset.skillId!==skill.id){
        button.dataset.skillId=skill.id;
        paintIcon(icon,skill);button.setAttribute('aria-label',support?'輔助技 '+skill.name:manual?'手動戰術技 '+skill.name:skill.name);
        lock?.setAttribute('aria-label',skill.name+' 自動施放');
      }
      button.dataset.ready=String(!state.disabled);
      button.toggleAttribute('data-interrupt-ready',Boolean(state.interrupt));
      button.dataset.lowMp=String(state.lowMp);
      if(lock){
        button.setAttribute('aria-pressed',String(state.auto));
        lock.setAttribute('aria-pressed',String(state.auto));
        lock.title=state.auto?'停用自動施放':'允許自動施放';
      }
      button.style.setProperty('--cooldown',state.fraction*360+'deg');
      time.textContent=state.seconds||'';
      mp.textContent=state.mp??skill.mp;
      button.title=skill.name+' · Lv.'+state.rank+' · '+mp.textContent+' MP';
      button.setAttribute('aria-description',(state.seconds?'冷卻 '+state.seconds+' 秒。':'')+
        (['pool','line','cone'].includes(skill.kind)?'按住並拖曳瞄準。':'')+
        (manual?'僅可手動施放。':deck.matches?'長按可停用或恢復自動施放。':''));
    }
  };
}
