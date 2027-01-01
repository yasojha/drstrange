import {captureProfile,readProfiles} from './profiles.js';
import {readAccountSession,renderAccountLinks} from './account-client.js';
import {createProfileClient,sortProfilesByUpdatedAt} from './profile-client.js';
// Coordinates are city centres, not hospital-level positions.
export const places = [
 ['Delhi','New Delhi','Delhi',28.6139,77.209],
 ['Bikaner','Bikaner','Rajasthan',28.0229,73.3119],
 ['Jaipur','Jaipur','Rajasthan',26.9124,75.7873],
 ['Jodhpur','Jodhpur','Rajasthan',26.2389,73.0243],
 ['Udaipur','Udaipur','Rajasthan',24.5854,73.7125],
 ['Ajmer','Ajmer','Rajasthan',26.4499,74.6399],
 ['Mumbai','Mumbai','Maharashtra',19.076,72.8777],
 ['Pune','Pune','Maharashtra',18.5204,73.8567],
 ['Bengaluru','Bengaluru','Karnataka',12.9716,77.5946],
 ['Kolkata','Kolkata','West Bengal',22.5726,88.3639],
 ['Chennai','Chennai','Tamil Nadu',13.0827,80.2707],
 ['Hyderabad','Hyderabad','Telangana',17.385,78.4867],
 ['Ahmedabad','Ahmedabad','Gujarat',23.0225,72.5714],
 ['Lucknow','Lucknow','Uttar Pradesh',26.8467,80.9462],
 ['Noida','Noida','Uttar Pradesh',28.5355,77.391],
 ['Gurugram','Gurugram','Haryana',28.4595,77.0266],
 ['Chandigarh','Chandigarh','Chandigarh',30.7333,76.7794],
 ['Bhopal','Bhopal','Madhya Pradesh',23.2599,77.4126],
 ['Patna','Patna','Bihar',25.5941,85.1376],
 ['Kochi','Kochi','Kerala',9.9312,76.2673]
];
export function setupLocations(form, onProfileSelected, {restoreId,publicMode=false,onSession=()=>{},onProfileChange=()=>{}}={}) {
 const $=s=>document.querySelector(s), city=$('#city'), state=$('#birth-state'), status=$('#location-status');
 for(const name of [...new Set(places.map(p=>p[2]))].sort()) state.add(new Option(name,name));
 function render(preferred='') {
  city.replaceChildren();
  for(const p of places.filter(p=>!state.value||p[2]===state.value)) city.add(new Option(`${p[1]}, ${p[2]}, India`,p[0]));
  city.add(new Option('Other place / enter coordinates','custom'));
  if(preferred&&[...city.options].some(o=>o.value===preferred))city.value=preferred;
 }
 function select() {
  const p=places.find(p=>p[0]===city.value);
  if(p){form.elements.lat.value=p[3];form.elements.lon.value=p[4];form.elements.offset.value=5.5;status.textContent=`${p[1]}, ${p[2]}, India · City centre coordinates selected.`;}
  else {$('#location-details').open=true;status.textContent='Enter the birthplace coordinates and its UTC offset on the birth date.';}
 }
 render('Delhi');
 state.addEventListener('change',()=>{render();select();});
 city.addEventListener('change',select);
 for(const key of ['lat','lon'])form.elements[key].addEventListener('input',()=>{city.value='custom';status.textContent='Custom birthplace coordinates. Check the UTC offset at birth.';});
 const selector=$('#profile-select');
 const details=$('#birth-details'), editButton=$('#edit-birth-details');
 const deleteButton=$('#delete-profile'), locationButton=$('#use-current-location');
 let locationRequest=0;
 const repository=createProfileClient();
 let saved=new Map(), signedIn=false, busy=false, publicBirthplace=null;
 function selectedProfile(){return saved.get(selector.value.slice(6));}
 function updateHeader(){
  const profile=selectedProfile(), header=$('#workspace-active-profile');
  if(!header)return;
  header.textContent=profile?.label||form.elements.name.value.trim()||'Guest chart';
  header.toggleAttribute('data-i18n-skip',!!(profile?.label||form.elements.name.value.trim()));
 }
 const saveButton=$('#save-my-details'), guest=$('#profile-guest'), cloud=$('#cloud-profile-controls');
 const notice=$('#profile-account-status'), accountLink=$('#profile-account-link'), importButton=$('#import-local-profiles');
 function refresh(preferred=selector.value) {
  selector.replaceChildren(new Option('Enter details manually',''));
  for(const profile of sortProfilesByUpdatedAt(saved.values()))selector.add(new Option(profile.label,'cloud:'+profile.id));
  if([...selector.options].some(option=>option.value===preferred))selector.value=preferred;
  updateProfileButtons();
 }
 function updateProfileButtons(){
  const selected=selector.value.startsWith('cloud:');
  saveButton.disabled=publicMode||busy||!signedIn;
  deleteButton.disabled=busy||!signedIn||!selected;
  deleteButton.hidden=!selected;
  editButton.disabled=publicMode||busy;
  selector.disabled=busy;
  importButton.disabled=busy||!signedIn;
 }
 function setBusy(value){busy=value;updateProfileButtons();}
 function markGuest(message){
  signedIn=false;saved.clear();guest.hidden=false;cloud.hidden=true;onSession(null);
  notice.textContent=message||'';refresh('');
 }
 async function reload(){
  const session=await readAccountSession();
  renderAccountLinks(document,session.user);
  if(!session.ready||!session.user){ markGuest(session.ready?'':'Account services are not available yet.');return; }
  const profiles=await repository.list();
  saved=new Map(profiles.map(profile=>[profile.id,profile]));
  signedIn=true;guest.hidden=true;cloud.hidden=false;onSession(session.user);
  accountLink.href='./signin.html';
  try{importButton.hidden=!Object.keys(readProfiles(localStorage)).length;}catch{importButton.hidden=true;}
  refresh('');
  if(restoreId&&saved.has(restoreId)&&!form.elements.date.value){selector.value='cloud:'+restoreId;applySelectedProfile({restoring:true});}
 }
 selector.addEventListener('change',applySelectedProfile);
 function editBirthDetails(){
  details.closest('.collapsible-widget')?.dispatchEvent(new Event('expandwidget'));
  lockDetails(false);
  updateProfileButtons();
  status.textContent='You can edit the birth details below.';
 }
 editButton.addEventListener('click',()=>{
  editBirthDetails();form.elements.name.focus();
 });
 refresh();if(publicMode){guest.hidden=true;cloud.hidden=true;locationButton.disabled=true;}else reload().catch(()=>markGuest('Account services are not available yet.'));
 saveButton.addEventListener('click',async()=>{
  if(!signedIn||busy||!form.reportValidity())return;
  const current=selectedProfile(),name=form.elements.name.value.trim();
  const label=current&&name===(current.birth.name||'').trim()?current.label:name||current?.label;
  if(!label){status.textContent='Give this profile a name.';form.elements.name.focus();return;}
  const input={label,birth:captureProfile(form)};
  const id=selector.value.startsWith('cloud:')?selector.value.slice(6):null;
  setBusy(true);
  try{
   const result=id?await repository.update(id,input):await repository.create(input);
   saved.set(result.id,result);refresh('cloud:'+result.id);lockDetails(true);updateHeader();onProfileChange(result.id);status.textContent='Profile saved to your account.';
  }catch(error){status.textContent=error.message;}
  finally{setBusy(false);}
 });
 importButton.addEventListener('click',async()=>{
  if(!signedIn||busy)return;
  let local={};
  try{local=readProfiles(localStorage);}catch{}
  if(!Object.keys(local).length)return;
  if(!confirm('Import the saved profiles on this device into your signed-in account?'))return;
  setBusy(true);let imported=0,skipped=0;
  try{
   for(const [label,birth] of Object.entries(local)){
    if([...saved.values()].some(p=>p.label===label)){skipped++;continue;}
    try{const result=await repository.create({label,birth:{...birth,unknownTime:birth.unknownTime===true}});saved.set(result.id,result);imported++;}
    catch{skipped++;}
   }
   refresh();status.textContent='Import finished. '+imported+' added, '+skipped+' skipped.';
  }finally{setBusy(false);}
 });
 function lockDetails(locked){
  details.disabled=locked;
  details.hidden=locked;
  const summary=$('#profile-summary');
  summary.hidden=!locked;
  if(locked){
   $('#profile-summary-date').textContent=new Date(form.elements.date.value+'T12:00:00Z').toLocaleDateString(document.documentElement.lang==='hi'?'hi-IN':'en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
   $('#profile-summary-time').textContent=$('#form-unknown-time').checked?'Unknown':form.elements.time.value;
   $('#profile-summary-place').textContent=publicBirthplace||(city.value==='custom'?`${form.elements.lat.value}°, ${form.elements.lon.value}°`:city.selectedOptions[0]?.textContent||'');
  }
  editButton.hidden=publicMode||!locked;
  saveButton.hidden=publicMode||locked;
  form.dispatchEvent(new Event('birthdetailschange'));
 }
 function applySelectedProfile({restoring=false}={}){
  ++locationRequest;
  locationButton.disabled=false;
  lockDetails(false);
  updateProfileButtons();
  if(!selector.value){
   $('#form-unknown-time').checked=false;
   updateHeader();onProfileChange(null);
   status.textContent='You can edit the birth details below.';
   return;
  }
  const item=saved.get(selector.value.slice(6));
  if(!item)return;
  const name=item.label,profile=item.birth;
  const place=places.find(p=>p[0]===profile.city);
  state.value=place?.[2]||'';render(place?.[0]||'custom');
  for(const key of ['name','gender','date','time','returnLat','returnLon'])form.elements[key].value=profile[key]??'';
  $('#form-unknown-time').checked=profile.unknownTime===true;
  form.elements.time.required=profile.unknownTime!==true;
  form.elements.lat.value=profile.lat??place?.[3]??'';
  form.elements.lon.value=profile.lon??place?.[4]??'';
  form.elements.offset.value=profile.offset??(place?5.5:'');
  form.elements.returnLocation.value=profile.returnLocation==='custom'?'custom':'birth';
  $('#return-location').dispatchEvent(new Event('change'));
  $('#location-details').open=!place;
  updateHeader();
  if([...details.elements].some(control=>control.validity&&!control.validity.valid)){
   status.textContent=`Loaded “${name}”. Complete the birth details below.`;
   return;
  }
  lockDetails(true);
  status.textContent=`Loaded “${name}”. Birth details are locked.`;
  onProfileSelected({restoring});
 }
 deleteButton.addEventListener('click',async()=>{
  if(!signedIn||busy||!selector.value.startsWith('cloud:'))return;
  const id=selector.value.slice(6);
  if(!confirm('Delete this saved profile from your account?'))return;
  setBusy(true);
  try{await repository.remove(id);saved.delete(id);refresh('');lockDetails(false);updateHeader();onProfileChange(null);status.textContent='Profile deleted from your account.';}
  catch(error){status.textContent=error.message;}
  finally{setBusy(false);}
 });
 locationButton.addEventListener('click',()=>{
  if(!navigator.geolocation){status.textContent='Location is unavailable in this browser. Select a city or enter coordinates.';return;}
  const request=++locationRequest;locationButton.disabled=true;status.textContent='Waiting for your location permission…';
  navigator.geolocation.getCurrentPosition(position=>{
   if(request!==locationRequest)return;
   locationButton.disabled=false;
   const {latitude,longitude,accuracy}=position.coords;
   if(Math.abs(latitude)>65){status.textContent='This chart engine supports latitudes from 65° south to 65° north. Your location is outside that range.';return;}
   state.value='';render('custom');form.elements.lat.value=latitude.toFixed(6);form.elements.lon.value=longitude.toFixed(6);$('#location-details').open=true;
   form.dispatchEvent(new Event('birthdetailschange'));
   status.textContent=`Current position selected (approximately ${Math.round(accuracy)} m accuracy). Use it only if this is your birthplace. Check the UTC offset at birth; GPS does not provide historical time zones.`;
  },error=>{if(request!==locationRequest)return;locationButton.disabled=false;status.textContent=error.code===1?'Location permission was denied. Select a city or enter coordinates instead.':'Could not get your location. Select a city or enter coordinates instead.';},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 });
 editBirthDetails.restoreGuest=(birth)=>{
  const place=places.find(p=>p[0]===birth.city);
  state.value=place?.[2]||'';render(place?.[0]||'custom');
  for(const key of ['name','gender','date','time','lat','lon','offset','returnLat','returnLon'])form.elements[key].value=birth[key]??'';
  $('#form-unknown-time').checked=birth.unknownTime===true;
  form.elements.returnLocation.value=birth.returnLocation==='custom'?'custom':'birth';
  $('#return-location').dispatchEvent(new Event('change'));
  $('#location-details').open=!place;
  lockDetails(false);
 };
 editBirthDetails.restorePublic=(birth)=>{
  if(!publicMode)throw Error('Public profile mode required.');
  publicBirthplace=birth.city;
  editBirthDetails.restoreGuest(birth);
  lockDetails(true);updateHeader();
 };
 return editBirthDetails;
}
