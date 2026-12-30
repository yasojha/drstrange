import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {calibrateEvents, calibrationEvents, historicalCalibrationCandidate, eventMatchScore} from '../src/event-calibration.js';
import {calculate} from '../src/engine.js';

const context={Date};
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL('../src/vendor/astronomy.js',import.meta.url),'utf8'),context);
const astronomy=context.Astronomy;
const input={date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209};
const asOf=new Date('2026-12-21T10:00:00Z');

// Deterministic evaluator isolates ranking, time independence and broad/held-out checks.
function syntheticEvaluation(birth,_astronomy,events){
 const minute=Number(birth.time.slice(0,2))*60+Number(birth.time.slice(3));
 const matches=events.map((event,index)=>({...event,
  level:minute<360?'Strong':minute<720&&index===0?'Strong':minute<1080?'Mid':null,
  window:null}));
 return {ascSign:Math.floor(minute/120),matches,strong:matches.filter(m=>m.level==='Strong').length,
  moderate:matches.filter(m=>m.level==='Mid').length};
}
const search=(birth,options)=>calibrateEvents(birth,astronomy,{asOf,...options},syntheticEvaluation);
test('scans every minute, ignores the entered time, and includes every score range',()=>{
 const months={marriage:'2019-08',children:'2021-09',promotion:'2015-01'};
 const result=search(input,{months});
 assert.deepEqual(result,search({...input,time:''},{months}));
 assert.deepEqual(result,search({...input,time:'23:59'},{months}));
 assert.equal(result.checked,1440);
 assert.equal(result.first,'00:00');
 assert.equal(result.last,'23:59');
 assert.equal(result.alternatives[0].strong,3);
 assert.ok(result.alternatives.some(item=>item.strong===1));
 assert.ok(result.alternatives.some(item=>item.strong===0&&item.moderate===0));
 assert.ok(result.alternatives.every(item=>item.first<=item.time&&item.time<=item.last));
 assert.deepEqual(result.alternatives[0].matches.map(match=>match.type),Object.keys(months));
 const minute=time=>Number(time.slice(0,2))*60+Number(time.slice(3));
 const chronological=[...result.alternatives].sort((a,b)=>a.first.localeCompare(b.first));
 assert.equal(chronological.reduce((n,item)=>n+minute(item.last)-minute(item.first)+1,0),1440);
 for(let i=1;i<chronological.length;i++)assert.equal(minute(chronological[i].first),minute(chronological[i-1].last)+1);
 assert.equal(input.time,'12:00');
});
test('requires at least one past month on or after birth',()=>{
 const run=months=>search(input,{months});
 assert.throws(()=>run({}),/at least one/);
 assert.throws(()=>run({marriage:'1989-12'}),/birth month/);
 assert.throws(()=>run({children:'2027-01'}),/already started/);
 assert.throws(()=>run({promotion:'2020-13'}),/valid year or month/);
});

test('new event types use distinct annual and monthly evidence without a marital status requirement',()=>{
 const natal=calculate(input,astronomy);
 const start=new Date('2020-05-01Z'),end=new Date('2020-06-01Z');
 const row=(id,kind,planet)=>({id,positive:kind==='good'?3:0,negative:kind==='watch'?3:0,
  evidence:[{kind,reason:planet+' placement'}]});
 const fixtures={
  'first-job':[row('career','good','Sun'),row('workload','good','Mercury')],
  'job-switch':[row('career','good','Sun'),row('commitments','watch','Saturn')],
  graduation:[row('learning','good','Mercury'),row('career','good','Jupiter')],
  'relationship-breakup':[row('relationships','watch','Mars'),row('commitments','watch','Saturn')]
 };
 for(const [event,signals] of Object.entries(fixtures)){
  const evaluate=(annual,monthly)=>historicalCalibrationCandidate(event,natal,annual,monthly,30,start,end);
  const result=evaluate(signals,signals);
  assert.ok(['Strong','Super Strong'].includes(result.strength),event);
  assert.match(result.evidence[0],/^Annual:/);
  assert.match(result.evidence[2],/^Solar month:/);
  assert.equal(evaluate(signals,[signals[0]]),null,event);
 }
 const sameWork=fixtures['first-job'];
 assert.equal(historicalCalibrationCandidate('job-switch',natal,sameWork,sameWork,30,start,end),null);
 assert.ok(Object.hasOwn(calibrationEvents,'relocation'));
});

