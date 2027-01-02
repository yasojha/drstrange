// Source-backed natal configurations; modern, explicitly heuristic timing filter.
// BPHS 48.6, 9, 11–13, 17–18 and Phaladeepika 7.9. A symbolic opportunity
// for increased decision-making authority, not a literal rank or election result.
import {signRulers} from './house-context.js';
import {signDignities} from './planetary-dignity.js';
import {planetaryPeriod} from './kp.js';
import {eligibleAge} from './life-horizons.js';

export const authorityType='authority-gain';
const label='Authority gain';
const title='A possible step into major leadership';
const detail='Selected Raja Yoga and tenth-house dasha themes suggest a window to review for increased decision-making authority. Solar-return agreement and scoring are modern heuristics. This is an exploratory rule, not a prediction of election, coronation, or appointment.';
const check='Count taking on a substantially higher formal decision-making role, such as a public office, executive appointment or formal leadership of an organization. Routine praise, a pay rise, or a title without greater authority does not count.';
const sources=[
 {label:'BPHS 48.6, 9',url:'https://www.siva.sh/brihat-parashara-hora-shastra/48/6-10'},
 {label:'BPHS 48.11–13',url:'https://www.siva.sh/brihat-parashara-hora-shastra/48/11-15'},
 {label:'BPHS 48.17–18',url:'https://www.siva.sh/brihat-parashara-hora-shastra/48/16-20'},
 {label:'Phaladeepika 7.9',url:'https://www.siva.sh/phaladeepika/7/9'},
 {label:'Phaladeepika 1.6–7 (sign dignity)',url:'https://www.siva.sh/phaladeepika/1/6-10'}
];
const lord=(chart,house)=>chart.planets.find(p=>p.name===signRulers[(chart.ascSign+house-1)%12]);
const distinct=(a,b)=>a&&b&&a.name!==b.name;
const dignified=p=>signDignities(p.name,p.sign).some(tag=>tag==='Own sign'||tag==='Exaltation sign');

// Each row keeps its own eligible period lords. A shared lord is never
// misrepresented as two planets in conjunction or exchange.
export function authorityNatalFactors(chart){
 const tenth=lord(chart,10);if(!tenth)return [];
 const factors=[];
 for(const h of [1,9]){
  const other=lord(chart,h);
  if(distinct(tenth,other)&&tenth.house===h&&other.house===10)
   factors.push({id:'exchange-'+h,lords:[tenth.name,other.name],evidence:`Natal: House ${h} and 10 lords exchange signs (${other.name}, ${tenth.name})`});
 }
 for(const h of [5,9]){
  const other=lord(chart,h);
  if(distinct(tenth,other)&&tenth.sign===other.sign)
   factors.push({id:'conjunction-'+h,lords:[tenth.name],evidence:`Natal: House 10 lord ${tenth.name} shares a sign with house ${h} lord ${other.name}`});
 }
 if([1,5,9].includes(tenth.house))
  factors.push({id:'tenth-trine',lords:[tenth.name],evidence:`Natal: ${tenth.name}, ruler of house 10, in house ${tenth.house}`});
 for(const h of [1,5,9]){
  const other=lord(chart,h);
  if(other&&other.house===10&&distinct(other,tenth))
   factors.push({id:'trine-tenth-'+h,lords:[other.name],evidence:`Natal: ${other.name}, ruler of house ${h}, in house 10`});
 }
 // A dignified tenth ruler in an angular/trinal house supports the more
 // general tenth-lord period theme; not itself an exhaustive Raja Yoga.
 if(dignified(tenth)&&[1,4,5,7,9,10].includes(tenth.house))
  factors.push({id:'dignified-tenth',lords:[tenth.name],evidence:`Natal: ${tenth.name}, ruler of house 10, in own or exaltation sign`});
 return factors;
}

// Modern solar-return corroboration; these are not claimed as classical
// timing verses. The evidence is scoped to house 10, not generic income.
export function authorityReturnEvidence(chart){
 const tenth=lord(chart,10);if(!tenth)return [];
 const evidence=[];
 if([1,5,9,10].includes(tenth.house))
  evidence.push(`${tenth.name}, ruler of house 10, in house ${tenth.house}`);
 for(const p of chart.planets){
  if(p.name!==tenth.name&&['Sun','Jupiter'].includes(p.name)&&p.house===10)
   evidence.push(`${p.name} in house 10`);
 }
 return evidence;
}

// Tests can supply a fixed period to independently verify the scoring gate.
// Both distinct activated lords must support the same natal configuration
// for the highest band, not two unrelated or duplicated factors.
export function authorityCandidate({natalFactors,natal,annual,monthly,age,start,end,solarYear,solarMonth,era,period}){
 if(!eligibleAge(authorityType,age)||!natalFactors.length||(!annual.length&&!monthly.length))return null;
 period??=planetaryPeriod(natal.planets.find(p=>p.name==='Moon').longitude,new Date(natal.date),new Date((+start+ +end)/2));
 const active=[...new Set([period.maha,period.bhukti])];
 const activated=natalFactors.filter(f=>f.lords.some(l=>active.includes(l)));
 if(!activated.length)return null;
 const dual=activated.some(f=>active.length===2&&active.every(l=>f.lords.includes(l)));
 const both=annual.length>0&&monthly.length>0;
 if(!dual&&!both)return null;
 const strength=both?(dual?'Super Strong':'Strong'):'Mid';
 const score=2+Number(dual)+Math.min(2,annual.length)+Math.min(2,monthly.length);
 const evidence=[...activated.map(f=>f.evidence),
  `Vimshottari at window midpoint: ${period.maha} / ${period.bhukti}`,
  ...annual.map(s=>'Annual: '+s),...monthly.map(s=>'Solar month: '+s)];
 return {id:`milestone-${authorityType}-${solarYear}-${solarMonth}`,type:authorityType,label,title,detail,check,
  start,end,age,era,solarYear,kind:'good',strength,signalLevel:strength,score,evidence,sources,
  authority:{dual,both,active,natalFactorIds:activated.map(f=>f.id)}};
}

// Retain the best evidenced window per solar year, not merely a lifetime
// top five. A past review can therefore find later leadership windows too.
export function selectAuthorityWindows(candidates){
 const rank={ 'Super Strong':0, Strong:1, Mid:2 };
 const byYear=new Map();
 for(const event of [...candidates].sort((a,b)=>rank[a.strength]-rank[b.strength]||b.score-a.score||+a.start-+b.start)){
  const key=event.era+'-'+event.solarYear;
  if(!byYear.has(key))byYear.set(key,event);
 }
 return [...byYear.values()].sort((a,b)=>+a.start-+b.start);
}
