import test from 'node:test';
import assert from 'node:assert/strict';
import {stellarLords,planetaryPeriod,kpTimingCheck} from '../src/kp.js';

test('nakshatra and sub divisions follow Vimshottari proportions at boundaries',()=>{
 assert.deepEqual(stellarLords(0),{starLord:'Ketu',subLord:'Ketu',starIndex:0});
 assert.equal(stellarLords(360/27*7/120+0.00001).subLord,'Venus');
 assert.equal(stellarLords(360/27).starLord,'Venus');
 assert.equal(stellarLords(-0.01).starLord,'Mercury');
});
test('planetary periods follow birth Moon star and change at sub-period boundary',()=>{
 const birth=new Date('2000-01-01T00:00:00Z');
 const initial=planetaryPeriod(0,birth,birth);
 assert.equal(initial.maha,'Ketu');assert.equal(initial.bhukti,'Ketu');
 const later=planetaryPeriod(0,birth,new Date(+initial.subEnd+1000));
 assert.equal(later.maha,'Ketu');assert.equal(later.bhukti,'Venus');
});
test('partial KP status is tied to period lords and natal positions',()=>{
 const natal={date:'2000-01-01T00:00:00Z',planets:['Moon','Ketu','Venus','Sun','Mars','Rahu','Jupiter','Saturn','Mercury'].map((name,i)=>({name,longitude:i*20,house:i%12+1}))};
 const result=kpTimingCheck(natal,'marriage',new Date('2001-01-01T00:00:00Z'));
 assert.ok(['supports','mixed','no-support'].includes(result.status));
 assert.equal(result.factors.length,2);
 assert.match(result.limitation,/not independent validation/);
});

test('nakshatra, sub-lord and Dasha do not jump early near 360 degrees or other cusps',()=>{
 const birth=new Date('2000-01-01T00:00:00Z');
 const boundary=360/27;
 assert.equal(stellarLords(boundary-1e-11).starLord,'Ketu');
 assert.equal(stellarLords(boundary).starLord,'Venus');
 assert.equal(stellarLords(boundary+1e-11).starLord,'Venus');
 assert.deepEqual(stellarLords(359.99999999999),{starLord:'Mercury',subLord:'Saturn',starIndex:26});
 assert.equal(stellarLords(360).starLord,'Ketu');
 assert.equal(planetaryPeriod(359.999999,birth,birth).maha,'Mercury');
 const firstSub=boundary*7/120;
 assert.equal(stellarLords(firstSub-1e-10).subLord,'Ketu');
 assert.equal(stellarLords(firstSub).subLord,'Venus');
 assert.equal(stellarLords(firstSub+1e-10).subLord,'Venus');
});
test('major and minor periods use half-open intervals at exact millisecond boundaries',()=>{
 const b=new Date('2000-01-01T00:00:00Z'),initial=planetaryPeriod(0,b,b);
 // Independent Vimshottari arithmetic: Ketu 7 years and Ketu/Ketu 7*7/120 years.
 const year=365.2425*86400000;
 assert.equal(+initial.end,+b+7*year);
 assert.equal(+initial.subEnd,+b+Math.round(49/120*year));
 const at=time=>planetaryPeriod(0,b,new Date(time));
 assert.equal(at(+initial.subEnd-1).bhukti,'Ketu');
 assert.equal(at(+initial.subEnd).bhukti,'Venus');
 assert.equal(at(+initial.subEnd+1).bhukti,'Venus');
 assert.equal(at(+initial.end-1).maha,'Ketu');
 assert.equal(at(+initial.end).maha,'Venus');
 assert.equal(at(+initial.end+1).bhukti,'Venus');
 assert.throws(()=>at(+b-1),/outside supported/);
});

test('Pratyantardasha subdivisions follow BPHS proportions, order and exact boundaries',async()=>{
 const {vimshottariPratyantardashas,pratyantardashaAt}=await import('../src/kp.js');
 const start=new Date('2027-01-01T00:00:00.000Z');
 // Independent BPHS example: 108-day Sun Antardasha, Moon gets 9 days.
 const day=86400000,antardasha={bhukti:'Sun',subStart:start,subEnd:new Date(+start+108*day)};
 const rows=[...vimshottariPratyantardashas(antardasha)];
 assert.deepEqual(rows.map(r=>r.pratyantar),['Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury','Ketu','Venus']);
 assert.equal(+rows[0].pratyantarEnd,+start+5.4*day);
 assert.equal(+rows[1].pratyantarEnd-+rows[1].pratyantarStart,9*day);
 assert.equal(+rows[8].pratyantarEnd,+antardasha.subEnd);
 for(let i=0;i<rows.length;i++){
  const row=rows[i];
  assert.equal(pratyantardashaAt(antardasha,row.pratyantarStart).pratyantar,row.pratyantar);
  assert.equal(pratyantardashaAt(antardasha,new Date(+row.pratyantarEnd-1)).pratyantar,row.pratyantar);
  if(i<8)assert.equal(+row.pratyantarEnd,+rows[i+1].pratyantarStart);
 }
 assert.throws(()=>pratyantardashaAt(antardasha,antardasha.subEnd),/outside/);
});

test('all Antardasha lords produce gap-free nine-part timelines with rounded cumulative boundaries',async()=>{
 const {vimshottariMahadashas,vimshottariAntardashas,vimshottariPratyantardashas}=await import('../src/kp.js');
 const birth=new Date('2000-01-01T00:00:00.000Z');
 for(const major of [...vimshottariMahadashas(0,birth)].slice(0,9)){
  for(const minor of vimshottariAntardashas(major)){
   const rows=[...vimshottariPratyantardashas(minor)];
   assert.equal(rows.length,9);
   assert.equal(rows[0].pratyantar,minor.bhukti);
   assert.equal(new Set(rows.map(r=>r.pratyantar)).size,9);
   assert.equal(+rows[0].pratyantarStart,+minor.subStart);
   assert.equal(+rows.at(-1).pratyantarEnd,+minor.subEnd);
   for(let i=0;i<8;i++)assert.equal(+rows[i].pratyantarEnd,+rows[i+1].pratyantarStart);
   assert.equal(rows.reduce((s,r)=>s+(+r.pratyantarEnd-+r.pratyantarStart),0),+minor.subEnd-+minor.subStart);
  }
 }
});
