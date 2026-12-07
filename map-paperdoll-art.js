// Anchors use the unmirrored source cel's pixel coordinates, measured from the foot pivot.
const anchors={
  greatsword:[[-4,-69,-5,-38],[-1,-69,-6,-37],[1,-64,-11,-35],[-3,-70,-4,-38],[-5,-67,-7,-38],[0,-64,-10,-35]],
  samurai:[[1,-70,-1,-37],[4,-70,0,-36],[-4,-62,-3,-35],[0,-70,1,-38],[1,-68,0,-37],[-3,-63,-2,-35]],
  knight:[[0,-64,-2,-36],[2,-63,-3,-36],[-3,-61,-6,-35],[3,-65,-2,-37],[2,-63,-4,-38],[1,-62,-4,-35]],
  taoist:[[2,-68,-2,-36],[3,-67,-1,-36],[-1,-60,-5,-34],[1,-67,-3,-36],[2,-65,-3,-36],[-1,-62,-3,-34]],
  hexer:[[1,-68,-2,-36],[3,-65,-4,-37],[-1,-62,-6,-34],[0,-69,-3,-36],[1,-66,-5,-36],[-1,-62,-5,-35]],
  alchemist:[[2,-68,-2,-36],[3,-66,-3,-36],[-2,-61,-6,-35],[1,-68,-2,-36],[3,-65,-4,-36],[-1,-62,-5,-35]],
  mage:[[1,-68,-3,-37],[4,-68,-2,-38],[-1,-60,-8,-34],[1,-67,-3,-36],[4,-67,-4,-37],[-1,-61,-8,-35]],
  priest:[[0,-68,-2,-36],[2,-66,-3,-36],[0,-64,-5,-35],[-1,-68,-2,-37],[3,-67,-3,-35],[0,-64,-5,-35]],
  archer:[[1,-68,-5,-37],[3,-66,-4,-37],[-1,-65,-7,-37],[1,-68,-4,-36],[2,-67,-4,-37],[0,-64,-6,-37]],
  berserker:[[3,-65,-1,-35],[5,-64,-1,-35],[0,-57,-6,-32],[5,-65,-1,-35],[5,-64,-2,-34],[1,-57,-5,-34]],
  ninja:[[3,-66,-1,-36],[4,-65,-1,-36],[-1,-59,-5,-34],[4,-66,-1,-36],[4,-65,-2,-36],[1,-58,-6,-34]],
};

// Shadow cloth, lit cloth, plate or ornament. Tier tint and edges are applied separately.
const pigments={
  taoist:['#29223c','#ded1aa','#b88f48'],hexer:['#27142f','#56355e','#e4d4b2'],
  mage:['#242943','#4b548d','#abb6ed'],priest:['#75644d','#e7e1ce','#e3b75c'],
  samurai:['#282a33','#733a3b','#c1a36f'],ninja:['#141724','#353748','#8c849e'],
  archer:['#26382f','#4e6445','#b49769'],alchemist:['#392d32','#6f574b','#bca578'],
  knight:['#303b4a','#53657a','#c9d2de'],greatsword:['#27252c','#403d47','#89838a'],
  berserker:['#45302e','#78513f','#d1bd9b'],
};
const shades=new Map();
function tint(base,material,amount){
  return '#'+[1,3,5].map(index=>{
    const start=parseInt(base.slice(index,index+2),16),end=parseInt(material.slice(index,index+2),16);
    return Math.round(start+(end-start)*amount).toString(16).padStart(2,'0');
  }).join('');
}

