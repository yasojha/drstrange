import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import {directionalStrength,naturalStrength,parityStrength,additionalStrengths,kendradiStrength,kendradiStrengths} from '../src/planetary-strength.js';
import {renderAdditionalStrengths,renderDignity} from '../src/dignity-view.js';
import {translateText} from '../src/i18n.js';
import {calculate,chartAt} from '../src/engine.js';
import {siderealMidheaven} from '../src/bhava.js';
import '../src/vendor/astronomy.js';

// Unequal quadrants: Asc 350, IC 60, Desc 170, MC 240.
// Independent classical reference directions and fixed Naisargika ranks.
const examples=[
 ['Sun',10,240,60,7],['Moon',4,60,240,6],['Mars',10,240,60,2],
 ['Mercury',1,350,170,3],['Jupiter',1,350,170,4],
 ['Venus',4,60,240,5],['Saturn',7,170,350,1]
];
test('BPHS 27.7–8: each planet has the correct exact angle for 0 and 60 Virupas',()=>{
 for(const [name,house,peak,zero] of examples){
  const strongest=directionalStrength(name,peak,350,240),weakest=directionalStrength(name,zero,350,240);
  assert.deepEqual(strongest,{house,peak,zero,digBala:60});
  assert.equal(weakest.digBala,0);
  assert.equal(directionalStrength(name,(peak+90)%360,350,240).digBala,30);
  assert.equal(directionalStrength(name,(peak+270)%360,350,240).digBala,30);
 }
});
test('directional strength agrees with independent vector-angle oracle over the circle',()=>{
 for(const [name,,,zero] of examples){
  for(let longitude=-360;longitude<=720;longitude+=0.5){
   const actual=directionalStrength(name,longitude,350,240).digBala;
   const rad=(longitude-zero)*Math.PI/180;
   const expected=Math.atan2(Math.abs(Math.sin(rad)),Math.cos(rad))*60/Math.PI;
   assert.ok(Math.abs(actual-expected)<1e-10);
   assert.ok(actual>=0&&actual<=60);
   assert.ok(Math.abs(actual-directionalStrength(name,longitude+47,397,287).digBala)<1e-10);
  }
 }
});
test('BPHS 27.14: natural strengths are fixed ranks in sevenths of 60, no values for nodes',()=>{
 for(const [name,,,,rank] of examples)assert.equal(naturalStrength(name),rank*60/7);
 const total=examples.reduce((sum,[name])=>sum+naturalStrength(name),0);
 assert.ok(Math.abs(total-240)<1e-10);
 for(const name of ['Rahu','Ketu','Unknown']){
  assert.equal(naturalStrength(name),null);
  assert.equal(directionalStrength(name,1,350,240),null);
  assert.equal(parityStrength(name,1),null);
 }
 assert.throws(()=>directionalStrength('Sun',NaN,350,240));
});
test('BPHS 27.5: independent parity oracle across every Rasi/Navamsha interval',()=>{
 const eligibleEven=['Moon','Venus'];
 const oddSigns=[0,2,4,6,8,10];
 for(const [planet] of examples){
  function check(angle,part){
   const d1=Math.floor(part/9),d9=part%12;
   const eligible=sign=>oddSigns.includes(sign)!==eligibleEven.includes(planet);
   const a=eligible(d1)?15:0,b=eligible(d9)?15:0;
   assert.deepEqual(parityStrength(planet,angle),{rasiSign:d1,navamshaSign:d9,
    preferredParity:eligibleEven.includes(planet)?'Even sign':'Odd sign',
    rasiBala:a,navamshaBala:b,ojayugmaBala:a+b});
  }
  for(let i=0;i<108;i++){
   check((i+.5)*(360/108),i);
   check(i*(360/108),i);
   check((i+1)*(360/108)-1e-9,i);
  }
  assert.deepEqual(parityStrength(planet,0),parityStrength(planet,360));
  assert.deepEqual(parityStrength(planet,-1),parityStrength(planet,359));
 }
 assert.throws(()=>parityStrength('Moon',NaN));
});
test('parity strengths agree with nine independent Swiss longitude samples',()=>{
 const swiss=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-reference.json',import.meta.url)));
 let checked=0;
 for(const sample of swiss.samples){
  const c=chartAt(new Date(sample.instant),swiss.configuration.coordinates.latitude,swiss.configuration.coordinates.longitude,globalThis.Astronomy);
  for(const [name] of examples){
   const lon=sample.planets[name],d1=Math.floor(lon/30),d9=Math.floor(lon*108/360)%12;
   const expectedSign=name==='Moon'||name==='Venus'?1:0;
   const expected=[d1,d9].map(s=>s%2===expectedSign?15:0);
   const r=parityStrength(name,c.planets.find(p=>p.name===name).longitude);
   assert.deepEqual([r.rasiBala,r.navamshaBala],expected);
   assert.equal(r.ojayugmaBala,expected[0]+expected[1]);
   checked++;
  }
 }
 assert.equal(checked,63);
});
test('actual Dig Bala agrees with independent Swiss Ephemeris angles and planet positions',()=>{
 const sky=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-reference.json',import.meta.url)));
 const houses=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-bhava-reference.json',import.meta.url)));
 let compared=0;
 for(const sample of sky.samples){
  const angles=houses.samples.find(r=>r.instant===sample.instant&&r.lat===sky.configuration.coordinates.latitude&&r.lon===sky.configuration.coordinates.longitude);
  assert.ok(angles);
  const date=new Date(sample.instant),chart=chartAt(date,angles.lat,angles.lon,globalThis.Astronomy);
  const actual=additionalStrengths(chart,siderealMidheaven(date,angles.lon,globalThis.Astronomy));
  for(const row of actual){
   // Derive weak points independently from Swiss house angles; use trig rather than wrap.
   const weak=({Sun:angles.midheaven+180,Mars:angles.midheaven+180,
    Moon:angles.midheaven,Venus:angles.midheaven,Mercury:angles.ascendant+180,
    Jupiter:angles.ascendant+180,Saturn:angles.ascendant})[row.name];
   const rad=(sample.planets[row.name]-weak)*Math.PI/180;
   const reference=Math.atan2(Math.abs(Math.sin(rad)),Math.cos(rad))*60/Math.PI;
   // 2100 Moon has the documented larger numerical ephemeris residual.
   const tolerance=date.getUTCFullYear()===2100?.007:.0015;
   assert.ok(Math.abs(row.digBala-reference)<tolerance,`${sample.instant} ${row.name}: ${row.digBala} vs ${reference}`);
   compared++;
  }
 }
 assert.equal(compared,63);
});
test('directional strength changes with birth angles; natural value and natal data do not',()=>{
 const input={date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209},A=globalThis.Astronomy;
 const chart=calculate(input,A),original=structuredClone(chart),later=calculate({...input,time:'00:00'},A);
 const now=additionalStrengths(chart,siderealMidheaven(new Date(chart.date),input.lon,A)),after=additionalStrengths(later,siderealMidheaven(new Date(later.date),input.lon,A));
 assert.equal(now.length,7);
 assert.deepEqual(chart,original);
 assert.deepEqual(now.map(r=>r.naisargikaBala),after.map(r=>r.naisargikaBala));
 assert.ok(Math.abs(now[0].digBala-after[0].digBala)>30);
});
test('separate strength tables render, refresh and localize without fabricating node values',()=>{
 const dom=new JSDOM(fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
 const root=dom.window.document.querySelector('#planetary-strength');
 const input={date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209},A=globalThis.Astronomy;
 let chart=calculate(input,A);
 renderDignity(chart,root);renderAdditionalStrengths(chart,siderealMidheaven(new Date(chart.date),input.lon,A),root);
 assert.equal(root.querySelectorAll('#dignity-rows tr').length,9);
 const table=root.querySelector('#additional-strength-rows');
 assert.equal(table.querySelectorAll('tr').length,7);
 assert.equal(table.querySelectorAll('meter').length,14);
 const parity=root.querySelector('#parity-strength-rows');
 assert.equal(parity.querySelectorAll('tr').length,7);
 for(const row of parity.querySelectorAll('tr')){
  const name=row.querySelector('th').textContent,expected=parityStrength(name,chart.planets.find(p=>p.name===name).longitude);
  assert.equal(row.querySelector('meter').max,30);
  assert.equal(row.querySelector('meter').value,expected.ojayugmaBala);
  assert.ok(row.textContent.includes(expected.preferredParity));
 }
 assert.ok(!parity.textContent.includes('Rahu')&&!parity.textContent.includes('Ketu'));
 assert.ok(!table.textContent.includes('Rahu')&&!table.textContent.includes('Ketu'));
 const before=table.querySelector('meter').value;
 chart=calculate({...input,time:'00:00'},A);
 renderAdditionalStrengths(chart,siderealMidheaven(new Date(chart.date),input.lon,A),root);
 assert.notEqual(table.querySelector('meter').value,before);
 for(const row of parity.querySelectorAll('tr')){
  const expected=parityStrength(row.querySelector('th').textContent,chart.planets.find(p=>p.name===row.querySelector('th').textContent).longitude);
  assert.equal(row.querySelector('meter').value,expected.ojayugmaBala);
 }
 for(const text of ['Directional and natural strength','Dig Bala (Virupas)','Naisargika Bala (Virupas)','Exact maximum at','MC (Midheaven)','IC (Nadir)','Ascendant (Lagna)','Descendant','Ojayugma Bala','Preferred parity','Odd sign','Even sign','Ojayugma Bala (Virupas)'])assert.notEqual(translateText(text,'hi'),text);
 dom.window.close();
});

test('BPHS 27.5 and 7.33–34: every house maps to its traditional class and weight',()=>{
 for(const house of [1,4,7,10])assert.deepEqual(kendradiStrength(house),{house,houseClass:'Kendra (angular)',kendradiBala:60});
 for(const house of [2,5,8,11])assert.deepEqual(kendradiStrength(house),{house,houseClass:'Panaphara (succedent)',kendradiBala:30});
 for(const house of [3,6,9,12])assert.deepEqual(kendradiStrength(house),{house,houseClass:'Apoklima (cadent)',kendradiBala:15});
 for(const house of [0,13,1.5,NaN,Infinity,'1'])assert.throws(()=>kendradiStrength(house),/Invalid Kendradi house/);
});
test('Kendradi Chalit strength matches 182 Swiss-reference house placements, no mutation or nodes',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-bhava-reference.json',import.meta.url)));
 const weights=[null,60,30,15,60,30,15,60,30,15,60,30,15];
 let count=0,different=0;
 for(const sample of data.samples){
  const date=new Date(sample.instant),chart=chartAt(date,sample.lat,sample.lon,globalThis.Astronomy),original=structuredClone(chart);
  const rows=kendradiStrengths(chart,siderealMidheaven(date,sample.lon,globalThis.Astronomy));
  assert.equal(rows.length,7);
  assert.deepEqual(rows.map(r=>r.name).sort(),examples.map(r=>r[0]).sort());
  for(const row of rows){
   for(const method of ['sripati','equal']){
    const house=sample.methods[method].houses[row.name];
    assert.equal(row[method].house,house);
    assert.equal(row[method].kendradiBala,weights[house]);
    if(row[method].kendradiBala!==row.wholeSign.kendradiBala)different++;
    count++;
   }
  }
  assert.deepEqual(chart,original);
 }
 assert.equal(count,182);assert.ok(different>0);
});
test('D1 Kendradi agrees with 63 independent Swiss ascendant/longitude samples',()=>{
 const sky=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-reference.json',import.meta.url)));
 const angles=JSON.parse(fs.readFileSync(new URL('./fixtures/swiss-bhava-reference.json',import.meta.url)));
 const weights=[60,30,15,60,30,15,60,30,15,60,30,15];
 let count=0;
 for(const sample of sky.samples){
  const ref=angles.samples.find(r=>r.instant===sample.instant&&r.lat===sky.configuration.coordinates.latitude&&r.lon===sky.configuration.coordinates.longitude);
  assert.ok(ref);
  const date=new Date(sample.instant),chart=chartAt(date,ref.lat,ref.lon,globalThis.Astronomy);
  for(const row of kendradiStrengths(chart,siderealMidheaven(date,ref.lon,globalThis.Astronomy))){
   const zeroBased=(Math.floor(sample.planets[row.name]/30)-Math.floor(ref.ascendant/30)+12)%12;
   assert.equal(row.wholeSign.house,zeroBased+1);
   assert.equal(row.wholeSign.kendradiBala,weights[zeroBased]);
   count++;
  }
 }
 assert.equal(count,63);
});
test('Kendradi table refreshes every house convention and localizes its class labels',()=>{
 const dom=new JSDOM(fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
 const root=dom.window.document.querySelector('#planetary-strength');
 const input={date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209},A=globalThis.Astronomy;
 let earlier;
 for(const time of ['12:00','00:00']){
  const chart=calculate({...input,time},A),mc=siderealMidheaven(new Date(chart.date),input.lon,A);
  renderAdditionalStrengths(chart,mc,root);
  const rendered=[...root.querySelectorAll('#kendradi-strength-rows tr')];
  assert.equal(rendered.length,7);
  const expected=kendradiStrengths(chart,mc);
  assert.deepEqual(rendered.map(row=>row.querySelector('th').textContent),expected.map(row=>row.name));
  const values=rendered.map((row,i)=>{
   const cells=[...row.querySelectorAll('td')];
   assert.equal(cells.length,3);
   return cells.map((cell,j)=>{
    const entry=expected[i][['wholeSign','sripati','equal'][j]];
    assert.match(cell.textContent,new RegExp(entry.houseClass.replace(/[()]/g,'.')));
    assert.equal(cell.querySelector('span.mono').textContent,String(entry.house));
    assert.equal(cell.querySelector('meter').max,60);
    assert.equal(cell.querySelector('meter').value,entry.kendradiBala);
    return entry.kendradiBala;
   });
  });
  if(earlier)assert.notDeepEqual(values,earlier);
  earlier=values;
 }
 for(const label of ['Kendradi Bala · house-position strength','Kendradi Bala','House-position strength comparison','D1 · whole sign','Sripati Chalit','Equal-centred Chalit','Kendra (angular)','Panaphara (succedent)','Apoklima (cadent)'])assert.notEqual(translateText(label,'hi'),label);
 dom.window.close();
});
