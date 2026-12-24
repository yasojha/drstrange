// Traditional rule activation only. Neither the weights nor the derived parental
// chart method have been validated against illness or mortality outcomes.
import {chartAt,wrap} from './engine.js';
import {addMonths} from './forecast.js';
import {vimshottariMahadashas,vimshottariAntardashas} from './kp.js';

const rulers=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const malefics=['Mars','Saturn','Rahu','Ketu'];
const benefics=['Jupiter','Venus'];
export const MARAKA_SUBJECTS=Object.freeze([
 {id:'self',label:'Self',reference:1,karaka:null},
 {id:'father',label:'Father',reference:9,karaka:'Sun'},
 {id:'mother',label:'Mother',reference:4,karaka:'Moon'}
]);
export const derivedHouse=(reference,relative)=>(reference+relative-2)%12+1;
const signAtHouse=(ascSign,house)=>(ascSign+house-1)%12;
const lordAt=(chart,house)=>rulers[signAtHouse(chart.ascSign,house)];
const unique=items=>[...new Set(items)];

export function marakaHouses(reference){
 return {reference,maraka:[2,7].map(h=>derivedHouse(reference,h)),longevity:[3,8].map(h=>derivedHouse(reference,h)),strain:[6,8,12].map(h=>derivedHouse(reference,h))};
}
// Dwadashamsha: the twelve 2.5° portions of a sign begin with that sign.
export const d12Sign=longitude=>{
 const angle=wrap(longitude);
 return (Math.floor(angle/30)+Math.floor(angle%30/2.5))%12;
};
export function dwadashamsha(natal){
 const ascSign=d12Sign(natal.ascendant);
 return {ascSign,planets:natal.planets.map(p=>{
  const sign=d12Sign(p.longitude);
  return {...p,sign,house:(sign-ascSign+12)%12+1};
 })};
}
export function marakaFactors(chart,reference){
 const houses=marakaHouses(reference);
 const lords=unique(houses.maraka.map(h=>lordAt(chart,h)));
 const occupants=chart.planets.filter(p=>houses.maraka.includes(p.house)).map(p=>p.name);
 return {houses,lords,occupants,planets:unique([...lords,...occupants])};
}
// Whole-sign conjunction, seventh aspect, and special Mars/Jupiter/Saturn aspects.
// Node aspects vary by tradition; use conjunction only for nodes in this model.
function contacts(p,sign){
 const gap=(sign-p.sign+12)%12;
 const special={Mars:[3,7],Jupiter:[4,8],Saturn:[2,9]};
 return gap===0||(!['Rahu','Ketu'].includes(p.name)&&(gap===6||special[p.name]?.includes(gap)));
}
function prepare(natal,subject){
 const factors=marakaFactors(natal,subject.reference);
 const houseLord=lordAt(natal,subject.reference);
 const longevityLords=factors.houses.longevity.map(h=>lordAt(natal,h));
 const targets=unique([houseLord,...longevityLords,subject.karaka].filter(Boolean));
 const targetPlanets=natal.planets.filter(p=>targets.includes(p.name));
 const targetSigns=unique([...targetPlanets.map(p=>p.sign),signAtHouse(natal.ascSign,subject.reference)]);
 const natalAfflictions=natal.planets.filter(p=>malefics.includes(p.name)&&targetSigns.some(sign=>contacts(p,sign))).map(p=>p.name);
 const protections=natal.planets.filter(p=>benefics.includes(p.name)&&targetSigns.some(sign=>contacts(p,sign))).map(p=>p.name);
 const d12=subject.id==='self'?null:marakaFactors(dwadashamsha(natal),subject.reference);
 return {factors,targets,targetSigns,natalAfflictions,protections,d12};
}

