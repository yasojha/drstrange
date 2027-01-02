import {reviewSummary} from './history.js';
import {calendarAgeLabel,calendarBounds,calendarPeriodTracks,calendarYears,groupRelocationWindows,periodSegment,scheduleEventStrips,spansMonths,visiblePeriodRange} from './timeline.js';
import {buildDashboard,buildAdultDashboard,lineChart} from './dashboard.js';
import {withinReviewRange} from './life-horizons.js';
import {renderMaraka} from './maraka-view.js';
import {calendarFlag,calendarSignal,calendarFilterKey,defaultCalendarFilters,defaultCalendarLevel,filterCalendarEvents,flagLabels} from './calendar-signals.js';
import {calendarIcon} from './calendar-icons.js';
import {classicalYogaDefinitions} from './classical-yogas.js';
import {setupCalendarPreview} from './calendar-preview.js';
const $=s=>document.querySelector(s);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const range=e=>`${date(e.start)} – ${date(new Date(+e.end-1))}`;
let worker=null,report=null,futureReport=null,windowsReport=null,reviews={},selected=null,identity=null,isExample=false;
let periods=[],selectedYear=null,profileAge=0;
const horizonFilter=$('#calendar-horizon');
const publicModeFilter=$('#public-review-mode');
let publicReview=false;
const adultMode=()=>publicReview&&publicModeFilter.value==='adult'&&!!report?.adultReview;
const activeHistoryEvents=()=>adultMode()?report.adultReview.events:report.events;
function updateReviewControls(){
 $('#public-review-panel').hidden=!publicReview;
 horizonFilter.hidden=!!adultMode();
 document.querySelector('label[for="calendar-horizon"]').hidden=!!adultMode();
}
publicModeFilter.addEventListener('change',()=>{
 if(!report||!publicReview)return;
 closeDrawer(true);selected=null;selectedYear=null;
 updateReviewControls();renderedViews.delete('workspace-overview');renderSelectedHistory();
});
let drawerTimer=null,drawerScroll=0;
let calculationTimer=null;
const separateHistoryCards=['insight-dashboard','unified-headlines','maraka-panel'];
const historyStatus=new Map();
for(const id of separateHistoryCards){
 const card=$('#'+id),status=document.createElement('p');
 status.className='history-card-status muted';status.setAttribute('role','status');card.append(status);historyStatus.set(id,status);
}
function showHistoryWaiting(message){
 for(const [id,status] of historyStatus){
  const card=$('#'+id);card.hidden=false;card.classList.add('history-waiting');status.textContent=message;
 }
}
function showHistoryReady(id){const card=$('#'+id);card.classList.remove('history-waiting');card.hidden=false;}
let renderedViews=new Set();
function renderSelectedHistory(){
 if(!report)return;
 const id=document.body.dataset.workspaceView;
 if(renderedViews.has(id))return;
 if(id==='workspace-overview'){
  // The three panels share the same worker report and render exactly once per chart.
  renderHeadlines();showHistoryReady('unified-headlines');
  renderDashboard();showHistoryReady('insight-dashboard');
  render();
 }else if(id==='maraka-panel'){
  if(futureReport?.maraka){renderMaraka(futureReport.maraka);showHistoryReady(id);}
  else{historyStatus.get(id).textContent='No qualifying activation';}
 }else return;
 renderedViews.add(id);
}
document.addEventListener('workspace:viewchange',renderSelectedHistory);
const eventFilters=$('#calendar-event-filters');
const filterSummary=eventFilters.querySelector('summary');
const filterButtons=[...eventFilters.querySelectorAll('[data-calendar-filter]')];
const selectedFilters=new Set(defaultCalendarFilters);
const levelFilter=$('#calendar-signal-level');
const flagFilter=$('#calendar-flag');
const calendar=$('#life-timeline');
const dismissPreview=setupCalendarPreview(calendar,$('#calendar-quick-preview'));
 document.querySelector('[data-yoga-open]')?.addEventListener('click',()=>document.dispatchEvent(new document.defaultView.CustomEvent('workspace:navigate',{cancelable:true,detail:{destination:'classical-yogas'}})));
