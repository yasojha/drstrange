import {completedAge} from './life-horizons.js';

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

// Show the completed ages covered by the visible portion of a calendar year.
export function calendarAgeLabel(birth,year,{first,last}){
 const start=new Date(Math.max(+birth,+first,Date.UTC(year,0,1)));
 const end=new Date(Math.min(+last,Date.UTC(year+1,0,1))-1);
 const firstAge=completedAge(birth,start),lastAge=completedAge(birth,end);
 return firstAge===lastAge?`Age ${firstAge}`:`Age ${firstAge}–${lastAge}`;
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

export function visiblePeriodRange(period,year,firstMonth,lastMonth){
 const start=new Date(Math.max(+period.start,Date.UTC(year,firstMonth,1)));
 const end=new Date(Math.min(+period.end,Date.UTC(year,lastMonth+1,1)));
 return start<end?{start,end}:null;
}

export function periodSegment(period,year,firstMonth,lastMonth){
 const clipped=visiblePeriodRange(period,year,firstMonth,lastMonth);
 if(!clipped)return null;
 const {start,end}=clipped;
 const from=year*12;
 return {
  left:(monthPosition(start)-from)/12*100,
  right:(monthPosition(end)-from)/12*100,
  continuesBefore:+period.start<+start,
  continuesAfter:+period.end>+end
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

export function groupRelocationWindows(entries){
 const relocations=entries.filter(({event})=>event.type==='relocation');
 const grouped=new Map();
 const absorbed=new Set();
 const travelHouses={'domestic-travel':[3],'long-distance-travel':[9],'foreign-travel':[9,12]};
 for(const entry of entries){
  const {event}=entry;
  const houses=travelHouses[event.type];
  if(event.type!=='home-property'&&!houses)continue;
  let best=null,bestOverlap=0;
  for(const {event:move} of relocations){
   if(move.era!==event.era)continue;
   if(houses&&!move.linkHouses.some(house=>houses.includes(house)))continue;
   const overlap=Math.min(+move.end,+event.end)-Math.max(+move.start,+event.start);
   if(overlap>bestOverlap){best=move;bestOverlap=overlap;}
  }
  if(!best)continue;
  grouped.set(best.id,[...(grouped.get(best.id)||[]),entry]);
  absorbed.add(event.id);
 }
 return entries.filter(({event})=>!absorbed.has(event.id)).map(entry=>{
  const related=grouped.get(entry.event.id);
  if(!related)return entry;
  const events=[entry,...related].map(({event})=>event);
  const start=new Date(Math.min(...events.map(event=>+event.start)));
  const end=new Date(Math.max(...events.map(event=>+event.end)));
  return {...entry,event:{...entry.event,start,end},primaryEvent:entry.event,related};
 });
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
