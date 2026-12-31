import {SIGNS,siderealAscendant} from './engine.js';
import {VARGAS,divisionalChart,vargaPlacement} from './divisional.js';
import {northIndianChart} from './kundali-chart.ts';

export function setupDivisionalView(root){
 const find=selector=>root.querySelector(selector);
 const select=find('#varga-select');
 let charts=[],natal,before,after;
 function render(){
  if(!natal)return;
  const division=Number(select.value),meta=VARGAS.find(v=>v.id===division);
  const chart=charts.find(v=>v.division===division);
  find('#varga-theme').textContent=meta.theme;
  const mapping=find('#varga-mapping');
  mapping.textContent=meta.mapping??'';
  mapping.hidden=!mapping.textContent;
  find('#varga-chart').innerHTML=northIndianChart(chart,{title:meta.name,label:meta.name});
  find('#varga-title').textContent=meta.name;
  find('#varga-lagna').textContent=SIGNS[chart.ascSign];
  find('#varga-before').textContent=SIGNS[vargaPlacement(before,division).sign];
  find('#varga-after').textContent=SIGNS[vargaPlacement(after,division).sign];
  find('#varga-source').href='https://www.siva.sh/brihat-parashara-hora-shastra/'+meta.verse;
  find('#varga-source').textContent='BPHS '+meta.verse.replace('/','.');
  find('#varga-placements').innerHTML=chart.planets.map(p=>`<tr><td>${p.name}</td><td>${SIGNS[p.natalSign]}</td><td>${p.segment} / ${division}</td><td>${SIGNS[p.sign]}</td><td>${p.house}</td></tr>`).join('');
  find('#varga-comparison').innerHTML=[{name:'Lagna',sign:natal.ascSign},...natal.planets].map((p,i)=>`<tr><th scope="row">${p.name}</th><td>${SIGNS[p.sign]}</td>${charts.map(v=>`<td>${SIGNS[i===0?v.ascSign:v.planets[i-1].sign]}</td>`).join('')}</tr>`).join('');
 }
 select.addEventListener('change',render);
 return {
  update(chart,input,A){
   natal=chart;
   charts=VARGAS.map(v=>divisionalChart(chart,v.id));
   const ms=Date.parse(chart.date);
   before=siderealAscendant(new Date(ms-300000),Number(input.lat),Number(input.lon),A);
   after=siderealAscendant(new Date(ms+300000),Number(input.lat),Number(input.lon),A);
   render();
  },
  setUnknown(value){find('#varga-unknown').hidden=!value;}
 };
}
