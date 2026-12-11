import { SynthVoices } from './map-audio-voices.js';
import { audioScoreFor,beatScore,musicLowpassHz } from './map-audio-score.js';
import { playEffect,styleSound } from './map-audio-sfx.js';
import { isMeleeWeaponImpact,isMeleeWeaponStyle } from './map-hit-feedback.js';

import { cleanAudioSettings } from './map-audio-settings.js';

function glide(parameter,value,time,duration){
  if(parameter.cancelAndHoldAtTime)parameter.cancelAndHoldAtTime(time);
  else{const from=parameter.value;parameter.cancelScheduledValues(time);parameter.setValueAtTime(from,time);}
  parameter.linearRampToValueAtTime(value,time+duration);
}

export class ProceduralAudioManager {
  settings=cleanAudioSettings();
  #context;
  #synth;
  #music;
  #effects;
  #master;
  #track;
  #retiring=[];
  #score;
  #interval=0;
  #session;
  #paused=false;
  #resuming=false;
  #started=new WeakSet();
  #landed=new WeakSet();
  #lastPlayed=new Map();
  #walk=0;

  setSettings(settings){
    this.settings=cleanAudioSettings(settings);
    if(!this.#context)return;
    const c=this.#context, now=c.currentTime;
    glide(this.#music.gain,this.settings.bgmMuted?0:this.settings.bgm,now,.09);
    glide(this.#effects.gain,this.settings.sfxMuted?0:this.settings.sfx,now,.065);
    if(this.settings.bgmMuted||!this.settings.bgm)this.#stopMusic();
    else this.#startTrack();
  }

  async unlock(){
    if(this.#paused||this.#resuming)return;
    try{
      if(!this.#context){
        const Context=globalThis.AudioContext??globalThis.webkitAudioContext;
        if(!Context)return;
        const c=this.#context=new Context();
        this.#synth=new SynthVoices(c);
        this.#master=c.createDynamicsCompressor();this.#master.threshold.value=-14;this.#master.ratio.value=4;
        this.#music=c.createGain();this.#effects=c.createGain();
        this.#music.gain.value=this.settings.bgmMuted?0:this.settings.bgm;
        this.#effects.gain.value=this.settings.sfxMuted?0:this.settings.sfx;
        // A dedicated music bus keeps the score warm without muffling blade or loot transients.
        let filteredMusic=this.#music;
        for(let stage=0;stage<2;stage++){
          const lowpass=c.createBiquadFilter();lowpass.type='lowpass';lowpass.frequency.value=musicLowpassHz;lowpass.Q.value=.707;
          filteredMusic.connect(lowpass);filteredMusic=lowpass;
        }
        filteredMusic.connect(this.#master);this.#effects.connect(this.#master);this.#master.connect(c.destination);
      }
      this.#resuming=true;
      if(this.#context.state!=='running')await this.#context.resume();
      if(this.#paused&&this.#context.state==='running')await this.#context.suspend();
      else this.#startTrack();
    }catch{ /* Gesture unlocking can be retried on the next interaction. */ }
    finally{this.#resuming=false;}
  }

  bind(target=document){
    if(this.#session)return;
    this.#session=new AbortController();
    const options={capture:true,signal:this.#session.signal};
    const gesture=()=>{if(this.#context?.state!=='running')void this.unlock();};
    target.addEventListener('pointerdown',event=>{if(event.pointerType!=='touch')gesture();},options);
    for(const type of ['pointerup','touchend','keydown'])target.addEventListener(type,gesture,options);
    target.addEventListener('click',event=>{
      if(event.target.closest?.('button:not(:disabled), summary, [role=button]'))this.play('click',75);
    },options);
    target.addEventListener('visibilitychange',()=>this.setHidden(target.hidden),options);
    globalThis.addEventListener?.('pagehide',()=>this.setHidden(true),options);
    globalThis.addEventListener?.('pageshow',()=>this.setHidden(target.hidden),options);
  }

  setHidden(hidden){
    this.#paused=hidden;
    if(hidden){
      this.#stopMusic();
      this.#synth?.stopAll();
      if(this.#context?.state==='running')void this.#context.suspend().catch(()=>{}).finally(()=>{
        if(!this.#paused)void this.unlock();
      });
    }else if(this.#context)void this.unlock();
  }

  enter(region){
    this.#walk=0;
    this.#started=new WeakSet();this.#landed=new WeakSet();
    this.#lastPlayed.clear();
    const next=audioScoreFor(region);
    if(next===this.#score)return;
    this.#score=next;
    this.#startTrack();
  }

  #startTrack(){
    const c=this.#context;
    if(!c||c.state!=='running'||this.#paused||!this.#score||this.settings.bgmMuted||!this.settings.bgm||this.#track?.score===this.#score)return;
    const now=c.currentTime;
    if(this.#track){
      if(this.#retiring.length){
        for(const {bus} of this.#retiring){this.#synth.stopBus(bus);bus.disconnect();}
        this.#retiring.length=0;
      }
      glide(this.#track.bus.gain,0,now,.84);
      this.#retiring.push({bus:this.#track.bus,until:now+.91});
    }
    const bus=c.createGain();
    bus.gain.setValueAtTime(0,now);bus.gain.linearRampToValueAtTime(1,now+1.03);bus.connect(this.#music);
    this.#track={score:this.#score,bus,next:now+.026,index:0};
    if(!this.#interval)this.#interval=setInterval(()=>this.#pump(),80);
    this.#pump();
  }

  #pump(){
    const now=this.#context.currentTime,track=this.#track;
    this.#retiring=this.#retiring.filter(({bus,until})=>{
      if(now<until)return true;
      this.#synth.stopBus(bus);bus.disconnect();return false;
    });
    if(!track||this.#context.state!=='running')return;
    if(track.next<now-.14)track.next=now+.035;
    while(track.next<now+.23){
      beatScore(this.#synth,track.bus,track.score,track.index++,Math.max(now+.005,track.next));
      track.next+=track.score.beat;
    }
  }

  #stopMusic(){
    clearInterval(this.#interval);this.#interval=0;
    for(const {bus} of this.#track?[this.#track,...this.#retiring]:this.#retiring){
      this.#synth.stopBus(bus);bus.disconnect();
    }
    this.#track=null;this.#retiring.length=0;
  }

  play(id,cooldown=45,options={}){
    const c=this.#context;
    if(!c||c.state!=='running'||this.#paused||this.settings.sfxMuted||!this.settings.sfx)return;
    const now=c.currentTime,key=options.impact?id+(options.critical?':critical':':impact'):id;
    const last=this.#lastPlayed.get(key)??-Infinity;
    if(now-last<cooldown/1000||this.#synth.voices.size>=57)return;
    this.#lastPlayed.set(key,now);
    playEffect(this.#synth,this.#effects,now+.006+(options.delay??0),id,options);
  }

  playSpiritBell(){
    this.play('spiritBell',1350);
  }

  hooves(duration=1.2){
    if(this.#context?.state!=='running'||this.#paused||this.settings.sfxMuted||!this.settings.sfx)return;
    const now=this.#context.currentTime+.006;
    for(let at=0;at<duration;at+=.24){
      playEffect(this.#synth,this.#effects,now+at,'hoof');
      if(at+.08<duration)playEffect(this.#synth,this.#effects,now+at+.078,'hoof');
    }
  }

  step(distance,terrain,riding=false){
    if(distance<=0)return;
    const stride=riding?.82:.68;
    this.#walk+=distance;
    if(this.#walk<stride)return;
    this.#walk%=stride;
    if(riding){this.play('hoof',95);return;}
    this.play(terrain==='shallow-water'?'waterStep':'step',95);
  }

  syncCombat(combat,now){
    if(!combat||this.#context?.state!=='running')return;
    const strike=combat.heroStrike;
    if(strike&&now>=strike.releaseAt&&now-strike.releaseAt<180&&!this.#started.has(strike)){
      this.#started.add(strike);this.play(styleSound(strike.role),68);
    }
    for(const cast of combat.skills.visuals){
      if(!('release' in cast)||cast.ends<cast.release||now<cast.release||now-cast.release>180||this.#started.has(cast))continue;
      this.#started.add(cast);
      this.play(styleSound(cast.role,cast.style),68,{melee:Boolean(cast.power&&isMeleeWeaponStyle(cast.strikeType,cast.style))});
    }
    for(const effect of combat.skills.supportEffects){
      if(now-effect.time>165||now<effect.time||this.#started.has(effect))continue;
      if(effect.type==='summon'||effect.type==='heal'){
        this.#started.add(effect);this.play(effect.type==='heal'?'holy':effect.role==='taoist'?'corpse':'curse',180,{impact:true});
      }
    }
    for(const hit of combat.impacts){
      if(!hit.confirmed||now-hit.time>155||now<hit.time||this.#landed.has(hit))continue;
      this.#landed.add(hit);
      const melee=isMeleeWeaponImpact(hit);
      this.play(styleSound(hit.role,hit.style),melee?38:74,{impact:true,critical:hit.critical,melee});
    }
    for(const cast of combat.casts){
      if(cast.cancelled||!cast.hit||now-cast.hitAt>165||this.#landed.has(cast))continue;
      this.#landed.add(cast);
      this.play(cast.move.arena?'boss':cast.move.elemental?'fire':cast.kind==='melee'?'shield':'hammer',130,{impact:true});
    }
  }

  diagnostics(){
    return {state:this.#context?.state??'locked',voices:this.#synth?.voices.size??0,
      tracks:Number(Boolean(this.#track))+this.#retiring.length,scheduler:Boolean(this.#interval)};
  }
}
export const gameAudio=new ProceduralAudioManager();

