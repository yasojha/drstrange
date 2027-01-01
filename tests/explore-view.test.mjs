import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {initialProfiles} from '../server/explore/seed.ts';
import '../src/vendor/astronomy.js';
import {setupExplore,filterProfiles} from '../src/explore.js';
test('filter directory by name, category and favourites',()=>{
 assert.deepEqual(filterProfiles(initialProfiles,{query:'obama'}).map(p=>p.id),['barack-obama']);
 assert.deepEqual(filterProfiles(initialProfiles,{category:'Sports',favouritesOnly:true,favourites:['sachin-tendulkar']}).map(p=>p.id),['sachin-tendulkar']);
});
test('directory renders engine charts and does not invent times; guest access stays hidden',async()=>{
 const originalFetch=globalThis.fetch;
 for(const width of [390,1440]){
  const dom=new JSDOM(await readFile(new URL('../src/explore.html',import.meta.url),'utf8'),{url:'https://offplane.test/explore.html',pretendToBeVisual:true});
  const win=dom.window;Object.defineProperty(win,'innerWidth',{value:width});win.scrollTo=()=>{};win.Astronomy=globalThis.Astronomy;
  globalThis.window=win;globalThis.document=win.document;globalThis.location=win.location;globalThis.history=win.history;globalThis.Option=win.Option;
  globalThis.fetch=async()=>new Response(JSON.stringify({profiles:initialProfiles,favourites:[],canPublish:false}),{status:200});
  try{
   await setupExplore();
   const $=s=>win.document.querySelector(s);
   assert.equal(win.document.querySelectorAll('.explore-card').length,3);
   assert.equal($('#explore-admin').hidden,true);
   $('#explore-search').value='Obama';$('#explore-search').dispatchEvent(new win.Event('input'));
   assert.equal(win.document.querySelectorAll('.explore-card').length,1);
   $('.explore-card .primary').click();
   assert.equal(win.document.querySelectorAll('.explore-chart-grid svg').length,3,$('#explore-charts').textContent);
   assert.equal(win.document.querySelectorAll('#explore-events li').length,2);
   $('#explore-back').click();$('#explore-search').value='Sachin';$('#explore-search').dispatchEvent(new win.Event('input'));
   $('.explore-card .primary').click();
   assert.match($('#explore-charts').textContent,/No time has been assumed/);
   assert.equal($('#explore-charts svg'),null);
   globalThis.fetch=async()=>new Response(null,{status:401});
   $('#explore-directory').hidden=true;
   await setupExplore();
   assert.equal($('#explore-directory').hidden,true);
   assert.equal($('#explore-signin').hidden,false);
  }finally{win.close();globalThis.fetch=originalFetch;for(const key of ['window','document','location','history','Option'])delete globalThis[key];}
 }
});
