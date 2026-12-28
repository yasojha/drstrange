// Whole-sign house lordship and directed, full graha aspects.
// Phaladipika 1.6 (sign lords); Brihat Jataka 2.13 / BPHS 26.3–4 (full aspects).
// This is a transparent chart inventory, not a strength or prediction model.
import {divisionalChart} from './divisional.js';

export const signRulers=Object.freeze(['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter']);
const fullAspects={
 Sun:[7],Moon:[7],Mars:[4,7,8],Mercury:[7],Jupiter:[5,7,9],Venus:[7],Saturn:[3,7,10]
};
export function fullSignAspect(planet,targetSign){
 const distance=(targetSign-planet.sign+12)%12+1;
 return Object.hasOwn(fullAspects,planet.name)&&fullAspects[planet.name].includes(distance)?distance:null;
}
const aspectsTo=(chart,sign)=>chart.planets.flatMap(p=>{
 const distance=fullSignAspect(p,sign);
 return distance===null?[]:[{name:p.name,fromHouse:p.house,distance}];
});
const placement=p=>({name:p.name,sign:p.sign,house:p.house});
export function houseContexts(chart){
 return Array.from({length:12},(_,index)=>{
  const house=index+1,sign=(chart.ascSign+index)%12;
  const ruler=chart.planets.find(p=>p.name===signRulers[sign]);
  if(!ruler)throw Error('Missing traditional sign ruler.');
  return {
   house,sign,ruler:placement(ruler),
   occupants:chart.planets.filter(p=>p.sign===sign).map(placement),
   aspects:aspectsTo(chart,sign),
   rulerCompanions:chart.planets.filter(p=>p.name!==ruler.name&&p.sign===ruler.sign).map(placement),
   rulerAspects:aspectsTo(chart,ruler.sign)
  };
 });
}
// Parent-related reference points used in the existing app (Phaladipika 15.21,25–26).
// D12 is shown as a separate placement comparison, not as a new outcome rule.
export function parentContext(natal,house){
 if(house!==4&&house!==9)return null;
 const subject=house===4?'Mother':'Father',karakaName=house===4?'Moon':'Sun';
 const d12=divisionalChart(natal,12);
 const rulerName=signRulers[(natal.ascSign+house-1)%12];
 return {subject,house,
  karaka:placement(natal.planets.find(p=>p.name===karakaName)),
  d12Karaka:placement(d12.planets.find(p=>p.name===karakaName)),
  d12Ruler:placement(d12.planets.find(p=>p.name===rulerName))};
}
