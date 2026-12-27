import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {JSDOM} from 'jsdom';
import {calculate,SIGNS} from '../src/engine.js';
import {setupDivisionalView} from '../src/divisional-view.js';
import {divisionalChart} from '../src/divisional.js';
const ctx={Date};vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../src/vendor/astronomy.js',import.meta.url),'utf8'),ctx);
const A=ctx.Astronomy,input={date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209};
test('divisional viewer responds to selection, birth-time change and unknown state',()=>{
 const dom=new JSDOM(fs.readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
 const root=dom.window.document.querySelector('#divisional-charts');
 const view=setupDivisionalView(root);
 const select=root.querySelector('#varga-select');
 let natal=calculate(input,A);view.update(natal,input,A);
 assert.equal(select.value,'9');
 assert.equal(root.querySelector('#varga-lagna').textContent,SIGNS[divisionalChart(natal,9).ascSign]);
 assert.equal(root.querySelectorAll('#varga-placements tr').length,9);
 assert.equal(root.querySelectorAll('#varga-comparison tr').length,10);
 for(const id of [7,10,12]){
  select.value=String(id);select.dispatchEvent(new dom.window.Event('change'));
  assert.equal(root.querySelector('#varga-lagna').textContent,SIGNS[divisionalChart(natal,id).ascSign]);
  assert.equal(root.querySelectorAll('#varga-chart svg polygon').length,12);
 }
 natal=calculate({...input,time:'12:20'},A);view.update(natal,input,A);
 assert.equal(select.value,'12');
 assert.equal(root.querySelector('#varga-lagna').textContent,SIGNS[divisionalChart(natal,12).ascSign]);
 view.setUnknown(true);assert.equal(root.querySelector('#varga-unknown').hidden,false);
 view.setUnknown(false);assert.equal(root.querySelector('#varga-unknown').hidden,true);
 dom.window.close();
});
