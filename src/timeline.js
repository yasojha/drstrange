export function calendarBounds(events,forecast,asOf){
 const first=events.reduce((earliest,event)=>earliest===null||+event.start<+earliest?event.start:earliest,forecast?.from??null);
 const last=events.reduce((latest,event)=>+event.end>+latest?event.end:latest,forecast?.to??forecast?.from??asOf);
 if(first===null||!last||+first>=+last)return null;
 const start=new Date(first),end=new Date(last);
 const lastVisible=new Date(+end-1);
 return {
  startYear:start.getUTCFullYear(),startMonth:start.getUTCMonth(),
  endYear:lastVisible.getUTCFullYear(),endMonth:lastVisible.getUTCMonth(),
  first:start,last:end
 };
}

export function calendarYears({startYear,endYear},matchingEvents){
 const years=Array.from({length:endYear-startYear+1},(_,index)=>startYear+index);
 if(matchingEvents===undefined)return years;
 return years.filter(year=>{
  const start=Date.UTC(year,0,1),end=Date.UTC(year+1,0,1);
  return matchingEvents.some(event=>+event.start<end&&+event.end>start);
 });
}

function monthPosition(instant){
 const date=new Date(instant);
 const year=date.getUTCFullYear(),month=date.getUTCMonth();
 const start=Date.UTC(year,month,1),end=Date.UTC(year,month+1,1);
 return year*12+month+(+date-start)/(end-start);
}

export function periodSegment(period,year,firstMonth,lastMonth){
 const rowStart=Date.UTC(year,firstMonth,1);
 const rowEnd=Date.UTC(year,lastMonth+1,1);
 const start=Math.max(+period.start,rowStart);
 const end=Math.min(+period.end,rowEnd);
 if(start>=end)return null;
 const from=year*12;
 return {
  left:(monthPosition(start)-from)/12*100,
  right:(monthPosition(end)-from)/12*100,
  continuesBefore:+period.start<rowStart,
  continuesAfter:+period.end>rowEnd
 };
}

export function calendarPeriodTracks(periods, visibleLanes, year, firstMonth, lastMonth){
 return visibleLanes.flatMap(lane=>{
  const segments=periods.filter(period=>period.lane===lane).flatMap(period=>{
   const segment=periodSegment(period,year,firstMonth,lastMonth);
   return segment?[{period,segment}]:[];
  });
  return segments.length?[{lane,segments}]:[];
 });
}

export function spansMonths(event){
 const start=new Date(event.start),last=new Date(+event.end-1);
 return start.getUTCFullYear()!==last.getUTCFullYear()||start.getUTCMonth()!==last.getUTCMonth();
}

export function scheduleEventStrips(events){
 const lanes=[];
 const ordered=[...events].sort((a,b)=>+a.event.start-+b.event.start||+b.event.end-+a.event.end);
 for(const entry of ordered){
  const lane=lanes.find(items=>items.at(-1).event.end<=entry.event.start);
  if(lane)lane.push(entry);
  else lanes.push([entry]);
 }
 return lanes;
}