function path(ctx,points){
  ctx.beginPath();
  ctx.moveTo(points[0][0],points[0][1]);
  for(const [x,y] of points.slice(1))ctx.lineTo(x,y);
}
function panel(ctx,points,fill,edge='#171721',weight=.85){
  path(ctx,points);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(edge){ctx.strokeStyle=edge;ctx.lineWidth=weight;ctx.stroke();}
}
function seam(ctx,points,tint,width=.72){
  path(ctx,points);ctx.strokeStyle=tint;ctx.lineWidth=width;ctx.stroke();
}
function dot(ctx,x,y,r,fill){
  ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function metal(ctx,x1,x2,base,shine){
  const gradient=ctx.createLinearGradient(x1,-8,x2,8);
  gradient.addColorStop(0,base);gradient.addColorStop(.43,shine);gradient.addColorStop(1,base);
  return gradient;
}

function insignia(ctx,role,x,y,size,ink,shade){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  if(role==='taoist'){
    dot(ctx,0,0,4.5,ink);
    ctx.fillStyle=shade;ctx.beginPath();ctx.arc(0,0,4.45,-Math.PI/2,Math.PI/2);
    ctx.arc(0,2.22,2.22,Math.PI/2,-Math.PI/2,true);ctx.arc(0,-2.22,2.22,Math.PI/2,-Math.PI/2);
    ctx.closePath();ctx.fill();
    dot(ctx,0,-2.1,.65,ink);dot(ctx,0,2.1,.65,shade);
  }else if(role==='priest'||role==='knight'){
    ctx.fillStyle=ink;ctx.fillRect(-.7,-4,1.4,9);ctx.fillRect(-3.1,-1.55,6.2,1.45);
    dot(ctx,0,-3,.45,shade);
  }else if(role==='mage'){
    panel(ctx,[[0,-5],[1,-1],[4,0],[1,1],[0,5],[-1,1],[-4,0],[-1,-1]],ink,null);
    dot(ctx,0,0,1,shade);
  }else if(role==='samurai'){
    dot(ctx,0,0,3.15,ink);dot(ctx,0,-.8,2.2,shade);
  }else if(role==='hexer'){
    panel(ctx,[[0,-4],[3,-2],[2,1],[1,4],[-1,4],[-2,1],[-3,-2]],ink,null);
    dot(ctx,-1.05,-.6,.7,shade);dot(ctx,1.05,-.6,.7,shade);
  }else if(role==='berserker'){
    panel(ctx,[[1,-5],[-3,0],[-.4,0],[-1.6,4],[3,-1],[.6,-1]],ink,null);
  }else if(role==='alchemist'){
    seam(ctx,[[-1,-4],[1,-4],[1,-1],[3,3],[0,4],[-3,3],[-1,-1],[-1,-4]],ink,1);
    seam(ctx,[[-2,2],[2,2]],ink,.75);
  }else{
    seam(ctx,[[-3,1],[0,-3],[3,1]],ink,1);
    if(role!=='ninja')seam(ctx,[[0,-3],[0,4]],ink,.85);
  }
  ctx.restore();
}

function fabric(ctx,role,colors,side,pose,behind){
  const {dark,cloth,light,edge,fold,tier}=colors;
  const {rear,profile}=side;
  const sweep=pose===2;
  const cuff=sweep?9:14;
  const direction=rear?-1:1;
  if(behind){
    if(['taoist','mage','priest','archer','knight','samurai','hexer'].includes(role)){
      const width={taoist:11,mage:12,priest:10,archer:13,knight:11,samurai:9,hexer:10}[role];
      const hem={taoist:32,mage:33,priest:31,archer:27,knight:26,samurai:19,hexer:29}[role];
      const wind=-profile*4-(sweep?5:pose===1?2:0);
      const outline=[[-width,-12],[width,-12],[width+wind,hem-5],[wind+3,hem],[wind-width-3,hem-4]];
      panel(ctx,outline,role==='knight'?'#602f3d':dark,edge);
      seam(ctx,outline.slice(2),edge,1);
    }
    return;
  }
  const surface=ctx.createLinearGradient(-11,-14,12,19);
  surface.addColorStop(0,fold);
  surface.addColorStop(.30,cloth);
  surface.addColorStop(.69,cloth);
  surface.addColorStop(1,dark);
  if(role==='taoist'){
    panel(ctx,[[-9,-16],[7,-16],[11,-9],[cuff,3],[6,5],[5,0],[8,25],[1,29],[-7,25],[-5,0],[-7,5],[-cuff,3],[-12,-9]],surface);
    panel(ctx,[[-1,-16],[3,-15],[0,2],[4,26],[1,29],[-2,27],[-4,3]],dark);
    seam(ctx,[[-8,-13],[-3,-7],[1,-8],[6,-14]],light,1.25);
    for(const x of [-1,1])seam(ctx,[[x*(cuff-1),2],[x*7,3],[x*9,-4]],edge,1.15);
  }else if(role==='hexer'){
    panel(ctx,[[-7,-17],[4,-16],[9,-10],[6,1],[10,19],[5,28],[-1,24],[-8,28],[-7,17],[-5,0],[-10,-9]],surface);
    panel(ctx,[[-9,-13],[-5,-17],[7,-10],[8,-5],[3,-8],[-6,-9]],dark);
    seam(ctx,[[-7,-12],[-3,-9],[3,-9],[8,-7]],light,1.3);
    for(const [x,y] of [[-5,1],[3,4],[6,1]]){seam(ctx,[[x,-1],[x,y+3]],edge);dot(ctx,x,y+3,1.25,light);}
    seam(ctx,[[-6,20],[-2,23],[2,20],[6,24]],edge);
  }else if(role==='mage'){
    panel(ctx,[[-7,-16],[6,-16],[10,-8],[5,0],[8,22],[14,31],[7,33],[0,30],[-8,32],[-13,25],[-6,8],[-6,0],[-9,-8]],surface);
    panel(ctx,[[-5,-13],[-2,-10],[-4,10],[-10,26],[-4,28],[0,21],[2,6],[1,-14]],dark,null);
    seam(ctx,[[-9,27],[-5,29],[0,27],[7,30],[12,29]],edge,1.1);
    for(const [x,y] of [[-5,16],[5,20],[0,25]])dot(ctx,x,y,1.1,light);
  }else if(role==='priest'){
    panel(ctx,[[-8,-16],[7,-16],[11,-11],[sweep?8:12,-1],[7,1],[6,0],[9,22],[6,29],[-6,29],[-9,23],[-5,0],[-7,1],[-(sweep?8:12),-1],[-11,-11]],surface);
    panel(ctx,[[-5,-14],[-1,-10],[-2,2],[-4,26],[-7,25],[-4,2]],light,null);
    panel(ctx,[[5,-14],[2,-11],[2,4],[5,25],[7,25],[4,6]],light,null);
    seam(ctx,[[-7,24],[-4,27],[5,27],[8,24]],edge,1.05);
  }else if(role==='samurai'){
    panel(ctx,[[-11,-17],[9,-17],[11,-11],[8,-1],[12,9],[8,15],[4,12],[0,16],[-3,12],[-8,14],[-12,9],[-8,0],[-12,-8]],surface);
    panel(ctx,[[-15,-15],[-10,-17],[-7,-14],[-8,-4],[-14,-3]],dark);
    if(!sweep)panel(ctx,[[8,-15],[14,-15],[15,-9],[13,-3],[8,-4]],dark);
    for(const y of [-9,-5,-1,7])seam(ctx,[[-7,y],[1,y+1],[7,y-1]],edge,.82);
    seam(ctx,[[-12,-11],[-9,-12],[-7,-9]],light,1.05);
  }else if(role==='ninja'){
    panel(ctx,[[-7,-17],[6,-15],[9,-11],[6,-4],[6,11],[2,16],[-1,12],[-5,15],[-6,10],[-5,-3],[-10,-8]],surface);
    panel(ctx,[[-5,-13],[3,-11],[6,-8],[6,-5],[-6,-11]],dark,null);
    seam(ctx,[[-6,-2],[-1,0],[5,-1]],edge);
    seam(ctx,[[-2,-11],[2,-7],[4,-2]],dark,1.3);
    if(tier>=4)for(const y of [2,4.6,7.2])seam(ctx,[[2,y],[5,y-1]],light);
  }else if(role==='archer'){
    panel(ctx,[[-8,-16],[5,-16],[9,-12],[7,-4],[7,8],[5,15],[-5,16],[-8,9],[-5,-3],[-10,-9]],surface);
    panel(ctx,[[-8,-15],[0,-15],[8,-13],[5,-6],[1,-7],[-7,-9]],dark);
    seam(ctx,[[-6,-12],[-1,-7],[5,-1],[7,9]],light,1.5);
    seam(ctx,[[-6,5],[-1,7],[5,5]],edge,1);
    if(rear)panel(ctx,[[-8,-12],[-5,-8],[-5,10],[-8,15],[-11,11]],light);
  }else if(role==='alchemist'){
    panel(ctx,[[-7,-15],[6,-15],[9,-10],[6,0],[8,19],[3,24],[-1,21],[-7,25],[-9,18],[-5,-1],[-9,-8]],surface);
    panel(ctx,[[-6,-13],[-1,-11],[2,-13],[1,2],[-1,17],[-4,19]],dark,null);
    for(const [x,y] of [[-6,9],[3,7],[-4,15]]){
      panel(ctx,[[x,y],[x+3.6,y-.6],[x+3.4,y+4],[x+.5,y+4.5]],dark,edge,.65);
    }
    seam(ctx,[[-5,2],[2,1],[7,-1]],light,1);
  }else{
    const bone=role==='berserker',knight=role==='knight', pad=knight?13:14;
    const chest=metal(ctx,-10,11,cloth,light);
    panel(ctx,[[-8,-17],[7,-17],[10,-11],[7,-1],[8,8],[1,13],[-7,10],[-7,0],[-10,-9]],chest);
    panel(ctx,[[-pad,-14],[-10,-19],[-6,-15],[-7,-10],[-13,-8],[-16,-10]],light);
    if(!sweep)panel(ctx,[[6,-16],[11,-18],[pad,-14],[14,-10],[9,-9]],cloth);
    panel(ctx,[[-7,1],[0,3],[7,1],[7,7],[0,9],[-8,7]],dark);
    seam(ctx,[[-7,-12],[0,-8],[8,-13]],edge,1.1);
    if(bone){
      panel(ctx,[[-14,-16],[-10,-22],[-7,-15],[-9,-12]],light);
      seam(ctx,[[-7,2],[-4,5],[-1,3],[3,7],[7,4]],'#a5ceef',1);
    }else if(!knight){
      panel(ctx,[[-13,-13],[-11,-22],[-8,-16]],light,edge);
      seam(ctx,[[-6,-5],[0,-3],[6,-6]],edge,1);
    }else if(rear){
      panel(ctx,[[-7,-14],[7,-14],[10,14],[5,22],[1,20],[-7,23],[-9,12]],'#693747',edge);
    }
  }
  const motifX=profile*direction*(rear?3:2),motifY=rear&&role==='knight'?3:-5;
  if(tier>=3)insignia(ctx,role,motifX,motifY,role==='taoist'&&rear?1.45:1,edge,dark);
  if(role!=='samurai'){
    seam(ctx,[[-6,1],[0,2],[6,.5]],dark,2);
    panel(ctx,[[motifX-1.3,0],[motifX+1.3,0],[motifX+1.2,3],[motifX-1.2,3]],light,edge,.55);
  }
}

function hat(ctx,role,colors,{rear,profile}){
  const {dark,cloth,light,edge}=colors, offset=profile*(rear?-1:1);
  if(role==='taoist'){
    panel(ctx,[[-6,-2],[-5,-9],[-2,-12],[3,-12],[6,-6],[6,-2],[-1,0]],dark,edge);
    panel(ctx,[[offset-1,-9],[offset+2,-9],[offset+2,3],[offset,5],[offset-1,2]],light);
    seam(ctx,[[offset,-7],[offset+1,-5],[offset,-4],[offset+1,-2]],dark);
  }else if(role==='hexer'){
    for(const side of [-1,1]){
      panel(ctx,[[side*4,-4],[side*6,-11],[side*10,-16],[side*9,-8],[side*7,-2]],side<0?light:cloth,edge);
      seam(ctx,[[side*4,-4],[side*7,-9]],light);
    }
    panel(ctx,[[-5,-3],[-3,-7],[4,-7],[6,-2],[4,2],[-4,1]],light);
    if(!rear){dot(ctx,-2,-3,.85,dark);dot(ctx,2,-3,.85,dark);}
    seam(ctx,[[5,-1],[7,5]],edge);dot(ctx,7,6,1.05,light);
  }else if(role==='mage'){
    panel(ctx,[[-7,0],[-13,-2],[-9,-5],[-5,-5],[-4,-11],[-1,-18],[5+offset*2,-23],[3+offset,-15],[7,-5],[11,-4],[10,-1]],cloth,edge);
    panel(ctx,[[-4,-6],[-3,-10],[5,-8],[7,-5]],dark);
    insignia(ctx,role,offset,-8,.52,edge,dark);
    seam(ctx,[[-10,-2],[-4,-1],[3,-1],[8,-2]],edge,.85);
  }else if(role==='priest'){
    panel(ctx,[[-5,0],[-6,-7],[-2,-13],[0,-15],[5,-9],[6,-2],[3,1]],cloth,edge);
    panel(ctx,[[-5,-6],[-2,-12],[0,-14],[1,-7],[1,-1],[-4,0]],light,null);
    insignia(ctx,role,offset,-7,.67,edge,dark);
    if(rear)for(const x of [-3,2])seam(ctx,[[x,0],[x,5],[x+1,7]],light,1.1);
  }else if(role==='samurai'){
    panel(ctx,[[-9,5],[-8,-4],[-5,-8],[2,-9],[7,-6],[8,4],[5,2],[4,-1],[-4,0],[-5,4]],dark,edge);
    seam(ctx,[[-8,2],[-6,1],[-5,-3]],light);
    panel(ctx,[[-7,-12],[-2,-7],[2,-7],[8,-13],[7,-9],[4,-5],[-3,-5],[-6,-8]],light,edge);
  }else if(role==='ninja'){
    panel(ctx,[[-6,1],[-7,-5],[-4,-9],[3,-9],[7,-5],[6,1],[4,5],[-3,5]],dark,edge,.65);
    if(!rear)panel(ctx,[[-5,-2],[5,-3],[5,-.8],[-5,.3]],light,null);
    seam(ctx,[[3,-7],[7,-6],[9,-4],[11,-5],[14,-3]],cloth,1.45);
  }else if(role==='archer'){
    panel(ctx,[[-8,5],[-8,-4],[-4,-9],[0,-11],[5,-9],[8,-5],[9,4],[4,3],[4,-3],[1,-6],[-3,-4],[-4,2]],cloth,edge);
    if(rear)panel(ctx,[[-5,2],[-4,-6],[1,-8],[5,-4],[5,5],[0,7]],dark);
    seam(ctx,[[-6,2],[-5,-4],[-1,-8],[3,-7]],light);
  }else if(role==='alchemist'){
    panel(ctx,[[-7,-3],[-5,-6],[6,-6],[8,-3],[7,-1],[-7,0]],dark,edge);
    if(!rear)for(const x of [-2,3]){
      dot(ctx,x+offset,-2.7,2.5,light);dot(ctx,x+offset,-2.7,1.65,'#63aaa6');
      dot(ctx,x+offset+.55,-3.5,.65,'#e4ffca');
    }
  }else if(role==='knight'){
    panel(ctx,[[-6,5],[-7,-5],[-4,-9],[4,-9],[7,-5],[6,4],[3,7],[-3,7]],metal(ctx,-7,7,dark,light),edge);
    if(!rear){
      seam(ctx,[[-5,-1],[5,-1]],dark,1.6);
      seam(ctx,[[offset,-6],[offset,5]],edge,.86);
      for(const x of [-3,-1,2,4])dot(ctx,x,2.5,.46,dark);
    }else seam(ctx,[[0,-7],[1,5]],light);
  }else{
    const bone=role==='berserker';
    panel(ctx,[[-6,3],[-7,-4],[-4,-9],[4,-8],[7,-3],[6,3],[3,1],[1,-1],[-2,0],[-4,3]],bone?dark:metal(ctx,-7,7,dark,light),edge);
    for(const sign of [-1,1]){
      const length=bone?11:8;
      panel(ctx,[[sign*4,-6],[sign*7,-7],[sign*9,-length],[sign*9,-length-4],[sign*11,-length-2],[sign*11,-6],[sign*7,-2]],light,edge);
    }
    if(!rear)seam(ctx,[[-5,0],[0,-2],[5,-1]],dark,1.15);
  }
}

function pigmentsFor(piece,role){
  const tier=piece.tier;
  const key=role+':'+tier+':'+(piece.route??'');
  if(shades.has(key))return shades.get(key);
  const [dark,cloth,light]=pigments[role];
  const cast=tier===3?.19:tier===4?.32:.14;
  const shade=tier===6?(piece.route==='pvp'?'#472942':piece.route==='pve'?'#7a6540':piece.cloth):piece.cloth;
  const edge=tier===6?(piece.route==='pvp'?'#d67bb1':'#e9ce99'):
    tier===5?'#cba572':tint(light,tier===4?'#bda9c7':piece.metal,.43);
  const result={dark:tint(dark,shade,cast),cloth:tint(cloth,shade,cast),light:tint(light,piece.metal,cast*.65),
    fold:tint(cloth,light,.19),edge,tier};
  shades.set(key,result);
  return result;
}

export function paintArmorLayer(ctx,appearance,role,direction,column,pass,now,reduced){
  const row=anchors[role];
  if(!row)return;
  const [headX,headY,hipX,hipY]=row[column];
  const rear=column>2;
  const profiles=[1,.28,0,-.28,-1,-.28,0,.28];
  const side={rear,profile:profiles[direction]};
  const {body,head,feet}=appearance;
  if(body?.vocation){
    const colors=pigmentsFor(body,role);
    ctx.save();ctx.translate(hipX,hipY);
    fabric(ctx,role,colors,side,column%3,pass==='back');
    if(pass==='front'&&colors.tier>=5&&!reduced){
      const age=(now/2200+.5)%1,x=side.profile*5+Math.sin(age*7)*4;
      ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.sin(age*Math.PI)*.60;
      seam(ctx,[[x-1,1+16*age],[x+1,3+16*age]],colors.edge,1.35);
    }
    ctx.restore();
  }
  if(pass==='back')return;
  if(feet?.vocation){
    const colors=pigmentsFor(feet,role);
    const gap=column%3===2?9:5, step=column%3===1?3:0;
    const lean=(hipX+headX)*.25;
    for(const [x,y] of [[lean-gap,-4-step],[lean+gap,-4+step]]){
      if(feet.armorClass==='HEAVY'){
        panel(ctx,[[x-2.8,y-11.8],[x+2,y-13],[x+1.7,y-7],[x-2.5,y-6.2]],colors.light,colors.dark);
        seam(ctx,[[x-.3,y-11.6],[x+.4,y-7.8]],colors.edge,.75);
      }
      panel(ctx,[[x-2.7,y-4.8],[x+1.9,y-5.2],[x+3.1,y+.8],[x-1,y+2],[x-3,y+.6]],colors.cloth,colors.dark);
      seam(ctx,[[x-2,y-2.4],[x+1.8,y-3.2]],colors.edge,.82);
    }
  }
  if(head?.vocation){
    ctx.save();ctx.translate(headX,headY);
    hat(ctx,role,pigmentsFor(head,role),side);ctx.restore();
  }
}
