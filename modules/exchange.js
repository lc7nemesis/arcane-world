import { equipment } from './equipment.js';

// Per actor. A pending request never removes or reserves a world object.
// All transfers commit synchronously after the original grip animation.
export function createExchange(world,actor,receive,place){
  let pending=null;

  function offer(entry){
    if(actor.canEquip===false)return null;
    const definition=equipment.get(entry?.item);
    if(!definition)return null;
    const {category,label}=definition;
    const previous=actor.possession(category);
    return {entry,category,label,previous,command:previous?'TROCAR':'ADQUIRIR'};
  }

  function commit(request,position){
    const {entry,category,previous}=request;
    if(!position || actor.possession(category)!==previous)return false;
    return world.take(entry,position,(item,model)=>{
      if(!actor.acquire(item,model,previous))return false;
      if(previous){
        place(previous,entry);
        world.add(previous.item,previous.model,entry.position,entry.radius);
      }
      receive(item,model);
      return true;
    });
  }

  return {
    offer,
    get waiting(){return pending!==null;},
    request(request,position){
      if(pending || !request || actor.mode!=='ready' || !position)return false;
      const {entry,previous,category}=request;
      if(world.nearest(position)!==entry || actor.possession(category)!==previous)return false;
      if(previous && !previous.model)return false;
      if(!actor.holding(category))return commit(request,position);
      if(!actor.stow(category))return false;
      pending=request;
      return true;
    },
    update(position){
      if(!pending)return null;
      const request=pending;
      if(!position || world.nearest(position)!==request.entry){
        pending=null;
        return false;
      }
      if(actor.mode!=='ready')return null;
      pending=null;
      return commit(request,position);
    }
  };
}
