import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/vendor/astronomy.js';
import {prospectiveLimits,prospectiveMonths,makeProspectiveSnapshot,createProspectiveArchive,readProspectiveArchive} from '../src/prospective-replay.js';
import {makeReplaySnapshot,scoreReplay} from '../src/blind-replay.js';

const chart={date:'1990-01-01',time:'12:00',lat:28.6139,lon:77.209,offset:5.5};
const asOf=new Date('2026-12-25T00:00:00Z');
const options={type:'promotion',from:'2027-01',to:'2027-03',asOf};
test('prospective horizon starts next complete local month, respects age limits, and caps at 12 months',()=>{
 assert.deepEqual(prospectiveLimits(chart,'promotion',asOf),{first:'2027-01',last:'2027-12',suggestedTo:'2027-06'});
 assert.equal(prospectiveLimits(chart,'promotion',new Date('2026-12-31T20:00Z')).first,'2027-02');
 assert.throws(()=>prospectiveMonths(chart,'promotion','2026-12','2027-02',asOf),/future months/);
 assert.throws(()=>prospectiveMonths(chart,'promotion','2027-01','2028-01',asOf),/future months/);
 assert.deepEqual(prospectiveMonths(chart,'promotion','2027-01','2027-03',asOf),['2027-01','2027-02','2027-03']);
 assert.equal(prospectiveLimits({...chart,date:'2020-01-01'},'promotion',asOf),null);
 assert.equal(prospectiveLimits({...chart,date:'1980-01-01'},'marriage',asOf),null);
});
test('prospective predictions use exactly the replay rule and full months, never outcome data',()=>{
 const frozen=makeProspectiveSnapshot(chart,globalThis.Astronomy,options);
 const later=makeReplaySnapshot(chart,globalThis.Astronomy,{...options,asOf:new Date('2027-04-01T00:00Z')});
 assert.deepEqual(frozen,later);
 assert.deepEqual(makeProspectiveSnapshot({...chart,name:'not used'},globalThis.Astronomy,{...options,observations:{'2027-02':'yes'}}),frozen);
});
test('archive survives roundtrip, remains hidden until local period ends, then scores without recomputation',async()=>{
 const snapshot=makeProspectiveSnapshot(chart,globalThis.Astronomy,options);
 const archive=await createProspectiveArchive(snapshot,asOf);
 assert.match(archive.sha256,/^[a-f0-9]{64}$/);
 const loaded=JSON.parse(JSON.stringify(archive));
 const before=await readProspectiveArchive(loaded,new Date('2027-03-31T18:29:59Z'));
 assert.equal(before.ready,false);
 const after=await readProspectiveArchive(loaded,new Date('2027-03-31T18:30:00Z'));
 assert.equal(after.ready,true);
 assert.deepEqual(after.snapshot,JSON.parse(JSON.stringify(snapshot)));
 assert.equal(scoreReplay(after.snapshot,{'2027-01':'yes','2027-02':'no'}).reviewed,2);
 const different=await createProspectiveArchive(snapshot,asOf);
 assert.notEqual(different.sha256,archive.sha256);
});
test('archive rejects modified flag, chart, date and invalid digest',async()=>{
 const snapshot=makeProspectiveSnapshot(chart,globalThis.Astronomy,options);
 const archive=await createProspectiveArchive(snapshot,asOf);
 for(const edit of [
  a=>{a.payload.snapshot.months[0].flagged=!a.payload.snapshot.months[0].flagged;},
  a=>{a.payload.snapshot.chart.time='06:00';},
  a=>{a.payload.createdAt='2026-01-01T00:00:00Z';},
  a=>{a.sha256='0'.repeat(64);},
 ]){
  const copy=structuredClone(archive);edit(copy);
  await assert.rejects(readProspectiveArchive(copy,new Date('2027-04-01T00:00Z')),/Invalid or changed/);
 }
});

test('a separately retained checksum is optional and must match if entered',async()=>{
 const snapshot=makeProspectiveSnapshot(chart,globalThis.Astronomy,options);
 const archive=await createProspectiveArchive(snapshot,asOf);
 const reviewDate=new Date('2027-04-01T00:00:00Z');
 assert.equal((await readProspectiveArchive(archive,reviewDate)).matchedSavedDigest,false);
 assert.equal((await readProspectiveArchive(archive,reviewDate,archive.sha256.toUpperCase())).matchedSavedDigest,true);
 await assert.rejects(readProspectiveArchive(archive,reviewDate,'0'.repeat(64)),/does not match/);
});
