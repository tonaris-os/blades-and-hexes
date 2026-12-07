import { bell } from './map-audio-score.js';
import { midi } from './map-audio-voices.js';

const bladeRole={greatsword:'greatblade',samurai:'iai',knight:'shield',berserker:'hammer',ninja:'kunai',
  archer:'arrow',taoist:'talisman',hexer:'curse',alchemist:'flask',mage:'ice',priest:'holy'};
const classStyles={
  greatsword:{meteor:'hammer'},samurai:{waves:'fire',ghost:'iai'},
  alchemist:{crystal:'flask'},berserker:{hammerReturn:'thunder'},ninja:{shuriken:'fire'},
};
const styleTests=[
  [/(?:zombie|corpse|summon|spiritring)/i,'corpse'],
  [/(?:thunder|lightning|storm|thunderbolt|chainbolt|spark)/i,'thunder'],
  [/(?:fire|ember|meteor|blast|burn|dragonfire|hell)/i,'fire'],
  [/(?:ice|frost|blizzard|crystal)/i,'ice'],
  [/(?:flask|alchem|acid|brew|bottle)/i,'flask'],
  [/(?:heal|prayer|restore|sanct|holy|exorcism|judgment|bless|renew)/i,'holy'],
  [/(?:talisman|paper|seal|trigram)/i,'talisman'],
  [/(?:curse|hex|bone|toxin|poison|bind|swarm)/i,'curse'],
  [/(?:hammer|earth|quake|slam|crush)/i,'hammer'],
];
export function styleSound(role,style=''){
  return classStyles[role]?.[style]??styleTests.find(([pattern])=>pattern.test(style))?.[1]??bladeRole[role]??'greatblade';
}

