import {birthInstant, calculate, chartAt} from './engine.js';
import {BIRTH_DAY_LENGTH, MINUTE} from './birth-day.js';
import {buildFamilyReading, checkFamilyCounts, includeFamilySubject} from './family.js';

const MINUTES_PER_DAY = BIRTH_DAY_LENGTH / MINUTE;
const MAX_SUGGESTIONS = 5;
const strength = {match:2, alternate:1};
const fit = outcome => strength[outcome?.kind] || 0;

function compareChart(chart, subject, actual) {
 const reading = includeFamilySubject(buildFamilyReading(chart), subject);
 return checkFamilyCounts(reading, actual);
}

const score = ({siblings, paternal}) => 3 * fit(siblings) + fit(paternal);

export function localTimeAtMinute(minute) {
 return [Math.floor(minute / 60), minute % 60].map(value => String(value).padStart(2, '0')).join(':');
}

function suggestedMinute(first, last, target) {
 const firstRounded = Math.ceil(first / 5) * 5;
 const lastRounded = Math.floor(last / 5) * 5;
 if (firstRounded <= lastRounded) return Math.max(firstRounded, Math.min(lastRounded, Math.round(target / 5) * 5));
 return Math.max(first, Math.min(last, target));
}

export function findFamilyTimeSuggestions(input, astronomy, {actual, subject, adjacent = false}) {
 const {date, time, lat, lon, offset} = input;
 const birth = calculate(input, astronomy);
 const start = +birthInstant(date, '00:00', offset);
 const enteredMinute = (+birthInstant(date, time, offset) - start) / MINUTE;
 const civilDate = Date.parse(date + 'T00:00:00Z');
 const known = {
  brothers: subject ? actual.brothers : undefined,
  sisters: subject ? actual.sisters : undefined,
  paternalUncles: actual.paternalUncles,
  paternalAunts: actual.paternalAunts
 };
 const reference = compareChart(birth, subject, known);
 const strongestClue = reference.siblings ? 'siblings' : 'paternal';
 if (!reference[strongestClue]) return [];

 const baseline = score(reference);
 const candidates = [];
 for (const dayOffset of adjacent ? [0, -1, 1] : [0]) {
  const day = new Date(civilDate + dayOffset * BIRTH_DAY_LENGTH).toISOString().slice(0, 10);
  if (day < '1900-01-01' || day > '2100-12-31') continue;
  const midnight = start + dayOffset * BIRTH_DAY_LENGTH;
  let current;
  for (let minute = 0; minute < MINUTES_PER_DAY; minute++) {
   // Minute precision matches the birth form. Family rules use sidereal signs.
   const chart = chartAt(new Date(midnight + minute * MINUTE), lat, lon, astronomy);
   const outcome = compareChart(chart, subject, known);
   const rating = score(outcome);
   if (rating <= baseline || fit(outcome[strongestClue]) === 0) {
    current = undefined;
    continue;
   }

   const key = `${chart.ascSign}/${outcome.siblings?.kind}/${outcome.paternal?.kind}`;
   if (current?.key === key) {
    current.last = minute;
   } else {
    current = {key, rating, day, dayOffset, first:minute, last:minute};
    candidates.push(current);
   }
  }
 }

 const distance = window => {
  const target = enteredMinute - window.dayOffset * MINUTES_PER_DAY;
  return Math.max(window.first - target, target - window.last, 0);
 };
 candidates.sort((a, b) => b.rating - a.rating || distance(a) - distance(b) || a.day.localeCompare(b.day) || a.first - b.first);
 return candidates.slice(0, MAX_SUGGESTIONS).map(window => {
  const target = enteredMinute - window.dayOffset * MINUTES_PER_DAY;
  const minute = suggestedMinute(window.first, window.last, target);
  const candidate = {date:window.day,time:localTimeAtMinute(minute)};
  const chart = calculate({...input, ...candidate}, astronomy);
  const comparison = compareChart(chart, subject, known);
  return {...candidate, first:localTimeAtMinute(window.first), last:localTimeAtMinute(window.last), chart, comparison};
 });
}
