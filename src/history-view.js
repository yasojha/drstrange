import {reviewSummary} from './history.js';
import {calendarBounds,calendarPeriodTracks,calendarYears,periodSegment,scheduleEventStrips,spansMonths} from './timeline.js';
import {buildDashboard,lineChart} from './dashboard.js';
import {calendarSignal,filterCalendarEvents} from './calendar-signals.js';
const $=s=>document.querySelector(s);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const range=e=>`${date(e.start)} – ${date(new Date(+e.end-1))}`;
let worker=null,report=null,futureReport=null,windowsReport=null,reviews={},selected=null,identity=null,isExample=false;
let periods=[],selectedYear=null;
let drawerTimer=null,drawerScroll=0;
const categoryFilter=$('#calendar-signal-category');
const levelFilter=$('#calendar-signal-level');
const periodFilters=[...document.querySelectorAll('[data-period-lane]')];
const states={match:'Matches',miss:'Doesn’t match',unsure:'Not sure'};
export function startLifeHistory(input,example,location){
 closeDrawer(true);
 const today=new Date(),key=JSON.stringify([input.date,input.time,input.offset,input.lat,input.lon,today.toISOString().slice(0,10),input.forecastStart,location]);isExample=example;
 if(key===identity&&report){render();return;}
 worker?.terminate();worker=null;report=null;futureReport=null;windowsReport=null;periods=[];reviews={};selected=null;selectedYear=null;identity=key;
 $('#headlines').innerHTML='';$('#forecast-range').textContent='';$('#insight-dashboard').hidden=true;
 $('#life-content').hidden=true;$('#life-progress').hidden=false;$('#life-progress').textContent='Calculating your timeline…';$('#life-export').disabled=true;
 try{
 worker=new Worker(new URL('./history-worker.js',import.meta.url),{type:'module'});const active=worker;
 active.onmessage=({data})=>{if(active!==worker)return;
 if(data.type==='progress')$('#life-progress').textContent=`Checking major turning points · ${data.completed} of ${data.total}`;
 if(data.type==='future-progress')$('#life-progress').textContent=`Checking the next ten years · ${data.completed} of ${data.total}`;
 if(data.type==='window-progress')$('#life-progress').textContent=`Ranking life windows · ${data.completed} of ${data.total}`;
 if(data.type==='period-progress')$('#life-progress').textContent='Calculating Saturn transits and dashas…';
 if(data.type==='error'){showError(data.message);active.terminate();worker=null;}
 if(data.type==='complete'){report=data.report;futureReport=data.future;windowsReport=data.windows;periods=data.periods;selected=null;$('#life-progress').hidden=true;$('#life-content').hidden=false;$('#life-export').disabled=false;render();active.terminate();worker=null;}
 };
 active.onerror=()=>{if(active!==worker)return;showError('The timeline calculation could not finish. Submit your details again to retry.');active.terminate();worker=null;};
 active.postMessage({input:{date:input.date,time:input.time,offset:input.offset,lat:input.lat,lon:input.lon},asOf:today.toISOString(),forecastStart:input.forecastStart+'T00:00:00Z',location});
 }catch{showError('This browser could not start the timeline calculation.');}
}
function showError(message){$('#life-progress').hidden=false;$('#life-progress').textContent=message;}
function status(e){return reviews[e.id]?.verdict;}
function updateSummary(){
 const s=reviewSummary(report.events,reviews);
 $('#life-summary').innerHTML=[['Matches',s.matches],['Doesn’t match',s.misses],['Not sure',s.unsure],['Not reviewed',s.unreviewed]].map(([name,n])=>`<div><strong>${n}</strong><span>${name}</span></div>`).join('');
 $('#life-review-progress').textContent=`${s.total-s.unreviewed} of ${s.total} reviewed. This is your assessment, not a measured accuracy score.`;
}
const periodLabels={saturn:'Shani transits',mahadasha:'Mahadasha',antardasha:'Antardasha'};
const visiblePeriodLanes=()=>periodFilters.filter(filter=>filter.checked).map(filter=>filter.dataset.periodLane);
const periodTitle=period=>period.kind==='mahadasha'? `${period.maha} Mahadasha`
 : period.kind==='antardasha'?`${period.maha} Mahadasha · ${period.bhukti} Antardasha`:period.label;