const states={match:'Matches',miss:'Doesn’t match',unsure:'Not sure'};
export function clearLifeHistory(message){
 closeDrawer(true);
 dismissPreview();
 clearTimeout(calculationTimer);
 worker?.terminate();worker=null;report=null;futureReport=null;windowsReport=null;periods=[];reviews={};selected=null;selectedYear=null;identity=null;
 $('#headlines').innerHTML='';$('#forecast-range').textContent='';renderedViews.clear();showHistoryWaiting(message);
 $('#life-content').hidden=true;$('#life-export').disabled=true;
 showError(message);
}
export function startLifeHistory(input,example,location,delay=0,isPublic=false,unknownBirthTime=false){
 const today=new Date(),key=JSON.stringify([input.date,input.time,input.offset,input.lat,input.lon,today.toISOString().slice(0,10),input.forecastStart,location,isPublic,unknownBirthTime]);isExample=example;publicReview=isPublic;
 if(key===identity&&report){closeDrawer(true);renderSelectedHistory();return;}
 if(key===identity&&worker)return;
 clearLifeHistory('Calculating your timeline…');
 identity=key;
 publicModeFilter.value=isPublic?'adult':'standard';
 updateReviewControls();
 if(delay)calculationTimer=setTimeout(calculate,delay);
 else calculate();
 function calculate(){
 try{
 worker=new Worker(new URL('./history-worker.js',import.meta.url),{type:'module'});const active=worker;
 active.onmessage=({data})=>{if(active!==worker)return;
 if(data.type==='progress')$('#life-progress').textContent=`Checking major turning points · ${data.completed} of ${data.total}`;
 if(data.type==='future-progress')$('#life-progress').textContent=`Checking future turning points · ${data.completed} of ${data.total}`;
 if(data.type==='window-progress')$('#life-progress').textContent=`Ranking life windows · ${data.completed} of ${data.total}`;
 if(data.type==='period-progress')$('#life-progress').textContent='Calculating Saturn transits and dashas…';
 if(data.type.endsWith('progress'))for(const status of historyStatus.values())status.textContent=$('#life-progress').textContent;
 if(data.type==='error'){showError(data.message);active.terminate();worker=null;}
 if(data.type==='complete'){report=data.report;futureReport=data.future;windowsReport=data.windows;periods=data.periods;profileAge=data.age;horizonFilter.value=data.horizon;publicModeFilter.querySelector('[value=adult]').disabled=!report.adultReview;if(!report.adultReview)publicModeFilter.value='standard';updateReviewControls();selected=null;$('#life-progress').hidden=true;$('#life-content').hidden=false;$('#life-export').disabled=false;renderSelectedHistory();active.terminate();worker=null;}
 };
 active.onerror=()=>{if(active!==worker)return;showError('The timeline calculation could not finish. Submit your details again to retry.');active.terminate();worker=null;};
 active.postMessage({input:{date:input.date,time:input.time,offset:input.offset,lat:input.lat,lon:input.lon},asOf:today.toISOString(),forecastStart:input.forecastStart+'T00:00:00Z',location,unknownBirthTime});
 }catch{showError('This browser could not start the timeline calculation.');}
 }
}
function showError(message){$('#life-progress').hidden=false;$('#life-progress').textContent=message;showHistoryWaiting(message);}
function status(e){return reviews[e.id]?.verdict;}
function updateSummary(){
 const s=reviewSummary(activeHistoryEvents(),reviews);
 $('#life-summary').innerHTML=[['Matches',s.matches],['Doesn’t match',s.misses],['Not sure',s.unsure],['Not reviewed',s.unreviewed]].map(([name,n])=>`<div><strong>${n}</strong><span>${name}</span></div>`).join('');
 $('#life-review-progress').textContent=`${s.total-s.unreviewed} of ${s.total} reviewed.`;
}
const periodLabels={saturn:'Saturn transits',mahadasha:'Mahadasha',antardasha:'Antardasha'};
const visiblePeriodLanes=()=>Object.keys(periodLabels).filter(lane=>selectedFilters.has(lane));
const periodTitle=period=>period.kind==='mahadasha'? `${period.maha} Mahadasha`
 : period.kind==='antardasha'?`${period.maha} Mahadasha · ${period.bhukti} Antardasha`:period.label;

function stripStyle({left,right,continuesBefore,continuesAfter}){
 return `class="calendar-strip ${continuesBefore?'continues-before':''} ${continuesAfter?'continues-after':''}" style="--left:${left}%;--right:${100-right}%"`;
}

function previewAttributes(title,metadata,detail=''){
 return `data-quick-title="${escape(title)}" data-quick-meta="${escape(metadata)}" data-quick-detail="${escape(detail)}"`;
}

function renderPeriodButton(period,year,{segment,visibleRange}){
 const name=periodTitle(period),metadata=range(period);
 const title=`${name} · ${metadata}`;
 const phase=period.phases?.find(phase=>visiblePeriodRange(phase,year,0,11));
 const detail=phase?`${phase.phase} · Saturn in ${phase.sign}`:'';
 const style=segment?stripStyle(segment):'class="calendar-period-marker"';
 const coversYear=visibleRange&&+visibleRange.start===Date.UTC(year,0,1)&&+visibleRange.end===Date.UTC(year+1,0,1);
 const label=visibleRange
  ? `<span class="calendar-period-copy"><strong>${escape(name)}</strong><small>${coversYear?'Entire year':escape(range(visibleRange))}</small></span>`
  : `<span class="calendar-item-copy">${escape(period.label)}</span>`;
 return `<button type="button" ${style} data-kind="${period.kind}" data-period="${period.id}" data-year="${year}" ${previewAttributes(name,metadata,detail)} aria-pressed="${selected===period.id}" aria-label="${escape(title)}" title="${escape(title)}">${calendarIcon(period.kind)}${label}</button>`;
}

