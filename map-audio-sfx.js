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

const lootChords={rare:[72,79],epic:[74,81],legendary:[69,78],mythic:[67,76],lootBook:[76,83],lootScroll:[71,78],collectionTrophy:[67,79]};
const weapons={
  greatblade:{weight:1.15,sweep:.185,edge:2500},iai:{weight:.86,sweep:.124,edge:4800},
  shield:{weight:1.18,sweep:.147,edge:2070},hammer:{weight:1.34,sweep:.173,edge:1780},
  kunai:{weight:.69,sweep:.104,edge:3540},
};

function weaponFoley(synth,bus,time,weapon,impact,critical,random){
  const {weight,sweep,edge}=weapon;
  const pitch=.82+.36*random();
  const air=(offset,duration,level,from,to,q,type='bandpass',layer=0)=>
    synth.air(bus,time+offset,duration,level,{from:from*pitch,to:to*pitch,q,type,attack:.004,layer});
  const tone=(offset,hz,duration,level,to=hz)=>
    synth.tone(bus,time+offset,hz*pitch,duration,level,{to:to*pitch,attack:.003});
  if(!impact){
    air(0,sweep,.22,edge*.28,edge*1.22,.86);
    air(sweep*.22,sweep*.76,.10,edge*1.40,edge*.44,1.45,'bandpass',1);
    air(sweep*.07,sweep*.86,.088*weight,510,240,1.06,'bandpass',2);
    return;
  }
  tone(0,65,.21,.26*weight,22);
  air(0,.125,.24*weight,1180,175,.79,'lowpass',3);
  air(.004,.072,.105,edge,edge*.53,2.5);
  tone(.006,edge*.62,.078,.064,edge*.55);
  if(critical){
    air(.004,.09,.17,7500,3760,2.8,'bandpass',4);
    tone(.010,1570,.169,.095);
    tone(.015,2829,.114,.048);
  }
}

function lootChime(synth,bus,time,notes){
  notes.forEach((pitch,i)=>{
    const start=time+i*.053,hz=midi(pitch),level=i===0?.11:.079;
    synth.tone(bus,start,hz,.70,level,{wave:'gut',cutoff:2220,attack:.009});
    synth.tone(bus,start,hz*2.008,.37,level*.25,{attack:.005});
    synth.tone(bus,start+.009,hz*2.76,.20,level*.12,{attack:.009});
  });
}

export function playSpiritBell(synth,bus,time,random=Math.random){
  const pitch=658*(.97+random()*.06);
  synth.tone(bus,time,pitch,.88,.075,{wave:'triangle',attack:.006,sustain:.15,cutoff:2800});
  synth.tone(bus,time,pitch*2.43,.55,.054,{attack:.003,sustain:.12});
  synth.tone(bus,time+.012,pitch*3.81,.34,.025,{attack:.003});
  synth.tone(bus,time+.042,pitch*1.51,.71,.035,{attack:.012,sustain:.13});
  synth.tone(bus,time+.076,pitch*2.46,.40,.024,{attack:.004});
}

const rewards={
  success:[60,64,67,72,76],escort:[60,65,69,72],quest:[65,69,72,77],
  level:[55,62,67,71,74],protected:[69,65],downgraded:[64,59,55],
};
export function playEffect(synth,bus,time,id,{impact=false,critical=false,melee=false,random=Math.random}={}){
  const note=(hz,dur,level,options,start=time)=>synth.tone(bus,start,hz,dur,level,options);
  const noise=(dur,level,options,start=time)=>synth.air(bus,start,dur,level,options);
  const chime=(hz,level,decay,start=time)=>bell(synth,bus,start,hz,level,decay);
  if(Object.hasOwn(weapons,id))return weaponFoley(synth,bus,time,weapons[id],impact,critical,random);
  if(melee)weaponFoley(synth,bus,time,weapons.greatblade,impact,critical,random);
  if(Object.hasOwn(lootChords,id))return lootChime(synth,bus,time,lootChords[id]);
  if(Object.hasOwn(rewards,id)){
    const longer=id==='success'||id==='level';
    rewards[id].forEach((number,index)=>{
      const when=time+.062*index, hz=midi(number);
      if(id==='level'||id==='quest')note(hz,.32,.070,{wave:'organ',cutoff:1700,attack:.026},when);
      else chime(hz,index===0?.10:.069,longer?.64:.37,when);
    });
    return;
  }
  switch(id){
    case 'spiritBell':playSpiritBell(synth,bus,time,random);break;
    case 'siegeBeacon':
      for(const [start,hz,volume] of [[time,91,.22],[time+.18,79,.18],[time+.40,62,.28]]){
        note(hz,.24,volume,{to:38,wave:'sine',attack:.003},start);
        noise(.11,volume*.42,{type:'bandpass',from:480,to:190,q:.9},start);
      }
      break;
    case 'click':note(490,.066,.058,{to:325,wave:'triangle'});break;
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
    case 'arrow':
      noise(.12,.13,{from:5100,to:550,q:2.5});
      noise(.055,.064,{from:1730,to:926,q:1.15,layer:2});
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

