import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/vendor/astronomy.js';
import {calendarPeriods} from '../src/calendar-periods.js';
import {planetaryPeriod} from '../src/kp.js';

const astrology=globalThis.Astronomy;
const natal={
 date:'1990-01-01T00:00:00Z',
 planets:[{name:'Moon',longitude:253,sign:8}]
};
const from=new Date('2021-01-01');
const to=new Date('2036-01-01');
const periods=calendarPeriods(natal,from,to,astrology);

test('Saturn strips preserve phases and split at retrograde exits and re-entries',()=>{
 const sadeSati=periods.filter(period=>period.kind==='sade-sati');
 assert.equal(sadeSati.length,2);
 assert.deepEqual(sadeSati[0].phases.map(phase=>phase.position),['12th','1st','12th','1st','2nd']);
 assert.equal(sadeSati[0].end.toISOString().slice(0,10),'2022-04-29');
 assert.equal(sadeSati[1].start.toISOString().slice(0,10),'2022-07-12');
 assert.equal(sadeSati[1].end.toISOString().slice(0,10),'2023-01-17');
 const dhaiyas=periods.filter(period=>period.kind==='dhaiya');
 assert.ok(dhaiyas.some(period=>period.phases[0].position==='4th'));
 assert.ok(dhaiyas.some(period=>period.phases[0].position==='8th'));
 assert.ok(dhaiyas[0].end<dhaiyas[1].start);
});

test('Antardasha strips tile the displayed dates and match KP periods at boundaries',()=>{
 const minor=periods.filter(period=>period.kind==='antardasha');
 const major=periods.filter(period=>period.kind==='mahadasha');
 assert.ok(minor[0].start<=from);
 assert.ok(minor.at(-1).end>=to);
 for(const [i,period] of minor.entries()){
  const current=planetaryPeriod(natal.planets[0].longitude,new Date(natal.date),period.start);
  assert.equal(period.maha,current.maha);
  assert.equal(period.bhukti,current.bhukti);
  assert.equal(+period.end,+current.subEnd);
  assert.ok(major.some(parent=>parent.maha===period.maha&&parent.start<=period.start&&parent.end>=period.end));
  if(i)assert.equal(+period.start,+minor[i-1].end);
 }
});
