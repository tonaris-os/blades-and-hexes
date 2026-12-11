import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {heroRoles} from './map-hero-roles.js';
import {ProceduralActionAnimator} from './map-procedural-action-animator.js';

const motion=new ProceduralActionAnimator(), project=(x,y)=>[24*(x+y),12*(y-x)];
const origin={x:0,y:0},target={x:4,y:0};
for(const clip of ['sweep','draw','invoke','aim','guard','leap','backstep','drink']){
  const action={clip,time:0,releaseAt:200,impactAt:260,lock:620,origin,target};
  for(let time=0;time<action.lock;time+=13){
    const offset=motion.sample(time,action,project);
    assert.deepEqual(Object.keys(offset),['offsetX','offsetY']);
    assert.ok(Object.values(offset).every(value=>Number.isFinite(value)&&Math.abs(value)<=(clip==='leap'?26:10)));
  }
  assert.equal(motion.sample(10,action,project,false,true),null);
}

const old=await readFile(new URL('./玄潮群島-十一職技能試玩.html',import.meta.url),'utf8');
const embedded=/<script type="module" src="data:text\/javascript;base64,([^"]+)"/.exec(old)[1];
const main=Buffer.from(embedded,'base64').toString('utf8');
const oldRenderer=main.split('\n').find(line=>line.startsWith('import')&&line.includes('loadHeroArt')&&line.includes('paintHero'));
const referenceUrl=/data:text\/javascript;base64,[\w+/=]+/.exec(oldRenderer)[0];
const referenceAtlas=/data-hero-art="data:image\/webp;base64,([^"]+)"/.exec(old)[1];
assert.ok(referenceAtlas);
assert.deepEqual(await readFile(new URL('./world-heroes.webp',import.meta.url)),Buffer.from(referenceAtlas,'base64'));

