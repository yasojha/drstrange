import {SIGNS} from './engine.js';
import {chartDignities} from './planetary-dignity.js';

const badge=tag=>`<span class="dignity-tag">${tag}</span>`;
const tags=values=>values.length?values.map(badge).join(''):'<span class="muted">Other sign</span>';
const point=angle=>`<span>${SIGNS[Math.floor(angle/30)]}</span> <span class="mono">${angle%30}°</span>`;
export function renderDignity(chart,root=document.querySelector('#planetary-strength')){
 root.querySelector('#dignity-rows').innerHTML=chartDignities(chart).map(row=>{
  const supported=row.uchchaBala!==null;
  return `<tr><th scope="row">${row.name}</th>
   <td><strong>${SIGNS[row.sign]}</strong><div>${supported?tags([...row.signTags,...(row.moolatrikona?['Moolatrikona portion']:[])]):badge('Not assigned')}</div></td>
   <td><strong>${SIGNS[row.navamsha]}</strong><div>${supported?tags(row.navamshaTags):badge('Not assigned')}${row.vargottama?badge('Vargottama'):''}</div></td>
   <td>${supported?`<div class="dignity-value"><span class="mono">${row.uchchaBala.toFixed(2)} / 60</span><meter min="0" max="60" value="${row.uchchaBala}" aria-label="Uchcha Bala"></meter></div>`:'<span class="muted">Not assigned</span>'}</td>
   <td>${supported?point(row.exaltationPoint):'—'}</td></tr>`;
 }).join('');
}
export function setDignityUnknown(value,root=document.querySelector('#planetary-strength')){
 root.querySelector('#dignity-unknown').hidden=!value;
}
