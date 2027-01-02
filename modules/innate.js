// Innate techniques belong to the actor, independently of ring ownership.
// No techniques are granted at this stage.
export function createInnatePowers(){
  const known=new Map();
  return {
    get size(){return known.size;},
    get(id){return known.get(id);},
    register(id,technique){known.set(id,technique);}
  };
}
