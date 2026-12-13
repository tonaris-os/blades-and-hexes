import { mythicLightStyle } from './map-equipment-appearance.js';

const chromeGlyphs = {
  map:'M4 7L12 4L20 7L28 4V24L20 28L12 25L4 28ZM12 4V25M20 7V28',
  gear:'M13 4H19L20 8L24 9L27 7L30 12L27 15V18L30 21L27 26L23 24L20 25L19 29H13L12 25L8 24L5 26L2 21L5 18V15L2 12L5 7L9 9L12 8ZM16 11A5 5 0 1 1 15.99 11Z',
  auction:'M6 25H26M11 28H21M16 6V25M7 10H25M7 10L3 20H11ZM25 10L21 20H29Z',
  bag:'M7 12Q7 7 12 7H20Q25 7 25 12L27 26Q27 29 24 29H8Q5 29 5 26ZM11 7V5Q11 3 13 3H19Q21 3 21 5V7M6 17H26M13 15H19V21H13Z',
  equipment:'M11 6L5 9L3 15L7 17L10 14V27H22V14L25 17L29 15L27 9L21 6L16 9ZM10 19H22M12 22H20M11 6L16 13L21 6',
  guild:'M5 6L16 3L27 6L25 17L16 29L7 17ZM16 8L19 14L25 15L20 19L21 25L16 22L11 25L12 19L7 15L13 14Z',
  tome:'M6 7L23 4L27 7V26L10 29L5 25V10ZM10 9V25M14 11L22 9M18 11V21M14 17L22 15M12 26L27 23',
  book:'M4 5Q11 4 16 8Q21 4 28 5V25Q21 24 16 28Q11 24 4 25ZM16 8V28M8 11Q11 11 13 13M8 16Q11 16 13 18M19 13Q21 11 24 11',
  stats:'M5 27V18H10V27ZM14 27V12H19V27ZM23 27V5H28V27Z',
  pin:'M16 29L8 18A9 9 0 1 1 24 18ZM16 9A4 4 0 1 1 15.99 9Z',
  boss:'M6 12L4 5L11 9L16 3L21 9L28 5L26 12L24 24L16 29L8 24ZM10 15L14 17M22 15L18 17M13 23H19',
  hand:'M8 15Q6 12 9 10L14 14V5Q16 2 18 5V12Q21 11 22 14Q26 13 26 17V21L22 28H13Z',
  roll:'M6 14A10 10 0 0 1 24 9L27 13M27 6V13H20M26 18A10 10 0 0 1 8 23L5 19M5 26V19H12',
  rest:'M15 5A3 3 0 1 1 14.99 5ZM9 22L12 16L15 13L21 17L25 17M15 14L16 21L23 23L26 27H8',
  target:'M16 4V11M16 21V28M4 16H11M21 16H28M16 7A9 9 0 1 1 15.99 7Z',
  potion:'M11 4H21V8H19V12L26 24Q27 28 22 28H10Q5 28 6 24L13 12V8H11ZM10 20Q16 23 22 20',
  sword:'M7 24L23 5L27 4L27 9L10 26M5 19L14 28M9 24L5 28',
  swords:'M6 23L24 5L29 3L27 9L10 27M4 19L13 28M7 24L3 28M25 24L19 18M16 15L5 5L3 3L4 10L12 18M28 20L20 28M24 24L29 29',
  skull:'M16 4Q5 4 5 14L8 21L11 22V27H21V22L24 21L27 14Q27 4 16 4ZM10 13L13 16M22 13L19 16M16 19V21',
  exit:'M5 5H18V11M18 21V27H5ZM11 16H28M22 10L28 16L22 22',
  menu:'M6 7H26M6 16H26M6 25H26',
  clock:'M16 4A12 12 0 1 1 15.99 4ZM16 9V16L21 19',
};

export function installHudGlyphs() {
  for(const canvas of document.querySelectorAll('[data-glyph]')){
    const ctx=canvas.getContext('2d');
    const glyph=new Path2D(chromeGlyphs[canvas.dataset.glyph]);
    const tone=canvas.dataset.ink??'#f0d8a7';
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.strokeStyle='#100e0b';ctx.lineWidth=4.15;ctx.stroke(glyph);
    ctx.strokeStyle=tone;ctx.lineWidth=2;ctx.stroke(glyph);
  }
}

