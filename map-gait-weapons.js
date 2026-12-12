const ink='#191614';

function outline(c,points,fill,edge=ink,width=.8){
  c.beginPath();
  c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.closePath();
  c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}

function line(c,points,color,width=.8){
  c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.lineWidth=width;c.strokeStyle=color;c.stroke();
}

function orb(c,x,y,r,inner,outer){
  const fill=c.createRadialGradient(x-r*.32,y-r*.32,.25,x,y,r);
  fill.addColorStop(0,inner);fill.addColorStop(1,outer);
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
  c.strokeStyle=ink;c.lineWidth=.65;c.stroke();
}

function straightBlade(c,length,width,wood=false,finish){
  const edge=finish?.trim??(wood?'#dd9f52':'#e0e3d9'), dark=wood?'#63331f':'#5d625e';
  outline(c,[[0,-width*.49],[length-9,-width*.42],[length,0],[length-9,width*.42],[0,width*.49]],dark);
  outline(c,[[0,0],[length-8,-width*.26],[length,0],[length-9,width*.42],[0,width*.49]],finish?.metal??(wood?'#b96e38':'#939c9a'),null);
  line(c,[[1,-width*.45],[length-9,-width*.40],[length,0]],edge,.9);
  line(c,[[1,.35],[length-9,0]],wood?'#edbc73':'#ccd2cb',.65);
  outline(c,[[-10,-1.65],[-1,-1.65],[-1,1.65],[-10,1.65]],'#513728');
  for(let i=-9;i<-1;i+=2)line(c,[[i,-1.5],[i+1,1.5]],'#a47946',.6);
  outline(c,[[-2,-width*.77],[2,-width*.72],[1,width*.76],[-3,width*.82]],finish?.trim??(wood?'#895638':'#a69872'));
  orb(c,-10,0,2.15,'#ccb781','#554529');
}

function demonBlade(c,length,finish){
  const lacquer=c.createLinearGradient(0,-6,0,4);
  lacquer.addColorStop(0,finish?.trim??'#79475f');
  lacquer.addColorStop(.32,finish?.metal??'#39253c');
  lacquer.addColorStop(.74,'#180e20');lacquer.addColorStop(1,'#660e2e');
  c.beginPath();c.moveTo(4,-2.2);
  c.bezierCurveTo(length*.44,-1.7,length*.78,-4,length+1,-8);
  c.lineTo(length-1,-3.6);c.bezierCurveTo(length*.69,2.6,length*.30,3.1,4,2.6);
  c.closePath();c.fillStyle=lacquer;c.fill();c.lineWidth=.82;c.strokeStyle='#170b17';c.stroke();
  c.beginPath();c.moveTo(4,2);c.bezierCurveTo(length*.41,2.3,length*.78,.4,length,-5.6);
  c.strokeStyle=finish?.trim??'#ff6484';c.lineWidth=1.04;c.stroke();
  c.beginPath();c.moveTo(6,.55);
  for(let i=1;i<10;i++){
    const q=i/10;
    c.lineTo(length*q+5,1-6*q*q*q+Math.sin(i*Math.PI*.55)*.68);
  }
  c.strokeStyle=finish?.metal??'#bc344f';c.lineWidth=.53;c.stroke();
  outline(c,[[-11,-1.8],[4,-1.6],[4,2],[-11,1.8]],'#251e22','#533750');
  for(let x=-9;x<2;x+=3){
    line(c,[[x,-1.3],[x+2.5,1.3]],'#e0be92',.47);
    line(c,[[x,1.3],[x+2.5,-1.3]],'#8c4155',.47);
  }
  c.beginPath();c.ellipse(4,0,2,4.35,0,0,Math.PI*2);
  c.fillStyle='#473038';c.fill();c.strokeStyle='#c39455';c.lineWidth=.75;c.stroke();
  line(c,[[-10.8,-1.4],[-10.8,1.6]],'#d6a970',1);
}

