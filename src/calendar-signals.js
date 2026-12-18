export const signalLevels=['Super Strong','Strong','Mid'];

export function signalLevel(confirmed,kp,bothReturns=confirmed){
 if(confirmed&&kp?.support===2)return 'Super Strong';
 if(confirmed||(bothReturns&&kp?.support>0))return 'Strong';
 return 'Mid';
}

export function calendarSignal(event){
 const type=event.type??event.ruleId;
 if(type==='marriage'||['job','first-job','career-leap','career-reversal'].includes(type)){
  const category=type==='marriage'?'marriage':'job';
  return {category,level:event.signalLevel??signalLevel(event.tier==='stronger',event.kp)};
 }
 return null;
}

export function filterCalendarEvents(entries,{category,level}){
 if(!category&&!level)return entries;
 return entries.filter(({signal})=>signal
  &&(!category||signal.category===category)
  &&(!level||signal.level===level));
}
