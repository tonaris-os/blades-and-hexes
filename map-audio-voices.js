export const midi=note=>440*2**((note-69)/12);
const floor=.0001;

export class SynthVoices {
  constructor(context){
    this.context=context;
    this.voices=new Set();
    const length=Math.floor(context.sampleRate*1.25);
    this.noise=context.createBuffer(1,length,context.sampleRate);
    const samples=this.noise.getChannelData(0);
    let seed=923;
    for(let i=0;i<length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      samples[i]=seed/2147483648-1;
    }
    this.waves={
      flute:this.wave([1,.17,.05,.04]),
      pluck:this.wave([1,.61,.30,.22,.12,.07,.04]),
      organ:this.wave([1,.21,.46,.12,.23,.08]),
      string:this.wave([1,.65,.40,.31,.20,.14,.10,.07,.06]),
      cello:this.wave([.88,1,.42,.31,.21,.11,.07]),
      horn:this.wave([1,.31,.52,.11,.09]),
      gut:this.wave([1,.48,.18,.09,.034]),
    };
  }

  wave(partials){
    return this.context.createPeriodicWave(new Float32Array(partials.length+1),new Float32Array([0,...partials]));
  }

  voice(source,out,start,duration,gain,attack,filter,sustain=0){
    const c=this.context;
    const guard=c.createGain();
    const end=start+duration;
    guard.gain.setValueAtTime(floor,start);
    guard.gain.exponentialRampToValueAtTime(Math.max(floor,gain),start+Math.min(attack,duration*.5));
    if(sustain>0)guard.gain.exponentialRampToValueAtTime(Math.max(floor,gain*sustain),start+duration*.71);
    guard.gain.exponentialRampToValueAtTime(floor,end);
    if(filter){source.connect(filter);filter.connect(guard);}else source.connect(guard);
    guard.connect(out);
    const voice={source,guard,filter,out};
    this.voices.add(voice);
    source.onended=()=>{
      this.voices.delete(voice);
      source.disconnect();filter?.disconnect();guard.disconnect();
    };
    return voice;
  }

  tone(out,start,freq,duration,amplitude,{wave='sine',to=freq,attack=.008,cutoff=0,q=.55,detune=0,sustain=0}={}){
    if(this.voices.size>=72)return;
    const c=this.context,source=c.createOscillator();
    if(this.waves[wave])source.setPeriodicWave(this.waves[wave]);else source.type=wave;
    source.frequency.setValueAtTime(Math.max(18,freq),start);
    if(to!==freq)source.frequency.exponentialRampToValueAtTime(Math.max(18,to),start+duration*.83);
    if(detune)source.detune.value=detune;
    let filter;
    if(cutoff){filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=q;}
    this.voice(source,out,start,duration,amplitude,attack,filter,sustain);
    source.start(start);source.stop(start+duration+.006);
  }

  air(out,start,duration,amplitude,{from=700,to=from,q=.9,type='bandpass',attack=.006,layer=0}={}){
    if(this.voices.size>=72)return;
    const c=this.context,source=c.createBufferSource(),filter=c.createBiquadFilter();
    source.buffer=this.noise;filter.type=type;filter.Q.value=q;
    filter.frequency.setValueAtTime(Math.min(c.sampleRate*.42,from),start);
    if(from!==to)filter.frequency.exponentialRampToValueAtTime(Math.min(c.sampleRate*.42,Math.max(20,to)),start+duration*.92);
    this.voice(source,out,start,duration,amplitude,attack,filter);
    source.start(start,(Math.floor(start*311)+layer*19)%87/100);
    source.stop(start+duration+.006);
  }

  stopBus(bus){
    for(const voice of this.voices)if(voice.out===bus)this.stop(voice);
  }

  stop(voice){
    this.voices.delete(voice);
    voice.source.onended=null;
    try{voice.source.stop();}catch{}
    voice.source.disconnect();voice.filter?.disconnect();voice.guard.disconnect();
  }

  stopAll(){
    for(const voice of this.voices)this.stop(voice);
  }
}

