import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {classicalYogaInventory,yogaThemeCandidates,selectYogaThemeWindows,classicalYogaDefinitions} from '../src/classical-yogas.js';
import {nabhasaInventory,nabhasaDefinitions} from '../src/nabhasa.js';
import {renderYogaExplorer} from '../src/yoga-view.js';
import {calendarFlag,calendarSignal,filterCalendarEvents} from '../src/calendar-signals.js';
import {translateText} from '../src/i18n.js';
import {calculate} from '../src/engine.js';
import '../src/vendor/astronomy.js';

const names=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'];
function chart(houses,ascSign=0){
 return {ascSign,planets:[...names.map((name,i)=>{
  const house=houses[i],sign=(ascSign+house-1)%12;
  return {name,house,sign,longitude:30*sign+10};
 }),{name:'Rahu',house:8,sign:(ascSign+7)%12,longitude:0},{name:'Ketu',house:2,sign:(ascSign+1)%12,longitude:180}]};
}
const get=(c,id)=>classicalYogaInventory(c).find(r=>r.id===id);
const inventory=c=>nabhasaInventory(c).rows;
const status=(c,id)=>inventory(c).find(x=>x.id===id).status;
test('Neecha Bhanga reports specific cancellation evidence',()=>{
 // Sun Libra; Venus in Aries angular (and Mars in the 10th).
 const row=get(chart([7,6,10,2,3,1,8]),'comeback');
 assert.equal(row.status,'present');assert.ok(row.evidence.some(e=>e.includes('angular from ascendant')));
 assert.equal(get(chart([1,6,1,3,9,2,10]),'comeback').status,'absent');
});
test('lunar Shakata and Kemadruma cancellation are not treated as present',()=>{
 assert.equal(get(chart([3,6,9,2,1,10,12]),'fortune-reversal').status,'present');
 assert.equal(get(chart([3,4,9,2,11,10,12]),'fortune-reversal').status,'cancelled');
 const lone=chart([2,6,8,11,2,8,11]);assert.equal(get(lone,'solitude-reflection').status,'present');
 const cancelled=chart([2,6,8,11,1,8,11]);assert.equal(get(cancelled,'solitude-reflection').status,'cancelled');
 const neighbour=chart([2,6,8,5,2,8,11]);assert.equal(get(neighbour,'solitude-reflection').status,'absent');
});
test('Pravrajya, Harsha and selected Bandhana criterion are explicit',()=>{
 assert.equal(get(chart([1,1,1,1,2,3,4]),'spiritual-withdrawal').status,'present');
 assert.equal(get(chart([1,1,1,2,2,3,4]),'spiritual-withdrawal').status,'absent');
 assert.equal(get(chart([2,3,5,6,9,11,12]),'obstacle-recovery').status,'present');
 const restrictive=chart([2,12,5,3,1,4,9]);
 assert.equal(get(restrictive,'restriction-theme').status,'present');
 assert.equal(get(chart([2,12,5,3,1,4,10]),'restriction-theme').status,'absent');
 assert.match(get(restrictive,'restriction-theme').detail,/never a prediction of arrest/);
});
test('all 32 Nabhasa definitions are present, exact geometry and precedence',()=>{
 assert.equal(nabhasaDefinitions.length,32);assert.equal(new Set(nabhasaDefinitions.map(r=>r.id)).size,32);
 assert.deepEqual(Object.fromEntries(['Ashraya','Dala','Akriti','Sankhya'].map(g=>[g,nabhasaDefinitions.filter(d=>d.group===g).length])),{Ashraya:3,Dala:2,Akriti:20,Sankhya:7});
 const rows=[
 ['rajju',[1,4,7,10,1,4,7]],['musala',[2,5,8,11,2,5,8]],['nala',[3,6,9,12,3,6,9]],
 ['mala',[2,1,5,1,4,7,8]],['sarpa',[1,2,4,3,5,6,7]],
 ['gada',[1,4,1,4,1,4,1]],['shakata',[1,7,1,7,1,7,1]],['vihanga',[4,10,4,10,4,10,4]],
 ['shringataka',[1,5,9,1,5,9,1]],['hala',[2,6,10,2,6,10,2]],
 ['kamala',[1,4,7,10,1,4,7]],['vapi',[2,5,8,11,2,5,8]],
 ['chakra',[1,3,5,7,9,11,1]],['samudra',[2,4,6,8,10,12,2]],
 ['vajra',[4,1,10,1,7,1,4]],['yava',[1,4,7,4,10,4,1]],
 ['yupa',[1,2,3,4,1,2,3]],['shara',[4,5,6,7,4,5,6]],['shakti',[7,8,9,10,7,8,9]],['danda',[10,11,12,1,10,11,12]],
 ['nauka',[1,2,3,4,5,6,7]],['kuta',[4,5,6,7,8,9,10]],['chhatra',[7,8,9,10,11,12,1]],['chapa',[10,11,12,1,2,3,4]],
 ['ardhachandra',[2,3,4,5,6,7,8]]
 ];
 for(const [id,houses] of rows)assert.equal(status(chart(houses),id),'present',id);
 assert.equal(status(chart([1,1,1,1,1,1,1]),'gola'),'superseded');
 for(const [id,houses] of [['yuga',[1,2,1,2,1,2,1]],['shula',[1,2,5,1,2,5,1]],['kedara',[1,2,5,9,1,2,5]],['pasha',[1,2,5,6,9,1,2]],['dama',[1,2,3,5,6,9,1]],['veena',[1,2,3,5,6,9,10]]]){
  assert.equal(status(chart(houses),id),'present',id);
 }
 assert.equal(status(chart([1,1,1,1,1,1,1]),'gada'),'absent');
 assert.equal(status(chart([1,2,3,3,1,2,3]),'yupa'),'absent');
 assert.equal(status(chart([1,2,3,4,5,6,8]),'nauka'),'absent');
});
test('timing requires uncancelled natal and return patterns plus participating dasha',()=>{
 const R={...classicalYogaDefinitions[1],status:'present',lords:['Moon','Jupiter'],evidence:['Moon is house 6 from Jupiter']};
 const args={natalRows:[R],annualRows:[R],monthlyRows:[R],age:32,start:new Date('2027-01-01'),end:new Date('2027-02-01'),solarYear:2027,solarMonth:0,era:'future'};
 const calc=(maha,bhukti,override={})=>yogaThemeCandidates({...args,period:{maha,bhukti},...override});
 assert.deepEqual(calc('Mars','Mercury'),[]);
 assert.deepEqual(calc('Moon','Jupiter',{natalRows:[{...R,status:'cancelled'}]}),[]);
 assert.deepEqual(calc('Moon','Jupiter',{annualRows:[],monthlyRows:[{...R,status:'cancelled'}]}),[]);
 assert.deepEqual(calc('Moon','Jupiter',{age:17}),[]);
 const both=calc('Moon','Jupiter')[0],one=calc('Moon','Moon')[0],mid=calc('Moon','Jupiter',{annualRows:[]})[0];
 assert.equal(both.strength,'Super Strong');assert.equal(one.strength,'Strong');assert.equal(mid.strength,'Mid');
 assert.equal(calendarFlag(both),'amber');assert.equal(calendarFlag({kind:'neutral',type:'spiritual-withdrawal'}),'neutral');
 assert.deepEqual(filterCalendarEvents([both,mid].map(event=>({event,signal:calendarSignal(event)})),new Set(['fortune-reversal-high'])).map(x=>x.event),[both]);
 assert.deepEqual(selectYogaThemeWindows([one,mid,both]),[both]);assert.ok(both.score>=4);
});
test('explorer draws occupied houses and lists all patterns, including cancelled and unknown-time warnings',async()=>{
 const dom=new JSDOM(await readFile(new URL('../src/index.html',import.meta.url),'utf8'));
 try{
  const d=dom.window.document,root=d.getElementById('classical-yogas');
  renderYogaExplorer(root,chart([1,4,7,10,1,4,7]),true);
  assert.equal(d.getElementById('yoga-unknown').hidden,false);
  assert.equal(d.querySelectorAll('[data-yoga]').length,6);
  assert.equal(d.querySelectorAll('[data-nabhasa]').length,32);
  assert.equal(d.querySelectorAll('#nabhasa-diagram [data-house]').length,12);
  assert.equal(d.querySelectorAll('#nabhasa-diagram [data-count="0"]').length,8);
  assert.match(d.querySelector('#nabhasa-matches').textContent,/Kamala/);
  assert.notEqual(translateText('Classical Yoga Explorer','hi'),'Classical Yoga Explorer');
  assert.notEqual(translateText('Kamala (lotus)','hi'),'Kamala (lotus)');
  const real=calculate({date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209},globalThis.Astronomy);
  renderYogaExplorer(root,real,false);assert.equal(d.getElementById('yoga-unknown').hidden,true);
  assert.equal(d.querySelectorAll('[data-nabhasa]').length,32);
 }finally{dom.window.close();}
});