export function paintDemonKatana(c,grip,tip,finish){
  c.save();c.translate(grip.x,grip.y);
  c.rotate(Math.atan2(tip.y-grip.y,tip.x-grip.x));
  demonBlade(c,Math.hypot(tip.x-grip.x,tip.y-grip.y),finish);
  c.restore();
}

export function paintWarAxe(c,length,cold,finish){
  const tint=cold?'#77dafe':'#ff6740', edge=cold?'#d6f6ff':'#ffda9d';
  const steel=c.createLinearGradient(length-16,-13,length+11,18);
  steel.addColorStop(0,finish?.trim??'#c8bdad');
  steel.addColorStop(.34,finish?.metal??(cold?'#526c7d':'#5e4f52'));
  steel.addColorStop(.72,'#272a34');
  steel.addColorStop(1,'#605e66');
  outline(c,[[-15,-2],[length+3,-2.6],[length+4,0],[length+3,2.6],[-15,2]],'#775237',ink);
  for(let i=-13;i<length-10;i+=4)line(c,[[i,-2],[i+2,2]],i<5?'#c29866':'#412e27',.8);
  c.beginPath();
  c.moveTo(length-13,-16);c.quadraticCurveTo(length+4,-22,length+13,-13);
  c.quadraticCurveTo(length+9,-4,length+4,0);
  c.quadraticCurveTo(length+9,4,length+13,14);
  c.quadraticCurveTo(length+2,20,length-14,16);
  c.quadraticCurveTo(length-10,9,length-5,4);
  c.lineTo(length-9,0);c.lineTo(length-5,-4);
  c.quadraticCurveTo(length-10,-10,length-13,-16);c.closePath();
  c.fillStyle=steel;c.fill();c.strokeStyle=ink;c.lineWidth=1.3;c.stroke();
  c.beginPath();
  c.moveTo(length-12,-16);c.quadraticCurveTo(length+4,-21,length+12,-13);
  c.moveTo(length-13,16);c.quadraticCurveTo(length+3,20,length+12,14);
  c.strokeStyle=edge;c.lineWidth=1.4;c.stroke();
  line(c,[[length-10,-13],[length-2,-12],[length+2,-9],[length-3,-3],[length+4,-1],[length-2,5],[length+6,12]],finish?.light??tint,1.1);
  orb(c,length-4,0,2.1,edge,tint);
}

