import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {heroRoles} from './map-hero-roles.js';
import {ProceduralActionAnimator} from './map-procedural-action-animator.js';

const animator=new ProceduralActionAnimator(),project=(x,y)=>[24*(x+y),12*(y-x)];
for(const clip of ['sweep','draw','invoke','aim','guard','leap','backstep','drink']){
  const action={clip,time:0,releaseAt:200,impactAt:260,lock:620,origin:{x:0,y:0},target:{x:4,y:0}};
  for(let time=0;time<action.lock;time+=13){
    const offset=animator.sample(time,action,project);
    assert.deepEqual(Object.keys(offset),['offsetX','offsetY']);
    assert.ok(Object.values(offset).every(value=>Number.isFinite(value)&&Math.abs(value)<=(clip==='leap'?26:10)));
  }
  assert.equal(animator.sample(10,action,project,false,true),null);
}

const bundled='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright';
const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??bundled);
const browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.context().setOffline(true);
  await page.goto(new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href);
  await page.locator('#title-start').waitFor();
  const result=await page.evaluate(async({roles,proof})=>{
    const [{heroAtlas,heroCelGeometry,heroSpriteFrame,paintHero,paintHeroPortrait},{setLowPowerEffects},{rageForms},
      {paintTaoistJiangshi},{paintKuman},{paintSpiritFamiliar},{ancientHeroes}]=await Promise.all([
      'map-hero-art.js','map-vfx-drawing.js','map-rage-awakening.js','map-taoist-jiangshi-art.js',
      'map-kuman-thong-art.js','map-support-fx.js','map-ancient-heroes.js',
    ].map(file=>import('@xuanchao/'+file)));
    const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d',{willReadFrequently:true});
    const ctx=make(244,246);
    const board=proof?make(936,12*112+40):null;
    if(board){
      board.fillStyle='#202c32';board.fillRect(0,0,936,board.canvas.height);
      board.fillStyle='#fae6c0';board.font='16px Microsoft JhengHei,sans-serif';
      board.fillText('刃與咒　十二職八方向圖集',15,26);
    }
    const expected={greatsword:1.12,knight:1.12,berserker:1.12,samurai:1,taoist:1,priest:1.02,ninja:.92,alchemist:.93,archer:.95};
    const allSheets=new Set();
    const browserDraw=ctx.drawImage.bind(ctx);
    let trace=[];
    ctx.drawImage=(image,...args)=>{
      const {a,b,c,d}=ctx.getTransform();
      trace.push({image,args,a,b,c,d});
      browserDraw(image,...args);
    };
    function paint(role,options){
      ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
      trace=[];
      paintHero(ctx,role,122,160,{marker:false,shadow:false,reduced:true,detailEffects:false,...options});
      return ctx.canvas.toDataURL();
    }
    {
      const role=roles.find(item=>item.id==='alchemist'), frames=new Set(), used=new Set();
      for(const [row,alchemistPose] of ['clap','ground','blade'].entries()){
        for(let direction=0;direction<8;direction++){
          const facing=direction*8;
          frames.add(paint(role,{action:'skill',facing,alchemistPose}));
          const [draw]=trace;
          const column=heroSpriteFrame(facing,'idle',0).column;
          if(trace.length!==1||draw.image.naturalWidth!==864||draw.image.naturalHeight!==336||
              draw.args[0]!==column*108||draw.args[1]!==row*112)
            throw Error('Missing alchemist action '+alchemistPose+'/'+direction);
          used.add(draw.image);
        }
      }
      if(used.size!==1||frames.size!==24)throw Error('Expected 24 unique alchemist poses in the dedicated atlas');
    }
    {
      const role=roles.find(item=>item.id==='archer'), frames=new Set(), used=new Set();
      for(const [row,archerPose] of ['drawnBlades','crossingBlades','backstep'].entries()){
        for(let direction=0;direction<8;direction++){
          const facing=direction*8;
          frames.add(paint(role,{action:'skill',facing,archerPose}));
          const [draw]=trace;
          const column=heroSpriteFrame(facing,'idle',0).column;
          if(trace.length!==1||draw.image.naturalWidth!==864||draw.image.naturalHeight!==336||
              draw.args[0]!==column*108||draw.args[1]!==row*112)
            throw Error('Missing projection action '+archerPose+'/'+direction);
          used.add(draw.image);
        }
      }
      if(used.size!==1||frames.size!==24)throw Error('Expected 24 unique poses in the archer projection atlas');
    }
    {
      const sheet=heroAtlas('greatsword'),{width,height,anchor}=heroCelGeometry('greatsword');
      const grid=make(width,height),left=(width-108)/2,top=anchor-99;
      for(const [row,handX,handY,oldX,oldY] of [[0,65,64,82,92],[7,68,52,95,29],[8,74,68,105,85]]){
        grid.clearRect(0,0,width,height);grid.drawImage(sheet,0,row*height,width,height,0,0,width,height);
        const angle=Math.atan2(oldY-handY,oldX-handX);
        const blade=(distance,side)=>grid.getImageData(
          Math.round(left+handX+Math.cos(angle)*distance-Math.sin(angle)*side),
          Math.round(top+handY+Math.sin(angle)*distance+Math.cos(angle)*side),1,1).data[3]>48;
        if(![-2,-1,0,1,2].some(side=>blade(94,side))||
            [-8,-6,-4,-2,0,2,4,6,8].filter(side=>blade(47,side)).length<7)
          throw Error('The greatsword lost its blade length or width in row '+row);
      }
    }
    const samples=[['idle',0],['walk',0],['walk',3],['attack',1],['attack',2],['skill',2],['skill',4]];
    let rendered=0,cells=0;
    for(const [index,role] of roles.entries()){
      if(role.bodyScale!==(expected[role.id]??.94))throw Error('Incorrect body scale '+role.id);
      const sheet=heroAtlas(role),{width,height,anchor}=heroCelGeometry(role);
      const raw=make(width,height);
      if(!sheet||sheet.naturalWidth!==8*width||sheet.naturalHeight!==11*height||allSheets.has(sheet))
        throw Error('Missing dedicated 8×11 atlas '+role.id);
      allSheets.add(sheet);
      const directions=new Set();
      for(let direction=0;direction<8;direction++){
        // Every source cell must contain an anchored silhouette with opaque core and clear cell edges.
        for(let row=0;row<11;row++){
          raw.clearRect(0,0,width,height);
          raw.drawImage(sheet,direction*width,row*height,width,height,0,0,width,height);
          const pixels=raw.getImageData(0,0,width,height).data;
          let ink=0,minY=height,maxY=-1,edge=0,feet=0;
          for(let y=0;y<height;y++)for(let x=0;x<width;x++){
            const alpha=pixels[(y*width+x)*4+3];
            if((x===0||x===width-1||y===0||y===height-1)&&alpha>0)edge++;
            if(alpha>128){
              ink++;minY=Math.min(minY,y);maxY=Math.max(maxY,y);
              if(y>=anchor-7&&y<=anchor+2&&Math.abs(x-width/2)<42)feet++;
            }
          }
          if(ink<570||maxY-minY<46||feet<18||edge)
            throw Error(JSON.stringify({role:role.id,direction,row,ink,minY,maxY,feet,edge}));
          cells++;
        }
        const poses=[];
        for(const [action,frame] of samples){
          const facing=direction*8;
          poses.push(paint(role,{facing,action,frame,pose:{offsetX:2,offsetY:-1,skew:2,rotation:.75}}));
          const {column,row}=heroSpriteFrame(facing,action,frame);
          const [draw]=trace;
          if(trace.length!==1||draw.image!==sheet||draw.args[0]!==column*width||draw.args[1]!==row*height||
              draw.args[2]!==width||draw.args[3]!==height||draw.a!==1||draw.b||draw.c||draw.d!==1)
            throw Error('Expected one rigid authored cel '+[role.id,direction,action,frame].join('/'));
          rendered++;
        }
        directions.add(poses[0]);
        if(new Set(poses.slice(0,5)).size!==5||poses[5]===poses[6])
          throw Error('Missing alternate steps or timed strike phases '+role.id+'/'+direction);
        if(board){
          board.fillStyle='#e7ce9d';board.fillText(role.name,11,102+index*112);
          paintHero(board,role,118+107*direction,132+index*112,{facing:direction*8,marker:false,
            shadow:false,reduced:true,detailEffects:false});
        }
      }
      if(directions.size!==8)throw Error('Duplicate heading '+role.id);
      const original=paint(role,{});
      if(paint(role,{appearance:{body:{tier:5}}})===original)throw Error('Gear tint missing '+role.id);
      if(paint(role,{appearance:{polymorph:{route:'pve'}}})===original)throw Error('Mythic glow missing '+role.id);
      if(paint(role,{rage:rageForms[role.id]})===original)throw Error('Rage glow missing '+role.id);
      if(paint(role,{ancient:true})===original)throw Error('Ancient mantle missing '+role.id);
      const portrait=make(96,96);
      paintHeroPortrait(portrait.canvas,role);
      if(!portrait.getImageData(0,0,96,96).data.some((alpha,i)=>i%4===3&&alpha>128))
        throw Error('Blank portrait '+role.id);
    }
    const ninja=roles.find(role=>role.id==='ninja'),motion={action:'walk',frame:2,time:900,reduced:false,detailEffects:true};
    const trailing=paint(ninja,motion);
    setLowPowerEffects(ctx,true);
    if(paint(ninja,motion)===trailing||trace.length!==1)throw Error('Low power should remove mirages without replacing the sprite');
    setLowPowerEffects(ctx,false);
    const pet={aim:{x:1,y:0},orbit:0,slot:0,born:0,moving:true,attackAt:-Infinity};
    const summons=[
      ()=>paintTaoistJiangshi(ctx,pet,78,108,1100,{reduced:true}),
      ()=>paintKuman(ctx,pet,78,108,1100,{reduced:true}),
      ()=>paintSpiritFamiliar(ctx,pet,78,108,1100,'imp',{lowPower:true}),
      ()=>paintSpiritFamiliar(ctx,pet,78,108,1100,'familiar',{lowPower:true}),
    ].map(draw=>{
      ctx.clearRect(0,0,156,124);draw();
      if(!ctx.getImageData(0,0,156,124).data.some((a,i)=>i%4===3&&a>128))throw Error('Blank summon');
      return ctx.canvas.toDataURL();
    });
    if(new Set(summons).size!==4||ancientHeroes.length!==200||ancientHeroes.some(hero=>!heroAtlas(hero.role)))
      throw Error('Summon or Ancient appearance regression');
    return {cells,rendered,proof:board?.canvas.toDataURL().split(',')[1]};
  },{roles:heroRoles,proof:process.argv.includes('--proof')});
  assert.equal(result.cells,1056);
  assert.equal(result.rendered,672);
  await page.locator('#title-start').tap();
  await page.locator('[data-slot="1"] .slot-card').tap();
  for(const role of heroRoles){
    const choice=page.locator('#creation-classes [data-class-id="'+role.id+'"]');
    const label=(await choice.textContent()).trim();
    assert.equal(label,role.shortName??role.name);
    assert.match(label,/^\p{Script=Han}{2,4}$/u);
    await choice.tap();
    assert.equal(await page.locator('#creation-role-name').textContent(),role.name);
  }
  assert.deepEqual(errors,[]);
  if(result.proof)await writeFile(process.env.XUANCHAO_HERO_PROOF??new URL('../刃與咒-十二職外觀核對.png',import.meta.url),Buffer.from(result.proof,'base64'));
  console.log('Twelve 8×11 role atlases, 1,056 alpha/foot-pivot checks and 672 draw-call checks passed. Portrait, gear tint, low power, Ancient heroes and summons verified.');
}finally{await browser.close();}
