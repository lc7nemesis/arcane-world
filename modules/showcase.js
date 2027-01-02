import {spawnAppearance} from './wardrobe.js';
import {bestials} from './bestial.js';
import {titan} from './titan.js';

const human={species:'human'};
const [wolf,tiger,lion,simian]=bestials;
function display(anatomy,x,z,body,helmet,cape){
  const appearance=body?{...anatomy,wardrobe:{body,helmet,cape}}:{...anatomy};
  return {x,z,appearance:spawnAppearance(appearance)};
}

// Leave the centre of the entrance walk clear all the way to the bridge.
export const showcase=[
  display(wolf,3.54,3.5),
  display(human,1.18,3.5,'royal','plume','velvet'),
  display(titan,-1.18,3.5,'ranger'),
  display(tiger,-3.54,3.5),
  display(lion,3.8,1),
  display(simian,-3.8,1),
  display(human,3.8,-1.45,'abbot','kettle'),
  display(wolf,-3.8,-1.45),
  display(tiger,3.8,-3.9),
  display(titan,-3.8,-3.9,'clan'),
  display(simian,3.8,-6.35),
  display(lion,-3.8,-6.35)
];
