import {replayEventTypes,replayMonthLimits,replayMonths,scoreReplay} from './blind-replay.js';
import {prospectiveLimits,prospectiveMonths,createProspectiveArchive,readProspectiveArchive} from './prospective-replay.js';

const $=s=>document.querySelector(s);
const panel=$('#blind-replay'),form=$('#replay-setup'),type=$('#replay-type'),start=$('#replay-from'),end=$('#replay-to');
const mode=$('#replay-mode'),fileInput=$('#replay-import'),expectedDigest=$('#replay-expected-digest'),commitment=$('#replay-commitment');
const review=$('#replay-observations'),results=$('#replay-results'),status=$('#replay-status');
const freeze=$('#replay-freeze'),independent=$('#replay-independent'),reset=$('#replay-reset');
const rows=$('#replay-months'),yearRows=$('#replay-years'),reveal=$('#replay-reveal');
const states=[['unknown','Unknown'],['yes','Event happened'],['no','No event']];
const outcomeLabels={hit:'Hit',miss:'Miss',falseAlarm:'False alarm',correctQuiet:'Correct quiet month',unknown:'Not reviewed',yearOnlyMonths:'Year-only review'};
let chart,unknown=false,worker,snapshot,observations={},broad=new Set(),completed,attested=false,chartAtFreeze;
let previousKey='',archive,prospective=false,importing=false,generation=0;
const chartKey=c=>JSON.stringify(['date','time','lat','lon','offset'].map(k=>String(c[k])));
function el(tag,text,cls){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 if(cls)node.className=cls;
 return node;
}
function setStatus(text=''){status.textContent=text;}
function formatMonth(month){return new Intl.DateTimeFormat('en-IN',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'));}
function chartLabel(c){return c.date+' · '+c.time+' · UTC'+(Number(c.offset)>=0?'+':'')+c.offset+' · '+Number(c.lat).toFixed(3)+'°, '+Number(c.lon).toFixed(3)+'°';}
function setLock(locked){
 for(const control of form.querySelectorAll('input,select,button'))control.disabled=locked;
 reset.hidden=!locked;fileInput.disabled=expectedDigest.disabled=locked;
}
function updateLimits({keep=false}={}){
 if(snapshot||worker||importing||!chart)return;
 const future=mode.value==='future';
 $('#replay-past-help').hidden=future;$('#replay-attest').hidden=future;$('#replay-attest-help').hidden=future;$('#replay-future-help').hidden=!future;
 const limits=unknown?null:(future?prospectiveLimits:replayMonthLimits)(chart,type.value,new Date());
 $('#replay-unknown').hidden=!unknown;
 freeze.disabled=!limits;
 start.disabled=end.disabled=!limits;
 $('#replay-eligible').textContent=unknown?'Choose or confirm a birth time before freezing a review.':limits?(future?'Eligible future months: ':'Eligible completed months: ')+limits.first+' – '+limits.last:future?'No future months in this event’s eligible age range.':'No completed months in this event’s eligible age range.';
 if(limits){
  start.min=end.min=limits.first;start.max=end.max=limits.last;
  if(!keep||!start.value||start.value<limits.first||start.value>limits.last)start.value=future?limits.first:limits.suggestedFrom;
  if(!keep||!end.value||end.value<limits.first||end.value>limits.last)end.value=future?limits.suggestedTo:limits.last;
 }
 const selected=replayEventTypes.find(e=>e.id===type.value);
 $('#replay-event-hint').textContent=selected?.hint??'';
}
for(const event of replayEventTypes) type.add(new Option(event.label,event.id));
type.value='promotion';
type.addEventListener('change',()=>{setStatus();updateLimits();});
mode.addEventListener('change',()=>{setStatus();updateLimits();});

export function renderBlindReplay(input){
 chart=Object.fromEntries(['date','time','lat','lon','offset'].map(k=>[k,input[k]]));
 const key=chartKey(chart);
 panel.hidden=false;
 $('#replay-current-chart').textContent=chartLabel(chart);
 if(snapshot||worker){
  $('#replay-chart-changed').hidden=key===chartKey(chartAtFreeze)&&!unknown;
 }else updateLimits({keep:key===previousKey});
 previousKey=key;
}

export function setReplayUnknown(value){
 unknown=value;
 $('#replay-unknown').hidden=!unknown;
 if(snapshot||worker)$('#replay-chart-changed').hidden=!unknown&&chartKey(chart)===chartKey(chartAtFreeze);
 else updateLimits({keep:true});
}

function stopWorker(){
 worker?.terminate();worker=undefined;status.removeAttribute('aria-busy');
}
function clearReview(){
 generation++;importing=false;stopWorker();snapshot=undefined;completed=undefined;archive=undefined;prospective=false;commitment.hidden=true;fileInput.value='';expectedDigest.value='';observations={};broad=new Set();chartAtFreeze=undefined;
 review.hidden=true;results.hidden=true;$('#replay-chart-changed').hidden=true;
 rows.replaceChildren();yearRows.replaceChildren();$('#replay-result-table').replaceChildren();$('#replay-filter').value='all';independent.checked=false;setLock(false);setStatus();updateLimits({keep:true});
}
reset.addEventListener('click',clearReview);

form.addEventListener('submit',event=>{
 event.preventDefault();
 if(!chart||unknown||worker||snapshot||importing)return;
 prospective=mode.value==='future';
 const asOf=new Date();
 try{(prospective?prospectiveMonths:replayMonths)(chart,type.value,start.value,end.value,asOf);}
 catch(error){setStatus(error.message);return;}
 chartAtFreeze={...chart};attested=!prospective&&independent.checked;
 const current=++generation;
 setLock(true);setStatus('Freezing the chart and monthly signals…');status.setAttribute('aria-busy','true');
 try{
  const active=new Worker(new URL('./blind-replay-worker.js',import.meta.url),{type:'module'});
  worker=active;
  active.onmessage=async({data})=>{
   if(worker!==active)return;
   stopWorker();
   if(data.type==='error'){setLock(false);setStatus(data.message);updateLimits({keep:true});return;}
   const next=data.snapshot;
   // Freeze the exact predictions before accepting any observations.
   snapshot=Object.freeze({...next,chart:Object.freeze(next.chart),months:Object.freeze(next.months.map(row=>Object.freeze(row)))});
   if(prospective){
    try{
     const nextArchive=await createProspectiveArchive(snapshot,asOf);
     if(current!==generation)return;
     archive=nextArchive;
     const info=await readProspectiveArchive(archive);
     if(current!==generation)return;
     showCommitment(info);
     setStatus('Future predictions frozen. Download your forecast before leaving.');
    }catch{if(current===generation){clearReview();setStatus('The forecast file could not be created. Try again.');}}
   }else{
    setStatus('Predictions frozen and hidden. Enter what actually happened.');
    renderObservationForm();
   }
  };
  active.onerror=()=>{if(worker!==active)return;stopWorker();setLock(false);setStatus('The review could not finish. Try again.');updateLimits({keep:true});};
  active.postMessage({input:chartAtFreeze,options:{type:type.value,from:start.value,to:end.value,prospective,asOf}});
 }catch{stopWorker();setLock(false);setStatus('The review could not finish. Try again.');updateLimits({keep:true});}
});

function showCommitment(info){
 $('#replay-digest').textContent=info.sha256;
 $('#replay-commitment-date').textContent='Forecast period: '+info.snapshot.from+' – '+info.snapshot.to;
 $('#replay-created').textContent=info.createdAt;
 $('#replay-version').textContent=info.snapshot.version;
 $('#replay-review-after').textContent=info.reviewAfter;
 $('#replay-checksum-state').textContent=info.matchedSavedDigest?'Matches your separately saved checksum.':'File checksum is self-consistent; creation time is not independently verified.';
 commitment.hidden=false;
}
function downloadJson(data,name){
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('#replay-save-forecast').addEventListener('click',()=>{
 if(archive)downloadJson(archive,'v-dimensions-future-forecast.json');
});
fileInput.addEventListener('change',async()=>{
 const file=fileInput.files?.[0];if(!file||snapshot||worker||importing)return;
 const current=++generation;
 importing=true;setLock(true);setStatus('Checking the private forecast file…');
 const expected=expectedDigest.value;
 try{
  if(file.size>1000000)throw Error('Invalid or changed forecast file.');
  const parsed=JSON.parse(await file.text()),info=await readProspectiveArchive(parsed,new Date(),expected);
  if(current!==generation)return;
  importing=false;archive=parsed;prospective=true;attested=false;
  mode.value='future';type.value=info.snapshot.type;start.value=info.snapshot.from;end.value=info.snapshot.to;
  $('#replay-past-help').hidden=true;$('#replay-attest').hidden=true;$('#replay-attest-help').hidden=true;$('#replay-future-help').hidden=false;
  $('#replay-event-hint').textContent=replayEventTypes.find(e=>e.id===type.value)?.hint??'';
  $('#replay-eligible').textContent='';
  snapshot=Object.freeze({...info.snapshot,chart:Object.freeze(info.snapshot.chart),months:Object.freeze(info.snapshot.months.map(row=>Object.freeze(row)))});
  chartAtFreeze=snapshot.chart;
  $('#replay-chart-changed').hidden=Boolean(chart&&chartKey(chart)===chartKey(chartAtFreeze)&&!unknown);
  showCommitment(info);
  if(info.ready){
   setStatus('Saved file opened. Record what happened before revealing the original predictions.');
   renderObservationForm();
  }else setStatus('This forecast period has not ended. Return after the last month ends.');
 }catch(error){
  if(current===generation){clearReview();expectedDigest.value=expected;setStatus(error?.message==='Saved checksum does not match the forecast file.'?error.message:'Invalid or changed forecast file.');}
 }
});

function observationCount(){
 const actual=Object.entries(observations).filter(([key,value])=>!broad.has(key.slice(0,4))&&value!=='unknown').length;
 $('#replay-reviewed-count').textContent='Reviewed months: '+actual+' / '+snapshot.months.length;
 reveal.disabled=actual===0&&broad.size===0;
}
function renderObservationForm(){
 $('#replay-locked-chart').textContent=chartLabel(snapshot.chart);
 $('#replay-locked-period').textContent=snapshot.label+' · '+snapshot.from+' – '+snapshot.to;
 const groups={};
 for(const row of snapshot.months)(groups[row.month.slice(0,4)]??=[]).push(row);
 for(const [year,group] of Object.entries(groups)){
  const yearCard=el('div',undefined,'replay-year');
  const heading=el('div',undefined,'replay-year-heading');
  heading.append(el('h4',year));
  const yearLabel=el('label',undefined,'replay-year-only');
  const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.dataset.replayYear=year;
  checkbox.disabled=group.length!==12;
  yearLabel.append(checkbox,el('span','Event happened this year, month unknown'));
  if(group.length===12)heading.append(yearLabel);
  else heading.append(el('small','Year-only review requires a complete calendar year.','small'));
  yearCard.append(heading);
  const grid=el('div',undefined,'replay-month-grid');
  for(const prediction of group){
   const month=prediction.month;
   const label=el('label',formatMonth(month));
   const selection=document.createElement('select');selection.dataset.replayMonth=month;selection.setAttribute('aria-label',formatMonth(month));
   for(const [value,text] of states)selection.add(new Option(text,value));
   selection.addEventListener('change',()=>{
    observations[month]=selection.value;
    observationCount();
   });
   label.append(selection);grid.append(label);
  }
  checkbox.addEventListener('change',()=>{
   if(checkbox.checked)broad.add(year);else broad.delete(year);
   grid.classList.toggle('replay-muted-year',checkbox.checked);
   for(const selection of grid.querySelectorAll('select'))selection.disabled=checkbox.checked;
   observationCount();
  });
  yearCard.append(grid);rows.append(yearCard);
 }
 observationCount();review.hidden=false;
}
$('#replay-mark-quiet').addEventListener('click',()=>{
 if(!snapshot||completed)return;
 for(const select of rows.querySelectorAll('select[data-replay-month]')){
  if(select.disabled||select.value!=='unknown')continue;
  select.value='no';observations[select.dataset.replayMonth]='no';
 }
 observationCount();
});

const pct=value=>value===null?'—':(value*100).toFixed(1)+'%';
function metric(label,value,extra=''){
 const node=el('div',undefined,'replay-metric '+extra);
 node.append(el('span',label),el('strong',String(value)));return node;
}
function renderReport(){
 const report=completed;
 $('#replay-review-kind').textContent=prospective?'Prospective forecast review':attested?'Self-reported reserved events':'Exploratory review';
 $('#replay-metrics').replaceChildren(metric('Hits',report.hit,'good'),metric('Misses',report.miss,'warn'),metric('False alarms',report.falseAlarm,'warn'),metric('Correct quiet months',report.correctQuiet),metric('Precision',pct(report.precision)),metric('Recall',pct(report.recall)),metric('Flagged month coverage',pct(report.coverage)),metric('Reviewed coverage',pct(report.reviewCoverage)));
 $('#replay-baseline').replaceChildren(
  metric('Actual hits',report.hit),metric('Expected random hits',report.expectedRandomHits===null?'—':report.expectedRandomHits.toFixed(2)),metric('Flags among reviewed months',pct(report.reviewedFlagCoverage))
 );
 $('#replay-sample').textContent='Reviewed months: '+report.reviewed+' / '+report.total+' · Unreviewed months: '+report.unknown+' · Year-only months: '+report.yearOnlyMonths;
 yearRows.replaceChildren();
 for(const year of report.broad){
  const row=el('article',undefined,'replay-broad-row');
  row.append(el('strong',year.year),el('span',year.matched?'Broad year match':'No strong month in this year'),el('span',year.flagged+' / 12 '+ 'flagged months'));
  yearRows.append(row);
 }
 $('#replay-broad-results').hidden=!report.broad.length;
 const body=$('#replay-result-table');
 for(const row of report.rows){
  const tr=el('tr');tr.dataset.outcome=row.outcome;
  tr.append(el('td',row.month),el('td',row.level??'No signal'),el('td',row.actual==='yes'?'Event happened':row.actual==='no'?'No event':'Unknown'),el('td',outcomeLabels[row.outcome]));
  const evidence=el('td');
  if(row.window?.evidence?.length){
   const detail=el('details');detail.append(el('summary','Evidence'));
   const list=el('ul');for(const item of row.window.evidence)list.append(el('li',typeof item==='string'?item:item.reason));
   detail.append(list);evidence.append(detail);
  }else evidence.textContent='—';
  tr.append(evidence);body.append(tr);
 }
 results.hidden=false;
}
reveal.addEventListener('click',()=>{
 if(!snapshot||completed)return;
 completed=scoreReplay(snapshot,observations,[...broad]);
 for(const control of review.querySelectorAll('input,select,button'))control.disabled=true;
 setStatus('Review revealed. The chart, predictions and observations are locked.');
 renderReport();results.scrollIntoView({block:'start',behavior:'smooth'});
});
$('#replay-filter').addEventListener('change',event=>{
 const filter=event.target.value;
 for(const tr of $('#replay-result-table').querySelectorAll('tr'))tr.hidden=filter!=='all'&&tr.dataset.outcome!==filter;
});
$('#replay-download').addEventListener('click',()=>{
 if(!completed)return;
 downloadJson({snapshot,observations,broadYears:[...broad],reservedSelfReport:attested,report:completed,...(archive?{forecastArchive:archive}:{})},'v-dimensions-replay.json');
});