const bundled='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright';
const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??bundled);
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.context().setOffline(true);
  await page.goto(new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href);
  await page.locator('#title-start').waitFor();
  const result=await page.evaluate(async({referenceUrl,roles,proof})=>{
    const before=await import(referenceUrl);
    const after=await import('@xuanchao/map-hero-art.js');
    await before.loadHeroArt(document.body.dataset.heroArt,roles.length);
    const {setLowPowerEffects}=await import('@xuanchao/map-vfx-drawing.js');
    const {rageForms}=await import('@xuanchao/map-rage-awakening.js');
    const rageArt=await import('@xuanchao/map-rage-art.js');
    await rageArt.loadRageArt(document.body.dataset.rageRelicsArt,document.body.dataset.rageSpiritsArt,document.body.dataset.rageAvatarsArt);
    const samurai=roles.find(role=>role.id==='samurai');
    const samples=[['idle',0],['walk',2],['walk',5],['attack',1],['attack',4],['skill',2],['skill',5]];
    const createContext=(w,h)=>{
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      return canvas.getContext('2d',{willReadFrequently:true});
    };
    const old=createContext(170,132), current=createContext(170,132);
    const ellipse=old.ellipse;
    old.ellipse=()=>{}; // The archived renderer has no switch for its baked-in ground shadow.
    let matches=0;
    for(const role of roles.filter(role=>role!==samurai))for(let heading=0;heading<64;heading+=8)for(const [action,frame] of samples){
      const opts={facing:heading,action,frame,marker:false,shadow:false};
      old.clearRect(0,0,170,132);current.clearRect(0,0,170,132);
      before.paintHero(old,role,85,108,opts);
      after.paintHero(current,role,85,108,opts);
      const pixels=old.getImageData(0,0,170,132).data;
      const actual=current.getImageData(0,0,170,132).data;
      if(!pixels.some((value,i)=>i%4===3&&value>0)||!pixels.every((value,i)=>value===actual[i]))
        throw Error('Archived pixels differ: '+[role.id,heading,action,frame].join(' / '));
      matches++;
    }
    const directed=new Set();
    const render=(options={})=>{
      current.clearRect(0,0,170,132);
      after.paintHero(current,samurai,85,108,{marker:false,shadow:false,scale:1/.93,reduced:true,samuraiEffects:false,...options});
      return current.getImageData(0,0,170,132).data;
    };
    for(let facing=0;facing<64;facing+=8){
      const sample=render({facing});
      directed.add(current.canvas.toDataURL());
      if(sample.filter((value,i)=>i%4===3&&value>100).length<1000)throw Error('Missing Sengoku cel '+facing);
    }
    if(directed.size!==8||after.heroAtlas(samurai).width!==1152)throw Error('Sengoku atlas must provide eight unique views');
    old.ellipse=ellipse;

    const plain=render({facing:8});
    const equipped=render({facing:8,appearance:{body:{tier:5},head:{tier:5},feet:{tier:5}}});
    const colorChanges=equipped.filter((v,i)=>i%4!==3&&Math.abs(v-plain[i])>2).length;
    const maskChanges=equipped.filter((v,i)=>i%4===3&&Math.abs(v-plain[i])>1).length;
    if(colorChanges<50||maskChanges)throw Error('Sengoku armor RGB/alpha differences: '+colorChanges+'/'+maskChanges);
    const awake=render({facing:8,rage:rageForms.samurai});
    if(!awake.some((v,i)=>v!==plain[i]))throw Error('Shura mask and rim are missing');
    const attacked=render({facing:8,action:'attack',frame:3});
    if(!attacked.some((v,i)=>i%4===3&&v>0&&plain[i]===0))throw Error('Drawn katana missing');
    const art=createContext(300,210);
    const spirit=(action,frame)=>{
      art.clearRect(0,0,300,210);
      rageArt.paintRageAdornment(art,rageForms.samurai,150,177,900,{action,frame});
      return art.canvas.toDataURL();
    };
    if(spirit('idle',0)===spirit('skill',2))throw Error('Shura arms did not follow skill animation');
    const embers=(low)=>{
      setLowPowerEffects(current,low);
      current.clearRect(0,0,170,132);
      after.paintHero(current,samurai,85,108,{facing:8,marker:false,shadow:false,time:173});
      return current.canvas.toDataURL();
    };
    if(embers(true)===embers(false))throw Error('Low-power ember density did not change');

    const trace=[],draw=current.drawImage;
    current.drawImage=function(image,...args){
      const {a,b,c,d,e,f}=this.getTransform();
      if(args.length===8&&args[2]===144&&args[3]===112)
        trace.push({a,b,c,d,e,f,width:args[6],height:args[7],atlas:image===after.heroAtlas()||image===after.heroAtlas(samurai)});
      draw.apply(this,[image,...args]);
    };
    for(const role of roles)for(const facing of [8,24]){
      after.paintHero(current,role,84,111,{facing,action:'skill',frame:3,marker:false,shadow:false,
        pose:{offsetX:4,offsetY:-2,sx:2,sy:.5,skew:2,rotation:.9,dx:800,dy:800},gait:{bob:1,lean:.4,twist:2}});
      const draw=trace.at(-1);
      if(!draw.atlas||draw.a!==(role!==samurai&&facing===24?-1:1)||draw.b!==0||draw.c!==0||draw.d!==1||draw.e!==88||draw.f!==108||
        Math.abs(draw.width/draw.height-144/112)>1e-9)throw Error('Renderer transformed the body: '+JSON.stringify(draw));
    }

    const appearance={body:{metal:'#385579',cloth:'#203d55'},main:{glow:{color:'#c05ecf',highlight:'#fff7e5',gain:.8,tier:3}}};
    const armorRole=roles.find(role=>role.id==='knight');
    after.paintHero(current,armorRole,84,111,{facing:24,appearance});
    after.paintHero(current,armorRole,84,111,{facing:24,appearance,hit:{flash:true,x:1}});
    for(const draw of trace.slice(-2)){
      if(draw.a!==-1||draw.b!==0||draw.c!==0||draw.d!==1||Math.abs(draw.width/draw.height-144/112)>1e-9)
        throw Error('Armor or hit flash transformed the body');
    }

    if(!proof)return {matches,tracked:trace.length};
    const board=createContext(768,1064), titleFont='"Microsoft JhengHei",sans-serif';
    board.fillStyle='#101b1c';board.fillRect(0,0,768,1064);
    board.fillStyle='#eeddba';board.font='bold 24px '+titleFont;board.fillText('刃與咒｜十一職外觀核對',22,36);
    board.fillStyle='#b6c5bd';board.font='14px '+titleFont;board.fillText('舊版圖集與修復後，同一角度對照',22,59);
    for(const [i,role] of roles.entries()){
      const x=17+(i%2)*369,y=74+Math.floor(i/2)*162;
      board.fillStyle='#1a292a';board.fillRect(x,y,352,149);
      board.strokeStyle='#44514b';board.strokeRect(x+.5,y+.5,351,148);
      board.fillStyle='#f2dbad';board.font='bold 16px '+titleFont;board.fillText(role.name,x+10,y+23);
      const frames=[[before,'舊版待機','idle',0],[after,'修復待機','idle',0],[after,'修復普攻','attack',2]];
      frames.forEach(([renderer,label,action,frame],col)=>{
        board.save();
        const left=x+col*117, cx=left+58;
        board.beginPath();board.rect(left+1,y+26,116,107);board.clip();
        const spriteX=role.id==='greatsword'&&action==='attack'?cx-11:cx;
        renderer.paintHero(board,role,spriteX,y+123,{action,frame,marker:false,scale:1.05});
        board.restore();
        board.fillStyle='#b8d1c8';board.font='12px '+titleFont;board.textAlign='center';
        board.fillText(label,cx,y+142);board.textAlign='left';
      });
    }
    return {matches,tracked:trace.length,proof:board.canvas.toDataURL().split(',')[1]};
  },{referenceUrl,roles:heroRoles,proof:process.argv.includes('--proof')});
  assert.equal(result.matches,560);
  assert.equal(result.tracked,24);
  assert.deepEqual(errors,[]);
  if(result.proof)await writeFile(new URL('../刃與咒-十一職外觀核對.png',import.meta.url),Buffer.from(result.proof,'base64'));
  console.log('560 archived comparisons match. Sengoku eight-way art, equipment tint, katana, Shura animation and low-power embers verified.');
}finally{await browser.close();}

