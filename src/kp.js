// KP stellar-period cross-check only. This does not calculate KP ayanamsa,
// Placidus cusps, cuspal promises, node agency, or ruling planets.
import {wrap,moonPadaIndex} from './engine.js';
const ORDER=['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'];
const YEARS={Ketu:7,Venus:20,Sun:6,Moon:10,Mars:7,Rahu:18,Jupiter:16,Saturn:19,Mercury:17};
// A declared convention, not a claim that all Jyotisha software uses this year length.
export const VIMSHOTTARI_YEAR_DAYS=365.2425;
const YEAR_MS=VIMSHOTTARI_YEAR_DAYS*86400000,STAR=360/27;
function lunarStar(longitude){
 const angle=wrap(longitude),starIndex=Math.floor(moonPadaIndex(angle)/4);
 const start=starIndex*STAR;
 return {angle,starIndex,start};
}
export function stellarLords(longitude){
 const {angle,starIndex,start}=lunarStar(longitude);
 const starLord=ORDER[starIndex%9];
 let cumulative=0,subLord=ORDER[(starIndex%9+8)%9];
 for(let i=0;i<9;i++){
  const lord=ORDER[(starIndex+i)%9];
  cumulative+=YEARS[lord];
  if(angle<start+STAR*cumulative/120){subLord=lord;break;}
 }
 return {starLord,subLord,starIndex};
}
export function* vimshottariMahadashas(moonLongitude,birth){
 if(!Number.isFinite(+birth))throw Error('Invalid birth instant.');
 const {angle,starIndex,start:starStart}=lunarStar(moonLongitude);
 const first=starIndex%ORDER.length;
 const fraction=Math.max(0,Math.min(1,(angle-starStart)/STAR));
 const elapsed=fraction*YEARS[ORDER[first]];
 let start=Math.round(+birth-elapsed*YEAR_MS);
 for(let i=0;i<20;i++){
  const maha=ORDER[(first+i)%ORDER.length];
  const end=start+YEARS[maha]*YEAR_MS;
  yield {maha,start:new Date(start),end:new Date(end)};
  start=end;
 }
}

export function* vimshottariAntardashas({maha,start,end}){
 const first=ORDER.indexOf(maha);
 const duration=+end-+start;
 let elapsed=0,subStart=start;
 for(let i=0;i<ORDER.length;i++){
  const bhukti=ORDER[(first+i)%ORDER.length];
  elapsed+=YEARS[bhukti];
  const subEnd=new Date(+start+Math.round(duration*elapsed/120));
  yield {bhukti,subStart,subEnd};
  subStart=subEnd;
 }
}

/** BPHS 51.1–2: each Pratyantardasha is its parent Antardasha span
 * multiplied by that lord's Vimshottari years / 120; begin with the parent
 * lord and follow the same nine-planet cycle. Boundaries are half-open.
 * Round cumulative offsets, not individual durations, so no gaps accrue. */
export function* vimshottariPratyantardashas({bhukti,subStart,subEnd}){
 const first=ORDER.indexOf(bhukti),duration=+subEnd-+subStart;
 if(first<0||!Number.isFinite(duration)||duration<=0)throw Error('Invalid Antardasha interval.');
 let elapsed=0,pratyantarStart=new Date(subStart);
 for(let i=0;i<ORDER.length;i++){
  const pratyantar=ORDER[(first+i)%ORDER.length];
  elapsed+=YEARS[pratyantar];
  const pratyantarEnd=new Date(+subStart+Math.round(duration*elapsed/120));
  yield {pratyantar,pratyantarStart,pratyantarEnd};
  pratyantarStart=pratyantarEnd;
 }
}
export function pratyantardashaAt(antardasha,at){
 if(!Number.isFinite(+at))throw Error('Invalid selected instant.');
 for(const period of vimshottariPratyantardashas(antardasha)){
  if(at>=period.pratyantarStart&&at<period.pratyantarEnd)return period;
 }
 throw Error('Date is outside selected Antardasha.');
}

export function planetaryPeriod(moonLongitude,birth,at){
 if(!Number.isFinite(+at))throw Error('Invalid selected instant.');
 for(const major of vimshottariMahadashas(moonLongitude,birth)){
  if(at<major.start)break;
  if(at>=major.end)continue;
  for(const minor of vimshottariAntardashas(major)){
   if(at>=minor.subStart&&at<minor.subEnd)return {...major,...minor};
  }
 }
 throw Error('Date is outside supported planetary periods.');
}
const EVENT_HOUSES={
 'early-learning':[3,4,5],'family-support':[2,4,11],'retirement-transition':[4,9,11,12],
 marriage:[2,7,11],graduation:[4,9,11],'first-job':[2,6,10,11],
 'first-child':[2,5,11],'career-leap':[2,6,10,11],
 'career-reversal':[1,5,8,12],'venture-breakthrough':[2,3,10,11],
 'financial-shock':[8,12],'home-displacement':[4,8,12],
 'relationship-rupture':[1,6,10,12],'relationship-breakup':[1,6,10,12],
 'job-switch':[3,6,10,12],
 'home-property':[4,11],recognition:[10,11],education:[5,9,11],
 'vehicle-gain':[4,11],'happiness-gain':[4,5,11],'health-strain':[1,6,12],
 'financial-pressure':[2,8,12],'plan-setback':[3,8,10,12],
 'workload-pressure':[6,10,12],'agreement-delay':[7,8,12],
 relocation:[3,4,9,12],promotion:[6,10,11],'major-contract':[7,10,11]
};
export function kpTimingCheck(natal,ruleId,when){
 const moon=natal.planets.find(p=>p.name==='Moon');
 const period=planetaryPeriod(moon.longitude,new Date(natal.date),when);
 const houses=EVENT_HOUSES[ruleId]||[];
 const factors=[period.maha,period.bhukti].map(lord=>{
  const planet=natal.planets.find(p=>p.name===lord),starLord=stellarLords(planet.longitude).starLord;
  const starPlanet=natal.planets.find(p=>p.name===starLord);
  const signified=[starPlanet.house,planet.house];
  return {lord,starLord,signified,matched:signified.filter(h=>houses.includes(h))};
 });
 const support=factors.reduce((sum,f)=>sum+(f.matched.length?1:0),0);
 return {status:support===2?'supports':support===1?'mixed':'no-support',support,period:{maha:period.maha,bhukti:period.bhukti},factors,
  limitation:'Partial KP stellar timing using approximate Lahiri and whole-sign natal houses. No KP cuspal promise or Placidus houses; this is not independent validation.'};
}
