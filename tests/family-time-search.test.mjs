import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/vendor/astronomy.js';
import {calculate} from '../src/engine.js';
import {buildFamilyReading, checkFamilyCounts, includeFamilySubject} from '../src/family.js';
import {findFamilyTimeSuggestions} from '../src/family-time-search.js';

const astronomy = globalThis.Astronomy;
const input = {date:'1990-01-01', time:'19:15', lat:28.6139, lon:77.209, offset:5.5};
const subject = 'sister';

function compare(date, time, actual) {
 const chart = calculate({...input, date, time}, astronomy);
 return checkFamilyCounts(includeFamilySubject(buildFamilyReading(chart), subject), actual);
}

test('same-day search ranks real time windows and keeps every suggested time inside its window', () => {
 const actual = {brothers:0, sisters:2};
 assert.equal(compare(input.date, input.time, actual).siblings.kind, 'miss');
 const results = findFamilyTimeSuggestions(input, astronomy, {actual, subject});
 assert.equal(results.length, 5);
 for (const candidate of results) {
  assert.equal(candidate.date, input.date);
  assert.ok(candidate.first <= candidate.time && candidate.time <= candidate.last);
  for (const time of [candidate.first, candidate.time, candidate.last]) {
   assert.equal(compare(candidate.date, time, actual).siblings.kind, 'match');
  }
 }
 assert.equal(results[0].time, '20:55');
 assert.deepEqual(findFamilyTimeSuggestions({...input, time:results[0].time}, astronomy, {actual, subject}), []);
});

test('different dates are opt-in and inclusive counts can support an alternate split', () => {
 const date = '2001-03-07';
 const actual = {brothers:1, sisters:4};
 const options = {actual, subject};
 const birth = {...input, date};
 assert.deepEqual(findFamilyTimeSuggestions(birth, astronomy, options), []);
 const results = findFamilyTimeSuggestions(birth, astronomy, {...options, adjacent:true});
 assert.ok(results.length > 1);
 for (const candidate of results) {
  assert.equal(candidate.date, '2001-03-08');
  assert.equal(compare(candidate.date, candidate.time, actual).siblings.kind, 'alternate');
 }
});

test('paternal counts can be used on their own, and impossible sibling counts do not suggest a time', () => {
 const actual = {paternalUncles:2, paternalAunts:2};
 const results = findFamilyTimeSuggestions(input, astronomy, {actual, subject:''});
 assert.ok(results.length > 0);
 assert.equal(results[0].comparison.siblings, undefined);
 assert.equal(compare(results[0].date, results[0].time, actual).paternal.kind, 'match');
 assert.deepEqual(findFamilyTimeSuggestions(input, astronomy, {actual:{brothers:20, sisters:20, ...actual}, subject}), []);
});
