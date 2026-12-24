import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/vendor/astronomy.js';
import {makeReplaySnapshot,replayMonths,replayMonthLimits,scoreReplay,replayRuleVersion} from '../src/blind-replay.js';
import {evaluateCalibrationMonths} from '../src/event-calibration.js';

const A=globalThis.Astronomy;
const input={date:'1990-01-01',time:'12:00',lat:28.6139,lon:77.209,offset:5.5};
const asOf=new Date('2026-12-24T00:00:00Z');
test('frozen monthly replay uses the same calibration evidence without any observations',()=>{
 const options={type:'promotion',from:'2024-01',to:'2024-12',asOf};
 const snapshot=makeReplaySnapshot(input,A,options);
 const noisy=makeReplaySnapshot({...input,name:'Test',marriage:'2024-02'},A,{...options,observations:{'2024-02':'yes'}});
 assert.deepEqual(snapshot,noisy);
 assert.equal(snapshot.version,replayRuleVersion);
 assert.equal(snapshot.months.length,12);
 const original=evaluateCalibrationMonths(input,A,'promotion',snapshot.months.map(r=>r.month),asOf);
 assert.deepEqual(snapshot.months.map(r=>r.level),original.matches.map(r=>r.level));
 const before=structuredClone(snapshot);
 scoreReplay(snapshot,{'2024-02':'yes','2024-04':'no'});
 assert.deepEqual(snapshot,before);
});
test('eligible review dates exclude childhood and incomplete or future calendar months',()=>{
 const range=replayMonthLimits(input,'marriage',asOf);
 assert.equal(range.first,'2011-02');
 assert.equal(range.last,'2026-11');
 assert.throws(()=>replayMonths(input,'marriage','2010-12','2011-03',asOf),/eligible/);
 assert.throws(()=>replayMonths(input,'marriage','2025-01','2026-12',asOf),/eligible/);
 assert.throws(()=>replayMonths(input,'promotion','2008-02','2025-12',asOf),/120 months/);
 assert.equal(replayMonthLimits({...input,date:'2025-12-12'},'promotion',asOf),null);
 const acrossUTC=new Date('2026-12-31T20:00Z'); // Jan 1 local, Dec is complete.
 assert.equal(replayMonthLimits(input,'promotion',acrossUTC).last,'2026-12');
});
const mock={months:['01','02','03','04','05','06','07','08','09','10','11','12'].map((m,i)=>({month:'2024-'+m,flagged:i%2===0,level:i%2===0?'Strong':null,window:null}))};
test('hits, misses, confirmed false alarms and unknowns are counted independently',()=>{
 const actual={'2024-01':'yes','2024-02':'yes','2024-03':'no','2024-04':'no','2024-05':'unknown'};
 const result=scoreReplay(mock,actual);
 assert.deepEqual([result.hit,result.miss,result.falseAlarm,result.correctQuiet,result.unknown],[1,1,1,1,8]);
 assert.equal(result.precision,.5);assert.equal(result.recall,.5);
 assert.equal(result.coverage,.5);assert.equal(result.reviewCoverage,4/12);
 assert.equal(result.expectedRandomHits,1);
 assert.equal(result.reviewedFlagCoverage,.5);
 assert.equal(result.rows.find(r=>r.month==='2024-05').outcome,'unknown');
 assert.equal(result.rows.find(r=>r.month==='2024-07').outcome,'unknown');
});
test('empty or all-unknown reviews cannot manufacture precision or recall',()=>{
 const empty=scoreReplay(mock);
 assert.equal(empty.reviewed,0);assert.equal(empty.precision,null);assert.equal(empty.recall,null);
 assert.equal(empty.expectedRandomHits,null);assert.equal(empty.falseAlarm,0);assert.equal(empty.coverage,.5);
 const onlyQuiet=scoreReplay(mock,{'2024-02':'no'});
 assert.equal(onlyQuiet.recall,null);assert.equal(onlyQuiet.precision,null);assert.equal(onlyQuiet.expectedRandomHits,0);
});
test('year-only events are never counted as exact-month hits, even with observations present',()=>{
 const actual={'2024-01':'yes','2024-02':'no'};
 const broad=scoreReplay(mock,actual,['2024']);
 assert.equal(broad.yearOnlyMonths,12);assert.equal(broad.reviewed,0);assert.equal(broad.hit,0);
 assert.deepEqual(broad.broad,[{year:'2024',flagged:6,matched:true,total:12}]);
 assert.throws(()=>scoreReplay({months:mock.months.slice(0,5)},actual,['2024']),/complete calendar year/);
});
