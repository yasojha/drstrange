import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/vendor/astronomy.js';
import { calculate } from '../src/engine.js';
import { buildFamilyReading, checkFamilyCounts } from '../src/family.js';

// This hand-checkable fixture forces the contributor distances to equal the target houses.
const chart = {
  ascSign: 0,
  planets: ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'].map(name => ({ name, sign: 0 }))
};

test('family counts use the referenced sign, contributor split and child dignity exclusions', () => {
  const reading = buildFamilyReading(chart);
  assert.deepEqual(reading.siblings.points, ['Sun','Moon','Mercury','Lagna']);
  assert.deepEqual(reading.siblings.male, [1,3]);
  assert.deepEqual(reading.siblings.female, [1,3]);
  assert.deepEqual(reading.siblings.estimate, { male: 1, female: 3 });
  assert.deepEqual(reading.siblings.alternatives, [{ male: 2, female: 2 }, { male: 3, female: 1 }]);
  assert.deepEqual(reading.adjustedSiblings.points, reading.siblings.points);
  assert.deepEqual(reading.children.excluded, ['Saturn']);
  assert.equal(reading.children.total, 4);
});

test('one brother and three sisters can match an alternate when the main estimate shows zero brothers', () => {
  const signs = [2,0,3,0,1,0,0];
  const reading = buildFamilyReading({
    ...chart,
    planets: chart.planets.map((planet, index) => ({ ...planet, sign: signs[index] }))
  });
  assert.deepEqual(reading.siblings.estimate, { male: 0, female: 4 });
  assert.equal(checkFamilyCounts(reading, { brothers: 1, sisters: 3 }).siblings.kind, 'alternate');
  assert.equal(checkFamilyCounts(reading, { brothers: 0 }).siblings.kind, 'match');
  assert.match(checkFamilyCounts(reading, { brothers: 3, sisters: 1 }).siblings.message, /total matches/);
  assert.match(checkFamilyCounts(reading, { brothers: 1, sisters: 1 }).siblings.message, /total is 2/);
  assert.equal(checkFamilyCounts(reading, { brothers: 3 }).siblings.kind, 'miss');
});

test('a synthetic sibling reading excludes debilitated Moon and Saturn', () => {
  const natal = calculate({
    date:'2000-01-03', time:'12:00', lat:28.6139, lon:77.209, offset:5.5
  }, globalThis.Astronomy);
  const {siblings, adjustedSiblings} = buildFamilyReading(natal);
  assert.deepEqual(siblings.points, ['Sun','Moon','Mercury','Venus','Saturn']);
  assert.deepEqual(adjustedSiblings.points, ['Sun','Mercury','Venus']);
  assert.deepEqual(adjustedSiblings.excluded, [{name:'Moon', sign:'Scorpio', reason:'Debilitated'},{name:'Saturn', sign:'Aries', reason:'Debilitated'}]);
  assert.equal(siblings.total, 5);
  assert.equal(adjustedSiblings.total, 3);
  const comparison = checkFamilyCounts({siblings, adjustedSiblings}, {brothers:2,sisters:1});
  assert.equal(comparison.siblings.kind, 'miss');
  assert.equal(comparison.adjustedSiblings.kind, 'alternate');
});

test('actual children do not affect the family-count comparison', () => {
  const reading = buildFamilyReading(chart);
  assert.deepEqual(
    checkFamilyCounts(reading, { brothers: 1, sisters: 3, children: 99 }),
    checkFamilyCounts(reading, { brothers: 1, sisters: 3 })
  );
});
