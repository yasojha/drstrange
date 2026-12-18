import assert from 'node:assert/strict';
import test from 'node:test';
import '../src/vendor/astronomy.js';
import {buildChartProfile, personalityTypes} from '../src/chart-profile.js';
import {calculate, NAKSHATRAS, SIGNS} from '../src/engine.js';

const input = {date:'1990-01-01', time:'12:00', lat:28.6139, lon:77.209, offset:5.5};
const astronomy = globalThis.Astronomy;
const chart = calculate(input, astronomy);

test('appearance uses specific Nakshatra cues before Lagna and cites the contributing placement', () => {
 const profile = buildChartProfile({...chart, ascSign:0, ascendant:0, nakshatra:'Chitra'});
 assert.equal(profile.appearance.eyes.cue, 'Expressive eyes');
 assert.match(profile.appearance.eyes.source, /Chitra Moon/);
 assert.equal(profile.shape.eyeWidth, 21);
 const other = buildChartProfile({...chart, ascSign:0, ascendant:0, nakshatra:'Shravana'});
 assert.equal(other.appearance.eyes.cue, 'Rounded eyes');
 assert.match(other.appearance.eyes.source, /Aries Lagna/);
 assert.notEqual(other.starTheme, profile.starTheme);
});

test('each of the 27 Nakshatras and 12 rising signs has a defined profile', () => {
 for (const [index,nakshatra] of NAKSHATRAS.entries()) {
  const ascSign = index % SIGNS.length;
  const profile = buildChartProfile({...chart, ascSign, ascendant:ascSign*30 + 5, nakshatra});
  assert.equal(profile.rising, SIGNS[ascSign]);
  assert.equal(profile.nakshatra, nakshatra);
  for (const cue of Object.values(profile.appearance)) assert.ok(cue.cue && cue.source);
  assert.ok(profile.tendencies.every(axis=>axis.influences.length===3 && axis.options.length===2));
 }
});

test('the four chart tendencies select one of 16 named profiles and refresh with a new chart', () => {
 const original = buildChartProfile(chart);
 const later = buildChartProfile(calculate({...input,time:'19:15'}, astronomy));
 assert.equal(Object.keys(personalityTypes).length, 16);
 assert.equal(original.type, original.tendencies.map(axis=>axis.letter).join(''));
 assert.deepEqual([original.title, original.description], personalityTypes[original.type]);
 assert.notEqual(original.type, later.type);
 assert.notEqual(original.rising, later.rising);
 assert.notEqual(original.nakshatra, later.nakshatra);
});
