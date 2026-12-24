import {calibrationEvents,evaluateCalibrationMonths} from './event-calibration.js';
import {isHighSignal} from './calendar-signals.js';
import {birthInstant} from './engine.js';

export const replayRuleVersion='calibration-v63-strong-v1';
export const replayMaxMonths=120;
// Mirrors the existing calibration rule gates, not a new event classifier.
const ages={
 'first-job':[18,Infinity],'job-switch':[18,Infinity],graduation:[16,Infinity],
 promotion:[18,Infinity],'relationship-breakup':[16,Infinity],relocation:[12,Infinity],
 marriage:[21,40],children:[21,50]
};
export const replayEventTypes=Object.freeze(Object.entries(calibrationEvents).map(([id,event])=>({id,...event,minAge:ages[id][0],maxAge:ages[id][1]})));
const serial=month=>{
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Enter a valid month and year.');
 const [y,m]=month.split('-').map(Number);
 if(y<1900||y>2100)throw Error('Enter a valid month and year.');
 return y*12+m-1;
};
const monthKey=n=>String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0');
export function replayMonthLimits(input,type,asOf=new Date()){
 if(!Object.hasOwn(ages,type))throw Error('Choose a supported event.');
 const [minimumAge,maximumAge]=ages[type];
 birthInstant(input.date,input.time,input.offset);
 const local=new Date(+asOf+Number(input.offset)*3600000);
 if(!Number.isFinite(+local))throw Error('Choose a review interval.');
 const b=serial(input.date.slice(0,7));
 // Complete calendar months, conservatively excluding the birthday month
 // at each age gate; this avoids padding the score with ineligible months.
 const first=b+12*minimumAge+1;
 const last=Math.min(local.getUTCFullYear()*12+local.getUTCMonth()-1,
  Number.isFinite(maximumAge)?b+12*(maximumAge+1)-1:Infinity,2100*12+11);
 return first<=last?{first:monthKey(first),last:monthKey(last),suggestedFrom:monthKey(Math.max(first,last-59))}:null;
}
export function replayMonths(input,type,from,to,asOf=new Date()){
 const limits=replayMonthLimits(input,type,asOf);
 const start=serial(from),end=serial(to);
 if(!limits||from<limits.first||to>limits.last||start>end)throw Error('Choose completed months within the event’s eligible age range.');
 if(end-start+1>replayMaxMonths)throw Error('Choose at most 120 months for one review.');
 return Array.from({length:end-start+1},(_,i)=>monthKey(start+i));
}
export function makeReplaySnapshot(input,A,{type,from,to,asOf=new Date()}){
 const chart=Object.fromEntries(['date','time','lat','lon','offset'].map(key=>[key,input[key]]));
 const months=replayMonths(chart,type,from,to,asOf);
 const result=evaluateCalibrationMonths(chart,A,type,months,asOf);
 return {version:replayRuleVersion,chart,type,label:calibrationEvents[type].label,from,to,
  threshold:'Strong or Super Strong',months:result.matches.map(({month,level,window})=>({month,level,window,flagged:isHighSignal(level)}))};
}

const ratio=(num,denom)=>denom?num/denom:null;
export function scoreReplay(snapshot,observations={},yearOnly=[]){
 if(!Array.isArray(yearOnly)||yearOnly.some(y=>!/^\d{4}$/.test(y)))throw Error('Choose a reviewed year.');
 const broad=new Set(yearOnly);
 for(const year of broad){
  if(snapshot.months.filter(row=>row.month.startsWith(year+'-')).length!==12)throw Error('Year-only review requires a complete calendar year.');
 }
 const actualKeys=new Set(snapshot.months.map(r=>r.month));
 for(const [month,value] of Object.entries(observations)){
  if(!actualKeys.has(month)||!['yes','no','unknown'].includes(value))throw Error('Choose a valid observation.');
 }
 const counts={hit:0,miss:0,falseAlarm:0,correctQuiet:0,unknown:0,yearOnlyMonths:0,flagged:0,reviewedFlagged:0};
 const rows=snapshot.months.map(prediction=>{
  const {month,flagged}=prediction;
  if(flagged)counts.flagged++;
  const actual=observations[month]??'unknown';
  let outcome;
  if(broad.has(month.slice(0,4))){outcome='yearOnlyMonths';}
  else if(actual==='unknown')outcome='unknown';
  else{
   if(flagged)counts.reviewedFlagged++;
   outcome=actual==='yes'?(flagged?'hit':'miss'):(flagged?'falseAlarm':'correctQuiet');
  }
  counts[outcome]++;
  return {...prediction,actual:outcome==='yearOnlyMonths'?'unknown':actual,outcome};
 });
 const reviewed=counts.hit+counts.miss+counts.falseAlarm+counts.correctQuiet;
 const actualEvents=counts.hit+counts.miss;
 return {
  ...counts,total:rows.length,reviewed,actualEvents,
  coverage:ratio(counts.flagged,rows.length),reviewCoverage:ratio(reviewed,rows.length),
  reviewedFlagCoverage:ratio(counts.reviewedFlagged,reviewed),
  precision:ratio(counts.hit,counts.hit+counts.falseAlarm),recall:ratio(counts.hit,actualEvents),
  // Conditional baseline: uniformly random placement of the same number of
  // flags across the reviewed months. Expected overlap, not a significance test.
  expectedRandomHits:reviewed?actualEvents*counts.reviewedFlagged/reviewed:null,
  broad:[...broad].sort().map(year=>{
   const group=rows.filter(row=>row.month.startsWith(year+'-'));
   const flagged=group.filter(row=>row.flagged).length;
   return {year,flagged,matched:flagged>0,total:12};
  }),
  rows
 };
}
