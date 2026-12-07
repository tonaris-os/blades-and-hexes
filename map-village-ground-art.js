import { villageTerrain } from './map-village-rts.js';
import { villageSize,resourceNodes } from './map-village-rts-data.js';
import { villageArtCanvas,villageSurfaces } from './map-village-art-assets.js';

export const villageIsoX=25,villageIsoY=12.5;
const block=8,detail=16,bleed=3,cacheLimit=80;
const tileSize=block*detail+bleed*2;
const paths=[
  [[36,62],[44,58],[53,60],[62,60],[75,59],[90,63]],
  [[60,35],[62,48],[60,60],[58,69],[61,77],[60,89]],
  ...resourceNodes.map(({x,y})=>[[60,60],[(60+x)/2+2,(60+y)/2-1],[x,y]]),
];
const fortPaths=[[[30,61],[45,62],[64,61],[76,61],[94,62]],[[76,47],[76,61],[73,73]]];
function alignTexture(ctx,texture,wx,wy){
  const pattern=ctx.createPattern(texture,'repeat');
  ctx.save();ctx.translate(-wx,-wy);
  ctx.fillStyle=pattern;
  ctx.fillRect(wx,wy,tileSize,tileSize);
  ctx.restore();
}
function makeBlock(x,y,enemy,materials){
  const canvas=villageArtCanvas(tileSize,tileSize),ctx=canvas.getContext('2d');
  const mask=villageArtCanvas(tileSize,tileSize),m=mask.getContext('2d');
  const wx=x*detail-bleed,wy=y*detail-bleed;
  const [grass,road,water,rock]=materials;
  alignTexture(ctx,grass,wx,wy);
  const layer=(texture,draw)=>{
    m.clearRect(0,0,tileSize,tileSize);m.save();
    m.translate(-wx,-wy);m.filter='blur(3px)';draw(m);
    m.restore();m.globalCompositeOperation='source-in';
    alignTexture(m,texture,wx,wy);
    m.globalCompositeOperation='source-over';
    ctx.drawImage(mask,0,0);
  };
  layer(road,m=>{
    m.lineCap='round';m.lineJoin='round';
    for(const path of enemy?fortPaths:paths){
      m.beginPath();
      m.moveTo((path[0][0]+.5)*detail,(path[0][1]+.5)*detail);
      for(let i=1;i<path.length-1;i++){
        const [x,y]=path[i],next=path[i+1];
        m.quadraticCurveTo((x+.5)*detail,(y+.5)*detail,((x+next[0])/2+.5)*detail,((y+next[1])/2+.5)*detail);
      }
      const [x,y]=path.at(-1);
      m.lineTo((x+.5)*detail,(y+.5)*detail);
      m.lineWidth=(path.length>3?1.46:.72)*detail;
      m.stroke();
    }
  });
  for(const [type,texture] of [['rock',rock],['water',water]]){
    const cells=[];
    for(let a=x-1;a<=x+block;a++)for(let b=y-1;b<=y+block;b++)
      if(villageTerrain(a,b,enemy)===type)cells.push([a,b]);
    if(cells.length)layer(texture,m=>{
      m.beginPath();
      for(const [a,b] of cells)m.rect(a*detail-.15,b*detail-.15,detail+.3,detail+.3);
      m.fill();
    });
  }
  if(enemy){ctx.fillStyle='#9e785a25';ctx.fillRect(0,0,tileSize,tileSize);}
  return canvas;
}
export class VillageGround {
  cache=new Map();
  draw(c,scene,enemy){
    const materials=villageSurfaces();
    if(!materials.length)return;
    const corners=[[0,0],[scene.width,0],[0,scene.height],[scene.width,scene.height]].map(([x,y])=>scene.fromCanvas(x,y));
    const xs=corners.map(c=>c.x),ys=corners.map(c=>c.y);
    const low=values=>Math.max(0,Math.floor((Math.min(...values)-1)/block)*block);
    const high=values=>Math.min(villageSize,Math.max(...values)+2);
    const halfWidth=scene.width/(2*scene.zoom),top=-scene.height*.48/scene.zoom,bottom=scene.height*.52/scene.zoom;
    const halfBlock=(block+bleed*2/detail)*villageIsoX,blockHeight=(block+bleed*2/detail)*villageIsoY*2;
    for(let x=low(xs);x<high(xs);x+=block)for(let y=low(ys);y<high(ys);y+=block){
      const [sx,sy]=scene.project(x-.5-bleed/detail,y-.5-bleed/detail);
      if(sx+halfBlock< -halfWidth||sx-halfBlock>halfWidth||sy+blockHeight<top||sy>bottom)continue;
      const key=(enemy?'fort:':'field:')+x+':'+y;
      let image=this.cache.get(key);
      if(!image)image=makeBlock(x,y,enemy,materials);
      this.cache.delete(key);this.cache.set(key,image);
      c.save();c.transform(villageIsoX/detail,villageIsoY/detail,-villageIsoX/detail,villageIsoY/detail,sx,sy);
      c.drawImage(image,0,0);
      c.restore();
    }
    while(this.cache.size>cacheLimit)this.cache.delete(this.cache.keys().next().value);
  }
}
