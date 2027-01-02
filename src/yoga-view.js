import {classicalYogaInventory} from './classical-yogas.js';
import {nabhasaInventory} from './nabhasa.js';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statuses={present:'Pattern found',absent:'Not found',cancelled:'Cancellation found',superseded:'Superseded by another pattern'};
const stat=(s)=>`<span class="yoga-status" data-yoga-status="${s}">${statuses[s]}</span>`;
function diagram(houses){
 const points=houses.map(({house,planets})=>{
  const rad=(-90+(house-1)*30)*Math.PI/180;
  return {house,planets,x:120+86*Math.cos(rad),y:120+86*Math.sin(rad)};
 });
 const active=points.filter(p=>p.planets.length);
 const shape=active.length>1?`<polygon points="${active.map(p=>p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ')}" fill="#74e5dc18" stroke="#74e5dc" stroke-width="1.5"/>`:'';
 return `<svg viewBox="0 0 240 240" role="img" aria-label="Nabhasa occupied-house diagram"><circle cx="120" cy="120" r="86" fill="none" stroke="#415676" stroke-dasharray="3 4"/>${shape}${points.map(p=>`<g data-house="${p.house}" data-count="${p.planets.length}"><circle cx="${p.x}" cy="${p.y}" r="14" fill="${p.planets.length?'#81eee1':'#17243a'}" stroke="#415676"/><text x="${p.x}" y="${p.y+4}" font-size="12" fill="${p.planets.length?'#082328':'#a5b4cc'}" text-anchor="middle">${p.house}</text><title>House ${p.house}: ${p.planets.length?p.planets.join(', '):'Empty'}</title></g>`).join('')}<text x="120" y="117" text-anchor="middle" font-size="14" fill="#edf4ff">${active.length} / 12</text><text x="120" y="132" text-anchor="middle" font-size="10" fill="#a5b4cc">Occupied houses</text></svg>`;
}
export function renderYogaExplorer(root,chart,unknownTime=false){
 root.querySelector('#yoga-unknown').hidden=!unknownTime;
 const rows=classicalYogaInventory(chart),nabhasa=nabhasaInventory(chart);
 root.querySelector('#classical-yoga-list').innerHTML=rows.map(r=>`<article class="yoga-rule" data-yoga="${r.id}"><div class="yoga-rule-heading"><h3>${escape(r.name)}</h3>${stat(r.status)}</div><p>${escape(r.detail)}</p><details><summary>Rule and evidence</summary><p class="small">${escape(r.rule)}</p><ul>${r.evidence.map(e=>`<li>${escape(e)}</li>`).join('')}</ul><a href="${escape(r.url)}" target="_blank" rel="noopener noreferrer">${escape(r.source)}</a>${(r.additionalSources??[]).map(s=>` · <a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.label)}</a>`).join('')}</details></article>`).join('');
 root.querySelector('#nabhasa-diagram').innerHTML=diagram(nabhasa.houses);
 const matched=nabhasa.rows.filter(r=>r.status==='present');
 root.querySelector('#nabhasa-matches').innerHTML=matched.map(r=>`<article class="yoga-rule"><div class="yoga-rule-heading"><h3>${escape(r.name)}</h3>${stat(r.status)}</div><p>${escape(r.description)}</p><p class="small">${r.group} · BPHS ${r.verse}</p></article>`).join('');
 root.querySelector('#nabhasa-inventory').innerHTML=nabhasa.rows.map(r=>`<tr data-nabhasa="${r.id}"><th scope="row">${escape(r.name)}</th><td>${escape(r.group)}</td><td>${escape(r.description)} <small>BPHS ${escape(r.verse)}</small></td><td>${stat(r.status)}</td></tr>`).join('');
 root.querySelector('#nabhasa-placements').innerHTML=nabhasa.houses.filter(h=>h.planets.length).map(h=>`<li>House ${h.house}: ${h.planets.map(escape).join(', ')}</li>`).join('');
}
