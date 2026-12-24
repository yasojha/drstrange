import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {calculate} from '../src/engine.js';
import {marakaHouses,d12Sign,dwadashamsha,marakaFactors,evaluateMaraka,groupMarakaWindows,rankMarakaWindows,buildMarakaTimeline,MARAKA_SUBJECTS} from '../src/maraka.js';
import {marakaChart,marakaTable} from '../src/maraka-view.js';
import {lineChart} from '../src/dashboard.js';

const context={Date};vm.createContext(context);vm.runInContext(fs.readFileSync(new URL('../src/vendor/astronomy.js',import.meta.url),'utf8'),context);
const chart=calculate({date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209},context.Astronomy);
const from=new Date('2026-12-25Z'),to=new Date('2036-12-25Z');
const timeline=buildMarakaTimeline(chart,from,to,context.Astronomy,{lat:28.6139,lon:77.209});

test('whole-sign derived Maraka houses and parental reference houses',()=>{
 assert.deepEqual(marakaHouses(1).maraka,[2,7]);
 assert.deepEqual(marakaHouses(9),{reference:9,maraka:[10,3],longevity:[11,4],strain:[2,4,8]});
 assert.deepEqual(marakaHouses(4),{reference:4,maraka:[5,10],longevity:[6,11],strain:[9,11,3]});
 const factors=marakaFactors({ascSign:0,planets:[{name:'Sun',house:2},{name:'Saturn',house:7}]},1);
 assert.deepEqual(factors.lords,['Venus']);
 assert.deepEqual(factors.planets,['Venus','Sun','Saturn']);
});

test('D12 maps boundaries and preserves the sign-relative house',()=>{
 assert.equal(d12Sign(0),0);assert.equal(d12Sign(2.499),0);assert.equal(d12Sign(2.5),1);
 assert.equal(d12Sign(29.999),11);assert.equal(d12Sign(30),1);assert.equal(d12Sign(359.999),10);
 const d12=dwadashamsha(chart);
 for(const p of d12.planets)assert.equal(p.house,(p.sign-d12.ascSign+12)%12+1);
});

test('strong activation requires direct timing plus natal/transit contact; parental D12 must corroborate',()=>{
 const [self,father]=MARAKA_SUBJECTS;
 const prepared={factors:{planets:['Mars'],lords:['Mars'],occupants:[],houses:{strain:[]}},targets:['Sun'],targetSigns:[0],natalAfflictions:['Saturn'],protections:[],d12:null};
 const transit={planets:[{name:'Saturn',sign:0}]};
 const period={maha:'Mars',bhukti:'Moon'};
 assert.equal(evaluateMaraka({planets:[]},self,period,transit,prepared).level,'strong');
 assert.equal(evaluateMaraka({planets:[]},self,{maha:'Moon',bhukti:'Sun'},transit,prepared).level,'none');
 assert.equal(evaluateMaraka({planets:[]},self,period,{planets:[]},prepared).level,'moderate');
 assert.notEqual(evaluateMaraka({planets:[]},father,period,transit,{...prepared,d12:{planets:[]}}).level,'strong');
 assert.equal(evaluateMaraka({planets:[]},father,period,transit,{...prepared,d12:{planets:['Mars']}}).level,'strong');
 assert.notEqual(evaluateMaraka({planets:[]},self,period,{planets:[...transit.planets,{name:'Jupiter',sign:0}]},{...prepared,protections:['Venus']}).level,'strong');
});

test('all three tracks cover the horizon and windows are contiguous same-level intervals',()=>{
 assert.equal(timeline.subjects.length,3);
 for(const subject of timeline.subjects){
  assert.equal(+subject.segments[0].start,+from);
  assert.equal(+subject.segments.at(-1).end,+to);
  assert.ok(subject.segments.length>=120);
  for(let i=0;i<subject.segments.length;i++){
   const segment=subject.segments[i];
   assert.ok(segment.end>segment.start);
   if(i)assert.equal(+subject.segments[i-1].end,+segment.start);
  }
  for(const window of subject.windows){
   const parts=subject.segments.filter(s=>s.start<window.end&&s.end>window.start);
   assert.ok(parts.every(s=>s.level===window.level));
   assert.equal(+parts[0].start,+window.start);assert.equal(+parts.at(-1).end,+window.end);
  }
  assert.ok(subject.topWindows.length<=5);
  assert.deepEqual(subject.topWindows,rankMarakaWindows(subject.windows));
  assert.doesNotMatch(marakaChart(timeline,subject),/NaN|undefined/);
 }
 assert.match(marakaTable(timeline),/Father/);
 assert.match(marakaTable(timeline),/Mother/);
});

test('window grouping preserves gaps and red/amber transitions; no artificial windows',()=>{
 const segment=(i,level,score)=>({start:new Date(i*1000),end:new Date((i+1)*1000),level,score,maha:'Mars',bhukti:'Moon',reasons:['test']});
 const segments=[segment(0,'strong',4),segment(1,'strong',5),segment(2,'moderate',2),segment(3,'none',0),segment(4,'moderate',3)];
 const windows=groupMarakaWindows(segments);
 assert.equal(windows.length,3);
 assert.equal(+windows[0].end,2000);
 assert.equal(windows[0].peak.score,5);
 assert.equal(+windows[2].start,4000);
 assert.deepEqual(groupMarakaWindows([segment(0,'none',0)]),[]);
 assert.equal(rankMarakaWindows(windows)[0].level,'strong');
});

test('the red overlay only appears for strong windows on the health chart',()=>{
 const series=[{year:2026,from:new Date('2026-01-01Z'),wellbeing:1,income:1},{year:2027,from:new Date('2027-01-01Z'),wellbeing:2,income:2}];
 const windows=[{start:new Date('2026-04-01Z'),end:new Date('2026-05-01Z'),level:'strong'},{start:new Date('2026-06-01Z'),end:new Date('2026-07-01Z'),level:'moderate'}];
 assert.equal((lineChart(series,'wellbeing','Health',windows).match(/data-maraka-overlay/g)||[]).length,1);
 assert.doesNotMatch(lineChart(series,'income','Income',windows),/data-maraka-overlay/);
});
