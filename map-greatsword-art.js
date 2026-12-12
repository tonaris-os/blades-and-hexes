const directions=Array.from({length:8},(_,index)=>{
  const angle=index*Math.PI/4;
  return {x:Math.cos(angle),y:Math.sin(angle)};
});

export function greatswordFootPose(direction,phase,amp=1,ready=false){
  const {x,y}=directions[direction], orientation=y<-.12?-1:1;
  const spread=ready?11:8.2;
  return [-1,1].map(side=>{
    const stride=Math.sin(phase)*side*amp, lift=Math.max(0,Math.cos(phase)*side)*amp;
    const hipX=side*spread*orientation;
    const baseY=side*x*2;
    return {side,hipX,kneeX:hipX+x*stride*7,bootX:hipX+x*stride*14,
      bootY:baseY+y*stride*6-lift*7,kneeY:-17+(y*stride*6-lift*7)*.48,
      contactX:hipX+x*stride*14,contactY:baseY+y*stride*6};
  });
}
