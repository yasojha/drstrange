import {eligibleAge,withinReviewRange} from './life-horizons.js';

// Shared annual-series formula for past and future, without observed outcomes.
export function annualSignalPoint(year,age,from,to,annualSignals){
 const net=id=>{const row=annualSignals.find(r=>r.id===id);return row?row.positive-row.negative:0;};
 return {year,age,from,to,income:eligibleAge('income',age)?net('career')+net('money'):null,wellbeing:net('workload')+net('home')};
}

// An editorial summary of return-chart signals, not a measured life outcome.
export function buildDashboard(future,windows){
 const groups=windows.signalGroups??windows.groups;
 const upcoming=type=>(groups[type]??[]).filter(e=>e.era!=='past').sort((a,b)=>+a.start-+b.start);
 const top=type=>upcoming(type)[0]??null;
 const marriageWindows=upcoming('marriage');
 const series=future.annualSeries.filter(p=>p.to>future.from&&p.from<future.to).sort((a,b)=>+a.from-+b.from);
 const best=(key)=>[...series].filter(p=>Number.isFinite(p[key])).sort((a,b)=>b[key]-a[key])[0]??null;
 return {marriage:marriageWindows[0]??null,marriageWindows,children:upcoming('children'),job:top('job'),income:top('income'),business:top('business'),stability:best('income'),series};
}
// Use the canonical calendar candidates already calculated by the same rules.
// Presentation scope changes, not scores, categories, or event generation.
export function buildAdultDashboard(review,windows){
 const group=type=>windows.events.filter(e=>e.type===type&&e.era==='past'&&withinReviewRange(e,review)).sort((a,b)=>+a.start-+b.start);
 const marriageWindows=group('marriage');
 return {marriageWindows,children:group('children'),jobWindows:group('job'),incomeWindows:group('income'),businessWindows:group('business'),authorityWindows:group('authority-gain'),series:review.annualSeries};
}
export function lineChart(series,key,label,marakaWindows=[]){
 const points=series.filter(p=>Number.isFinite(p[key])).map((p,i)=>({year:p.year,value:p[key],from:p.from,x:36+i*42})),max=Math.max(3,...points.map(p=>Math.abs(p.value))),toY=v=>80-v/max*48;
 const poly=points.map(p=>`${p.x},${toY(p.value).toFixed(1)}`).join(' '),width=Math.max(320,points.length*42+32);
 // Overlay the measured dates of strong traditional activation only where the
 // annual trend has two points. Keep the monthly activation chart authoritative.
 const overlay=key==='wellbeing'?marakaWindows.filter(w=>w.level==='strong').flatMap(w=>points.slice(1).map((b,i)=>{
  const a=points[i],start=Math.max(+w.start,+a.from),end=Math.min(+w.end,+b.from);
  if(start>=end)return '';
  const x=t=>a.x+(b.x-a.x)*(t-+a.from)/(+b.from-+a.from);
  const y=t=>toY(a.value+(b.value-a.value)*(t-+a.from)/(+b.from-+a.from));
  return `<line data-maraka-overlay="strong" x1="${x(start).toFixed(2)}" y1="${y(start).toFixed(2)}" x2="${x(end).toFixed(2)}" y2="${y(end).toFixed(2)}" stroke="#f46b76" stroke-width="3.5"><title>Strong traditional Maraka activation, not a health forecast</title></line>`;
 })).join(''):'';
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 return `<svg viewBox="0 0 ${width} 146" role="img" aria-label="${escape(label)} by solar return year. Values are relative astrological signals, not actual outcomes."><line x1="30" y1="80" x2="${width-10}" y2="80" stroke="#415676" stroke-dasharray="4 4"/><polyline points="${poly}" fill="none" stroke="${key==='income'?'#73e6c5':'#acb5ff'}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${overlay}${points.map(p=>`<g><circle cx="${p.x}" cy="${toY(p.value).toFixed(1)}" r="4" fill="${key==='income'?'#73e6c5':'#acb5ff'}"><title>${p.year}: relative signal ${p.value.toFixed(1)}</title></circle><text x="${p.x}" y="132" text-anchor="middle" font-size="10" fill="#a5b4cc">${p.year}</text></g>`).join('')}</svg>`;
}
