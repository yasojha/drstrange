import {SIGNS} from './engine.js';
import {chartDignities} from './planetary-dignity.js';
import {additionalStrengths,kendradiStrengths} from './planetary-strength.js';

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

// The existing dignity table stays separate from other Shadbala components.
export function renderAdditionalStrengths(chart,midheaven,root=document.querySelector('#planetary-strength')){
 const strengthCell=(value,label,max=60)=>`<div class="dignity-value"><span class="mono">${value.toFixed(2)} / ${max}</span><meter min="0" max="${max}" value="${value}" aria-label="${label}"></meter></div>`;
 const angleLabel=angle=>`<span>${SIGNS[Math.floor(angle/30)]}</span> <span class="mono">${(Math.floor((angle%30)*100)/100).toFixed(2)}°</span>`;
 const axes={1:'Ascendant (Lagna)',4:'IC (Nadir)',7:'Descendant',10:'MC (Midheaven)'};
 const rows=additionalStrengths(chart,midheaven);
 root.querySelector('#additional-strength-rows').innerHTML=rows.map(row=>`<tr><th scope="row">${row.name}</th>
 <td>${strengthCell(row.digBala,'Dig Bala')}</td>
 <td><span>${axes[row.house]}</span><br>${angleLabel(row.peak)}</td>
 <td>${strengthCell(row.naisargikaBala,'Naisargika Bala')}</td></tr>`).join('');
 const parityCell=(sign,bala)=>`<td><span>${SIGNS[sign]}</span><br><span class="mono">${bala} / 15</span></td>`;
 root.querySelector('#parity-strength-rows').innerHTML=rows.map(row=>`<tr><th scope="row">${row.name}</th><td>${row.preferredParity}</td>
 ${parityCell(row.rasiSign,row.rasiBala)}${parityCell(row.navamshaSign,row.navamshaBala)}
 <td>${strengthCell(row.ojayugmaBala,'Ojayugma Bala',30)}</td></tr>`).join('');
 const houseCell=entry=>`<td><span class="mono">${entry.house}</span> · <span>${entry.houseClass}</span>${strengthCell(entry.kendradiBala,'Kendradi Bala')}</td>`;
 root.querySelector('#kendradi-strength-rows').innerHTML=kendradiStrengths(chart,midheaven).map(row=>`<tr><th scope="row">${row.name}</th>${houseCell(row.wholeSign)}${houseCell(row.sripati)}${houseCell(row.equal)}</tr>`).join('');
}
