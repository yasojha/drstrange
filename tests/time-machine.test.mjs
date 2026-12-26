import assert from 'node:assert/strict';
import test from 'node:test';
import '../src/vendor/astronomy.js';
import {calculate,chartAt,houseOf} from '../src/engine.js';
import {planetaryPeriod} from '../src/kp.js';
import {buildForecast} from '../src/forecast.js';
import {makeTimeMachine,timeMachineBounds,instantAtDay,localMachineDate,moveMachineMonth,ringPoint,projectPoint} from '../src/time-machine.js';
const A=globalThis.Astronomy;
const input={date:'1990-01-01',time:'12:40',lat:28.6139,lon:77.209,offset:5.5};
const natal=calculate(input,A),now=new Date('2026-12-23T12:00:00Z');
test('time travel is bounded by the exact birth instant and a decade from today in local time',()=>{
 const bounds=timeMachineBounds(natal,input.offset,now);
 assert.equal(bounds.birth.toISOString(),natal.date);
 assert.equal(bounds.startDate,'1990-01-01');
 assert.equal(bounds.endDate,'2036-12-23');
 assert.equal(instantAtDay(0,bounds,'00:00').toISOString(),natal.date);
 assert.equal(+instantAtDay(bounds.days,bounds,'23:59'),+bounds.until);
 const selected=instantAtDay(50,bounds,'13:17');
 assert.deepEqual(localMachineDate(selected,bounds),{date:'1990-02-20',time:'13:17',index:50});
 const endOfMonth=new Date('2026-01-31T12:00:00Z');
 assert.equal(localMachineDate(moveMachineMonth(endOfMonth,bounds,1),bounds).date,'2026-02-28');
});
test('natal planets stay fixed while transit longitude, houses and active dasha come from the current instant',()=>{
 const model=makeTimeMachine(natal,input,A,now);
 const atBirth=model.at(new Date(natal.date)),current=model.at(now);
 assert.deepEqual(atBirth.planets,natal.planets);
 assert.notDeepEqual(current.planets,natal.planets);
 const actual=chartAt(now,input.lat,input.lon,A);
 assert.deepEqual(current.planets.map(p=>p.longitude),actual.planets.map(p=>p.longitude));
 assert.ok(current.planets.every(p=>p.house===houseOf(p.longitude,natal.ascendant)));
 assert.deepEqual(current.period,planetaryPeriod(natal.planets.find(p=>p.name==='Moon').longitude,new Date(natal.date),now));
 assert.ok([current.major.progress,current.minor.progress].every(x=>x>=0&&x<1));
 assert.strictEqual(current.natal,natal);
 assert.throws(()=>model.at(new Date(+model.bounds.birth-1)),/range/);
});
test('month theme is stable within a local calendar month; dasha/transits update within it',()=>{
 const model=makeTimeMachine(natal,input,A,now);
 const first=model.at(new Date('2026-12-01T12:00:00Z')),last=model.at(now);
 assert.strictEqual(first.theme,last.theme);
 assert.notDeepEqual(first.planets,last.planets);
 assert.equal(first.theme.from.toISOString(),'2026-11-30T18:30:00.000Z');
 assert.equal(first.theme.to.toISOString(),'2026-12-31T18:30:00.000Z');
 assert.ok(first.theme.good?.positive>0||first.theme.good===null);
 assert.ok(first.theme.watch?.negative>0||first.theme.watch===null);
 assert.notStrictEqual(model.at(new Date('2027-01-01T12:00:00Z')).theme,last.theme);
});
test('for UTC calendar month, machine matches existing Tajika forecast evidence ranking',()=>{
 const zero={...input,offset:0};
 const base=calculate(zero,A);
 const model=makeTimeMachine(base,zero,A,now);
 const date=new Date('2026-12-01T00:00:00Z');
 const {good,watch}=model.monthlyThemes(date);
 const month=buildForecast(zero,A,{start:date}).months[0];
 assert.equal(good?.id,month.good?.id);
 assert.equal(watch?.id,month.watch?.id);
 if(good)assert.ok(Math.abs(good.positive-month.good.positive)<1e-6);
 if(watch)assert.ok(Math.abs(watch.negative-month.watch.negative)<1e-6);
});
test('birth month clips at actual birth and younger charts exclude adult-focused themes',()=>{
 const baby={...input,date:'2025-12-12'};
 const birth=calculate(baby,A);
 const model=makeTimeMachine(birth,baby,A,now);
 const frame=model.at(new Date(birth.date));
 assert.equal(+frame.theme.from,+new Date(birth.date));
 assert.ok(frame.theme.limitedForChild);
 for(const row of [frame.theme.good,frame.theme.watch].filter(Boolean))assert.ok(['home','learning','initiative'].includes(row.id));
});
test('3D rings preserve angular coordinates and change perspective when rotated or tilted',()=>{
 const point=ringPoint(15,1,0,0),opposite=ringPoint(195,1,0,0);
 assert.ok(Math.abs(point.x+opposite.x)<1e-9&&Math.abs(point.y+opposite.y)<1e-9);
 const projected=projectPoint(point,0,.6),rotated=projectPoint(point,Math.PI/2,.6);
 assert.ok(Math.abs(projected.x-rotated.x)>50);
 const high=projectPoint({...point,z:.8},0,.6);
 assert.ok(high.y<projected.y);
});

test('selected instant highlights exactly one Pratyantardasha and changes at its exact boundary',()=>{
 const model=makeTimeMachine(natal,input,A,now);
 const current=model.at(now),end=current.pratyantar.pratyantarEnd;
 assert.equal(current.pratyantarSchedule.length,9);
 assert.ok(current.pratyantar.progress>=0&&current.pratyantar.progress<1);
 const active=current.pratyantarSchedule.filter(row=>now>=row.pratyantarStart&&now<row.pratyantarEnd);
 assert.equal(active.length,1);
 assert.equal(active[0].pratyantar,current.pratyantar.planet.name);
 const before=model.at(new Date(+end-1)),at=model.at(end);
 assert.equal(before.pratyantar.planet.name,current.pratyantar.planet.name);
 assert.equal(at.pratyantar.progress,0);
 assert.notEqual(at.pratyantar.planet.name,before.pratyantar.planet.name);
});
