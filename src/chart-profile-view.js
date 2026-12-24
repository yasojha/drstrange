import {buildChartProfile, personalityTypes} from './chart-profile.js';

const $ = selector => document.querySelector(selector);
const appearancePanel = $('#appearance');
const mindPanel = $('#mind-map');
const figure = $('#appearance-figure');
const markMap = $('#mark-map');
const dentalFigure = $('#dental-figure');
const typesList = $('#mind-types');
const dimensions = {
 faceWidth:'--face-width',
 faceHeight:'--face-height',
 eyeWidth:'--eye-width',
 eyeHeight:'--eye-height',
 noseHeight:'--nose-height',
 neckWidth:'--neck-width',
 shoulders:'--shoulders',
 shoulderSlope:'--shoulder-slope',
 torso:'--torso',
 hips:'--hips'
};
let reading;
let appearanceFeature = 'face';
let mindFeature = 'attention';

for (const [code,[title]] of Object.entries(personalityTypes)) {
 const item = document.createElement('li');
 item.dataset.type = code;
 const label = document.createElement('b');
 label.textContent = code;
 item.append(label, document.createTextNode(title));
 typesList.append(item);
}

function updatePressed(panel, attribute, value) {
 for (const button of panel.querySelectorAll('button[data-'+attribute+']')) {
  button.setAttribute('aria-pressed', String(button.dataset[attribute] === value));
 }
}

function drawAppearance() {
 const {label,cue,detail,source} = reading.appearance[appearanceFeature];
 figure.dataset.feature = appearanceFeature;
 markMap.hidden = appearanceFeature !== 'marks';
 $('#appearance-hair-evidence').hidden=appearanceFeature!=='hair'||reading.hairEvidence.length===0;
 const showTeeth = appearanceFeature === 'teeth';
 $('#appearance-dental').hidden = !showTeeth;
 dentalFigure.hidden = !showTeeth;
 const shapeLabel = reading.shapeLabels[appearanceFeature];
 $('#appearance-shape').textContent = shapeLabel && shapeLabel !== cue ? 'Illustration · ' + shapeLabel : '';
 $('#appearance-feature').textContent = label;
 $('#appearance-cue').textContent = cue;
 $('#appearance-description').textContent = detail || '';
 $('#appearance-source').textContent = source;
 updatePressed(appearancePanel, 'appearance', appearanceFeature);
}

function sourceItems(evidence){
 return evidence.map(({text,source,url,placement,symbolic})=>{
  const item=document.createElement('li');
  const attribution=document.createElement('small');
  const link=document.createElement('a');
  link.href=url;
  link.textContent=source;
  attribution.append(link);
  item.append(document.createTextNode(text),attribution);
  if(placement){
   const detail=document.createElement('small');
   detail.textContent=placement;
   item.append(detail);
  }
  if(symbolic){
   const detail=document.createElement('small');
   detail.textContent='Symbolic body map only; no tooth shape is inferred.';
   item.append(detail);
  }
  return item;
 });
}

function drawDental() {
 const {ruler,occupants,aspects,motifs,alignment,size} = reading.dental;
 dentalFigure.dataset.alignment = alignment;
 dentalFigure.dataset.size = size;
 $('#dental-figure-caption').textContent = alignment==='uneven'&&size==='larger'?'Illustration · Uneven alignment, larger teeth':
  alignment==='uneven'?'Illustration · Uneven alignment':size==='larger'?'Illustration · Larger teeth':'Neutral tooth outline';
 $('#dental-ruler').textContent = ruler;
 $('#dental-occupants').textContent = occupants.join(', ') || 'None';
 $('#dental-aspects').textContent = aspects.join(', ') || 'None in this view';
 $('#dental-motifs-list').replaceChildren(...sourceItems(motifs));
 $('#dental-motifs').hidden = motifs.length===0;
 $('#dental-no-shape').hidden=alignment!=='reference'||size!=='reference';
 $('#hair-evidence-list').replaceChildren(...sourceItems(reading.hairEvidence));
}

