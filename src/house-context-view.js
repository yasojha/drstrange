import {SIGNS} from './engine.js';
import {houseContexts,parentContext} from './house-context.js';

const nameList=items=>items.length?items.map(p=>`<span>${p.name}</span>`).join(', '):'<span>None</span>';
const aspectList=items=>items.length?items.map(p=>`<span class="house-aspect-tag"><span>${p.name}</span> <span class="mono">(${p.distance})</span></span>`).join(' '):'<span>None</span>';
const place=p=>`<span>${p.name}</span> · <span>${SIGNS[p.sign]}</span> · <span>House ${p.house}</span>`;
export function setupHouseContext(root){
 const find=selector=>root.querySelector(selector),select=find('#house-context-select');
 let natal,rows=[];
 function render(){
  if(!natal)return;
  const house=Number(select.value),row=rows[house-1];
  find('#house-context-sign').textContent=SIGNS[row.sign];
  find('#house-context-ruler').innerHTML=place(row.ruler);
  find('#house-context-occupants').innerHTML=nameList(row.occupants);
  find('#house-context-aspects').innerHTML=aspectList(row.aspects);
  find('#house-context-companions').innerHTML=nameList(row.rulerCompanions);
  find('#house-context-ruler-aspects').innerHTML=aspectList(row.rulerAspects);
  const parent=parentContext(natal,house);
  find('#parent-context').hidden=!parent;
  if(parent){
   find('#parent-context-title').textContent=parent.subject==='Father'?'Father reference points':'Mother reference points';
   find('#parent-context-karaka').innerHTML=place(parent.karaka);
   find('#parent-context-d12-karaka').innerHTML=place(parent.d12Karaka);
   find('#parent-context-d12-ruler').innerHTML=place(parent.d12Ruler);
  }
  find('#house-context-rows').innerHTML=rows.map(r=>`<tr${r.house===house?' class="house-context-active"':''}><th scope="row">${r.house}</th><td>${SIGNS[r.sign]}</td><td>${r.ruler.name}</td><td>${r.ruler.house}</td><td>${nameList(r.occupants)}</td><td>${aspectList(r.aspects)}</td></tr>`).join('');
 }
 select.addEventListener('change',render);
 function setHouse(house){select.value=String(house);render();}
 for(const button of root.querySelectorAll('[data-context-house]'))button.addEventListener('click',()=>setHouse(Number(button.dataset.contextHouse)));
 return {
  update(chart){natal=chart;rows=houseContexts(chart);render();},
  setHouse,
  setUnknown(value){find('#house-context-unknown').hidden=!value;}
 };
}
