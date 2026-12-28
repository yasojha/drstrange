import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import {planetaryDignity,chartDignities,signDignities} from '../src/planetary-dignity.js';
import {renderDignity,setDignityUnknown} from '../src/dignity-view.js';
import {translateText} from '../src/i18n.js';
import {calculate} from '../src/engine.js';
import {divisionalChart} from '../src/divisional.js';
import '../src/vendor/astronomy.js';

// Explicit points and ownership from Phaladipika 1.6–7, not produced by app rules.
const fixtures=[
 ['Sun',10,190,[4],120,140],['Moon',33,213,[3],33,60],
 ['Mars',298,118,[0,7],0,12],['Mercury',165,345,[2,5],165,170],
 ['Jupiter',95,275,[8,11],240,250],['Venus',357,177,[1,6],180,185],
 ['Saturn',200,20,[9,10],300,320]
];
test('seven exact exaltation and debilitation points and all 84 sign classifications',()=>{
 for(const [name,peak,fall,own] of fixtures){
  const full=planetaryDignity(name,peak),zero=planetaryDignity(name,fall);
  assert.equal(full.uchchaBala,60,name);
  assert.equal(zero.uchchaBala,0,name);
  assert.equal(full.exaltationPoint,peak);
  assert.equal(full.debilitationPoint,fall);
  for(let sign=0;sign<12;sign++){
   const actual=signDignities(name,sign);
   assert.equal(actual.includes('Own sign'),own.includes(sign),name);
   assert.equal(actual.includes('Exaltation sign'),Math.floor(peak/30)===sign,name);
   assert.equal(actual.includes('Debilitation sign'),Math.floor(fall/30)===sign,name);
  }
 }
});
test('Uchcha Bala follows circular distance rather than sign flags, matches an independent vector-angle calculation',()=>{
 for(const [name,,fall] of fixtures){
  for(let longitude=-360;longitude<=720;longitude+=0.5){
   const value=planetaryDignity(name,longitude).uchchaBala;
   const rad=(longitude-fall)*Math.PI/180;
   const reference=Math.atan2(Math.abs(Math.sin(rad)),Math.cos(rad))*60/Math.PI;
   assert.ok(Math.abs(value-reference)<1e-10);
   assert.ok(value>=0&&value<=60);
  }
 }
 assert.equal(planetaryDignity('Sun',100).uchchaBala,30);
 // The sign itself is exalted even when the planet is not at peak.
 assert.equal(planetaryDignity('Sun',25).uchchaBala,55);
});
test('Moolatrikona portions use stated half-open ranges, separate from sign flags',()=>{
 for(const [name,,,,start,end] of fixtures){
  assert.equal(planetaryDignity(name,start).moolatrikona,true);
  assert.equal(planetaryDignity(name,end-0.00001).moolatrikona,true);
  assert.equal(planetaryDignity(name,end).moolatrikona,false);
  assert.equal(planetaryDignity(name,start-0.00001).moolatrikona,false);
 }
 assert.deepEqual(planetaryDignity('Mercury',167).signTags,['Exaltation sign','Own sign']);
 assert.equal(planetaryDignity('Mercury',167).moolatrikona,true);
});
test('nodes retain actual D9 and Vargottama but never get a fabricated dignity or strength',()=>{
 for(const name of ['Rahu','Ketu']){
  const p=planetaryDignity(name,1);
  assert.equal(p.vargottama,true);
  assert.equal(p.uchchaBala,null);
  assert.equal(p.moolatrikona,null);
  assert.equal(p.exaltationPoint,null);
  assert.deepEqual(p.signTags,[]);
  assert.deepEqual(p.navamshaTags,[]);
 }
 assert.throws(()=>planetaryDignity('Sun',Infinity));
});
test('D9 agrees with the shared divisional chart, and strength leaves original chart intact',()=>{
 const chart=calculate({date:'2001-04-10',time:'09:05',offset:5.5,lat:28.6139,lon:77.209},globalThis.Astronomy);
 const before=structuredClone(chart),d9=divisionalChart(chart,9),rows=chartDignities(chart);
 for(const [i,row] of rows.entries()){
  assert.equal(row.navamsha,d9.planets[i].sign);
  assert.equal(row.vargottama,row.sign===d9.planets[i].sign);
 }
 assert.deepEqual(chart,before);
});
test('view updates all nine placements, displays seven numerical strength meters and localizes labels',()=>{
 const dom=new JSDOM(fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
 const root=dom.window.document.querySelector('#planetary-strength');
 const chart=calculate({date:'2001-04-10',time:'09:05',offset:5.5,lat:28.6139,lon:77.209},globalThis.Astronomy);
 renderDignity(chart,root);
 assert.equal(root.querySelectorAll('tbody tr').length,9);
 assert.equal(root.querySelectorAll('meter').length,7);
 assert.deepEqual([...root.querySelectorAll('meter')].map(n=>n.value),chartDignities(chart).filter(r=>r.uchchaBala!==null).map(r=>r.uchchaBala));
 const later=calculate({date:'2001-04-10',time:'23:05',offset:5.5,lat:28.6139,lon:77.209},globalThis.Astronomy);
 const original=root.querySelectorAll('meter')[1].value;renderDignity(later,root);
 assert.notEqual(root.querySelectorAll('meter')[1].value,original);
 setDignityUnknown(true,root);assert.equal(root.querySelector('#dignity-unknown').hidden,false);
 setDignityUnknown(false,root);assert.equal(root.querySelector('#dignity-unknown').hidden,true);
 for(const text of ['Planetary dignity & strength','D1 dignity','D9 dignity','Moolatrikona portion','Exaltation sign','Debilitation sign','Own sign','Other sign','Not assigned','Vargottama','Uchcha Bala (Virupas)','Exact exaltation point']){
  assert.notEqual(translateText(text,'hi'),text);
 }
 dom.window.close();
});
