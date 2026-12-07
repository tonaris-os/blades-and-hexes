// One lifetime for periodic background work, including when a page is cached or hidden.
const tasks=new Set();
let hooked=false,pageOpen=true;

function refresh(){
  const visible=pageOpen&&!document.hidden;
  for(const task of tasks){
    if(visible&&!task.handle)task.handle=setInterval(task.run,task.period);
    else if(!visible&&task.handle){clearInterval(task.handle);task.handle=0;}
  }
}
export function visibleInterval(run,period){
  if(!hooked){
    hooked=true;
    document.addEventListener('visibilitychange',refresh);
    addEventListener('pagehide',()=>{pageOpen=false;refresh();});
    addEventListener('pageshow',()=>{pageOpen=true;refresh();});
  }
  const task={run,period,handle:0};
  tasks.add(task);refresh();
  return ()=>{
    clearInterval(task.handle);tasks.delete(task);
  };
}
export const periodicTaskCount=()=>tasks.size;

