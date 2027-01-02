import {bestials} from './bestial.js';
import {titan} from './titan.js';

const human={species:'human'};
const [wolf,tiger,lion,simian]=bestials;
function display(anatomy,x,z,body,helmet,cape){
  return {x,z,appearance:{...anatomy,wardrobe:{body,helmet,cape}}};
}

// Leave the centre of the entrance walk clear all the way to the bridge.
export const showcase=[
  display(wolf,3.54,3.5,'ranger','nasal','wool'),
  display(human,1.18,3.5,'royal','plume','velvet'),
  display(titan,-1.18,3.5,'bastion','guard','pilgrim'),
  display(tiger,-3.54,3.5,'road','archer','swallow'),
  display(lion,3.8,1,'sun','crown'),
  display(simian,-3.8,1,'market','spangen','silk'),
  display(human,3.8,-1.45,'abbot','kettle'),
  display(wolf,-3.8,-1.45,'brigand','crest'),
  display(tiger,3.8,-3.9,'lamellar','wing','rags'),
  display(titan,-3.8,-3.9,'clan','great'),
  display(simian,3.8,-6.35,'quilt','sallet'),
  display(lion,-3.8,-6.35,'raven','hound')
];
