import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {setupEventCalibration} from '../src/event-calibration-view.js';
import {calibrateEvents} from '../src/event-calibration.js';
import '../src/vendor/astronomy.js';

test('calibration results expose all-minute coverage separately from paginated candidates, then clear on input change',async()=>{
 const dom=new JSDOM(await readFile(new URL('../src/index.html',import.meta.url),'utf8'));
 const d=dom.window.document,$=s=>d.querySelector(s);
 globalThis.document=d;
 const input={date:'1990-01-01',lat:28.6139,lon:77.209,offset:5.5};
 const evaluate=(birth,_astronomy,events)=>{
  const h=Number(birth.time.slice(0,2));
  const matches=events.map(event=>({...event,level:h<6?'Strong':null,window:null}));
  return {ascSign:Math.floor(h/2),matches,strong:h<6?1:0,moderate:0};
 };
 try{
  globalThis.Worker=class{
   postMessage({input,options}){
    this.onmessage({data:{type:'complete',report:calibrateEvents(input,globalThis.Astronomy,{...options,asOf:new Date('2026-01-01Z')},evaluate)}});
   }
   terminate(){}
  };
  const birth=$('#birth-form');
  for(const [key,value] of Object.entries(input))birth.elements[key].value=String(value);
  setupEventCalibration(birth,()=>{},()=>{});
  $('#calibration-event-types input[value="marriage"]').click();
  $('#calibration-month-marriage').value='2019-08';
  $('#event-calibration form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
  assert.equal($('#calibration-results').hidden,false);
  const coverage=$('.calibration-coverage');
  assert.ok(coverage);
  assert.deepEqual([...coverage.querySelectorAll('.calibration-coverage-stats strong')].map(node=>node.textContent),['100%','360/1440','360/1440','3']);
  assert.deepEqual([...coverage.querySelectorAll('tbody tr')].map(row=>[...row.cells].map(cell=>cell.textContent)),[['100%','360','25%'],['0%','1080','75%']]);
  assert.deepEqual([...coverage.querySelectorAll('meter')].map(m=>[m.value,m.max]),[[360,1440],[1080,1440]]);
  assert.equal(d.querySelectorAll('.calibration-candidate').length,8);
  $('.calibration-more').click();
  assert.equal(d.querySelectorAll('.calibration-candidate').length,12);
  assert.equal(d.querySelectorAll('.calibration-coverage').length,1);
  $('#calibration-month-marriage').dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  assert.equal($('#calibration-results').hidden,true);
  assert.equal($('.calibration-coverage'),null);
 }finally{
  dom.window.close();
  delete globalThis.document;
  delete globalThis.Worker;
 }
});
