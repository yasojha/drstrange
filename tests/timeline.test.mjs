import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarAgeLabel,calendarBounds,calendarPeriodTracks,calendarYears,groupRelocationWindows,periodSegment,scheduleEventStrips,spansMonths,visiblePeriodRange} from '../src/timeline.js';

test('shared calendar begins with the earliest past prediction and continues through the selected forecast horizon',()=>{
 const past=[{start:new Date('2018-04-01')},{start:new Date('2014-09-19')}];
 const future={from:new Date('2026-11-10'),to:new Date('2036-11-10'),events:[{start:new Date('2034-10-01'),end:new Date('2034-11-01')}]};
 assert.deepEqual(calendarBounds(past,future,new Date('2026-11-10')).startYear,2014);
 assert.deepEqual(calendarBounds(past,future,new Date('2026-11-10')).startMonth,8);
 const bounds=calendarBounds(past,future,new Date('2026-11-10'));
 assert.equal(bounds.endYear,2036);
 assert.equal(bounds.endMonth,10);
 assert.equal(calendarBounds([],future,new Date('2026-11-10')).startYear,2026);
});


test('strips carry through New Year and align to the day inside the start and end months',()=>{
 const period={start:new Date('2025-11-16'),end:new Date('2026-02-15')};
 assert.deepEqual(periodSegment(period,2025,0,11),{left:87.5,right:100,continuesBefore:false,continuesAfter:true});
 assert.deepEqual(periodSegment(period,2026,0,11),{left:0,right:12.5,continuesBefore:true,continuesAfter:false});
 assert.equal(periodSegment(period,2026,2,11),null);
 const boundary={start:new Date('2025-12-01'),end:new Date('2026-01-01')};
 assert.equal(periodSegment(boundary,2026,0,11),null);
 assert.equal(periodSegment(boundary,2025,0,11).continuesAfter,false);
});

test('a forecast ending on January 1 leaves December as the last visible month',()=>{
 const forecast={from:new Date('2026-01-01'),to:new Date('2036-01-01'),events:[]};
 const bounds=calendarBounds([],forecast,new Date('2026-01-01'));
 assert.equal(bounds.endYear,2035);
 assert.equal(bounds.endMonth,11);
});

test('filtered years contain a matching event and include cross-year continuations',()=>{
 const bounds={startYear:2024,endYear:2030};
 const window=(start,end)=>({start:new Date(start),end:new Date(end)});
 const matches=[window('2025-12-10','2026-01-02'),window('2028-12-15','2029-01-01')];
 assert.deepEqual(calendarYears(bounds,matches),[2025,2026,2028]);
 assert.deepEqual(calendarYears(bounds,[]),[]);
 assert.deepEqual(calendarYears(bounds),[2024,2025,2026,2027,2028,2029,2030]);
});


test('multi-month event windows share a track only when their dates do not overlap',()=>{
 const window=(start,end)=>({event:{start:new Date(start),end:new Date(end)}});
 const first=window('2026-01-27','2026-03-09');
 const overlap=window('2026-02-20','2026-04-01');
 const touching=window('2026-03-09','2026-04-01');
 assert.equal(spansMonths(first.event),true);
 assert.equal(spansMonths(touching.event),false);
 assert.deepEqual(scheduleEventStrips([touching,overlap,first]),[[first,touching],[overlap]]);
});

test('relocation groups overlapping home and matching travel signals without changing their source dates',()=>{
 const window=(type,start,end,era='future')=>({event:{id:type+start,type,start:new Date(start),end:new Date(end),era}});
 const move=window('relocation','2028-05-01','2028-06-01');
 move.event.linkHouses=[12];
 const home=window('home-property','2028-05-01','2028-06-01');
 const foreign=window('foreign-travel','2028-04-01','2028-06-01');
 const later=window('foreign-travel','2028-06-01','2028-07-01');
 const domestic=window('domestic-travel','2028-05-01','2028-06-01');
 const promotion=window('promotion','2028-05-01','2028-06-01');
 const entries=[move,home,foreign,later,domestic,promotion];
 const [group,...independent]=groupRelocationWindows(entries);
 assert.deepEqual(independent,[later,domestic,promotion]);
 assert.equal(group.event.id,move.event.id);
 assert.equal(+group.event.start,+foreign.event.start);
 assert.equal(group.primaryEvent,move.event);
 assert.equal(+move.event.start,+new Date('2028-05-01'));
 assert.deepEqual(group.related,[home,foreign]);
 assert.deepEqual(groupRelocationWindows(entries.slice(1)),entries.slice(1));
});


test('period lanes are opt-in and compact around tracks with segments in the year', () => {
 const periods=[
  {id:'saturn',lane:'saturn',start:new Date('2028-02-05'),end:new Date('2028-10-03')},
  {id:'maha',lane:'mahadasha',start:new Date('2027-06-01'),end:new Date('2029-05-01')},
  {id:'antar',lane:'antardasha',start:new Date('2028-01-01'),end:new Date('2029-01-01')}
 ];
 assert.deepEqual(calendarPeriodTracks(periods,[],2028,0,11),[]);
 assert.deepEqual(calendarPeriodTracks(periods,['saturn'],2027,0,11),[]);
 assert.deepEqual(calendarPeriodTracks(periods,['saturn','antardasha'],2028,0,11).map(track=>track.lane),['saturn','antardasha']);
 const tracks=calendarPeriodTracks(periods,['mahadasha'],2028,0,11);
 assert.equal(tracks[0].segments[0].period.id,'maha');
 assert.deepEqual(tracks[0].segments[0].segment,{left:0,right:100,continuesBefore:true,continuesAfter:true});
});

test('mobile period labels show the dates within each displayed year',()=>{
 const period={start:new Date('2026-11-15'),end:new Date('2028-10-04')};
 assert.deepEqual(visiblePeriodRange(period,2026,8,11),{start:period.start,end:new Date('2027-01-01')});
 assert.deepEqual(visiblePeriodRange(period,2027,0,11),{start:new Date('2027-01-01'),end:new Date('2028-01-01')});
 assert.deepEqual(visiblePeriodRange(period,2028,0,4),{start:new Date('2028-01-01'),end:new Date('2028-06-01')});
 assert.deepEqual(visiblePeriodRange(period,2028,0,11),{start:new Date('2028-01-01'),end:period.end});
 assert.equal(visiblePeriodRange(period,2029,0,11),null);
});

test('calendar ages follow birthdays and clip to the visible calendar boundaries',()=>{
 const birth=new Date('2025-12-03T09:10:00Z');
 const bounds={first:birth,last:new Date('2032-01-01T00:00:00Z')};
 assert.equal(calendarAgeLabel(birth,2025,bounds),'Age 0');
 assert.equal(calendarAgeLabel(birth,2027,bounds),'Age 1–2');
 assert.equal(calendarAgeLabel(birth,2031,bounds),'Age 5–6');
 assert.equal(calendarAgeLabel(birth,2031,{...bounds,last:new Date('2031-07-01')}),'Age 5');
 const newYearBirth=new Date('2000-01-01T00:00:00Z');
 assert.equal(calendarAgeLabel(newYearBirth,2027,{first:newYearBirth,last:bounds.last}),'Age 27');
});
