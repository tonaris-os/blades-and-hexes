import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { assetFiles } from './build-assets.mjs';

const entry = new URL('./index.html', import.meta.url);
const style = new URL('./map-preview.css', entry);
const output = new URL('./玄潮群島-地圖試玩.html', entry);
const valleyOutput = new URL('./玄潮群島-稜水谷試玩.html', entry);
const heroOutput = new URL('./玄潮群島-十一職成長試玩.html', entry);
const heroOnly=process.argv.includes('--hero'),worldOnly=process.argv.includes('--world');
const lobbyOnly=process.argv.includes('--lobby');
const lobbyOutput=new URL('./玄潮群島-角色大廳試玩.html',entry);
const worldOutput=new URL('./玄潮群島-世界探索試玩.html',entry);
const monsterOutput = new URL('./玄潮群島-怪物試玩.html', entry);
const lootOutput = new URL('./玄潮群島-掉寶試玩.html', entry);
const shopOutput = new URL('./玄潮群島-NPC商店試玩.html', entry);
const priceOutput = new URL('./玄潮群島-商店比價試玩.html', entry);
const buybackOutput = new URL('./玄潮群島-NPC買賣試玩.html', entry);
const teleportOutput = new URL('./玄潮群島-城鎮傳送試玩.html', entry);
const warehouseOutput = new URL('./玄潮群島-倉庫試玩.html', entry);
const bookmarkOutput = new URL('./玄潮群島-記憶傳送試玩.html', entry);
const scrollOutput = new URL('./玄潮群島-卷軸試玩.html', entry);
const bossOutput = new URL('./玄潮群島-首領試玩.html', entry);

const moduleImports = {};
async function inlineModule(file) {
  const name = '@xuanchao/' + file.pathname.split('/').at(-1);
  if (Object.hasOwn(moduleImports, name)) return name;
  moduleImports[name] = '';
  let code = await readFile(file, 'utf8');
  for (const match of code.matchAll(/\bfrom '([.][/][^']+)'/g)) {
    const dependency = await inlineModule(new URL(match[1], file));
    code = code.replace(match[0], "from '" + dependency + "'");
  }
  moduleImports[name] = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  return name;
}

const [template, css, script, ...assets] = await Promise.all([
  readFile(entry, 'utf8'), readFile(style, 'utf8'),
  inlineModule(new URL('./map-preview.js', entry)),
  ...assetFiles.map(([, path]) => readFile(new URL(path, entry))),
]);
const artwork = assetFiles.map(([name, , format = 'png'], index) =>
  `data-${name}-art="data:image/${format};base64,${assets[index].toString('base64')}"`).join(' ');
const page = template
  .replace('<link rel="stylesheet" href="./map-preview.css">', '<style>\n' + css + '\n</style>')
  .replace('<script type="module" src="./map-preview.js"></script>',
    '<script type="importmap">' + JSON.stringify({imports:moduleImports}) + '</script>\n' +
    '<script type="module">import ' + JSON.stringify(script) + ';</script>');
// The preview paths stay stable so existing file-based browser saves can still be opened.
function preview(label, attributes=''){
  return page.replace('</title>',' · '+label+'</title>')
    .replace('<body>', '<body '+(attributes?attributes+' ':'')+artwork+'>');
}

const lobby=()=>[lobbyOutput,preview('角色大廳')];
const hero=()=>[heroOutput,preview('十一職技能冊試玩','data-hero-trial="true" data-start-region="zone-01-field-5"')];
const world=()=>[worldOutput,preview('五境探索','data-hero-trial="true" data-start-region="core-harbor"')];
const field='data-start-region="zone-01-field-5"';
let outputs;
if(lobbyOnly)outputs=[lobby()];
else if(worldOnly)outputs=[world()];
else if(heroOnly)outputs=[hero()];
else outputs=[
  [output,preview('地圖試玩')],
  lobby(),hero(),world(),
  [valleyOutput,preview('稜水谷','data-start-region="zone-05-field-5"')],
  [monsterOutput,preview('怪物試玩',field)],
  [bossOutput,preview('首領試玩',field+' data-start-near-boss="true"')],
  [lootOutput,preview('掉寶試玩',field)],
  [shopOutput,preview('NPC 商店試玩','data-shop-trial="true"')],
  [priceOutput,preview('商店比價試玩','data-shop-trial="prices"')],
  [buybackOutput,preview('NPC 買賣試玩','data-shop-trial="buyback"')],
  [warehouseOutput,preview('倉庫試玩','data-warehouse-trial="true"')],
  [teleportOutput,preview('城鎮傳送試玩','data-teleport-trial="true"')],
  [scrollOutput,preview('移動卷軸試玩','data-scroll-trial="true" '+field)],
  [bookmarkOutput,preview('記憶傳送試玩','data-bookmark-trial="true" '+field)],
];
for(const [file,html] of outputs){
  await writeFile(file,html);
  console.log(fileURLToPath(file));
}
