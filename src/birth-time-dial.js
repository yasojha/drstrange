import {BIRTH_DAY_LENGTH, calculateBirthDay, MINUTE, nakshatraSpans} from './birth-day.js';
import {SIGNS} from './engine.js';
import {setupHoldRepeat} from './hold-repeat.js';
import {setupDialDock} from './dial-dock.js';

const lanes = ['lagna', 'rashi', 'nakshatra', 'pada'];
const hours = [0, 6, 12, 18, 24];
const lastMinuteOfDay = BIRTH_DAY_LENGTH / MINUTE - 1;
const zodiacSymbols = ['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'];

function clock(elapsed, seconds = false) {
 const total = Math.floor(elapsed / 1000);
 const pad = value => String(value).padStart(2, '0');
 const time = pad(Math.floor(total / 3600)) + ':' + pad(Math.floor(total / 60) % 60);
 return seconds && total % 60 ? time + ':' + pad(total % 60) : time;
}

function offsetLabel(value) {
 const minutes = Math.round(Math.abs(Number(value)) * 60);
 return 'UTC' + (Number(value) < 0 ? '−' : '+') + clock(minutes * MINUTE);
}

function segmentLabel(segment) {
 return segment.syllable
  ? `${segment.name} · Pada ${segment.pada} · ${segment.syllable} ${segment.devanagari}`
  : segment.name;
}

function renderLagnaSign(container, name) {
 const symbol = document.createElement('span');
 symbol.className = 'birth-time-lagna-symbol';
 symbol.setAttribute('aria-hidden', 'true');
 symbol.textContent = zodiacSymbols[SIGNS.indexOf(name)] + '\uFE0E';
 const label = document.createElement('span');
 label.className = 'birth-time-lagna-name';
 label.textContent = name;
 container.replaceChildren(symbol, label);
}

function windowLabel(segment) {
 return `${clock(segment.start, true)}–${clock(segment.end, true)}`;
}

function previewMinute(time) {
 const [hour, minute] = (time||'12:00').split(':').map(Number);
 return Number.isInteger(hour) && Number.isInteger(minute) ? hour * 60 + minute : 0;
}

