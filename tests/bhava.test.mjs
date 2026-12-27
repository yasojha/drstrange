import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../src/vendor/astronomy.js';
import {chartAt,wrap} from '../src/engine.js';
import {bhavaHouses,bhavaOf,bhavaChart,siderealMidheaven} from '../src/bhava.js';

const close=(a,b,tolerance=1e-9)=>assert.ok(Math.abs(wrap(a-b+180)-180)<tolerance,`${a} != ${b}`);
test('Sripati trisects unequal quadrants and places sandhis between madhyas',()=>{
 const h=bhavaHouses(350,240);
 // Asc 350 → IC 60 (70°) → Dsc 170 (110°) → MC 240 → Asc.
 const expected=[350,13+1/3,36+2/3,60,96+2/3,133+1/3,170,193+1/3,216+2/3,240,276+2/3,313+1/3];
 for(let i=0;i<12;i++)close(h[i].center,expected[i]);
 close(h[0].start,331+2/3);close(h[0].end,1+2/3);
 close(h[3].start,48+1/3);close(h[3].end,78+1/3);
 assert.notEqual(wrap(h[0].end-h[0].start),wrap(h[1].end-h[1].start));
});
test('equal-centred houses have Lagna as centre, unlike cusp-based equal houses',()=>{
 const h=bhavaHouses(5,270,'equal');
 close(h[0].start,350);close(h[0].center,5);close(h[0].end,20);
 for(let i=0;i<12;i++)close(wrap(h[i].end-h[i].start),30);
 assert.equal(bhavaOf(355,h).house,1);
 assert.equal(bhavaOf(20,h).house,2);
});
test('all twelve intervals tile circle, opposite houses match and boundaries are half-open',()=>{
 for(const method of ['sripati','equal'])for(const [asc,mc] of [[350,240],[10,290],[100,21],[259,178]]){
  const h=bhavaHouses(asc,mc,method);
  let total=0;
  for(let i=0;i<12;i++){
   const entry=h[i],next=h[(i+1)%12];
   assert.equal(entry.end,next.start);
   assert.equal(bhavaOf(entry.center,h).house,i+1);
   assert.equal(bhavaOf(entry.start,h).house,i+1);
   assert.equal(bhavaOf(entry.end,h).house,(i+1)%12+1);
   assert.equal(bhavaOf(wrap(entry.start-1e-8),h).house,(i+11)%12+1);
   assert.equal(bhavaOf(entry.start,h).boundaryDistance,0);
   close(h[(i+6)%12].start,wrap(entry.start+180));
   total+=wrap(entry.end-entry.start);
  }
  close(total,360);
  for(let x=0;x<360;x+=.25)assert.ok(bhavaOf(x,h).house>=1);
 }
});
test('Chalit changes only houses, keeps natal sign and original chart immutable',()=>{
 const natal=chartAt(new Date('1990-01-01T06:00:00Z'),28.6139,77.209,globalThis.Astronomy);
 const original=structuredClone(natal),mc=siderealMidheaven(new Date(natal.date),77.209,globalThis.Astronomy);
 const result=bhavaChart(natal,mc);
 assert.equal(result.planets.length,9);
 assert.ok(result.planets.some(p=>p.moved));
 for(const p of result.planets){
  const n=natal.planets.find(o=>o.name===p.name);
  assert.equal(p.sign,n.sign);assert.equal(p.longitude,n.longitude);assert.equal(p.degree,n.degree);
  assert.equal(p.natalHouse,n.house);assert.equal(p.moved,p.house!==n.house);
 }
 assert.deepEqual(natal,original);
});

test('Sripati and equal-centred boundaries and placements match Swiss Ephemeris at 13 synthetic instants',()=>{
 const file=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-bhava-reference.json',import.meta.url)));
 for(const sample of file.samples){
  const dt=new Date(sample.instant),chart=chartAt(dt,sample.lat,sample.lon,globalThis.Astronomy);
  const mc=siderealMidheaven(dt,sample.lon,globalThis.Astronomy);
  close(chart.ascendant,sample.ascendant,3/3600);
  close(mc,sample.midheaven,3/3600);
  for(const [method,ref] of Object.entries(sample.methods)){
   const actual=bhavaChart(chart,mc,method);
   for(let i=0;i<12;i++)close(actual.houses[i].start,ref.starts[i],3/3600);
   for(const planet of actual.planets)assert.equal(planet.house,ref.houses[planet.name],`${sample.instant} ${method} ${planet.name}`);
  }
 }
});
