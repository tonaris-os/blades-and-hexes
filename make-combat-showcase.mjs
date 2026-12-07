import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { heroRoles } from './map-hero-roles.js';

const runtime='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.XUANCHAO_PLAYWRIGHT??runtime);
const width=720,height=1280,fps=16,seconds=7.4,timescale=90000;
const chapterFrames=Math.ceil(seconds*fps), interval=timescale/fps;
const encode=(number,length)=>{const out=Buffer.alloc(length);out.writeUIntBE(number,0,length);return out;};
const u16=n=>encode(n,2),u32=n=>encode(n,4), z=n=>Buffer.alloc(n);
const chars=value=>Buffer.from(value,'ascii');
const box=(id,...payload)=>{const contents=Buffer.concat(payload);return Buffer.concat([u32(8+contents.length),chars(id),contents]);};
const full=(id,flags,...payload)=>box(id,u32(flags),...payload);
const matrix=Buffer.concat([u32(65536),z(12),u32(65536),z(12),u32(1073741824)]);
assert.equal(matrix.length,36);

function muxAvc(chunks,decoder){
  const count=chunks.length, duration=count*interval;
  const keyframes=chunks.flatMap(({key},i)=>key?[u32(i+1)]:[]);
  const brand=box('ftyp',chars('isom'),u32(512),chars('isomiso2avc1mp41'));
  const packed=Buffer.concat(chunks.map(({data})=>data));
  const movieDuration=Math.ceil(duration*1000/timescale);
  const entry=box('avc1',z(6),u16(1),z(16),u16(width),u16(height),u32(72*65536),u32(72*65536),
    z(4),u16(1),z(32),u16(24),u16(65535),box('avcC',decoder));
  const movie=offset=>box('moov',
    full('mvhd',0,z(8),u32(1000),u32(movieDuration),u32(65536),u16(256),z(10),matrix,z(24),u32(2)),
    box('trak',
      full('tkhd',7,z(8),u32(1),z(4),u32(movieDuration),z(16),matrix,u32(width*65536),u32(height*65536)),
      box('mdia',
        full('mdhd',0,z(8),u32(timescale),u32(duration),u16(0x55c4),u16(0)),
        full('hdlr',0,z(4),chars('vide'),z(12),chars('Blades & Hexes Showcase\0')),
        box('minf',full('vmhd',1,z(8)),box('dinf',full('dref',0,u32(1),full('url ',1))),
          box('stbl',
            full('stsd',0,u32(1),entry),
            full('stts',0,u32(1),u32(count),u32(interval)),
            full('stss',0,u32(keyframes.length),...keyframes),
            full('stsc',0,u32(1),u32(1),u32(count),u32(1)),
            full('stsz',0,u32(0),u32(count),...chunks.map(({data})=>u32(data.length))),
            full('stco',0,u32(1),u32(offset))
          )
        )
      )
    )
  );
  assert.ok(keyframes.length);
  const header=movie(0);
  return Buffer.concat([brand,movie(brand.length+header.length+8),box('mdat',packed)]);
}

