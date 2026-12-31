import './vendor/astronomy.js';
import {sourceText} from './i18n.js';
import {setupLocations} from './locations.js';
import {captureProfile} from './profiles.js';
import {calculate,SIGNS} from './engine.js';
import {northIndianChart} from './kundali-chart.ts';
import {startLifeHistory,clearLifeHistory} from './history-view.js';
import {resetFamilyCounts,renderFamilyCheck} from './family-view.js';
import {setupBirthTimeDial} from './birth-time-dial.js';
import {setupWidgets,birthAdjustmentWidgets} from './widgets.js';
import {setupBirthSky} from './birth-sky-view.js';
import {setupEventCalibration} from './event-calibration-view.js';
import {renderChartProfile} from './chart-profile-view.js';
import {renderBlindReplay,setReplayUnknown} from './blind-replay-view.js';
import {renderTimeMachine,setMachineUnknown} from './time-machine-view.js';
import {renderAstrocartography} from './astrocartography-view.js';
import {setupDivisionalView} from './divisional-view.js';
import {setupBhavaView} from './bhava-view.js';
import {renderDignity,renderAdditionalStrengths,setDignityUnknown} from './dignity-view.js';
import {siderealMidheaven} from './bhava.js';
import {setupHouseContext} from './house-context-view.js';
const $=s=>document.querySelector(s),form=$('#birth-form');
let chart,example=true,selected=1;
const widgets=setupWidgets();
function collapseBirthAdjusters(){for(const id of birthAdjustmentWidgets)widgets.set(id,true,false);}
const birthSky=setupBirthSky();
const vargaView=setupDivisionalView($('#divisional-charts'));
const bhavaView=setupBhavaView($('#bhav-chalit'));
const houseContext=setupHouseContext($('#house-lords'));
const initialUnknown=$('#form-unknown-time'),dialUnknown=$('#birth-unknown-time');
let unknownTime=false;
function setUnknown(value){
 const changed=unknownTime!==value;
 unknownTime=value;
 initialUnknown.checked=dialUnknown.checked=value;
 $('#form-unknown-hint').hidden=$('#birth-unknown-hint').hidden=!value;
 const dial=$('#birth-time-dial'),calibration=$('#event-calibration');
 if(changed){
  if(value){
   $('#kundali-output').before(calibration,dial);
   widgets.set('birth-time-dial',true);
   widgets.set('event-calibration',false);
   if($('#pin-birth-dial').getAttribute('aria-pressed')==='true')$('#unpin-birth-dial').click();
  }else $('#blind-replay').before(dial,calibration);
 }
 form.elements.time.required=!value;
 form.elements.time.readOnly=value;
 // A time value may remain for chart previews, but calibration never uses it.
 $('#chart-subtitle').classList.toggle('unknown-chart',value);
 setMachineUnknown(value);
 vargaView.setUnknown(value);
 bhavaView.setUnknown(value);
 setDignityUnknown(value);
 houseContext.setUnknown(value);
 setReplayUnknown(value);
}
initialUnknown.addEventListener('change',()=>setUnknown(initialUnknown.checked));
dialUnknown.addEventListener('change',()=>setUnknown(dialUnknown.checked));
form.addEventListener('change',event=>{if(event.target===form.elements.time&&form.elements.time.value)setUnknown(false);});

