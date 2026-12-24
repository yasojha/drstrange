import { buildFamilyReading, checkFamilyCounts } from './family.js';
import { setupFamilyTimeSearch } from './family-time-view.js';

const panel = document.querySelector('#family-check');
const form = panel.querySelector('form');
const inputs = [...form.querySelectorAll('input')];
const search = setupFamilyTimeSearch(panel, readSearchOptions);
let reading;
let currentProfile;

const countLabel = (count, relation) => `${count} ${count === 1 ? relation : relation + 's'}`;
const pair = ({male,female}) => `${countLabel(male, 'brother')}, ${countLabel(female, 'sister')}`;

function formatSplits(group) {
  const primary = pair(group.estimate);
  const alternatives = group.alternatives.map(pair);
  return alternatives.length ? `${primary}. Alternate splits include ${alternatives.join(' or ')}.` : `${primary}.`;
}

function readCounts() {
  return Object.fromEntries(inputs.filter(input => input.validity.valid && input.value !== '')
    .map(input => [input.name, input.valueAsNumber]));
}

function readSearchOptions() {
  if (inputs.some(input => !input.validity.valid)) {
    return {error:'Use whole numbers from 0 to 99 for the counts you want to compare.'};
  }
  const actual = readCounts();
  if (Object.keys(actual).length === 0) return {error:'Enter at least one sibling count to search.'};
  return {actual};
}

function renderComparison() {
  if (!reading) return;
  const actual = readCounts();
  const comparison = checkFamilyCounts(reading, actual);
  const invalid = inputs.some(input => !input.validity.valid);
  for (const input of inputs) {
    if (!input.validity.valid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  form.querySelector('[data-family-actual-total]').textContent = actual.brothers !== undefined && actual.sisters !== undefined
    ? actual.brothers + actual.sisters : '—';
  for (const [key,label] of [['siblings','Raw'],['adjustedSiblings','Adjusted']]) {
    const result = form.querySelector(`[data-family-feedback="${key}"]`);
    const outcome = invalid
      ? key === 'siblings' && {kind:'miss',message:'Enter a whole number from 0 to 99.'}
      : comparison[key];
    const message = outcome ? invalid ? outcome.message : `${label} · ${outcome.message}` : '';
    if (result.textContent !== message) result.textContent = message;
    result.dataset.kind = outcome?.kind ?? '';
  }
}

function renderEstimates() {
  if (!reading) return;
  const {siblings, adjustedSiblings, children} = reading;
  for (const [prefix, group] of [['', siblings], ['adjusted-', adjustedSiblings]]) {
    for (const [key,value] of Object.entries({brothers:group.estimate.male,sisters:group.estimate.female,total:group.total})) {
      panel.querySelector(`[data-family-estimate="${prefix}${key}"]`).textContent = value;
    }
  }
  panel.querySelector('#family-sibling-splits').textContent = formatSplits(siblings);
  panel.querySelector('#family-adjusted-splits').textContent = formatSplits(adjustedSiblings);
  const points = ({sign,points}) => `${sign} · ${points.join(', ') || 'no contributors'}`;
  panel.querySelector('#family-evidence').textContent = `Siblings, 3rd from Mars · ${points(siblings)}`;
  const excluded = adjustedSiblings.excluded.map(({name,sign,reason}) => `${name} in ${sign} · ${reason}`);
  panel.querySelector('#family-adjusted-evidence').replaceChildren(...(excluded.length ? excluded : ['None']).map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  panel.querySelector('#family-child-evidence').textContent = `Children, 5th from Jupiter: ${points(children)}. Excluded for sign dignity: ${children.excluded.join(', ') || 'none'}.`;
  renderComparison();
}

export function resetFamilyCounts() {
  currentProfile = undefined;
  form.reset();
  search.clear();
  renderEstimates();
}

export function renderFamilyCheck(chart, input, apply, preserveCounts = false) {
  reading = buildFamilyReading(chart);
  const profile = JSON.stringify([input.name.trim(), input.date, Number(input.lat), Number(input.lon)]);
  if (!preserveCounts && profile !== currentProfile) form.reset();
  currentProfile = profile;
  panel.hidden = false;
  renderEstimates();
  search.setChart(input, apply);
}

form.addEventListener('input', () => {
  renderComparison();
  search.schedule();
});
form.addEventListener('submit', event => event.preventDefault());
