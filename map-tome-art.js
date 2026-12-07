const palettes={
  rune:['#555775','#bab1ed','#29223d'],
  scroll:['#b19a63','#f3df9c','#4c4732'],
  leather:['#344c9a','#80b8e4','#231a49'],
  talisman:['#a86e26','#f4cd6e','#851f21'],
  palm:['#5c6137','#dfc98a','#4b3b20'],
  relic:['#776260','#f8e4b3','#743b35'],
};

export function paintTomeIcon(ctx,icon,x,y,size,page=false){
  const [base,bright,ink]=palettes[icon]??palettes.leather;
  ctx.save();
  ctx.translate(x,y);ctx.scale(size/32,size/32);
  ctx.lineJoin='round';
  function poly(points,fill,edge='#121b21'){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=edge;ctx.stroke();
  }
  function line(points,color=ink,width=1){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();ctx.lineWidth=1;
  }
  if(page){
    poly([[6,6],[25,4],[26,21],[22,21],[21,25],[17,24],[14,29],[11,26],[6,28]],bright,base);
    line([[10,11],[21,10],[21,14],[13,15],[12,22]]);
    line([[10,13],[10,19],[19,18]],base);
  }else if(icon==='rune'){
    poly([[5,7],[20,3],[27,7],[26,25],[12,29],[5,25]],base);
    poly([[8,9],[20,5],[25,8],[23,22],[11,26],[7,23]],'#424864',bright);
    line([[14,22],[14,10],[20,13],[14,16],[19,19]],bright,2);
    line([[9,11],[11,9]],bright);
  }else if(icon==='scroll'){
    poly([[5,7],[20,5],[24,8],[25,22],[28,23],[26,27],[11,29],[8,26],[9,22],[8,12],[4,11]],base);
    poly([[6,9],[21,7],[22,23],[24,25],[11,27],[12,23],[11,10]],bright);
    line([[12,12],[19,11],[16,16],[19,19],[13,20]],ink,1.4);
    line([[5,9],[8,10],[7,13],[4,12]],bright,2);
  }else if(icon==='palm'){
    for(let i=0;i<3;i++)poly([[3,13+i*4],[25,6+i*4],[29,8+i*4],[26,11+i*4],[5,18+i*4],[3,17+i*4]],i%2?bright:base);
    line([[8,12],[11,23]],'#98683d',2);line([[21,9],[24,19]],'#98683d',2);
    line([[14,12],[20,10],[20,13],[15,15]],ink);
  }else{
    poly([[5,8],[23,4],[28,7],[28,24],[10,29],[5,25]],base);
    poly([[10,27],[26,23],[26,26],[10,30],[6,27]],bright);
    line([[9,10],[9,25]],bright,1.2);
    poly([[11,10],[24,7],[24,22],[11,25]],icon==='talisman'?bright:base,bright);
    if(icon==='talisman'){
      line([[14,13],[21,12],[18,16],[21,18],[15,20],[18,23]],ink,1.5);
    }else if(icon==='relic'){
      line([[18,10],[18,21]],bright,2.2);line([[14,15],[22,13]],bright,1.8);
    }else{
      poly([[17.5,10],[22,14],[17.5,20],[14,16]],ink,bright);
      line([[13,21],[22,20]],bright);
    }
    ctx.fillStyle=bright;ctx.fillRect(25,9,2,3);ctx.fillRect(25,19,2,3);
  }
  ctx.restore();
}

export function tomeArtElement(icon,page=false){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=40;
  canvas.className='tome-icon';
  canvas.setAttribute('aria-hidden','true');
  paintTomeIcon(canvas.getContext('2d'),icon,0,0,40,page);
  return canvas;
}

