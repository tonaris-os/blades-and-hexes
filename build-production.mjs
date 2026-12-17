import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {lstat,mkdir,readFile,readdir,realpath,rm,writeFile} from 'node:fs/promises';
import {dirname,join,posix} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assetFiles} from './build-assets.mjs';

const root=await realpath(dirname(fileURLToPath(import.meta.url)));
const input=new Map();
const directories=new Map();

async function readExact(name,usedBy=name){
  if(input.has(name))return input.get(name);
  let directory=root;
  const parts=name.split('/');
  for(const [index,part] of parts.entries()){
    if(!part||part==='.'||part==='..')throw Error(usedBy+' has an invalid project path: '+name);
    if(!directories.has(directory))directories.set(directory,await readdir(directory,{withFileTypes:true}));
    const entries=directories.get(directory);
    const match=entries.find(entry=>entry.name===part);
    if(!match){
      const similar=entries.find(entry=>entry.name.toLowerCase()===part.toLowerCase());
      throw Error(usedBy+' references '+name+(similar?' with the wrong case: '+similar.name:' (file missing)'));
    }
    const expectsDirectory=index<parts.length-1;
    if(expectsDirectory?!match.isDirectory():!match.isFile())throw Error(usedBy+' references an invalid input: '+name);
    directory=join(directory,part);
  }
  const contents=await readFile(directory);
  input.set(name,contents);
  return contents;
}