const game=new URL('./玄潮群島-十一職成長試玩.html',import.meta.url);
const out=resolve(process.argv[2]??fileURLToPath(new URL('./xuanchao-showcase.mp4',import.meta.url)));
const browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const chunks=[], notes=[];
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(fileURLToPath(game)).href,{timeout:45000});
  await page.locator('#hero-roster-enter').waitFor();
  await page.evaluate(async({width,height,fps})=>{
    const {mountSkillPreview}=await import('@xuanchao/map-skill-preview.js');
    const {getHeroRole}=await import('@xuanchao/map-hero-roles.js');
    const {skillsFor}=await import('@xuanchao/map-hero-skills.js');
    const {ClassVFXRegistry}=await import('@xuanchao/map-class-vfx-registry.js');
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:false});
    const bytesAsBase64=bytes=>{
      let binary='';
      for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
      return btoa(binary);
    };
    let pending=[],failure,decoder,frameIndex=0;
    const encoder=new VideoEncoder({
      error(error){failure=error;},
      output(chunk,metadata){
        const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);
        pending.push({data:bytesAsBase64(bytes),stamp:chunk.timestamp,key:chunk.type==='key'});
        if(metadata?.decoderConfig?.description)decoder=bytesAsBase64(new Uint8Array(metadata.decoderConfig.description));
      },
    });
    const config={codec:'avc1.42001f',width,height,framerate:fps,bitrate:1900000,latencyMode:'realtime',avc:{format:'avc'}};
    if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('H.264 encoder unavailable');
    encoder.configure(config);
    window.recordChapter=async(id,chapter,count)=>{
      const role=getHeroRole(id);
      const cards=[{name:role.attack,basic:true},...skillsFor(role)].map(skill=>{
        const panel=document.createElement('section');
        panel.innerHTML='<h3></h3><button data-replay-skill></button><button data-close-skill-preview></button><canvas width="360" height="195"></canvas><p role="status"></p>';
        const preview=mountSkillPreview(panel,{manual:true});
        if(skill.basic)preview.showBasic(role);
        else {
          if(!ClassVFXRegistry.skill(skill.id))throw Error('Missing registry: '+skill.id);
          preview.show(role,skill,1);
        }
        return {preview,canvas:panel.querySelector('canvas'),status:panel.querySelector('[role="status"]'),skill};
      });
      for(let frame=0;frame<count;frame++){
        const time=frame*1000/fps;
        ctx.fillStyle='#151e1b';ctx.fillRect(0,0,width,height);
        ctx.fillStyle='#edd69c';ctx.font='700 17px "Microsoft JhengHei", sans-serif';
        ctx.fillText('刃與咒 · 11 職業戰鬥展示',12,27);
        ctx.font='900 30px "Microsoft JhengHei", sans-serif';ctx.fillStyle='#fff1c6';ctx.fillText(role.name,12,64);
        ctx.font='700 14px "Microsoft JhengHei", sans-serif';ctx.fillStyle='#dac8a0';
        ctx.textAlign='right';ctx.fillText('普攻＋10 招技能　'+(chapter+1)+'/11',width-12,59);ctx.textAlign='left';
        cards.forEach(({preview,canvas,skill},i)=>{
          preview.renderAt(time);
          const x=10+(i%2)*353,y=77+Math.floor(i/2)*191;
          ctx.fillStyle='#796542';ctx.fillRect(x,y,347,183);
          ctx.fillStyle='#26352c';ctx.fillRect(x+1,y+1,345,181);
          ctx.fillStyle='#f8e6b8';ctx.font='bold 19px "Microsoft JhengHei", sans-serif';
          ctx.fillText(skill.basic?'普攻 · '+skill.name:skill.name,x+7,y+22,331);
          ctx.drawImage(canvas,0,0,360,195,x+1,y+29,345,153);
        });
        ctx.fillStyle='#987c4c';ctx.fillRect(12,1238,696,3);
        ctx.fillStyle='#f4d590';ctx.fillRect(12,1238,Math.max(1,696*frame/count),3);
        ctx.font='15px "Microsoft JhengHei", sans-serif';ctx.fillStyle='#c5b38f';
        ctx.fillText('同一試玩引擎的木樁試招 · 十二宮格中每格獨立施放',12,1265);
        const stamp=Math.round(frameIndex*1e6/fps);
        const image=new VideoFrame(canvas,{timestamp:stamp,duration:Math.round((frameIndex+1)*1e6/fps)-stamp});
        encoder.encode(image,{keyFrame:frame===0||frame%fps===0});image.close();frameIndex++;
        if(encoder.encodeQueueSize>6)await encoder.flush();
        if(failure)throw failure;
      }
      await encoder.flush();
      if(failure)throw failure;
      const stage=pending;pending=[];
      return {stage,decoder,notes:cards.map(({skill,status})=>[skill.name,status.textContent])};
    };
  },{width,height,fps});
  let decoder;
  for(const [chapter,role] of heroRoles.entries()){
    const result=await page.evaluate(({role,chapter,chapterFrames})=>window.recordChapter(role,chapter,chapterFrames),
      {role:role.id,chapter,chapterFrames});
    assert.equal(result.stage.length,chapterFrames,role.name);
    assert.equal(result.notes.length,11,role.name);
    for(const chunk of result.stage){
      assert.ok(!chunks.length||chunk.stamp>chunks.at(-1).stamp,'encoder reordered frames');
      chunks.push({...chunk,data:Buffer.from(chunk.data,'base64')});
    }
    if(result.decoder)decoder=Buffer.from(result.decoder,'base64');
    notes.push({role:role.name,results:result.notes});
    console.log(role.name+'：普攻與 10 招已錄製');
  }
  assert.deepEqual(errors,[]);
  assert.ok(decoder?.length);
  assert.equal(chunks.length,chapterFrames*heroRoles.length);
  await writeFile(out,muxAvc(chunks,decoder));
  await writeFile(out+'.json',JSON.stringify({width,height,fps,chapterSeconds:chapterFrames/fps,chapters:notes},null,2));
  console.log(out);
}finally{
  await browser.close();
}

