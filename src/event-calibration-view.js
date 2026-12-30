import {SIGNS} from './engine.js';
import {localTimeAtMinute} from './birth-day.js';
import {calibrationEvents,eventMatchScore} from './event-calibration.js';

const fields=['date','lat','lon','offset'];
const dateFormat=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const monthFormat=new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});

export function setupEventCalibration(birthForm,applyTime,setUnknown){
 const panel=document.querySelector('#event-calibration');
 const find=selector=>panel.querySelector(selector);
 const form=find('form');
 const status=find('#calibration-status');
 const results=find('#calibration-results');
 const submit=find('button[type="submit"]');
 const picker=find('#calibration-event-types');
 const dates=find('#calibration-event-dates');
 const eventOptions=new Map();
 const rows=new Map();
 for(const [type,{label}] of Object.entries(calibrationEvents)){
  const input=document.createElement('input');
  input.type='checkbox';
  input.value=type;
  const caption=document.createElement('label');
  caption.append(input,document.createTextNode(label));
  picker.append(caption);
  eventOptions.set(type,input);
  input.addEventListener('change',()=>{
   if(input.checked)addEvent(type);
   else removeEvent(type);
  });
 }
 const readBirth=()=>Object.fromEntries(fields.map(key=>[key,birthForm.elements[key].value]));
 let worker;
 let anchor;

 function element(tag,text,className){
  const node=document.createElement(tag);
  node.textContent=text;
  if(className)node.className=className;
  return node;
 }
 function stopWorker(){
  worker?.terminate();
  worker=undefined;
  submit.disabled=false;
  status.removeAttribute('aria-busy');
 }
 function clear(){
  stopWorker();
  anchor=undefined;
  status.textContent='';
  results.hidden=true;
  results.replaceChildren();
 }
 function birthChanged(){
  if(anchor&&JSON.stringify(readBirth())!==anchor)clear();
 }
 function removeEvent(type){
  rows.get(type)?.remove();
  rows.delete(type);
  eventOptions.get(type).checked=false;
  clear();
 }
 function addEvent(type){
  if(rows.has(type))return;
  clear();
  const {label,hint}=calibrationEvents[type];
  const row=element('div','','calibration-event-date');
  const month=document.createElement('input');
  month.type='month';
  month.name=type;
  month.dataset.eventDate=type;
  month.id='calibration-month-'+type;
  month.placeholder='YYYY-MM';
  month.pattern='[0-9]{4}-(0[1-9]|1[0-2])';
  const caption=element('label',label);
  caption.htmlFor=month.id;
  caption.append(month);
  const note=element('small',hint,'small');
  note.id=month.id+'-hint';
  month.setAttribute('aria-describedby',note.id);
  const remove=element('button','Clear','text-button');
  remove.type='button';
  remove.setAttribute('aria-label',`Clear · ${label}`);
  remove.addEventListener('click',()=>{
   removeEvent(type);
   eventOptions.get(type).focus();
  });
  const yearOnly=document.createElement('input');
  yearOnly.type='checkbox';
  const precisionLabel=element('label','','calibration-holdout');
  precisionLabel.append(yearOnly,element('span','I only know the year'));
  yearOnly.addEventListener('change',()=>{
   const old=month.value;
   if(yearOnly.checked){
    month.type='number';
    month.min='1900';
    month.max='2100';
    month.step='1';
    month.placeholder='YYYY';
    month.value=old.slice(0,4);
    note.textContent='Enter the year of this event; no month is required.';
   }else{
    month.type='month';
    month.removeAttribute('min');
    month.removeAttribute('max');
    month.removeAttribute('step');
    month.placeholder='YYYY-MM';
    month.value='';
    note.textContent=hint;
   }
  });
  const holdout=document.createElement('input');
  holdout.type='checkbox';
  holdout.value=type;
  holdout.dataset.holdout=type;
  const holdoutLabel=element('label','','calibration-holdout');
  holdoutLabel.append(holdout,element('span','Reserve for independent check'));
  row.append(caption,remove,note,precisionLabel,holdoutLabel);
  dates.append(row);
  rows.set(type,row);
 }
 function candidateCard(candidate,offset,yearOnlySearch){
  const article=element('article','','calibration-candidate');
  const headline=element('div','','calibration-candidate-heading');
  const title=element('h3',candidate.time);
  headline.append(title,element('span',`${SIGNS[candidate.ascSign]} Lagna`,'small'));
  const score=eventMatchScore(candidate.strong,candidate.matches.length);
  const badge=element('p','','calibration-score');
  badge.append(element('strong',`${Number(score.percentage.toFixed(1))}%`),element('span',yearOnlySearch?'Year-only match':score.tier??'Event match'));
  badge.dataset.tier=score.tier??'below';
  article.append(headline,badge);
  const counts=element('p','','calibration-counts');
  counts.append(element('span','Strong matches'),element('strong',`${candidate.strong}/${candidate.matches.length}`),
   element('span','Mid signals'),element('strong',String(candidate.moderate)));
  article.append(counts);
  if(candidate.first){
   const range=element('p','','small');
   range.append(element('span','Same signal levels'),` · ${candidate.first===candidate.last?candidate.first:candidate.first+'–'+candidate.last}`);
   article.append(range);
  }
  article.append(matchDetails(candidate.matches,yearOnlySearch?'Year-only event matches':'Event matches',true,offset));
  for(const [key,title] of [['broad','Year-only checks (not used in score)'],['yearValidation','Reserved year-only checks']]){
   if(!candidate[key])continue;
   const check=candidate[key];
   const summary=element('p','','calibration-counts');
   summary.append(element('span',title),element('strong',`${check.strong}/${check.matches.length}`),element('span','Strong matches'));
   article.append(summary,matchDetails(check.matches,title,true,offset));
  }
  if(candidate.validation){
   const validation=candidate.validation;
   const checkScore=eventMatchScore(validation.strong,validation.matches.length);
   const counts=element('p','','calibration-counts');
   counts.append(element('span','Independent check: strong matches'),element('strong',`${validation.strong}/${validation.matches.length} · ${Number(checkScore.percentage.toFixed(1))}%`),
    element('span','Mid signals'),element('strong',String(validation.moderate)));
   article.append(counts,matchDetails(validation.matches,'Reserved event results',true,offset));
  }
  {
   const button=element('button','Use this time','text-button');
   button.type='button';
   button.addEventListener('click',()=>{
    if(anchor!==JSON.stringify(readBirth()))return;
    const message=applyTime(candidate.time);
    if(message)status.textContent=message;
    else{
     setUnknown(false);
     status.textContent=`Birth time updated to ${candidate.time}.`;
     submit.focus({preventScroll:true});
    }
   });
   article.append(button);
  }
  return article;
 }
 function matchDetails(matches,title,open,offset){
  const details=element('details','','calibration-matches');
  details.open=open;
  const list=element('ul','');
  for(const match of matches){
   const item=element('li','');
   const header=element('div','','calibration-match-heading');
   header.append(element('strong',match.label),element('span',match.yearOnly?match.month:monthFormat.format(new Date(match.month+'-01T12:00Z')),'small'));
   const level=element('span',match.level??'No matching signal','calibration-level');
   if(match.level)level.dataset.level=match.level;
   item.append(header,level);
   if(match.window){
    const local=value=>new Date(+value+offset*3600000);
    const dates=`${dateFormat.format(local(match.window.start))} – ${dateFormat.format(local(match.window.end)-1)}`;
    item.append(element('span',dates,'small'));
    const evidence=element('details','','calibration-evidence');
    const lines=[...new Set(match.window.evidence.map(entry=>typeof entry==='string'?entry:entry.reason))];
    const reasons=element('ul','');
    reasons.append(...lines.map(line=>element('li',line)));
    evidence.append(element('summary','Chart evidence'),reasons);
    item.append(evidence);
   }
   list.append(item);
  }
  details.append(element('summary',title),list);
  return details;
 }
 // Use the complete existing minute ranges in chronological order. The dial
 // inspects the same result set; it never re-runs fitting or changes the chart.
 function timeExplorer(alternatives,checked,fitCount,input,yearOnlySearch){
  const minute=time=>Number(time.slice(0,2))*60+Number(time.slice(3));
  const ranges=[...alternatives].sort((a,b)=>a.first.localeCompare(b.first))
   .map(candidate=>({candidate,start:minute(candidate.first),end:minute(candidate.last)+1}));
  const top=alternatives[0];
  const box=element('section','','calibration-time-explorer');
  box.append(element('h4','Birth-time match timeline'));
  box.append(element('p','Explore the score at any minute of the birth date. Move the dial to inspect a range; the chart is unchanged until you choose a time.','small'));
  const ns='http://www.w3.org/2000/svg';
  const plot=document.createElementNS(ns,'svg');
  plot.setAttribute('viewBox',`0 0 ${checked} 100`);
  plot.setAttribute('preserveAspectRatio','none');
  plot.setAttribute('aria-hidden','true');
  plot.classList.add('calibration-time-plot');
  for(const {candidate,start,end} of ranges){
   const height=100*candidate.strong/fitCount;
   const bar=document.createElementNS(ns,'rect');
   bar.setAttribute('x',String(start));
   bar.setAttribute('width',String(end-start));
   bar.setAttribute('y',String(100-Math.max(2,height)));
   bar.setAttribute('height',String(Math.max(2,height)));
   bar.dataset.best=String(candidate.strong===top.strong&&candidate.moderate===top.moderate);
   plot.append(bar);
  }
  const marker=document.createElementNS(ns,'line');
  marker.setAttribute('y1','0');
  marker.setAttribute('y2','100');
  marker.classList.add('calibration-time-marker');
  plot.append(marker);
  const axis=element('div','','calibration-time-axis small');
  axis.append(...['00:00','06:00','12:00','18:00','24:00'].map(time=>element('span',time)));
  const legend=element('div','','calibration-time-legend small');
  legend.append(element('span','Other ranks'),element('span','Best rank'));
  const dial=document.createElement('input');
  dial.type='range';
  dial.id='calibration-inspect-minute';
  dial.min='0';
  dial.max=String(checked-1);
  dial.step='1';
  dial.value=String(minute(top.time));
  const label=element('label','Inspect birth time');
  label.htmlFor=dial.id;
  const summary=element('div','','calibration-inspect-summary');
  summary.setAttribute('aria-live','polite');
  const inspect=element('button','Inspect selected range','text-button');
  inspect.type='button';
  const details=element('div','','calibration-inspected-card');
  let selected;
  function update(){
   const m=Number(dial.value);
   const {candidate}=ranges.find(range=>m>=range.start&&m<range.end);
   const time=localTimeAtMinute(m);
   const score=eventMatchScore(candidate.strong,fitCount).percentage;
   marker.setAttribute('x1',String(m+.5));
   marker.setAttribute('x2',String(m+.5));
   dial.setAttribute('aria-valuetext',`${time} · ${Number(score.toFixed(1))}%`);
   summary.replaceChildren(
    element('strong',`${time} · ${Number(score.toFixed(1))}%`),
    element('span',`${candidate.first}–${candidate.last}`,'mono'),
    element('span',`${SIGNS[candidate.ascSign]} Lagna`,'small')
   );
   if(candidate!==selected)details.replaceChildren();
   selected=candidate;
  }
  dial.addEventListener('input',update);
  inspect.addEventListener('click',()=>details.replaceChildren(candidateCard(selected,Number(input.offset),yearOnlySearch)));
  box.append(element('p','Bar height: match score (0–100%)','small'),plot,axis,legend,label,dial,summary,inspect,details);
  update();
  return box;
 }
 function coverageSummary(coverage,checked,fitCount){
  const section=element('section','','calibration-coverage');
  section.append(element('h3','How specific is the match?'));
  const top=coverage.scores[0];
  const percent=({strong})=>Number(eventMatchScore(strong,fitCount).percentage.toFixed(1))+'%';
  const share=minutes=>Number((100*minutes/checked).toFixed(1))+'%';
  const stats=element('div','','calibration-coverage-stats');
  for(const [label,value,note] of [
   ['Highest event match',percent(top),top.strong+'/'+fitCount],
   ['Minutes at highest score',top.minutes+'/'+checked,share(top.minutes)],
   ['Minutes at best rank',coverage.bestRank.minutes+'/'+checked,share(coverage.bestRank.minutes)],
   ['Ranges at best rank',String(coverage.bestRank.ranges),'']
  ]){
   const stat=element('div','','');
   stat.append(element('span',label,'small'),element('strong',value));
   if(note)stat.append(element('span',note,'small'));
   stats.append(stat);
  }
  section.append(stats);
  section.append(element('p','Many minutes can share a high score. Mid signals break ties in the ranking. These counts describe the search, not the probability of your birth time.','small'));
  const details=element('details','','calibration-distribution');
  const table=element('table','');
  const head=table.createTHead().insertRow();
  for(const label of ['Event match','Sampled minutes','Share of birth day']){
   const cell=element('th',label);
   cell.scope='col';
   head.append(cell);
  }
  const body=table.createTBody();
  for(const score of coverage.scores){
   const row=body.insertRow();
   const label=element('th',percent(score));
   label.scope='row';
   row.append(label,element('td',String(score.minutes)));
   const cell=element('td',share(score.minutes));
   const meter=element('meter','');
   meter.min=0;
   meter.max=checked;
   meter.value=score.minutes;
   meter.setAttribute('aria-label','Share of birth day');
   cell.append(meter);
   row.append(cell);
  }
  const wrapper=element('div','','table-scroll');
  wrapper.append(table);
  details.append(element('summary','Show score distribution'),wrapper);
  section.append(details);
  const events=element('details','','calibration-event-coverage');
  events.append(element('summary','How much does each event narrow the search?'));
  events.append(element('p','An event that strongly matches many minutes is less selective under these rules. An event with no strong matches cannot narrow the day using strong signals. This is not evidence of predictive accuracy.','small'));
  if(coverage.events.some(event=>event.yearOnly))events.append(element('p','Year-only fitting is broader than month-based fitting.','small'));
  const list=element('div','','calibration-event-coverage-list');
  for(const event of coverage.events){
   const row=element('div','','calibration-event-coverage-row');
   const header=element('div','','calibration-match-heading');
   header.append(element('strong',event.label),element('span',event.yearOnly?event.month:monthFormat.format(new Date(event.month+'-01T12:00Z')),'small'));
   row.append(header);
   const strip=element('div','','calibration-event-strip');
   strip.setAttribute('aria-hidden','true');
   const counts=element('div','','calibration-event-counts');
   for(const [key,label] of [['strong','Strong matches'],['mid','Mid signals'],['unmatched','No matching signal']]){
    const segment=element('span','');
    segment.dataset.level=key;
    segment.style.flexGrow=String(event[key]);
    strip.append(segment);
    const stat=element('div','');
    stat.append(element('span',label,'small'),element('strong',`${event[key]}/${checked}`),element('span',share(event[key]),'small'));
    counts.append(stat);
   }
   row.append(strip,counts);
   list.append(row);
  }
  events.append(list);
  section.append(events);
  return section;
 }
 function show({alternatives,coverage,checked,first,last,yearOnlySearch,hasBroad,fitCount,hasHoldout},input){
  status.textContent=`Checked ${checked} birth times · ${first}–${last} local.`;
  if(yearOnlySearch)results.append(element('p','Only years are known. These are broad matches, not strong birth-time evidence.','small'));
  if(hasBroad)results.append(element('p','Year-only events are checked separately and do not increase the month-based score.','small'));
  if(fitCount<3)results.append(element('p','Use more dated events when possible. One or two events can match many birth times.','small'));
  if(hasHoldout)results.append(element('p','Reserved events do not affect the suggested times or their ranking. Their results are shown separately and do not verify a birth time.','small'));
  results.append(coverageSummary(coverage,checked,fitCount));
  results.append(timeExplorer(alternatives,checked,fitCount,input,yearOnlySearch));
  results.append(element('h3','Candidate birth time ranges'));
  results.append(element('p','Each candidate time is the midpoint of its range, not a verified birth minute. All percentages are available.','small'));
  let shown=0;
  const more=element('button','Show more time ranges','text-button calibration-more');
  more.type='button';
  const count=element('p','','small');
  results.append(count);
  function next(){
   more.remove();
   for(const candidate of alternatives.slice(shown,shown+8))results.append(candidateCard(candidate,Number(input.offset),yearOnlySearch));
   shown=Math.min(shown+8,alternatives.length);
   count.textContent=`Showing ${shown} of ${alternatives.length} time ranges.`;
   if(shown<alternatives.length)results.append(more);
  }
  more.addEventListener('click',next);
  next();
  results.hidden=false;
 }

 form.addEventListener('submit',event=>{
  event.preventDefault();
  clear();
  const input=readBirth();
  const months=Object.fromEntries([...dates.querySelectorAll('input[data-event-date]')].map(field=>[field.name,field.value]));
  const holdout=[...dates.querySelectorAll('input[data-holdout]:checked')].map(field=>field.value).filter(type=>months[type]);
  if(!Object.values(months).some(Boolean)){
   status.textContent='Enter at least one event month or year.';
   (dates.querySelector('input')??picker.querySelector('input')).focus();
   return;
  }
  if(Object.values(months).some(value=>!value)){
   status.textContent='Complete the date for every selected event, or deselect it.';
   [...dates.querySelectorAll('[data-event-date]')].find(field=>!field.value)?.focus();
   return;
  }
  if(!Object.keys(months).some(type=>months[type]&&!holdout.includes(type))){
   status.textContent='Keep at least one event for fitting.';
   return;
  }
  anchor=JSON.stringify(input);
  submit.disabled=true;
  status.setAttribute('aria-busy','true');
  status.textContent='Checking birth times…';
  try{
   const active=new Worker(new URL('./event-calibration-worker.js',import.meta.url),{type:'module'});
   worker=active;
   active.onmessage=({data})=>{
    if(worker!==active)return;
    if(data.type==='progress'){
     status.textContent=`Checking birth times · ${data.completed} of ${data.total}`;
     return;
    }
    stopWorker();
    if(data.type==='error')status.textContent=data.message;
    else show(data.report,input);
   };
   active.onerror=()=>{
    if(worker!==active)return;
    stopWorker();
    status.textContent='The calibration could not finish. Try again.';
   };
   active.postMessage({input,options:{months,holdout}});
  }catch{
   stopWorker();
   status.textContent='The calibration could not finish. Try again.';
  }
 });
 form.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('input'))event.preventDefault();});
 form.addEventListener('input',clear);
 form.addEventListener('change',clear);
 form.addEventListener('reset',()=>{
  dates.replaceChildren();
  rows.clear();
  for(const option of eventOptions.values())option.checked=false;
  clear();
 });
 birthForm.addEventListener('input',birthChanged);
 birthForm.addEventListener('change',event=>{
  if(event.target.id==='profile-select'){form.reset();}
  else birthChanged();
 });
 birthForm.addEventListener('birthdetailschange',birthChanged);
 return birthChanged;
}