export function setupBirthTimeDial(form, astronomy, onTimeChange) {
 const $ = selector => document.querySelector(selector);
 const panel = $('#birth-time-dial');
 const slider = $('#birth-time-slider');
 const minus = $('#birth-time-minus');
 const plus = $('#birth-time-plus');
 const content = $('#birth-time-content');
 const error = $('#birth-time-error');
 const previewError = $('#birth-time-preview-error');
 const windowList = $('#birth-time-windows');
 let day;
 let dayKey;
 let queued;
 const dock=setupDialDock(minute=>{slider.value=String(minute);updateTime();});

 function displaySelection(message = '') {
  const minute = Number(slider.value);
  const elapsed = minute * MINUTE;
  const time = clock(elapsed);
  panel.style.setProperty('--selection', `${elapsed / BIRTH_DAY_LENGTH * 100}%`);
  $('#birth-time-preview').textContent = time;
  slider.setAttribute('aria-valuetext', time);
  const selected = {};
  for (const id of lanes) {
   const index = day[id].findIndex(segment => elapsed >= segment.start && elapsed < segment.end);
   const segment = day[id][index];
   selected[id] = segment.name;
   const value = panel.querySelector(`[data-value="${id}"]`);
   if (id === 'lagna') renderLagnaSign(value, segment.name);
   else value.textContent = id === 'pada'
    ? `Pada ${segment.pada} · ${segment.syllable} ${segment.devanagari}` : segment.name;
   panel.querySelector(`[data-range="${id}"]`).textContent = windowLabel(segment);
   for (const band of panel.querySelectorAll(`[data-track="${id}"] button`)) {
    band.setAttribute('aria-pressed', String(Number(band.dataset.index) === index));
   }
  }
  minus.disabled = minute === 0;
  plus.disabled = minute === lastMinuteOfDay;
  dock.sync({minute,lagna:selected.lagna,nakshatra:selected.nakshatra,message});
 }

 function updateTime() {
  const time = clock(Number(slider.value) * MINUTE);
  const message = onTimeChange(time);
  if(message)slider.value = String(previewMinute(form.elements.time.value));
  displaySelection(message ?? '');
  previewError.textContent = message ?? '';
 }

 function adjustTime() {
  dock.pinOnInteraction();
  updateTime();
 }

 function selectSegment(segment) {
  const firstMinute = Math.ceil(segment.start / MINUTE);
  const lastMinute = Math.min(lastMinuteOfDay, Math.ceil(segment.end / MINUTE) - 1);
  slider.value = String(firstMinute <= lastMinute
   ? Math.floor((firstMinute + lastMinute) / 2)
   : Math.min(lastMinuteOfDay, Math.floor(segment.start / MINUTE)));
  adjustTime();
 }

 function renderWindows() {
  for (const id of lanes) {
   const track = panel.querySelector(`[data-track="${id}"]`);
   const list = windowList.querySelector(`[data-windows="${id}"]`);
   track.replaceChildren();
   list.replaceChildren();
   for (const [index, segment] of day[id].entries()) {
    const description = `${segmentLabel(segment)}, ${windowLabel(segment)}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.index = index;
    button.style.flexBasis = `${(segment.end - segment.start) / BIRTH_DAY_LENGTH * 100}%`;
    button.title = description;
    button.setAttribute('aria-label', description);
    if (id === 'lagna') {
     renderLagnaSign(button, segment.name);
    } else if (segment.syllable) {
     const pada = document.createElement('span');
     pada.className = 'birth-time-track-star';
     pada.textContent = String(segment.pada);
     const sound = document.createElement('span');
     sound.textContent = segment.syllable + ' ' + segment.devanagari;
     button.append(pada, sound);
    } else {
     button.textContent = segment.name;
    }
    button.addEventListener('click', () => selectSegment(segment));
    track.append(button);

    const item = document.createElement('li');
    const pick = document.createElement('button');
    pick.type = 'button';
    const range = document.createElement('span');
    range.textContent = windowLabel(segment);
    const name = document.createElement('strong');
    name.textContent = segmentLabel(segment);
    pick.append(range, name);
    pick.addEventListener('click', () => {
     selectSegment(segment);
     slider.focus();
    });
    item.append(pick);
    list.append(item);
   }
  }
 }

 function refresh(reset = false) {
  const input = Object.fromEntries(['date','time','lat','lon','offset'].map(name => [name, form.elements[name].value]));
  const key = JSON.stringify([input.date, input.lat, input.lon, input.offset]);
  try {
   if (key !== dayKey) {
    const calculated = calculateBirthDay(input, astronomy);
    day = {...calculated, nakshatra:nakshatraSpans(calculated.nakshatra), pada:calculated.nakshatra};
    renderWindows();
    dayKey = key;
    const date = new Intl.DateTimeFormat('en-IN', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
    $('#birth-time-date').textContent = `${date.format(new Date(input.date + 'T12:00:00Z'))} · ${offsetLabel(input.offset)}`;
   }
   const minute = String(previewMinute(input.time));
   if (reset || slider.value !== minute || slider.dataset.dayKey !== key) {
    slider.dataset.dayKey = key;
    slider.value = minute;
    previewError.textContent = '';
   }
   error.hidden = true;
   content.hidden = false;
   displaySelection();
  } catch (problem) {
   content.hidden = true;
   error.hidden = false;
   error.textContent = problem.message;
   dock.sync({valid:false,message:problem.message});
  }
 }

 function scheduleRefresh() {
  clearTimeout(queued);
  queued = setTimeout(refresh, 80);
 }

 const relevantFields = new Set(['date','time','lat','lon','offset','city','birth-state','profile-select']);
 for (const event of ['input','change']) {
  form.addEventListener(event, ({target}) => {
   if (relevantFields.has(target.name) || relevantFields.has(target.id)) scheduleRefresh();
  });
 }
 form.addEventListener('birthdetailschange', () => refresh());
 slider.addEventListener('pointerdown',event=>{
  if(event.isPrimary&&event.button===0)dock.pinOnInteraction();
 });
 slider.addEventListener('input', adjustTime);
 for (const [button, delta] of [[minus,-1],[plus,1]]) {
  setupHoldRepeat(button, () => {
   slider.value = String(Math.max(0,Math.min(lastMinuteOfDay,Number(slider.value) + delta)));
   adjustTime();
  });
 }
 for (const hour of hours) {
  const tick = document.createElement('span');
  tick.textContent = clock(hour * 60 * MINUTE);
  $('#birth-time-ticks').append(tick);
 }
 refresh();
 return () => refresh(true);
}
