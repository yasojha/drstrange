import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarSignal,filterCalendarEvents,signalLevel} from '../src/calendar-signals.js';

test('Super Strong requires full confirmation, with Strong and Mid covering lesser agreement',()=>{
 assert.equal(signalLevel(true,{support:2}),'Super Strong');
 assert.equal(signalLevel(true,{support:0}),'Strong');
 assert.equal(signalLevel(false,{support:1},true),'Strong');
 assert.equal(signalLevel(false,{support:2},false),'Mid');
});

test('category and level filters intersect and exclude unrelated signals',()=>{
 const fixtures=[
  {type:'job',signalLevel:'Super Strong'},
  {ruleId:'career-reversal',tier:'stronger',kp:{support:1}},
  {type:'marriage',signalLevel:'Mid'},
  {ruleId:'marriage',tier:'exploratory',kp:{support:2}},
  {type:'domestic-travel',strength:'Strong'}
 ];
 const entries=fixtures.map(event=>({event,signal:calendarSignal(event)}));
 const filter=(category,level)=>filterCalendarEvents(entries,{category,level});
 assert.equal(filter('',''),entries);
 assert.deepEqual(filter('job',''),entries.slice(0,2));
 assert.deepEqual(filter('job','Strong'),[entries[1]]);
 assert.deepEqual(filter('marriage','Mid'),entries.slice(2,4));
 assert.deepEqual(filter('','Strong'),[entries[1]]);
 assert.deepEqual(filter('marriage','Super Strong'),[]);
});