test('included event months are evaluated alone and an unknown event is rejected',()=>{
 const months={'job-switch':'2020-08',graduation:'',relocation:'2020-10'};
 const result=search(input,{months});
 assert.deepEqual(result.alternatives[0].matches.map(event=>event.type),['job-switch','relocation']);
 assert.throws(()=>search(input,{months:{unknown:'2025-07'}}),/supported event/);
});
test('reserved events are checked separately and cannot change times or ranges',()=>{
 const months={marriage:'2019-08',promotion:'2015-01'};
 const fitOnly=search(input,{months});
 const withHoldout=search(input,{months:{...months,children:'2021-09'},holdout:['children']});
 assert.deepEqual(withHoldout.alternatives.map(({validation,...candidate})=>candidate),fitOnly.alternatives);
 for(const candidate of withHoldout.alternatives){
  assert.equal(candidate.validation.matches[0].type,'children');
  assert.equal(candidate.validation.matches[0].month,'2021-09');
 }
 assert.ok(withHoldout.alternatives.some(item=>item.validation.matches[0].level===null));
 assert.throws(()=>search(input,{months,holdout:Object.keys(months)}),/at least one event for fitting/);
});
test('percentage and descriptive tiers do not filter results',()=>{
 assert.deepEqual(eventMatchScore(6,10),{percentage:60,tier:null});
 assert.deepEqual(eventMatchScore(7,10),{percentage:70,tier:'Match'});
 assert.deepEqual(eventMatchScore(8,10),{percentage:80,tier:'Strong'});
 assert.deepEqual(eventMatchScore(9,10),{percentage:90,tier:'Super Strong'});
 assert.equal(eventMatchScore(2,3).tier,null);
});
test('real astronomical engine scans the full day and retains unmatched time ranges',()=>{
 const newborn={...input,date:'2025-01-01',time:'invalid'};
 const result=calibrateEvents(newborn,astronomy,{months:{promotion:'2025-12'},asOf});
 assert.equal(result.checked,1440);
 assert.equal(result.first,'00:00');
 assert.equal(result.last,'23:59');
 assert.ok(result.alternatives.length>=12);
 assert.ok(result.alternatives.every(item=>item.strong===0&&item.matches[0].level===null));
 assert.deepEqual(result.coverage,{scores:[{strong:0,minutes:1440}],bestRank:{minutes:1440,ranges:result.alternatives.length},events:[{type:'promotion',label:calibrationEvents.promotion.label,month:'2025-12',yearOnly:false,strong:0,mid:0,unmatched:1440}]});
});
test('year-only events are not used to inflate month-based ranks',()=>{
 const months={marriage:'2019-08'};
 const fitOnly=search(input,{months});
 const mixed=search(input,{months:{...months,graduation:'2012'}});
 assert.equal(mixed.hasBroad,true);
 assert.equal(mixed.yearOnlySearch,false);
 assert.deepEqual(mixed.alternatives.map(({broad,...candidate})=>candidate),fitOnly.alternatives);
 const broad=mixed.alternatives[0].broad;
 assert.equal(broad.matches[0].yearOnly,true);
 assert.equal(broad.matches[0].month,'2012');
 assert.equal(new Date(broad.matches[0].start+5.5*3600000).toISOString(),'2012-01-01T00:00:00.000Z');
 assert.equal(new Date(broad.matches[0].end+5.5*3600000).toISOString(),'2013-01-01T00:00:00.000Z');
});
test('year-only fitting is distinguished from exact-month matching',()=>{
 const result=search(input,{months:{graduation:'2012'}});
 assert.equal(result.yearOnlySearch,true);
 assert.equal(result.alternatives[0].matches[0].yearOnly,true);
 assert.equal(result.coverage.events[0].yearOnly,true);
 assert.equal(result.coverage.events[0].month,'2012');
 assert.throws(()=>search(input,{months:{graduation:'1989'}}),/birth month/);
 assert.throws(()=>search(input,{months:{graduation:'2027'}}),/already started/);
});

test('coverage counts every minute rather than equally weighting unequal ranges',()=>{
 const months={marriage:'2019-08',children:'2021-09',promotion:'2015-01'};
 const result=search(input,{months});
 assert.deepEqual(result.coverage,{
  scores:[{strong:3,minutes:360},{strong:1,minutes:360},{strong:0,minutes:720}],
  bestRank:{minutes:360,ranges:3},
  events:Object.entries(months).map(([type,month],index)=>({type,label:calibrationEvents[type].label,month,yearOnly:false,strong:index===0?720:360,mid:index===0?360:720,unmatched:360}))
 });
 assert.deepEqual(search(input,{months:{...months,graduation:'2012'}}).coverage,result.coverage);
 assert.deepEqual(search(input,{months:{...months,relocation:'2020-03'},holdout:['relocation']}).coverage,result.coverage);
});

test('coverage distinguishes identical scores from the best rank and includes endpoints',()=>{
 const minutesOf=time=>Number(time.slice(0,2))*60+Number(time.slice(3));
 const evaluate=(birth,_astronomy,events)=>{
  const minute=minutesOf(birth.time);
  const levels=minute===0||minute===1439?['Super Strong','Mid']:minute<40?['Strong',null]:[null,null];
  const matches=events.map((event,index)=>({...event,level:levels[index],window:null}));
  return {ascSign:0,matches,strong:levels.filter(l=>l==='Strong'||l==='Super Strong').length,moderate:levels.filter(l=>l==='Mid').length};
 };
 const result=calibrateEvents(input,astronomy,{months:{marriage:'2019-08',children:'2021-09'},asOf},evaluate);
 assert.deepEqual(result.coverage,{
  scores:[{strong:1,minutes:41},{strong:0,minutes:1399}],
  bestRank:{minutes:2,ranges:2},
  events:[
   {type:'marriage',label:calibrationEvents.marriage.label,month:'2019-08',yearOnly:false,strong:41,mid:0,unmatched:1399},
   {type:'children',label:calibrationEvents.children.label,month:'2021-09',yearOnly:false,strong:0,mid:2,unmatched:1438}
  ]
 });
 assert.deepEqual(result.alternatives.slice(0,2).map(row=>row.time),['00:00','23:59']);
 assert.equal(result.coverage.scores.reduce((sum,row)=>sum+row.minutes,0),result.checked);
 for(const row of result.coverage.events)assert.equal(row.strong+row.mid+row.unmatched,result.checked);
});
