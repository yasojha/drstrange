import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {initialProfiles} from '../server/explore/seed.ts';
import '../src/vendor/astronomy.js';
test('public deep link opens the normal workspace and sends only birth values to the real history-worker interface',async()=>{
 for(const id of ['barack-obama','narendra-modi']){
 const profile=initialProfiles.find(p=>p.id===id),dom=new JSDOM(await readFile(new URL('../src/index.html',import.meta.url),'utf8'),{url:'https://offplane.test/?publicProfile='+id+'#workspace-overview',pretendToBeVisual:true});
 const w=dom.window,d=w.document;
 const previous=JSON.stringify({kind:'guest',birth:{date:'1996-09-19',time:'12:40'}});
 w.localStorage.setItem('v-dimensions.last-chart.v1',previous);
 w.Astronomy=globalThis.Astronomy;w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 w.HTMLCanvasElement.prototype.getContext=()=>({});
 const globals={window:w,document:d,location:w.location,history:w.history,localStorage:w.localStorage,Option:w.Option,Event:w.Event,CustomEvent:w.CustomEvent,MutationObserver:w.MutationObserver,FormData:w.FormData,NodeFilter:w.NodeFilter,Node:w.Node,HTMLElement:w.HTMLElement,matchMedia:w.matchMedia,requestAnimationFrame:w.requestAnimationFrame.bind(w),cancelAnimationFrame:w.cancelAnimationFrame.bind(w),IntersectionObserver:class{observe(){}disconnect(){}},navigator:w.navigator};
 const original=Object.fromEntries(Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 for(const [k,v] of Object.entries(globals))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
 let workerMessage;
 const fetchBefore=globalThis.fetch,workerBefore=globalThis.Worker;
 globalThis.fetch=async url=>{
  assert.equal(url,'/api/explore/'+id);
  return new Response(JSON.stringify({...profile,events:[{type:'job',date:'2009-01-20'}],calibration:{job:'2009-01'},description:'Known outcome'}));
 };
 globalThis.Worker=class{postMessage(message){workerMessage=message;}terminate(){}};
 try{
  await import('../src/app.js?profile='+id);
  for(let i=0;i<40&&!workerMessage;i++)await new Promise(r=>setTimeout(r,25));
  assert.equal(d.body.dataset.workspaceView,'workspace-overview',d.querySelector('#public-profile-status').textContent);
  assert.equal(d.querySelector('#public-chart-disclaimer').hidden,false);
  assert.equal(d.querySelector('#chart-title').textContent,profile.name+'’s kundali');
  assert.equal(d.querySelector('#public-disputed-time-warning').hidden,id!=='narendra-modi');
  assert.deepEqual(workerMessage.input,{date:profile.birth.date,time:profile.birth.time,lat:String(profile.birth.lat),lon:String(profile.birth.lon),offset:String(profile.birth.offset)});
  assert.equal(w.localStorage.getItem('v-dimensions.last-chart.v1'),previous);
  d.dispatchEvent(new w.CustomEvent('workspace:navigate',{cancelable:true,detail:{destination:'mind-map'}}));
  await new Promise(r=>setTimeout(r,100));
  assert.equal(d.body.dataset.workspaceView,'mind-map');
  assert.ok(d.querySelector('#personality-scores [data-score="trust"]'));
  assert.equal(d.querySelector('#public-chart-disclaimer').hidden,false);
  assert.equal(d.querySelector('#form-unknown-time').disabled,true);
  assert.equal(d.querySelector('#public-disputed-time-warning').hidden,id!=='narendra-modi');
 }finally{
  w.close();globalThis.fetch=fetchBefore;globalThis.Worker=workerBefore;
  for(const [k,desc] of Object.entries(original))if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];
 }
 }
});
