import { buildFamilyReading, checkFamilyCounts, includeFamilySubject } from './family.js';
import { setupFamilyTimeSearch } from './family-time-view.js';

const panel = document.querySelector('#family-check');
const form = panel.querySelector('form');
const subject = form.querySelector('#family-subject');
const groups = [...form.querySelectorAll('[data-family-group]')].map(group => ({
  key: group.dataset.familyGroup,
  inputs: [...group.querySelectorAll('input')],
  result: group.querySelector('[role=status]')
}));
const search = setupFamilyTimeSearch(panel, readSearchOptions);
let baseReading;
let currentReading;
let currentProfile;

const countLabel = (count, relation) => `${count} ${count === 1 ? relation : relation + 's'}`;
const pair = ({ male, female }, first, second) => `${countLabel(male, first)}, ${countLabel(female, second)}`;

function formatSplits(group, first, second) {
  const primary = pair(group.estimate, first, second);
  const alternatives = group.alternatives.map(option => pair(option, first, second));
  return alternatives.length ? `${primary}. Alternate splits include ${alternatives.join(' or ')}.` : `${primary}.`;
}

function readCounts(selectedGroups) {
  const actual = {};
  for (const { inputs } of selectedGroups) {
    for (const input of inputs) {
      if (!input.disabled && input.validity.valid && input.value !== '') actual[input.name] = input.valueAsNumber;
    }
  }
  return actual;
}

function readSearchOptions(usePaternal) {
  const included = groups.filter(({key}) => key === 'siblings' || (key === 'paternal' && usePaternal));
  if (included.some(({inputs}) => inputs.some(input => !input.validity.valid))) {
    return {error:'Use whole numbers from 0 to 99 for the counts you want to compare.'};
  }
  const actual = readCounts(included);
  if (Object.keys(actual).length === 0) {
    return {error:subject.value ? 'Enter at least one family count to search.' : 'Choose how to count this person, then enter a sibling count.'};
  }
  return {actual, subject:subject.value};
}

function renderComparison() {
  if (!currentReading) return;
  const comparison = checkFamilyCounts(currentReading, readCounts(groups));
  for (const { key, inputs, result } of groups) {
    for (const input of inputs) {
      if (!input.validity.valid) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    const outcome = inputs.some(input => !input.validity.valid)
      ? { kind: 'miss', message: 'Enter a whole number from 0 to 99.' }
      : comparison[key];
    const message = outcome?.message ?? '';
    if (result.textContent !== message) result.textContent = message;
    result.dataset.kind = outcome?.kind ?? '';
  }
}

function renderEstimates() {
  if (!baseReading) return;
  currentReading = includeFamilySubject(baseReading, subject.value);
  const { siblings, paternal, children } = currentReading;
  const values = {
    brothers: subject.value ? siblings.estimate.male : '—',
    sisters: subject.value ? siblings.estimate.female : '—',
    paternalUncles: paternal.estimate.male,
    paternalAunts: paternal.estimate.female
  };
  for (const [key, value] of Object.entries(values)) {
    panel.querySelector(`[data-family-estimate="${key}"]`).textContent = value;
  }
  for (const input of groups[0].inputs) input.disabled = !subject.value;
  panel.querySelector('#family-sibling-splits').textContent = subject.value
    ? formatSplits(siblings, 'brother', 'sister')
    : 'Choose how to count the person whose chart you’re reviewing.';
  panel.querySelector('#family-paternal-splits').textContent = formatSplits(paternal, 'uncle', 'aunt');
  const points = ({ sign, points }) => `${sign} · ${points.join(', ') || 'no contributors'}`;
  panel.querySelector('#family-evidence').textContent = [
    `Siblings, 3rd from Mars: ${points(siblings)}. The displayed estimate adds the person whose chart you’re reviewing.`,
    `Father’s siblings (${paternal.total} combined), 9th from Sun: ${points(paternal)}.`,
    `Children, 5th from Jupiter: ${points(children)}. Excluded for sign dignity: ${children.excluded.join(', ') || 'none'}.`,
    'The main split counts Sun, Mars and Jupiter points on the male side. Alternate splits can reassign points from Mercury, Saturn and Lagna.'
  ].join(' ');
  renderComparison();
}

export function resetFamilyCounts() {
  currentProfile = undefined;
  form.reset();
  search.clear();
  renderEstimates();
}

export function renderFamilyCheck(chart, input, apply, preserveCounts = false) {
  baseReading = buildFamilyReading(chart);
  const profile = JSON.stringify([input.name.trim(), input.gender, input.date, Number(input.lat), Number(input.lon)]);
  if (!preserveCounts && profile !== currentProfile) {
    form.reset();
    subject.value = {male:'brother', female:'sister'}[input.gender] || '';
  }
  currentProfile = profile;
  panel.hidden = false;
  renderEstimates();
  search.setChart(input, apply);
}

form.addEventListener('input', event => {
  if (event.target === subject) renderEstimates();
  else renderComparison();
  search.schedule();
});
form.addEventListener('submit', event => event.preventDefault());