function weaponProfile(c,type,length,face,finish){
  if(type==='sword'||type==='greatsword'||type==='peach'){
    straightBlade(c,length,type==='greatsword'?11:type==='peach'?5:6,type==='peach',finish);
  }else if(type==='katana'||type==='wakizashi'){
    demonBlade(c,length,{trim:type==='katana'?'#ff3b5c':'#9d4edd',...finish});
  }else if(type==='emberAxe'||type==='frostAxe'){
    paintWarAxe(c,length,type==='frostAxe',finish);
  }else if(type==='hammer'){
    const metal=c.createLinearGradient(0,-7,0,7);
    metal.addColorStop(0,finish?.trim??'#e0bf93');metal.addColorStop(.35,finish?.metal??'#817a73');metal.addColorStop(1,'#3c3537');
    outline(c,[[-5,-1.8],[length,-2.25],[length,2.25],[-5,1.85]],'#634333');
    line(c,[[-3,-1],[length-1,-1.2]],'#ae7d52',.85);
    const at=length-2;
    outline(c,[[at-6,-8],[at+5,-8],[at+8,-5],[at+8,5],[at+5,7],[at-6,7],[at-8,5],[at-8,-5]],metal,ink,1.1);
    outline(c,[[at+4,-7],[at+7,-5],[at+7,5],[at+4,6]],'#5c5154','#a19081');
    line(c,[[at-6,-6.6],[at+4,-6.6]],'#ecd0a6',1);
    line(c,[[at-4,-1.5],[at,-4],[at+3,0],[at-1,3],[at-4,-1.5]],'#d39b63',.65);
  }else if(type==='kunai'){
    outline(c,[[-6,-1.5],[4,-1.5],[7,-4],[length,0],[7,4],[4,1.5],[-6,1.5]],finish?.metal??'#6d727b');
    outline(c,[[6,0],[7,-3.5],[length,0]],finish?.trim??'#c5cbd1',null);
    c.strokeStyle='#b3a598';c.lineWidth=1.2;c.beginPath();c.arc(-6,0,2.1,0,Math.PI*2);c.stroke();
  }else if(type==='bow'){
    const wing=Math.max(12,length);
    line(c,[[-wing,-11],[wing,-11]],'#e0d5a2',.65);
    c.beginPath();c.moveTo(-wing,-12);
    c.bezierCurveTo(-wing*.86,4,-wing*.27,5,0,0);
    c.bezierCurveTo(wing*.27,5,wing*.86,4,wing,-12);
    c.strokeStyle='#211a12';c.lineWidth=4;c.stroke();
    c.strokeStyle=finish?.metal??'#845335';c.lineWidth=2.5;c.stroke();
    c.strokeStyle=finish?.trim??'#c39465';c.lineWidth=.65;c.stroke();
    line(c,[[-4,-.7],[4,-.7]],'#c1ae84',2.7);
  }else if(type==='staff'||type==='scepter'){
    const tail=face.tail??16;
    outline(c,[[-tail,-1.35],[length-3,-1.6],[length-3,1.5],[-tail,1.35]],finish?.metal??(type==='staff'?'#614835':'#a47c43'));
    line(c,[[-tail,-.75],[length-3,-.7]],'#d0a46d',.75);
    if(type==='staff'){
      outline(c,[[length-11,0],[length-4,-5],[length+3,0],[length-4,5]],'#b09655');
      outline(c,[[length-10,0],[length-4,-3.7],[length+1,0],[length-4,3.8]],finish?.metal??'#49a7bc',finish?.trim??'#c4e5dc');
      line(c,[[length-8,0],[length-4,-2.5],[length-1,0]],'#e7ffeb',.8);
    }else{
      orb(c,length-3,0,4.6,finish?.trim??'#fff3b5',finish?.metal??'#aa7746');
      line(c,[[length+1,-4],[length+1,4]],'#fbe0a4',1.2);
      line(c,[[length-2,0],[length+5,0]],'#eaca7d',1.2);
    }
  }
}

