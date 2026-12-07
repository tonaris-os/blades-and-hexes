import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname } from 'node:path';

const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const origin='http://production.game.test';
const dist=new URL('./dist/',import.meta.url);

export async function productionBrowser(options){
  const html=await readFile(new URL('index.html',dist),'utf8');
  const assets=html.match(/src="([^"]+\/)map-preview\.js"/u)?.[1];
  if(!assets)throw Error('Build production before running the browser verification.');
  const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'playwright');
  const browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME});
  const page=await browser.newPage({serviceWorkers:'block',...options}),errors=[];
  page.on('pageerror',error=>errors.push(error.stack??error.message));
  await page.route(origin+'/**',async route=>{
    const {pathname}=new URL(route.request().url());
    const path=pathname==='/'||pathname.startsWith('/play/')?'index.html':decodeURIComponent(pathname.slice(1));
    const contentType=mime[extname(path)];
    if(!contentType||path.split('/').includes('..')){await route.fulfill({status:404});return;}
    try{await route.fulfill({body:await readFile(new URL(path,dist)),contentType});}
    catch{await route.fulfill({status:404});}
  });
  return {browser,page,assets,origin,errors};
}
