import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import '../src/vendor/astronomy.js';

test('infant overview receives real worker results and switches calendar horizons without changing Life Signals',async()=>{
 const dom=new JSDOM(await readFile(new URL('../src/index.html',import.meta.url),'utf8'),{url:'https://example.test/'});
 const {document}=dom.window;
 globalThis.document=document;globalThis.window=dom.window;
 globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
 globalThis.self=globalThis;
 const input={date:'2025-12-03',time:'14:40',offset:5.5,lat:28.0229,lon:73.3119,forecastStart:'2027-01-01'};
 let result,workerCount=0;
 try{
  await import('../src/history-worker.js');
  const workerHandler=globalThis.onmessage;
  globalThis.Worker=class{
   constructor(){workerCount++;}
   postMessage(data){
    globalThis.postMessage=message=>{
     if(message.type==='complete'||message.type==='error')result=message;
     this.onmessage({data:message});
    };
    workerHandler({data:{...data,asOf:'2027-01-01T00:00:00Z'}});
   }
   terminate(){}
  };
  const {startLifeHistory}=await import('../src/history-view.js');
  document.body.dataset.workspaceView='workspace-overview';
  startLifeHistory(input,false,{lat:input.lat,lon:input.lon});
  assert.equal(result.type,'complete',result.message);
  const $=s=>document.querySelector(s);
  assert.equal($('#calendar-horizon').value,'lifetime');
  assert.equal($('#life-content').hidden,false);
  assert.match($('#dashboard-pills').textContent,/Early learning/);
  assert.ok($('#headlines').querySelector('.headline'));
  const pills=$('#dashboard-pills').innerHTML;
  const years=()=>[...document.querySelectorAll('.calendar-year')].map(el=>Number(el.getAttribute('aria-label')));
  assert.ok(Math.max(...years())>2050);
  assert.equal($('[aria-label="2027"] .calendar-year-labels strong .calendar-year-age').textContent,'Age 1–2');
  $('#calendar-horizon').value='5';
  $('#calendar-horizon').dispatchEvent(new dom.window.Event('change'));
  assert.ok(years().length>0);
  assert.ok(Math.max(...years())<=2031);
  assert.equal($('#dashboard-pills').innerHTML,pills);
  assert.equal(workerCount,1);
  $('#calendar-horizon').value='lifetime';
  $('#calendar-horizon').dispatchEvent(new dom.window.Event('change'));
  assert.ok(Math.max(...years())>2050);
 }finally{
  dom.window.close();
  for(const key of ['document','window','self','matchMedia','Worker','onmessage','postMessage'])delete globalThis[key];
 }
});
