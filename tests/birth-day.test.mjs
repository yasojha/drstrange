import assert from 'node:assert/strict';
import {test} from 'node:test';
import '../src/vendor/astronomy.js';
import {BIRTH_DAY_LENGTH, calculateBirthDay, MINUTE, namingPada, nakshatraSpans} from '../src/birth-day.js';
import {birthInstant, calculate, chartAt, SIGNS} from '../src/engine.js';

const astronomy = globalThis.Astronomy;
const input = {date:'1990-01-01', time:'12:40', lat:28.6139, lon:77.209, offset:5.5};
const chartValues = {
 lagna: chart => ({name:SIGNS[chart.ascSign]}),
 rashi: chart => ({name:SIGNS[chart.planets.find(planet => planet.name === 'Moon').sign]}),
 nakshatra: chart => ({name:chart.nakshatra, pada:chart.pada})
};

function checkDay(fields) {
 const result = calculateBirthDay(fields, astronomy);
 const midnight = +birthInstant(fields.date, '00:00', fields.offset);
 for (const [key, windows] of Object.entries(result)) {
  const render = chartValues[key];
  assert.equal(windows[0].start, 0);
  assert.equal(windows.at(-1).end, BIRTH_DAY_LENGTH);
  for (const [i, window] of windows.entries()) {
   assert.ok(window.start < window.end);
   if (i) assert.equal(window.start, windows[i - 1].end);
   for (const elapsed of [window.start, window.end - 1]) {
    const expected = render(chartAt(new Date(midnight + elapsed), fields.lat, fields.lon, astronomy));
    for (const name of Object.keys(expected)) assert.equal(window[name], expected[name]);
   }
  }
 }
 return result;
}

test('local 24-hour lanes share chart boundaries, including changing Moon signs and padas', () => {
 const day = checkDay(input);
 const chart = calculate(input, astronomy);
 const elapsed = (12 * 60 + 40) * MINUTE;
 for (const [key, windows] of Object.entries(day)) {
  const selected = windows.find(window => window.start <= elapsed && elapsed < window.end);
  for (const [name, value] of Object.entries(chartValues[key](chart))) assert.equal(selected[name], value);
 }
 const change = checkDay({...input, date:'2025-12-05'});
 assert.equal(change.rashi.length, 2);
 assert.notEqual(change.nakshatra[0].name, change.nakshatra.at(-1).name);
});

test('short rising-sign windows near latitude 65 and UTC rollover remain continuous', () => {
 const day = checkDay({date:'2000-01-01', lat:65, lon:-149.9, offset:-9});
 assert.equal(new Set(day.lagna.map(window => window.name)).size, 12);
 assert.ok(day.lagna.some(window => window.end - window.start < 20 * MINUTE));
});

test('traditional naming syllables follow the nakshatra and pada', () => {
 for (let i = 0; i < 108; i++) {
  const details = namingPada(i);
  assert.match(details.syllable, /^[A-Za-z]+$/);
  assert.match(details.devanagari, /[\u0900-\u097F]/);
 }
 assert.deepEqual(namingPada(17 * 4), {name:'Jyeshtha', pada:1, syllable:'No', devanagari:'नो'});
 assert.deepEqual(namingPada(18 * 4 + 1), {name:'Mula', pada:2, syllable:'Yo', devanagari:'यो'});
 assert.deepEqual(namingPada(22 * 4), {name:'Dhanishtha', pada:1, syllable:'Gaa', devanagari:'गा'});
});

test('Nakshatra spans join adjacent padas without changing the quarter boundaries', () => {
 const day = calculateBirthDay({...input,date:'2025-12-05'}, astronomy);
 const spans = nakshatraSpans(day.nakshatra);
 assert.ok(spans.length < day.nakshatra.length);
 for (const span of spans) {
  const quarters = day.nakshatra.filter(pada=>pada.start>=span.start && pada.end<=span.end);
  assert.equal(span.start, quarters[0].start);
  assert.equal(span.end, quarters.at(-1).end);
  assert.ok(quarters.every(pada=>pada.name===span.name && pada.pada>=1 && pada.pada<=4));
 }
});

test('missing coordinates or incomplete dates clear the dial calculation', () => {
 assert.throws(() => calculateBirthDay({...input, offset:''}, astronomy), /UTC offset/);
 assert.throws(() => calculateBirthDay({...input, date:'2025-02-30'}, astronomy), /Check your date/);
});
