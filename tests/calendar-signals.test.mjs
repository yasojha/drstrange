import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarFlag,calendarSignal,defaultCalendarFilters,filterCalendarEvents,signalLevel} from '../src/calendar-signals.js';

test('Super Strong requires full confirmation, with Strong and Mid covering lesser agreement',()=>{
 assert.equal(signalLevel(true,{support:2}),'Super Strong');
 assert.equal(signalLevel(true,{support:0}),'Strong');
 assert.equal(signalLevel(false,{support:1},true),'Strong');
 assert.equal(signalLevel(false,{support:2},false),'Mid');
});

const entries = [
  {type:'job',signalLevel:'Super Strong'},
  {ruleId:'career-reversal',tier:'stronger',kp:{support:1}},
  {type:'marriage',signalLevel:'Mid'},
  {type:'foreign-travel',strength:'Strong'},
  {type:'foreign-travel',strength:'Mild'},
  {type:'domestic-travel',strength:'Super Strong'},
  {type:'domestic-travel',strength:'Mid'},
  {type:'vehicle'}
].map(event=>({event,signal:calendarSignal(event)}));

test('defaults show Mid marriage windows while retaining stronger job and travel filters',()=>{
 assert.deepEqual(defaultCalendarFilters,['job','marriage','children','other','foreign-travel-high','long-distance-travel-high','domestic-travel-high','relocation-high','promotion-high','major-contract-high','authority-gain-high','comeback-high','fortune-reversal-high','spiritual-withdrawal-high','obstacle-recovery-high','solitude-reflection-high','restriction-theme-high']);
 assert.deepEqual(filterCalendarEvents(entries,new Set(defaultCalendarFilters)),[0,1,2,3,5,7].map(index=>entries[index]));
});

test('new milestones use travel-style bands independently of the job and marriage strength setting',()=>{
 for(const type of ['relocation','promotion','major-contract','authority-gain']){
  const windows=['Super Strong','Strong','Mid','Weak'].map(signalLevel=>{
   const event={type,signalLevel};
   return {event,signal:calendarSignal(event)};
  });
  assert.deepEqual(filterCalendarEvents(windows,new Set(defaultCalendarFilters),'Mid'),windows.slice(0,2));
  assert.deepEqual(filterCalendarEvents(windows,new Set([`${type}-low`]),'Strong'),windows.slice(2));
  assert.deepEqual(filterCalendarEvents(windows,new Set(['other'])),[]);
 }
});

test('travel categories and strength bands are independently selectable',()=>{
 assert.deepEqual(entries[4].signal,{category:'foreign-travel',level:'Weak'});
 assert.deepEqual(filterCalendarEvents(entries,new Set(['foreign-travel-low','domestic-travel-high'])),[entries[4],entries[5]]);
 assert.deepEqual(filterCalendarEvents(entries,new Set(['domestic-travel-low'])),[entries[6]]);
 assert.deepEqual(filterCalendarEvents(entries,new Set(['saturn'])),[]);
});

test('job and marriage strength can be refined while mixed event types remain selectable',()=>{
 const selected=new Set(['job','marriage','domestic-travel-high','other']);
 assert.deepEqual(filterCalendarEvents(entries,selected,'Mid'),[entries[2],entries[5],entries[7]]);
 assert.deepEqual(filterCalendarEvents(entries,selected,'Strong'),[entries[1],entries[5],entries[7]]);
});

test('long-distance and additional life windows have independent filters',()=>{
 const pair=(type, strength, calendarCategory)=>{
  const event={type,strength,calendarCategory};
  return {event,signal:calendarSignal(event)};
 };
 const entries=[
  pair('long-distance-travel','Strong'),pair('long-distance-travel','Mild'),
  pair('education','Strong','other'),pair('home-property','Mild','other')
 ];
 assert.deepEqual(filterCalendarEvents(entries,new Set(defaultCalendarFilters)),[entries[0],entries[2]]);
 assert.deepEqual(filterCalendarEvents(entries,new Set(['long-distance-travel-low','other-low'])),[entries[1],entries[3]]);
});

test('red requires a strict setback and event tone is independent of strength',()=>{
 const cases=[
  [{type:'plan-setback',kind:'watch',calendarCategory:'other',strength:'Strong'},'amber'],
  [{ruleId:'financial-shock',kind:'watch',tier:'exploratory',kp:{support:2}},'amber'],
  [{ruleId:'financial-shock',kind:'watch',tier:'stronger',kp:{support:0}},'red'],
  [{ruleId:'career-leap',kind:'good',tier:'stronger'},'green'],
  [{type:'foreign-travel',strength:'Strong'},'neutral']
 ];
 for(const [event,flag] of cases)assert.equal(calendarFlag(event),flag);
 const entries=cases.map(([event])=>({event,signal:calendarSignal(event)}));
 assert.deepEqual(filterCalendarEvents(entries,new Set(defaultCalendarFilters),'high','red'),[entries[2]]);
 assert.deepEqual(filterCalendarEvents(entries,new Set(defaultCalendarFilters),'high','amber'),[entries[0]]);
 assert.deepEqual(filterCalendarEvents(entries,new Set(['other-low']),'high','amber'),[entries[1]]);
});

test('Mid marriage is visible by default without enabling Mid jobs or overriding explicit strengths',()=>{
 const windows=['marriage','job'].map(type=>{const event={type,signalLevel:'Mid'};return {event,signal:calendarSignal(event)};});
 const selected=new Set(defaultCalendarFilters);
 assert.deepEqual(filterCalendarEvents(windows,selected),[windows[0]]);
 assert.deepEqual(filterCalendarEvents(windows,selected,'high'),[]);
 assert.deepEqual(filterCalendarEvents(windows,selected,'Mid'),windows);
 assert.deepEqual(filterCalendarEvents(windows,new Set(['job'])),[]);
});

test('Childbirth windows have their own all-strength filter and can be toggled independently',()=>{
 const children=['Mid','Strong'].map(signalLevel=>{const event={type:'children',signalLevel};return {event,signal:calendarSignal(event)};});
 assert.deepEqual(filterCalendarEvents(children,new Set(defaultCalendarFilters)),children);
 assert.deepEqual(filterCalendarEvents(children,new Set(['children']),'high'),children);
 assert.deepEqual(filterCalendarEvents(children,new Set(['other'])),[]);
});
