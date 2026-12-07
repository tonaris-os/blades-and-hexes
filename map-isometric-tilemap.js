export const tileWidth=48;
export const tileHeight=tileWidth/2;
export const ZoneFlag=Object.freeze({WALKABLE:1,BLOCKED:2,SAFE_ZONE:4,COMBAT_ZONE:8,PVP_BOSS_ZONE:16});

export class IsometricTilemap {
  constructor({width=tileWidth, height=width/2}={}){
    this.halfWidth=width/2;
    this.halfHeight=height/2;
  }

  worldToScreen(x,y,{x:cx=0,y:cy=0,screenX=0,screenY=0}={},elevation=0){
    return [screenX+(x+y-cx-cy)*this.halfWidth,screenY+(y-x-cy+cx)*this.halfHeight-elevation];
  }

  screenToWorld(sx,sy,{x:cx=0,y:cy=0,screenX=0,screenY=0}={},elevation=()=>0){
    const sum=(sx-screenX)/this.halfWidth;
    let diff=(sy-screenY+elevation(cx,cy))/this.halfHeight;
    for(let i=0;i<10;i++){
      const x=cx+(sum-diff)/2,y=cy+(sum+diff)/2;
      const next=(sy-screenY+elevation(x,y))/this.halfHeight;
      if(Math.abs(next-diff)<.00005)return {x,y};
      diff=next;
    }
    return {x:cx+(sum-diff)/2,y:cy+(sum+diff)/2};
  }
}

export const isoTilemap=new IsometricTilemap();

export function tileFlags(cell,zone,safe=false){
  const movement=cell.blocked?ZoneFlag.BLOCKED:ZoneFlag.WALKABLE;
  return movement|(safe||zone==='SAFE_ZONE'?ZoneFlag.SAFE_ZONE:
    zone==='PVP_BOSS_ZONE'?ZoneFlag.COMBAT_ZONE|ZoneFlag.PVP_BOSS_ZONE:ZoneFlag.COMBAT_ZONE);
}

export function depthOrder(a,b){
  return (a.depth??a.sy)-(b.depth??b.sy)||a.sx-b.sx;
}

export function overheadOpacity(part,hero){
  if(hero.y<part.sy&&hero.y>part.sy-part.height&&Math.abs(hero.x-part.sx)<part.width/2)return .4;
  return 1;
}

