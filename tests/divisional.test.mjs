import test from 'node:test';
import assert from 'node:assert/strict';
import {vargaPlacement,divisionalChart,VARGAS} from '../src/divisional.js';
import {moonPadaIndex} from '../src/engine.js';
import {d12Sign} from '../src/maraka.js';

// Independent starting signs transcribed from BPHS 6.6,8–10,12,13,15,16,22.
const start={
 2:[4,3,4,3,4,3,4,3,4,3,4,3],
 3:[0,1,2,3,4,5,6,7,8,9,10,11],
 4:[0,1,2,3,4,5,6,7,8,9,10,11],
 7:[0,7,2,9,4,11,6,1,8,3,10,5],
 9:[0,9,6,3,0,9,6,3,0,9,6,3],
 10:[0,9,2,11,4,1,6,3,8,5,10,7],
 12:[0,1,2,3,4,5,6,7,8,9,10,11],
 16:[0,4,8,0,4,8,0,4,8,0,4,8],
 24:[4,3,4,3,4,3,4,3,4,3,4,3]
};
const offsets={3:[0,4,8],4:[0,3,6,9]};
const expectedSign=(d,s,p)=>d===2?(p===0?start[2][s]:7-start[2][s]):(start[d][s]+(offsets[d]?.[p]??p))%12;
test('all 1044 varga portions match the classical sign sequences',()=>{
 for(const d of Object.keys(start)){
  const count=Number(d);
  for(let s=0;s<12;s++)for(let p=0;p<count;p++){
   const angle=s*30+(p+.5)*30/count;
   assert.deepEqual(vargaPlacement(angle,count),{sign:expectedSign(count,s,p),segment:p+1,natalSign:s});
  }
 }
});
test('division boundaries are half-open; no early sign changes',()=>{
 for(const {id:d} of VARGAS)for(let s=0;s<12;s++){
  assert.equal(vargaPlacement(s*30,d).segment,1);
  for(let p=1;p<d;p++){
   const boundary=d===9?(s*9+p)*(360/108):s*30+p*(30/d);
   assert.equal(vargaPlacement(boundary-1e-10,d).segment,p);
   assert.equal(vargaPlacement(boundary,d).segment,p+1);
   assert.equal(vargaPlacement(boundary+1e-10,d).segment,p+1);
   assert.equal(vargaPlacement(boundary-1e-10,d).sign,expectedSign(d,s,p-1));
   assert.equal(vargaPlacement(boundary,d).sign,expectedSign(d,s,p));
  }
  assert.equal(vargaPlacement((s+1)*30-1e-10,d).segment,d);
 }
 for(const {id:d} of VARGAS){
  assert.deepEqual(vargaPlacement(360,d),vargaPlacement(0,d));
  assert.deepEqual(vargaPlacement(-0.01,d),vargaPlacement(359.99,d));
 }
});
test('D9 agrees with natal nakshatra pada index and D12 matches shared mapping',()=>{
 for(let i=0;i<108;i++){
  const a=(i+.5)*(360/108);
  assert.equal(vargaPlacement(a,9).sign,moonPadaIndex(a)%12);
  assert.equal(d12Sign(a),vargaPlacement(a,12).sign);
 }
});
test('houses reference each varga Lagna, do not mutate natal coordinates or houses',()=>{
 const natal={ascendant:42.2,ascSign:1,planets:[{name:'Sun',longitude:2,sign:0,house:12},{name:'Moon',longitude:99,sign:3,house:3}]};
 const snapshot=structuredClone(natal);
 for(const {id:d} of VARGAS){
  const c=divisionalChart(natal,d);
  assert.equal(c.ascSign,vargaPlacement(natal.ascendant,d).sign);
  assert.equal(c.planets[0].house,(c.planets[0].sign-c.ascSign+12)%12+1);
  assert.equal(c.planets[1].natalLongitude,99);
  assert.equal(c.planets[1].longitude,undefined);
 }
 assert.deepEqual(natal,snapshot);
 assert.throws(()=>vargaPlacement(NaN,9));
 assert.throws(()=>vargaPlacement(10,60));
});

test('all divisional placements agree with independent Swiss sidereal positions at nine synthetic instants',async()=>{
 const fs=await import('node:fs');
 await import('../src/vendor/astronomy.js');
 const {chartAt}=await import('../src/engine.js');
 const swiss=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-reference.json',import.meta.url)));
 for(const row of swiss.samples){
  const chart=chartAt(new Date(row.instant),swiss.configuration.coordinates.latitude,swiss.configuration.coordinates.longitude,globalThis.Astronomy);
  for(const {id:d} of VARGAS){
   const c=divisionalChart(chart,d);
   const expected=angle=>{
    const sign=Math.floor(angle/30),part=Math.floor((angle%30)*d/30);
    return expectedSign(d,sign,part);
   };
   assert.equal(c.ascSign,expected(row.ascendant),row.instant+' D'+d+' Lagna');
   for(const p of c.planets){
    const angle=row.planets[p.name]??((row.planets.Rahu+180)%360);
    assert.equal(p.sign,expected(angle),row.instant+' D'+d+' '+p.name);
   }
  }
 }
});
