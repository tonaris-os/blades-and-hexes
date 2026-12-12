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
  const result=await page.evaluate(async({referenceUrl,roles,authoredRows,proof})=>{
    const before=await import(referenceUrl);
    const after=await import('@xuanchao/map-hero-art.js');
    await before.loadHeroArt(document.body.dataset.heroArt,authoredRows);
    const {setLowPowerEffects}=await import('@xuanchao/map-vfx-drawing.js');
    const {rageForms}=await import('@xuanchao/map-rage-awakening.js');
    const rageArt=await import('@xuanchao/map-rage-art.js');
    await rageArt.loadRageArt(document.body.dataset.rageRelicsArt,document.body.dataset.rageSpiritsArt,document.body.dataset.rageAvatarsArt);
    const samurai=roles.find(role=>role.id==='samurai'),knight=roles.find(role=>role.id==='knight');
    const samples=[['idle',0],['walk',2],['walk',5],['attack',1],['attack',4],['skill',2],['skill',5]];
    const createContext=(w,h)=>{
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      return canvas.getContext('2d',{willReadFrequently:true});
    };
    const old=createContext(170,132), current=createContext(170,132);
    const ellipse=old.ellipse;
    old.ellipse=()=>{}; // The archived renderer has no switch for its baked-in ground shadow.
    let matches=0;
    for(const role of roles.filter(role=>role.id==='taoist'||role.id==='hexer'))for(let heading=0;heading<64;heading+=8)for(const [action,frame] of samples){
      const opts={facing:heading,action,frame,marker:false,shadow:false};
      old.clearRect(0,0,170,132);current.clearRect(0,0,170,132);
      before.paintHero(old,role,85,108,{...opts,scale:role.bodyScale});
      after.paintHero(current,role,85,108,opts);
      const pixels=old.getImageData(0,0,170,132).data;
      const actual=current.getImageData(0,0,170,132).data;
      if(!pixels.some((value,i)=>i%4===3&&value>0)||!pixels.every((value,i)=>value===actual[i]))
        throw Error('Archived pixels differ: '+[role.id,heading,action,frame,pixels.findIndex((value,i)=>value!==actual[i])].join(' / '));
      matches++;
    }
    const directed=new Set();
    const render=(options={})=>{
      current.clearRect(0,0,170,132);
      after.paintHero(current,samurai,85,108,{marker:false,shadow:false,scale:1/(.93*samurai.bodyScale),reduced:true,samuraiEffects:false,...options});
      return current.getImageData(0,0,170,132).data;
    };
    for(let facing=0;facing<64;facing+=8){
      const sample=render({facing});
      directed.add(current.canvas.toDataURL());
      if(sample.filter((value,i)=>i%4===3&&value>100).length<1000)throw Error('Missing Sengoku cel '+facing);
    }
    if(directed.size!==8||after.heroAtlas(samurai).width!==1152)throw Error('Sengoku atlas must provide eight unique views');
    const shields=new Set();
    for(let facing=0;facing<64;facing+=8){
      current.clearRect(0,0,170,132);
      after.paintHero(current,knight,85,108,{facing,marker:false,shadow:false,scale:1/(.93*knight.bodyScale)});
      shields.add(current.canvas.toDataURL());
      if(current.getImageData(0,0,170,132).data.filter((value,i)=>i%4===3&&value>100).length<1600)
        throw Error('Missing tower knight cel '+facing);
    }
    if(shields.size!==8||after.heroAtlas(knight).width!==1152)throw Error('Knight atlas must provide eight distinct shield-side views');
    const horseContext=createContext(220,205), layers=[];
    const drawLayer=horseContext.drawImage.bind(horseContext);
    horseContext.drawImage=(image,...args)=>{
      if(args.length===8&&image.naturalWidth)layers.push([image.naturalWidth,horseContext.getTransform().f]);
      drawLayer(image,...args);
    };
    const seat=time=>{
      layers.length=0;
      after.paintHero(horseContext,knight,110,172,{time,facing:8,action:'walk',rage:rageForms.knight});
      if(layers.map(([width])=>width).join(',')!=='768,768,1152,768,1152')
        throw Error('Tower knight is missing the saddle or shield layer');
      if(layers[3][1]!==layers[1][1]||layers[4][1]!==layers[2][1])
        throw Error('Warhorse or tower shield bob is misaligned');
      return layers[2][1]-layers[1][1];
    };
    if(Math.abs(seat(100)-seat(210))>.01)throw Error('Tower knight changed saddle height during the walk cycle');
    old.ellipse=ellipse;


    const armament=new Set();
    const currentStroke=current.stroke.bind(current);
    current.stroke=(...args)=>{armament.add(current.strokeStyle);currentStroke(...args);};
    for(let facing=0;facing<64;facing+=8){
      armament.clear();
      render({facing,action:'idle'});
      if(!armament.has('#ff3b5c')||!armament.has('#9d4edd'))throw Error('Both hands must hold blades in heading '+facing);
      const basicCels=new Set();
      for(const bladeBeat of ['right','left','cross']){
        render({facing,action:'attack',frame:3,bladeBeat});
        basicCels.add(current.canvas.toDataURL());
      }
      if(basicCels.size!==3)throw Error('Right cut, left cut and cross-cut must differ in heading '+facing);
    }
    current.stroke=currentStroke;

    const plain=render({facing:8,samuraiWeapons:false});
    const equipped=render({facing:8,samuraiWeapons:false,appearance:{body:{tier:5},head:{tier:5},feet:{tier:5}}});
    const gearIcons=await import('@xuanchao/map-gear-icons.js');
    const {gearTemplate,equipmentSet,EquipmentGenerator}=await import('@xuanchao/map-equipment-system.js');
    const {equipmentAppearance}=await import('@xuanchao/map-equipment-appearance.js');
    const bladeIds=['gear_t6_samurai_pve_weapon_samurai','gear_t6_samurai_pve_offhand_samurai'];
    const iconContext=createContext(96,96);
    const icons=bladeIds.map(id=>{
      iconContext.clearRect(0,0,96,96);
      if(!gearIcons.paintGearIcon(iconContext,id,4,4,88))throw Error('Missing weapon icon '+id);
      return iconContext.canvas.toDataURL();
    });
    if(new Set(icons).size!==2||gearIcons.gearIconKey(gearTemplate(bladeIds[1]))!=='wakizashi')
      throw Error('The two weapon icons must be distinct');
    const axes=['gear_t6_berserker_pve_weapon_berserker','gear_t6_berserker_pve_offhand_berserker'];
    const axeIcons=axes.map(id=>{
      iconContext.clearRect(0,0,96,96);
      if(!gearIcons.paintGearIcon(iconContext,id,4,4,88))throw Error('Missing axe icon '+id);
      return iconContext.canvas.toDataURL();
    });
    if(new Set(axeIcons).size!==2||gearIcons.gearIconKey(gearTemplate(axes[1]))!=='frostAxe')
      throw Error('The axe icons must have distinct styling');
    for(const route of ['pve','pvp']){
      const set=equipmentSet('t6_samurai_'+route);
      const gear=Object.fromEntries(set.parts.map(id=>[gearTemplate(id).slot,EquipmentGenerator.generate(id,60,'mythic',{role:'samurai'})]));
      const seven=equipmentAppearance(gear,'samurai');
      const six=equipmentAppearance({...gear,offhand:null},'samurai');
      if(!seven.dualBlades||six.dualBlades||!six.polymorph)throw Error('Invalid dual blade glow state');
      for(const facing of [0,8,16,24,32,40,48,56]){
        const pair=render({facing,appearance:seven}), single=render({facing,appearance:six});
        if(!pair.some((value,index)=>value!==single[index]))throw Error('Missing paired mythic glow at '+route+' '+facing);
      }
    }
    const colorChanges=equipped.filter((v,i)=>i%4!==3&&Math.abs(v-plain[i])>2).length;
    const maskChanges=equipped.filter((v,i)=>i%4===3&&Math.abs(v-plain[i])>1).length;
    if(colorChanges<50||maskChanges)throw Error('Sengoku armor RGB/alpha differences: '+colorChanges+'/'+maskChanges);
    const awake=render({facing:8,samuraiWeapons:false,rage:rageForms.samurai});
    if(!awake.some((v,i)=>v!==plain[i]))throw Error('Shura scarlet eyes and rim are missing');
    const attacked=render({facing:8,action:'attack',frame:3});
    if(!attacked.some((v,i)=>i%4===3&&v>0&&plain[i]===0))throw Error('Drawn katanas missing');

    const art=createContext(300,260);
    let nakedBladeStroke=0, redWave=false, violetWave=false;
    const stroke=art.stroke.bind(art);
    art.stroke=(...args)=>{if(art.strokeStyle==='#ff6b73')nakedBladeStroke++;stroke(...args);};
    const fill=art.fill.bind(art);
    art.fill=(...args)=>{redWave||=art.fillStyle==='#df3b59';violetWave||=art.fillStyle==='#9d4edd';fill(...args);};
    const spirit=options=>{
      art.clearRect(0,0,300,260);
      rageArt.paintRageAdornment(art,rageForms.samurai,150,205,900,options);
      return art.canvas.toDataURL();
    };
    const aura=spirit({action:'idle',frame:0});
    const waves=spirit({layer:'front',action:'attack',frame:2});
    if(aura===waves||nakedBladeStroke||!redWave||!violetWave)throw Error('Shura must have an aura and paired crescents without a humanoid rig');
    const sigil=time=>{
      art.clearRect(0,0,300,260);
      rageArt.paintRageGround(art,rageForms.samurai,150,205,time);
      return art.canvas.toDataURL();
    };
    if(sigil(900)===sigil(1800))throw Error('Shura sigil must rotate');
    const embers=(low)=>{
      setLowPowerEffects(current,low);
      current.clearRect(0,0,170,132);
      after.paintHero(current,samurai,85,108,{facing:8,marker:false,shadow:false,time:173});
      return current.canvas.toDataURL();
    };
    if(embers(true)===embers(false))throw Error('Low-power ember density did not change');


    const {hasReforgedHero}=await import('@xuanchao/map-reforged-hero-art.js');
    const {heroBodyScale,heroLabelHeight,summonBodyScales}=await import('@xuanchao/map-hero-roles.js');
    const {ancientHeroes}=await import('@xuanchao/map-ancient-heroes.js');
    const {paintSpiritFamiliar,summonLabelHeight}=await import('@xuanchao/map-support-fx.js');
    const {paintKuman,loadKumanArt}=await import('@xuanchao/map-kuman-thong-art.js');
    const {paintTaoistJiangshi}=await import('@xuanchao/map-taoist-jiangshi-art.js');
    await Promise.all([loadKumanArt(document.body.dataset.kumanArt),after.loadTaoistJiangshiArt(document.body.dataset.taoistJiangshiArt)]);
    const preview=createContext(340,215);
    const procedural=role=>role.id==='jester'||hasReforgedHero(role.id);
    const newRoles=roles.filter(procedural);
    const expectedScale={greatsword:1.15,berserker:1.15,knight:1.14,samurai:1.02,priest:1.02,taoist:1.02,
      hexer:1,ninja:.92,archer:.94,alchemist:.94,mage:.93,jester:.96};
    for(const role of roles)
      if(heroBodyScale(role)!==expectedScale[role.id]||heroLabelHeight(role)<70)throw Error('Incorrect body scale for '+role.id);
    function painted(role,options){
      preview.clearRect(0,0,340,215);
      after.paintHero(preview,role,170,170,{shadow:false,marker:false,facing:0,reduced:true,...options});
      return preview.canvas.toDataURL();
    }
    const occupancy=()=>preview.getImageData(0,0,340,215).data.filter((value,index)=>index%4===3&&value>110).length;
    let modernCels=0;
    for(const role of newRoles){
      const directions=new Set();
      for(let facing=0;facing<64;facing+=8){
        const idle=painted(role,{facing,action:'idle',frame:0});
        directions.add(idle);
        if(occupancy()<650)throw Error('Incomplete silhouette '+role.id+' heading '+facing);
        for(const action of ['attack','skill','walk']){
          const actionFrame=painted(role,{facing,action,frame:2});
          if(occupancy()<600||actionFrame===idle)throw Error('Missing action '+role.id+' / '+facing+' / '+action);
        }
        modernCels+=4;
      }
      if(directions.size!==8)throw Error('Expected eight unique turns for '+role.id);
      if(painted(role,{appearance:{body:{tier:5,metal:'#307f94',cloth:'#285795'},main:{glow:{color:'#fa7659'}}}})===painted(role,{}))
        throw Error('Gear color is missing for '+role.id);
    }
    const refRole=id=>roles.find(role=>role.id===id);
    const axeHero=refRole('berserker');
    for(let facing=0;facing<64;facing+=8){
      const swings=['axeLeft','axeRight','axeCross'].map(bladeBeat=>painted(axeHero,{facing,action:'attack',frame:4,bladeBeat}));
      const steps=[0,1,2,3,4,5].map(frame=>painted(axeHero,{facing,action:'walk',frame}));
      if(new Set(swings).size!==3||new Set(steps).size<5)throw Error('Berserker axe or step poses are too similar at '+facing);
    }
    const tactical=refRole('greatsword');
    for(let facing=0;facing<64;facing+=8){
      const stored=painted(tactical,{facing}),guard=painted(tactical,{facing,readyStance:true});
      if(stored===guard)throw Error('Greatsword did not shift from back carry into two-handed guard at '+facing);
      const swings=['sweep','rise','chop'].map(bladeBeat=>painted(tactical,{facing,action:'attack',frame:4,bladeBeat}));
      if(new Set(swings).size!==3)throw Error('Greatsword swing poses are too similar at '+facing);
    }
    for(const [id,action] of [['ninja','walk'],['mage','idle'],['priest','walk']]){
      const role=refRole(id),settings={action,time:437,reduced:false};
      const ambient=painted(role,settings);
      setLowPowerEffects(preview,true);
      if(painted(role,settings)===ambient||occupancy()<650)throw Error('Low power mode failed for '+id);
      setLowPowerEffects(preview,false);
    }
    const pet={aim:{x:1,y:0},orbit:0,slot:0,born:0,moving:true,attackAt:-Infinity};
    const petSignatures=new Set();
    for(const kind of ['imp','familiar','jiangshi','kuman']){
      preview.clearRect(0,0,340,215);
      if(kind==='jiangshi')paintTaoistJiangshi(preview,pet,170,170,1100,{reduced:true});
      else if(kind==='kuman')paintKuman(preview,pet,170,170,1100,{reduced:true});
      else paintSpiritFamiliar(preview,pet,170,170,1100,kind,{lowPower:true});
      petSignatures.add(preview.canvas.toDataURL());
      if(occupancy()<90||summonLabelHeight(kind,4)<=summonLabelHeight(kind))throw Error('Missing summon silhouette or height '+kind);
    }
    if(petSignatures.size!==4)throw Error('Summons must have four distinguishable silhouettes');
    if(ancientHeroes.length!==200||ancientHeroes.some(hero=>!refRole(hero.role)))throw Error('Missing Ancient hero role');
    for(const role of roles){
      if(painted(role,{ancient:true,scale:summonBodyScales.ancient})===painted(role,{scale:summonBodyScales.ancient}))
        throw Error('Ancient hero mantle is missing for '+role.id);
    }
    const spans=[];
    const drawPreview=preview.drawImage.bind(preview);
    preview.drawImage=(source,...args)=>{if(args.length===4&&source.width===64&&source.height===32)spans.push(args[2]);drawPreview(source,...args);};
    for(const role of [refRole('ninja'),refRole('knight'),refRole('berserker')])painted(role,{shadow:true});
    if(spans.length!==3||!(spans[0]<spans[1]&&spans[1]<spans[2]))throw Error('Body scale did not reach contact shadows');

    const trace=[],draw=current.drawImage;
    current.drawImage=function(image,...args){
      const {a,b,c,d,e,f}=this.getTransform();
      if(args.length===8&&args[2]===144&&args[3]===112)
        trace.push({a,b,c,d,e,f,width:args[6],height:args[7],atlas:image===after.heroAtlas()||image===after.heroAtlas(samurai)||image===after.heroAtlas(knight)});
      draw.apply(this,[image,...args]);
    };
    for(const role of roles.filter(role=>!procedural(role)))for(const facing of [8,24]){
      after.paintHero(current,role,84,111,{facing,action:'skill',frame:3,marker:false,shadow:false,
        scale:1/role.bodyScale,pose:{offsetX:4,offsetY:-2,sx:2,sy:.5,skew:2,rotation:.9,dx:800,dy:800},gait:{bob:1,lean:.4,twist:2}});
      const draw=trace.at(-1);
      if(!draw.atlas||draw.a!==(role!==samurai&&role!==knight&&facing===24?-1:1)||draw.b!==0||draw.c!==0||draw.d!==1||draw.e!==88||draw.f!==108||
        Math.abs(draw.width/draw.height-144/112)>1e-9)throw Error('Renderer transformed the body: '+JSON.stringify(draw));
    }

    const appearance={body:{metal:'#385579',cloth:'#203d55'},main:{glow:{color:'#c05ecf',highlight:'#fff7e5',gain:.8,tier:3}}};
    const armorRole=roles.find(role=>role.id==='knight');
    after.paintHero(current,armorRole,84,111,{facing:24,appearance});
    after.paintHero(current,armorRole,84,111,{facing:24,appearance,hit:{flash:true,x:1}});
    for(const draw of trace.slice(-2)){
      if(draw.a!==1||draw.b!==0||draw.c!==0||draw.d!==1||Math.abs(draw.width/draw.height-144/112)>1e-9)
        throw Error('Armor or hit flash transformed the body');
    }

    if(!proof)return {matches,modernCels,tracked:trace.length};
    const board=createContext(768,1064), titleFont='"Microsoft JhengHei",sans-serif';
    board.fillStyle='#101b1c';board.fillRect(0,0,768,1064);
    board.fillStyle='#eeddba';board.font='bold 24px '+titleFont;board.fillText('刃與咒｜十一職外觀核對',22,36);
    board.fillStyle='#b6c5bd';board.font='14px '+titleFont;board.fillText('原版圖集與新版造型，同一角度對照',22,59);
    for(const [i,role] of roles.entries()){
      const x=17+(i%2)*369,y=74+Math.floor(i/2)*162;
      board.fillStyle='#1a292a';board.fillRect(x,y,352,149);
      board.strokeStyle='#44514b';board.strokeRect(x+.5,y+.5,351,148);
      board.fillStyle='#f2dbad';board.font='bold 16px '+titleFont;board.fillText(role.name,x+10,y+23);
      const frames=[[before,'舊版待機','idle',0],[after,'新版待機','idle',0],[after,'新版普攻','attack',2]];
      frames.forEach(([renderer,label,action,frame],col)=>{
        board.save();
        const left=x+col*117, cx=left+58;
        board.beginPath();board.rect(left+1,y+26,116,107);board.clip();
        const spriteX=role.id==='greatsword'&&action==='attack'?cx-11:cx;
        if(renderer!==before||role.row<authoredRows)renderer.paintHero(board,role,spriteX,y+123,{action,frame,marker:false,scale:1.05});
        board.restore();
        board.fillStyle='#b8d1c8';board.font='12px '+titleFont;board.textAlign='center';
        board.fillText(label,cx,y+142);board.textAlign='left';
      });
    }
    return {matches,modernCels,tracked:trace.length,proof:board.canvas.toDataURL().split(',')[1]};
  },{referenceUrl,roles:heroRoles,authoredRows:11,proof:process.argv.includes('--proof')});
  assert.equal(result.matches,112);
  assert.equal(result.modernCels,256);
  assert.equal(result.tracked,10);
  assert.deepEqual(errors,[]);
  if(result.proof)await writeFile(process.env.XUANCHAO_HERO_PROOF??new URL('../刃與咒-十一職外觀核對.png',import.meta.url),Buffer.from(result.proof,'base64'));
  console.log('112 archived comparisons, 256 new eight-way action cels, four summon silhouettes, Ancient mantles, scale, Shura and low-power effects verified.');
}finally{await browser.close();}

