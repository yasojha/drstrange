import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../src/vendor/astronomy.js';
import {chartAt,calculate,wrap,moonPadaIndex,birthInstant} from '../src/engine.js';
import {makeTimeMachine,instantAtDay} from '../src/time-machine.js';
const A=globalThis.Astronomy;
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/jpl-horizons-longitudes.json',import.meta.url)));
const circularErrorArcsec=(actual,expected)=>Math.abs(wrap(actual-expected+180)-180)*3600;
test('21 independent JPL DE441 longitude samples match the app within 10 arcseconds (tropical frame)',()=>{
 for(const sample of fixture.samples){
  const chart=chartAt(new Date(sample.instant),28.6139,77.209,A);
  const p=chart.planets.find(p=>p.name===sample.body);
  const error=circularErrorArcsec(wrap(p.longitude+chart.ayanamsa),sample.tropicalLongitude);
  assert.ok(error<10,sample.instant+' '+sample.body+' '+error.toFixed(3)+' arcsec');
 }
});
test('time-machine local 09:05 at UTC+05:30 is the independently checked 03:35 UTC instant',()=>{
 const input={date:'1990-01-01',time:'12:00',lat:28.6139,lon:77.209,offset:5.5};
 const natal=calculate(input,A),model=makeTimeMachine(natal,input,A,new Date('2026-12-24T00:00Z'));
 const instant=birthInstant('2025-04-10','09:05',input.offset);
 const index=Math.round((Date.UTC(2025,3,10)-model.bounds.startDay)/86400000);
 const selected=instantAtDay(index,model.bounds,'09:05');
 assert.equal(selected.toISOString(),'2025-04-10T03:35:00.000Z');
 assert.equal(+selected,+instant);
 const frame=model.at(selected);
 const moon=frame.planets.find(p=>p.name==='Moon');
 const chart=chartAt(selected,input.lat,input.lon,A);
 const sample=fixture.samples.find(r=>+new Date(r.instant)===+selected&&r.body==='Moon');
 assert.ok(sample);
 assert.ok(circularErrorArcsec(wrap(moon.longitude+chart.ayanamsa),sample.tropicalLongitude)<10);
});
test('Moon moves across the nearby nakshatra boundary in order, with matching dial and reference values',()=>{
 const samples=fixture.samples.filter(r=>r.body==='Moon'&&r.instant.startsWith('2025-04-10T06:5'));
 assert.equal(samples.length,4);
 const charts=samples.map(s=>chartAt(new Date(s.instant),28.6139,77.209,A));
 assert.deepEqual(charts.map(c=>c.nakshatra),['Purva Phalguni','Purva Phalguni','Uttara Phalguni','Uttara Phalguni']);
 assert.deepEqual(charts.map(c=>c.pada),[4,4,1,1]);
 for(let i=0;i<charts.length;i++){
  const c=charts[i],reference=wrap(samples[i].tropicalLongitude-c.ayanamsa);
  assert.equal(moonPadaIndex(reference),moonPadaIndex(c.planets.find(p=>p.name==='Moon').longitude));
 }
});
test('all 108 quarter boundaries are half-open, including Revati to Ashwini wrap',()=>{
 for(let i=1;i<108;i++){
  const boundary=i*(360/108);
  assert.equal(moonPadaIndex(boundary-1e-9),i-1);
  assert.equal(moonPadaIndex(boundary),i);
  assert.equal(moonPadaIndex(boundary+1e-9),i);
 }
 assert.equal(moonPadaIndex(359.99999999999),107);
 assert.equal(moonPadaIndex(360),0);
});

const swiss=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-reference.json',import.meta.url)));
test('Lahiri frame and ascendant agree with independent Swiss Ephemeris reference instants',()=>{
 for(const row of swiss.samples){
  const chart=chartAt(new Date(row.instant),swiss.configuration.coordinates.latitude,swiss.configuration.coordinates.longitude,A);
  assert.ok(circularErrorArcsec(chart.meanAyanamsa,row.meanAyanamsa)<0.2,row.instant+' mean Lahiri');
  assert.ok(circularErrorArcsec(chart.ayanamsa,row.apparentAyanamsa)<0.2,row.instant+' apparent Lahiri');
  assert.ok(circularErrorArcsec(chart.ascendant,row.ascendant)<2.5,row.instant+' ascendant');
  for(const [name,expected] of Object.entries(row.planets)){
   // Far-future lunar model/time-scale differences are larger in the 2100 fixture.
   const tolerance=name==='Moon'&&row.instant.startsWith('2100')?70:name==='Rahu'?1:10;
   const actual=chart.planets.find(p=>p.name===name).longitude;
   assert.ok(circularErrorArcsec(actual,expected)<tolerance,row.instant+' '+name);
  }
 }
});
