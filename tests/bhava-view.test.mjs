import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import '../src/vendor/astronomy.js';
import {calculate} from '../src/engine.js';
import {bhavaChart,siderealMidheaven} from '../src/bhava.js';
import {setupBhavaView} from '../src/bhava-view.js';

test('Bhav Chalit view uses the selected house method, retains signs and refreshes with birth time',()=>{
 const dom=new JSDOM(fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
 const root=dom.window.document.querySelector('#bhav-chalit'),view=setupBhavaView(root);
 const A=globalThis.Astronomy,input={date:'1990-01-01',time:'11:30',offset:5.5,lat:28.6139,lon:77.209};
 const chart=calculate(input,A);view.update(chart,input,A);
 const select=root.querySelector('#bhava-method');
 for(const method of ['sripati','equal']){
  select.value=method;select.dispatchEvent(new dom.window.Event('change'));
  const expected=bhavaChart(chart,siderealMidheaven(new Date(chart.date),input.lon,A),method);
  assert.equal(Number(root.querySelector('#bhava-count').textContent),expected.planets.filter(p=>p.moved).length);
  assert.equal(root.querySelectorAll('#bhava-positions tr').length,9);
  assert.equal(root.querySelectorAll('#bhava-houses tr').length,12);
  assert.deepEqual([...root.querySelectorAll('#bhava-chart .sign-label')].map(n=>Number(n.textContent)),Array.from({length:12},(_,i)=>i+1));
  assert.deepEqual([...root.querySelectorAll('#bhava-positions tr')].map(n=>Number(n.children[3].textContent)),expected.planets.map(p=>p.house));
 }
 const later=calculate({...input,time:'18:00'},A);view.update(later,input,A);
 assert.equal(select.value,'equal');
 assert.equal(Number(root.querySelector('#bhava-count').textContent),bhavaChart(later,siderealMidheaven(new Date(later.date),input.lon,A),'equal').planets.filter(p=>p.moved).length);
 view.setUnknown(true);assert.equal(root.querySelector('#bhava-unknown').hidden,false);
 view.setUnknown(false);assert.equal(root.querySelector('#bhava-unknown').hidden,true);
 dom.window.close();
});
