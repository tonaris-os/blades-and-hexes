// Original transparent painted 2D buildings and landmarks.
import { paintTimberBoard } from './map-valley-bridge.js';
import { paintSunlitSprite } from './map-post-processing.js';
const WIDTH=128,HEIGHT=192,SCALE=3,BASE_X=64,BASE_Y=156;
const CACHE=new Map();
const KINDS=new Set(['building','well','fountain','statue','column','ruin','pillar','torch','lantern','wall-x','wall-y','grave','valley-hall','valley-barn']);
const BRIDGES=new Set(['bridge-x','bridge-y']);
for(const kind of [...BRIDGES,'dock','signpost','stairs'])KINDS.add(kind);
function random(seed){let v=seed>>>0;return ()=>((v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296);}
function path(ctx,points,fill,stroke,width=.7){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}
}
function gradient(ctx,x,y,x2,y2,stops){
  const g=ctx.createLinearGradient(x,y,x2,y2);
  for(const [at,color] of stops)g.addColorStop(at,color);
  return g;
}
function line(ctx,points,color,width=.7){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke();
}
function shadow(ctx,width=43,height=9){
  const g=ctx.createRadialGradient(0,-2,1,0,0,width);
  g.addColorStop(0,'rgba(6,14,11,.42)');g.addColorStop(1,'rgba(6,14,11,0)');
  ctx.save();ctx.scale(1,height/width);ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,width,0,Math.PI*2);ctx.fill();ctx.restore();
}
function masonry(ctx,points,rand,scale=1,angle=0){
  ctx.save();path(ctx,points);ctx.clip();ctx.translate(-70,-150);ctx.rotate(angle);
  for(let row=0;row<36;row++){
    const y=row*6.2*scale;line(ctx,[[-25,y],[210,y]],'rgba(23,30,25,.26)',.5*scale);
    for(let x=-25+(row%2)*8*scale;x<200;x+=16*scale){
      line(ctx,[[x,y],[x,y+6*scale]],'rgba(24,27,24,.24)',.45*scale);
      line(ctx,[[x+1.1*scale,y+.8*scale],[x+10*scale,y+.8*scale]],'rgba(237,226,193,.16)',.5*scale);
      if(rand()<.18)line(ctx,[[x+3*scale,y+3*scale],[x+5*scale,y+3.6*scale]],'rgba(28,31,27,.25)',.45*scale);
    }
  }
  ctx.restore();
}
function arch(ctx,x,y,w,h,color,trim){
  ctx.beginPath();ctx.moveTo(x,y+h);ctx.lineTo(x,y+w*.45);
  ctx.quadraticCurveTo(x+w/2,y-w*.25,x+w,y+w*.45);ctx.lineTo(x+w,y+h);ctx.closePath();
  ctx.fillStyle=color;ctx.fill();if(trim){ctx.strokeStyle=trim;ctx.lineWidth=1.4;ctx.stroke();}
}
function roof(ctx,points,rand,slope){
  const color=gradient(ctx,-43,-105,44,-55,[[0,'#66514a'],[.35,'#8b6354'],[.7,'#705045'],[1,'#413d37']]);
  path(ctx,points,color,'#292d28',1.1);ctx.save();path(ctx,points);ctx.clip();
  for(let row=0;row<17;row++){
    const y=-143+row*5;line(ctx,[[-95,y],[95,y+slope]],'rgba(31,27,25,.42)',.65);
    for(let column=-8;column<10;column++){
      const x=column*11+(row%2)*5.5, jitter=(rand()-.5)*1.2, offset=slope*((x+95)/190);
      line(ctx,[[x,y+offset],[x+.5,y+4.5+offset]],'rgba(222,167,125,.26)',.45);
      line(ctx,[[x+1,y+1+jitter+offset],[x+8,y+1+jitter+offset]],'rgba(229,179,140,.19)',.45);
    }
  }
  ctx.restore();
}
function beams(ctx,strokes,color='#443a30'){
  for(const [[x1,y1],[x2,y2]] of strokes){
    line(ctx,[[x1+.5,y1+1],[x2+.5,y2+1]],'#292e27',3);
    line(ctx,[[x1,y1],[x2,y2]],color,2.1);
    line(ctx,[[x1-.4,y1-.3],[x2-.4,y2-.3]],'#ac8d68',.45);
  }
}
function brickChimney(ctx,x,y,rand){
  const front=[[x,y],[x+10,y-3],[x+10,y+22],[x,y+25]];
  path(ctx,front,'#776758','#3c3d35');masonry(ctx,front,rand,.65,-.1);
  path(ctx,[[x-1.5,y],[x+8,y-4.4],[x+12,y-3],[x+2,y+1]],'#b1aa96','#4b4a3e');
  path(ctx,[[x+10,y-3],[x+14,y-1],[x+14,y+19],[x+10,y+22]],'#524c43','#3c3d35');
}
function home(ctx,rand,variant="building"){
  // The four corners share a single 2:1 isometric ground plane. Height is
  // applied vertically, so wall studs and window jambs stay truly upright.
  const project=(a,b,z=0)=>[24*(a+b),12*(-a+b)-z];
  const q=(coords)=>coords.map(([a,b,z=0])=>project(a,b,z));
  const low=-1,high=1,height=variant==='valley-barn'?46:53,ridge=variant==='valley-hall'?83:variant==='valley-barn'?70:76;
  const left=q([[low,low,0],[low,high,0],[low,high,height],[low,low,height]]);
  const right=q([[low,high,0],[high,high,0],[high,high,height],[low,high,height]]);
  shadow(ctx,62,12);
  path(ctx,left,gradient(ctx,-48,-67,0,13,[[0,'#b7b5a1'],[.55,'#999d8d'],[1,'#757e71']]),'#3e5046',.8);
  path(ctx,right,gradient(ctx,0,-70,48,13,[[0,'#9da89b'],[.55,'#7e9185'],[1,'#596e62']]),'#394c43',.8);
  for(const side of ['left','right']){
    const plane=side==='left'?(u,z)=>project(low,u,z):(u,z)=>project(u,high,z);
    for(let row=1;row<9;row++){
      const z=row*5.5;
      line(ctx,[plane(low,z),plane(high,z)],'rgba(38,48,40,.22)',.48);
      for(let u=low+(row%2)*.25;u<high;u+=.5){
        line(ctx,[plane(u,z),plane(u,z+5.2)],'rgba(38,48,40,.19)',.42);
      }
    }
  }
  // Near gable: both roof slopes meet the same roof ridge endpoint.
  path(ctx,q([[low,high,height],[0,high,ridge],[high,high,height]]),'#b3baaa','#46584c',.9);

  // Window and door corners are projected on their wall plane, and their
  // vertical sides reuse identical plan coordinates from sill to lintel.
  const wallQuad=(side,u0,u1,z0,z1,fill,outline)=>{
    const point=side==='left'?(u,z)=>[low,u,z]:(u,z)=>[u,high,z];
    path(ctx,q([point(u0,z0),point(u1,z0),point(u1,z1),point(u0,z1)]),fill,outline,.65);
  };
  const window=(side,u)=>{
    wallQuad(side,u-.17,u+.17,25,40,'#35382f','#c4bea4');
    wallQuad(side,u-.125,u+.125,27,38,
      gradient(ctx,-25,-50,20,-25,[[0,'#ffd99a'],[1,'#a77544']]));
    const point=side==='left'?(v,z)=>project(low,v,z):(v,z)=>project(v,high,z);
    line(ctx,[point(u,27),point(u,38)],'#6e5c42',.7);
    line(ctx,[point(u-.13,32.5),point(u+.13,32.5)],'#6e5c42',.7);
  };
  window('left',-.52);window('right',.53);
  if(variant==='valley-hall'){ window('left',.38); window('right',.02); }
  wallQuad('right',-.64,-.18,0,29,'#252e27','#c3b79c');
  wallQuad('right',-.59,-.23,1,27,
    gradient(ctx,-12,-24,8,9,[[0,'#765c42'],[1,'#3b3e32']]));
  line(ctx,[project(-.41,high,2),project(-.41,high,26)],'#252d26',.7);
  const latch=project(-.28,high,13);
  ctx.fillStyle='#e8c78a';ctx.beginPath();ctx.arc(latch[0],latch[1],.85,0,Math.PI*2);ctx.fill();

  const poles=[
    [project(low,low,0),project(low,low,height)],
    [project(low,high,0),project(low,high,height)],
    [project(high,high,0),project(high,high,height)],
    [project(low,low,height),project(low,high,height)],
    [project(low,high,height),project(high,high,height)],
    [project(low,low,22),project(low,high,22)],
    [project(low,high,22),project(-.64,high,22)],
    [project(-.18,high,22),project(high,high,22)],
  ];
  beams(ctx,poles,'#65513a');
  const foundationLeft=q([[low,low,0],[low,high,0],[low,high,3],[low,low,3]]);
  const foundationRight=q([[low,high,0],[high,high,0],[high,high,3],[low,high,3]]);
  path(ctx,foundationLeft,'#aeb4a2','#53645a',.6);
  path(ctx,foundationRight,'#7f9185','#4a5d53',.6);

  const eave=1.1;
  const roofFar=q([[0,-eave,ridge],[eave,-eave,height],[eave,eave,height],[0,eave,ridge]]);
  const roofNear=q([[-eave,-eave,height],[0,-eave,ridge],[0,eave,ridge],[-eave,eave,height]]);
  const roofStops=variant==='valley-hall'?[[0,'#8b9a8c'],[.52,'#596d65'],[1,'#384b46']]:variant==='valley-barn'?[[0,'#bc9560'],[.52,'#947044'],[1,'#5f4a35']]:[[0,'#a3795c'],[.52,'#815c4c'],[1,'#51453c']];
  const roofFill=gradient(ctx,-50,-100,44,-45,roofStops);
  path(ctx,roofFar,'#604d42','#352f2a',.85);
  path(ctx,roofNear,roofFill,'#352f2a',1);
  // Rows and seams follow the very same perspective lines as the eaves.
  ctx.save();path(ctx,roofNear);ctx.clip();
  for(let row=1;row<7;row++){
    const a=-eave+row*eave/7,z=height+(a+eave)*(ridge-height)/eave;
    line(ctx,[project(a,-eave,z),project(a,eave,z)],'rgba(49,37,29,.45)',.7);
    for(let col=0;col<8;col++){
      const b=-eave+(col+.5*(row%2))*2*eave/8;
      const b1=Math.min(eave,b),nextA=Math.min(0,a+eave/7);
      const nextZ=height+(nextA+eave)*(ridge-height)/eave;
      line(ctx,[project(a,b1,z),project(nextA,b1,nextZ)],'rgba(223,180,145,.3)',.55);
    }
  }
  ctx.restore();
  line(ctx,[project(0,-eave,ridge),project(0,eave,ridge)],'#3d352c',1.35);
  line(ctx,[project(-eave,-eave,height),project(-eave,eave,height)],'#d3a787',.75);

  // Low, flat landing touches the front wall and sits above the ground plane.
  const step=q([[-.70,1,0],[-.10,1,0],[-.10,1.23,0],[-.70,1.23,0]]);
  path(ctx,step,'#afb3a1','#59665a',.55);
  // Village landmark signs remain vertical, attached to their front wall.
  if(variant==='valley-hall'){
    const sign=q([[.25,1,14],[.82,1,14],[.82,1,21],[.25,1,21]]);
    path(ctx,sign,'#403d31','#c4aa76',.8);
    line(ctx,[project(.32,1,17.5),project(.74,1,17.5)],'#d0ba82',1);
  } else if(variant==='valley-barn'){
    const barn=q([[-.72,1,1],[-.09,1,1],[-.09,1,28],[-.72,1,28]]);
    path(ctx,barn,'#735337','#302f27',1);
    line(ctx,[project(-.70,1,3),project(-.12,1,25)],'#b08a5b',1.5);
    line(ctx,[project(-.70,1,25),project(-.12,1,3)],'#b08a5b',1.5);
  }
}
function stoneBase(ctx,x,y,w,d){
  path(ctx,[[x-w,y],[x,y-d],[x+w,y],[x,y+d]],'#9ca596','#414d47');
  path(ctx,[[x-w,y],[x,y+d],[x,y+d+5],[x-w,y+5]],'#737f74','#414d47');
  path(ctx,[[x,y+d],[x+w,y],[x+w,y+5],[x,y+d+5]],'#52645c','#34423d');
}
function well(ctx,rand,fountain){
  shadow(ctx,35,8);stoneBase(ctx,0,-8,29,11);
  path(ctx,[[-24,-29],[0,-38],[24,-29],[24,-11],[0,-2],[-24,-11]],
    gradient(ctx,-24,-38,20,-2,[[0,'#bcc0aa'],[.45,'#8e9a8b'],[1,'#586c63']]),'#3d4a42',1);
  masonry(ctx,[[-24,-29],[0,-20],[0,-2],[-24,-11]],rand,.52,.3);
  masonry(ctx,[[0,-20],[24,-29],[24,-11],[0,-2]],rand,.52,-.3);
  path(ctx,[[-26,-30],[0,-40],[26,-30],[0,-19]],'#c2c6b1','#59665d');
  path(ctx,[[-19,-30],[0,-37],[19,-30],[0,-22]],'#263d39','#727e70');
  path(ctx,[[-14,-30],[0,-34],[15,-30],[0,-24]],'#6b9c9b');
  line(ctx,[[-10,-29],[1,-27]],'#b9ddcc',.9);
  if(fountain){
    stoneBase(ctx,0,-35,6,2.8);line(ctx,[[0,-37],[0,-47]],'#90c5bd',1.1);
    line(ctx,[[0,-46],[-3,-40]],'#c6ebe0',.7);line(ctx,[[0,-46],[4,-39]],'#c6ebe0',.7);return;
  }
  beams(ctx,[[[-20,-30],[-20,-59]],[[20,-30],[20,-59]]],'#80664a');
  roof(ctx,[[-29,-61],[-6,-73],[1,-72],[-21,-57]],rand,-1);
  roof(ctx,[[-6,-73],[3,-74],[30,-61],[21,-57],[0,-65]],rand,5);
  line(ctx,[[1,-56],[1,-32]],'#ccb58b',.8);
  path(ctx,[[-3,-33],[2,-35],[6,-32],[5,-28],[-2,-27]],'#725b40','#40453b',.6);
  line(ctx,[[-2,-31],[5,-32]],'#c0ab82',.6);
}
function moss(ctx,rand){
  for(let i=0;i<12;i++){
    const x=(rand()-.5)*21,y=-18-rand()*8;
    line(ctx,[[x,y],[x+1.2+rand()*2,y+.4]],i%2?'#79926b':'#627e62',.7);
  }
}
function column(ctx,broken,rand){
  shadow(ctx,28,7);stoneBase(ctx,0,-7,19,7);
  const face=[[-11,-75],[0,-79],[11,-75],[11,-14],[0,-10],[-11,-14]];
  path(ctx,face,gradient(ctx,-11,-70,11,-70,[[0,'#b4b8a8'],[.44,'#87958a'],[1,'#536b61']]),'#47554d',.8);
  for(let x=-8;x<=8;x+=4)line(ctx,[[x,-71],[x,-17]],x%8?'#d5d6c145':'#354d47a0',.75);
  if(broken){
    path(ctx,[[-12,-75],[-11,-81],[-7,-78],[-3,-85],[1,-80],[5,-84],[11,-77],[0,-72]],'#b3b9a7','#48574e');
    line(ctx,[[-7,-78],[-4,-74],[-2,-69]],'#56695d',.65);
  }else stoneBase(ctx,0,-78,15,5);
  moss(ctx,rand);
}
function statue(ctx,rand){
  shadow(ctx,29,7);stoneBase(ctx,0,-7,19,7);
  path(ctx,[[-13,-15],[-13,-35],[0,-40],[13,-35],[13,-15],[0,-10]],'#7f9185','#43544a');
  path(ctx,[[-13,-35],[0,-30],[13,-35],[0,-40]],'#b6c0af','#536459');
  path(ctx,[[-11,-38],[-9,-57],[-12,-71],[-9,-84],[-4,-89],[-3,-100],[0,-104],[5,-101],[5,-88],[10,-83],[14,-70],[9,-59],[11,-38],[0,-34]],
    gradient(ctx,-11,-95,13,-40,[[0,'#d2d2bf'],[.48,'#aab9aa'],[1,'#6b8579']]),'#536459',.8);
  path(ctx,[[-8,-83],[-3,-87],[-3,-45],[-10,-40]],'#c5cec0');
  path(ctx,[[2,-86],[9,-82],[12,-70],[6,-59],[8,-39],[0,-36]],'#80988d');
  line(ctx,[[4,-82],[8,-72],[5,-61]],'#d2d8c3',.9);
  line(ctx,[[13,-33],[13,-92]],'#93a79a',1.8);
  path(ctx,[[9,-91],[13,-105],[17,-91]],'#d6dfca','#536459');moss(ctx,rand);
}
function wall(ctx,vertical,rand){
  shadow(ctx,41,7);ctx.save();ctx.scale(vertical?-1:1,1);
  const front=[[-45,-13],[24,-39],[24,-17],[-45,8]],side=[[24,-39],[44,-31],[44,-9],[24,-17]];
  path(ctx,front,gradient(ctx,-42,-38,22,5,[[0,'#b2b5a3'],[1,'#78877b']]),'#425148');
  path(ctx,side,'#53685f','#394b42');masonry(ctx,front,rand,.75,-.35);masonry(ctx,side,rand,.75,.36);
  path(ctx,[[-47,-15],[23,-41],[47,-32],[24,-24]],'#b9c0ae','#526258');
  line(ctx,[[-43,-15],[23,-38],[39,-32]],'#e0dfc8',.6);ctx.restore();
}
function torch(ctx){
  shadow(ctx,13,3);
  const g=ctx.createRadialGradient(0,-77,1,0,-77,23);
  g.addColorStop(0,'rgba(252,185,87,.35)');g.addColorStop(1,'rgba(252,185,87,0)');
  ctx.fillStyle=g;ctx.fillRect(-24,-101,48,48);
  line(ctx,[[0,-4],[0,-67]],'#382e24',4);line(ctx,[[-.6,-6],[-.6,-66]],'#a3835a',1);
  path(ctx,[[-7,-67],[-5,-73],[5,-73],[7,-67],[4,-63],[-4,-63]],'#493b2c','#d0a36d');
  path(ctx,[[-4,-72],[-5,-79],[-2,-85],[0,-91],[3,-82],[5,-79],[4,-72]],
    gradient(ctx,0,-90,0,-72,[[0,'#e37f34'],[.5,'#ffce72'],[1,'#fff2b5']]));
  path(ctx,[[-2,-72],[-2,-77],[1,-82],[3,-76],[2,-72]],'#fff1b5');
}
function grave(ctx,rand){
  shadow(ctx,23,5);stoneBase(ctx,0,-5,14,5);
  const stone=[[-10,-13],[-10,-53],[-8,-59],[-4,-64],[1,-65],[7,-62],[11,-55],[11,-13],[0,-9]];
  path(ctx,stone,gradient(ctx,-9,-60,11,-15,[[0,'#c5c9b8'],[.45,'#9aa99c'],[1,'#62796c']]),'#4b5d51');
  line(ctx,[[0,-56],[0,-27]],'#617267',1);line(ctx,[[-6,-47],[6,-47]],'#617267',1);
  line(ctx,[[-6,-16],[-3,-23],[-1,-27]],'#7d8a78',.7);moss(ctx,rand);
}

