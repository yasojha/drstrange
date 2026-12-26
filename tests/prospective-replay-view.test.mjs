import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import '../src/vendor/astronomy.js';
import {createProspectiveArchive,makeProspectiveSnapshot,prospectiveLimits} from '../src/prospective-replay.js';

const chart={date:'1990-01-01',time:'12:00',lat:28.6139,lon:77.209,offset:5.5};
const A=globalThis.Astronomy;

test('forecast review DOM: optional external checksum, future lock, imported review, reveal and reset',async()=>{
 const html=await readFile(new URL('../src/index.html',import.meta.url),'utf8');
 const dom=new JSDOM(html,{url:'https://example.test'});
 const d=dom.window.document;
 globalThis.document=d;globalThis.Option=dom.window.Option;
 dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 const $=s=>d.querySelector(s);
 const waitFor=async predicate=>{
  for(let i=0;i<100;i++){
   if(predicate())return;
   await new Promise(r=>setTimeout(r,10));
  }
  assert.fail('Expected DOM state not reached.');
 };
 // Pure local DOM test: inject synthetic File-like values, not an upload
 // or a browser interaction. No network, filesystem input, or user data.
 const choose=archive=>{
  const text=JSON.stringify(archive);
  Object.defineProperty($('#replay-import'),'files',{configurable:true,value:[{size:text.length,async text(){return text;}}]});
  $('#replay-import').dispatchEvent(new dom.window.Event('change'));
 };
 try{
  const {renderBlindReplay}=await import('../src/blind-replay-view.js');
  renderBlindReplay(chart);
  const asOf=new Date(),range=prospectiveLimits(chart,'promotion',asOf);
  const later=await createProspectiveArchive(makeProspectiveSnapshot(chart,A,{type:'promotion',from:range.first,to:range.first,asOf}),asOf);
  const pastAsOf=new Date('2025-01-01T00:00:00Z');
  const earlier=await createProspectiveArchive(makeProspectiveSnapshot(chart,A,{type:'promotion',from:'2025-02',to:'2025-03',asOf:pastAsOf}),pastAsOf);

  $('#replay-expected-digest').value='0'.repeat(64);
  choose(later);
  await waitFor(()=>$('#replay-status').textContent.includes('does not match'));
  assert.equal($('#replay-commitment').hidden,true);
  assert.equal($('#replay-observations').hidden,true);
  assert.equal($('#replay-import').disabled,false);

  $('#replay-expected-digest').value=later.sha256.toUpperCase();
  choose(later);
  await waitFor(()=>!$('#replay-commitment').hidden);
  assert.equal($('#replay-digest').textContent,later.sha256);
  assert.equal($('#replay-version').textContent,later.payload.snapshot.version);
  assert.equal($('#replay-created').textContent,later.payload.createdAt);
  assert.match($('#replay-checksum-state').textContent,/separately saved checksum/);
  assert.equal($('#replay-observations').hidden,true);
  assert.match($('#replay-status').textContent,/has not ended/);
  assert.equal($('#replay-mode').value,'future');
  $('#replay-reset').click();
  assert.equal($('#replay-import').disabled,false);

  choose(earlier);
  await waitFor(()=>!$('#replay-observations').hidden);
  assert.match($('#replay-checksum-state').textContent,/not independently verified/);
  assert.equal($('#replay-results').hidden,true);
  assert.equal(d.querySelectorAll('[data-replay-month]').length,2);
  const first=$('[data-replay-month="2025-02"]'),second=$('[data-replay-month="2025-03"]');
  first.value='yes';first.dispatchEvent(new dom.window.Event('change'));
  second.value='no';second.dispatchEvent(new dom.window.Event('change'));
  assert.equal($('#replay-reveal').disabled,false);
  $('#replay-reveal').click();
  assert.equal($('#replay-results').hidden,false);
  assert.equal($('#replay-review-kind').textContent,'Prospective forecast review');
  assert.equal(d.querySelectorAll('#replay-result-table tr').length,2);
  assert.equal(first.disabled,true);
  $('#replay-reset').click();
  assert.equal($('#replay-results').hidden,true);
  assert.equal($('#replay-commitment').hidden,true);
  assert.equal($('#replay-import').disabled,false);
 }finally{
  dom.window.close();delete globalThis.document;delete globalThis.Option;
 }
});