function drawTendency() {
 const axis = reading.tendencies.find(tendency=>tendency.id===mindFeature);
 $('#mind-feature').textContent = axis.name;
 $('#mind-tendency').textContent = axis.label;
 $('#mind-explanation').textContent = axis.cue;
 $('#mind-axis').dataset.side = axis.side;
 for (const [index,label] of axis.options.entries()) $('#mind-axis').children[index].textContent = label;
 $('#mind-influences').textContent = axis.influences.join(' / ');
 updatePressed(mindPanel, 'mind', mindFeature);
}

function drawPersonalityScores() {
 const scores = $('#personality-scores');
 const expanded = new Set([...scores.querySelectorAll('details[open]')].map(detail=>detail.dataset.score));
 scores.innerHTML = reading.personalityScores.map(({id,label,low,high,value,factors,note})=>`
  <details class="personality-scale" data-score="${id}" ${expanded.has(id)?'open':''}>
   <summary>
    <span class="personality-scale-heading"><strong id="score-${id}">${label}</strong><span>${value} / 100</span></span>
    <span class="personality-slider" role="meter" aria-labelledby="score-${id}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}" style="--score:${value}%"></span>
    <span class="personality-scale-ends"><span>${low}</span><span>${high}</span></span>
   </summary>
   ${note?`<p class="reading-note">${note}</p>`:''}
   <ul class="personality-factors">
    ${factors.map(({label,placements,points,reason})=>`<li>
     <div><strong>${label}</strong><small>${placements.join(' / ')}</small>${reason?`<small>${reason}</small>`:''}</div>
     <span>${points>0?'+':''}${points}</span>
    </li>`).join('')}
   </ul>
  </details>`).join('');
}

appearancePanel.addEventListener('click', event=>{
 const button = event.target.closest('button[data-appearance]');
 if (!button || !reading) return;
 appearanceFeature = button.dataset.appearance;
 drawAppearance();
});

mindPanel.addEventListener('click', event=>{
 const button = event.target.closest('button[data-mind]');
 if (!button || !reading) return;
 mindFeature = button.dataset.mind;
 drawTendency();
});

export function renderChartProfile(chart) {
 reading = buildChartProfile(chart);
 figure.dataset.hair = reading.hair || 'unspecified';
 $('#appearance-placement').textContent = `${reading.nakshatra} · Pada ${reading.pada} · ${reading.rising} Lagna`;
 for (const [key,variable] of Object.entries(dimensions)) {
  const value = reading.shape[key];
  if (value === undefined) figure.style.removeProperty(variable);
  else figure.style.setProperty(variable, value + 'px');
 }
 const {x,y,view} = reading.markRegion;
 markMap.style.setProperty('--mark-x', x + '%');
 markMap.style.setProperty('--mark-y', y + '%');
 markMap.dataset.view = view.toLowerCase();
 markMap.querySelector('.mark-view').textContent = view + ' view';
 drawDental();
 $('#mind-placement').textContent = `Moon in ${reading.nakshatra} · Pada ${reading.pada}`;
 $('#mind-nakshatra').textContent = `${reading.nakshatra} · Nakshatra tendency`;
 $('#mind-nakshatra-cue').textContent = reading.starTheme;
 $('#mind-nakshatra-source').textContent = reading.starSource;
 $('#mind-code').textContent = reading.type;
 $('#mind-archetype').textContent = reading.title;
 $('#mind-description').textContent = reading.description;
 for (const axis of reading.tendencies) mindPanel.querySelector(`[data-mind="${axis.id}"] strong`).textContent = axis.label;
 for (const item of typesList.children) {
  if (item.dataset.type === reading.type) item.setAttribute('aria-current','true');
  else item.removeAttribute('aria-current');
 }
 drawAppearance();
 drawTendency();
 drawPersonalityScores();
 appearancePanel.hidden = false;
 mindPanel.hidden = false;
}
