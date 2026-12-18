import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {buildLifeWindows,rankWindows} from '../src/windows.js';
const ctx={Date};vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../src/vendor/astronomy.js',import.meta.url),'utf8'),ctx);const A=ctx.Astronomy;
const input={date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209};
const report=buildLifeWindows(input,A,{asOf:new Date('2026-11-11Z')});
test('ranked categories have up to five nonoverlapping windows',()=>{
 assert.deepEqual(Object.keys(report.groups),['marriage','children','income','job','business']);
 for(const [type,events] of Object.entries(report.groups)){
  assert.ok(events.length<=5);assert.equal(new Set(events.map(e=>e.rank)).size,events.length);
  for(const e of events){assert.equal(e.type,type);assert.ok(+e.start<+e.end);assert.ok(e.evidence.length>=2);if(type==='marriage')assert.ok(e.age>=21&&e.age<=40);}
 }
});
test('job and marriage windows use evidence-based strength rather than rank position',()=>{
 for(const type of ['job','marriage']){
  const windows=report.groups[type];
  assert.ok(windows.length>0);
  assert.ok(windows.every(event=>['Super Strong','Strong','Mid'].includes(event.signalLevel)&&event.strength===event.signalLevel));
  assert.ok(windows.some(event=>event.era==='future'));
  assert.ok(windows.filter(event=>event.signalLevel==='Super Strong').every(event=>event.kp.support===2));
 }
 const start=new Date('2020-01-01'),end=new Date('2021-11-01');
 const ranked=rankWindows([{start,score:12,signalLevel:'Mid'},{start:end,score:6,signalLevel:'Strong'}]);
 assert.equal(ranked[0].strength,'Mid');
 assert.equal(ranked[1].rank,1);
});
test('travel groups appear on the shared calendar with both strengths',()=>{
 for(const type of ['foreign-travel','domestic-travel']){
  const windows=report.travelGroups[type];
  assert.deepEqual(new Set(windows.map(event=>event.strength)),new Set(['Strong','Mild']));
  assert.ok(windows.every(event=>report.events.includes(event)&&event.end<=report.to));
 }
});
test('ranker does not invent windows to fill a quota',()=>{assert.deepEqual(rankWindows([]),[]);});
test('known life events and names do not alter calculated windows',()=>{
 const again=buildLifeWindows({...input,name:'Different',marriageDate:'2015-01',childBirth:'2020-01'},A,{asOf:new Date('2026-11-11Z')});
 assert.deepEqual(again.events,report.events);
});

test('milestones reach the calendar with annual and monthly evidence and separate past and future limits', () => {
 const gains = ['home-property', 'recognition', 'education', 'vehicle-gain', 'happiness-gain'];
 const cautions = ['health-strain', 'financial-pressure', 'plan-setback'];
 assert.deepEqual(Object.keys(report.milestoneGroups), [...gains, ...cautions]);
 for (const type of [...gains, ...cautions]) {
  const events = report.milestoneGroups[type];
  assert.ok(events.length > 0, type);
  for (const era of ['past', 'future']) {
   const selected = events.filter(event => event.era === era);
   assert.ok(selected.length <= 3);
   assert.equal(new Set(selected.map(event => event.solarYear)).size, selected.length);
  }
  for (const event of events) {
   assert.ok(report.events.includes(event));
   assert.ok(event.start < event.end && event.end <= report.to);
   assert.ok(event.era === 'past' ? event.end <= report.asOf : event.start >= report.asOf);
   assert.ok(event.evidence.some(item => item.startsWith('Annual: ')));
   assert.ok(event.evidence.some(item => item.startsWith('Solar month: ')));
   assert.ok(event.check && ['Strong', 'Mild'].includes(event.strength));
   assert.equal(event.kind, cautions.includes(type) ? 'watch' : 'good');
  }
 }
});
