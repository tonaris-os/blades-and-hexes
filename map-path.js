const directions = [
  [-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1],
  [-1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [1, 1, Math.SQRT2],
];

export function canStep(layout, x, y, nx, ny) {
  if (layout.getCell(nx, ny).blocked) return false;
  if (x === nx || y === ny) return true;
  return !layout.getCell(nx, y).blocked && !layout.getCell(x, ny).blocked;
}

export function traceWalkable(layout,a,b,canEnter=()=>true){
  let x=Math.round(a.x), y=Math.round(a.y);
  const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)*5);
  for(let i=1;i<=steps;i++){
    const nx=Math.round(a.x+(b.x-a.x)*i/steps), ny=Math.round(a.y+(b.y-a.y)*i/steps);
    if(!canEnter(nx,ny)||!canStep(layout,x,y,nx,ny))return false;
    x=nx;y=ny;
  }
  return true;
}

class Frontier {
  nodes = [];

  add(node) {
    let index = this.nodes.length;
    this.nodes.push(node);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.nodes[parent].score <= node.score) break;
      this.nodes[index] = this.nodes[parent];
      index = parent;
    }
    this.nodes[index] = node;
  }

  take() {
    const root = this.nodes[0];
    const last = this.nodes.pop();
    if (!this.nodes.length) return root;
    let index = 0;
    while (index * 2 + 1 < this.nodes.length) {
      let child = index * 2 + 1;
      if (child + 1 < this.nodes.length && this.nodes[child + 1].score < this.nodes[child].score) child++;
      if (this.nodes[child].score >= last.score) break;
      this.nodes[index] = this.nodes[child];
      index = child;
    }
    this.nodes[index] = last;
    return root;
  }
}


export const pathSearchLimit=12000;

export function createPathSearch(layout,start,target,canEnter=()=>true,limit=pathSearchLimit){
  const key=(x,y)=>x+','+y;
  const estimate=(x,y)=>{
    const dx=Math.abs(x-target.x),dy=Math.abs(y-target.y);
    return Math.max(dx,dy)+(Math.SQRT2-1)*Math.min(dx,dy);
  };
  const end=key(target.x,target.y),frontier=new Frontier();
  const origin={x:start.x,y:start.y,cost:0,score:0,previous:null};
  const best=new Map([[key(start.x,start.y),origin]]);
  frontier.add(origin);
  let exhausted=false,remaining=Math.min(pathSearchLimit,limit);
  let done=layout.getCell(target.x,target.y).blocked,result=null;
  return {
    get done(){return done;},
    get result(){return result;},
    get capped(){return exhausted;},
    advance(nodes=128,deadline=Infinity,clock=()=>performance.now()){
      for(let count=0;!done&&count<nodes;count++){
        if(!frontier.nodes.length){done=true;break;}
        if(remaining--<=0){done=true;exhausted=true;break;}
        if((count&15)===0&&clock()>deadline){remaining++;break;}
        const node=frontier.take(),id=key(node.x,node.y);
        if(best.get(id)!==node)continue;
        if(id===end){
          const path=[];
          for(let point=node;point.previous;point=point.previous)path.push({x:point.x,y:point.y});
          result=path.reverse();done=true;break;
        }
        for(const [dx,dy,step] of directions){
          const x=node.x+dx,y=node.y+dy,next=key(x,y),cost=node.cost+step;
          if(cost>=(best.get(next)?.cost??Infinity)||!canEnter(x,y)||!canStep(layout,node.x,node.y,x,y))continue;
          const child={x,y,cost,score:cost+estimate(x,y),previous:node};
          best.set(next,child);frontier.add(child);
        }
      }
      return done;
    },
  };
}

export function findPath(layout,start,target,canEnter,limit){
  const search=createPathSearch(layout,start,target,canEnter,limit);
  search.advance(pathSearchLimit+1,Infinity,()=>0);
  return search.result;
}
