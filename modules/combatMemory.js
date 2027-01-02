// A command has one identity per style, regardless of limb, height or
// reversed animation. Families also span related commands and weapons.
const styles={sword:1,axe:2,colossal:3,twinblade:4,scythe:5,trident:6};
const bare=[0,0,0,1,1];       // punches, kicks
const armed=[2,3,3,4,5];      // frontal, diagonal, horizontal, overhead
const defense=[6,7,8,9,10];    // guard, evasions, repulsion
const size=10;

export function createCombatMemory(){
  const ids=new Uint8Array(size),families=new Uint8Array(size);
  let cursor=0,count=0,sequence=-1;
  function record(id,family){
    ids[cursor]=id;
    families[cursor]=family;
    cursor=(cursor+1)%size;
    if(count<size)count++;
  }
  function penalty(id,family){
    let cost=0,weight=1,run=true,age=0;
    const defensive=id>=35;
    for(let n=0;n<count;n++){
      const slot=(cursor+size-1-n)%size;
      // A parry between two punches does not make the second punch novel.
      if((ids[slot]>=35)!==defensive)continue;
      if(families[slot]!==family)run=false;
      else cost+=weight*.26+(run?.87+.43*age:0);
      if(ids[slot]===id)cost+=.24+weight*(age===0?4.6:1.64);
      age++;
      weight*=defensive?.84:.62;
    }
    return cost;
  }
  return {
    get length(){return count;},
    observe(action){
      // An accepted input may still be interrupted before the next swing.
      if(action.mode!=='attack'||!action.motion||sequence===action.sequence)return;
      sequence=action.sequence;
      const i=action.motion.index;
      record((action.wielded?styles[action.item]*5:0)+i,(action.wielded?armed:bare)[i]);
    },
    attackCost(action,i){
      return penalty((action.wielded?styles[action.item]*5:0)+i,(action.wielded?armed:bare)[i]);
    },
    defended(i){record(35+i,defense[i]);},
    defenseCost(i){return penalty(35+i,defense[i]);}
  };
}
