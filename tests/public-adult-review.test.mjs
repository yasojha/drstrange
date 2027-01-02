import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {adultReviewRange,withinReviewRange} from '../src/life-horizons.js';
import {buildAdultDashboard} from '../src/dashboard.js';
import {translateText} from '../src/i18n.js';
import '../src/vendor/astronomy.js';

const asOf=new Date('2027-01-02T00:00:00Z');
test('adult review uses an inclusive 20–60 age band, capped at elapsed dates',()=>{
 const old=adultReviewRange(new Date('1950-06-15T12:30:00Z'),asOf);
 assert.equal(old.from.toISOString(),'1970-06-15T00:00:00.000Z');
 assert.equal(old.to.toISOString(),'2011-06-15T00:00:00.000Z');
 const young=adultReviewRange(new Date('2000-09-05T12:30:00Z'),asOf);
 assert.equal(young.from.toISOString(),'2020-09-05T00:00:00.000Z');
 assert.equal(+young.to,+asOf);
 assert.equal(adultReviewRange(new Date('2010-01-01T00:00:00Z'),asOf),null);
 assert.equal(withinReviewRange({start:old.from,end:old.to},old),true);
 assert.equal(withinReviewRange({start:new Date(+old.from-1),end:old.to},old),false);
 assert.equal(withinReviewRange({start:old.from,end:new Date(+old.to+1)},old),false);
 assert.notEqual(translateText('Adult-life review (ages 20–60)','hi'),'Adult-life review (ages 20–60)');
});

test('senior public chart opens retrospective overview; standard mode restores original future and lifetime views',async()=>{
 const dom=new JSDOM(await readFile(new URL('../src/index.html',import.meta.url),'utf8'),{url:'https://offplane.test/',pretendToBeVisual:true});
 const {document}=dom.window;
 dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 globalThis.document=document;globalThis.window=dom.window;
 globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
 globalThis.self=globalThis;
 globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
 const input={date:'1954-07-17',time:'10:00',offset:5.5,lat:22.57,lon:88.36,forecastStart:'2027-01-02'};
 let result,workerCount=0,workerInput;
 try{
  await import('../src/history-worker.js');
  const handler=globalThis.onmessage;
  globalThis.Worker=class{
   constructor(){workerCount++;}
   postMessage(data){
    workerInput=data;
    globalThis.postMessage=message=>{
     if(message.type==='complete'||message.type==='error')result=message;
     this.onmessage({data:message});
    };
    handler({data:{...data,asOf:asOf.toISOString()}});
   }
   terminate(){}
  };
  const {startLifeHistory}=await import('../src/history-view.js');
  document.body.dataset.workspaceView='workspace-overview';
  startLifeHistory(input,false,{lat:input.lat,lon:input.lon},0,true);
  assert.equal(result.type,'complete',result.message);
  const $=s=>document.querySelector(s),review=result.report.adultReview;
  assert.deepEqual(Object.keys(workerInput.input).sort(),['date','lat','lon','offset','time']);
  assert.equal($('#public-review-mode').value,'adult');
  assert.equal($('#public-review-panel').hidden,false);
  assert.equal($('#calendar-horizon').hidden,true);
  assert.ok(review.events.length>0);
  assert.ok(review.events.every(e=>withinReviewRange(e,review)&&e.age>=20&&e.age<=60));
  assert.ok(review.annualSeries.every(p=>p.age>=20&&p.age<=60&&p.to<=review.to));
  const years=()=>[...document.querySelectorAll('.calendar-year')].map(el=>Number(el.getAttribute('aria-label')));
  assert.ok(years().length>0);
  assert.ok(Math.min(...years())>=1974&&Math.max(...years())<=2015);
  const headers=[...document.querySelectorAll('#headlines button[data-overview-event]')];
  assert.ok(headers.length>0);
  assert.ok(headers.every(b=>review.events.some(e=>e.id===b.dataset.overviewEvent)));
  const dashboard=buildAdultDashboard(review,result.windows);
  const actual=[...document.querySelectorAll('#dashboard-pills button[data-overview-event]')];
  const expected=[...dashboard.marriageWindows,...dashboard.children,...dashboard.jobWindows,...dashboard.incomeWindows,...dashboard.businessWindows,...dashboard.authorityWindows];
  assert.ok(actual.length>0);
  assert.deepEqual(actual.map(b=>b.dataset.overviewEvent),expected.map(e=>e.id));
  assert.ok(expected.every(e=>e.era==='past'&&withinReviewRange(e,review)));
  assert.ok(dashboard.authorityWindows.length>0);
  const authority=actual.find(b=>b.dataset.overviewEvent.startsWith('milestone-authority-gain-'));
  assert.ok(authority);authority.click();
  assert.ok($(`[data-future="${authority.dataset.overviewEvent}"][aria-pressed="true"]`));
  assert.match($('#future-detail').textContent,/Vimshottari at window midpoint/);
  assert.match($('#future-detail').textContent,/Traditional sources/);
  assert.ok($('#future-detail a[href*="phaladeepika"]'));
  assert.ok($('#future-detail').textContent.includes('not a prediction of election'));
  assert.notEqual(translateText('Authority gain windows','hi'),'Authority gain windows');
  headers[0].click();
  assert.ok($(`[data-event="${headers[0].dataset.overviewEvent}"][aria-pressed="true"]`));
  const yoga=Array.from(document.querySelectorAll('#yoga-timing-pills button[data-overview-event]')).find(b=>b.dataset.overviewEvent.startsWith('milestone-fortune-reversal-'));
  assert.ok(yoga);$('#yoga-timing-summary').open=true;yoga.click();
  assert.ok($(`[data-future="${yoga.dataset.overviewEvent}"][aria-pressed="true"]`));
  assert.match($('#future-detail').textContent,/experimental reflection window/);
  assert.ok($('#future-detail a[href*="phaladeepika"]'));
  assert.ok(result.windows.yogaGroups['fortune-reversal'].every(e=>e.age>=18&&e.score>=4&&result.windows.events.includes(e)));
  const select=$('#public-review-mode');
  select.value='standard';select.dispatchEvent(new dom.window.Event('change'));
  assert.equal($('#calendar-horizon').hidden,false);
  assert.equal($('#calendar-horizon').value,'5');
  assert.match($('#dashboard-pills').textContent,/Next marriage window/);
  assert.ok(Math.max(...years())>=2027);
  $('#calendar-horizon').value='lifetime';$('#calendar-horizon').dispatchEvent(new dom.window.Event('change'));
  assert.ok(Math.max(...years())>2032);
  select.value='adult';select.dispatchEvent(new dom.window.Event('change'));
  assert.equal($('#calendar-horizon').hidden,true);
  assert.ok(Math.max(...years())<=2015);
  assert.equal(workerCount,1);
 }finally{
  dom.window.close();
  for(const key of ['document','window','self','matchMedia','Worker','onmessage','postMessage','requestAnimationFrame'])delete globalThis[key];
 }
});
