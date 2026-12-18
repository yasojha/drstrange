import { buildFamilyReading, checkFamilyCounts } from './family.js';

const panel = document.querySelector('#family-check');
const form = panel.querySelector('form');
const groups = [...form.querySelectorAll('[data-family-group]')].map(group => ({
  key: group.dataset.familyGroup,
  inputs: [...group.querySelectorAll('input')],
  result: group.querySelector('[role=status]')
}));
let currentReading;
let currentProfile;

const countLabel = (count, relation) => `${count} ${count === 1 ? relation : relation + 's'}`;
const pair = ({ male, female }, first, second) => `${countLabel(male, first)}, ${countLabel(female, second)}`;

function formatSplits(group, first, second) {
  const primary = pair(group.estimate, first, second);
  const alternatives = group.alternatives.map(option => pair(option, first, second));
  return alternatives.length ? `${primary}. Alternate splits include ${alternatives.join(' or ')}.` : `${primary}.`;
}

function renderComparison() {
  if (!currentReading) return;
  const actual = {};
  for (const { inputs } of groups) {
    for (const input of inputs) {
      if (!input.validity.valid) input.setAttribute('aria-invalid', 'true');
      else {
        input.removeAttribute('aria-invalid');
        if (input.value !== '') actual[input.name] = input.valueAsNumber;
      }
    }
  }
  const comparison = checkFamilyCounts(currentReading, actual);
  for (const { key, inputs, result } of groups) {
    const outcome = inputs.some(input => !input.validity.valid)
      ? { kind: 'miss', message: 'Enter a whole number from 0 to 99.' }
      : comparison[key];
    const message = outcome?.message ?? '';
    if (result.textContent !== message) result.textContent = message;
    result.dataset.kind = outcome?.kind ?? '';
  }
}

export function resetFamilyCounts() {
  form.reset();
  renderComparison();
}

export function renderFamilyCheck(chart, profile) {
  currentReading = buildFamilyReading(chart);
  if (profile !== currentProfile) {
    form.reset();
    currentProfile = profile;
  }
  const { siblings, paternal, children } = currentReading;
  const values = {
    brothers: siblings.estimate.male,
    sisters: siblings.estimate.female,
    children: children.total,
    paternalUncles: paternal.estimate.male,
    paternalAunts: paternal.estimate.female
  };
  for (const [key, value] of Object.entries(values)) {
    panel.querySelector(`[data-family-estimate="${key}"]`).textContent = value;
  }
  const points = ({ sign, points }) => `${sign} · ${points.join(', ') || 'no contributors'}`;
  panel.querySelector('#family-sibling-splits').textContent = formatSplits(siblings, 'brother', 'sister');
  panel.querySelector('#family-paternal-splits').textContent = formatSplits(paternal, 'uncle', 'aunt');
  panel.querySelector('#family-evidence').textContent = [
    `Siblings (${siblings.total} combined), 3rd from Mars: ${points(siblings)}.`,
    `Father’s siblings (${paternal.total} combined), 9th from Sun: ${points(paternal)}.`,
    `Children, 5th from Jupiter: ${points(children)}. Excluded for sign dignity: ${children.excluded.join(', ') || 'none'}.`,
    'The main split counts Sun, Mars and Jupiter points on the male side. Alternate splits can reassign points from Mercury, Saturn and Lagna.'
  ].join(' ');
  panel.hidden = false;
  renderComparison();
}

form.addEventListener('input', renderComparison);
form.addEventListener('submit', event => event.preventDefault());
