const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const month=d=>new Date(d).toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
const day=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const lastDate=e=>new Date(+e.end-1);
export const marakaRange=e=>month(e.start)===month(lastDate(e))?month(e.start):month(e.start)+' – '+month(lastDate(e));
const levelLabel=level=>level==='strong'?'Strong':level==='moderate'?'Moderate':'No qualifying activation';
const colors={none:'#8798b6',moderate:'#e9b86d',strong:'#f46b76'};
const levelY={none:95,moderate:58,strong:21};

export function marakaChart(timeline,subject){
 const width=680,left=18,right=width-18;
 const x=date=>(left+(+date-+timeline.from)/(+timeline.to-+timeline.from)*(right-left)).toFixed(2);
 const grid=Object.values(levelY).map(y=>`<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="currentColor" opacity=".13"/>`).join('');
 const lines=subject.segments.map((s,i)=>{
  const y=levelY[s.level],prev=subject.segments[i-1];
  const step=prev&&prev.level!==s.level?`<line x1="${x(s.start)}" y1="${levelY[prev.level]}" x2="${x(s.start)}" y2="${y}" stroke="${colors[s.level]}" stroke-width="1.7"/>`:'';
  return step+`<line data-level="${s.level}" x1="${x(s.start)}" y1="${y}" x2="${x(s.end)}" y2="${y}" stroke="${colors[s.level]}" stroke-width="3.5" stroke-linecap="butt"/>`;
 }).join('');
 const ticks=[];
 for(let year=timeline.from.getUTCFullYear();year<=timeline.to.getUTCFullYear();year++){
  const date=new Date(Date.UTC(year,0,1));
  if(date<timeline.from||date>=timeline.to)continue;
  ticks.push(`<text x="${x(date)}" y="120" fill="currentColor" opacity=".8" font-size="11" text-anchor="middle">${year}</text>`);
 }
 const markers=subject.windows.map((window,i)=>{
  const start=Number(x(window.start)),end=Number(x(window.end)),y=levelY[window.level];
  const label=`${levelLabel(window.level)} · ${marakaRange(window)}`;
  return `<g role="button" tabindex="0" data-maraka-window="${i}" aria-label="${escape(label)}"><title>${escape(label)}</title><rect class="maraka-hit" x="${start}" y="${y-12}" width="${Math.max(1,end-start)}" height="24" fill="transparent" rx="3"/><circle cx="${(start+end)/2}" cy="${y}" r="3.5" fill="${colors[window.level]}" pointer-events="none"/></g>`;
 }).join('');
 return `<svg viewBox="0 0 ${width} 132" role="group" aria-label="${escape(subject.label)} Maraka activation timeline, traditional rules only">${grid}${lines}${ticks.join('')}${markers}</svg>`;
}

const badge=level=>`<span class="maraka-badge" data-level="${escape(level)}">${escape(levelLabel(level))}</span>`;
function windowEvidence(window){
 return `<p class="maraka-dates">${escape(day(window.start))} – ${escape(day(lastDate(window)))}</p>
 <p><strong>Active Dasha:</strong> ${escape(window.dashas.join(' · '))}</p>
 <ul>${window.evidence.map(reason=>`<li>${escape(reason)}</li>`).join('')}</ul>`;
}
function windowDetails(window){
 return `<details class="maraka-window"><summary><span>${escape(marakaRange(window))}</span>${badge(window.level)}</summary>${windowEvidence(window)}</details>`;
}
export function marakaTable(timeline){
 return `<table class="maraka-table"><thead><tr><th scope="col">Person</th><th scope="col">Strongest window</th><th scope="col">Activation</th></tr></thead><tbody>${timeline.subjects.map(subject=>{
  const [first,...rest]=subject.topWindows;
  const reference=`House ${subject.reference} · Maraka ${subject.houses.maraka.join(' / ')}`;
  return `<tr><th scope="row">${escape(subject.label)}<small>${escape(reference)}</small></th><td>${first?`<details class="maraka-window"><summary>${escape(marakaRange(first))}</summary>${windowEvidence(first)}</details>${rest.length?`<details class="maraka-more"><summary>More windows (${rest.length})</summary>${rest.map(windowDetails).join('')}</details>`:''}`:'No qualifying window'}</td><td>${first?badge(first.level):'—'}</td></tr>`;
 }).join('')}</tbody></table>`;
}

let lastTimeline=null;
export function renderMaraka(timeline){
 const panel=document.querySelector('#maraka-panel'),table=document.querySelector('#maraka-table'),chart=document.querySelector('#maraka-chart'),tabs=document.querySelector('#maraka-subjects'),detail=document.querySelector('#maraka-selected');
 if(!timeline||!panel||!table||!chart||!tabs||!detail)return;
 if(timeline===lastTimeline)return;
 lastTimeline=timeline;
 let selected='self';
 table.innerHTML=marakaTable(timeline);
 function draw(){
  const subject=timeline.subjects.find(s=>s.id===selected);
  for(const button of tabs.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.subject===selected));
  chart.innerHTML=marakaChart(timeline,subject);
  detail.hidden=true;
  detail.innerHTML='';
 }
 function selectWindow(element){
  const subject=timeline.subjects.find(s=>s.id===selected),window=subject.windows[Number(element.dataset.marakaWindow)];
  if(!window)return;
  detail.innerHTML=`<div class="maraka-detail-heading"><strong>${escape(subject.label)} · ${escape(marakaRange(window))}</strong>${badge(window.level)}</div>${windowEvidence(window)}`;
  detail.hidden=false;
 }
 tabs.onclick=event=>{
  const button=event.target.closest('button[data-subject]');
  if(!button||!timeline.subjects.some(s=>s.id===button.dataset.subject))return;
  selected=button.dataset.subject;draw();
 };
 chart.onclick=event=>{const window=event.target.closest('[data-maraka-window]');if(window)selectWindow(window);};
 chart.onkeydown=event=>{
  const window=event.target.closest('[data-maraka-window]');
  if(window&&['Enter',' '].includes(event.key)){event.preventDefault();selectWindow(window);}
 };
 draw();
 panel.hidden=false;
}
