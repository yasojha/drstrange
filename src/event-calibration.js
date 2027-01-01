import {birthInstant, calculate, chartAt, wrap} from './engine.js';
import {BIRTH_DAY_LENGTH, MINUTE, localTimeAtMinute} from './birth-day.js';
import {chartSignals, munthaLongitude, solarLongitude, solarMonthReturn, solarReturn} from './forecast.js';
import {milestoneCandidates, milestoneEvidence} from './milestones.js';
import {lifeWindowCandidate} from './windows.js';
import {isHighSignal, signalLevel, signalLevels} from './calendar-signals.js';
import {exploratoryMatches, majorEventMatches, majorEventRules} from './history.js';
import {kpTimingCheck} from './kp.js';

export const calibrationEvents={
 'first-job':{label:'First substantial job',hint:'Use the month you started your first substantial paid role.'},
 'job-switch':{label:'Job switch',hint:'Use the month you started working for a new employer.'},
 graduation:{label:'Graduation',hint:'Use the month you completed a degree or substantial qualification.'},
 promotion:{label:'Job promotion',hint:'Use the month your promotion became effective.'},
 'relationship-breakup':{label:'Relationship breakup',hint:'Use the month an established relationship ended.'},
 relocation:{label:'Relocation',hint:'Use the month you moved your main residence to a new city or country.'},
 marriage:{label:'Marriage',hint:'Use the month of your formal marriage or partnership.'},
 children:{label:'Child’s birth',hint:'Use the month your child was born.'}
};

const historicalRules=new Map([
 ...majorEventRules.filter(rule=>['first-job','graduation'].includes(rule.id)).map(rule=>[rule.id,[rule]]),
 ['job-switch',[{id:'job-switch',minAge:18,requires:[['career','good'],['commitments','watch']]}]],
 ['relationship-breakup',[{id:'relationship-breakup',minAge:16,requires:[['relationships','watch'],['commitments','watch']]}]]
]);
const calibrationAgeRanges={relocation:[12,Infinity],marriage:[21,40],children:[21,50],promotion:[18,Infinity]};
const milestoneTopics=new Set(['promotion','relocation']);

export function historicalCalibrationCandidate(type,natal,annual,monthly,age,start,end){
 const rules=historicalRules.get(type);
 if(!rules)return null;
 const [strict]=majorEventMatches(annual,monthly,age,rules);
 const match=strict??exploratoryMatches(annual,monthly,age,rules)[0];
 if(!match)return null;
 const kp=kpTimingCheck(natal,type,new Date((+start+ +end)/2));
 if(!strict&&!kp.support)return null;
 const evidence=[
  ...match.annualEvidence.map(({reason})=>`Annual: ${reason}`),
  ...match.monthlyEvidence.map(({reason})=>`Solar month: ${reason}`)
 ];
 return {start,end,evidence,strength:signalLevel(Boolean(strict),kp)};
}

function getEvents(months,input,asOf,astronomy){
 const events=[];
 const offset=Number(input.offset)*60*MINUTE;
 for(const [type,value] of Object.entries(months)){
  if(!value)continue;
  if(!Object.hasOwn(calibrationEvents,type))throw Error('Choose a supported event.');
  const {label}=calibrationEvents[type];
  const yearOnly=/^\d{4}$/.test(value);
  if(!yearOnly&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(value))throw Error('Enter a valid year or month and year for each event.');
  const [year,month=1]=value.split('-').map(Number);
  if(year<1900||year>2100)throw Error('Enter a valid year or month and year for each event.');
  const birth=+birthInstant(input.date,'00:00',input.offset);
  const from=Date.UTC(year,month-1,1)-offset;
  const until=(yearOnly?Date.UTC(year+1,0,1):Date.UTC(year,month,1))-offset;
  if(until<=birth)throw Error('Event months must be on or after the birth month.');
  const start=Math.max(from,birth);
  if(start>=+asOf)throw Error('Choose event months that have already started.');
  events.push({type,label,month:value,yearOnly,start,solarAngle:solarLongitude(new Date(start),astronomy),end:Math.min(until,+asOf)});
 }
 if(!events.length)throw Error('Enter at least one event month.');
 return events;
}

