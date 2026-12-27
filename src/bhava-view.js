import {SIGNS,wrap} from './engine.js';
import {bhavaChart,siderealMidheaven} from './bhava.js';
import {northIndianChart} from './kundali-chart.ts';

function angleText(angle){
 const normalized=wrap(angle),sign=Math.floor(normalized/30);
 const arcminutes=Math.floor((normalized-sign*30)*60);
 return Math.floor(arcminutes/60)+'°'+String(arcminutes%60).padStart(2,'0')+'′';
}
export function setupBhavaView(root){
 const find=s=>root.querySelector(s);
 const method=find('#bhava-method');
 let natal,mc;
 function render(){
  if(!natal)return;
  const view=bhavaChart(natal,mc,method.value);
  const moved=view.planets.filter(p=>p.moved);
  find('#bhava-method-note').textContent=method.value==='sripati'?
   'Sripati: unequal houses, centred on the four angular points.':
   'Equal-centred: each house spans 30°, with Lagna at the centre of house 1.';
  find('#bhava-chart').innerHTML=northIndianChart(view,{
   title:'Bhav Chalit house chart',label:'Bhav Chalit house chart. Numbers are houses, not zodiac signs.',
   houseNumbers:true,selected:[...new Set(moved.map(p=>p.house))]
  });
  find('#bhava-count').textContent=String(moved.length);
  find('#bhava-positions').innerHTML=view.planets.map(p=>`<tr class="${p.moved?'bhava-moved':''}"><th scope="row">${p.name}</th><td>${SIGNS[p.sign]}</td><td>${p.natalHouse}</td><td>${p.house}</td><td>${p.moved?'Shifted':'Same'}</td><td>${p.boundaryDistance.toFixed(3)}°</td></tr>`).join('');
  find('#bhava-houses').innerHTML=view.houses.map(h=>`<tr><th scope="row">${h.house}</th>${[h.start,h.center,h.end].map(a=>`<td><span>${SIGNS[Math.floor(wrap(a)/30)]}</span> <span class="mono">${angleText(a)}</span></td>`).join('')}</tr>`).join('');
 }
 method.addEventListener('change',render);
 return {
  update(chart,input,A){natal=chart;mc=siderealMidheaven(new Date(chart.date),Number(input.lon),A);render();},
  setUnknown(value){find('#bhava-unknown').hidden=!value;}
 };
}
