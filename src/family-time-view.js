import {SIGNS} from './engine.js';
import {northIndianChart} from './kundali-chart.ts';

const dateFormat = new Intl.DateTimeFormat('en-IN', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});
const displayDate = date => dateFormat.format(new Date(date + 'T12:00:00Z'));
const fitLabel = {
 match:'main estimate',
 alternate:'alternate split',
 total:'total only',
 miss:'counts differ'
};

function describeMatch({siblings, paternal}) {
 return [
  siblings && `Siblings · ${fitLabel[siblings.kind]}`,
  paternal && `Father’s side · ${fitLabel[paternal.kind]}`
 ].filter(Boolean).join('  /  ');
}

export function setupFamilyTimeSearch(panel, readOptions) {
 const $ = selector => panel.querySelector(selector);
 const button = $('#family-time-search');
 const status = $('#family-time-status');
 const results = $('#family-time-results');
 const preview = $('#family-time-preview');
 const previewError = $('#family-preview-error');
 const adjacent = $('#family-adjacent-days');
 const paternal = $('#family-use-paternal');
 let context;
 let selected;
 let worker;
 let timer;

 function clear() {
  clearTimeout(timer);
  worker?.terminate();
  worker = undefined;
  button.disabled = false;
  status.textContent = '';
  results.hidden = true;
  results.replaceChildren();
 }

 function openPreview(candidate) {
  selected = candidate;
  const moon = candidate.chart.planets.find(planet => planet.name === 'Moon');
  const chartSummary = [`${SIGNS[candidate.chart.ascSign]} Lagna`, `${SIGNS[moon.sign]} Moon`, candidate.chart.nakshatra];
  $('#family-preview-date').textContent = `${displayDate(candidate.date)} · ${candidate.time} local · ${chartSummary.join(' · ')}`;
  $('#family-preview-chart').innerHTML = northIndianChart(candidate.chart, {
   title:'Candidate North Indian kundali',
   label:'North Indian birth chart. ' + chartSummary.join(', ') + '.'
  });
  $('#family-preview-outcome').textContent = [
   candidate.comparison.siblings?.message,
   candidate.comparison.paternal && `Father’s side. ${candidate.comparison.paternal.message}`
  ].filter(Boolean).join(' ');
  previewError.textContent = '';
  preview.showModal();
 }

 function showResults(suggestions) {
  if (!suggestions.length) {
   status.textContent = adjacent.checked
    ? 'No closer family-count match across the three dates checked.'
    : 'No closer family-count match on this date. If the date is uncertain, include the day before and after.';
   return;
  }
  status.textContent = suggestions.length === 1 ? 'One better-fitting window found.' : `${suggestions.length} better-fitting windows found.`;
  for (const candidate of suggestions) {
   const item = document.createElement('li');
   const dateTime = document.createElement('strong');
   dateTime.textContent = `${displayDate(candidate.date)} · ${candidate.time}`;
   const detail = document.createElement('span');
   const window = candidate.first === candidate.last ? 'One matching minute' : `${candidate.first}–${candidate.last} local`;
   detail.textContent = `${window} · ${SIGNS[candidate.chart.ascSign]} Lagna`;
   const match = document.createElement('span');
   match.className = 'family-time-match';
   match.textContent = describeMatch(candidate.comparison);
   const pick = document.createElement('button');
   pick.type = 'button';
   pick.className = 'text-button';
   pick.textContent = 'Preview kundali ↗';
   pick.setAttribute('aria-label', 'Preview kundali for ' + dateTime.textContent);
   pick.addEventListener('click', () => openPreview(candidate));
   const description = document.createElement('div');
   description.append(dateTime, detail, match);
   item.append(description, pick);
   results.append(item);
  }
  results.hidden = false;
 }

 function schedule() {
  clear();
  if (!context || readOptions(paternal.checked).error) return;
  timer = setTimeout(search, 350);
 }

 function search() {
  clear();
  const options = readOptions(paternal.checked);
  if (options.error) {
   status.textContent = options.error;
   return;
  }
  button.disabled = true;
  status.textContent = adjacent.checked ? 'Checking three days…' : 'Checking the full birth day…';
  let task;
  function finish() {
   task?.terminate();
   worker = undefined;
   button.disabled = false;
  }
  function failed() {
   finish();
   status.textContent = 'The search could not finish. Try again.';
  }
  try {
   task = new Worker(new URL('./family-time-worker.js', import.meta.url), {type:'module'});
   worker = task;
   task.onmessage = ({data}) => {
    if (worker !== task) return;
    finish();
    if (data.error) status.textContent = data.error;
    else showResults(data.suggestions);
   };
   task.onerror = () => {
    if (worker === task) failed();
   };
   const {date,time,lat,lon,offset}=context.input;
   task.postMessage({input:{date,time,lat,lon,offset}, options:{...options, adjacent:adjacent.checked}});
  } catch {
   failed();
  }
 }

 adjacent.addEventListener('change', schedule);
 paternal.addEventListener('change', schedule);
 button.addEventListener('click', search);
 $('#family-preview-close').addEventListener('click', () => preview.close());
 $('#family-preview-apply').addEventListener('click', () => {
  try {
   context.apply(selected, context.input);
   preview.close();
   const title = document.querySelector('#chart-title');
   title.focus({preventScroll:true});
   title.scrollIntoView({block:'start'});
  } catch (error) {
   previewError.textContent = error.message;
  }
 });

 return {
  clear,
  schedule,
  setChart(input, apply) {
   context = {input, apply};
   clear();
   $('#family-time-anchor').textContent = `Current chart · ${displayDate(input.date)} at ${input.time} local`;
  }
 };
}
