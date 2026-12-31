import {setupHoldRepeat} from './hold-repeat.js';
// A second set of controls for the same birth-time dial, not a second chart.
const storageKey = 'v-dimensions.dial-dock';
export const outputWidgets = Object.freeze([
 ['birth-universe','Birth perspective'],
 ['appearance','Appearance cues'],
 ['mind-map','Mind map'],
 ['kundali-output','Kundali'],
 ['time-machine','Kundali time machine'],
 ['family-check','Family count check'],
 ['event-calibration','Event Calibration'],
 ['blind-replay','Blind Replay'],
 ['astrocartography','Astrocartography'],
 ['insight-dashboard','Life signals'],
 ['life-section','Life timeline']
]);

export function readDockPreferences(storage) {
 try {
  const saved = JSON.parse(storage.getItem(storageKey));
  return {
   pinned: saved?.pinned === true,
   favorite: outputWidgets.some(([id])=>id===saved?.favorite) ? saved.favorite : 'appearance'
  };
 } catch {
  return {pinned:false,favorite:'appearance'};
 }
}

function savePreferences(storage, preferences) {
 try { storage.setItem(storageKey, JSON.stringify(preferences)); } catch { /* Keep in-page state when storage is blocked. */ }
}

export function minuteClock(minute) {
 return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
}

export function setupDialDock(onMinuteChange) {
 const $ = selector => document.querySelector(selector);
 const dock = $('#dial-dock');
 const toggle = $('#pin-birth-dial');
 const close = $('#unpin-birth-dial');
 const slider = $('#dock-time-slider');
 const minus = $('#dock-time-minus');
 const plus = $('#dock-time-plus');
 const favorite = $('#dock-favorite');
 const jump = $('#dock-jump');
 const status = $('#dock-status');
 let storage;
 try { storage = window.localStorage; } catch { /* Storage can be blocked. */ }
 let preferences = readDockPreferences(storage);
 let ready = false;
 for (const [id,label] of outputWidgets) favorite.add(new Option(label,id));
 favorite.value = preferences.favorite;

 function measure() {
  if (!dock.hidden) document.documentElement.style.setProperty('--dial-dock-space', dock.offsetHeight + 20 + 'px');
 }
 function renderPinned() {
  dock.hidden = !preferences.pinned;
  toggle.setAttribute('aria-pressed', String(preferences.pinned));
  document.body.classList.toggle('dial-docked',preferences.pinned);
  if (preferences.pinned) measure();
  else document.documentElement.style.removeProperty('--dial-dock-space');
 }
 function setPinned(pinned) {
  preferences = {...preferences,pinned};
  savePreferences(storage,preferences);
  renderPinned();
 }
 function jumpToFavorite() {
  const target = document.getElementById(preferences.favorite);
  if(target&&document.body.classList.contains('single-card-workspace')){document.dispatchEvent(new CustomEvent('workspace:navigate',{cancelable:true,detail:{destination:preferences.favorite}}));return;}
  if (!target || target.hidden) {
   status.textContent = 'This widget is not available yet.';
   return;
  }
  status.textContent = '';
  target.dispatchEvent(new Event('expandwidget'));
  target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 function selectMinute(value) {
  if (!ready) return;
  onMinuteChange(Math.max(0,Math.min(1439,Number(value))));
 }
 toggle.addEventListener('click',()=>setPinned(!preferences.pinned));
 close.addEventListener('click',()=>{
  setPinned(false);
  toggle.focus({preventScroll:true});
 });
 favorite.addEventListener('change',()=>{
  preferences = {...preferences,favorite:favorite.value};
  savePreferences(storage,preferences);
  status.textContent = '';
 });
 jump.addEventListener('click',jumpToFavorite);
 slider.addEventListener('input',()=>selectMinute(slider.value));
 setupHoldRepeat(minus,()=>selectMinute(Number(slider.value)-1));
 setupHoldRepeat(plus,()=>selectMinute(Number(slider.value)+1));
 if (typeof ResizeObserver === 'function') new ResizeObserver(measure).observe(dock);
 window.addEventListener('resize',measure);
 renderPinned();

 return {
  sync({minute,lagna,nakshatra,message='',valid=true}) {
   ready=valid;
   if (valid) {
    slider.value=String(minute);
    const time=minuteClock(minute);
    slider.setAttribute('aria-valuetext',time);
    $('#dock-time-value').textContent=time;
    $('#dock-chart-summary').textContent=lagna+' · '+nakshatra;
   } else {
    $('#dock-time-value').textContent='—';
    $('#dock-chart-summary').textContent='';
   }
   slider.disabled=!valid;
   minus.disabled=!valid||minute===0;
   plus.disabled=!valid||minute===1439;
   status.textContent=message;
   measure();
  }
 };
}
