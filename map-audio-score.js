import { midi } from './map-audio-voices.js';

// Original motifs in MIDI note numbers. Each phrase consists of four measures.
const scores={
  harbor:{
    beat:.70,chords:[[48,55,64,67],[45,52,60,64],[41,48,57,60],[43,50,59,62]],
    leads:[72,76,79,null,76,74,72,null,69,72,76,null,74,72,67,null],sound:'harbor',
  },
  bamboo:{
    beat:.51,chords:[[50,57,66,69],[47,54,62,66],[43,50,59,62],[45,52,61,64]],
    leads:[74,78,81,83,81,78,76,null,74,76,78,81,76,73,74,null],sound:'flute',
  },
  crypt:{
    beat:.89,chords:[[42,49,57,61],[38,45,54,57],[40,47,55,59],[41,48,57,60]],
    leads:[66,null,null,61,null,57,null,null,55,null,59,null,null,60,56,null],sound:'bell',
  },
  lava:{
    beat:.43,chords:[[43,50,58,62],[43,50,55,62],[39,46,55,58],[41,48,56,60]],
    leads:[55,null,58,60,62,null,60,null,58,63,null,65,60,56,55,null],sound:'drum',
  },
  abyss:{
    beat:.62,chords:[[38,45,53,57],[34,41,50,53],[36,43,51,55],[33,40,49,55]],
    leads:[62,65,69,67,65,62,60,57,63,67,72,70,69,65,61,57],sound:'organ',
  },
};
export const audioScoreFor=region=>scores[region?.core?.dress]??scores[
  {coast:'harbor',forest:'bamboo',ruins:region?.kind==='dungeon'?'abyss':'crypt',volcanic:'lava'}[region?.theme]
]??scores.harbor;

export function bell(synth,bus,time,freq,level,decay=.74){
  const ratios=[1,2.01,2.78,4.15], gains=[1,.22,.11,.045];
  for(const [index,ratio] of ratios.entries())
    synth.tone(bus,time,freq*ratio,decay*(1-index*.16),level*gains[index],{attack:.004});
}

export function beatScore(synth,bus,score,index,at){
  const phase=index%4,chord=score.chords[Math.floor(index/4)%score.chords.length];
  const note=score.leads[index%score.leads.length], b=score.beat;
  if(score.sound==='harbor'){
    const arpeggio=[0,2,1,3];
    synth.tone(bus,at,midi(chord[arpeggio[phase]]),b*1.65,.036,{wave:'pluck',cutoff:2300});
    synth.tone(bus,at+b*.52,midi(chord[arpeggio[(phase+2)%4]]),b*1.1,.023,{wave:'pluck',cutoff:1700});
    if(note)synth.tone(bus,at+.038,midi(note),b*1.4,.030,{wave:'pluck',cutoff:3500});
  }else if(score.sound==='flute'){
    if(phase%2===0)synth.tone(bus,at,midi(chord[phase===0?0:1]),b*1.55,.035,{wave:'pluck',cutoff:1750});
    if(note){
      synth.tone(bus,at,midi(note),b*(phase===3?.73:1.17),.037,{wave:'flute',attack:.052,cutoff:3800});
      synth.air(bus,at,.17,.016,{from:2500,to:1620,attack:.035,q:.6});
    }
  }else if(score.sound==='bell'){
    if(phase===0||phase===2)synth.tone(bus,at,midi(chord[phase===0?0:1]-12),b*2.6,.049,{wave:'organ',cutoff:370,attack:.20});
    if(note)bell(synth,bus,at,midi(note),.022,b*2.7);
    if(phase===2)synth.air(bus,at,b*.82,.027,{from:630,to:330,q:5,attack:.19});
  }else if(score.sound==='drum'){
    const accent=phase===0||phase===2;
    synth.tone(bus,at,accent?94:121,.24,accent?.096:.060,{to:accent?42:69,wave:'triangle'});
    synth.air(bus,at,.12,accent?.073:.045,{from:480,to:210,q:1.1});
    synth.air(bus,at+b*.54,.078,.041,{from:2200,to:1200,type:'highpass',layer:2});
    if(note)synth.tone(bus,at+.035,midi(note-12),b*.72,.047,{wave:'pluck',cutoff:1000});
  }else{
    if(phase%2===0){
      synth.tone(bus,at,midi(chord[0]-12),b*2.42,.069,{wave:'organ',cutoff:580,attack:.12});
      synth.tone(bus,at+.04,midi(chord[2]-12),b*2.15,.035,{wave:'organ',cutoff:750,attack:.19});
    }
    if(note){
      synth.tone(bus,at,midi(note),b*.62,.037,{wave:'string',attack:.047,cutoff:1950});
      synth.tone(bus,at+b*.53,midi(note+(phase%2===0?-5:-12)),b*.55,.029,{wave:'string',attack:.037,cutoff:1450,detune:-5});
    }
  }
}