const localMachine=/(?:\b[A-Za-z]:[\\/](?=[^\s/])|file:\/\/|(?:^|["'(\s])\/(?:Users|home)\/)/im;
const pathsInCode=/(["'])(\.{1,2}\/[^"'\r\n]+?\.(?:webp|png|jpe?g|gif|svg|avif|ico|woff2?|mp3|wav|ogg|opus|m4a|mp4|webm|json|webmanifest|css))\1/gi;
const importPath=/^[\t ]*(?:import[\t ]+(?:[^"'`;]*?\bfrom\s+)?|export[\t ]+(?:\{[^}]*\}|\*(?:\s+as\s+\w+)?)\s+from\s+)(["'])([^"'\r\n]+)\1/gm;
const dynamicImport=/(?<![\w.])import\s*\(\s*(["'])([^"'\r\n]+)\1/g;

const browserAssets=new Set();
const modules=new Set();

function resolveReference(owner,reference){
  if(reference.includes('\\'))throw Error(owner+' has a non-portable URL: '+reference);
  const clean=reference.split(/[?#]/,1)[0];
  const name=clean.startsWith('/')?clean.slice(1):posix.join(posix.dirname(owner),clean);
  if(name.startsWith('../')||name==='..')throw Error(owner+' refers outside the project: '+reference);
  return name;
}

async function addBrowserAsset(name,usedBy){
  await readExact(name,usedBy);
  browserAssets.add(name);
}

async function collectModule(name,usedBy){
  if(modules.has(name))return;
  const source=(await readExact(name,usedBy)).toString('utf8');
  if(localMachine.test(source))throw Error(name+' contains a machine-local path');
  modules.add(name);
  for(const match of [...source.matchAll(importPath),...source.matchAll(dynamicImport)]){
    const reference=match[2];
    if(!reference.startsWith('.'))throw Error(name+' contains a browser import without a relative URL: '+reference);
    await collectModule(resolveReference(name,reference),name);
  }
  for(const [, ,reference] of source.matchAll(pathsInCode))
    await addBrowserAsset(resolveReference(name,reference),name);
}

const index=(await readExact('index.html')).toString('utf8');
const htmlLinks=[...index.matchAll(/\b(?:src|href)="(\.[^"]+)"/g)].map(match=>match[1]);
const stylesheets=new Set(htmlLinks.filter(file=>file.endsWith('.css')).map(file=>resolveReference('index.html',file)));
const workerTemplate=(await readExact('service-worker.js')).toString('utf8');
const manifest=JSON.parse(await readExact('manifest.webmanifest'));
const iconFiles=[...new Set([...manifest.icons.map(icon=>icon.src.slice(1)),'pwa-icons/apple-touch-icon.png'])];

for(const [name,source] of [['index.html',index],['service-worker.js',workerTemplate]])
  if(localMachine.test(source))throw Error(name+' contains a machine-local path');
for(const file of htmlLinks)if(file!=='./')await readExact(resolveReference('index.html',file),'index.html');
for(const name of stylesheets){
  const source=input.get(name).toString('utf8');
  if(localMachine.test(source))throw Error(name+' contains a machine-local path');
  for(const [,doubleQuoted,singleQuoted,bare] of source.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"'()\s]+))\s*\)/g)){
    const url=(doubleQuoted??singleQuoted??bare).trim();
    if(url.startsWith('#')||url.startsWith('data:'))continue;
    if(/^[a-z]+:/i.test(url)||url.startsWith('//'))throw Error(name+' depends on an external asset: '+url);
    await addBrowserAsset(resolveReference(name,url),name);
  }
}
for(const icon of iconFiles)await readExact(icon,'manifest.webmanifest');
await collectModule('map-preview.js','index.html');
await collectModule('register-pwa.js','index.html');
for(const [key,reference] of assetFiles)
  await addBrowserAsset(resolveReference('index.html',reference),'asset registry / '+key);

for(const name of [...modules,'service-worker.js']){
  const result=spawnSync(process.execPath,['--check',join(root,name)],{encoding:'utf8'});
  if(result.status!==0)throw Error('JavaScript syntax validation failed: '+name+'\n'+(result.stderr||result.error));
}

const hash=createHash('sha256');
for(const [name,contents] of [...input].sort(([a],[b])=>a<b?-1:a>b?1:0))
  hash.update(name).update('\0').update(contents).update('\0');
const version=hash.digest('hex').slice(0,16);
const assetRoot='/assets/'+version+'/';
function replaceOnce(text,needle,value){
  if(!text.includes(needle))throw Error('Production template missing '+needle);
  return text.replace(needle,value);
}
const artwork=assetFiles.map(([key,reference])=>'data-'+key+'-art="'+assetRoot+resolveReference('index.html',reference)+'"');
let html=replaceOnce(index,'<body>','<body '+artwork.join(' ')+'>');
for(const file of htmlLinks){
  const name=file==='./'?'':resolveReference('index.html',file);
  const prefix=modules.has(name)||stylesheets.has(name)?assetRoot:'/';
  html=replaceOnce(html,'"'+file+'"','"'+prefix+name+'"');
}
html=replaceOnce(html,'<script type="module" src="'+assetRoot+'map-preview.js"></script>',
  '<script type="module" src="'+assetRoot+'register-pwa.js"></script>\n  <script type="module" src="'+assetRoot+'map-preview.js"></script>');

const offlineArt=assetFiles.filter(([key])=>key==='town-props'||key.startsWith('monster-myth-')||key.startsWith('backlash-')||key.startsWith('hero-')||key.startsWith('samurai')||['title','hero','knight','pixel-battle','summon','taoist-jiangshi','kuman','scene','item-relic','rage-relics','rage-spirits','rage-avatars'].includes(key))
  .map(([,reference])=>assetRoot+resolveReference('index.html',reference));
const shell=['/','/manifest.webmanifest',...iconFiles.map(file=>'/'+file),
  ...[...modules,...stylesheets].map(file=>assetRoot+file),...offlineArt];
const worker=replaceOnce(replaceOnce(workerTemplate,"/* BUILD_VERSION */ ''",JSON.stringify(version)),
  '/* SHELL_FILES */ []',JSON.stringify(shell));
const outputFiles=new Map([
  ['index.html',html],['manifest.webmanifest',input.get('manifest.webmanifest')],['service-worker.js',worker],
  ...iconFiles.map(file=>[file,input.get(file)]),
  ...[...new Set([...modules,...browserAssets,...stylesheets])].map(file=>
    [assetRoot.slice(1)+file,input.get(file)]),
]);

const nativeRelease = join(root,'releases','godot');
const nativeAssets = [
  'index.html','index.js','index.audio.worklet.js','index.png','index.icon.png',
  'index.apple-touch-icon.png','index.pck','index.wasm',
];
for(const name of nativeAssets){
  const binary = name.endsWith('.pck') || name.endsWith('.wasm');
  const inputFile = join(nativeRelease,binary ? name+'.gz' : name);
  const bytes = await readFile(inputFile);
  const payload = binary ? gunzipSync(bytes) : bytes;
  outputFiles.set('godot/'+name,name==='index.html' ? replaceOnce(payload.toString('utf8'),'<head>','<head>\n\t\t<base href="/godot/">') : payload);
}
const nativeFingerprint = createHash('sha256').update(outputFiles.get('godot/index.pck')).digest('hex');
outputFiles.set('godot/version.json',JSON.stringify({engine:'Godot 4.3',packSha256:nativeFingerprint})+'\n');

const output=join(root,'dist');
const existing=await lstat(output).catch(error=>{if(error.code!=='ENOENT')throw error;return null;});
if(existing){
  // Only replace the verified generated directory directly under the project root.
  if(!existing.isDirectory()||existing.isSymbolicLink()||await realpath(output)!==output)
    throw Error('dist must be a real directory inside the project');
  await rm(output,{recursive:true});
}
for(const [name,contents] of outputFiles){
  const file=join(output,name);
  await mkdir(dirname(file),{recursive:true});
  await writeFile(file,contents);
}
const bytes=[...outputFiles.values()].reduce((sum,value)=>sum+Buffer.byteLength(value),0);
console.log('Production build → dist/ ('+version+')');
console.log(modules.size+' modules and '+browserAssets.size+' browser assets validated for exact paths and case.');
console.log(outputFiles.size+' output files, '+(bytes/1024/1024).toFixed(2)+' MiB total.');