export function paintGaitWeapon(c,item,finish){
  const {kind,grip,tip}=item;
  c.save();
  c.translate(grip.x,grip.y);
  const angle=Math.atan2(tip.y-grip.y,tip.x-grip.x);
  const length=Math.max(3,Math.hypot(tip.x-grip.x,tip.y-grip.y));
  if(kind==='shield'){
    const extent=item.extent;
    const w=Math.max(3,extent);
    const fill=c.createLinearGradient(-w,-11,w,15);
    fill.addColorStop(0,finish?.metal??(item.front?'#637892':'#a99066'));
    fill.addColorStop(1,item.front?'#202c43':'#3e2d24');
    outline(c,[[-w+1,-12],[w-2,-12],[w,2],[w*.71,13],[0,24],[-w*.7,13],[-w,3]],fill,finish?.trim??'#997f52',1.5);
    line(c,[[-w+2,-10],[-w+2,5],[-w*.62,13],[0,21]],'#e3c17e',.8);
    if(item.front){
      line(c,[[-w*.72,-1],[0,6],[w*.68,-1]],'#c8a46a',1.65);
      line(c,[[-w*.58,4],[0,10],[w*.55,4]],'#ecc58a',.75);
    }else{
      line(c,[[-w*.67,0],[w*.67,0]],'#362824',2.3);
      line(c,[[-w*.6,10],[w*.6,10]],'#4a3229',1.6);
    }
  }else if(kind==='bowl'){
    c.beginPath();c.ellipse(0,-.8,7.8,4.2,0,0,Math.PI*2);c.fillStyle=finish?.metal??'#c99453';c.fill();c.strokeStyle=ink;c.stroke();
    c.beginPath();c.ellipse(0,-2,7.1,2.8,0,0,Math.PI*2);c.fillStyle='#412b2d';c.fill();c.strokeStyle='#dbae68';c.lineWidth=1;c.stroke();
    c.beginPath();c.ellipse(-.5,-2,4,1.3,0,0,Math.PI*2);c.fillStyle='#904a78';c.fill();
  }else if(kind==='skull'){
    c.rotate(item.wiggle*.45);
    orb(c,.3,-1.5,5.8,finish?.trim??'#ead4ad',finish?.metal??'#967653');
    outline(c,[[-3,-1],[4,-1],[4,4],[1,6],[-2,5]],'#b79770');
    orb(c,-1.8,-.35,1.55,'#52393a','#281d21');orb(c,2.45,-.3,1.5,'#52393a','#281d21');
    line(c,[[-1,4],[3,4]],'#674c40',.7);
  }else if(kind==='flask'){
    c.rotate(item.wiggle);
    outline(c,[[-2,-9],[2,-9],[2,-5],[5,-2],[5,4],[2.5,6],[-3,6],[-5,3],[-5,-2],[-2,-5]],finish?.metal??'#294e48',finish?.trim??'#b2c7a4');
    outline(c,[[-4,.2],[4,-1],[4,4],[1,5],[-2,5],[-4,3]],'#55d6a1',null);
    line(c,[[-1,-8],[2,-8]],'#b48759',2);
    c.save();c.globalCompositeOperation='lighter';orb(c,-1,1,2.2,'#9efcc7','#205b43');c.restore();
  }else if(kind==='book'){
    c.rotate(item.wiggle-.1);
    outline(c,[[-6,-7],[5,-6],[7,6],[-5,7]],finish?.metal??'#82473d',finish?.trim??'#2f2025');
    line(c,[[-4,-5],[5,-4],[6,5],[-4,6]],'#e3c78f',.85);
    line(c,[[.8,-3],[1.4,4]],'#e6c47b',1);line(c,[[-2,0],[4,.6]],'#f2d69e',1);
  }else if(kind==='mirror'){
    const rim=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*8,Math.sin(i*Math.PI/4)*7]);
    outline(c,rim,finish?.metal??'#8b6548',finish?.trim??'#e5c897');
    orb(c,0,0,3.8,'#d9e4d6','#585d5c');
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      line(c,[[Math.cos(a)*5,Math.sin(a)*4.8],[Math.cos(a)*7,Math.sin(a)*6]],finish?.trim??'#e5c897',.65);
    }
  }else if(kind==='crossbow'){
    c.rotate(item.wiggle-.48);
    outline(c,[[-8,1],[8,-2],[10,0],[0,2],[-7,4]],finish?.metal??'#886b46');
    line(c,[[1,-7],[6,-3],[6,0],[5,4],[1,7]],finish?.trim??'#e3c08a',2);
    line(c,[[1,-7],[2,0],[1,7]],'#e9d8b7',.8);
  }else if(kind==='talisman'){
    c.rotate(item.wiggle+.2);
    outline(c,[[-2,-4],[3,-5],[4,7],[-2,8]],'#dfac4b','#9d4f35');
    line(c,[[.3,-2],[2,0],[-.2,3],[2,5]],'#aa3931',.8);
  }else{
    c.rotate(angle);
    weaponProfile(c,kind,length,item,finish);
  }
  c.restore();
}


