export const signalLevels=['Super Strong','Strong','Mid'];
const bandedTypes=['foreign-travel','long-distance-travel','domestic-travel','relocation','promotion','major-contract'];
export const defaultCalendarFilters=['job','marriage','other',...bandedTypes.map(type=>`${type}-high`)];
export const defaultCalendarLevel='high';
export const flagLabels={green:'Green · Opportunity',amber:'Amber · Practical caution',red:'Red · Major setback candidate',neutral:'Neutral · Travel or move'};
export const isHighSignal=level=>level==='Super Strong'||level==='Strong';

export function signalLevel(confirmed,kp,bothReturns=confirmed){
 if(confirmed&&kp?.support===2)return 'Super Strong';
 if(confirmed||(bothReturns&&kp?.support>0))return 'Strong';
 return 'Mid';
}

export function calendarFlag(event){
 const type=event.type??event.ruleId;
 if(event.kind==='watch')return event.tier==='stronger'?'red':'amber';
 if(type==='relocation'||type?.endsWith('-travel'))return 'neutral';
 return 'green';
}

export function calendarSignal(event){
 const type=event.type??event.ruleId;
 if(type==='marriage'||['job','first-job','career-leap','career-reversal'].includes(type)){
  const category=type==='marriage'?'marriage':'job';
  return {category,level:event.signalLevel??signalLevel(event.tier==='stronger',event.kp)};
 }
 if(bandedTypes.includes(type)){
  const level=event.signalLevel??event.strength;
  return {category:type,level:level==='Mild'?'Weak':level};
 }
 if(event.tier)return {category:'other',level:signalLevel(event.tier==='stronger',event.kp)};
 if(event.calendarCategory==='other')return {category:'other',level:event.strength==='Mild'?'Weak':event.strength};
 return null;
}

export function filterCalendarEvents(entries,selected,level=defaultCalendarLevel,flag=''){
 return entries.filter(({event,signal})=>{
  if(flag&&calendarFlag(event)!==flag)return false;
  if(!signal)return selected.has('other');
  if(bandedTypes.includes(signal.category)){
   const band=isHighSignal(signal.level)?'high':'low';
   return selected.has(`${signal.category}-${band}`);
  }
  if(signal.category==='other')return selected.has(isHighSignal(signal.level)?'other':'other-low');
  return selected.has(signal.category)&&(!level||(level==='high'?isHighSignal(signal.level):signal.level===level));
 });
}
