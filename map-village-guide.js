import { villageAges,villageBuildings,villageUnits } from './map-village-rts-data.js';

const resourceJobs={food:'狩獵肉類',wood:'採集木頭',gold:'採集黃金',stone:'開採石頭'};
const ready=b=>b.hp>0&&!b.work;
const hint=(stage,tab,text,kind,workerJob)=>({stage,tab,text,kind,workerJob});

export function villageGuide(state,wallet){
  if(!state||state.onboardingComplete)return null;
  const workers=state.units.filter(unit=>unit.kind==='villager');
  const building=kind=>state.buildings.find(b=>b.kind===kind&&b.hp>0);
  const completed=kind=>state.buildings.some(b=>b.kind===kind&&ready(b));
  const first=workers[0];
  const resource=(stage,cost)=>{
    const missing=Object.entries(cost).find(([kind,count])=>state.resources[kind]<count);
    if(!missing)return null;
    const [kind,count]=missing;
    return workers.some(worker=>worker.job===kind)?
      hint(stage,null,'等待村民搬回物資（'+state.resources[kind]+'/'+count+'）'):
      hint(stage,'workers','村民 → '+resourceJobs[kind]+'（需 '+count+'）',null,kind);
  };
  const build=kind=>{
    const def=villageBuildings[kind],site=building(kind);
    if(site&&!ready(site)){
      const assigned=workers.some(worker=>['build','repair'].includes(worker.job)&&worker.target===site.id);
      return assigned?hint(kind,null,'等待'+def.name+'完工'):
        hint(kind,'workers','村民 → 建造／維修'+def.name,null,'build');
    }
    return resource(kind,def.cost)??hint(kind,'build','建造 → 選擇'+def.name,kind);
  };
  if(!first)return hint('workers','workers',state.rebuild?'村民 → 安置首位村民':'村民 → 訓練新村民');
  if(!completed('house')){
    if(!building('house')&&!state.resources.wood&&!workers.some(worker=>worker.job==='wood'))
      return hint('wood','workers','村民 → 指派「村民 1」採集木頭',null,'wood');
    return build('house');
  }
  if(!completed('mint')){
    const next=villageAges[1],center=building('center');
    if(state.age<1){
      const needed=next.requires.find(kind=>!completed(kind));
      if(needed)return build(needed);
      if(center?.queue.some(order=>order.kind==='age'))return hint('age',null,'等待升級至封建時代');
      return resource('age',next.cost)??hint('age','overview','領地事務 → 升級至封建時代');
    }
    return build('mint');
  }
  if(state.units.some(unit=>unit.kind!=='villager'&&unit.hp>0))return null;
  if(!completed('barracks'))return build('barracks');
  if(state.buildings.some(b=>b.queue.some(order=>order.kind!=='villager'&&order.kind!=='age')))
    return hint('train',null,'等待第一名士兵完成訓練');
  const recruit=villageUnits.militia;
  if(wallet<recruit.coins)return state.resources.gold<10?
    resource('train',{gold:10}):hint('train','finance','鑄幣廠 → 換取募兵所需潮紋幣');
  return resource('train',recruit.cost)??hint('train','train','軍事與英雄 → 訓練民兵');
}