const rewards={
  rare:[82,89],epic:[75,82,87],legendary:[72,79,84,89],mythic:[67,74,79,83,88],
  success:[60,64,67,72,76],escort:[60,65,69,72],quest:[65,69,72,77],
  level:[55,62,67,71,74],protected:[69,65],downgraded:[64,59,55],
};
export function playEffect(synth,bus,time,id,{impact=false,critical=false,melee=false}={}){
  const note=(hz,dur,level,options,start=time)=>synth.tone(bus,start,hz,dur,level,options);
  const noise=(dur,level,options,start=time)=>synth.air(bus,start,dur,level,options);
  const chime=(hz,level,decay,start=time)=>bell(synth,bus,start,hz,level,decay);
  if(impact&&melee){
    note(105,.13,.20,{to:42,attack:.003});
    noise(.115,.20,{type:'lowpass',from:1380,to:235,q:.74,attack:.003,layer:2});
    if(critical){
      chime(1760,.14,.43,time+.008);
      note(2797,.19,.092,{wave:'triangle',attack:.002},time+.014);
      noise(.079,.15,{from:8130,to:3560,q:2.7,attack:.002},time+.006);
    }
  }
  if(rewards[id]){
    const longer=id==='mythic'||id==='legendary'||id==='success'||id==='level';
    rewards[id].forEach((number,index)=>{
      const when=time+.062*index, hz=midi(number);
      if(id==='level'||id==='quest')note(hz,.32,.070,{wave:'organ',cutoff:1700,attack:.026},when);
      else chime(hz,index===0?.10:.069,longer?.64:.37,when);
    });
    return;
  }
  switch(id){
    case 'siegeBeacon':
      for(const [start,hz,volume] of [[time,91,.22],[time+.18,79,.18],[time+.40,62,.28]]){
        note(hz,.24,volume,{to:38,wave:'sine',attack:.003},start);
        noise(.11,volume*.42,{type:'bandpass',from:480,to:190,q:.9},start);
      }
      break;
    case 'click':note(490,.066,.058,{to:325,wave:'triangle'});break;
    case 'lootBook':
    case 'lootScroll': {
      const pitch=id==='lootBook'?1480:1320;
      chime(pitch,.15,.56);
      chime(pitch*1.5,.084,.42,time+.037);
      note(pitch*2.62,.16,.052,{wave:'sine',attack:.002});
      break;
    }
    case 'coins':
      for(let i=0;i<4;i++)chime(1250+i*227,.072-i*.010,.155+i*.015,time+i*.024);
      break;
    case 'anvil':
      note(184,.13,.18,{to:76,wave:'triangle'});chime(1045,.13,.38);noise(.11,.13,{from:5200,to:2200,q:2.3});
      break;
    case 'shattered':
      noise(.43,.26,{from:5600,to:1250,q:1.25});
      for(let i=0;i<7;i++)note(1800+i*328,.10,.052,{to:950+i*160,wave:'triangle'},time+i*.032);
      break;
    case 'greatblade':
      noise(impact?.135:.24,impact?.21:.17,{from:impact?2050:740,to:impact?940:3800,q:1.9});
      note(impact?131:217,.18,impact?.18:.05,{wave:'triangle',to:impact?55:95});
      if(impact)chime(811,.073,.19);
      break;
    case 'iai':
      noise(impact?.088:.16,.19,{from:impact?6500:2250,to:impact?3200:7200,q:2.7});
      chime(impact?1637:2186,impact?.111:.090,.19,time+.012);
      break;
    case 'shield':
      note(150,.16,.14,{wave:'triangle',to:57});
      noise(.15,.15,{from:impact?1700:700,to:impact?870:1900,q:1.5});
      if(impact)chime(784,.071,.25);
      break;
    case 'hammer':
      note(impact?116:210,impact?.33:.19,.22,{wave:'triangle',to:impact?35:69});
      noise(.21,.18,{from:470,to:149,q:1.3});
      if(impact)noise(.12,.09,{from:3600,to:1700},time+.014);
      break;
    case 'kunai':
    case 'arrow':
      noise(.12,.13,{from:id==='arrow'?5100:2900,to:550,q:2.5});
      note(id==='arrow'?275:736,.12,.11,{wave:'triangle',to:135});
      break;
    case 'ice':
      noise(impact?.28:.15,.22,{from:6100,to:2170,q:1.7});
      for(let i=0;i<4;i++)chime(1010+i*411,.073-i*.012,.31,time+i*.031);
      break;
    case 'fire':
      note(154,.47,.20,{to:38,wave:'triangle'});
      noise(.46,.23,{from:impact?860:350,to:impact?145:1700,q:1.04,attack:.019});
      break;
    case 'thunder':
      noise(.37,.27,{from:5900,to:460,q:1.05});note(123,.44,.21,{to:30,wave:'triangle'});
      noise(.09,.12,{from:4150,to:900,q:3},time+.045);
      break;
    case 'talisman':
      noise(.22,.17,{from:1150,to:5400,q:2,attack:.024});
      note(790,.27,.087,{to:410,wave:'flute'});if(impact)chime(935,.095,.27);
      break;
    case 'corpse':
      noise(.48,.17,{from:451,to:164,q:2.5,attack:.04});
      note(131,.58,.17,{to:54,wave:'string',cutoff:530,attack:.044});
      note(69,.68,.106,{to:44,cutoff:290,detune:9});
      break;
    case 'curse':
      note(151,.56,.16,{to:76,wave:'organ',attack:.038,cutoff:670});
      note(162,.58,.081,{to:81,wave:'organ',attack:.067,cutoff:470,detune:9});
      noise(.34,.10,{from:320,to:992,q:4,attack:.043});
      break;
    case 'flask':
      if(impact){noise(.18,.24,{from:5800,to:1700,q:1.6});chime(1780,.096,.21);}
      for(let i=0;i<4;i++)note(230+i*103,.086,.064,{to:465+i*222,attack:.012},time+.045*i);
      break;
    case 'holy':
      for(const [i,hz] of [392,493.88,587.33,783.99].entries())chime(hz,.090,.74,time+i*.027);
      break;
    case 'boss':
      noise(.59,.18,{from:1100,to:230,q:1.7,attack:.066});
      note(92,.67,.23,{to:37,wave:'organ',cutoff:560,attack:.055});
      break;
    case 'hoof':
    case 'step':
    case 'waterStep':
      note(id==='hoof'?144:106,.09,id==='hoof'?.14:.054,{to:39,wave:'triangle'});
      noise(id==='waterStep'?.16:.077,id==='hoof'?.108:.081,{from:id==='waterStep'?2310:640,to:id==='waterStep'?978:305,q:1.4});
      break;
  }
}

