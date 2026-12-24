import test from 'node:test';
import assert from 'node:assert/strict';
import { travelEvidence, travelSignals, selectTravelWindows } from '../src/travel.js';
import {readFileSync} from 'node:fs';

const houses = (...numbers) => numbers.map(house => ({ house, evidence: ['fixture'] }));

test('foreign travel needs recurring away-from-home evidence, apart from long or regional trips', () => {
  const signals = (annual, monthly) => travelSignals(houses(...annual), houses(...monthly))
    .map(({type,strength}) => [type,strength]);
  assert.deepEqual(signals([9,12,3], []), []);
  assert.deepEqual(signals([12], [12]), []);
  assert.deepEqual(signals([9], [12,3]), [['long-distance-travel','Mild'],['domestic-travel','Mild']]);
  assert.deepEqual(signals([9,3], [9,12,3]), [['long-distance-travel','Strong'],['domestic-travel','Strong']]);
  assert.deepEqual(signals([9,12], [9,12]), [['foreign-travel','Strong']]);
  assert.deepEqual(signals([12], [9,12]), [['foreign-travel','Mild']]);
});

test('travel selection retains mild and strong windows without clusters', () => {
  const candidate = (date, strength, score) => ({ start: new Date(date), strength, era: 'future', score });
  const nearby = candidate('2027-02-01', 'Mild', 4);
  const strong = candidate('2027-01-01', 'Strong', 3);
  const mild = candidate('2027-06-01', 'Mild', 2);
  assert.deepEqual(selectTravelWindows([nearby, strong, mild]), [strong, mild]);
});

test('public source cannot fetch owner-only profiles', () => {
  for(const file of ['../src/profiles.js','../src/locations.js','../vite.config.mjs']){
    assert.doesNotMatch(readFileSync(new URL(file,import.meta.url),'utf8'), /private-presets|owner-private/);
  }
});

test('annual ninth-house Rahu supports a travel window only with monthly evidence', () => {
  const chart = { ascSign: 4, ascendant: 120, planets: [{ name: 'Rahu', house: 9 }] };
  const annual = travelEvidence(chart, 120);
  assert.ok(travelEvidence(chart).every(row => row.evidence.length === 0));
  assert.deepEqual(travelSignals(annual, houses()), []);
  const [window] = travelSignals(annual, houses(12));
  assert.equal(window.type, 'long-distance-travel');
  assert.equal(window.strength, 'Mild');
  assert.ok(window.evidence.some(item => item.includes('Rahu')));
});

test('travel categories share a yearly cap and only continuous windows merge', () => {
  const make = (type, start, end, solarYear, score, evidence) => ({
    type, era:'past', strength:'Strong',
    start:new Date(start), end:new Date(end), solarYear, score, evidence:[evidence]
  });
  const earlier = make('foreign-travel','2018-01-01','2018-02-01',2017,10,'earlier');
  const selected = selectTravelWindows([
    earlier,
    make('foreign-travel','2020-10-01','2020-11-01',2020,3,'foreign weaker'),
    make('foreign-travel','2021-01-01','2021-02-01',2020,5,'foreign stronger'),
    make('long-distance-travel','2021-03-01','2021-04-01',2020,2,'third category'),
    make('domestic-travel','2021-04-01','2021-05-01',2020,2,'April evidence'),
    make('domestic-travel','2021-05-01','2021-06-01',2020,4,'May evidence')
  ]);
  assert.deepEqual(selected.map(item=>item.start.toISOString().slice(0,10)), ['2018-01-01','2021-01-01','2021-04-01']);
  assert.equal(selected.at(-1).end.toISOString().slice(0,10),'2021-06-01');
  assert.deepEqual(selected.at(-1).evidence,['April evidence','May evidence']);
});