export function paintReforgedWeapon(c,id,x,y,angle,paint,{attack=false,phase=0,short=false}={}){
  const {dark,trim,glow}=paint;
  c.save();c.translate(x,y);c.rotate(angle);
  if(id==='greatsword'){
    const tip=92;
    outline(c,[[-23,-2],[-2,-2],[0,-6],[77,-5],[tip,0],[77,5],[0,6],[-2,2],[-23,2]],'#5c3e3a');
    outline(c,[[2,-4],[76,-3.5],[tip,0],[76,1],[2,1]],'#b29280',null);
    line(c,[[3,-4],[76,-3.5],[tip,0]],'#fbd6a0',1.1);
    line(c,[[6,2],[75,2],[85,0]],glow,1.25);
    for(let i=12;i<72;i+=9)line(c,[[i,1],[i+2,-2],[i+4,1]],'#f6a15c',.85);
    outline(c,[[-5,-11],[3,-10],[1,-3],[1,3],[3,10],[-5,11],[-4,3],[-4,-3]],'#c4864b');
    orb(c,-23,0,3,'#fcdca0','#925037');
  }else if(id==='berserker'){
    paintWarAxe(c,short?30:34,short,paint.axeFinish);
  }else if(id==='ninja'){
    const tip=short?-26:-32;
    outline(c,[[tip,0],[-14,-3.5],[-8,-1.5],[2,-1.3],[2,1.3],[-8,1.5],[-14,3.5]],'#667385');
    line(c,[[tip,0],[-14,-.2],[-8,-1]],'#d6c7eb',.75);
    c.lineWidth=1.25;c.strokeStyle=glow;
    c.beginPath();c.arc(3,0,2.1,0,Math.PI*2);c.stroke();
  }
  c.restore();
  if(id==='archer'){
    c.save();c.translate(x,y);c.scale(Math.cos(angle)<0?-1:1,1);
    c.beginPath();c.moveTo(-4,-24);c.bezierCurveTo(11,-25,7,-10,11,0);
    c.bezierCurveTo(7,12,12,23,-5,25);
    c.strokeStyle='#241b19';c.lineWidth=4.1;c.stroke();
    c.strokeStyle='#b28b4e';c.lineWidth=2.5;c.stroke();
    c.strokeStyle='#b7e6a0';c.lineWidth=.75;c.stroke();
    line(c,[[-4,-24],[attack?-19:-4,0],[-5,25]],'#d2e0bf',.65);
    if(attack){
      line(c,[[-19,0],[30,0]],glow,1.3);
      outline(c,[[27,-2],[35,0],[27,2],[29,0]],'#d7ffcd',null);
    }
    c.restore();
  }
  if(id==='mage'||id==='priest'){
    const sacred=id==='priest';
    c.save();c.translate(x,y);c.rotate(angle);
    outline(c,[[-2,-34],[1,-35],[1,25],[-1,28]],sacred?'#a8793b':'#566a81',dark);
    line(c,[[0,-34],[.25,22]],sacred?'#f6d693':'#bdcfdf',.75);
    if(sacred){
      const dangle=phase*4-2;
      outline(c,[[0,-47],[9,-42],[9,-33],[0,-28],[-9,-33],[-9,-42]],'#ab6f32','#f6db9c',.85);
      line(c,[[-4,-38],[4,-38],[0,-38],[0,-43],[0,-32]],'#fff0bd',1.7);
      line(c,[[8,-35],[10+dangle,-20],[10+dangle,-16]],'#e3b76d',.7);
      outline(c,[[6+dangle,-16],[14+dangle,-16],[13+dangle,-12],[10+dangle,-10],[7+dangle,-12]],'#bd8549','#fbeaab',.8);
      orb(c,10+dangle,-15,2.15,'#ffffda',glow);
    }else{
      outline(c,[[0,-49],[7,-40],[4,-31],[-3,-29],[-7,-38]],'#4c91c9','#b5e8fb',.85);
      outline(c,[[0,-49],[2,-38],[-3,-29],[-7,-38]],'#abebfc',null);
      line(c,[[-5,-33],[-2,-29],[3,-29],[6,-34]],trim,1.6);
    }
    c.restore();
  }
  if(id==='alchemist'&&attack){
    c.save();c.translate(x,y);c.rotate(angle);
    outline(c,[[1,-4],[7,-4],[7,-2],[11,1],[10,6],[1,6],[-1,1],[1,-2]],'#4fc7a1','#afffe1',.85);
    line(c,[[2,-1],[2,3],[6,4]],'#d8ffee',.85);
    c.restore();
  }
}
