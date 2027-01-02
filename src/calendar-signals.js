export const signalLevels=['Super Strong','Strong','Mid'];
import {yogaThemeTypes} from './classical-yogas.js';
const bandedTypes=['foreign-travel','long-distance-travel','domestic-travel','relocation','promotion','major-contract','authority-gain',...yogaThemeTypes];
export const defaultCalendarFilters=['job','marriage','children','other',...bandedTypes.map(type=>`${type}-high`)];
export const defaultCalendarLevel='marriage-mid';
export const flagLabels={green:'Green · Opportunity',amber:'Amber · Practical caution',red:'Red · Major setback candidate',neutral:'Neutral · Movement or reflection'};
export const isHighSignal=level=>level==='Super Strong'||level==='Strong';

export function signalLevel(confirmed,kp,bothReturns=confirmed){
 if(confirmed&&kp?.support===2)return 'Super Strong';
 if(confirmed||(bothReturns&&kp?.support>0))return 'Strong';
 return 'Mid';
}

export function calendarFlag(event){
 const type=event.type??event.ruleId;
 if(event.kind==='watch')return event.tier==='stronger'?'red':'amber';
 if(event.kind==='neutral'||type==='relocation'||type?.endsWith('-travel'))return 'neutral';
 return 'green';
}

export function calendarSignal(event){
 const type=event.type??event.ruleId;
 if(type==='marriage'||['job','first-job','career-leap','career-reversal'].includes(type)){
  const category=type==='marriage'?'marriage':'job';
  return {category,level:event.signalLevel??signalLevel(event.tier==='stronger',event.kp)};
 }
 if(type==='children')return {category:'children',level:event.signalLevel??event.strength};
 if(bandedTypes.includes(type)){
  const level=event.signalLevel??event.strength;
  return {category:type,level:level==='Mild'?'Weak':level};
 }
 if(event.tier)return {category:'other',level:signalLevel(event.tier==='stronger',event.kp)};
 if(event.calendarCategory==='other')return {category:'other',level:event.strength==='Mild'?'Weak':event.strength};
 return null;
}

// Shared filter key for ordinary rendering and overview-to-calendar navigation.
export function calendarFilterKey(signal){
 if(!signal)return 'other';
 if(bandedTypes.includes(signal.category))return `${signal.category}-${isHighSignal(signal.level)?'high':'low'}`;
 if(signal.category==='other')return isHighSignal(signal.level)?'other':'other-low';
 return signal.category;
}
export function filterCalendarEvents(entries,selected,level=defaultCalendarLevel,flag=''){
 return entries.filter(({event,signal})=>{
  if(flag&&calendarFlag(event)!==flag)return false;
  if(!selected.has(calendarFilterKey(signal)))return false;
  if(!signal||!['job','marriage'].includes(signal.category))return true;
  const effectiveLevel=level==='marriage-mid'?(signal.category==='marriage'?'':'high'):level;
  return !effectiveLevel||(effectiveLevel==='high'?isHighSignal(signal.level):signal.level===effectiveLevel);
 });
}
