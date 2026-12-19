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

function drawDental() {
 const {ruler,occupants,aspects,formations,motifs,illustration} = reading.dental;
 dentalFigure.dataset.alignment = illustration;
 $('#dental-figure-caption').textContent = {
  uneven:'Uneven alignment', spaced:'Broad front teeth with spacing', prominent:'Prominent front teeth', reference:'Tooth outline'
 }[illustration];
 $('#dental-ruler').textContent = ruler;
 $('#dental-occupants').textContent = occupants.join(', ') || 'None';
 $('#dental-aspects').textContent = aspects.join(', ') || 'None in this view';
 const formationItems = formations.map(text=>{
  const item = document.createElement('li');
  item.textContent = text;
  return item;
 });
 $('#dental-formations-list').replaceChildren(...formationItems);
 $('#dental-formations').hidden = formationItems.length===0;
 const motifItems = motifs.map(({text,source})=>{
  const item = document.createElement('li');
  const attribution = document.createElement('small');
  attribution.textContent = source;
  item.append(document.createTextNode(text),attribution);
  return item;
 });
 $('#dental-motifs-list').replaceChildren(...motifItems);
 $('#dental-motifs').hidden = motifItems.length===0;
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
 appearancePanel.hidden = false;
 mindPanel.hidden = false;
}