function evaluateTime(input,astronomy,events){
 const natal=calculate(input,astronomy);
 const birth=new Date(natal.date);
 const target=natal.planets.find(planet=>planet.name==='Sun').longitude;
 const years=new Map();
 const makeChart=when=>chartAt(when,input.lat,input.lon,astronomy);
 const returns=new Map();
 function annualReturn(year){
  if(!returns.has(year)){
   const near=new Date(birth);
   near.setUTCFullYear(year);
   returns.set(year,solarReturn(target,near,astronomy));
  }
  return returns.get(year);
 }
 function returnYear(year){
  if(!years.has(year)){
   const start=annualReturn(year),end=annualReturn(year+1);
   const age=year-birth.getUTCFullYear();
   const segments=new Map([[0,start],[12,end]]);
   const readMonth=month=>{
    if(!segments.has(month))segments.set(month,solarMonthReturn(target,start,month,astronomy));
    return segments.get(month);
   };
   years.set(year,{start,end,age,readMonth,charts:new Map()});
  }
  return years.get(year);
 }

 const matches=events.map(event=>{
  let best=null,bestOverlap=0;
  const firstYear=Math.max(birth.getUTCFullYear(),new Date(event.start).getUTCFullYear()-1);
  for(let year=firstYear;year<=new Date(event.end-1).getUTCFullYear();year++){
   const annual=returnYear(year);
   const {start,end,age,charts,readMonth}=annual;
   const ageRange=calibrationAgeRanges[event.type];
   if(ageRange&&(age<ageRange[0]||age>ageRange[1]))continue;
   if(+start>=event.end||+end<=event.start)continue;
   annual.chart??=makeChart(start);
   annual.muntha??=munthaLongitude(natal.ascendant,age);
   // The solar longitude gives the starting month. Check its neighbor too at exact cusps.
   let firstMonth=0;
   if(event.start>+start+1000){
    firstMonth=Math.max(0,Math.floor(wrap(event.solarAngle-target)/30)-1);
   }
   for(let month=firstMonth;month<12;month++){
    const left=readMonth(month);
    if(+left>=event.end)break;
    const right=readMonth(month+1);
    const overlap=Math.min(+right,event.end)-Math.max(+left,event.start);
    if(overlap<=0)continue;
    if(!charts.has(month))charts.set(month,{chart:month===0?annual.chart:makeChart(left)});
    const monthly=charts.get(month);
    let candidate;
    if(milestoneTopics.has(event.type)){
     annual.milestones??={};
     monthly.milestones??={};
     annual.milestones[event.type]??=milestoneEvidence(annual.chart,annual.muntha,event.type);
     monthly.milestones[event.type]??=milestoneEvidence(monthly.chart,undefined,event.type);
     [candidate]=milestoneCandidates({natal,annual:annual.milestones[event.type],monthly:monthly.milestones[event.type],
      age,start:left,end:right,solarYear:year,solarMonth:month,era:'past',ageEligible:()=>true},event.type);
    }else{
     annual.signals??=chartSignals(annual.chart,annual.muntha);
     monthly.signals??=chartSignals(monthly.chart);
     candidate=historicalRules.has(event.type)
      ?historicalCalibrationCandidate(event.type,natal,annual.signals,monthly.signals,age,left,right)
      :lifeWindowCandidate(event.type,{natal,annual:annual.signals,monthly:monthly.signals,
       age,left,right,year,month,era:'past',ageEligible:()=>true});
    }
    if(!candidate)continue;
    const strength=signalLevels.indexOf(candidate.strength);
    const previous=best?signalLevels.indexOf(best.strength):Infinity;
    if(strength<previous||(strength===previous&&overlap>bestOverlap)){
     best=candidate;
     bestOverlap=overlap;
    }
   }
  }
  return {...event,level:best?.strength??null,window:best?{start:best.start,end:best.end,evidence:best.evidence}:null};
 });
 return {ascSign:natal.ascSign,matches,strong:matches.filter(match=>isHighSignal(match.level)).length,
  moderate:matches.filter(match=>match.level==='Mid').length};
}

export function eventMatchScore(strong,total){
 const percentage=total>0?100*strong/total:0;
 return {percentage,tier:percentage>=90?'Super Strong':percentage>=80?'Strong':percentage>=70?'Match':null};
}

