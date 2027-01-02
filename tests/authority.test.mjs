import test from 'node:test';
import assert from 'node:assert/strict';
import {authorityNatalFactors,authorityReturnEvidence,authorityCandidate,selectAuthorityWindows} from '../src/authority.js';
import {translateText} from '../src/i18n.js';
import {calendarIcon} from '../src/calendar-icons.js';
import {buildLifeWindows} from '../src/windows.js';
import '../src/vendor/astronomy.js';

const planet=(name,sign,ascSign=0)=>({name,sign,house:(sign-ascSign+12)%12+1});
const chart=(planets,ascSign=0)=>({ascSign,planets});
const exchange=chart([planet('Saturn',0),planet('Mars',9),planet('Jupiter',4),planet('Sun',2)]);
const source=authorityNatalFactors(exchange);
const args={natalFactors:source,annual:['Saturn, ruler of house 10, in house 10'],monthly:['Sun in house 10'],
 age:45,start:new Date('2040-01-01'),end:new Date('2040-02-01'),solarYear:2040,solarMonth:0,era:'future'};
const candidate=(maha,bhukti,other={})=>authorityCandidate({...args,period:{maha,bhukti},...other});

test('classical exchanges and conjunctions use distinct traditional lords',()=>{
 assert.deepEqual(source.find(f=>f.id==='exchange-1').lords,['Saturn','Mars']);
 const ninth=chart([planet('Saturn',8),planet('Jupiter',9),planet('Mars',6),planet('Sun',3)]);
 assert.deepEqual(authorityNatalFactors(ninth).find(f=>f.id==='exchange-9').lords,['Saturn','Jupiter']);
 const conjunction=chart([planet('Saturn',4),planet('Sun',4),planet('Mars',7),planet('Jupiter',6)]);
 assert.deepEqual(authorityNatalFactors(conjunction).find(f=>f.id==='conjunction-5').lords,['Saturn']);
 // Gemini ascendant shares Jupiter as lord of houses 7 and 10; use
 // Pisces ascendant instead: Jupiter rules both houses 1 and 10.
 const same=chart([planet('Jupiter',11,11),planet('Moon',0,11),planet('Mars',1,11)],11);
 assert.ok(!authorityNatalFactors(same).some(f=>f.id==='exchange-1'));
 assert.deepEqual(authorityNatalFactors(chart([planet('Saturn',2),planet('Sun',4),planet('Jupiter',6),planet('Mars',7)])),[]);
});
test('authority strength requires actual natal period activation and return confirmation',()=>{
 assert.equal(candidate('Moon','Mercury'),null);
 assert.equal(candidate('Saturn','Moon',{natalFactors:[]}),null);
 assert.equal(candidate('Saturn','Moon',{annual:[]}),null);
 assert.equal(candidate('Saturn','Mars',{annual:[],monthly:[]}),null);
 assert.equal(candidate('Saturn','Mars',{age:17}),null);
 assert.equal(candidate('Saturn','Mars',{age:72}).strength,'Super Strong');
 assert.equal(candidate('Saturn','Mars').strength,'Super Strong');
 assert.equal(candidate('Saturn','Saturn').strength,'Strong');
 assert.equal(candidate('Saturn','Moon').strength,'Strong');
 assert.equal(candidate('Saturn','Mars',{annual:[]}).strength,'Mid');
 const unrelated=[{lords:['Saturn'],id:'one',evidence:'one'},{lords:['Mars'],id:'two',evidence:'two'}];
 assert.equal(candidate('Saturn','Mars',{natalFactors:unrelated}).strength,'Strong');
 assert.equal(candidate('Saturn','Mars',{natalFactors:unrelated,annual:[]}),null);
 assert.ok(candidate('Saturn','Mars').score>=4);
 assert.ok(candidate('Saturn','Mars').evidence.some(e=>e.startsWith('Vimshottari')));
 assert.ok(candidate('Saturn','Mars').sources.length>=4);
});
test('return corroboration is tenth-house specific; same planet not double counted',()=>{
 const c=chart([planet('Saturn',9),planet('Sun',9),planet('Moon',4),planet('Venus',10)]);
 assert.deepEqual(authorityReturnEvidence(c),['Saturn, ruler of house 10, in house 10','Sun in house 10']);
 assert.deepEqual(authorityReturnEvidence(chart([planet('Saturn',2),planet('Sun',10),planet('Jupiter',10)])),[]);
});
test('rank only supported candidates by year, preserve past and future independently',()=>{
 const mid=candidate('Saturn','Mars',{annual:[]}),strong=candidate('Saturn','Moon'),superStrong=candidate('Saturn','Mars');
 const past={...strong,era:'past',id:'past'};
 assert.deepEqual(selectAuthorityWindows([mid,strong,superStrong,past]),[superStrong,past]);
 assert.deepEqual(selectAuthorityWindows([]),[]);
 assert.match(calendarIcon('authority-gain'),/M3 7l5 4/);
 for(const phrase of ['Authority gain','Authority gain windows',superStrong.title,superStrong.detail,superStrong.check,superStrong.evidence[0]])
  assert.notEqual(translateText(phrase,'hi'),phrase);
});
test('real engine: authority appears for a sourced chart, with same identity-free calendar and unknown-time suppression',()=>{
 const input={date:'1954-07-17',time:'10:00',offset:5.5,lat:22.57,lon:88.36};
 const opts={asOf:new Date('2027-01-02T00:00:00Z')};
 const result=buildLifeWindows(input,globalThis.Astronomy,opts);
 const events=result.milestoneGroups['authority-gain'];
 assert.ok(events.length>0);
 assert.ok(events.some(e=>e.era==='past'));
 assert.ok(events.every(e=>e.age>=18&&e.score>=4&&result.events.includes(e)&&e.evidence.some(s=>s.startsWith('Natal:'))));
 const other=buildLifeWindows({...input,name:'Different identity',knownOffice:'arbitrary'},globalThis.Astronomy,opts);
 assert.deepEqual(other.milestoneGroups['authority-gain'],events);
 const unknown=buildLifeWindows(input,globalThis.Astronomy,{...opts,unknownBirthTime:true});
 assert.deepEqual(unknown.milestoneGroups['authority-gain'],[]);
 assert.equal(unknown.authorityRequiresTime,true);
 assert.deepEqual(unknown.events,result.events.filter(e=>e.type!=='authority-gain'&&!e.yogaTheme));
});