// The tile centre is the origin. Axes project to (+24,-12) and (+24,+12).
function bridgePoint(along,side,isX){
  const x=isX?along:side,y=isX?side:along;
  return [24*(x+y),12*(-x+y)];
}
function bridgeRail(ctx,isX,side){
  const a=bridgePoint(-.5,side,isX),b=bridgePoint(.5,side,isX);
  // Connecting ends share the exact same point in the neighbouring tile.
  for(const point of [a,b]){
    line(ctx,[[point[0]+1,point[1]+5],[point[0]+1,point[1]-11]],'#34271e',2.8);
    line(ctx,[[point[0],point[1]+4],[point[0],point[1]-12]],'#ad8359',1.5);
    line(ctx,[[point[0]-.5,point[1]-11],[point[0]+1,point[1]-11.8]],'#e0bf86',.8);
  }
  line(ctx,[[a[0],a[1]-11],[b[0],b[1]-11]],'#33251e',4);
  line(ctx,[[a[0],a[1]-12],[b[0],b[1]-12]],'#b78a5b',2.3);
  line(ctx,[[a[0],a[1]-13],[b[0],b[1]-13]],'#dbc092',.6);
  line(ctx,[[a[0],a[1]-6],[b[0],b[1]-6]],'#67503c',1.2);
}
function bridgeDeck(ctx,isX,rand){
  const top=[bridgePoint(-.5,-.5,isX),bridgePoint(.5,-.5,isX),
    bridgePoint(.5,.5,isX),bridgePoint(-.5,.5,isX)];
  path(ctx,[[0,-12],[24,0],[24,4],[0,16],[-24,4],[-24,0]],
    '#51402f','#342c24',.8);
  path(ctx,top,gradient(ctx,-24,-12,24,12,[[0,'#a48760'],[.5,'#826344'],[1,'#614c38']]),
    '#47372a',.75);
  for (let board = 0; board < 8; board++) {
    const start = board / 8 - .5 + .007, end = (board + 1) / 8 - .5 - .007;
    paintTimberBoard(ctx, bridgePoint(start, -.495, isX), bridgePoint(start, .495, isX),
      bridgePoint(end, -.495, isX), rand);
  }
  for(let step=1;step<8;step++){
    const t=-.5+step/8,a=bridgePoint(t,-.5,isX),b=bridgePoint(t,.5,isX);
    line(ctx,[a,b],'rgba(41,33,26,.55)',.7);
    line(ctx,[[a[0]+.8,a[1]-.45],[b[0]+.8,b[1]-.45]],'rgba(220,187,138,.36)',.55);
    if(rand()>.4){
      const mid=bridgePoint(t,-.24+rand()*.48,isX);
      line(ctx,[[mid[0]-1.2,mid[1]],[mid[0]+1.1,mid[1]+.1]],'#4d3e30',.55);
    }
  }
  for(const side of [-.43,.43]){
    const a=bridgePoint(-.5,side,isX),b=bridgePoint(.5,side,isX);
    line(ctx,[[a[0],a[1]+.5],[b[0],b[1]+.5]],'rgba(234,206,161,.3)',.55);
  }
}
function bridge(ctx,isX,rand,layer,rails){
  const back=isX?-.5:.5,front=-back;
  if(layer!=='front'){
    // Stone or timber trestles continue down toward the water.
    for(const side of [-.39,.39]){
      const point=bridgePoint(0,side,isX);
      line(ctx,[[point[0],point[1]+1],[point[0],point[1]+11]],'#47392c',3.4);
      line(ctx,[[point[0]-.6,point[1]+1],[point[0]-.6,point[1]+10]],'#957655',1.15);
    }
    if(rails.rear)bridgeRail(ctx,isX,back);
    bridgeDeck(ctx,isX,rand);
  }
  if(layer!=='rear'&&rails.front)bridgeRail(ctx,isX,front);
}
function dock(ctx,rand){
  shadow(ctx,37,7);
  for(const point of [[-19,-3],[2,7],[19,0]]){
    line(ctx,[[point[0],point[1]],[point[0],point[1]+13]],'#47382b',3.3);
    line(ctx,[[point[0]-.7,point[1]],[point[0]-.7,point[1]+12]],'#a0825d',1);
  }
  path(ctx,[[0,-12],[24,0],[0,12],[-24,0]],'#795c41','#42382b',.9);
  for(let i=1;i<8;i++){
    const t=-.5+i/8,a=bridgePoint(t,-.5,true),b=bridgePoint(t,.5,true);
    line(ctx,[a,b],'#4c3d30',.8);
    line(ctx,[[a[0]+.8,a[1]-.5],[b[0]+.8,b[1]-.5]],'#c3a57a',.6);
  }
  // A small tied cleat signals the waterside mooring.
  path(ctx,[[-4,-1],[-1,-2],[1,-1],[3,-2],[5,-1],[3,1],[0,1],[-2,2]],'#c1b08a','#514837',.5);
  line(ctx,[[-1,0],[1,2],[3,1]],'#e0d2a5',.6);
}
function signpost(ctx){
  shadow(ctx,12,3);
  line(ctx,[[0,0],[0,-35]],'#392f25',3.4);
  line(ctx,[[-.6,-1],[-.6,-35]],'#a88a61',1.1);
  path(ctx,[[-17,-32],[7,-40],[14,-37],[9,-32],[-17,-24]],'#6f5940','#392f26',.8);
  path(ctx,[[-17,-30],[7,-38],[11,-37],[8,-34],[-17,-26]],'#aa8a5d');
  line(ctx,[[-13,-28],[-2,-32]],'#ebd9a3',.65);
  line(ctx,[[-13,-30],[-5,-33]],'#e3cc94',.6);
  path(ctx,[[-4,-21],[15,-14],[20,-17],[15,-22],[-4,-29]],'#68513a','#392f26',.8);
  line(ctx,[[-1,-25],[11,-21]],'#d2bb88',.7);
  for(const [x,y] of [[0,-29],[0,-22]]){
    ctx.beginPath();ctx.arc(x,y,.7,0,Math.PI*2);ctx.fillStyle='#ddd0a6';ctx.fill();
  }
}
function stairs(ctx){
  shadow(ctx,34,6);
  const at=(a,b,rise)=>{const [x,y]=bridgePoint(a,b,true);return [x,y-rise];};
  // Draw the raised end first. Each tread meets the next tread's riser.
  for(let step=4;step>=0;step--){
    const near=-.5+step/5,far=near+.2,rise=step*2.1;
    const a=at(near,-.5,rise),b=at(far,-.5,rise),c=at(far,.5,rise),d=at(near,.5,rise);
    const drop=step===0?2:2.1;
    path(ctx,[a,d,[d[0],d[1]+drop],[a[0],a[1]+drop]],'#5c6c60','#394b42',.55);
    path(ctx,[a,b,c,d],gradient(ctx,a[0],a[1],c[0],c[1],
      [[0,'#b9c1b1'],[.5,'#96a79a'],[1,'#758d80']]),'#4d5c53',.55);
    line(ctx,[a,d],'#d5ddca',.7);
    line(ctx,[[a[0]+1,a[1]+1.1],[d[0]-1,d[1]+1.1]],'#73897c',.45);
  }
}
function makeArt(kind,variant,layer='all',rails={rear:true,front:true}){
  const canvas=document.createElement('canvas');canvas.width=WIDTH*SCALE;canvas.height=HEIGHT*SCALE;
  const ctx=canvas.getContext('2d');ctx.scale(SCALE,SCALE);ctx.translate(BASE_X,BASE_Y);ctx.lineJoin='round';
  const rand=random(variant*17189+kind.length*381);
  if(kind==='building'||kind==='valley-hall'||kind==='valley-barn')home(ctx,rand,kind);
  else if(kind==='well'||kind==='fountain')well(ctx,rand,kind==='fountain');
  else if(kind==='column'||kind==='pillar'||kind==='ruin')column(ctx,kind==='ruin',rand);
  else if(kind==='statue')statue(ctx,rand);
  else if(kind==='wall-x'||kind==='wall-y')wall(ctx,kind==='wall-y',rand);
  else if(kind==='torch'||kind==='lantern')torch(ctx);
  else if(kind==='grave')grave(ctx,rand);
  else if(BRIDGES.has(kind))bridge(ctx,kind==='bridge-x',rand,layer,rails);
  else if(kind==='dock')dock(ctx,rand);
  else if(kind==='signpost')signpost(ctx);
  else if(kind==='stairs')stairs(ctx);
  return canvas;
}
// Coordinates represent the object's ground-contact point. Artwork includes a soft shadow.
export function paintStructure(ctx,prop,footX,footY,seed=0){
  if(!KINDS.has(prop))return false;
  const variant=(seed>>>0)%6,key=prop+':'+variant;
  if(!CACHE.has(key))CACHE.set(key,makeArt(prop,variant));
  const sprite=CACHE.get(key);
  if(/building|hall|barn|wall-|column|pillar|ruin|statue/.test(prop))
    paintSunlitSprite(ctx,sprite,0,0,sprite.width,sprite.height,footX-BASE_X,footY-BASE_Y,WIDTH,HEIGHT);
  else ctx.drawImage(sprite,footX-BASE_X,footY-BASE_Y,WIDTH,HEIGHT);
  return true;
}

// Render rear (deck and far rail) before actors, then front after actors.
// Use paintStructure instead when a single composited sprite is preferable.
export function paintBridge(ctx,prop,footX,footY,seed=0,layer='all',rails={rear:true,front:true}){
  if(!BRIDGES.has(prop)||!['rear','front','all'].includes(layer))return false;
  const edges={rear:rails?.rear!==false,front:rails?.front!==false};
  const variant=(seed>>>0)%6,key=prop+':'+variant+':'+layer+':'+Number(edges.rear)+Number(edges.front);
  if(!CACHE.has(key))CACHE.set(key,makeArt(prop,variant,layer,edges));
  ctx.drawImage(CACHE.get(key),footX-BASE_X,footY-BASE_Y,WIDTH,HEIGHT);
  return true;
}
