import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {JSDOM} from 'jsdom';
import {calculate,SIGNS} from '../src/engine.js';
import {setupDivisionalView} from '../src/divisional-view.js';
import {divisionalChart,VARGAS} from '../src/divisional.js';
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
 assert.deepEqual([...select.options].map(o=>Number(o.value)),VARGAS.map(v=>v.id));
 const headings=[...root.querySelector('#varga-comparison').closest('table').querySelectorAll('thead th')].map(e=>e.textContent);
 assert.deepEqual(headings,['Placement','D1',...VARGAS.map(v=>'D'+v.id)]);
 const lagnaCells=[...root.querySelector('#varga-comparison tr').children].map(e=>e.textContent);
 assert.deepEqual(lagnaCells,['Lagna',SIGNS[natal.ascSign],...VARGAS.map(v=>SIGNS[divisionalChart(natal,v.id).ascSign])]);
 for(const id of [2,3,4,7,10,16,24,12]){
  select.value=String(id);select.dispatchEvent(new dom.window.Event('change'));
  assert.equal(root.querySelector('#varga-lagna').textContent,SIGNS[divisionalChart(natal,id).ascSign]);
  assert.equal(root.querySelectorAll('#varga-chart svg polygon').length,12);
  const mapping=root.querySelector('#varga-mapping');
  assert.equal(mapping.hidden,![2,3,4,16,24].includes(id));
  if(id===2){
   assert.match(mapping.textContent,/Only Cancer and Leo/);
   assert.ok(divisionalChart(natal,2).planets.every(p=>[3,4].includes(p.sign)));
  }
  assert.equal(root.querySelector('#varga-source').getAttribute('href'),'https://www.siva.sh/brihat-parashara-hora-shastra/'+VARGAS.find(v=>v.id===id).verse);
 }
 natal=calculate({...input,time:'12:20'},A);view.update(natal,input,A);
 assert.equal(select.value,'12');
 assert.equal(root.querySelector('#varga-lagna').textContent,SIGNS[divisionalChart(natal,12).ascSign]);
 view.setUnknown(true);assert.equal(root.querySelector('#varga-unknown').hidden,false);
 view.setUnknown(false);assert.equal(root.querySelector('#varga-unknown').hidden,true);
 dom.window.close();
});
