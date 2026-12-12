export function paintVillageImpacts(c,entries,project,elapsed,reduced){
  if(elapsed<0||elapsed>710)return;
  let arrowBudget=reduced?20:42;
  for(const entry of entries){
    const [x,y]=project(entry.from.x,entry.from.y),[X,Y]=project(entry.to.x,entry.to.y);
    const fire=entry.kind==='onager'||entry.kind==='trebuchet', volley=entry.kind==='ranged'||entry.kind==='tower';
    const shot=entry.kind==='teppo',charge=entry.kind==='charge'||entry.kind==='flame-charge';
    const duration=fire?440:volley?340:shot?120:0;
    const color=entry.kind==='flame-charge'?'#ffc493':charge?'#fff7df':entry.enemy?'#f5a775':'#ffe3ac';
    c.save();
    if(elapsed<duration){
      const count=volley?Math.min(arrowBudget,reduced?3:7):1;
      if(volley)arrowBudget-=count;
      for(let i=0;i<count;i++){
        const delay=volley?i*11:0;
        if(elapsed<delay)continue;
        const t=(elapsed-delay)/(duration-delay);
        const spread=volley?(i-(count-1)/2)*2:0;
        const height=fire?(entry.kind==='trebuchet'?92:70):volley?31+i*2:3;
        const px=x+(X-x)*t+spread*t,py=y-16+(Y-y)*t-Math.sin(Math.PI*t)*height+spread*t*.45;
        if(fire){
          for(let j=reduced?3:6;j>=1;j--){
            c.globalAlpha=.46-j*.045;
            oval(c,px-(X-x)*.018*j,py-j*2.8,4+j*1.2,3+j, j<3?'#e05c27':'#322b2c');
          }
          c.globalAlpha=1;
          oval(c,px,py,entry.kind==='trebuchet'?8:6,6,'#f77c28');
          oval(c,px,py+1,4.2,3.6,'#423034');
        }else{
          c.strokeStyle=color;c.lineWidth=shot?1.7:1.2;c.beginPath();
          c.moveTo(px-(X-x)*.11,py+(fire?3:2));c.lineTo(px,py);c.stroke();
          oval(c,px,py,shot?2.2:1.9,1.25,shot?'#fff5ca':'#ffaf4e');
          if(shot&&elapsed<95){
            c.globalAlpha=.42;oval(c,x+4,y-17-elapsed/13,4+elapsed/24,3+elapsed/27,'#aba29a');c.globalAlpha=1;
          }
        }
      }
    }else{
      const age=elapsed-duration,lifetime=fire?270:charge?450:165;
      if(age<lifetime){
        const t=age/lifetime;
        c.globalAlpha=(1-t)*.88;c.strokeStyle=fire?'#ffab63':color;
        c.lineWidth=fire?2.6:1.7;c.beginPath();
        c.ellipse(X,Y-3,(fire?8:4)+(fire?27:charge?20:6)*t,3+(fire?9:5)*t,0,0,Math.PI*2);c.stroke();
        const count=fire?(reduced?6:12):charge?(reduced?3:6):2;
        for(let i=0;i<count;i++){
          const a=i*2.39996,r=(fire?33:19)*t,dx=Math.cos(a)*r,dy=Math.sin(a)*r*.42-Math.sin(t*Math.PI)*(fire?13:6);
          oval(c,X+dx,Y-6+dy,fire?2.4:1.25,fire?2:1.2,fire&&i%3===0?'#a18876':color);
        }
      }
    }
    c.restore();
  }
}
function oval(c,x,y,rx,ry,fill){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
}
