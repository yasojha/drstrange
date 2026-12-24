import { SIGNS } from './engine.js';

// Phaladipika 23.3–7. Each row uses Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Lagna.
const contributors = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Lagna'];
const binduHouses = {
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
  const children = pointSources(signs, 'Jupiter', 5);
  // Patel's Mars rule (v. 7) and Phaladipika 24.10 exclude planetary donors by dignity.
  const exclusions = points => points.filter(name => name !== 'Lagna' &&
    (signs[name] === debilitated[name] || naturalEnemies[name].includes(rulers[signs[name]])));
  const excludedSiblings = exclusions(siblings.points);
  const keptSiblings = siblings.points.filter(name => !excludedSiblings.includes(name));
  const excludedPlacements = excludedSiblings.map(name => ({
    name, sign:SIGNS[signs[name]], reason:signs[name] === debilitated[name] ? 'Debilitated' : 'Enemy sign'
  }));
  const excludedChildren = exclusions(children.points);
  return {
    siblings: { ...siblings, ...split(siblings.points) },
    adjustedSiblings: { sign:siblings.sign, points:keptSiblings, excluded:excludedPlacements, ...split(keptSiblings) },
    children: { ...children, excluded:excludedChildren, total:children.points.length - excludedChildren.length }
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
  const { brothers, sisters } = actual;
  return {
    siblings: compareSplit(reading.siblings, brothers, sisters),
    adjustedSiblings: compareSplit(reading.adjustedSiblings, brothers, sisters)
  };
}
