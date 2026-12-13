export function rebaseWorldPoint(point,from,to){
  return {...point,x:point.x+from.worldX-to.worldX,y:point.y+from.worldY-to.worldY};
}

export function sceneProjection(camera,{width,height,scale,lift,heightAt}){
  return {...camera,screenX:width/scale*.5+(camera.shake?.x??0),
    screenY:height/scale*.51+lift+(camera.elevation??heightAt(camera.x,camera.y))+(camera.shake?.y??0)};
}

export function translatedBounds(bounds,x,y,width,height){
  return {fromX:Math.max(0,bounds.fromX-x),fromY:Math.max(0,bounds.fromY-y),
    toX:Math.min(width-1,bounds.toX-x),toY:Math.min(height-1,bounds.toY-y)};
}