function stripStyle({left,right,continuesBefore,continuesAfter}){
 return `class="calendar-strip ${continuesBefore?'continues-before':''} ${continuesAfter?'continues-after':''}" style="--left:${left}%;--right:${100-right}%"`;
}

function renderPeriodTrack({lane,segments},year,row){
 const strips=segments.map(({period,segment})=>{
  const title=`${periodTitle(period)} · ${range(period)}`;
  return `<button type="button" ${stripStyle(segment)} data-kind="${period.kind}" data-period="${period.id}" data-year="${year}" aria-pressed="${selected===period.id}" aria-label="${escape(title)}" title="${escape(title)}"><span>${escape(period.label)}</span></button>`;
 });
 return `<div class="calendar-track" style="grid-row:${row}" role="group" aria-label="${periodLabels[lane]}">${strips.join('')}</div>`;
}

function signalBadge(signal){
 return signal?`<span class="calendar-signal-badge" data-level="${escape(signal.level)}">${escape(signal.level)}</span>`:'';
}

function renderEventButton({event,past,signal},year,segment){
 const attr=past?'data-event':'data-future';
 const kind=past?'past-event':event.kind==='watch'?'caution-window':event.era==='past'?'historical-window':'positive-window';
 const title=`${past?'Past candidate':event.era==='past'?'Past window':'Future candidate'}: ${event.label}${signal?` · ${signal.level} signal`:''}, ${range(event)}${past?', '+(states[status(event)]||'Not reviewed'):''}`;
 const strength=event.strength&&!signal?` ${event.strength}`:'';
 const rank=event.rank?` · #${event.rank}${strength}`:strength?` ·${strength}`:'';
 const style=segment?stripStyle(segment):`class="${past?'past-event':'forecast-event'} ${kind} ${selected===event.id?'active':''}"`;
 const label=escape(event.label+rank);
 const content=segment?`${signalBadge(signal)}<span>${label}</span>`:`${signalBadge(signal)}${label}<small>${escape(range(event))}</small>`;
 const signalData=signal?`data-signal-type="${signal.category}" data-signal-level="${escape(signal.level)}"`:'';
 return `<button type="button" ${style} data-kind="${kind}" ${signalData} ${attr}="${escape(event.id)}" data-year="${year}" aria-pressed="${selected===event.id}" aria-label="${escape(title)}" title="${escape(title)}">${content}</button>`;
}

function renderEventTracks(lanes,year,firstMonth,lastMonth){
 return lanes.flatMap(lane=>{
  const strips=lane.flatMap(entry=>{
   const segment=periodSegment(entry.event,year,firstMonth,lastMonth);
   return segment?[renderEventButton(entry,year,segment)]:[];
  });
  return strips.length?[strips.join('')]:[];
 });
}

