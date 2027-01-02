import './vendor/astronomy.js';
import {sourceText} from './i18n.js';
import {setupLocations} from './locations.js';
import {loadPublicProfile,publicBirthInput,isDisputedBirth} from './public-chart.js';
import {captureProfile} from './profiles.js';
import {calculate,SIGNS} from './engine.js';
import {northIndianChart} from './kundali-chart.ts';
import {startLifeHistory,clearLifeHistory} from './history-view.js';
import {resetFamilyCounts,renderFamilyCheck} from './family-view.js';
import {setupBirthTimeDial} from './birth-time-dial.js';
import {setupWorkspaceView,readLastChart,writeLastChart,workspaceDestination,workspaceCard} from './workspace-view.js';
import {createViewportWidgets} from './viewport-widgets.js';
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
import {renderYogaExplorer} from './yoga-view.js';
const $=s=>document.querySelector(s),form=$('#birth-form');
let chart,example=false,selected=1;
let storage;try{storage=localStorage;}catch{}
const publicChartId=new URLSearchParams(location.search).get('publicProfile');
const publicMode=publicChartId!==null;
let activePublicProfile=null;
const previous=publicMode?null:readLastChart(storage);
const initialHash=location.hash;
const workspace=setupWorkspaceView();
if(publicMode){
 document.body.classList.add('public-chart-mode');
 $('#public-chart-disclaimer').hidden=false;
 $('#public-profile-controls').hidden=false;
 workspace.show('profile-section',{history:false,focus:false});
}
let pendingHistory=null;
const historyDestinations=new Set(['workspace-overview','maraka-panel']);
function ensureHistory(){
 if(!pendingHistory||!historyDestinations.has(workspace.active))return;
 const {input,isExample,location,delay,error,unknownTime}=pendingHistory;
 pendingHistory=null;
 if(error)clearLifeHistory(error);else startLifeHistory(input,isExample,location,delay,publicMode,unknownTime);
}
document.addEventListener('workspace:viewchange',ensureHistory);
const widgets=setupWidgets();
const viewport=createViewportWidgets();
const refreshKundali=viewport.register(['kundali-output']);
const refreshHouse=viewport.register(['house-lords']);
const refreshFamily=viewport.register(['family-check']);
const refreshSky=viewport.register(['birth-universe']);
const refreshProfile=viewport.register(['appearance','mind-map']);
const refreshVargas=viewport.register(['divisional-charts']);
const refreshBhava=viewport.register(['bhav-chalit']);
const refreshDignity=viewport.register(['planetary-strength']);
const refreshYogas=viewport.register(['classical-yogas']);
const refreshMachine=viewport.register(['time-machine']);
const refreshMap=viewport.register(['astrocartography']);
function collapseBirthAdjusters(){for(const id of birthAdjustmentWidgets)if(workspace.active!==id)widgets.set(id,true,false);}
const birthSky=setupBirthSky();
const vargaView=setupDivisionalView($('#divisional-charts'));
const bhavaView=setupBhavaView($('#bhav-chalit'));
const houseContext=setupHouseContext($('#house-lords'));
const initialUnknown=$('#form-unknown-time'),dialUnknown=$('#birth-unknown-time');
let unknownTime=false;
function setUnknown(value){
 if(publicMode)value=false;
 const changed=unknownTime!==value;
 unknownTime=value;
 initialUnknown.checked=dialUnknown.checked=value;
 $('#form-unknown-hint').hidden=$('#birth-unknown-hint').hidden=!value;
 if(changed&&value&&$('#pin-birth-dial').getAttribute('aria-pressed')==='true')$('#unpin-birth-dial').click();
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
  :!Number.isFinite(+forecastStart)||input.forecastStart<input.date||forecastStart.getUTCFullYear()>2100
   ?'Choose a forecast start after birth and by 2100.':'';
 if(forecastError&&!preview)throw Error(forecastError);
 chart=next;
 example=isExample;
 refreshSky(()=>birthSky.update({...input,unknownTime},window.Astronomy,isExample));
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
 const birthplace=activePublicProfile?.birth.city??(input.city==='custom'?`${input.lat}°, ${input.lon}°`:sourceText($('#city').selectedOptions[0]));
 $('#chart-subtitle').textContent=`${isExample?'Example chart · ':''}${birthDate}, ${input.time} · ${birthplace}`;
 const activeProfile=$('#workspace-active-profile'),profileSelect=$('#profile-select');
 const profileLabel=profileSelect.value?sourceText(profileSelect.selectedOptions[0]):input.name.trim();
 activeProfile.textContent=isExample?'Example chart':profileLabel||'Guest chart';
 activeProfile.toggleAttribute('data-i18n-skip',!isExample&&!!profileLabel);
 activeProfile.title=profileLabel||'Open profiles';
 const moon=chart.planets.find(p=>p.name==='Moon');$('#chart-stats').innerHTML=[['RISING SIGN',SIGNS[chart.ascSign]],['MOON SIGN',SIGNS[moon.sign]],['BIRTH STAR',chart.nakshatra]].map(([k,v])=>`<div class="stat"><span>${k}</span><strong>${v}</strong></div>`).join('');
 $('#planet-table').innerHTML=chart.planets.map(p=>`<tr><td>${p.name}</td><td>${SIGNS[p.sign]}</td><td>${p.degree.toFixed(2)}°</td><td>${p.house}</td></tr>`).join('');
 refreshKundali(()=>{drawChart();showHouse();});
 refreshProfile(()=>renderChartProfile(next));
 refreshVargas(()=>vargaView.update(next,input,window.Astronomy));
 refreshBhava(()=>bhavaView.update(next,input,window.Astronomy));
 refreshDignity(()=>{
  renderDignity(next);
  renderAdditionalStrengths(next,siderealMidheaven(new Date(next.date),Number(input.lon),window.Astronomy));
 });
 refreshHouse(()=>houseContext.update(next));
 refreshYogas(()=>renderYogaExplorer($('#classical-yogas'),next,unknownTime));
 refreshMap(()=>renderAstrocartography(next,input));
 refreshMachine(()=>renderTimeMachine(next,input,window.Astronomy));
 renderBlindReplay(input);
 const entered=captureProfile(form);
 refreshFamily(()=>renderFamilyCheck(next,input,candidate=>applyFamilyTime(candidate,entered),time!==undefined&&!preview));
 const wasPending=!!pendingHistory;
 pendingHistory={input,isExample,location,delay:preview?220:0,error:forecastError,unknownTime};
 if(!historyDestinations.has(workspace.active)){if(!wasPending)clearLifeHistory(forecastError||'Calculating your timeline…');}
 else ensureHistory();
 const profileId=$('#profile-select').value.slice(6);
 if(!publicMode)writeLastChart(storage,profileId?{kind:'profile',id:profileId}:{kind:'guest',birth:captureProfile(form),forecastStart:input.forecastStart});
}
function applyFamilyTime(candidate,baseline){
 if(publicMode)throw Error("Public birth details are read-only.");
 const current=captureProfile(form);
 if(birthFields.some(field=>current[field]!==baseline[field])){
  throw Error('The birth details changed. Recalculate the chart before using a suggestion.');
 }
 if(!form.checkValidity())throw Error('Complete the birth and forecast details before using a suggestion.');
 update(false,{date:candidate.date,time:candidate.time});
 $('#form-error').textContent='';
}
$('#return-location').addEventListener('change',()=>{const custom=$('#return-location').value==='custom';$('#return-coordinates').hidden=!custom;form.elements.returnLat.required=custom;form.elements.returnLon.required=custom;});
function calculateFromForm(openOutput=false,restore=false){
 if(publicMode&&!activePublicProfile)return false;
 try{
  update(false);
  $('#form-error').textContent='';
  if(!unknownTime&&form.elements.time.value)collapseBirthAdjusters();
  if(openOutput||!workspace.started){
   const requested=restore?workspaceDestination(initialHash.slice(1)):null;
   const destination=requested&&(requested==='workspace-landing'||document.getElementById(workspaceCard(requested))?.hasAttribute('data-workspace-card'))?requested:unknownTime?'event-calibration':'workspace-overview';
   workspace.start(destination);
  }
  return true;
 }catch(error){
  $('#form-error').textContent=error.message;
  return false;
 }
}
form.addEventListener('submit',event=>{
 event.preventDefault();
 calculateFromForm(true);
});
const editBirthDetails=setupLocations(form,({restoring=false}={})=>{
 setUnknown(initialUnknown.checked);
 if(form.reportValidity()){
  resetFamilyCounts();
  calculateFromForm(true,restoring);
 }
},{
 publicMode,
 restoreId:previous?.kind==='profile'?previous.id:undefined,
 onSession:user=>{
  $('#landing-profiles').hidden=!user;
 },
 onProfileChange:id=>{
  if(id)writeLastChart(storage,{kind:'profile',id});
  else writeLastChart(storage,null);
 }
});
function useDialTime(time){
 if(publicMode)return "Public birth details are read-only.";
 try{
  update(false,{time,preview:true});
  $('#form-error').textContent='';
 }catch(error){return error.message;}
}
const resetBirthTimeDial=setupBirthTimeDial(form,window.Astronomy,useDialTime);
const refreshEventCalibration=setupEventCalibration(form,time=>{
 const wasUnknown=unknownTime;
 if(wasUnknown)setUnknown(false);
 const message=useDialTime(time);
 if(message&&wasUnknown)setUnknown(true);
 if(!message){resetBirthTimeDial();collapseBirthAdjusters();workspace.start('kundali-output');$('#chart-title').focus({preventScroll:true});}
 return message;
},setUnknown);
form.addEventListener('change',event=>{
 if(event.target.id==='profile-select')setUnknown(initialUnknown.checked);
});
$('#download').addEventListener('click',()=>{const svg=$('#chart svg').cloneNode(true);svg.querySelectorAll('[tabindex]').forEach(n=>n.removeAttribute('tabindex'));const style=document.createElementNS('http://www.w3.org/2000/svg','style');style.textContent='.cell{fill:#faf8ef;stroke:#aaa88c;stroke-width:1.2}.sign-label{font:11px sans-serif;fill:#7f846f}.planet-label{font:600 12px sans-serif;fill:#3b503d}.asc-label{font:9px sans-serif;fill:#ae633f}';svg.prepend(style);const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));const a=document.createElement('a');a.href=url;a.download='vedik-kundali.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
if(publicMode){
 initialUnknown.disabled=dialUnknown.disabled=true;
 (async()=>{
  const status=$('#public-profile-status');
  try{
   const profile=await loadPublicProfile(publicChartId);
   const birth=publicBirthInput(profile);
   activePublicProfile=profile;
   editBirthDetails.restorePublic(birth);
   setUnknown(false);
   const disputed=isDisputedBirth(profile);
   $('#public-disputed-time-warning').hidden=!disputed;
   $('#public-profile-rating').textContent=(disputed?'Disputed birth time (DD)':'Rodden '+profile.rating)+' · '+profile.ratingNote;
   for(const source of profile.sources){
    const li=document.createElement('li'),a=document.createElement('a');
    a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=source.label;li.append(a);$('#public-profile-sources').append(li);
   }
   status.textContent='Public birth details are read-only.';
   if(!calculateFromForm(true,true))throw Error($('#form-error').textContent||'Chart calculation unavailable.');
  }catch(error){
   activePublicProfile=null;status.textContent=error.message;
   if(error.status===401){const a=document.createElement('a');a.href='./signin.html?returnTo=%2Fexplore.html';a.textContent='Sign in to explore';status.append(' ',a);}
  }
 })();
}else if(previous?.kind==='guest'){
 try{
  editBirthDetails.restoreGuest(previous.birth);
  if(previous.forecastStart)form.elements.forecastStart.value=previous.forecastStart;
  setUnknown(initialUnknown.checked);
  if(form.checkValidity())calculateFromForm(true,true);
  else workspace.show('profile-section',{history:false,focus:false});
 }catch{workspace.show('profile-section',{history:false,focus:false});}
}
