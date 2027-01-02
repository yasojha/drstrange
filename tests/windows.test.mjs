import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {buildLifeWindows,rankWindows,yearlyMilestones,marriageTimeline} from '../src/windows.js';
import {milestoneCandidates} from '../src/milestones.js';
import {calculate} from '../src/engine.js';
const ctx={Date};vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../src/vendor/astronomy.js',import.meta.url),'utf8'),ctx);const A=ctx.Astronomy;
const input={date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209};
const report=buildLifeWindows(input,A,{asOf:new Date('2026-11-11Z')});
test('ranked categories have up to five nonoverlapping windows',()=>{
 assert.deepEqual(Object.keys(report.groups),['marriage','children','income','job','business']);
 for(const [type,events] of Object.entries(report.groups)){
  assert.ok(events.length<=5);assert.equal(new Set(events.map(e=>e.rank)).size,events.length);
  for(const e of events){assert.equal(e.type,type);assert.ok(+e.start<+e.end);assert.ok(e.evidence.length>=2);if(type==='marriage')assert.ok(e.age>=18&&e.age<=70);}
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
 const gains = ['early-learning','family-support','retirement-transition','home-property', 'recognition', 'education', 'vehicle-gain', 'happiness-gain'];
 const cautions = ['health-strain', 'financial-pressure', 'plan-setback', 'workload-pressure', 'agreement-delay'];
 assert.deepEqual(Object.keys(report.milestoneGroups), [...gains, ...cautions,'relocation','promotion','major-contract','authority-gain']);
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

test('relocation, promotion and major contracts generate both strength bands with separate limits',()=>{
 for(const type of ['relocation','promotion','major-contract']){
  const events=report.milestoneGroups[type];
  assert.ok(events.some(event=>event.strength==='Mid'),type);
  assert.ok(events.some(event=>event.strength==='Super Strong'||event.strength==='Strong'),type);
  for(const era of ['past','future']){
   const eraEvents=events.filter(event=>event.era===era);
   assert.ok(eraEvents.filter(event=>event.strength==='Mid').length<=2);
   assert.ok(eraEvents.filter(event=>event.strength!=='Mid').length<=3);
  }
  for(const event of events){
   assert.ok(report.events.includes(event)&&event.start<event.end&&event.end<=report.to);
   assert.equal(event.strength,event.signalLevel);
   assert.equal(event.strength==='Mid',event.linkHouses.length===0);
   if(event.strength==='Super Strong')assert.equal(event.kp.support,2);
  }
 }
});

test('a generic home signal cannot create relocation and two different return links stay Mid',()=>{
 const natal=calculate(input,A);
 const evidence=(...houses)=>Object.fromEntries(Object.keys(report.milestoneGroups).map(type=>[
  type,{core:['General house activation'],corroboration:[],links:type==='relocation'?houses.map(house=>({house,evidence:['Specific home link']})):[]}
 ]));
 const relocation=(annual,monthly)=>milestoneCandidates({natal,annual,monthly,age:38,start:new Date('2028-05-01'),end:new Date('2028-06-01'),solarYear:2028,solarMonth:4,era:'future'}).find(event=>event.type==='relocation');
 assert.equal(relocation(evidence(),evidence()),undefined);
 assert.equal(relocation(evidence(3),evidence(12)).strength,'Mid');
 assert.deepEqual(relocation(evidence(3,12),evidence(12)).linkHouses,[12]);
});

test('sparse years get distinct high-signal topics, without padding weak years',()=>{
 const event=(type,year,month,strength,score)=>({type,solarYear:year,start:new Date(Date.UTC(year,month)),strength,score});
 const chosen=event('recognition',2027,1,'Strong',7);
 const residence=event('relocation',2027,6,'Super Strong',6);
 const property=event('home-property',2027,7,'Strong',8);
 assert.deepEqual(yearlyMilestones([
  chosen,residence,property,event('recognition',2027,2,'Strong',9),
  event('education',2027,1,'Strong',12),event('income',2028,4,'Mid',12)
 ],[chosen]),[residence,property]);
});

test('a supported caution may coexist with an opportunity in the same solar month',()=>{
 const base={solarYear:2029,start:new Date('2029-07-10'),strength:'Strong',score:4};
 const opportunity={...base,type:'promotion',kind:'good'};
 const caution={...base,type:'agreement-delay',kind:'watch'};
 assert.deepEqual(yearlyMilestones([caution],[opportunity]),[caution]);
});

test('marriage timeline keeps every qualifying candidate and warns only before a known gap of at least three years',()=>{
 const make=(id,start,end,era='future',signalLevel='Mid',type='marriage')=>({id,type,start:new Date(start),end:new Date(end),era,signalLevel,score:2,age:25});
 const past=make('past','2000-01-01','2000-02-01','past');
 const early=make('early','2030-01-01','2030-02-01');
 const near=make('near','2031-01-01','2031-02-01','future','Strong');
 const later=make('later','2034-02-01','2034-03-01');
 const last=make('last','2037-02-28','2037-03-28');
 const unrelated=make('other','2032-01-01','2032-02-01','future','Mid','job');
 const timeline=marriageTimeline([later,past,last,near,early,unrelated]);
 assert.deepEqual(timeline.map(e=>e.id),['past','early','near','later','last']);
 assert.equal(timeline[0].nextWindowAfterGap,undefined);
 assert.equal(timeline[1].nextWindowAfterGap,undefined);
 assert.equal(+timeline[2].nextWindowAfterGap,+later.start);
 assert.equal(timeline[3].nextWindowAfterGap,undefined);
 assert.equal(timeline[4].nextWindowAfterGap,undefined);
 assert.equal(near.nextWindowAfterGap,undefined);
 assert.equal(timeline[1].signalLevel,'Mid');
 assert.deepEqual(marriageTimeline([]),[]);
});
