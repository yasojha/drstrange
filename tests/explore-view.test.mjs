import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {initialProfiles} from '../server/explore/seed.ts';
import '../src/vendor/astronomy.js';
import {setupExplore,filterProfiles} from '../src/explore.js';
import {loadPublicProfile,publicBirthInput,publicProfileHref} from '../src/public-chart.js';
import {translateText} from '../src/i18n.js';
import {setupLocations} from '../src/locations.js';
import {captureProfile} from '../src/profiles.js';
import {calculate} from '../src/engine.js';

const obama=initialProfiles[0];
const modi=initialProfiles.find(p=>p.id==='narendra-modi');
const legacy={...obama,id:'unknown-profile',name:'Unknown Person',rating:'X',birth:{...obama.birth,time:'',unknownTime:true}};
test('filter only sourced timed profiles; search by name, category and favourites',()=>{
 assert.deepEqual(filterProfiles([...initialProfiles,legacy],{query:'obama'}).map(p=>p.id),['barack-obama']);
 assert.deepEqual(filterProfiles(initialProfiles,{category:'Royalty',favouritesOnly:true,favourites:['prince-william']}).map(p=>p.id),['prince-william']);
 assert.deepEqual(filterProfiles([legacy]),[]);
 assert.deepEqual(filterProfiles([{...modi,disputedTime:undefined}]),[]);
 assert.deepEqual(filterProfiles(initialProfiles,{query:'modi'}).map(p=>p.id),['narendra-modi']);
});
test('directory is text-only, has a persistent disclaimer and links to shared workspace',async()=>{
 const originalFetch=globalThis.fetch;
 for(const width of [390,1440]){
  const dom=new JSDOM(await readFile(new URL('../src/explore.html',import.meta.url),'utf8'),{url:'https://offplane.test/explore.html',pretendToBeVisual:true});
  const win=dom.window;Object.defineProperty(win,'innerWidth',{value:width});win.scrollTo=()=>{};
  globalThis.window=win;globalThis.document=win.document;globalThis.location=win.location;globalThis.history=win.history;globalThis.Option=win.Option;
  globalThis.fetch=async()=>new Response(JSON.stringify({profiles:[...initialProfiles,legacy],favourites:[],canPublish:false}),{status:200});
  try{
   await setupExplore();
   const $=s=>win.document.querySelector(s),notice=$('#explore-disclaimer');
   assert.equal(win.document.querySelectorAll('.explore-card').length,initialProfiles.length);
   assert.equal(win.document.querySelectorAll('#explore-grid .explore-card').length,31);
   assert.equal(win.document.querySelectorAll('#explore-disputed-grid .explore-card').length,1);
   assert.equal($('#explore-disputed').hidden,false);
   assert.match($('#explore-disputed-grid').textContent,/Narendra Modi.*09:35.*Disputed birth time/);
   assert.equal($('#explore-disputed-grid a').getAttribute('href'),publicProfileHref(modi.id));
   assert.match($('#explore-disputed').textContent,/Do not use them to validate prediction accuracy/);
   assert.notEqual(translateText('Disputed birth time','hi'),'Disputed birth time');
   $('#explore-search').value='Modi';$('#explore-search').dispatchEvent(new win.Event('input'));
   assert.equal(win.document.querySelectorAll('#explore-grid .explore-card').length,0);
   assert.equal(win.document.querySelectorAll('#explore-disputed-grid .explore-card').length,1);
   assert.equal($('#explore-admin').hidden,true);
   assert.equal(notice.closest('[hidden]'),null);
   assert.match(notice.textContent,/cannot establish a person's honesty, trustworthiness, character/);
   assert.match(notice.textContent,/No known life events/);
   assert.notEqual(translateText(notice.querySelector('p').textContent,'hi'),notice.querySelector('p').textContent);
   assert.equal($('img'),null);assert.equal($('#explore-events'),null);
   $('#explore-search').value='Obama';$('#explore-search').dispatchEvent(new win.Event('input'));
   assert.equal(win.document.querySelectorAll('.explore-card').length,1);
   assert.equal($('.explore-card a').getAttribute('href'),publicProfileHref(obama.id));
   assert.match($('.explore-card').textContent,/19:24/);
   $('#explore-search').value='';$('#explore-search').dispatchEvent(new win.Event('input'));
   $('#explore-category').value='Sports';$('#explore-category').dispatchEvent(new win.Event('change'));
   assert.equal(win.document.querySelectorAll('.explore-card').length,4);
   assert.match($('#explore-grid').textContent,/Sachin Tendulkar/);
   assert.match($('#explore-grid').textContent,/Muhammad Ali/);
   assert.match($('#explore-grid').textContent,/Tiger Woods/);
   assert.match($('#explore-grid').textContent,/Neymar/);
   $('#explore-category').value='Business';$('#explore-category').dispatchEvent(new win.Event('change'));
   assert.equal(win.document.querySelectorAll('.explore-card').length,1);
   assert.match($('#explore-grid').textContent,/Michael Bloomberg/);
   $('#explore-category').value='Politics';$('#explore-category').dispatchEvent(new win.Event('change'));
   assert.equal(win.document.querySelectorAll('#explore-grid .explore-card').length,11);
   assert.equal(win.document.querySelectorAll('#explore-disputed-grid .explore-card').length,1);
   assert.match($('#explore-grid').textContent,/Emmanuel Macron/);
   assert.match($('#explore-grid').textContent,/Volodymyr Zelenskyy/);
   assert.match($('#explore-grid').textContent,/Cristina Fernández de Kirchner/);
   assert.match($('#explore-grid').textContent,/Carlos Salinas de Gortari/);
   globalThis.fetch=async()=>new Response(null,{status:401});
   await setupExplore();
   assert.equal($('#explore-directory').hidden,true);
   assert.equal($('#explore-signin').hidden,false);
   assert.equal(notice.closest('[hidden]'),null);
  }finally{win.close();globalThis.fetch=originalFetch;for(const key of ['window','document','location','history','Option'])delete globalThis[key];}
 }
});
test('public chart fetch is authenticated, and only birth inputs enter the shared form and engine',async()=>{
 const injected={...obama,events:[{type:'job',date:'2009-01-20'}],description:'Known outcome',portrait:'x',calibration:{marriage:'2000-01'}};
 const p=await loadPublicProfile(obama.id,async(url,options)=>{
  assert.equal(url,'/api/explore/barack-obama');assert.equal(options.credentials,'same-origin');
  return new Response(JSON.stringify(injected),{status:200});
 });
 const birth=publicBirthInput(p);
 assert.equal('events' in birth,false);assert.equal('calibration' in birth,false);assert.equal('rating' in birth,false);
 await assert.rejects(loadPublicProfile(legacy.id,async()=>new Response(JSON.stringify(legacy))),/unavailable/);
 const html=await readFile(new URL('../src/index.html',import.meta.url),'utf8');
 const originalFetch=globalThis.fetch;
 const dom=new JSDOM(html,{url:'https://offplane.test/?publicProfile=barack-obama#workspace-overview'});
 const win=dom.window;
 try{
  globalThis.window=win;globalThis.document=win.document;globalThis.Option=win.Option;globalThis.Event=win.Event;
  globalThis.fetch=async()=>{throw Error('Public mode must not read or overwrite private profiles');};
  const form=win.document.querySelector('#birth-form');
  const controls=setupLocations(form,()=>{}, {publicMode:true});
  controls.restorePublic(birth);
  assert.equal(win.document.querySelector('#birth-details').disabled,true);
  assert.equal(win.document.querySelector('#save-my-details').disabled,true);
  assert.equal(win.document.querySelector('#edit-birth-details').hidden,true);
  assert.equal(win.document.querySelector('#profile-summary-place').textContent,'Honolulu, Hawaii, USA');
  const sharedInput=captureProfile(form);
  assert.equal(sharedInput.time,'19:24');
  assert.deepEqual(calculate(sharedInput,globalThis.Astronomy),calculate(birth,globalThis.Astronomy));
  const notice=win.document.querySelector('#public-chart-disclaimer');
  assert.ok(notice.compareDocumentPosition(win.document.querySelector('#workspace-overview'))&win.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.match(notice.textContent,/not facts or evidence of honesty, trustworthiness/);
  assert.ok(win.document.querySelector('#personality-scores'));
  assert.ok(win.document.querySelector('#life-timeline'));
 }finally{win.close();globalThis.fetch=originalFetch;for(const key of ['window','document','Option','Event'])delete globalThis[key];}
});

test('all 27 added birth inputs produce a shared-engine chart at their historical UTC instant',()=>{
 const expected={
  'john-f-kennedy':'1917-05-29T20:00',
  'donald-trump':'1946-06-14T14:54',
  'princess-anne':'1950-08-15T10:50',
  'crown-princess-victoria':'1977-07-14T20:45',
  'marilyn-monroe':'1926-06-01T17:30',
  'muhammad-ali':'1942-01-18T00:35',
  'elvis-presley':'1935-01-08T10:35',
  'sachin-tendulkar':'1973-04-24T07:30',
  'anupam-kher':'1955-03-07T15:30',
  'karan-thapar':'1955-11-05T03:10',
  'salman-khan':'1965-12-27T05:15',
  'tiger-woods':'1975-12-31T06:50',
  'michael-bloomberg':'1942-02-14T19:40',
  'carl-xvi-gustaf':'1946-04-30T09:20',
  'antonia-fraser':'1932-08-27T01:45',
  'neymar':'1992-02-05T04:15',
  'edith-piaf':'1915-12-19T05:00',
  'abhinava-vidyatirtha':'1917-11-13T01:15',
  'emmanuel-macron':'1977-12-21T09:40',
  'francois-mitterrand':'1916-10-26T04:00',
  'volodymyr-zelenskyy':'1978-01-25T11:00',
  'cristina-fernandez-de-kirchner':'1953-02-19T15:15',
  'mauricio-macri':'1959-02-08T18:02',
  'carlos-salinas-de-gortari':'1948-04-04T03:15',
  'george-w-bush':'1946-07-06T11:26',
  'jimmy-carter':'1924-10-01T13:00',
  'narendra-modi':'1950-09-17T04:05'
 };
 for(const [id,utc] of Object.entries(expected)){
  const profile=initialProfiles.find(p=>p.id===id);
  assert.ok(profile,id);
  const input=publicBirthInput(profile);
  assert.equal('ratingNote' in input,false);
  assert.equal('disputedTime' in input,false);
  assert.equal('sources' in input,false);
  const chart=calculate(input,globalThis.Astronomy);
  assert.equal(new Date(chart.date).toISOString().slice(0,16),utc,id);
  assert.equal(chart.planets.length,9,id);
  assert.equal(chart.ascSign>=0&&chart.ascSign<12,true,id);
 }
});
