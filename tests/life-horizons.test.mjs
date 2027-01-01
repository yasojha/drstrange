import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {calendarHorizons,completedAge,defaultHorizon,eligibleAge,horizonEnd,supportedEnd} from '../src/life-horizons.js';
import {buildLifeWindows} from '../src/windows.js';
import {buildDashboard} from '../src/dashboard.js';
import {buildLifeHistory} from '../src/history.js';
const ctx={Date};vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../src/vendor/astronomy.js',import.meta.url),'utf8'),ctx);const A=ctx.Astronomy;
const now=new Date('2027-01-01T00:00:00Z');
const base={time:'14:40',offset:5.5,lat:28.0229,lon:73.3119};
for(const [name,date,age,defaultRange] of [['infant','2025-12-03',1,'lifetime'],['teen','2011-12-03',15,'25'],['adult','1996-09-19',30,'10'],['senior','1955-12-03',71,'5']]){
 test(name+' profile: complete calendar and age-specific future signals',()=>{
  const birth=new Date(date+'T09:10:00Z'),input={...base,date};
  assert.equal(completedAge(birth,now),age);
  assert.equal(defaultHorizon(age),defaultRange);
  const report=buildLifeWindows(input,A,{asOf:now});
  assert.equal(+report.to,+horizonEnd(birth,now,'lifetime'));
  assert.ok(report.events.length>0);
  for(const horizon of calendarHorizons){
   const view=report.calendarViews[horizon];
   assert.equal(+view.to,+horizonEnd(birth,now,horizon));
   assert.ok(view.events.length>0);
   for(const event of view.events){
    assert.ok(event.start>=birth&&event.start<event.end&&event.end<=view.to,event.id);
    assert.ok(eligibleAge(event.type,event.age),event.id);
    assert.ok(event.era==='past'?event.end<=now:event.start>=now,event.id);
   }
  }
  for(const event of Object.values(report.signalGroups).flat()){
   assert.equal(event.era,'future');
   assert.ok(eligibleAge(event.type,event.age));
  }
  if(name==='infant'){
   assert.ok(report.calendarViews['5'].events.some(e=>e.age<6));
   assert.ok(report.calendarViews.lifetime.events.some(e=>e.era==='past'&&e.age<1));
   assert.ok(report.signalGroups.marriage.length>0);
   assert.ok(report.signalGroups.marriage.every(e=>e.age>=18&&e.start>=report.calendarViews['10'].to));
   assert.ok(report.signalMilestones['early-learning'].length>0);
   assert.equal(buildLifeHistory(input,A,{asOf:now}).events.length,0);
   const dashboard=buildDashboard({annualSeries:[],from:now,to:report.to},report);
   assert.ok(dashboard.marriage&&dashboard.marriage.era==='future');
  }
  if(name==='teen')assert.ok(report.signalMilestones.education.length>0);
  if(name==='senior'){
   assert.equal(report.signalGroups.marriage.length,0);
   assert.equal(report.signalGroups.children.length,0);
   assert.ok(report.signalMilestones['retirement-transition'].length>0);
  }
 });
}
test('age rules do not allow adult events during childhood',()=>{
 for(const type of ['marriage','children','income','business','job','promotion','vehicle-gain','home-property'])assert.equal(eligibleAge(type,1),false);
 assert.equal(eligibleAge('relocation',0),true);
 assert.equal(eligibleAge('early-learning',6),false);
 assert.equal(eligibleAge('education',3),true);
 assert.equal(+horizonEnd(new Date('2025-12-03'),now,'lifetime'),+supportedEnd);
});