export function calibrateEvents(input,astronomy,{months,holdout=[],asOf=new Date(),onProgress=()=>{}},evaluate=evaluateTime){
 // Only the local birth date, place and offset matter to this search, never the entered time.
 input={date:input.date,lat:input.lat,lon:input.lon,offset:input.offset};
 birthInstant(input.date,'00:00',input.offset);
 if(['lat','lon','offset'].some(key=>String(input[key]??'').trim()===''))throw Error('Enter the birthplace coordinates and UTC offset.');
 const entered=getEvents(months,input,new Date(asOf),astronomy);
 // Holdouts are evaluated only after candidate times have been selected.
 // Keeping these out of the ranking and range signatures prevents them leaking into the fit.
 if(!Array.isArray(holdout)||holdout.some(type=>!Object.hasOwn(calibrationEvents,type)))throw Error('Choose a supported event.');
 const validationEvents=entered.filter(event=>holdout.includes(event.type));
 const fitting=entered.filter(event=>!holdout.includes(event.type));
 const monthEvents=fitting.filter(event=>!event.yearOnly);
 const yearEvents=fitting.filter(event=>event.yearOnly);
 // A full year supplies twelve opportunities to match, unlike a known month.
 // Keep year-only events out of month-based ranking and report them at the returned times.
 const yearOnlySearch=!monthEvents.length;
 const events=yearOnlySearch?yearEvents:monthEvents;
 const broadEvents=yearOnlySearch?[]:yearEvents;
 if(!events.length)throw Error('Keep at least one event for fitting.');
 const start=0,end=BIRTH_DAY_LENGTH/MINUTE-1,checked=end+1;
 const windows=[];
 // Count event-level coverage before condensing identical ranges. This is
 // specificity of the existing fit, never an event weight or a probability.
 const eventCoverage=new Map(events.map(({type,label,month,yearOnly})=>[type,{type,label,month,yearOnly,strong:0,mid:0,unmatched:0}]));
 let window;
 for(let minute=start;minute<=end;minute++){
  const time=localTimeAtMinute(minute);
  const result=evaluate({...input,time},astronomy,events);
  for(const match of result.matches){
   const counts=eventCoverage.get(match.type);
   if(isHighSignal(match.level))counts.strong++;
   else if(match.level==='Mid')counts.mid++;
   else counts.unmatched++;
  }
  const signature=[result.ascSign,...result.matches.map(event=>event.level)].join('/');
  if(window?.signature===signature)window.last=minute;
  else{
   window={signature,first:minute,last:minute,strong:result.strong,moderate:result.moderate};
   windows.push(window);
  }
  if((minute+1)%30===0||minute===end)onProgress(minute+1,checked);
 }
 // Count all sampled minutes, not just range midpoints or the first page.
 // The same percentage can cover many disconnected times, even across Lagnas.
 windows.sort((a,b)=>b.strong-a.strong||b.moderate-a.moderate||a.first-b.first);
 const distribution=new Map();
 const highest=windows[0];
 const bestRank={minutes:0,ranges:0};
 for(const window of windows){
  const minutes=window.last-window.first+1;
  distribution.set(window.strong,(distribution.get(window.strong)??0)+minutes);
  if(window.strong===highest.strong&&window.moderate===highest.moderate){
   bestRank.minutes+=minutes;
   bestRank.ranges++;
  }
 }
 const coverage={
  scores:[...distribution].sort(([a],[b])=>b-a).map(([strong,minutes])=>({strong,minutes})),
  bestRank,events:[...eventCoverage.values()]
 };
 const alternatives=windows.map(item=>{
   const time=localTimeAtMinute(Math.floor((item.first+item.last)/2));
   return {...evaluate({...input,time},astronomy,events),time,
    first:localTimeAtMinute(item.first),last:localTimeAtMinute(item.last)};
  });
 for(const candidate of alternatives){
  if(broadEvents.length){
   const {matches,strong,moderate}=evaluate({...input,time:candidate.time},astronomy,broadEvents);
   candidate.broad={matches,strong,moderate};
  }
  for(const [key,group] of [['validation',validationEvents.filter(event=>!event.yearOnly)],['yearValidation',validationEvents.filter(event=>event.yearOnly)]]){
   if(!group.length)continue;
   const {matches,strong,moderate}=evaluate({...input,time:candidate.time},astronomy,group);
   candidate[key]={matches,strong,moderate};
  }
 }
 return {alternatives,coverage,yearOnlySearch,hasBroad:broadEvents.length>0,fitCount:events.length,hasHoldout:validationEvents.length>0,checked,first:localTimeAtMinute(start),last:localTimeAtMinute(end)};
}

// Blind review forecasts only the selected event class in a predeclared list
// of months. No observed events are accepted here, and no top-k filter runs.
export function evaluateCalibrationMonths(input,astronomy,type,months,asOf=new Date()){
 if(!Object.hasOwn(calibrationEvents,type))throw Error('Choose a supported event.');
 if(!Array.isArray(months)||!months.length)throw Error('Choose a review interval.');
 const events=months.flatMap(month=>getEvents({[type]:month},input,new Date(asOf),astronomy));
 return evaluateTime(input,astronomy,events);
}