function drawCalendar(){
 const ranked=[...(futureReport?.events||[]),...(windowsReport?.events||[])];
 const bounds=calendarBounds([...report.events,...ranked],futureReport,report.asOf);
 $('#life-timeline').hidden=false;
 if(!bounds){$('#life-timeline').innerHTML='<p class="empty">No dated reading is available.</p>';return;}
 const {startYear:first,startMonth:firstMonth,endYear:last,endMonth:lastMonth}=bounds;
 $('#calendar-range').textContent=`${date(bounds.first)} → ${date(new Date(+bounds.last-1))}`;
 const byMonth=new Map(),multiMonth=[];
 const visibleLanes=visiblePeriodLanes();
 const allEntries=[...report.events.map(event=>({event,past:true})),...ranked.map(event=>({event,past:false}))]
  .map(entry=>({...entry,signal:calendarSignal(entry.event)}));
 const category=categoryFilter.value,level=levelFilter.value;
 const filtered=Boolean(category||level);
 const items=filterCalendarEvents(allEntries,{category,level});
 $('#calendar-signal-status').textContent=filtered
  ? items.length?`${items.length} matching event window${items.length===1?'':'s'}.`:'No event windows match these filters.'
  : '';
 const selectedPeriod=periods.find(period=>period.id===selected);
 if((selectedPeriod&&!visibleLanes.includes(selectedPeriod.lane))||
    (allEntries.some(({event})=>event.id===selected)&&!items.some(({event})=>event.id===selected))){
  closeDrawer(true);
  selected=null;
  selectedYear=null;
  $('#future-detail').hidden=true;
  document.querySelectorAll('[data-card]').forEach(card=>{card.hidden=true;});
  $('#timeline-prompt').hidden=false;
 }
 for(const entry of items){
  const {event}=entry;
  if(spansMonths(event)){multiMonth.push(entry);continue;}
  const start=new Date(event.start);
  const key=`${start.getUTCFullYear()}-${start.getUTCMonth()}`;
  byMonth.set(key,[...(byMonth.get(key)||[]),entry]);
 }
 const eventLanes=scheduleEventStrips(multiMonth);
 const monthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const years=calendarYears(bounds,filtered?items.map(entry=>entry.event):undefined);
 $('#life-timeline').hidden=years.length===0;
 $('#life-timeline').innerHTML=years.map(year=>{
  const rowStart=year===first?firstMonth:0;
  const rowEnd=year===last?lastMonth:11;
  const months=monthNames.map((name,m)=>{
   if(m<rowStart||m>rowEnd)return '<div class="calendar-month outside-calendar" aria-hidden="true"></div>';
   const entries=byMonth.get(`${year}-${m}`)||[];
   const past=entries.some(entry=>entry.past),future=entries.some(entry=>!entry.past);
   return `<div class="calendar-month ${past?'has-events':''} ${future?'has-forecast':''}"><span>${name}</span>${entries.map(entry=>renderEventButton(entry,year)).join('')}</div>`;
  });
  const availablePeriods=calendarPeriodTracks(periods,visibleLanes,year,rowStart,rowEnd);
  const eventTracks=renderEventTracks(eventLanes,year,rowStart,rowEnd);
  const firstEventRow=2+availablePeriods.length;
  const eventRows=eventTracks.map((track,index)=>`<div class="calendar-track calendar-event-track" style="grid-row:${firstEventRow+index}" role="group" aria-label="Event windows">${track}</div>`).join('');
  const labels=availablePeriods.map(({lane},index)=>`<span style="grid-row:${index+2}">${periodLabels[lane]}</span>`).join('');
  const periodRows=availablePeriods.map((track,index)=>renderPeriodTrack(track,year,index+2)).join('');
  const eventLabel=eventTracks.length?`<span style="grid-row:${firstEventRow}">Events</span>`:'';
  return `<section class="calendar-year" aria-label="${year}"><div class="calendar-year-labels"><strong>${year}</strong>${labels}${eventLabel}</div><div class="calendar-year-grid"><div class="calendar-months">${months.join('')}</div>${periodRows}${eventRows}</div></section>`;
 }).join('');
 const periodLegend=[
  ['saturn','sade-sati','Shani Sade Sati'],
  ['saturn','dhaiya','Shani Dhaiya'],
  ['mahadasha','mahadasha','Mahadasha'],
  ['antardasha','antardasha','Antardasha']
 ].filter(([lane])=>visibleLanes.includes(lane))
  .map(([,style,label])=>`<span class="calendar-legend ${style}">● ${label}</span>`).join('');
 $('#life-event-key').innerHTML='<span class="calendar-legend past">● Past candidate</span><span class="calendar-legend future">● Positive window</span><span class="calendar-legend caution">● Watch out</span><span class="calendar-legend historical">● Past ranked window</span>'+periodLegend;
}

for(const filter of [categoryFilter,levelFilter,...periodFilters]){
 filter.addEventListener('change',()=>{if(report)drawCalendar();});
}

