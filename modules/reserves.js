// Percentages are independent of permanent stats, equipment and combat.
export const reserveKeys=Object.freeze(['life','strength','defense','power']);

export function createReserves(onChange){
  const values=new Map();
  for(const key of reserveKeys){
    values.set(key,100);
    onChange?.(key,100);
  }
  function set(key,value){
    if(!values.has(key)||!Number.isFinite(value))return;
    const percent=Math.max(0,Math.min(100,value));
    if(values.get(key)===percent)return;
    values.set(key,percent);
    onChange?.(key,percent);
  }
  return {get:key=>values.get(key),set};
}