export function mountPlayerHud(paintPortrait) {
  const get=id=>document.getElementById(id);
  const portrait=get('hero-hud-portrait'), badge=get('hero-hud-level');
  const guildBadge=get('hero-guild-badge');
  const polymorphBadge=get('hero-polymorph-status');
  const cpBadge=get('hero-hud-cp'), toast=get('combat-power-toast');
  const format=new Intl.NumberFormat('zh-TW');
  const compact=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
  const name=get('combat-role'), hp=get('combat-hp'), hpBar=get('combat-health');
  const mp=get('combat-mana'), mpBar=get('combat-mana-bar'), effects=get('hero-hud-effects');
  let key, roleId, power, toastTimer;
  return (role,profile,life=profile.maxHp,mana=profile.maxMp,condition='')=>{
    const rank=profile.guild?.rank;
    if(guildBadge&&guildBadge.dataset.guildRank!==rank){
      guildBadge.hidden=!rank;
      guildBadge.textContent=rank?'['+rank+']':'';
      guildBadge.dataset.guildRank=rank??'';
      guildBadge.title=rank?'冒險者公會 '+rank+' 級':'';
    }
    const shape=life>0?profile.polymorph?.route:undefined;
    const nextPower=profile.combatPower?.total;
    if(cpBadge&&Number.isFinite(nextPower)&&(power!==nextPower||roleId!==role.id)){
      cpBadge.hidden=false;
      cpBadge.textContent='CP '+(nextPower>=10000?compact.format(nextPower/10000)+'萬':format.format(nextPower));
      cpBadge.title='戰力 CP '+format.format(nextPower)+' · 查看構成';
      cpBadge.setAttribute('aria-label',cpBadge.title);
      if(toast&&roleId===role.id&&nextPower>power){
        const gain=document.createElement('strong');
        gain.textContent='▲ 戰力提升 +'+format.format(nextPower-power);
        toast.replaceChildren(gain,document.createTextNode('（當前 CP '+format.format(nextPower)+'）'));
        toast.hidden=false;
        toast.hidePopover?.();
        toast.showPopover?.();
        clearTimeout(toastTimer);
        toastTimer=setTimeout(()=>{toast.hidePopover?.();toast.hidden=true;},2300);
      }
      power=nextPower;
    }
    const nextKey=[role.id,profile.level,life,profile.maxHp,mana,profile.maxMp,condition,shape].join('|');
    if(key===nextKey)return;
    key=nextKey;
    if(roleId!==role.id){
      roleId=role.id;
      paintPortrait(portrait,role);
      portrait.parentElement.style.setProperty('--role-tone',role.color);
    }
    badge.textContent=profile.level;
    name.textContent=role.name;
    hp.textContent='Lv.'+profile.level+'　生命 '+life+' / '+profile.maxHp;
    hpBar.max=profile.maxHp;hpBar.value=life;
    hpBar.nextElementSibling.textContent=life+' / '+profile.maxHp;
    mp.textContent='法力 '+mana+' / '+profile.maxMp+(condition?'　'+condition:'');
    mpBar.max=profile.maxMp;mpBar.value=mana;
    mpBar.nextElementSibling.textContent=mana+' / '+profile.maxMp;
    effects.hidden=!condition;
    effects.textContent=condition;
    if(polymorphBadge){
      polymorphBadge.hidden=!shape;
      polymorphBadge.title=shape?'神話變身中 · '+mythicLightStyle(role,shape)?.name+' · '+(shape==='pvp'?'霸主暗焰':'獵神聖輝'):'神話變身中';
    }
  };
}

export function mountRageHud({preferences,activate,changed}) {
  const byId=id=>document.getElementById(id);
  const host=byId('hero-rage-hud'),meter=byId('hero-rage-meter'),status=byId('hero-rage-status');
  const setting=byId('auto-rage-setting'),automatic=byId('rage-auto-toggle'),burst=byId('rage-pulse');
  function toggle(value){
    preferences.setAutoRage(value);
    setting.checked=value;
    automatic.setAttribute('aria-pressed',String(value));
    changed();
  }
  setting.checked=preferences.autoRage;
  automatic.setAttribute('aria-pressed',String(preferences.autoRage));
  setting.addEventListener('change',()=>toggle(setting.checked));
  automatic.addEventListener('click',()=>toggle(!preferences.autoRage));
  burst.addEventListener('click',activate);
  let previous='';
  return (rage,allowed)=>{
    host.hidden=!rage;
    if(!rage)return;
    const seconds=Math.ceil(rage.remaining/1000);
    const ready=rage.ready&&allowed&&!preferences.autoRage;
    const key=[rage.value,seconds,rage.ready,ready,preferences.autoRage,rage.form?.name].join('/');
    if(key===previous)return;
    previous=key;
    meter.value=rage.value;
    burst.disabled=!ready;
    burst.title=seconds?rage.form.name+' · '+seconds+'秒':preferences.autoRage?'已啟用滿怒自動變身':'狂暴值滿時可手動爆發';
    host.toggleAttribute('data-full',rage.ready);
    host.toggleAttribute('data-awake',Boolean(seconds));
    const announcement=seconds?rage.form.name+' 已覺醒':rage.ready?'狂暴值已滿，可施放變身。':'';
    if(status.textContent!==announcement)status.textContent=announcement;
  };
}

export function startTaipeiClock(node) {
  const zone=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const update=()=>{
    const now=new Date();
    node.dateTime=now.toISOString();
    node.textContent=zone.format(now);
  };
  update();
  setInterval(update,1000*15);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});
}
