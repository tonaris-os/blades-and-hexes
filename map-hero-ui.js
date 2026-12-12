import { heroDirections, heroMotionFrame, paintHero } from './map-hero-art.js';
import { passivesFor, skillsFor } from './map-hero-skills.js';
import { samuraiBladeBeats } from './map-hero-roles.js';
import { HeroGait, gaitDirection, gaitDirections } from './map-class-gait.js';
import { heroStatInfo } from './map-hero-progression.js';
import { showStartingStats } from './map-hero-stat-ui.js';
import { baseWalkTiles,classMoveFactors } from './map-hero-movement.js';

const distances = ['近距離', '中距離', '中遠距離', '遠距離'];

export function mountHeroRoster({ roles, current, choose, beforeOpen, profileFor, nameFor, openFromHud=true }) {
  const dialog = document.getElementById('hero-roster');
  const list = document.getElementById('hero-roster-list');
  const detail = document.getElementById('hero-roster-detail');
  const stats = document.getElementById('hero-roster-stats');
  const preview = document.getElementById('hero-roster-preview');
  const canvas = preview.getContext('2d');
  const enter = document.getElementById('hero-roster-enter');
  const name = document.getElementById('hero-name');
  const angle = document.getElementById('hero-facing');
  const angleText = document.getElementById('hero-facing-text');
  const previewMotion = document.getElementById('hero-preview-motion');
  const skillList=document.getElementById('hero-skill-list');
  angle.max = String(heroDirections - 1);
  const previewGait=new HeroGait();
  let previousFrame=0;
  function markDirection(){
    angleText.textContent=['idle','walk'].includes(previewMotion.value)?gaitDirections[gaitDirection(Number(angle.value))]:Number(angle.value)+1+' / '+heroDirections;
  }
  angle.addEventListener('input',markDirection);
  markDirection();
  const buttons = new Map();
  let candidate = current(), frame = 0, began = 0;
  previewMotion.addEventListener('change',()=>{began=performance.now();markDirection();});
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function showRole(role) {
    candidate = role;
    previewGait.reset();
    previousFrame=0;
    name.value=nameFor(role);
    name.placeholder=role.name;
    for (const [id, button] of buttons) button.setAttribute('aria-pressed', String(id === candidate.id));
    const profile=profileFor(role);
    const statName=key=>heroStatInfo[key][0].split(' ')[0];
    detail.textContent='Lv.'+profile.level+'　'+role.reach+'　'+role.range+' 格　'+profile.identity+
      '　主修 '+statName(profile.primary)+'／副修 '+profile.secondary.map(statName).join('、');
    showStartingStats(stats,profile);
    skillList.replaceChildren(...[...skillsFor(role),...passivesFor(role)].map(skill=>{
      const li=document.createElement('li');
      const title=document.createElement('strong');
      title.textContent=skill.name+' ';
      li.append(title,document.createTextNode(skill.description));
      return li;
    }));

  }

  for (const distance of distances) {
    const group = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = distance;
    const cards = document.createElement('div');
    cards.className = 'hero-cards';
    for (const role of roles.filter(role => role.distance === distance)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.role = role.id;
      button.textContent = role.name;
      button.addEventListener('click', () => showRole(role));
      cards.append(button);
      buttons.set(role.id, button);
    }
    group.append(title, cards);
    list.append(group);
  }

  function animate(now) {
    canvas.clearRect(0, 0, preview.width, preview.height);
    const facing=Number(angle.value),action=previewMotion.value;
    const duration=action==='attack'?710:action==='skill'?990:1900;
    const phase=reducedMotion.matches?duration*.48:(now-began)%duration;
    const cel=heroMotionFrame(action,phase,duration);
    const elapsed=previousFrame?Math.max(0,Math.min(80,now-previousFrame)):0;
    previousFrame=now;
    const distance=action==='walk'?elapsed/1000*baseWalkTiles*classMoveFactors[candidate.id]:0;
    const gait=previewGait.advance(candidate,now,{heading:facing,moving:action==='walk',distance,reduced:reducedMotion.matches});
    const scale=candidate.id==='greatsword'?1.24:candidate.id==='berserker'?1.64:1.94;
    paintHero(canvas,candidate,preview.width/2,preview.height-27,{facing,scale,action,frame:cel,
      gait:action==='walk'||action==='idle'?gait:null,time:now,reduced:reducedMotion.matches,
      bladeBeat:candidate.id==='samurai'?samuraiBladeBeats[Math.floor(Math.max(0,now-began)/duration)%samuraiBladeBeats.length]:undefined});
    if (dialog.open) frame = requestAnimationFrame(animate);
  }

  function open() {
    beforeOpen();
    showRole(current());
    if (!dialog.open) {
      dialog.showModal();
      frame = requestAnimationFrame(animate);
    }
  }

  dialog.addEventListener('close', () => cancelAnimationFrame(frame));
  enter.addEventListener('click', () => {
    choose(candidate,name.value);
    dialog.close();
  });
  name.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing)enter.click();});
  if(openFromHud)document.getElementById('hero-open').addEventListener('click',open);
  return { open };
}

