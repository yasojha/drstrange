import { SIGNS } from './engine.js';

// Phaladipika 23.3–7. Each row uses Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Lagna.
const contributors = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Lagna'];
const binduHouses = {
  Sun: [
    [1,2,4,7,8,9,10,11], [3,6,10,11], [1,2,4,7,8,9,10,11], [3,5,6,9,10,11,12],
    [5,6,9,11], [6,7,12], [1,2,4,7,8,9,10,11], [3,4,6,10,11,12]
  ],
  Mars: [
    [3,5,6,10,11], [3,6,11], [1,2,4,7,8,10,11], [3,5,6,11],
    [6,10,11,12], [6,8,11,12], [1,4,7,8,9,10,11], [1,3,6,10,11]
  ],
  Jupiter: [
    [1,2,3,4,7,8,9,10,11], [2,5,7,9,11], [1,2,4,7,8,10,11], [1,2,4,5,6,9,10,11],
    [1,2,3,4,7,8,10,11], [2,5,6,9,10,11], [3,5,6,12], [1,2,4,5,6,7,9,10,11]
  ]
};

const rulers = ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const debilitated = { Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0 };
const naturalEnemies = {
  Sun: ['Venus','Saturn'], Moon: [], Mars: ['Mercury'], Mercury: ['Moon'],
  Jupiter: ['Mercury','Venus'], Venus: ['Sun','Moon'], Saturn: ['Sun','Moon','Mars']
};

function pointSources(signs, planet, house) {
  const target = (signs[planet] + house - 1) % 12;
  const points = contributors.filter((name, index) => {
    const distance = (target - signs[name] + 12) % 12 + 1;
    return binduHouses[planet][index].includes(distance);
  });
  return { sign: SIGNS[target], points };
}

function split(points) {
  const male = points.filter(name => ['Sun', 'Mars', 'Jupiter'].includes(name)).length;
  const female = points.filter(name => ['Moon', 'Venus'].includes(name)).length;
  const unassigned = points.length - male - female;
  return {
    total: points.length,
    // Patel's split counts the male-planet points first and assigns the remainder to sisters.
    estimate: { male, female: points.length - male },
    male: [male, male + unassigned],
    female: [female, female + unassigned],
    alternatives: Array.from({ length: unassigned }, (_, index) => ({
      male: male + index + 1,
      female: points.length - male - index - 1
    }))
  };
}

export function buildFamilyReading(chart) {
  const signs = Object.fromEntries(chart.planets.map(({name, sign}) => [name, sign]));
  signs.Lagna = chart.ascSign;
  const siblings = pointSources(signs, 'Mars', 3);
  const paternal = pointSources(signs, 'Sun', 9);
  const children = pointSources(signs, 'Jupiter', 5);
  // Phaladipika 24.10 removes contributors in debilitation or an enemy sign.
  // Lagna is a reference point and has no planetary dignity of its own.
  const excluded = children.points.filter(name => name !== 'Lagna' &&
    (signs[name] === debilitated[name] || naturalEnemies[name].includes(rulers[signs[name]])));
  return {
    siblings: { ...siblings, ...split(siblings.points) },
    paternal: { ...paternal, ...split(paternal.points) },
    children: { ...children, excluded, total: children.points.length - excluded.length }
  };
}

export function includeFamilySubject(reading, subject) {
  if (subject !== 'brother' && subject !== 'sister') return reading;
  const siblings = reading.siblings;
  const male = Number(subject === 'brother');
  const female = Number(subject === 'sister');
  const includeSubject = split => ({ male: split.male + male, female: split.female + female });
  return {
    ...reading,
    siblings: {
      ...siblings,
      total: siblings.total + 1,
      estimate: includeSubject(siblings.estimate),
      alternatives: siblings.alternatives.map(includeSubject),
      male: siblings.male.map(count => count + male),
      female: siblings.female.map(count => count + female)
    }
  };
}

function compareSplit(estimate, male, female) {
  if (male === undefined && female === undefined) return;
  const complete = male !== undefined && female !== undefined;
  const matches = split => (male === undefined || male === split.male) &&
    (female === undefined || female === split.female);

  if (matches(estimate.estimate)) {
    return { kind: 'match', message: complete
      ? 'Both counts match the main estimate.'
      : 'The count you entered matches the main estimate.' };
  }
  if (estimate.alternatives.some(matches)) {
    return { kind: 'alternate', message: 'Fits an alternate split.' };
  }
  if (!complete) {
    return { kind: 'miss', message: 'The count you entered falls outside the chart estimates.' };
  }
  const total = male + female;
  if (total === estimate.total) {
    return { kind: 'total', message: `The total matches (${total}). The split differs from the chart’s estimates.` };
  }
  return { kind: 'miss', message: `Your total is ${total}. The chart estimates ${estimate.total}.` };
}

export function checkFamilyCounts(reading, actual) {
  const { brothers, sisters, paternalUncles, paternalAunts } = actual;
  return {
    siblings: compareSplit(reading.siblings, brothers, sisters),
    paternal: compareSplit(reading.paternal, paternalUncles, paternalAunts)
  };
}