export function evaluateMaraka(natal,subject,period,transit,prepared=prepare(natal,subject)){
 const {factors,targets,targetSigns,natalAfflictions,protections,d12}=prepared;
 const active=unique([period.maha,period.bhukti]);
 const md=factors.planets.includes(period.maha),ad=factors.planets.includes(period.bhukti);
 const direct=active.filter(name=>factors.planets.includes(name));
 const transitAfflictions=transit.planets.filter(p=>malefics.includes(p.name)&&targetSigns.some(sign=>contacts(p,sign))).map(p=>p.name);
 const transitSupport=transit.planets.filter(p=>benefics.includes(p.name)&&targetSigns.some(sign=>contacts(p,sign))).map(p=>p.name);
 const d12Matches=d12?direct.filter(name=>d12.planets.includes(name)):[];
 const activeStress=active.filter(name=>natal.planets.some(p=>p.name===name&&factors.houses.strain.includes(p.house)));
 const reasons=[];
 for(const [kind,name,matched] of [['Mahadasha',period.maha,md],['Antardasha',period.bhukti,ad]]){
  if(matched){
   const roles=[factors.lords.includes(name)?'lord':null,factors.occupants.includes(name)?'occupant':null].filter(Boolean).join(' and ');
   reasons.push(`${kind}: ${name}, Maraka house ${roles}`);
  }
 }
 if(natalAfflictions.length)reasons.push(`D1 contacts to reference/longevity indicators: ${natalAfflictions.join(', ')}`);
 if(activeStress.length)reasons.push(`Active lords in derived 6/8/12 houses: ${activeStress.join(', ')}`);
 if(d12Matches.length)reasons.push(`D12 Maraka lord/occupant agreement: ${d12Matches.join(', ')}`);
 if(transitAfflictions.length)reasons.push(`Monthly transit contacts: ${transitAfflictions.join(', ')}`);
 if(protections.length)reasons.push(`D1 benefic contacts: ${protections.join(', ')}`);
 if(transitSupport.length)reasons.push(`Monthly benefic contacts: ${transitSupport.join(', ')}`);
 // Editorial rule counts, not probabilities. A repeated MD/AD lord is not two
 // independent findings. Red requires natal and transit corroboration; parental
 // red additionally requires D12 agreement. Benefic contacts temper the result.
 const score=direct.length?Math.max(0,2*direct.length+Number(!!natalAfflictions.length)+Number(!!activeStress.length)+Number(!!transitAfflictions.length)+Number(!!d12Matches.length)-Number(!!protections.length)-Number(!!transitSupport.length)):0;
 const strong=direct.length>0&&natalAfflictions.length>0&&transitAfflictions.length>0&&(!d12||d12Matches.length>0)&&score>=4;
 const level=strong?'strong':direct.length&&score>=2?'moderate':'none';
 return {score,level,reasons,maha:period.maha,bhukti:period.bhukti,targets};
}
export function groupMarakaWindows(segments){
 const windows=[];
 for(const segment of segments){
  if(segment.level==='none')continue;
  const previous=windows.at(-1);
  if(previous&&+previous.end===+segment.start&&previous.level===segment.level){
   previous.end=segment.end;
   if(segment.score>previous.peak.score)previous.peak=segment;
   previous.dashas=unique([...previous.dashas,`${segment.maha} / ${segment.bhukti}`]);
   previous.evidence=unique([...previous.evidence,...segment.reasons]);
  }else{
   windows.push({start:segment.start,end:segment.end,level:segment.level,peak:segment,dashas:[`${segment.maha} / ${segment.bhukti}`],evidence:[...segment.reasons]});
  }
 }
 return windows;
}
export function rankMarakaWindows(windows,limit=5){
 return [...windows].sort((a,b)=>Number(b.level==='strong')-Number(a.level==='strong')||b.peak.score-a.peak.score||(+b.end-+b.start)-(+a.end-+a.start)||+a.start-+b.start).slice(0,limit);
}

export function buildMarakaTimeline(natal,from,to,A,location){
 const birth=new Date(natal.date);
 if(!Number.isFinite(+from)||!Number.isFinite(+to)||from<birth||from>=to)throw Error('Invalid Maraka analysis horizon.');
 const moon=natal.planets.find(p=>p.name==='Moon');
 const periods=[];
 for(const major of vimshottariMahadashas(moon.longitude,birth)){
  if(major.start>=to)break;
  if(major.end<=from)continue;
  for(const minor of vimshottariAntardashas(major)){
   if(minor.subStart<to&&minor.subEnd>from)periods.push({maha:major.maha,bhukti:minor.bhukti,start:minor.subStart,end:minor.subEnd});
  }
 }
 const subjects=MARAKA_SUBJECTS.map(subject=>({...subject,prepared:prepare(natal,subject),segments:[]}));
 // Calculate transit positions once per monthly interval, reused across all
 // subjects. Split at exact computed Antardasha boundaries, not annual buckets.
 for(let i=0;;i++){
  const start=addMonths(from,i);
  if(start>=to)break;
  const end=new Date(Math.min(+to,+addMonths(from,i+1)));
  const transit=chartAt(new Date((+start+ +end)/2),location.lat,location.lon,A);
  for(const period of periods){
   const segmentStart=new Date(Math.max(+start,+period.start)),segmentEnd=new Date(Math.min(+end,+period.end));
   if(segmentStart>=segmentEnd)continue;
   for(const subject of subjects){
    const result=evaluateMaraka(natal,subject,period,transit,subject.prepared);
    subject.segments.push({start:segmentStart,end:segmentEnd,...result});
   }
  }
 }
 return {from,to,subjects:subjects.map(({prepared,...subject})=>{
  const windows=groupMarakaWindows(subject.segments);
  return {...subject,houses:prepared.factors.houses,marakaPlanets:prepared.factors.planets,windows,topWindows:rankMarakaWindows(windows)};
 })};
}
