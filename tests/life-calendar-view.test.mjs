import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import '../src/vendor/astronomy.js';

test('infant overview receives real worker results and switches calendar horizons without changing Life Signals',async()=>{
 const dom=new JSDOM(await readFile(new URL('../src/index.html',import.meta.url),'utf8'),{url:'https://example.test/',pretendToBeVisual:true});
 const {document}=dom.window;
 dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 globalThis.document=document;globalThis.window=dom.window;
 globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
 globalThis.self=globalThis;
 globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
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
  assert.equal($('#calendar-signal-level').value,'marriage-mid');
  const marriage=$('[data-overview-event^="window-marriage-"]').closest('.life-window-pill');
  assert.match(marriage.textContent,/2048/);
  assert.match(marriage.textContent,/Mid/);
  assert.match(marriage.textContent,/Age 22/);
  assert.match(marriage.textContent,/Score /);
  assert.match(marriage.textContent,/More windows \(4\)/);
  assert.ok(marriage.querySelector('.marriage-gap-note'));
  const children=$('[data-overview-event^="window-children-"]').closest('.life-window-pill');
  assert.equal(children.querySelectorAll('button[data-overview-event]').length,result.windows.signalGroups.children.length);
  for(const pill of [marriage,children]){const buttons=[...pill.querySelectorAll('button[data-overview-event]')];assert.ok(buttons.every(b=>/Age \d+/.test(b.textContent)&&Number(b.textContent.match(/Score\s+(\d+)/)?.[1])>=4));}
  assert.ok($('#life-timeline [data-signal-type="marriage"][data-signal-level="Mid"]'));
  const marker=$('#life-timeline [data-signal-type="marriage"]:has(.calendar-gap-marker)');
  assert.ok(marker);
  assert.match(marker.getAttribute('aria-label'),/Long gap before the next identified window/);
  const key=marker.dataset.future;
  marker.click();
  assert.match($('#future-detail').textContent,/not a deadline/);
  assert.match($('#future-detail').textContent,/Mid/);
  $('#calendar-signal-level').value='high';
  $('#calendar-signal-level').dispatchEvent(new dom.window.Event('change'));
  assert.equal($('#life-timeline [data-signal-type="marriage"]'),null);
  $('#calendar-signal-level').value='marriage-mid';
  $('#calendar-signal-level').dispatchEvent(new dom.window.Event('change'));
  assert.ok($('#life-timeline [data-future="'+key+'"] .calendar-gap-marker'));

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
  // An overview link selects its actual candidate, reveals filtered strength,
  // and widens a short horizon instead of injecting a synthetic calendar row.
  $('#calendar-horizon').value='5';
  $('#calendar-horizon').dispatchEvent(new dom.window.Event('change'));
  $('#calendar-signal-level').value='high';
  $('#calendar-signal-level').dispatchEvent(new dom.window.Event('change'));
  const marriageLink=marriage.querySelector('button');
  marriageLink.click();
  const marriageId=marriageLink.dataset.overviewEvent;
  assert.ok(document.querySelector(`[data-future="${marriageId}"][aria-pressed="true"]`));
  assert.equal(marriageLink.getAttribute('aria-current'),'true');
  assert.notEqual($('#calendar-horizon').value,'5');
  assert.match($('#future-detail').textContent,/Mid/);
  const dropdownLink=marriage.querySelector('details button');
  marriage.querySelector('details').open=true;dropdownLink.click();
  assert.ok(document.querySelector(`[data-future="${dropdownLink.dataset.overviewEvent}"][aria-pressed="true"]`));
  const childLink=children.querySelector('button');childLink.click();
  assert.ok(document.querySelector(`[data-future="${childLink.dataset.overviewEvent}"][aria-pressed="true"]`));
  assert.ok(!marriageLink.hasAttribute('aria-current'));
  for(const headline of document.querySelectorAll('.headline button[data-overview-event]')){
   headline.click();
   assert.ok(document.querySelector(`[data-future="${headline.dataset.overviewEvent}"][aria-pressed="true"]`),headline.dataset.overviewEvent);
  }
  assert.equal(workerCount,1);
 }finally{
  dom.window.close();
  for(const key of ['document','window','self','matchMedia','Worker','onmessage','postMessage','requestAnimationFrame'])delete globalThis[key];
 }
});
