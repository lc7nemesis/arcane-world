// Life and power are capacities. Strength and defense are physical ratings.
export const attributeKeys=Object.freeze(['life','strength','defense','power']);
export const reserveKeys=Object.freeze(['life','power']);

export function createAttributes(initial={}){
  const permanent=new Map(attributeKeys.map(key=>[key,100]));
  const current=new Map();
  const listeners=new Set();
  function percent(key){
    if(current.has(key))return 100*(current.get(key)/permanent.get(key));
  }
  function publish(key){
    for(const listener of listeners)listener(key,permanent.get(key),percent(key));
  }
  function set(key,value){
    if(!permanent.has(key)||!Number.isFinite(value)||value<=0||value===permanent.get(key))return;
    permanent.set(key,value);
    if(current.get(key)>value)current.set(key,value);
    publish(key);
  }
  for(const key of attributeKeys)set(key,initial[key]);
  for(const key of reserveKeys)current.set(key,permanent.get(key));
  return {
    get:key=>permanent.get(key),set,
    reserves:{
      get:key=>current.get(key),percent,
      set(key,value){
        if(!current.has(key)||!Number.isFinite(value))return;
        const next=Math.max(0,Math.min(value,permanent.get(key)));
        if(current.get(key)===next)return;
        current.set(key,next);
        publish(key);
      }
    },
    subscribe(listener){
      listeners.add(listener);
      for(const key of attributeKeys)listener(key,permanent.get(key),percent(key));
      return ()=>listeners.delete(listener);
    }
  };
}