function renderPeriodTrack({lane,segments},year,row){
 const strips=segments.map(({period,segment})=>renderPeriodButton(period,year,{segment}));
 return `<div class="calendar-track" style="grid-row:${row}" role="group" aria-label="${periodLabels[lane]}">${strips.join('')}</div>`;
}

function renderMobilePeriods(tracks,year,firstMonth,lastMonth){
 const buttons=tracks.flatMap(({segments})=>segments.map(({period})=>
  renderPeriodButton(period,year,{visibleRange:visiblePeriodRange(period,year,firstMonth,lastMonth)})
 ));
 return buttons.length?`<div class="calendar-mobile-periods" role="group" aria-label="Astrology periods">${buttons.join('')}</div>`:'';
}

function signalBadge(signal){
 return signal?`<span class="calendar-signal-badge" data-level="${escape(signal.level)}">${escape(signal.level)}</span>`:'';
}

function flagBadge(event){
 const flag=calendarFlag(event);
 return `<span class="calendar-flag" data-flag="${flag}">${flagLabels[flag]}</span>`;
}

function returnEvidence(event){
 const evidence=event.evidence;
 if(!evidence?.annual?.length||!evidence?.monthly?.length)return '';
 const items=[...new Set([
  ...evidence.annual.map(({reason})=>`Annual: ${reason}`),
  ...evidence.monthly.map(({reason})=>`Solar month: ${reason}`)
 ])];
 return `<details class="return-evidence"><summary>Annual and monthly evidence</summary><ul>${items.map(reason=>`<li>${escape(reason)}</li>`).join('')}</ul></details>`;
}

const marriageGapLabel=event=>event.nextWindowAfterGap
 ? `Long gap before the next identified window · ${date(event.nextWindowAfterGap)}`:'';
function marriageGapNote(event){
 const label=marriageGapLabel(event);
 return label?`<p class="marriage-gap-note"><span aria-hidden="true">⚠️</span> <strong>${escape(label)}</strong> <span>Consider opportunities when personally ready; this is not a deadline.</span></p>`:'';
}
// Summary links identify an existing calculated event, never a synthetic label.
function overviewWindowLink(event,{primary=false}={}){
 const level=calendarSignal(event);
 return `<button type="button" class="overview-window-link${primary?' overview-window-primary':''}" data-overview-event="${escape(event.id)}" title="Show in calendar">${primary?`<strong>${new Date(event.start).getUTCFullYear()}</strong>`:''}<span>${escape(range(event))}</span><span>Age ${event.age}</span> ${signalBadge(level)}<span>Score ${event.score.toFixed(1)}</span></button>`;
}
function windowPill(label,events){
 const [event,...rest]=events??[];
 if(!event)return `<div class="dashboard-pill"><span>${escape(label)}</span><strong>No selected window</strong><small>The current rules found none</small></div>`;
 return `<div class="dashboard-pill life-window-pill"><span>${escape(label)}</span>${overviewWindowLink(event,{primary:true})}${marriageGapNote(event)}${rest.length?`<details class="life-window-list"><summary>More windows (${rest.length})</summary><ul>${rest.map(e=>`<li>${overviewWindowLink(e)}${marriageGapNote(e)}</li>`).join('')}</ul></details>`:''}</div>`;
}