function render(){
 $('#life-count-title').textContent=`Your timeline · ${report.events.length} past candidates, ${futureReport?.events.length||0} future turning points, ${windowsReport?.events.length||0} life and travel windows.`;
 $('#life-note').textContent=`${isExample?'Example profile · ':''}Select a strip for its dates. Job and marriage strength reflects agreement between the chart signals.`;
 $('#life-shortfall').textContent=report.events.length<10?'The top ten distinct claims are shown when available. Exploratory entries have weaker support; mark them as misses if they did not happen.':'';
 $('#life-cards').innerHTML=report.events.map((e,i)=>`<article class="life-card ${selected===e.id?'selected':''}" id="life-card-${e.id}" data-card="${e.id}" ${selected===e.id?'':'hidden'}><div class="life-card-top"><span class="event-number">${String(i+1).padStart(2,'0')}</span><span class="eyebrow">${escape(e.label)} · AGE ${e.age}</span><span class="review-badge" data-badge="${e.id}">${states[status(e)]||'Not reviewed'}</span></div><p class="life-date">${escape(range(e))} · ${signalBadge(calendarSignal(e))}${e.tier==='stronger'?'Stronger Tajika match':'Exploratory Tajika match'}</p><p class="kp-status">KP timing (partial): ${e.kp.status==='supports'?'supports this event type':e.kp.status==='mixed'?'mixed':'no support'} · ${e.kp.period.maha}/${e.kp.period.bhukti}</p><h3>${escape(e.title)}</h3><p>${escape(e.detail)}</p><div class="match-definition"><strong>Match criteria</strong><p>${escape(e.check)} The event must fall inside the dates above.</p></div><fieldset class="review-options"><legend>Did this happen?</legend>${Object.entries(states).map(([value,label])=>`<button type="button" data-verdict="${value}" data-id="${e.id}" aria-pressed="${status(e)===value}">${label}</button>`).join('')}<button type="button" data-clear="${e.id}" class="clear-review">Clear</button></fieldset><label class="event-note-label">What actually happened? <span>optional, kept in this tab</span><textarea data-note="${e.id}" maxlength="1000" rows="2" placeholder="Event, approximate date, and what matched or did not match">${escape(reviews[e.id]?.note||'')}</textarea></label></article>`).join('');
 const futureEvent=[...(futureReport?.events||[]),...(windowsReport?.events||[])].find(e=>e.id===selected);
 const period=periods.find(period=>period.id===selected);
 if(futureEvent)renderFuture(futureEvent);
 else if(period)renderPeriod(period);
 else $('#future-detail').hidden=true;
 $('#timeline-prompt').hidden=selected!==null;
 renderDashboard();renderHeadlines();updateSummary();drawCalendar();
}
function renderDashboard(){
 if(!futureReport||!windowsReport)return;
 const summary=buildDashboard(futureReport,windowsReport),pill=(label,value,detail)=>`<div class="dashboard-pill"><span>${escape(label)}</span><strong>${escape(value)}</strong><small>${escape(detail)}</small></div>`;
 const year=e=>new Date(e.start).getUTCFullYear();
 $('#dashboard-pills').innerHTML=[
  pill('Child-related windows',String(summary.children.length),'Ranked timing windows'),
  pill('Marriage timing hypothesis',summary.marriage?String(year(summary.marriage)):'No selected window',summary.marriage?`${date(summary.marriage.start)} – ${date(new Date(+summary.marriage.end-1))} · unvalidated`:'The current rules found none'),
  pill('Career stability theme',summary.stability?String(summary.stability.year):'No signal','Highest combined career and money return'),
  pill('Income rise window',summary.income?String(year(summary.income)):'No selected window',summary.income?'Top-ranked window in its category':'The current rules found none'),
  pill('Business start window',summary.business?String(year(summary.business)):'No selected window',summary.business?'Top-ranked window in its category':'The current rules found none')
 ].join('');
 $('#income-chart').innerHTML=lineChart(summary.series,'income','Income opportunity signal');
 $('#health-chart').innerHTML=lineChart(summary.series,'wellbeing','Health theme signal');
 $('#insight-dashboard').hidden=false;
}
function renderHeadlines(){
 if(!futureReport)return;
 $('#forecast-range').textContent=`${date(futureReport.from)} – ${date(new Date(+futureReport.to-1))}`;
 $('#reading-note').textContent=`${isExample?'Example profile · ':''}Selected major turning points, not a monthly forecast. Astrological hypotheses, not established facts.`;
 $('#headlines').innerHTML=futureReport.headlines.length?futureReport.headlines.map((event,i)=>`<article class="headline"><span class="headline-number">${String(i+1).padStart(2,'0')}</span><div><div class="headline-meta"><span class="${event.kind==='watch'?'watch-tag':'good-tag'}">${event.kind==='watch'?'WATCH OUT':'GOOD THINGS'}</span><span>${escape(event.label)}</span></div><h3>${escape(event.title)}</h3><p>${escape(event.detail)}</p><p class="kp-status">KP timing (partial): ${escape(event.kp.status)}</p></div><span class="headline-date">${escape(range(event))}</span></article>`).join(''):'<p class="empty">No major turning point cleared the current signal threshold. The ten-year span is still shown below.</p>';
}
function renderFuture(event){
 const detail=$('#future-detail');detail.hidden=false;
 const signal=calendarSignal(event);
 if(!event.kp){
  detail.innerHTML=`<article class="month-card"><span class="eyebrow">${escape(event.strength)} · ${event.era==='past'?'Past window':'Future window'}</span><h3>${escape(event.title)}</h3><p class="month-date">${escape(range(event))}</p><p>${escape(event.detail)} Signal strength describes agreement between charts. Evidence can come from different solar months in a combined window.</p><ul>${event.evidence.map(item=>`<li>${escape(item)}</li>`).join('')}</ul></article>`;
  return;
 }
 const milestoneEvidence=event.check&&Array.isArray(event.evidence)&&typeof event.evidence[0]==='string'
  ? `<ul>${event.evidence.map(item=>`<li>${escape(item)}</li>`).join('')}</ul>` : '';
 detail.innerHTML=`<article class="month-card"><div class="month-top"><span class="eyebrow">${event.kind==='watch'?'Caution · ':''}${escape(event.label)} · ${signal?`${signalBadge(signal)}${event.rank?`Rank ${event.rank}`:''}`:event.rank?`#${event.rank} · ${escape(event.strength)} relative signal`:event.strength?escape(event.strength)+' signal':event.tier==='stronger'?'Stronger Tajika match':'Exploratory Tajika match'}</span></div><h3>${escape(event.title)}</h3><p class="month-date">${escape(range(event))}</p><p>${escape(event.detail)}</p>${milestoneEvidence}<p class="kp-status">KP timing (partial): ${event.kp.status==='supports'?'supports this event type':event.kp.status==='mixed'?'mixed':'no supporting period'} · ${escape(event.kp.period.maha)}/${escape(event.kp.period.bhukti)}</p><div class="match-definition"><strong>What this would mean</strong><p>${escape(event.check||'This is a relative astrological window, not a confirmed outcome or exact date.')}</p></div>${event.rank?`<p class="kp-status">Rank ${event.rank} within ${escape(event.label.toLowerCase())} · ${event.era==='past'?'Past hypothesis':'Future hypothesis'} · Relative signal ${event.score.toFixed(1)}. ${escape(event.signalSummary||'')}</p>`:''}</article>`;
}
function renderPeriod(period){
 const detail=$('#future-detail');
 detail.hidden=false;
 const {kind,moonSign,phases}=period;
 const summary=phases
  ? `Saturn’s sidereal transit relative to your natal Moon in ${moonSign}. Retrograde crossings can change the phase or interrupt the period.`
  : 'Vimshottari timing from your natal Moon using the app’s approximate Lahiri calculation.';
 const breakdown=phases?.map(phase=>`<li>${escape(phase.phase)} · Saturn in ${escape(phase.sign)} · ${escape(range(phase))}</li>`).join('');
 detail.innerHTML=`<article class="month-card period-detail"><span class="eyebrow">${escape(kind==='sade-sati'||kind==='dhaiya'?'Shani transit':'Vimshottari dasha')}</span><h3>${escape(periodTitle(period))}</h3><p class="month-date">${escape(range(period))}</p><p>${escape(summary)}</p>${breakdown?`<ul>${breakdown}</ul>`:''}</article>`;
}
function revealSelection(target){
 $('#timeline-prompt').hidden=true;
 document.querySelectorAll('[data-card]').forEach(el=>{el.hidden=el.dataset.card!==selected;el.classList.toggle('selected',el.dataset.card===selected);});
 if(target==='past')$('#future-detail').hidden=true;
 drawCalendar();
 const detail=target==='past'?document.getElementById('life-card-'+selected):$('#future-detail');
 if(matchMedia('(max-width:760px)').matches){openDrawer(detail,target);return;}
 detail.setAttribute('tabindex','-1');detail.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});detail.focus({preventScroll:true});
}
function openDrawer(detail,target){
 const dialog=$('#mobile-detail');
 clearTimeout(drawerTimer);
 if(!dialog.open){drawerScroll=window.scrollY;dialog.showModal();}
 $('#drawer-title').textContent=target==='past'?'Past prediction':'Calendar window';
 const article=detail.matches('article')?detail:detail.querySelector('article');
 if(!article)return;
 $('#drawer-content').replaceChildren(article.cloneNode(true));
 requestAnimationFrame(()=>dialog.classList.add('is-visible'));
 $('#drawer-close').focus({preventScroll:true});
}
function closeDrawer(immediate=false){
 const dialog=$('#mobile-detail');if(!dialog.open)return;
 clearTimeout(drawerTimer);dialog.classList.remove('is-visible');
 const finish=()=>{dialog.close();$('#drawer-content').replaceChildren();if(!immediate){
  const year=`[data-year="${selectedYear}"]`;
 const opener=document.querySelector(`[data-future="${selected}"]${year}, [data-event="${selected}"]${year}, [data-period="${selected}"]${year}`);
  opener?.focus({preventScroll:true});window.scrollTo({top:drawerScroll,behavior:'instant'});
 }};
 if(immediate||matchMedia('(prefers-reduced-motion: reduce)').matches)finish();
 else drawerTimer=setTimeout(finish,240);
}
$('#drawer-close').addEventListener('click',()=>closeDrawer());
$('#mobile-detail').addEventListener('cancel',e=>{e.preventDefault();closeDrawer();});
$('#mobile-detail').addEventListener('click',e=>{if(e.target.id==='mobile-detail')closeDrawer();});
matchMedia('(max-width:760px)').addEventListener('change',e=>{if(!e.matches)closeDrawer(true);});
function choose(id){selected=id;revealSelection('past');}
function chooseFuture(id){const event=[...(futureReport?.events||[]),...(windowsReport?.events||[])].find(e=>e.id===id);if(!event)return;selected=id;renderFuture(event);revealSelection('future');}
$('#life-timeline').addEventListener('click',e=>{
 const past=e.target.closest('[data-event]');
 const future=e.target.closest('[data-future]');
 const strip=e.target.closest('[data-period]');
 if(past||future)selectedYear=(past||future).dataset.year;
 if(past)choose(past.dataset.event);
 else if(future)chooseFuture(future.dataset.future);
 else if(strip){
  const period=periods.find(period=>period.id===strip.dataset.period);
  if(!period)return;
  selected=period.id;
  selectedYear=strip.dataset.year;
  renderPeriod(period);
  revealSelection('period');
 }
});
function reviewClick(e){
 const button=e.target.closest('[data-verdict],[data-clear]');if(!button)return;
 const id=button.dataset.id||button.dataset.clear,existing=reviews[id]||{};
 const verdict=button.dataset.verdict;
 reviews[id]={...existing,verdict};
 document.querySelectorAll(`[data-card="${id}"]`).forEach(card=>{
  card.querySelectorAll('[data-verdict]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.verdict===verdict)));
  card.querySelector('[data-badge]').textContent=states[verdict]||'Not reviewed';
 });
 selected=id;updateSummary();drawCalendar();document.querySelectorAll('[data-card]').forEach(el=>el.classList.toggle('selected',el.dataset.card===id));
}
function reviewInput(e){if(!e.target.matches('[data-note]'))return;const id=e.target.dataset.note;reviews[id]={...reviews[id],note:e.target.value};document.querySelectorAll(`[data-note="${id}"]`).forEach(note=>{if(note!==e.target)note.value=e.target.value;});}
for(const container of [$('#life-cards'),$('#drawer-content')]){container.addEventListener('click',reviewClick);container.addEventListener('input',reviewInput);}
$('#life-export').addEventListener('click',()=>{if(!report)return;const output={...report,exportedAt:new Date().toISOString(),reviews,summary:reviewSummary(report.events,reviews)};const url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='vedik-life-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});

$('#audit-download').addEventListener('click',()=>{if(!futureReport)return;const url=URL.createObjectURL(new Blob([JSON.stringify({...futureReport,lifeWindows:windowsReport,calendarPeriods:periods},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='vedik-ten-year-calculations.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
