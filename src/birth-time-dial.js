import {BIRTH_DAY_LENGTH, calculateBirthDay, MINUTE} from './birth-day.js';

const lanes = [
 {id:'lagna', title:'Lagna', detail:'Rising sign'},
 {id:'rashi', title:'Moon Rashi', detail:'Moon sign'},
 {id:'nakshatra', title:'Nakshatra', detail:'Birth star · naming sound'}
];
const hours = [0, 6, 12, 18, 24];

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

function windowLabel(segment) {
 return `${clock(segment.start, true)}–${clock(segment.end, true)}`;
}

function previewMinute(time) {
 const [hour, minute] = time.split(':').map(Number);
 return Number.isInteger(hour) && Number.isInteger(minute) ? hour * 60 + minute : 0;
}

export function setupBirthTimeDial(form, astronomy) {
 const $ = selector => document.querySelector(selector);
 const panel = $('#birth-time-dial');
 const slider = $('#birth-time-slider');
 const apply = $('#apply-birth-time');
 const content = $('#birth-time-content');
 const error = $('#birth-time-error');
 const recorded = $('#birth-time-recorded');
 const windowList = $('#birth-time-windows');
 let day;
 let dayKey;
 let formTime;
 let queued;

 function displaySelection() {
  const minute = Number(slider.value);
  const elapsed = minute * MINUTE;
  const time = clock(elapsed);
  panel.style.setProperty('--selection', `${elapsed / BIRTH_DAY_LENGTH * 100}%`);
  $('#birth-time-preview').textContent = time;
  slider.setAttribute('aria-valuetext', time);
  const position = previewMinute(formTime) * MINUTE / BIRTH_DAY_LENGTH * 100;
  panel.style.setProperty('--recorded', `${position}%`);
  recorded.textContent = formTime ? `Entered time ${formTime}` : 'Enter a birth time to calculate the chart.';
  for (const {id} of lanes) {
   const index = day[id].findIndex(segment => elapsed >= segment.start && elapsed < segment.end);
   const segment = day[id][index];
   panel.querySelector(`[data-value="${id}"]`).textContent = segmentLabel(segment);
   panel.querySelector(`[data-range="${id}"]`).textContent = windowLabel(segment);
   for (const band of panel.querySelectorAll(`[data-track="${id}"] button`)) {
    band.setAttribute('aria-pressed', String(Number(band.dataset.index) === index));
   }
  }
  apply.disabled = time === formTime;
  $('#birth-time-profile-note').hidden = !form.querySelector('fieldset').disabled || apply.disabled;
 }

 function selectSegment(segment) {
  const firstMinute = Math.ceil(segment.start / MINUTE);
  const lastMinute = Math.min(1439, Math.ceil(segment.end / MINUTE) - 1);
  slider.value = String(firstMinute <= lastMinute
   ? Math.floor((firstMinute + lastMinute) / 2)
   : Math.min(1439, Math.floor(segment.start / MINUTE)));
  displaySelection();
 }

 function renderWindows() {
  for (const {id} of lanes) {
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
    if (segment.syllable) {
     const star = document.createElement('span');
     star.className = 'birth-time-track-star';
     star.textContent = segment.name;
     const sound = document.createElement('span');
     sound.textContent = segment.syllable + ' ' + segment.devanagari;
     button.append(star, sound);
    } else {
     button.textContent = id === 'lagna' ? segment.name.slice(0, 3) : segment.name;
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

 function refresh() {
  const input = Object.fromEntries(['date','time','lat','lon','offset'].map(name => [name, form.elements[name].value]));
  const key = JSON.stringify([input.date, input.lat, input.lon, input.offset]);
  try {
   if (key !== dayKey) {
    day = calculateBirthDay(input, astronomy);
    renderWindows();
    dayKey = key;
    const date = new Intl.DateTimeFormat('en-IN', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
    $('#birth-time-date').textContent = `${date.format(new Date(input.date + 'T12:00:00Z'))} · ${offsetLabel(input.offset)}`;
   }
   if (input.time !== formTime || slider.dataset.dayKey !== key) {
    formTime = input.time;
    slider.dataset.dayKey = key;
    slider.value = String(previewMinute(formTime));
   }
   error.hidden = true;
   content.hidden = false;
   displaySelection();
  } catch (problem) {
   content.hidden = true;
   error.hidden = false;
   error.textContent = problem.message;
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
 form.addEventListener('birthdetailschange', refresh);
 slider.addEventListener('input', displaySelection);
 apply.addEventListener('click', () => {
  const time = clock(Number(slider.value) * MINUTE);
  if (!form.reportValidity()) return;
  if (form.querySelector('fieldset').disabled) $('#edit-birth-details').click();
  form.elements.time.value = time;
  refresh();
  slider.focus({preventScroll:true});
  form.requestSubmit();
 });
 for (const hour of hours) {
  const tick = document.createElement('span');
  tick.textContent = clock(hour * 60 * MINUTE);
  $('#birth-time-ticks').append(tick);
 }
 refresh();
}