function renderEventButton({event,past,signal,primaryEvent,related},year,segment){
 const attr=past?'data-event':'data-future';
 const flag=calendarFlag(event);
 const relatedCount=related?` · +${related.length}`:'';
 const era=past?'Past candidate':event.era==='past'?'Past window':'Future candidate';
 const level=signal?.level??event.strength;
 const dates=range(primaryEvent??event);
 const gap=marriageGapLabel(event);
 const metadata=[dates,flagLabels[flag],level,era,past&&(states[status(event)]||'Not reviewed'),gap].filter(Boolean).join(' · ');
 const title=`${event.label}${relatedCount} · ${metadata}`;
 const strength=event.strength&&!signal?` ${event.strength}`:'';
 const rank=event.rank?` · #${event.rank}${strength}`:strength?` ·${strength}`:'';
 const style=segment?stripStyle(segment):`class="${past?'past-event':'forecast-event'} ${selected===event.id?'active':''}"`;
 const label=escape(event.label+rank+relatedCount);
 const content=segment?`<span class="calendar-item-copy">${label}</span>`:`<span class="calendar-item-copy">${label}<small>${escape(dates)}</small></span>`;
 const icon=calendarIcon(event.type??event.ruleId,event.kind==='watch');
 const previewDetail=[event.title,...(related??[]).map(({event})=>event.label),gap?'Consider opportunities when personally ready; this is not a deadline.':''].filter(Boolean).join(' · ');
 const signalData=signal?`data-signal-type="${signal.category}" data-signal-level="${escape(signal.level)}"`:'';
 return `<button type="button" ${style} data-flag="${flag}" ${signalData} ${attr}="${escape(event.id)}" data-year="${year}" ${previewAttributes(event.label,metadata,previewDetail)} aria-pressed="${selected===event.id}" aria-label="${escape(title)}" title="${escape(title)}">${icon}${gap?'<span class="calendar-gap-marker" aria-hidden="true">⚠️</span>':''}${signalBadge(signal)}${content}</button>`;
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
 dismissPreview();
 const adult=adultMode(),review=report.adultReview,pastEvents=activeHistoryEvents();
 const view=adult?{from:review.from,to:review.to,events:windowsReport.events.filter(e=>e.era==='past'&&withinReviewRange(e,review))}:windowsReport.calendarViews[horizonFilter.value];
 const ranked=adult?view.events:[...(futureReport?.events||[]).filter(event=>event.start<view.to).map(event=>event.end>view.to?{...event,end:view.to}:event),...view.events];
 const bounds=calendarBounds([...pastEvents,...ranked],{from:adult?review.from:report.birth,to:view.to},report.asOf);
 $('#life-count-title').textContent=adult?`Adult-life review · ${pastEvents.length} past candidates, ${view.events.length} life and travel windows.`:`Your timeline · ${pastEvents.length} past candidates, ${ranked.length-view.events.length} future turning points, ${view.events.length} life and travel windows.`;
 calendar.hidden=false;
 if(!bounds){calendar.innerHTML='<p class="empty">No dated reading is available.</p>';return;}
 const {startYear:first,startMonth:firstMonth,endYear:last,endMonth:lastMonth}=bounds;
 $('#calendar-range').textContent=`${date(bounds.first)} → ${date(new Date(+bounds.last-1))}`;
 const byMonth=new Map(),multiMonth=[];
 const visibleLanes=visiblePeriodLanes();
 const allEntries=[...pastEvents.map(event=>({event,past:true})),...ranked.map(event=>({event,past:false}))]
  .map(entry=>({...entry,signal:calendarSignal(entry.event)}));
 const level=levelFilter.value;
 const flag=flagFilter.value;
 const filtered=flag||level!==defaultCalendarLevel||selectedFilters.size!==defaultCalendarFilters.length||
  defaultCalendarFilters.some(filter=>!selectedFilters.has(filter));
 const items=groupRelocationWindows(filterCalendarEvents(allEntries,selectedFilters,level,flag));
 const visiblePeriods=periods.filter(period=>visibleLanes.includes(period.lane)&&period.start<bounds.last&&period.end>bounds.first)
  .map(period=>adult?{...period,start:new Date(Math.max(+period.start,+bounds.first)),end:new Date(Math.min(+period.end,+bounds.last))}:period);
 const matching=items.length+visiblePeriods.length;
 $('#calendar-signal-status').textContent=filtered||!matching
  ? matching?`${matching} matching calendar ${matching===1?'entry':'entries'}.`:'No calendar entries match these filters.'
  : '';
 const selectedPeriod=periods.find(period=>period.id===selected);
 const selectedEntry=allEntries.find(({event})=>event.id===selected);
 const visibleEntry=items.find(({event})=>event.id===selected);
 if((selectedPeriod&&!visiblePeriods.some(period=>period.id===selectedPeriod.id))||
    (selected&&!selectedPeriod&&!visibleEntry)){
  closeDrawer(true);
  selected=null;
  selectedYear=null;
  $('#future-detail').hidden=true;
  document.querySelectorAll('[data-card]').forEach(card=>{card.hidden=true;});
  $('#timeline-prompt').hidden=false;
 }else if(visibleEntry&&!visibleEntry.past)renderFuture(selectedEntry.event,visibleEntry.related);
 for(const entry of items){
  const {event}=entry;
  if(spansMonths(event)){multiMonth.push(entry);continue;}
  const start=new Date(event.start);
  const key=`${start.getUTCFullYear()}-${start.getUTCMonth()}`;
  byMonth.set(key,[...(byMonth.get(key)||[]),entry]);
 }
 const eventLanes=scheduleEventStrips(multiMonth);
 const monthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const years=calendarYears(bounds,[...items.map(entry=>entry.event),...visiblePeriods]);
 calendar.hidden=years.length===0;
 calendar.innerHTML=years.map(year=>{
  const rowStart=year===first?firstMonth:0;
  const rowEnd=year===last?lastMonth:11;
  const availablePeriods=calendarPeriodTracks(visiblePeriods,visibleLanes,year,rowStart,rowEnd);
  const mobileMarkers=new Map();
  function addMarker(event,markup){
   const month=new Date(Math.max(+event.start,Date.UTC(year,rowStart,1))).getUTCMonth();
   mobileMarkers.set(month,[...(mobileMarkers.get(month)??[]),markup]);
  }
  for(const entry of multiMonth){
   if(!periodSegment(entry.event,year,rowStart,rowEnd))continue;
   const primary=entry.primaryEvent;
   const event=primary&&periodSegment(primary,year,rowStart,rowEnd)?primary:entry.event;
   addMarker(event,renderEventButton(entry,year));
  }
  const months=monthNames.map((name,m)=>{
   if(m<rowStart||m>rowEnd)return '<div class="calendar-month outside-calendar" aria-hidden="true"></div>';
   const entries=byMonth.get(`${year}-${m}`)||[];
   const markers=mobileMarkers.get(m)?.join('')??'';
   return `<div class="calendar-month"><span>${name}</span>${entries.map(entry=>renderEventButton(entry,year)).join('')}${markers?`<div class="calendar-mobile-markers">${markers}</div>`:''}</div>`;
  });
  const eventTracks=renderEventTracks(eventLanes,year,rowStart,rowEnd);
  const firstEventRow=2+availablePeriods.length;
  const eventRows=eventTracks.map((track,index)=>`<div class="calendar-track calendar-event-track" style="grid-row:${firstEventRow+index}" role="group" aria-label="Event windows">${track}</div>`).join('');
  const labels=availablePeriods.map(({lane},index)=>`<span style="grid-row:${index+2}">${periodLabels[lane]}</span>`).join('');
  const mobilePeriods=renderMobilePeriods(availablePeriods,year,rowStart,rowEnd);
  const periodRows=availablePeriods.map((track,index)=>renderPeriodTrack(track,year,index+2)).join('');
  const eventLabel=eventTracks.length?`<span style="grid-row:${firstEventRow}">Events</span>`:'';
  return `<section class="calendar-year" aria-label="${year}"><div class="calendar-year-labels"><strong>${year}<small class="calendar-year-age">${calendarAgeLabel(report.birth,year,bounds)}</small></strong>${labels}${eventLabel}</div><div class="calendar-year-grid"><div class="calendar-months">${months.join('')}</div>${mobilePeriods}${periodRows}${eventRows}</div></section>`;
 }).join('');
 for(const button of document.querySelectorAll('button[data-overview-event]')){
  if(button.dataset.overviewEvent===selected)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
 }
 const periodLegend=[
  ['saturn','sade-sati','Shani Sade Sati'],
  ['saturn','dhaiya','Shani Dhaiya'],
  ['mahadasha','mahadasha','Mahadasha'],
  ['antardasha','antardasha','Antardasha']
 ].filter(([lane])=>visibleLanes.includes(lane))
  .map(([,style,label])=>`<span class="calendar-legend ${style}">● ${label}</span>`).join('');
 $('#life-event-key').innerHTML=Object.entries(flagLabels).map(([flag,label])=>
  `<span class="calendar-flag" data-flag="${flag}">${label}</span>`
 ).join('')+periodLegend;
}

