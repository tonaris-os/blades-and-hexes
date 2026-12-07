export class ObjectPool {
  #free=[];
  #active=[];
  constructor(capacity){
    for(let i=0;i<capacity;i++)this.#free.push({});
  }
  get size(){return this.#active.length;}
  get free(){return this.#free.length;}
  acquire(data){
    if(!this.#free.length)return null;
    const slot=this.#free.pop();
    Object.assign(slot,data);
    this.#active.push(slot);
    return slot;
  }
  each(now,visit,expire){
    for(let i=this.#active.length-1;i>=0;i--){
      const slot=this.#active[i];
      if(slot.end<=now){
        expire?.(slot);
        for(const key in slot)delete slot[key];
        this.#free.push(slot);
        this.#active[i]=this.#active.at(-1);
        this.#active.pop();
      }else if(slot.start<=now&&visit)visit(slot);
    }
  }
}

