const cell=160;
const frames={farm:3,scaffold:4,stone:8,berries:9,boar:11,cart:12,brazier:17};
const sprites=new Map(),variants=new Map();
let ready;
export function loadTownPropArt(source){
  return ready??=(async()=>{
    const image=new Image();
    image.src=source??new URL('./village-field-art.webp',import.meta.url);
    await image.decode();
    for(const [name,index] of Object.entries(frames))sprites.set(name,{image,x:index%4*cell,y:Math.floor(index/4)*cell});
  })();
}
export function paintTownPropSprite(ctx,name,x,y,size,{flip=false,shade=''}={}){
  const art=sprites.get(name);
  if(!art)return false;
  let {image,x:sx,y:sy}=art;
  if(shade){
    const key=name+':'+shade;
    let filtered=variants.get(key);
    if(!filtered){
      filtered=document.createElement('canvas'); filtered.width=filtered.height=cell;
      const pixel=filtered.getContext('2d');
      pixel.filter=shade;
      pixel.drawImage(image,sx,sy,cell,cell,0,0,cell,cell);
      variants.set(key,filtered);
    }
    image=filtered;sx=sy=0;
  }
  const top=y-size*155/cell;
  if(flip){ctx.save();ctx.translate(x,0);ctx.scale(-1,1);}
  ctx.drawImage(image,sx,sy,cell,cell,(flip?0:x)-size/2,top,size,size);
  if(flip)ctx.restore();
  return true;
}