function updateFilterButtons(){
 for(const button of filterButtons)button.setAttribute('aria-pressed',String(selectedFilters.has(button.dataset.calendarFilter)));
 $('#calendar-filter-count').textContent=`${selectedFilters.size} selected`;
}

updateFilterButtons();
eventFilters.addEventListener('click',event=>{
 const button=event.target.closest('[data-calendar-filter]');
 if(!button)return;
 const filter=button.dataset.calendarFilter;
 if(selectedFilters.has(filter))selectedFilters.delete(filter);
 else selectedFilters.add(filter);
 updateFilterButtons();
 if(report)drawCalendar();
});
for(const filter of [levelFilter,flagFilter,horizonFilter])filter.addEventListener('change',()=>{if(report)drawCalendar();});
eventFilters.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||!eventFilters.open)return;
 event.preventDefault();
 eventFilters.open=false;
 filterSummary.focus();
});
document.addEventListener('click',event=>{
 if(eventFilters.open&&!eventFilters.contains(event.target))eventFilters.open=false;
});

function render(){
 $('#life-note').textContent=`${isExample?'Example profile · ':''}Select a strip for its dates. Color describes the type of event. Strength reflects agreement between the chart signals.`;
 $('#life-shortfall').textContent=!adultMode()&&profileAge<12?'Past turning-point review starts at age 12; childhood calendar windows are calculated separately.':activeHistoryEvents().length<10?'The top ten distinct claims are shown when available. Exploratory entries have weaker support; mark them as misses if they did not happen.':'';
 $('#life-cards').innerHTML=activeHistoryEvents().map((e,i)=>`<article class="life-card ${selected===e.id?'selected':''}" id="life-card-${e.id}" data-card="${e.id}" ${selected===e.id?'':'hidden'}><div class="life-card-top"><span class="event-number">${String(i+1).padStart(2,'0')}</span><span class="eyebrow">${escape(e.label)} · AGE ${e.age}</span><span class="review-badge" data-badge="${e.id}">${states[status(e)]||'Not reviewed'}</span></div><p class="life-date">${escape(range(e))} · ${flagBadge(e)} ${signalBadge(calendarSignal(e))} ${e.tier==='stronger'?'Stronger Tajika match':'Exploratory Tajika match'}</p><p class="kp-status">KP timing (partial): ${e.kp.status==='supports'?'supports this event type':e.kp.status==='mixed'?'mixed':'no support'} · ${e.kp.period.maha}/${e.kp.period.bhukti}</p><h3>${escape(e.title)}</h3><p>${escape(e.detail)}</p>${returnEvidence(e)}<div class="match-definition"><strong>Match criteria</strong><p>${escape(e.check)} The event must fall inside the dates above.</p></div><fieldset class="review-options"><legend>Did this happen?</legend>${Object.entries(states).map(([value,label])=>`<button type="button" data-verdict="${value}" data-id="${e.id}" aria-pressed="${status(e)===value}">${label}</button>`).join('')}<button type="button" data-clear="${e.id}" class="clear-review">Clear</button></fieldset><label class="event-note-label">What actually happened? <span>optional, kept in this tab</span><textarea data-note="${e.id}" maxlength="1000" rows="2" placeholder="Event, approximate date, and what matched or did not match">${escape(reviews[e.id]?.note||'')}</textarea></label></article>`).join('');
 const period=periods.find(period=>period.id===selected);
 if(period)renderPeriod(period);
 else $('#future-detail').hidden=true;
 $('#timeline-prompt').hidden=selected!==null;
 updateSummary();drawCalendar();
}
function renderDashboard(){
 if(!futureReport||!windowsReport)return;
 const yogaPills=$('#yoga-timing-pills');
 if(yogaPills){
  const scope=adultMode()?report.adultReview:null;
  yogaPills.innerHTML=windowsReport.authorityRequiresTime?'<p class="small">Yoga timing requires a known birth time.</p>':classicalYogaDefinitions.map(def=>
    windowPill(def.label,scope?(windowsReport.yogaGroups?.[def.id]??[]).filter(e=>e.era==='past'&&withinReviewRange(e,scope)):(windowsReport.signalYogas?.[def.id]??[]))
  ).join('');
 }

 if(adultMode()){
  const summary=buildAdultDashboard(report.adultReview,windowsReport);
  $('#dashboard-pills').innerHTML=[
   windowPill('Marriage windows',summary.marriageWindows),
   windowPill('Childbirth windows',summary.children),
   windowPill('Job opportunity windows',summary.jobWindows),
   windowPill('Income rise windows',summary.incomeWindows),
   windowPill('Business start windows',summary.businessWindows),
   windowPill('Authority gain windows',summary.authorityWindows)
  ].join('');
  $('#income-chart').innerHTML=lineChart(summary.series,'income','Income opportunity signal');
  $('#health-chart').innerHTML=lineChart(summary.series,'wellbeing','Health theme signal');
  // The adult series is retrospective, whereas the Maraka report is a future outlook.
  $('#insight-dashboard .maraka-note').hidden=true;
  $('#insight-dashboard').hidden=false;
  return;
 }
 $('#insight-dashboard .maraka-note').hidden=false;
 const summary=buildDashboard(futureReport,windowsReport);
 const milestonePill=(topic,label)=>windowPill(label,windowsReport.signalMilestones[topic]||[]);
 $('#dashboard-pills').innerHTML=[
  ...(profileAge<18?[milestonePill(profileAge<6?'early-learning':'education',profileAge<6?'Early learning':'Education'),...(profileAge<13?[milestonePill('family-support','Family environment')]:[]),milestonePill('recognition','Recognition')]:profileAge>=60?[milestonePill('retirement-transition','Later-life transition'),milestonePill('happiness-gain','Enjoyment and comfort')]:[]),
  windowPill('Next marriage window',summary.marriageWindows),
  windowPill('Next childbirth window',summary.children),
  windowPill('Job opportunity window',summary.job?[summary.job]:[]),
  windowPill('Income rise window',summary.income?[summary.income]:[]),
  windowPill('Business start window',summary.business?[summary.business]:[]),
  windowsReport.authorityRequiresTime?'<div class="dashboard-pill"><span>Authority gain windows</span><small>Authority gain requires a known birth time.</small></div>':milestonePill('authority-gain','Authority gain windows')
 ].join('');
 $('#income-chart').innerHTML=lineChart(summary.series,'income','Income opportunity signal');
 $('#health-chart').innerHTML=lineChart(summary.series,'wellbeing','Health theme signal',futureReport.maraka?.subjects.find(s=>s.id==='self')?.windows);
 $('#insight-dashboard').hidden=false;
}
function renderHeadlines(){
 if(!futureReport)return;
 const adult=adultMode(),review=report.adultReview;
 $('#forecast-range').textContent=adult?`${date(review.from)} – ${date(new Date(+review.to-1))}`:`${date(futureReport.from)} – ${date(new Date(+futureReport.to-1))}`;
 $('#reading-note').textContent=adult?'Highest-ranked candidates in elapsed adult years, for retrospective review.':`${isExample?'Example profile · ':''}Highest-ranked turning-point candidates.`;
 const childhood=profileAge<18?Object.values(windowsReport.signalMilestones).flat().filter(e=>e.age<18&&['early-learning','family-support','education','recognition','relocation'].includes(e.type)&&['Strong','Super Strong'].includes(e.strength)).sort((a,b)=>b.score-a.score).slice(0,3):[];
 const headlines=adult?[...review.events].sort((a,b)=>b.score-a.score).slice(0,5):[...childhood,...futureReport.headlines.slice(0,5-childhood.length)];
 $('#headlines').innerHTML=headlines.length?headlines.map((event,i)=>`<article class="headline" data-overview-event="${escape(event.id)}"><span class="headline-number">${String(i+1).padStart(2,'0')}</span><div><div class="headline-meta">${flagBadge(event)} ${signalBadge(calendarSignal(event))}<span>${escape(event.label)}</span></div><h3><button type="button" class="overview-headline-link" data-overview-event="${escape(event.id)}" title="Show in calendar">${escape(event.title)}</button></h3><details class="overview-turning-detail"><summary>View evidence</summary><p>${escape(event.detail)}</p><p class="kp-status">KP timing (partial): ${escape(event.kp.status)}</p></details></div><span class="headline-date">${escape(range(event))}<small>Age ${event.age}</small></span></article>`).join(''):'<p class="empty">No major turning point cleared the current signal threshold. Explore the calendar for other supported themes.</p>';
}
function renderFuture(event,related){
 const detail=$('#future-detail');detail.hidden=false;
 const signal=calendarSignal(event);
 const flag=flagBadge(event);
 if(event.type==='authority-gain'||event.yogaTheme){
  detail.innerHTML=`<article class="month-card">${flag} ${signalBadge(signal)}<h3>${escape(event.title)}</h3><p class="month-date">${escape(range(event))}</p><p>${escape(event.detail)}</p><ul>${event.evidence.map(item=>`<li>${escape(item)}</li>`).join('')}</ul>${event.check?`<div class="match-definition"><strong>What this would mean</strong><p>${escape(event.check)}</p></div>`:''}<p class="kp-status">Score ${event.score.toFixed(1)}</p><strong>Traditional sources</strong><ul>${event.sources.map(source=>`<li><a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.label)}</a></li>`).join('')}</ul></article>`;
  return;
 }
 if(!event.kp){
  detail.innerHTML=`<article class="month-card">${flag} <span class="eyebrow">${escape(signal?.level??event.strength)} · ${event.era==='past'?'Past window':'Future window'}</span><h3>${escape(event.title)}</h3><p class="month-date">${escape(range(event))}</p><p>${escape(event.detail)} Signal strength describes agreement between charts. Evidence can come from different solar months in a combined window.</p><ul>${event.evidence.map(item=>`<li>${escape(item)}</li>`).join('')}</ul></article>`;
  return;
 }
 const milestoneEvidence=event.check&&Array.isArray(event.evidence)&&typeof event.evidence[0]==='string'
  ? `<ul>${event.evidence.map(item=>`<li>${escape(item)}</li>`).join('')}</ul>` : '';
 const supportingWindows=related?.map(({event:window,signal})=>`<li><strong>${escape(window.label)}</strong> ${signalBadge(signal||{level:window.strength})}<br>${escape(range(window))}<p>${escape(window.detail)}</p><ul>${window.evidence.map(item=>`<li>${escape(item)}</li>`).join('')}</ul></li>`).join('');
 const relatedDetails=supportingWindows?`<details><summary>Related calendar signals</summary><ul>${supportingWindows}</ul></details>`:'';
 detail.innerHTML=`<article class="month-card"><div class="month-top">${flag} <span class="eyebrow">${escape(event.label)} · ${signal?`${signalBadge(signal)}${event.rank?`Rank ${event.rank}`:''}`:event.rank?`#${event.rank} · ${escape(event.strength)} relative signal`:event.strength?escape(event.strength)+' signal':event.tier==='stronger'?'Stronger Tajika match':'Exploratory Tajika match'}</span></div><h3>${escape(event.title)}</h3><p class="month-date">${escape(range(event))}</p><p>${escape(event.detail)}</p>${marriageGapNote(event)}${milestoneEvidence}${returnEvidence(event)}${event.signalSummary&&Array.isArray(event.evidence)?`<details class="return-evidence"><summary>Annual and monthly evidence</summary><ul>${[...new Set(event.evidence.map(e=>e.reason))].map(reason=>`<li>${escape(reason)}</li>`).join('')}</ul></details>`: ''}<p class="kp-status">KP timing (partial): ${event.kp.status==='supports'?'supports this event type':event.kp.status==='mixed'?'mixed':'no supporting period'} · ${escape(event.kp.period.maha)}/${escape(event.kp.period.bhukti)}</p><div class="match-definition"><strong>What this would mean</strong><p>${escape(event.check||'Ranked by the chart signals for this category.')}</p></div>${relatedDetails}${event.rank||event.signalSummary?`<p class="kp-status">${event.rank?`Rank ${event.rank} within ${escape(event.label.toLowerCase())} · `:''}${event.era==='past'?'Past hypothesis':'Future hypothesis'} · Relative signal ${event.score.toFixed(1)}. ${escape(event.signalSummary||'')}</p>`:''}</article>`;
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
 $('#drawer-title').textContent=target==='past'?'Past candidate':'Calendar window';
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
 const opener=[...calendar.querySelectorAll(`[data-future="${selected}"]${year}, [data-event="${selected}"]${year}, [data-period="${selected}"]${year}`)].find(button=>button.getClientRects().length);
  opener?.focus({preventScroll:true});window.scrollTo({top:drawerScroll,behavior:'instant'});
 }};
 if(immediate||matchMedia('(prefers-reduced-motion: reduce)').matches)finish();
 else drawerTimer=setTimeout(finish,240);
}
$('#drawer-close').addEventListener('click',()=>closeDrawer());
$('#mobile-detail').addEventListener('cancel',e=>{e.preventDefault();closeDrawer();});
$('#mobile-detail').addEventListener('click',e=>{if(e.target.id==='mobile-detail')closeDrawer();});
matchMedia('(max-width:760px)').addEventListener('change',e=>{if(!e.matches)closeDrawer(true);});
function jumpToCalendar(id){
 const event=[...activeHistoryEvents(),...futureReport.events,...windowsReport.events].find(e=>e.id===id);
 if(!event)return;
 closeDrawer(true);
 const horizons=Object.keys(windowsReport.calendarViews);
 const current=windowsReport.calendarViews[horizonFilter.value];
 if(!adultMode()&&event.end>current.to){
  const next=horizons.find(h=>windowsReport.calendarViews[h].to>=event.end);
  if(next)horizonFilter.value=next;
 }
 const signal=calendarSignal(event);
 selectedFilters.add(calendarFilterKey(signal));
 if(flagFilter.value&&flagFilter.value!==calendarFlag(event))flagFilter.value='';
 if(!filterCalendarEvents([{event,signal}],selectedFilters,levelFilter.value,flagFilter.value).length)levelFilter.value='';
 updateFilterButtons();
 document.dispatchEvent(new document.defaultView.CustomEvent('workspace:navigate',{cancelable:true,detail:{destination:'life-section'}}));
 selected=id;
 selectedYear=String(new Date(event.start).getUTCFullYear());
 $('#timeline-prompt').hidden=true;
 document.querySelectorAll('[data-card]').forEach(card=>{card.hidden=card.dataset.card!==id;card.classList.toggle('selected',card.dataset.card===id);});
 if(activeHistoryEvents().some(e=>e.id===id))$('#future-detail').hidden=true;
 drawCalendar();
 // A selection must match an actual calendar button; use the visible mobile
 // marker or desktop strip for the earliest year, not a separate overlay.
 const buttons=[...calendar.querySelectorAll('[data-event],[data-future]')].filter(button=>(button.dataset.event??button.dataset.future)===id&&button.dataset.year===selectedYear);
 const button=buttons.find(b=>b.getClientRects().length)||buttons[0];
 if(button){
  button.scrollIntoView({behavior:'instant',block:'center',inline:'center'});
  button.focus({preventScroll:true});
  dismissPreview();
 }
}
for(const container of [$('#dashboard-pills'),$('#headlines'),$('#yoga-timing-pills')])container.addEventListener('click',event=>{
 if(event.target.closest('.overview-turning-detail,summary'))return;
 const button=event.target.closest('[data-overview-event]');
 if(button&&report)jumpToCalendar(button.dataset.overviewEvent);
});
function choose(id){selected=id;revealSelection('past');}
function chooseFuture(id){selected=id;revealSelection('future');}
calendar.addEventListener('click',e=>{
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
$('#life-export').addEventListener('click',()=>{if(!report)return;const {adultReview,...fullReport}=report;const events=activeHistoryEvents(),annualReturns=adultMode()?report.annualReturns.filter(r=>r.start>=adultReview.from&&r.end<=adultReview.to):report.annualReturns;const output={...fullReport,events,...(adultMode()?{reviewRange:{from:adultReview.from,to:adultReview.to},annualReturns,annualCount:annualReturns.length,candidateCount:adultReview.candidateCount}:{}),exportedAt:new Date().toISOString(),reviews:Object.fromEntries(events.filter(e=>reviews[e.id]).map(e=>[e.id,reviews[e.id]])),summary:reviewSummary(events,reviews)};const url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='vedik-life-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});

$('#audit-download').addEventListener('click',()=>{if(!futureReport)return;const url=URL.createObjectURL(new Blob([JSON.stringify({...futureReport,lifeWindows:windowsReport,calendarPeriods:periods},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='offplane-life-calculations.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