const birthFields=['name','gender','date','time','lat','lon','offset','city'];
const now=new Date();$('#forecast-start').value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
const topics=['Self & identity','Values & resources','Courage & communication','Home & belonging','Creativity & learning','Work & routines','Partnerships','Change & depth','Beliefs & exploration','Work & contribution','Community & aspirations','Rest & inner life'];
function drawChart(){
 $('#chart').innerHTML=northIndianChart(chart,{
  title:'North Indian kundali',
  label:'North Indian birth chart. Houses fixed, sign numbers change with ascendant.',
  topics,
  selected:[selected]
 });
 $('#chart').querySelectorAll('[data-house]').forEach(el=>{const select=()=>{selected=Number(el.dataset.house);drawChart();showHouse();houseContext.setHouse(selected);$('#chart').querySelector(`[data-house="${selected}"]`).focus({preventScroll:true});};el.addEventListener('click',select);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}});});
}
function showHouse(){const p=chart.planets.filter(p=>p.house===selected);$('#house-detail').textContent=`House ${selected} · ${topics[selected-1]} · ${SIGNS[(chart.ascSign+selected-1)%12]}. ${p.length?p.map(p=>p.name).join(', '):'No planets here. An empty house does not mean this area of life is absent.'}`;}
function update(isExample,{date,time,preview=false}={}){
 const input={...captureProfile(form),...Object.fromEntries(new FormData(form))};
 if(date!==undefined)input.date=date;
 if(time!==undefined)input.time=time;
 if(unknownTime&&!input.time)input.time='12:00';
 const next=calculate(input,window.Astronomy);
 const custom=input.returnLocation==='custom';
 const location=custom?{lat:input.returnLat,lon:input.returnLon}:{lat:input.lat,lon:input.lon};
 const forecastStart=new Date(input.forecastStart+'T00:00:00Z');
 const forecastError=custom&&['returnLat','returnLon'].some(key=>!input[key].trim()||!form.elements[key].validity.valid)
  ?'Enter valid current coordinates.'
  :!Number.isFinite(+forecastStart)||input.forecastStart<input.date||forecastStart.getUTCFullYear()>2089
   ?'Choose a forecast start after birth and before 2090.':'';
 if(forecastError&&!preview)throw Error(forecastError);
 chart=next;
 example=isExample;
 birthSky.update({...input,unknownTime},window.Astronomy,isExample);
 if(!preview)selected=1;
 if(time!==undefined){
  const changed=form.elements.date.value!==input.date||form.elements.time.value!==input.time;
  form.elements.date.value=input.date;
  form.elements.time.value=input.time;
  if(changed&&$('#birth-details').disabled)editBirthDetails();
 }
 if(!preview)resetBirthTimeDial();
 refreshEventCalibration();
 $('#chart-title').textContent=isExample?'A moment, mapped.':input.name.trim()?`${input.name.trim()}’s kundali`:'Your moment, mapped.';
 const birthDate=new Date(input.date+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
 const birthplace=input.city==='custom'?`${input.lat}°, ${input.lon}°`:sourceText($('#city').selectedOptions[0]);
 $('#chart-subtitle').textContent=`${isExample?'Example chart · ':''}${birthDate}, ${input.time} · ${birthplace}`;
 const activeProfile=$('#workspace-active-profile');activeProfile.hidden=isExample;activeProfile.textContent=`${input.name.trim()?input.name.trim()+' · ':''}${birthDate} · ${unknownTime?'Unknown':input.time} · ${birthplace}`;
 const moon=chart.planets.find(p=>p.name==='Moon');$('#chart-stats').innerHTML=[['RISING SIGN',SIGNS[chart.ascSign]],['MOON SIGN',SIGNS[moon.sign]],['BIRTH STAR',chart.nakshatra]].map(([k,v])=>`<div class="stat"><span>${k}</span><strong>${v}</strong></div>`).join('');
 $('#planet-table').innerHTML=chart.planets.map(p=>`<tr><td>${p.name}</td><td>${SIGNS[p.sign]}</td><td>${p.degree.toFixed(2)}°</td><td>${p.house}</td></tr>`).join('');
 drawChart();showHouse();renderChartProfile(chart);
 vargaView.update(chart,input,window.Astronomy);
 bhavaView.update(chart,input,window.Astronomy);
 renderDignity(chart);
 renderAdditionalStrengths(chart,siderealMidheaven(new Date(chart.date),Number(input.lon),window.Astronomy));
 houseContext.update(chart);
 renderAstrocartography(chart,input);
 renderTimeMachine(chart,input,window.Astronomy);
 renderBlindReplay(input);
 const entered=captureProfile(form);
 renderFamilyCheck(chart,input,candidate=>applyFamilyTime(candidate,entered),time!==undefined&&!preview);
 if(forecastError)clearLifeHistory(forecastError);
 else startLifeHistory(input,isExample,location,preview?220:0);
}
function applyFamilyTime(candidate,baseline){
 const current=captureProfile(form);
 if(birthFields.some(field=>current[field]!==baseline[field])){
  throw Error('The birth details changed. Recalculate the chart before using a suggestion.');
 }
 if(!form.checkValidity())throw Error('Complete the birth and forecast details before using a suggestion.');
 update(false,{date:candidate.date,time:candidate.time});
 $('#form-error').textContent='';
}
$('#return-location').addEventListener('change',()=>{const custom=$('#return-location').value==='custom';$('#return-coordinates').hidden=!custom;form.elements.returnLat.required=custom;form.elements.returnLon.required=custom;});
function calculateFromForm(scrollToChart=false){
 try{
  update(false);
  $('#form-error').textContent='';
  if(!unknownTime&&form.elements.time.value){collapseBirthAdjusters();if(scrollToChart)widgets.set('profile-section',true,false);}
  if(scrollToChart&&unknownTime){widgets.set('event-calibration',false);$('#event-calibration').scrollIntoView({behavior:'smooth',block:'start'});}
  else if(scrollToChart){widgets.set('kundali-output',false,false);$('#kundali-output').scrollIntoView({behavior:'smooth',block:'start'});}
 }catch(error){
  $('#form-error').textContent=error.message;
 }
}
form.addEventListener('submit',event=>{
 event.preventDefault();
 calculateFromForm(true);
});
const editBirthDetails=setupLocations(form,()=>{
 setUnknown(initialUnknown.checked);
 if(form.reportValidity()){
  resetFamilyCounts();
  calculateFromForm();
 }
});
const exampleBirth=captureProfile(form);
function useDialTime(time){
 try{
  const entered=captureProfile(form);
  const isExample=example&&birthFields.every(field=>field==='time'||entered[field]===exampleBirth[field]);
  update(isExample,{time,preview:true});
  $('#form-error').textContent='';
 }catch(error){return error.message;}
}
const resetBirthTimeDial=setupBirthTimeDial(form,window.Astronomy,useDialTime);
const refreshEventCalibration=setupEventCalibration(form,time=>{
 const wasUnknown=unknownTime;
 if(wasUnknown)setUnknown(false);
 const message=useDialTime(time);
 if(message&&wasUnknown)setUnknown(true);
 if(!message){resetBirthTimeDial();collapseBirthAdjusters();widgets.set('kundali-output',false,false);$('#kundali-output').scrollIntoView({behavior:'smooth',block:'start'});$('#chart-title').focus({preventScroll:true});}
 return message;
},setUnknown);
form.addEventListener('change',event=>{
 if(event.target.id==='profile-select')setUnknown(initialUnknown.checked);
});
$('#download').addEventListener('click',()=>{const svg=$('#chart svg').cloneNode(true);svg.querySelectorAll('[tabindex]').forEach(n=>n.removeAttribute('tabindex'));const style=document.createElementNS('http://www.w3.org/2000/svg','style');style.textContent='.cell{fill:#faf8ef;stroke:#aaa88c;stroke-width:1.2}.sign-label{font:11px sans-serif;fill:#7f846f}.planet-label{font:600 12px sans-serif;fill:#3b503d}.asc-label{font:9px sans-serif;fill:#ae633f}';svg.prepend(style);const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));const a=document.createElement('a');a.href=url;a.download='vedik-kundali.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
try{update(true);}catch(e){$('#form-error').textContent='The chart engine could not load. Please refresh the page.';console.error(e);}
