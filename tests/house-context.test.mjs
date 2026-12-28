import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import {houseContexts,fullSignAspect,parentContext} from '../src/house-context.js';
import {setupHouseContext} from '../src/house-context-view.js';
import {translateText} from '../src/i18n.js';
import {calculate,SIGNS} from '../src/engine.js';
import '../src/vendor/astronomy.js';

const names=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
const byName={Sun:[7],Moon:[7],Mars:[4,7,8],Mercury:[7],Jupiter:[5,7,9],Venus:[7],Saturn:[3,7,10],Rahu:[],Ketu:[]};
const owners=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const angle=[4,37,75,104,142,189,213,245,65]; // synthetic positions, no person
function fixture(ascSign){
 return {ascSign,ascendant:ascSign*30+1,planets:names.map((name,i)=>{
  const longitude=angle[i],sign=Math.floor(longitude/30);
  return {name,longitude,sign,house:(sign-ascSign+12)%12+1};
 })};
}
test('full Graha Drishti follows all directed classical aspect distances, nodes excluded',()=>{
 for(const name of names)for(let sign=0;sign<12;sign++)for(let target=0;target<12;target++){
  // Independent oracle: step forward from source by each listed offset.
  const expected=byName[name].find(n=>(sign+n-1)%12===target)??null;
  assert.equal(fullSignAspect({name,sign},target),expected,`${name} ${sign}->${target}`);
 }
 // Jupiter in Aries reaches Leo, but a Sun in Leo does not reach Aries.
 assert.equal(fullSignAspect({name:'Jupiter',sign:0},4),5);
 assert.equal(fullSignAspect({name:'Sun',sign:4},0),null);
});
test('all 144 house/sign/lord mappings and occupants across rising signs',()=>{
 for(let lagna=0;lagna<12;lagna++){
  const chart=fixture(lagna),before=structuredClone(chart),rows=houseContexts(chart);
  assert.equal(rows.length,12);
  for(const [i,row] of rows.entries()){
   const sign=(lagna+i)%12,lord=owners[sign],p=chart.planets.find(p=>p.name===lord);
   assert.equal(row.house,i+1);
   assert.equal(row.sign,sign);
   assert.deepEqual(row.ruler,{name:p.name,sign:p.sign,house:p.house});
   assert.deepEqual(row.occupants.map(p=>p.name),chart.planets.filter(p=>p.house===i+1).map(p=>p.name));
   assert.deepEqual(row.aspects.map(p=>p.name),chart.planets.filter(p=>byName[p.name].some(n=>(p.sign+n-1)%12===sign)).map(p=>p.name));
   assert.deepEqual(row.rulerAspects.map(p=>p.name),chart.planets.filter(q=>byName[q.name].some(n=>(q.sign+n-1)%12===p.sign)).map(p=>p.name));
   assert.deepEqual(row.rulerCompanions.map(p=>p.name),chart.planets.filter(q=>q.sign===p.sign&&q.name!==p.name).map(q=>q.name));
  }
  assert.deepEqual(chart,before);
 }
});
test('empty house retains its lord, and same-sign nodes are occupants not aspect sources',()=>{
 const chart=fixture(0),rows=houseContexts(chart);
 const empty=rows.find(r=>!r.occupants.length);
 assert.ok(empty.ruler.name);
 assert.ok(rows.some(r=>r.occupants.some(p=>p.name==='Rahu')));
 assert.ok(rows.every(r=>r.aspects.every(a=>!['Rahu','Ketu'].includes(a.name))));
 // Whole-sign companions are not treated as incoming aspects.
 assert.ok(rows.every(r=>r.aspects.every(a=>!r.occupants.some(p=>p.name===a.name))));
});
test('parent reference uses 4th/Moon and 9th/Sun, D12 from own Lagna',()=>{
 for(let lagna=0;lagna<12;lagna++){
  const chart=fixture(lagna);
  for(const [house,subject,karaka] of [[4,'Mother','Moon'],[9,'Father','Sun']]){
   const row=parentContext(chart,house),lord=owners[(lagna+house-1)%12];
   assert.equal(row.subject,subject);
   assert.equal(row.karaka.name,karaka);
   const d12=n=>{const x=chart.planets.find(p=>p.name===n).longitude,s=Math.floor(x/30);const sign=(s+Math.floor((x-s*30)/2.5))%12;return {name:n,sign,house:(sign-lagna+12)%12+1};};
   assert.deepEqual(row.d12Karaka,d12(karaka));
   assert.deepEqual(row.d12Ruler,d12(lord));
  }
  assert.equal(parentContext(chart,7),null);
 }
});
test('view selects parent quick links, recalculates, retains choices, and exposes all 12 rows',()=>{
 const dom=new JSDOM(fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
 const root=dom.window.document.querySelector('#house-lords'),view=setupHouseContext(root);
 const chart=fixture(11);view.update(chart);
 assert.equal(root.querySelectorAll('#house-context-rows tr').length,12);
 assert.equal(root.querySelector('#parent-context').hidden,true);
 root.querySelector('[data-context-house="9"]').click();
 assert.equal(root.querySelector('#house-context-select').value,'9');
 assert.equal(root.querySelector('#house-context-ruler').textContent,'Mars · Gemini · House 4');
 assert.equal(root.querySelector('#parent-context-title').textContent,'Father reference points');
 assert.equal(root.querySelector('#parent-context').hidden,false);
 view.update(fixture(0));
 assert.equal(root.querySelector('#house-context-select').value,'9');
 assert.ok(root.querySelector('#house-context-ruler').textContent.startsWith('Jupiter'));
 view.setHouse(4);assert.equal(root.querySelector('#parent-context-title').textContent,'Mother reference points');
 view.setHouse(7);assert.equal(root.querySelector('#parent-context').hidden,true);
 view.setUnknown(true);assert.equal(root.querySelector('#house-context-unknown').hidden,false);
 view.setUnknown(false);assert.equal(root.querySelector('#house-context-unknown').hidden,true);
 dom.window.close();
});
test('actual calculated chart matches whole-sign assignments; Hindi labels are available',()=>{
 const chart=calculate({date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209},globalThis.Astronomy);
 const rows=houseContexts(chart);
 for(const row of rows){
  assert.equal(SIGNS[row.sign],SIGNS[(chart.ascSign+row.house-1)%12]);
  assert.deepEqual(row.occupants.map(p=>p.name),chart.planets.filter(p=>p.house===row.house).map(p=>p.name));
 }
 for(const label of ['House lords & Graha Drishti','House sign','Ruler','Father reference points','Mother reference points','Full aspects to house','D1 parent significator','Parent significator in D12','D1 house ruler in D12','All 12 house lords and aspects','Father · House 9','Mother · House 4']){
  assert.notEqual(translateText(label,'hi'),label);
 }
});
