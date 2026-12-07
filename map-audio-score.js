import { midi } from './map-audio-voices.js';

export const musicLowpassHz=410;
const minorPentatonic=[0,3,5,7,10];
const scores={
  harbor:{beat:.91,roots:[36,32,34,36],bow:.13,brass:.035,drum:.17,drums:[0,12,20],plucks:[[5,2],[14,3],[22,1]]},
  bamboo:{beat:.79,roots:[38,35,33,35],bow:.105,brass:.045,drum:.20,drums:[0,6,12,20,25],plucks:[[4,1],[11,2],[21,4],[26,3]]},
  crypt:{beat:1.01,roots:[33,31,29,32],bow:.14,brass:.05,drum:.22,drums:[0,13,24],plucks:[[6,0],[19,2],[27,1]]},
  lava:{beat:.72,roots:[35,35,31,33],bow:.12,brass:.08,drum:.29,drums:[0,4,10,15,16,22,25],plucks:[[7,3],[18,1],[26,2]]},
  abyss:{beat:.86,roots:[31,28,29,26],bow:.14,brass:.09,drum:.27,drums:[0,5,12,16,23,27],plucks:[[6,1],[14,4],[20,2]]},
};
export const audioScoreFor=region=>scores[region?.core?.dress]??scores[
  {coast:'harbor',forest:'bamboo',ruins:region?.kind==='dungeon'?'abyss':'crypt',volcanic:'lava'}[region?.theme]
]??scores.harbor;

export function bell(synth,bus,time,freq,level,decay=.74){
  const ratios=[1,2.01,2.78,4.15], gains=[1,.22,.11,.045];
  for(const [index,ratio] of ratios.entries())
    synth.tone(bus,time,freq*ratio,decay*(1-index*.16),level*gains[index],{attack:.004});
}

function warDrum(synth,bus,at,beat,strength){
  synth.tone(bus,at,78,.43,strength,{to:35,attack:.007});
  synth.tone(bus,at+.011,117,.21,strength*.25,{to:67,attack:.006});
  synth.air(bus,at,.19,strength*.43,{type:'bandpass',from:212,to:104,q:1.45,attack:.012});
  synth.air(bus,at+beat*.12,.28,strength*.11,{type:'lowpass',from:380,to:160,q:.65,layer:3});
}

export function beatScore(synth,bus,score,index,at){
  const step=index%32, phrase=Math.floor(step/8), b=score.beat;
  const root=score.roots[phrase];
  if(step%8===0){
    const breath=phrase===3?4.65:6.25;
    synth.tone(bus,at,midi(root),b*breath,score.bow,
      {wave:'cello',attack:b*.94,cutoff:335,sustain:.52});
    synth.tone(bus,at+b*.36,midi(root+12),b*(breath-.45),score.bow*.46,
      {wave:'cello',attack:b*1.24,cutoff:293,sustain:.38,detune:-7});
    synth.tone(bus,at+b*.62,midi(root+7),b*(breath-.86),score.brass,
      {wave:'horn',attack:b*1.37,cutoff:380,sustain:.43,detune:4});
  }
  if(score.drums.includes(step))warDrum(synth,bus,at,b,score.drum*(step%8===0?1:.65));
  const pluck=score.plucks.find(([when])=>when===step);
  if(pluck){
    const hz=midi(root+19+minorPentatonic[pluck[1]]);
    synth.tone(bus,at,hz,b*1.35,.067,{wave:'gut',cutoff:420,attack:.012});
    synth.tone(bus,at+.045,hz/2,b*1.45,.019,{wave:'gut',cutoff:312,attack:.019,detune:-6});
  }
}
