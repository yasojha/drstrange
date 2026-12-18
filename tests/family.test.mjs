import test from 'node:test';
import assert from 'node:assert/strict';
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
  assert.deepEqual(reading.paternal.points, ['Sun','Mars','Mercury','Jupiter','Saturn']);
  assert.deepEqual(reading.paternal.estimate, { male: 3, female: 2 });
  assert.deepEqual(reading.children.excluded, ['Saturn']);
  assert.equal(reading.children.total, 4);
});

test('comparison uses only the father’s brothers and sisters', () => {
  const reading = buildFamilyReading(chart);
  assert.equal(checkFamilyCounts(reading, { paternalUncles: 3, paternalAunts: 2 }).paternal.kind, 'match');
  assert.equal(checkFamilyCounts(reading, { paternalUncles: 4, paternalAunts: 1 }).paternal.kind, 'alternate');
  assert.equal(checkFamilyCounts(reading, { paternalUncles: 4, paternalAunts: 4 }).paternal.kind, 'miss');
  assert.equal(checkFamilyCounts(reading, { paternalUncles: 3 }).paternal.kind, 'match');
  assert.equal(checkFamilyCounts(reading, {}).paternal, undefined);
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

test('children so far can be below, equal to, or above the chart estimate', () => {
  const reading = buildFamilyReading(chart);
  assert.equal(checkFamilyCounts(reading, { children: 0 }).children.kind, 'open');
  assert.equal(checkFamilyCounts(reading, { children: 4 }).children.kind, 'match');
  assert.equal(checkFamilyCounts(reading, { children: 5 }).children.kind, 'miss');
});
