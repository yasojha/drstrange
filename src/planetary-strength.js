// BPHS 27.7–8: Dig Bala (directional); 27.14: Naisargika Bala (natural).
// Angular reference points are the exact sidereal angles, not sign midpoints.
// Individual components in Virupas; never add these alone as total Shadbala.
import {wrap} from './engine.js';
import {vargaPlacement} from './divisional.js';

const maximumHouse=Object.freeze({Sun:10,Mars:10,Moon:4,Venus:4,Mercury:1,Jupiter:1,Saturn:7});
const naturalOrder=Object.freeze(['Saturn','Mars','Mercury','Jupiter','Venus','Moon','Sun']);
export function directionalStrength(name,longitude,ascendant,midheaven){
 if(!Object.hasOwn(maximumHouse,name))return null;
 if(![longitude,ascendant,midheaven].every(Number.isFinite))throw Error('Invalid directional strength angles.');
 const house=maximumHouse[name];
 const peak=wrap(({1:ascendant,4:midheaven+180,7:ascendant+180,10:midheaven})[house]);
 const zero=wrap(peak+180),delta=wrap(longitude-zero);
 return {house,peak,zero,digBala:Math.min(delta,360-delta)/3};
}
export function naturalStrength(name){
 const index=naturalOrder.indexOf(name);
 return index===-1?null:60*(index+1)/7;
}
// BPHS 27.5: award 15 Virupas independently in each of Rasi and Navamsha.
// One-based even signs favor Moon/Venus; all other classical planets use odd.
export function parityStrength(name,longitude){
 if(!naturalOrder.includes(name))return null;
 if(!Number.isFinite(longitude))throw Error('Invalid parity strength longitude.');
 const {natalSign:rasiSign,sign:navamshaSign}=vargaPlacement(longitude,9);
 const preferredParity=name==='Moon'||name==='Venus'?'Even sign':'Odd sign';
 const preferredIndex=preferredParity==='Even sign'?1:0;
 const rasiBala=rasiSign%2===preferredIndex?15:0;
 const navamshaBala=navamshaSign%2===preferredIndex?15:0;
 return {rasiSign,navamshaSign,preferredParity,rasiBala,navamshaBala,ojayugmaBala:rasiBala+navamshaBala};
}
export function additionalStrengths(chart,midheaven){
 return chart.planets.flatMap(p=>{
  const direction=directionalStrength(p.name,p.longitude,chart.ascendant,midheaven);
  return direction?[{name:p.name,...direction,naisargikaBala:naturalStrength(p.name),...parityStrength(p.name,p.longitude)}]:[];
 });
}
